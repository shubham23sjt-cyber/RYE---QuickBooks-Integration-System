import {
  Controller,
  Post,
  Get,
  UseGuards,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { SyncService } from './sync.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaService } from '../prisma.service';

@Controller('sync')
export class SyncController {
  constructor(
    private readonly syncService: SyncService,
    private readonly prisma: PrismaService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post('trigger')
  async trigger(@Req() req: any) {
    const company = await this.prisma.company.findFirst({
      where: { userId: req.user.sub },
    });
    if (!company) {
      throw new UnauthorizedException('No company associated with this user');
    }
    return this.syncService.triggerSync(company.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('status')
  async getStatus(@Req() req: any) {
    const company = await this.prisma.company.findFirst({
      where: { userId: req.user.sub },
    });
    if (!company) {
      throw new UnauthorizedException('No company associated with this user');
    }
    return this.syncService.getSyncStatus(company.id);
  }
}
