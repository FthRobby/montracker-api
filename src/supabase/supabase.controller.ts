/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Controller, Get, Post, Body, Param, Delete } from '@nestjs/common';
import { SupabaseService } from './supabase.service';
import type { Transaction } from './supabase.service';

@Controller('supabase')
export class SupabaseController {
  constructor(private readonly supabaseService: SupabaseService) { }

  @Get('test')
  async testConnection() {
    const isConnected = await this.supabaseService.testConnection();
    return {
      success: isConnected,
      message: isConnected
        ? 'Supabase connection successful'
        : 'Supabase connection failed',
    };
  }

  @Post('add')
  async addTransaction(@Body() transaction: Transaction) {
    try {
      const result = await this.supabaseService.addTransaction(transaction);
      return {
        success: true,
        data: result,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  @Get('transactions')
  async getTransactions() {
    try {
      const transactions = await this.supabaseService.getTransactions(20);
      return {
        success: true,
        count: transactions.length,
        data: transactions,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  @Get('transactions/:type')
  async getTransactionsByType(@Param('type') type: 'expense' | 'income') {
    try {
      const transactions = await this.supabaseService.getTransactionsByType(type);
      return {
        success: true,
        count: transactions.length,
        data: transactions,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  @Get('stats')
  async getStats() {
    try {
      const stats = await this.supabaseService.getTransactionStats();
      return {
        success: true,
        data: stats,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  @Delete('transactions/:id')
  async deleteTransaction(@Param('id') id: string) {
    try {
      await this.supabaseService.deleteTransaction(parseInt(id));
      return {
        success: true,
        message: `Transaction ${id} deleted successfully`,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // Legacy endpoints for backward compatibility
  @Get('expenses')
  async getExpenses() {
    return this.getTransactionsByType('expense');
  }

  @Get('total')
  async getTotal() {
    try {
      const stats = await this.supabaseService.getTransactionStats();
      return {
        success: true,
        totalExpense: stats.totalExpense,
        totalIncome: stats.totalIncome,
        balance: stats.balance,
        formatted: {
          expense: `Rp ${stats.totalExpense.toLocaleString('id-ID')}`,
          income: `Rp ${stats.totalIncome.toLocaleString('id-ID')}`,
          balance: `Rp ${stats.balance.toLocaleString('id-ID')}`,
        },
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  @Get('categories')
  async getCategories() {
    try {
      const expenses = await this.supabaseService.getTransactionsByType('expense');
      const incomes = await this.supabaseService.getTransactionsByType('income');

      const expenseByCategory: Record<string, number> = {};
      expenses.forEach(e => {
        expenseByCategory[e.category] = (expenseByCategory[e.category] || 0) + e.amount;
      });

      const incomeByCategory: Record<string, number> = {};
      incomes.forEach(i => {
        incomeByCategory[i.category] = (incomeByCategory[i.category] || 0) + i.amount;
      });

      return {
        success: true,
        data: {
          expenses: expenseByCategory,
          incomes: incomeByCategory,
        },
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
  }
}