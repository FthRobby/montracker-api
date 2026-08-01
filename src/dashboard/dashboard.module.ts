import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';
import { SupabaseModule } from '../supabase/supabase.module';
import { TelegramModule } from '../telegram/telegram.module';

@Module({
  imports: [SupabaseModule, TelegramModule],
  controllers: [DashboardController],
  providers: [DashboardService],
  exports: [DashboardService],
})
export class DashboardModule { }