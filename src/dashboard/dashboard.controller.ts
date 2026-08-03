import { Controller, Post, Get, Body, UseGuards, Req, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from './jwt-auth.guard';

interface AuthenticatedRequest extends Request {
  user: { userChatId: string };
}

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
   * Get user transactions (requires valid JWT)
   */
  @Get('transactions')
  @UseGuards(JwtAuthGuard)
  async getTransactions(@Req() req: AuthenticatedRequest) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return await this.dashboardService.getUserTransactions(req.user.userChatId);
  }

  /**
   * Get user statistics (requires valid JWT)
   */
  @Get('stats')
  @UseGuards(JwtAuthGuard)
  async getStats(@Req() req: AuthenticatedRequest) {
    return await this.dashboardService.getUserStats(req.user.userChatId);
  }
}