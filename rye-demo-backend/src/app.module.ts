import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SyncModule } from './sync/sync.module';
import { AuthModule } from './auth/auth.module';
import { QboModule } from './qbo/qbo.module';

@Module({
  imports: [QboModule, SyncModule, AuthModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
