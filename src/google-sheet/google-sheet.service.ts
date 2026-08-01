import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { google } from "googleapis";

export interface ExpenseData {
  date: string;
  amount: number;
  description: string;
  category: string;
}

@Injectable()
export class GoogleSheetService {
  private readonly logger = new Logger(GoogleSheetService.name);

  constructor(private readonly config: ConfigService) { }
  async testConnection() {
    try {
      console.log("1. Creating auth");

      const auth = new google.auth.GoogleAuth({
        keyFile: "src/config/credentials.json",
        scopes: ["https://www.googleapis.com/auth/spreadsheets"],
        clientOptions: {},
      });

      console.log("2. Creating sheets client");

      const sheets = google.sheets({
        version: "v4",
        auth,
      });

      console.log("3. About to append");

      const response = await sheets.spreadsheets.values.append({
        spreadsheetId: this.config.get<string>("GOOGLE_SPREADSHEET_ID"),
        range: "Transactions!A:D",
        valueInputOption: "USER_ENTERED",
        requestBody: {
          values: [
            [new Date().toISOString(), 12345, "Hello from NestJS", "Test"],
          ],
        },
      });

      console.log("4. Success", response.data);

      return response.data;
    } catch (error: any) {
      console.error("========== ERROR ==========");
      console.error(error.message);
      console.error(error.code);
      console.error(error.response?.data);
      console.error(error);
      throw error;
    }
  }

  async addExpense(expense: ExpenseData): Promise<any> {
    try {
      this.logger.log(
        `Adding expense: ${expense.amount} - ${expense.description}`,
      );

      const auth = new google.auth.GoogleAuth({
        keyFile: "src/config/credentials.json",
        scopes: ["https://www.googleapis.com/auth/spreadsheets"],
      });

      const sheets = google.sheets({
        version: "v4",
        auth,
      });

      const spreadsheetId = this.config.get<string>("GOOGLE_SPREADSHEET_ID");

      // Add to Monthly budget sheet, Expenses section (columns: Date, Amount, Description, Category)
      // Based on the template, Expenses start at row 4, columns A-D
      const response = await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: "Monthly budget!A:D",
        valueInputOption: "USER_ENTERED",
        requestBody: {
          values: [
            [
              expense.date,
              expense.amount,
              expense.description,
              expense.category,
            ],
          ],
        },
      });

      this.logger.log("Expense added successfully to Google Sheets");
      return response.data;
    } catch (error: any) {
      this.logger.error("Failed to add expense to Google Sheets");
      this.logger.error(error.message);
      this.logger.error(error.response?.data);
      throw error;
    }
  }
}
