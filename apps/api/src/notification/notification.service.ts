import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import Redis from 'ioredis';
@Injectable()
export class NotificationService implements OnModuleInit {
  private readonly logger = new Logger(NotificationService.name);
  private publisher: Redis;
  private ses: SESClient;
  constructor(private config: ConfigService) {
    this.ses = new SESClient({
      region: config.getOrThrow('AWS_REGION'),
      ...(config.get('SES_ENDPOINT') && { endpoint: config.get('SES_ENDPOINT') }),
    });
  }
  async onModuleInit() {
    this.publisher = new Redis(this.config.getOrThrow('REDIS_URL'));
  }
  async notifyProcessed(documentId: string, userId: string, email: string, filename: string) {
    await this.publisher.publish('document:processed', JSON.stringify({ documentId, userId, status: 'PROCESSED' }));
    // TODO: SES email
    this.logger.log(`Notified ${email} — ${filename} ready`);
  }
  async notifyFailed(documentId: string, userId: string, email: string, filename: string) {
    await this.publisher.publish('document:processed', JSON.stringify({ documentId, userId, status: 'FAILED' }));
    this.logger.warn(`Notified ${email} — ${filename} failed`);
  }
}
