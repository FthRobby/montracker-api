/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Controller, Post, Body, Get, Logger } from "@nestjs/common";
import { TelegramService } from "./telegram.service";
import { SendMessageDto } from "./dto/send-message.dto";

@Controller("telegram")
export class TelegramController {
  private readonly logger = new Logger(TelegramController.name);

  constructor(private readonly telegramService: TelegramService) { }

  @Post("send-message")
  async sendMessage(@Body() sendMessageDto: SendMessageDto) {
    try {
      const result = await this.telegramService.sendMessage(
        sendMessageDto.text,
        sendMessageDto.chatId,
      );

      return {
        success: result,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      this.logger.error(`Failed to send message: ${error.message}`);
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  @Post("webhook")
  async handleWebhook(@Body() update: any) {
    try {
      await this.telegramService.handleWebhook(update);
      return { ok: true };
    } catch (error: any) {
      this.logger.error(`Failed to handle webhook: ${error.message}`);
      return { ok: false, error: error.message };
    }
  }

  @Get("status")
  async getStatus() {
    try {
      const botInfo = await this.telegramService.getBotInfo();
      return {
        status: "connected",
        bot: botInfo.result,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      this.logger.error(`Failed to get bot status: ${error.message}`);
      return {
        status: "error",
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }
}
