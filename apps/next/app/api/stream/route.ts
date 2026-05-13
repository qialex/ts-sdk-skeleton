import { NextRequest } from 'next/server';
import Redis from 'ioredis';
import * as jose from 'jose';

// Singleton Redis subscriber per Next.js process
let subscriber: Redis | null = null;
const connections = new Map<string, Set<(data: string) => void>>();

function getSubscriber() {
  if (!subscriber) {
    subscriber = new Redis(process.env.REDIS_URL!);
    subscriber.subscribe('document:processed');
    subscriber.on('message', (_ch: string, msg: string) => {
      try { const { documentId } = JSON.parse(msg); connections.get(documentId)?.forEach(fn => fn(msg)); } catch {}
    });
  }
  return subscriber;
}

export async function GET(req: NextRequest) {
  const token = req.cookies.get('token')?.value ?? req.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return new Response('Unauthorized', { status: 401 });
  try { await jose.jwtVerify(token, new TextEncoder().encode(process.env.JWT_SECRET!)); } catch { return new Response('Unauthorized', { status: 401 }); }

  const documentId = req.nextUrl.searchParams.get('documentId');
  if (!documentId) return new Response('documentId required', { status: 400 });

  getSubscriber();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: string) => controller.enqueue(encoder.encode(`data: ${data}\n\n`));
      if (!connections.has(documentId)) connections.set(documentId, new Set());
      connections.get(documentId)!.add(send);
      const hb = setInterval(() => controller.enqueue(encoder.encode(': heartbeat\n\n')), 30_000);
      req.signal.addEventListener('abort', () => {
        clearInterval(hb);
        connections.get(documentId)?.delete(send);
        if (!connections.get(documentId)?.size) connections.delete(documentId);
        controller.close();
      });
    },
  });

  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' } });
}
