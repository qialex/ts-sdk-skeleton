import { Module } from '@nestjs/common';
import { ProcessorService }   from './processor.service';
import { StorageModule }      from '../storage/storage.module';
import { EmbeddingModule }    from '../embedding/embedding.module';
import { NotificationModule } from '../notification/notification.module';
@Module({ imports: [StorageModule, EmbeddingModule, NotificationModule], providers: [ProcessorService], exports: [ProcessorService] })
export class ProcessorModule {}
