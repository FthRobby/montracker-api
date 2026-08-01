/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

export interface Transaction {
  id?: number;
  created_at?: Date;
  date: string;
  amount: number;
  description: string;
  category: string;
  type: 'expense' | 'income';
  user_chat_id?: string;
}

export interface TransactionStats {
  totalExpense: number;
  totalIncome: number;
  balance: number;
  topExpenseCategory: { category: string; amount: number };
  topIncomeSource: { category: string; amount: number };
  transactionCount: number;
}

@Injectable()
export class SupabaseService {
  private readonly logger = new Logger(SupabaseService.name);
  private supabase: SupabaseClient;

  constructor(private readonly configService: ConfigService) {
    const supabaseUrl = this.configService.get<string>('SUPABASE_URL');
    const supabaseKey = this.configService.get<string>('SUPABASE_KEY');

    if (!supabaseUrl || !supabaseKey) {
      this.logger.error('SUPABASE_URL and SUPABASE_KEY must be set in .env');
      throw new Error('Supabase configuration missing');
    }

    this.supabase = createClient(supabaseUrl, supabaseKey);
    this.logger.log('Supabase client initialized');
  }

  get client(): SupabaseClient {
    return this.supabase;
  }

  async addTransaction(transaction: Transaction): Promise<Transaction> {
    try {
      this.logger.log(
        `Adding ${transaction.type}: ${transaction.amount} - ${transaction.description}`,
      );

      const { data, error } = await this.supabase
        .from('transactions')
        .insert([transaction])
        .select()
        .single();

      if (error) {
        this.logger.error(`Failed to add transaction: ${error.message}`);
        throw new Error(error.message);
      }

      this.logger.log(`Transaction added successfully with ID: ${data.id}`);
      return data;
    } catch (error: any) {
      this.logger.error(`Error adding transaction: ${error.message}`);
      throw error;
    }
  }

  async getTransactions(limit: number = 10, userChatId?: string): Promise<Transaction[]> {
    try {
      let query = this.supabase
        .from('transactions')
        .select('*')
        .order('date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(limit);

      if (userChatId) {
        query = query.eq('user_chat_id', userChatId);
      }

      const { data, error } = await query;

      if (error) {
        this.logger.error(`Failed to fetch transactions: ${error.message}`);
        throw new Error(error.message);
      }

      return data || [];
    } catch (error: any) {
      this.logger.error(`Error fetching transactions: ${error.message}`);
      throw error;
    }
  }

  async getTransactionStats(userChatId?: string): Promise<TransactionStats> {
    try {
      let query = this.supabase
        .from('transactions')
        .select('*');

      if (userChatId) {
        query = query.eq('user_chat_id', userChatId);
      }

      const { data, error } = await query;

      if (error) {
        throw new Error(error.message);
      }

      const transactions = data || [];

      const expenses = transactions.filter(t => t.type === 'expense');
      const incomes = transactions.filter(t => t.type === 'income');

      const totalExpense = expenses.reduce((sum, t) => sum + t.amount, 0);
      const totalIncome = incomes.reduce((sum, t) => sum + t.amount, 0);

      // Group by category
      const expenseByCategory: Record<string, number> = {};
      expenses.forEach(t => {
        expenseByCategory[t.category] = (expenseByCategory[t.category] || 0) + t.amount;
      });

      const incomeByCategory: Record<string, number> = {};
      incomes.forEach(t => {
        incomeByCategory[t.category] = (incomeByCategory[t.category] || 0) + t.amount;
      });

      // Find top categories
      const topExpense = Object.entries(expenseByCategory)
        .sort(([, a], [, b]) => b - a)[0] || ['None', 0];

      const topIncome = Object.entries(incomeByCategory)
        .sort(([, a], [, b]) => b - a)[0] || ['None', 0];

      return {
        totalExpense,
        totalIncome,
        balance: totalIncome - totalExpense,
        topExpenseCategory: {
          category: topExpense[0],
          amount: topExpense[1],
        },
        topIncomeSource: {
          category: topIncome[0],
          amount: topIncome[1],
        },
        transactionCount: transactions.length,
      };
    } catch (error: any) {
      this.logger.error(`Error calculating stats: ${error.message}`);
      throw error;
    }
  }

  async getTransactionsByType(type: 'expense' | 'income', userChatId?: string): Promise<Transaction[]> {
    try {
      let query = this.supabase
        .from('transactions')
        .select('*')
        .eq('type', type)
        .order('date', { ascending: false });

      if (userChatId) {
        query = query.eq('user_chat_id', userChatId);
      }

      const { data, error } = await query;

      if (error) {
        throw new Error(error.message);
      }

      return data || [];
    } catch (error: any) {
      this.logger.error(`Error fetching ${type}s: ${error.message}`);
      throw error;
    }
  }

  async deleteTransaction(id: number): Promise<void> {
    try {
      const { error } = await this.supabase
        .from('transactions')
        .delete()
        .eq('id', id);

      if (error) {
        this.logger.error(`Failed to delete transaction: ${error.message}`);
        throw new Error(error.message);
      }

      this.logger.log(`Transaction with ID ${id} deleted successfully`);
    } catch (error: any) {
      this.logger.error(`Error deleting transaction: ${error.message}`);
      throw error;
    }
  }

  async resetTransactions(
    type?: 'expense' | 'income',
    period: 'month' | 'all' = 'all',
    userChatId?: string,
  ): Promise<number> {
    try {
      let query = this.supabase.from('transactions').delete();

      // Filter by user
      if (userChatId) {
        query = query.eq('user_chat_id', userChatId);
      }

      // Filter by type
      if (type) {
        query = query.eq('type', type);
      }

      // Filter by period (month)
      if (period === 'month') {
        const now = new Date();
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

        const startDate = `${firstDay.getFullYear()}-${String(firstDay.getMonth() + 1).padStart(2, '0')}-${String(firstDay.getDate()).padStart(2, '0')}`;
        const endDate = `${lastDay.getFullYear()}-${String(lastDay.getMonth() + 1).padStart(2, '0')}-${String(lastDay.getDate()).padStart(2, '0')}`;

        query = query.gte('date', startDate).lte('date', endDate);
      }

      const { data, error } = await query.select();

      if (error) {
        this.logger.error(`Failed to reset transactions: ${error.message}`);
        throw new Error(error.message);
      }

      const count = data?.length || 0;
      this.logger.log(`Reset ${count} transactions (type: ${type || 'all'}, period: ${period})`);
      return count;
    } catch (error: any) {
      this.logger.error(`Error resetting transactions: ${error.message}`);
      throw error;
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      const { error } = await this.supabase
        .from('transactions')
        .select('count')
        .limit(1);

      if (error) {
        this.logger.error(`Supabase connection test failed: ${error.message}`);
        return false;
      }

      this.logger.log('Supabase connection test successful');
      return true;
    } catch (error: any) {
      this.logger.error(`Supabase connection test error: ${error.message}`);
      return false;
    }
  }
}
