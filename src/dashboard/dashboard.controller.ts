/* eslint-disable @typescript-eslint/require-await */
import { Controller, Post, Get, Body, Headers, UnauthorizedException } from '@nestjs/common';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) { }

  /**
   * Generate dashboard token (called internally by telegram bot)
   */
  @Post('token')
  async generateToken(@Body('userChatId') userChatId: string) {
    if (!userChatId) {
      throw new UnauthorizedException('User chat ID is required');
    }

    const link = await this.dashboardService.generateDashboardToken(userChatId);
    return { link };
  }

  /**
   * Verify token and create session (called by Angular app)
   */
  @Post('auth/verify')
  async verifyToken(@Body('token') token: string) {
    if (!token) {
      throw new UnauthorizedException('Token is required');
    }

    return await this.dashboardService.verifyToken(token);
  }

  /**
   * Get user transactions (requires session token)
   */
  @Get('transactions')
  async getTransactions(@Headers('authorization') auth: string) {
    // Extract session token from Bearer header
    const sessionToken = auth?.replace('Bearer ', '');
    if (!sessionToken) {
      throw new UnauthorizedException('Session token is required');
    }

    // TODO: Validate session token and get user_chat_id
    // For now, this is a placeholder - proper JWT validation will be added later
    throw new UnauthorizedException('Session validation not yet implemented');
  }

  /**
   * Get user statistics (requires session token)
   */
  @Get('stats')
  async getStats(@Headers('authorization') auth: string) {
    // Extract session token from Bearer header
    const sessionToken = auth?.replace('Bearer ', '');
    if (!sessionToken) {
      throw new UnauthorizedException('Session token is required');
    }

    // TODO: Validate session token and get user_chat_id
    // For now, this is a placeholder - proper JWT validation will be added later
    throw new UnauthorizedException('Session validation not yet implemented');
  }
}