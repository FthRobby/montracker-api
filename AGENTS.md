# AGENTS.md - Telegram Bot API Integration

## Blueprint

### Project Overview

**be-montrack** is a NestJS-based backend application that will integrate with Telegram Bot API to enable bot communication and monitoring capabilities.

### Technology Stack

- **Framework**: NestJS 11.0.1
- **Runtime**: Node.js
- **Language**: TypeScript 5.7.3
- **Platform**: Express
- **API Integration**: Telegram Bot API
- **Configuration**: Environment variables (.env)

### System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    be-montrack Application                   │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────┐      ┌──────────────┐                     │
│  │   API Layer  │      │  Controllers │                     │
│  │  (Express)   │◄────►│   (NestJS)   │                     │
│  └──────────────┘      └──────────────┘                     │
│         │                      │                             │
│         │                      ▼                             │
│         │              ┌──────────────┐                     │
│         │              │   Services   │                     │
│         │              │              │                     │
│         │              ├──────────────┤                     │
│         │              │  Telegram    │                     │
│         │              │   Service    │                     │
│         │              └──────────────┘                     │
│         │                      │                             │
│         └──────────────────────┘                             │
│                                │                             │
└────────────────────────────────┼─────────────────────────────┘
                                 │
                                 ▼
                    ┌─────────────────────────┐
                    │   Telegram Bot API      │
                    │  (External Service)     │
                    └─────────────────────────┘
```

### Core Components

#### 1. Telegram Module

- **TelegramService**: Core service for Telegram Bot API interactions
- **TelegramController**: REST endpoints for triggering bot actions
- **TelegramConfig**: Configuration module for bot credentials

#### 2. Message Handling

- Send messages to specific chat
- Receive webhook updates from Telegram
- Parse and process incoming messages
- Handle different message types (text, media, etc.)

#### 3. Configuration Management

- Environment-based configuration
- Secure credential storage
- Validation of required environment variables

### Directory Structure

```
be-montrack/
├── src/
│   ├── telegram/
│   │   ├── telegram.module.ts
│   │   ├── telegram.service.ts
│   │   ├── telegram.controller.ts
│   │   ├── dto/
│   │   │   ├── send-message.dto.ts
│   │   │   └── webhook-update.dto.ts
│   │   └── interfaces/
│   │       └── telegram-message.interface.ts
│   ├── config/
│   │   └── telegram.config.ts
│   ├── app.module.ts
│   └── main.ts
├── .env
├── .env.example
└── AGENTS.md
```

---

## Product Requirements Document (PRD)

### 1. Executive Summary

**Product Name**: be-montrack Telegram Bot Integration

**Version**: 1.0.0

**Purpose**: Enable automated communication and monitoring through Telegram Bot API, allowing the backend application to send notifications, alerts, and receive commands via Telegram.

### 2. Product Goals

#### Primary Goals

1. Establish secure connection with Telegram Bot API
2. Enable sending messages to designated Telegram chat
3. Receive and process incoming messages from Telegram
4. Provide RESTful API endpoints for bot operations

#### Success Metrics

- Successfully send/receive messages with <2s latency
- 99.9% uptime for Telegram integration
- Secure credential management
- Zero exposure of sensitive tokens

### 3. User Stories

#### As a Developer

- I want to send automated notifications to Telegram so that users receive real-time updates
- I want to configure bot credentials securely so that tokens are not exposed
- I want to handle incoming messages so that the bot can respond to user commands
- I want clear error messages so that I can debug integration issues

#### As a System Administrator

- I want to monitor bot health so that I can ensure continuous operation
- I want to view message logs so that I can audit bot communications
- I want to configure multiple bot instances so that I can separate environments

### 4. Functional Requirements

#### FR1: Message Sending

- **FR1.1**: Send text messages to configured chat ID
- **FR1.2**: Support message formatting (Markdown/HTML)
- **FR1.3**: Handle rate limiting (Telegram limits: 30 messages/second)
- **FR1.4**: Retry failed messages with exponential backoff
- **FR1.5**: Return message ID upon successful sending

#### FR2: Message Receiving

- **FR2.1**: Accept webhook updates from Telegram
- **FR2.2**: Parse incoming message structure
- **FR2.3**: Extract message content and metadata
- **FR2.4**: Validate webhook authenticity

#### FR3: Configuration

- **FR3.1**: Load credentials from environment variables
- **FR3.2**: Validate presence of required variables on startup
- **FR3.3**: Support multiple environment configurations
- **FR3.4**: Provide example configuration file

#### FR4: API Endpoints

**POST /telegram/send-message**

- Send a message to the configured chat
- Request body:
  ```json
  {
    "text": "Message content",
    "parseMode": "Markdown" // optional
  }
  ```
- Response:
  ```json
  {
    "success": true,
    "messageId": 12345,
    "timestamp": "2026-08-01T02:17:01.461Z"
  }
  ```

**POST /telegram/webhook**

- Receive updates from Telegram
- Process incoming messages
- Validate webhook signature

**GET /telegram/status**

- Check bot connection status
- Return bot information

#### FR5: Error Handling

- **FR5.1**: Handle network failures gracefully
- **FR5.2**: Log all errors with context
- **FR5.3**: Return meaningful error messages
- **FR5.4**: Implement circuit breaker for API calls

### 5. Non-Functional Requirements

#### NFR1: Security

- Never commit .env file to version control
- Store tokens in environment variables only
- Validate webhook requests to prevent unauthorized access
- Use HTTPS for all Telegram API calls

#### NFR2: Performance

- Response time <2 seconds for message sending
- Support concurrent message processing
- Implement connection pooling
- Cache bot information

#### NFR3: Reliability

- Implement retry logic for failed requests
- Handle Telegram API rate limits
- Graceful degradation on service unavailability
- Log all operations for debugging

#### NFR4: Maintainability

- Follow NestJS best practices
- Comprehensive code documentation
- Unit tests for all services
- Integration tests for API endpoints

#### NFR5: Scalability

- Support horizontal scaling
- Stateless service design
- Environment-based configuration
- Support multiple bot instances

### 6. Technical Requirements

#### TR1: Dependencies

```json
{
  "@nestjs/axios": "^3.0.0",
  "@nestjs/config": "^3.0.0",
  "axios": "^1.6.0"
}
```

#### TR2: Environment Variables

```
TELEGRAM_BOT_TOKEN=<your_bot_token>
TELEGRAM_CHAT_ID=<your_chat_id>
TELEGRAM_WEBHOOK_SECRET=<optional_webhook_secret>
```

#### TR3: API Integration

- Base URL: `https://api.telegram.org/bot<token>/`
- Key endpoints:
  - `sendMessage`: Send text messages
  - `getMe`: Get bot information
  - `setWebhook`: Configure webhook
  - `deleteWebhook`: Remove webhook

#### TR4: Data Models

**SendMessageDto**

```typescript
{
  text: string;
  chatId?: string; // optional, defaults to env variable
  parseMode?: 'Markdown' | 'HTML';
  disableNotification?: boolean;
}
```

**TelegramMessage Interface**

```typescript
{
  messageId: number;
  from: {
    id: number;
    username: string;
    firstName: string;
  }
  chat: {
    id: number;
    type: string;
  }
  text: string;
  date: number;
}
```

### 7. Implementation Phases

#### Phase 1: Foundation (Week 1)

- [x] Set up environment configuration
- [ ] Install required dependencies
- [ ] Create Telegram module structure
- [ ] Implement basic configuration service

#### Phase 2: Core Functionality (Week 2)

- [ ] Implement TelegramService
- [ ] Create send message functionality
- [ ] Add error handling and retry logic
- [ ] Implement rate limiting

#### Phase 3: API Development (Week 3)

- [ ] Create REST endpoints
- [ ] Implement webhook receiver
- [ ] Add request validation
- [ ] Create DTOs and interfaces

#### Phase 4: Testing & Documentation (Week 4)

- [ ] Write unit tests
- [ ] Write integration tests
- [ ] Create API documentation
- [ ] Add code examples

#### Phase 5: Deployment & Monitoring (Week 5)

- [ ] Set up logging
- [ ] Configure monitoring
- [ ] Deploy to staging
- [ ] Production deployment

### 8. API Documentation

#### Authentication

All Telegram Bot API calls require the bot token in the URL:

```
https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/sendMessage
```

#### Rate Limits

- 30 messages per second to the same group
- 1 message per second to the same private chat
- 20 different chats per second

#### Error Codes

- `400`: Bad Request - Invalid parameters
- `401`: Unauthorized - Invalid bot token
- `403`: Forbidden - Bot blocked by user
- `404`: Not Found - Chat not found
- `429`: Too Many Requests - Rate limit exceeded
- `500`: Internal Server Error - Telegram API error

### 9. Security Considerations

1. **Token Management**
   - Never hardcode tokens in source code
   - Use environment variables exclusively
   - Rotate tokens periodically
   - Implement token validation on startup

2. **Webhook Security**
   - Validate webhook requests
   - Use webhook secret for verification
   - Implement IP whitelisting if possible
   - Use HTTPS for webhook URL

3. **Data Privacy**
   - Don't log sensitive message content
   - Sanitize logs
   - Comply with data retention policies
   - Implement message encryption if needed

### 10. Testing Strategy

#### Unit Tests

- TelegramService methods
- Configuration validation
- DTO validation
- Error handling logic

#### Integration Tests

- API endpoint responses
- Telegram API calls (mocked)
- Webhook processing
- Error scenarios

#### Manual Testing

- Send actual messages to Telegram
- Verify message delivery
- Test rate limiting
- Verify error handling

### 11. Monitoring & Logging

#### Metrics to Track

- Messages sent per minute
- Failed message attempts
- API response times
- Error rates
- Webhook processing time

#### Logging Strategy

- INFO: Successful operations
- WARN: Retry attempts, rate limiting
- ERROR: Failed operations, exceptions
- DEBUG: Detailed request/response data

### 12. Future Enhancements

1. **Advanced Features**
   - Support for inline keyboards
   - Media message support (photos, videos)
   - Command parsing and handling
   - Multi-language support

2. **Integrations**
   - Database logging of messages
   - Queue system for message processing
   - Analytics dashboard
   - Admin notification system

3. **Performance**
   - Message batching
   - Caching layer
   - Connection pooling optimization
   - Background job processing

### 13. Risks & Mitigation

| Risk                  | Impact | Likelihood | Mitigation                              |
| --------------------- | ------ | ---------- | --------------------------------------- |
| Telegram API downtime | High   | Low        | Implement retry logic, queue messages   |
| Rate limiting         | Medium | Medium     | Implement rate limiter, message queuing |
| Token exposure        | High   | Low        | Use env variables, never commit .env    |
| Network failures      | Medium | Medium     | Implement circuit breaker, fallback     |

### 14. References

- [Telegram Bot API Documentation](https://core.telegram.org/bots/api)
- [NestJS Documentation](https://docs.nestjs.com)
- [NestJS Config Module](https://docs.nestjs.com/techniques/configuration)
- [Axios HTTP Client](https://axios-http.com/docs/intro)

---

## Appendix

### A. Example Usage

```typescript
// Send a simple message
await telegramService.sendMessage({
  text: 'Hello from be-montrack!',
});

// Send a formatted message
await telegramService.sendMessage({
  text: '*Bold* _italic_ `code`',
  parseMode: 'Markdown',
});

// Send to specific chat
await telegramService.sendMessage({
  text: 'Admin alert!',
  chatId: '987654321',
});
```

### B. Environment Setup Example

```bash
# .env.example
TELEGRAM_BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrsTUVwxyz
TELEGRAM_CHAT_ID=-1001234567890
PORT=3000
NODE_ENV=development
```

### C. Troubleshooting Guide

**Issue**: "Unauthorized" error

- Solution: Verify bot token is correct

**Issue**: "Chat not found" error

- Solution: Verify chat ID is correct and bot is member of chat

**Issue**: "Too Many Requests" error

- Solution: Implement rate limiting, reduce message frequency

**Issue**: Messages not received

- Solution: Check bot permissions, verify chat ID, check bot is not blocked

---

**Document Version**: 1.0  
**Last Updated**: 2026-08-01  
**Author**: Development Team  
**Status**: Active
