import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { QboService } from './qbo.service';
import { PrismaService } from '../prisma.service';
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'rye_demo_secret',
      signOptions: { expiresIn: '7d' },
    }),
  ],
  providers: [AuthService, QboService, PrismaService],
  controllers: [AuthController],
})
export class AuthModule {}
