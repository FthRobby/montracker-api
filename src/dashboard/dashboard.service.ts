/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { randomBytes } from 'crypto';

@Injectable()
export class DashboardService {
  constructor(private readonly supabaseService: SupabaseService) { }

  /**
   * Generate a one-time token for dashboard access
   * @param userChatId - Telegram chat ID of the user
   * @returns Dashboard link with token
   */
  async generateDashboardToken(userChatId: string): Promise<string> {
    // Generate secure random token
    const token = randomBytes(32).toString('hex');

    // Token expires in 5 minutes
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    // Store token in database
    const { error } = await this.supabaseService.client
      .from('dashboard_tokens')
      .insert({
        user_chat_id: userChatId,
        token,
        expires_at: expiresAt,
        used: false,
      });

    if (error) {
      throw new Error(`Failed to generate dashboard token: ${error.message}`);
    }

    // Return dashboard link (URL will be updated once Angular app is deployed)
    const dashboardUrl = process.env.DASHBOARD_URL || 'http://localhost:4200';
    return `${dashboardUrl}/auth?token=${token}`;
  }

  /**
   * Verify dashboard token and mark as used
   * @param token - Token to verify
   * @returns User chat ID if valid, throws error otherwise
   */
  async verifyToken(token: string): Promise<{
    userChatId: string;
    sessionToken: string;
  }> {
    // Fetch token from database
    const { data, error } = await this.supabaseService.client
      .from('dashboard_tokens')
      .select('*')
      .eq('token', token)
      .single();

    if (error || !data) {
      throw new UnauthorizedException('Token tidak valid');
    }

    // Check if token is already used
    if (data.used) {
      throw new UnauthorizedException('Token sudah digunakan');
    }

    // Check if token is expired
    const now = new Date();
    const expiresAt = new Date(data.expires_at);
    if (now > expiresAt) {
      throw new UnauthorizedException('Token sudah kedaluwarsa');
    }

    // Mark token as used
    const { error: updateError } = await this.supabaseService.client
      .from('dashboard_tokens')
      .update({ used: true })
      .eq('token', token);

    if (updateError) {
      throw new Error(`Failed to mark token as used: ${updateError.message}`);
    }

    // Generate session token (JWT will be implemented later)
    // For now, return a simple session token
    const sessionToken = randomBytes(32).toString('hex');

    return {
      userChatId: data.user_chat_id,
      sessionToken,
    };
  }

  /**
   * Get user transactions for dashboard
   * @param userChatId - User's Telegram chat ID
   * @returns List of transactions
   */
  async getUserTransactions(userChatId: string) {
    const { data, error } = await this.supabaseService.client
      .from('transactions')
      .select('*')
      .eq('user_chat_id', userChatId)
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to fetch transactions: ${error.message}`);
    }

    return data || [];
  }

  /**
   * Get user statistics for dashboard
   * @param userChatId - User's Telegram chat ID
   * @returns Statistics object
   */
  async getUserStats(userChatId: string) {
    const transactions = await this.getUserTransactions(userChatId);

    const totalIncome = transactions
      .filter((t) => t.type === 'pemasukan')
      .reduce((sum, t) => sum + parseFloat(t.amount), 0);

    const totalExpense = transactions
      .filter((t) => t.type === 'pengeluaran')
      .reduce((sum, t) => sum + parseFloat(t.amount), 0);

    const balance = totalIncome - totalExpense;

    // Group by category
    const categoryBreakdown = transactions.reduce((acc, t) => {
      const category = t.category || 'Uncategorized';
      if (!acc[category]) {
        acc[category] = { income: 0, expense: 0 };
      }
      if (t.type === 'pemasukan') {
        acc[category].income += parseFloat(t.amount);
      } else {
        acc[category].expense += parseFloat(t.amount);
      }
      return acc;
    }, {});

    return {
      totalIncome,
      totalExpense,
      balance,
      categoryBreakdown,
      transactionCount: transactions.length,
    };
  }
}