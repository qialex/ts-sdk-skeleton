import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { router, protectedProc } from '../trpc';

export const messagesRouter = router({
  list: protectedProc
    .input(z.object({ documentId: z.string() }))
    .query(async ({ ctx, input }) => {
      const doc = await ctx.prisma.document.findUnique({ where: { id: input.documentId }, select: { userId: true } });
      if (!doc) throw new TRPCError({ code: 'NOT_FOUND' });
      if (doc.userId !== ctx.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      return ctx.prisma.message.findMany({ where: { documentId: input.documentId }, orderBy: { createdAt: 'asc' } });
    }),
});
