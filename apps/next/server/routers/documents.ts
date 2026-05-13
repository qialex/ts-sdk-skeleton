import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { router, protectedProc } from '../trpc';

export const documentsRouter = router({
  list: protectedProc.query(({ ctx }) =>
    ctx.prisma.document.findMany({
      where: { userId: ctx.user.id }, orderBy: { createdAt: 'desc' },
      include: { _count: { select: { messages: true } } },
    })
  ),

  status: protectedProc
    .input(z.object({ documentId: z.string() }))
    .query(async ({ ctx, input }) => {
      const doc = await ctx.prisma.document.findUnique({
        where: { id: input.documentId }, select: { id: true, status: true, userId: true },
      });
      if (!doc) throw new TRPCError({ code: 'NOT_FOUND' });
      if (doc.userId !== ctx.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      return doc;
    }),

  ask: protectedProc
    .input(z.object({ documentId: z.string(), question: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const doc = await ctx.prisma.document.findUnique({ where: { id: input.documentId } });
      if (!doc) throw new TRPCError({ code: 'NOT_FOUND' });
      if (doc.userId !== ctx.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      if (doc.status !== 'PROCESSED') throw new TRPCError({ code: 'BAD_REQUEST', message: 'Document not ready' });
      // TODO: embedText(question) → pgvector search → Anthropic call
      const answer = `[TODO] Mock answer for: ${input.question}`;
      return ctx.prisma.message.create({ data: { documentId: input.documentId, question: input.question, answer } });
    }),
});
