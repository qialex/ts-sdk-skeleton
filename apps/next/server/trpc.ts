import { initTRPC, TRPCError } from '@trpc/server';
import { cookies } from 'next/headers';
import { PrismaClient } from '@fintech/database';
import * as jose from 'jose';

const prisma = new PrismaClient();

export const createContext = async () => {
  const cookieStore = await cookies();
  const token = cookieStore.get('token')?.value;
  let user: { id: string; email: string } | null = null;
  if (token) {
    try {
      const secret = new TextEncoder().encode(process.env.JWT_SECRET!);
      const { payload } = await jose.jwtVerify(token, secret);
      user = { id: payload.sub as string, email: payload.email as string };
    } catch {}
  }
  return { prisma, user };
};

export type Context = Awaited<ReturnType<typeof createContext>>;
const t = initTRPC.context<Context>().create();
export const router        = t.router;
export const publicProc    = t.procedure;
export const protectedProc = t.procedure.use(({ ctx, next }) => {
  if (!ctx.user) throw new TRPCError({ code: 'UNAUTHORIZED' });
  return next({ ctx: { ...ctx, user: ctx.user } });
});
