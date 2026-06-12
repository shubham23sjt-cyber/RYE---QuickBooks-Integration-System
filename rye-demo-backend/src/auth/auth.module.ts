import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { PrismaService } from '../prisma.service';
import { JwtModule } from '@nestjs/jwt';
import { QboModule } from '../qbo/qbo.module';

@Module({
  imports: [
    QboModule,
    JwtModule.register({
      global: true,
      secret:
        process.env.JWT_SECRET || 'rye_demo_secret_key_change_in_production',
      signOptions: { expiresIn: '7d' },
    }),
  ],
  providers: [AuthService, PrismaService],
  controllers: [AuthController],
})
export class AuthModule {}
