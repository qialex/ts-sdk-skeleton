import { router }          from './trpc';
import { authRouter }      from './routers/auth';
import { documentsRouter } from './routers/documents';
import { messagesRouter }  from './routers/messages';

export const appRouter = router({ auth: authRouter, documents: documentsRouter, messages: messagesRouter });
export type AppRouter = typeof appRouter;
