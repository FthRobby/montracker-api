import { Controller, Get, Post } from "@nestjs/common";
import { GoogleSheetService } from "./google-sheet.service";

@Controller("google-sheet")
export class GoogleSheetController {
  constructor(private readonly googleSheetService: GoogleSheetService) {}
  @Post("test")
  async test() {
    return await this.googleSheetService.testConnection();
  }
}
