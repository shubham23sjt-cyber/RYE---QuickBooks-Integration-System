import { Module } from '@nestjs/common';
import { SyncGateway } from './sync.gateway';
import { SyncService } from './sync.service';
import { SyncController } from './sync.controller';
import { PrismaService } from '../prisma.service';

@Module({
  providers: [SyncGateway, SyncService, PrismaService],
  controllers: [SyncController],
})
export class SyncModule {}
