import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SQSClient, ReceiveMessageCommand, DeleteMessageCommand } from '@aws-sdk/client-sqs';
import { ProcessorService, ProcessJob } from '../processor/processor.service';

@Injectable()
export class SqsConsumer implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SqsConsumer.name);
  private readonly sqs: SQSClient;
  private readonly queueUrl: string;
  private running = true;

  constructor(private config: ConfigService, private processor: ProcessorService) {
    this.queueUrl = config.getOrThrow('SQS_QUEUE_URL');
    this.sqs = new SQSClient({
      region: config.getOrThrow('AWS_REGION'),
      ...(config.get('SQS_ENDPOINT') && { endpoint: config.get('SQS_ENDPOINT') }),
    });
  }

  onModuleInit()    { this.logger.log('SQS consumer started'); this.poll(); }
  onModuleDestroy() { this.running = false; }

  private async poll() {
    while (this.running) {
      try {
        const result = await this.sqs.send(new ReceiveMessageCommand({
          QueueUrl: this.queueUrl, MaxNumberOfMessages: 1,
          WaitTimeSeconds: 20, VisibilityTimeout: 3600,
        }));
        for (const msg of result.Messages ?? []) await this.handle(msg);
      } catch (err) {
        this.logger.error('SQS poll error', err);
        await new Promise(r => setTimeout(r, 5000));
      }
    }
  }

  private async handle(msg: { Body?: string; ReceiptHandle?: string }) {
    let job: ProcessJob;
    try { job = JSON.parse(msg.Body!); }
    catch { await this.delete(msg.ReceiptHandle!); return; }
    try {
      await this.processor.process(job);
      await this.delete(msg.ReceiptHandle!); // only delete on success
    } catch {} // on failure: SQS retries → DLQ after maxReceiveCount
  }

  private delete(receipt: string) {
    return this.sqs.send(new DeleteMessageCommand({ QueueUrl: this.queueUrl, ReceiptHandle: receipt }));
  }
}
