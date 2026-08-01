/* eslint-disable @typescript-eslint/no-misused-promises */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { SupabaseService } from '../supabase/supabase.service';
import {
  parseTransactionMessage,
  detectExpenseCategory,
  detectIncomeCategory,
} from './utils/message-parser.util';

interface TelegramMessage {
  message_id: number;
  from: {
    id: number;
    is_bot: boolean;
    first_name: string;
    username?: string;
    language_code?: string;
  };
  chat: {
    id: number;
    first_name?: string;
    username?: string;
    type: string;
  };
  date: number;
  text?: string;
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: {
    id: string;
    from: {
      id: number;
      first_name: string;
    };
    message: TelegramMessage;
    data: string;
  };
}

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);
  private readonly botToken: string;
  private readonly chatId: string;
  private readonly apiUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
    private readonly supabaseService: SupabaseService,
  ) {
    this.botToken = this.configService.get<string>('TELEGRAM_BOT_TOKEN') || '';
    this.chatId = this.configService.get<string>('TELEGRAM_CHAT_ID') || '';
    this.apiUrl = `https://api.telegram.org/bot${this.botToken}`;

    if (!this.botToken || !this.chatId) {
      this.logger.error('TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID must be set');
      throw new Error('Telegram configuration missing');
    }

    this.logger.log('Telegram service initialized');
  }

  async sendMessage(
    text: string,
    chatId?: string,
    replyMarkup?: any,
  ): Promise<boolean> {
    try {
      const targetChatId = chatId || this.chatId;
      this.logger.debug(`Sending message to chat ${targetChatId}: ${text}`);

      const response = await firstValueFrom(
        this.httpService.post(`${this.apiUrl}/sendMessage`, {
          chat_id: targetChatId,
          text: text,
          parse_mode: 'HTML',
          reply_markup: replyMarkup,
        }),
      );

      if (response.data.ok) {
        this.logger.log(`Message sent successfully to chat ${targetChatId}`);
        return true;
      } else {
        this.logger.error(`Failed to send message: ${JSON.stringify(response.data)}`);
        return false;
      }
    } catch (error: any) {
      this.logger.error(`Failed to send message: ${error.message}`);
      throw error;
    }
  }

  async handleWebhook(update: TelegramUpdate): Promise<void> {
    this.logger.debug(`Received webhook update: ${JSON.stringify(update)}`);

    // Handle callback queries (button presses)
    if (update.callback_query) {
      await this.handleCallbackQuery(update.callback_query);
      return;
    }

    // Handle regular messages
    if (update.message?.text) {
      const message = update.message;
      const chatId = message.chat.id.toString();
      const text = message.text || '';

      if (text) {
        this.logger.log(`Processing message from chat ${chatId}: "${text}"`);
        await this.processMessage(text, chatId);
      }
    }
  }

  private async handleCallbackQuery(callbackQuery: any): Promise<void> {
    const chatId = callbackQuery.message.chat.id.toString();
    const data = callbackQuery.data;

    this.logger.log(`Handling callback query: ${data}`);

    // Answer callback query to remove loading state
    await firstValueFrom(
      this.httpService.post(`${this.apiUrl}/answerCallbackQuery`, {
        callback_query_id: callbackQuery.id,
      }),
    );

    // Handle different button actions
    switch (data) {
      case 'view_all':
        await this.sendAllTransactions(chatId);
        break;
      case 'view_expenses':
        await this.sendExpensesReport(chatId);
        break;
      case 'view_income':
        await this.sendIncomeReport(chatId);
        break;
      case 'view_stats':
        await this.sendStatistics(chatId);
        break;
      case 'view_dashboard':
        await this.handleDashboardRequest(chatId);
        break;
    }
  }

  private async processMessage(text: string, chatId: string): Promise<void> {
    const lowerText = text.toLowerCase().trim();

    // Check for reset confirmation
    if (lowerText === 'ya reset') {
      if (this.pendingResets.has(chatId)) {
        await this.executeReset(chatId);
        return;
      } else {
        await this.sendMessage('❌ Tidak ada reset yang sedang menunggu konfirmasi.', chatId);
        return;
      }
    }

    // Cancel pending reset if user sends other message
    if (this.pendingResets.has(chatId) && !lowerText.includes('reset')) {
      this.pendingResets.delete(chatId);
      await this.sendMessage('❌ Reset dibatalkan.', chatId);
      return;
    }

    // Check for reset commands
    if (lowerText.includes('reset')) {
      await this.handleResetCommand(lowerText, chatId);
      return;
    }

    // Parse the message
    const parsedTransaction = parseTransactionMessage(text);

    if (parsedTransaction) {
      let transactionSaved = false;
      let category = '';
      let formattedDate = '';

      try {
        // Detect category based on type
        if (parsedTransaction.type === 'expense') {
          category = detectExpenseCategory(parsedTransaction.description);
        } else {
          category = detectIncomeCategory(parsedTransaction.description);
        }

        // Format date as YYYY-MM-DD for Supabase
        const date = new Date();
        formattedDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

        // Save to Supabase
        await this.supabaseService.addTransaction({
          date: formattedDate,
          amount: parsedTransaction.amount,
          description: parsedTransaction.description,
          category: category,
          type: parsedTransaction.type,
          user_chat_id: chatId,
        });

        transactionSaved = true;

        this.logger.log(
          `Transaction saved successfully: ${parsedTransaction.type} ${parsedTransaction.amount} - ${parsedTransaction.description}`,
        );
      } catch (error: any) {
        this.logger.error(`Failed to save transaction to database: ${error.message}`);

        // Send error message only if saving failed
        try {
          await this.sendMessage(
            `❌ Failed to save ${parsedTransaction.type}. Please try again later.\n\nError: ${error.message}`,
            chatId,
          );
        } catch (sendError: any) {
          this.logger.error(`Failed to send error message: ${sendError.message}`);
        }
        return;
      }

      // If transaction was saved, try to send confirmation
      if (transactionSaved) {
        const emoji = parsedTransaction.type === 'expense' ? '💸' : '💰';
        const typeText = parsedTransaction.type === 'expense' ? 'Pengeluaran' : 'Pemasukan';

        const confirmationMessage =
          `✅ ${typeText} berhasil dicatat!\n\n` +
          `${emoji} Jumlah: Rp ${parsedTransaction.amount.toLocaleString('id-ID')}\n` +
          `📝 Keterangan: ${parsedTransaction.description}\n` +
          `🏷️ Kategori: ${category}\n` +
          `📅 Tanggal: ${formattedDate}`;

        // Create inline keyboard
        const keyboard = {
          inline_keyboard: [
            [
              { text: '📊 Lihat Semua', callback_data: 'view_all' },
              { text: '📈 Statistik', callback_data: 'view_stats' },
            ],
            [
              { text: '💸 Pengeluaran', callback_data: 'view_expenses' },
              { text: '💰 Pemasukan', callback_data: 'view_income' },
            ],
            [
              { text: '📊 Lihat di Dashboard', callback_data: 'view_dashboard' },
            ],
          ],
        };

        try {
          await this.sendMessage(confirmationMessage, chatId, keyboard);
        } catch (error: any) {
          // Log but don't fail - transaction is already saved
          this.logger.warn(
            `Transaction saved but failed to send confirmation message: ${error.message}`,
          );
        }
      }
    } else {
      // Not a transaction message, send help message
      const helpMessage =
        `👋 Halo! Saya bot pencatat keuangan Anda.\n\n` +
        `<b>Untuk mencatat pengeluaran:</b>\n` +
        `• "12k beli jajan"\n` +
        `• "50000 makan siang"\n` +
        `• "2.5jt bayar kos"\n\n` +
        `<b>Untuk mencatat pemasukan:</b>\n` +
        `• "5jt gaji masuk"\n` +
        `• "gajian 5000000"\n` +
        `• "1jt dari freelance"\n\n` +
        `💡 Gunakan tombol di bawah untuk melihat laporan!`;

      const keyboard = {
        inline_keyboard: [
          [
            { text: '📊 Lihat Semua', callback_data: 'view_all' },
            { text: '📈 Statistik', callback_data: 'view_stats' },
          ],
          [
            { text: '💸 Pengeluaran', callback_data: 'view_expenses' },
            { text: '💰 Pemasukan', callback_data: 'view_income' },
          ],
          [
            { text: '📊 Lihat di Dashboard', callback_data: 'view_dashboard' },
          ],
        ],
      };

      try {
        await this.sendMessage(helpMessage, chatId, keyboard);
      } catch (error: any) {
        this.logger.error(`Failed to send help message: ${error.message}`);
      }
    }
  }

  private async sendAllTransactions(chatId: string): Promise<void> {
    try {
      const transactions = await this.supabaseService.getTransactions(20, chatId);

      if (transactions.length === 0) {
        await this.sendMessage('📭 Belum ada transaksi yang tercatat.', chatId);
        return;
      }

      let message = '<b>📊 SEMUA TRANSAKSI (20 Terakhir)</b>\n\n';

      transactions.forEach((t, index) => {
        const emoji = t.type === 'expense' ? '💸' : '💰';
        const sign = t.type === 'expense' ? '-' : '+';
        message +=
          `${index + 1}. ${emoji} ${t.date}\n` +
          `   ${sign} Rp ${t.amount.toLocaleString('id-ID')}\n` +
          `   ${t.description} (${t.category})\n\n`;
      });

      await this.sendMessage(message, chatId);
    } catch (error: any) {
      this.logger.error(`Failed to send all transactions: ${error.message}`);
      await this.sendMessage('❌ Gagal mengambil data transaksi.', chatId);
    }
  }

  private async sendExpensesReport(chatId: string): Promise<void> {
    try {
      const expenses = await this.supabaseService.getTransactionsByType('expense', chatId);

      if (expenses.length === 0) {
        await this.sendMessage('📭 Belum ada pengeluaran yang tercatat.', chatId);
        return;
      }

      const total = expenses.reduce((sum, e) => sum + e.amount, 0);

      // Group by category
      const byCategory: Record<string, number> = {};
      expenses.forEach(e => {
        byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
      });

      // Find highest category
      const highest = Object.entries(byCategory).sort(([, a], [, b]) => b - a)[0];

      let message =
        '<b>💸 LAPORAN PENGELUARAN</b>\n\n' +
        `💰 Total: Rp ${total.toLocaleString('id-ID')}\n` +
        `📊 Jumlah: ${expenses.length} transaksi\n` +
        `🔝 Terbanyak: ${highest[0]} (Rp ${highest[1].toLocaleString('id-ID')})\n\n` +
        '<b>Per Kategori:</b>\n';

      Object.entries(byCategory)
        .sort(([, a], [, b]) => b - a)
        .forEach(([cat, amount]) => {
          message += `  • ${cat}: Rp ${amount.toLocaleString('id-ID')}\n`;
        });

      await this.sendMessage(message, chatId);
    } catch (error: any) {
      this.logger.error(`Failed to send expenses report: ${error.message}`);
      await this.sendMessage('❌ Gagal mengambil data pengeluaran.', chatId);
    }
  }

  private async sendIncomeReport(chatId: string): Promise<void> {
    try {
      const incomes = await this.supabaseService.getTransactionsByType('income', chatId);

      if (incomes.length === 0) {
        await this.sendMessage('📭 Belum ada pemasukan yang tercatat.', chatId);
        return;
      }

      const total = incomes.reduce((sum, i) => sum + i.amount, 0);

      // Group by category
      const byCategory: Record<string, number> = {};
      incomes.forEach(i => {
        byCategory[i.category] = (byCategory[i.category] || 0) + i.amount;
      });

      // Find highest category
      const highest = Object.entries(byCategory).sort(([, a], [, b]) => b - a)[0];

      let message =
        '<b>💰 LAPORAN PEMASUKAN</b>\n\n' +
        `💵 Total: Rp ${total.toLocaleString('id-ID')}\n` +
        `📊 Jumlah: ${incomes.length} transaksi\n` +
        `🔝 Terbanyak: ${highest[0]} (Rp ${highest[1].toLocaleString('id-ID')})\n\n` +
        '<b>Per Kategori:</b>\n';

      Object.entries(byCategory)
        .sort(([, a], [, b]) => b - a)
        .forEach(([cat, amount]) => {
          message += `  • ${cat}: Rp ${amount.toLocaleString('id-ID')}\n`;
        });

      await this.sendMessage(message, chatId);
    } catch (error: any) {
      this.logger.error(`Failed to send income report: ${error.message}`);
      await this.sendMessage('❌ Gagal mengambil data pemasukan.', chatId);
    }
  }

  private async sendStatistics(chatId: string): Promise<void> {
    try {
      const stats = await this.supabaseService.getTransactionStats(chatId);

      const message =
        '<b>📈 STATISTIK KEUANGAN</b>\n\n' +
        `💸 Total Pengeluaran: Rp ${stats.totalExpense.toLocaleString('id-ID')}\n` +
        `💰 Total Pemasukan: Rp ${stats.totalIncome.toLocaleString('id-ID')}\n` +
        `💵 Saldo: Rp ${stats.balance.toLocaleString('id-ID')}\n\n` +
        `📊 Total Transaksi: ${stats.transactionCount}\n\n` +
        `<b>Pengeluaran Terbanyak:</b>\n` +
        `  ${stats.topExpenseCategory.category}: Rp ${stats.topExpenseCategory.amount.toLocaleString('id-ID')}\n\n` +
        `<b>Pemasukan Terbanyak:</b>\n` +
        `  ${stats.topIncomeSource.category}: Rp ${stats.topIncomeSource.amount.toLocaleString('id-ID')}`;

      await this.sendMessage(message, chatId);
    } catch (error: any) {
      this.logger.error(`Failed to send statistics: ${error.message}`);
      await this.sendMessage('❌ Gagal mengambil statistik.', chatId);
    }
  }

  private async handleResetCommand(text: string, chatId: string): Promise<void> {
    let resetType: 'expense' | 'income' | undefined;
    let period: 'month' | 'all' = 'all';

    // Detect reset type
    if (text.includes('pengeluaran') || text.includes('expense')) {
      resetType = 'expense';
    } else if (text.includes('pemasukan') || text.includes('income')) {
      resetType = 'income';
    }

    // Detect period
    if (text.includes('bulan') || text.includes('month') || text.includes('ini')) {
      period = 'month';
    }

    // Build confirmation message
    let whatToReset = '';
    let periodText = '';

    if (resetType === 'expense') {
      whatToReset = 'semua data pengeluaran';
    } else if (resetType === 'income') {
      whatToReset = 'semua data pemasukan';
    } else {
      whatToReset = 'semua data pengeluaran dan pemasukan';
    }

    if (period === 'month') {
      const now = new Date();
      const monthName = now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
      periodText = ` di bulan ${monthName}`;
    } else {
      periodText = ' (SEMUA DATA)';
    }

    const confirmMessage =
      `⚠️ <b>KONFIRMASI RESET</b>\n\n` +
      `Anda akan menghapus ${whatToReset}${periodText}.\n\n` +
      `⚠️ <b>PERINGATAN: Aksi ini TIDAK DAPAT dibatalkan!</b>\n\n` +
      `Ketik "YA RESET" untuk melanjutkan atau pesan lain untuk membatalkan.`;

    await this.sendMessage(confirmMessage, chatId);

    // Store pending reset in memory (simple approach)
    // In production, consider using Redis or database
    this.pendingResets.set(chatId, { type: resetType, period });

    // Auto-cancel after 30 seconds
    setTimeout(() => {
      if (this.pendingResets.has(chatId)) {
        this.pendingResets.delete(chatId);
        this.sendMessage('⏱️ Reset dibatalkan (timeout).', chatId).catch(err =>
          this.logger.error(`Failed to send timeout message: ${err.message}`),
        );
      }
    }, 30000);
  }

  private pendingResets = new Map<
    string,
    { type?: 'expense' | 'income'; period: 'month' | 'all' }
  >();

  private async executeReset(chatId: string): Promise<void> {
    const pending = this.pendingResets.get(chatId);

    if (!pending) {
      await this.sendMessage('❌ Tidak ada reset yang sedang menunggu konfirmasi.', chatId);
      return;
    }

    try {
      const count = await this.supabaseService.resetTransactions(
        pending.type,
        pending.period,
        chatId,
      );

      this.pendingResets.delete(chatId);

      let typeText = '';
      if (pending.type === 'expense') {
        typeText = 'pengeluaran';
      } else if (pending.type === 'income') {
        typeText = 'pemasukan';
      } else {
        typeText = 'transaksi';
      }

      const periodText = pending.period === 'month' ? ' bulan ini' : '';

      const message =
        `✅ <b>RESET BERHASIL</b>\n\n` +
        `${count} data ${typeText}${periodText} telah dihapus.\n\n` +
        `💡 Anda dapat mulai mencatat transaksi baru sekarang.`;

      await this.sendMessage(message, chatId);

      this.logger.log(
        `Reset completed: ${count} transactions deleted (type: ${pending.type || 'all'}, period: ${pending.period})`,
      );
    } catch (error: any) {
      this.logger.error(`Failed to execute reset: ${error.message}`);
      this.pendingResets.delete(chatId);
      await this.sendMessage(
        `❌ Gagal melakukan reset.\n\nError: ${error.message}`,
        chatId,
      );
    }
  }

  async getBotInfo(): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.httpService.get(`${this.apiUrl}/getMe`),
      );

      return response.data;
    } catch (error: any) {
      this.logger.error(`Failed to get bot info: ${error.message}`);
      throw error;
    }
  }

  /**
   * Handle dashboard request from button
   */
  private async handleDashboardRequest(chatId: string): Promise<void> {
    try {
      // Generate dashboard token via API call
      const dashboardUrl = this.configService.get<string>('DASHBOARD_URL') || 'http://localhost:4200';

      // Generate token directly using crypto
      const { randomBytes } = await import('crypto');
      const token = randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

      // Store token in database
      const { error } = await this.supabaseService.client
        .from('dashboard_tokens')
        .insert({
          user_chat_id: chatId,
          token,
          expires_at: expiresAt,
          used: false,
        });

      if (error) {
        throw new Error(`Failed to generate dashboard token: ${error.message}`);
      }

      const dashboardLink = `${dashboardUrl}/auth?token=${token}`;

      // Send message with URL button that opens dashboard directly in browser
      const keyboard = {
        inline_keyboard: [
          [
            { text: '🌐 Buka Dashboard', url: dashboardLink },
          ],
        ],
      };

      await this.sendMessage(
        `📊 <b>Dashboard Montrack</b>\n\n` +
        `Klik tombol di bawah untuk membuka dashboard:`,
        chatId,
        keyboard,
      );

      // Schedule token expiration notification after 5 minutes
      this.scheduleTokenExpirationNotification(chatId, token);

      this.logger.log(`Dashboard link generated for chat ${chatId}`);
    } catch (error: any) {
      this.logger.error(`Error generating dashboard link: ${error.message}`);
      await this.sendMessage(
        '❌ Maaf, terjadi kesalahan saat membuat link dashboard. Silakan coba lagi.',
        chatId,
      );
    }
  }

  /**
   * Schedule a notification after 5 minutes if the token was not used
   */
  private scheduleTokenExpirationNotification(
    chatId: string,
    token: string,
  ): void {
    const FIVE_MINUTES_MS = 5 * 60 * 1000;

    setTimeout(async () => {
      try {
        // Check if the token is still unused (expired without being used)
        const { data, error } = await this.supabaseService.client
          .from('dashboard_tokens')
          .select('used')
          .eq('token', token)
          .single();

        if (error || !data || data.used) {
          this.logger.log(
            `Token for chat ${chatId} was already used or deleted, skipping expiration notification`,
          );
          return;
        }

        this.logger.log(
          `Token expired for chat ${chatId}, sending expiration notification`,
        );

        // Send expiration notification
        await this.sendMessage(
          `⚠️ Link token dashboard Anda sudah kedaluwarsa.\n\n` +
          `Jika ingin membuka dashboard lagi, silakan klik tombol "📊 Lihat di Dashboard" di bawah.`,
          chatId,
        );

        // Re-send greeting message with all buttons
        await this.sendGreetingMessage(chatId);
      } catch (err: any) {
        this.logger.error(
          `Failed to send token expiration notification: ${err.message}`,
        );
      }
    }, FIVE_MINUTES_MS);
  }

  /**
   * Send greeting/help message with all action buttons
   */
  private async sendGreetingMessage(chatId: string): Promise<void> {
    const helpMessage =
      `👋 Halo! Saya bot pencatat keuangan Anda.\n\n` +
      `<b>Untuk mencatat pengeluaran:</b>\n` +
      `• "12k beli jajan"\n` +
      `• "50000 makan siang"\n` +
      `• "2.5jt bayar kos"\n\n` +
      `<b>Untuk mencatat pemasukan:</b>\n` +
      `• "5jt gaji masuk"\n` +
      `• "gajian 5000000"\n` +
      `• "1jt dari freelance"\n\n` +
      `💡 Gunakan tombol di bawah untuk melihat laporan!`;

    const keyboard = {
      inline_keyboard: [
        [
          { text: '📊 Lihat Semua', callback_data: 'view_all' },
          { text: '📈 Statistik', callback_data: 'view_stats' },
        ],
        [
          { text: '💸 Pengeluaran', callback_data: 'view_expenses' },
          { text: '💰 Pemasukan', callback_data: 'view_income' },
        ],
        [
          { text: '📊 Lihat di Dashboard', callback_data: 'view_dashboard' },
        ],
      ],
    };

    await this.sendMessage(helpMessage, chatId, keyboard);
  }
}
