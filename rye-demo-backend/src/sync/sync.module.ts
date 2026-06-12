import { Module, forwardRef } from '@nestjs/common';
import { SyncGateway } from './sync.gateway';
import { SyncService } from './sync.service';
import { SyncController } from './sync.controller';
import { PrismaService } from '../prisma.service';
import { QboModule } from '../qbo/qbo.module';

@Module({
  imports: [forwardRef(() => QboModule)],
  providers: [SyncGateway, SyncService, PrismaService],
  controllers: [SyncController],
  exports: [SyncGateway],
})
export class SyncModule {}
