import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { DashboardModule } from '../dashboard/dashboard.module';

@Module({
  imports: [DashboardModule],
  controllers: [AuthController],
})
export class AuthModule {}
