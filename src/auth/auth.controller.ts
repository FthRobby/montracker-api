import { Controller, Post, Body, UnauthorizedException, Get, Query } from '@nestjs/common';
import { DashboardService } from '../dashboard/dashboard.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Post('verify')
  async verifyToken(@Body('token') token: string) {
    if (!token) {
      throw new UnauthorizedException('Token is required');
    }

    return await this.dashboardService.verifyToken(token);
  }

  @Get('verify')
  async verifyTokenGet(@Query('token') token: string) {
    if (!token) {
      throw new UnauthorizedException('Token is required');
    }

    return await this.dashboardService.verifyToken(token);
  }
}
