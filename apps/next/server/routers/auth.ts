import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import * as bcrypt from 'bcrypt';
import * as jose from 'jose';
import { router, publicProc, protectedProc } from '../trpc';

const secret = new TextEncoder().encode(process.env.JWT_SECRET!);

export const authRouter = router({
  register: publicProc
    .input(z.object({ email: z.string().email(), password: z.string().min(8) }))
    .mutation(async ({ ctx, input }) => {
      const exists = await ctx.prisma.user.findUnique({ where: { email: input.email } });
      if (exists) throw new TRPCError({ code: 'CONFLICT', message: 'Email already registered' });
      const hash = await bcrypt.hash(input.password, 12);
      const user = await ctx.prisma.user.create({ data: { email: input.email, password: hash } });
      const token = await new jose.SignJWT({ sub: user.id, email: user.email })
        .setProtectedHeader({ alg: 'HS256' }).setExpirationTime('7d').sign(secret);
      return { token, email: user.email };
    }),

  login: publicProc
    .input(z.object({ email: z.string().email(), password: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const user = await ctx.prisma.user.findUnique({ where: { email: input.email } });
      if (!user || !await bcrypt.compare(input.password, user.password))
        throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Invalid credentials' });
      const token = await new jose.SignJWT({ sub: user.id, email: user.email })
        .setProtectedHeader({ alg: 'HS256' }).setExpirationTime('7d').sign(secret);
      return { token, email: user.email };
    }),

  me: protectedProc.query(({ ctx }) => ctx.user),
});
