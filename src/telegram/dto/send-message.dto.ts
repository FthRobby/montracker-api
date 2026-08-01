import { IsString, IsOptional, IsEnum, IsBoolean } from "class-validator";

export class SendMessageDto {
  @IsString()
  text!: string;

  @IsOptional()
  @IsString()
  chatId?: string;

  @IsOptional()
  @IsEnum(["Markdown", "MarkdownV2", "HTML"])
  parseMode?: "Markdown" | "MarkdownV2" | "HTML";

  @IsOptional()
  @IsBoolean()
  disableNotification?: boolean;
}
