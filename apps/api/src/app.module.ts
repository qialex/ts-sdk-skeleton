import { Module } from '@nestjs/common';
import { ConfigModule }       from '@nestjs/config';
import { PrismaModule }       from './prisma/prisma.module';
import { StorageModule }      from './storage/storage.module';
import { EmbeddingModule }    from './embedding/embedding.module';
import { NotificationModule } from './notification/notification.module';
import { ProcessorModule }    from './processor/processor.module';
import { SqsModule }          from './sqs/sqs.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule, StorageModule, EmbeddingModule, NotificationModule, ProcessorModule, SqsModule,
  ],
})
export class AppModule {}
