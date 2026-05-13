import { Module } from '@nestjs/common';
import { SqsConsumer }     from './sqs.consumer';
import { ProcessorModule } from '../processor/processor.module';
@Module({ imports: [ProcessorModule], providers: [SqsConsumer] })
export class SqsModule {}
