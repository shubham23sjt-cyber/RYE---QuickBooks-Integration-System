import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class AccountRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getAccounts(companyId: string) {
    return this.prisma.qBOAccountCache.findMany({
      where: { companyId },
      orderBy: { name: 'asc' },
    });
  }

  async findAccount(companyId: string, qboId: string) {
    return this.prisma.qBOAccountCache.findUnique({
      where: { companyId_qboId: { companyId, qboId } },
    });
  }

  async countAccounts(companyId: string) {
    return this.prisma.qBOAccountCache.count({
      where: { companyId },
    });
  }

  async upsertAccount(companyId: string, qboId: string, data: any) {
    return this.prisma.qBOAccountCache.upsert({
      where: { companyId_qboId: { companyId, qboId } },
      update: {
        name: data.name,
        accountType: data.accountType,
        currentBalance: Number(data.currentBalance || 0),
      },
      create: {
        companyId,
        qboId,
        name: data.name,
        accountType: data.accountType,
        currentBalance: Number(data.currentBalance || 0),
      },
    });
  }

  async createAccount(companyId: string, data: any) {
    return this.prisma.qBOAccountCache.create({
      data: {
        companyId,
        qboId: data.qboId,
        name: data.name,
        accountType: data.accountType,
        currentBalance: Number(data.currentBalance || 0),
      },
    });
  }

  async updateAccount(companyId: string, qboId: string, data: any) {
    return this.prisma.qBOAccountCache.update({
      where: { companyId_qboId: { companyId, qboId } },
      data: {
        name: data.name,
        accountType: data.accountType,
        currentBalance: Number(data.currentBalance || 0),
      },
    });
  }
}
