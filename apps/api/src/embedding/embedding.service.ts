import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
@Injectable()
export class EmbeddingService {
  private readonly logger = new Logger(EmbeddingService.name);
  constructor(private prisma: PrismaService) {}
  extractText(_buf: Buffer): string {
    // TODO: pdf-parse
    return 'mock extracted text';
  }
  chunkText(text: string): string[] {
    // TODO: sliding window chunking
    return [text.slice(0, 500)].filter(Boolean);
  }
  async embedText(_text: string): Promise<number[]> {
    // TODO: OpenAI embeddings API
    return new Array(1536).fill(0);
  }
  async processAndStore(documentId: string, pdfBuffer: Buffer): Promise<void> {
    const chunks = this.chunkText(this.extractText(pdfBuffer));
    for (let i = 0; i < chunks.length; i++) {
      const vector = `[${(await this.embedText(chunks[i])).join(',')}]`;
      await this.prisma.$executeRaw`
        INSERT INTO "DocumentChunk" (id, "documentId", content, "chunkIndex", embedding, "createdAt")
        VALUES (gen_random_uuid()::text, ${documentId}, ${chunks[i]}, ${i}, ${vector}::vector, NOW())
      `;
    }
  }
}
