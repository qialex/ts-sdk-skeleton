import { Injectable, Logger } from '@nestjs/common';
import { PrismaService }       from '../prisma/prisma.service';
import { StorageService }      from '../storage/storage.service';
import { EmbeddingService }    from '../embedding/embedding.service';
import { NotificationService } from '../notification/notification.service';

export interface ProcessJob { documentId: string; s3Key: string; userId: string; }

@Injectable()
export class ProcessorService {
  private readonly logger = new Logger(ProcessorService.name);
  constructor(
    private prisma:       PrismaService,
    private storage:      StorageService,
    private embedding:    EmbeddingService,
    private notification: NotificationService,
  ) {}

  async process({ documentId, s3Key, userId }: ProcessJob): Promise<void> {
    const [user, doc] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId } }),
      this.prisma.document.findUnique({ where: { id: documentId } }),
    ]);
    if (!user || !doc) throw new Error('User or document not found');
    try {
      await this.prisma.document.update({ where: { id: documentId }, data: { status: 'PROCESSING' } });
      const pdfBuffer = await this.storage.download(s3Key);
      await this.embedding.processAndStore(documentId, pdfBuffer);
      await this.prisma.document.update({ where: { id: documentId }, data: { status: 'PROCESSED' } });
      await this.notification.notifyProcessed(documentId, userId, user.email, doc.filename);
      this.logger.log(`Document ${documentId} processed`);
    } catch (err) {
      this.logger.error(`Document ${documentId} failed`, err);
      await this.prisma.document.update({ where: { id: documentId }, data: { status: 'FAILED' } });
      await this.notification.notifyFailed(documentId, userId, user.email, doc.filename);
      throw err;
    }
  }
}
