import { NextRequest, NextResponse } from 'next/server';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { PrismaClient } from '@fintech/database';
import * as jose from 'jose';
import { randomUUID } from 'crypto';

const prisma = new PrismaClient();
const s3 = new S3Client({
  region: process.env.AWS_REGION!,
  ...(process.env.S3_ENDPOINT && { endpoint: process.env.S3_ENDPOINT, forcePathStyle: true }),
});
const sqs = new SQSClient({
  region: process.env.AWS_REGION!,
  ...(process.env.SQS_ENDPOINT && { endpoint: process.env.SQS_ENDPOINT }),
});

async function getUser(req: NextRequest) {
  const token = req.cookies.get('token')?.value ?? req.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return null;
  try {
    const { payload } = await jose.jwtVerify(token, new TextEncoder().encode(process.env.JWT_SECRET!));
    return { id: payload.sub as string, email: payload.email as string };
  } catch { return null; }
}

export async function POST(req: NextRequest) {
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const form = await req.formData();
  const file = form.get('file') as File | null;
  if (!file) return NextResponse.json({ error: 'No file' }, { status: 400 });
  if (file.type !== 'application/pdf') return NextResponse.json({ error: 'PDF only' }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  const s3Key  = `documents/${user.id}/${randomUUID()}.pdf`;

  // 1. Upload to S3
  await s3.send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: s3Key, Body: buffer, ContentType: 'application/pdf' }));

  // 2. Save Document row
  const document = await prisma.document.create({
    data: { userId: user.id, filename: file.name, s3Key, sizeBytes: file.size, status: 'PENDING' },
  });

  // 3. Send to SQS → NestJS picks up
  await sqs.send(new SendMessageCommand({
    QueueUrl: process.env.SQS_QUEUE_URL!,
    MessageBody: JSON.stringify({ documentId: document.id, s3Key, userId: user.id }),
  }));

  return NextResponse.json(document);
}
