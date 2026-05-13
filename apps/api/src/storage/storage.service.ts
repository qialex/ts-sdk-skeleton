import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { Readable } from 'stream';
@Injectable()
export class StorageService {
  private s3: S3Client;
  private bucket: string;
  constructor(private config: ConfigService) {
    this.bucket = config.getOrThrow('S3_BUCKET');
    this.s3 = new S3Client({
      region: config.getOrThrow('AWS_REGION'),
      ...(config.get('S3_ENDPOINT') && { endpoint: config.get('S3_ENDPOINT'), forcePathStyle: true }),
    });
  }
  async download(key: string): Promise<Buffer> {
    const res = await this.s3.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    const chunks: Buffer[] = [];
    for await (const c of res.Body as Readable) chunks.push(Buffer.from(c));
    return Buffer.concat(chunks);
  }
}
