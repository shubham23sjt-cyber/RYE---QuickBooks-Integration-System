import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class CustomerRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getCustomers(companyId: string) {
    return this.prisma.qBOCustomerCache.findMany({
      where: { companyId },
      orderBy: { displayName: 'asc' },
    });
  }

  async findCustomer(companyId: string, qboId: string) {
    return this.prisma.qBOCustomerCache.findUnique({
      where: { companyId_qboId: { companyId, qboId } },
    });
  }

  async countCustomers(companyId: string) {
    return this.prisma.qBOCustomerCache.count({
      where: { companyId },
    });
  }

  async upsertCustomer(companyId: string, qboId: string, data: any) {
    return this.prisma.qBOCustomerCache.upsert({
      where: { companyId_qboId: { companyId, qboId } },
      update: {
        displayName: data.displayName,
        email: data.email,
        phone: data.phone,
        companyName: data.companyName,
        active: data.active,
      },
      create: {
        companyId,
        qboId,
        displayName: data.displayName,
        email: data.email,
        phone: data.phone,
        companyName: data.companyName,
        active: data.active,
      },
    });
  }

  async createCustomer(companyId: string, data: any) {
    return this.prisma.qBOCustomerCache.create({
      data: {
        companyId,
        qboId: data.qboId,
        displayName: data.displayName,
        email: data.email,
        phone: data.phone,
        companyName: data.companyName,
        active: data.active,
      },
    });
  }

  async updateCustomer(companyId: string, qboId: string, data: any) {
    return this.prisma.qBOCustomerCache.update({
      where: { companyId_qboId: { companyId, qboId } },
      data: {
        displayName: data.displayName,
        email: data.email,
        phone: data.phone,
        companyName: data.companyName,
        active: data.active,
      },
    });
  }

  async getVendors(companyId: string) {
    return this.prisma.qBOVendorCache.findMany({
      where: { companyId },
      orderBy: { displayName: 'asc' },
    });
  }

  async findVendor(companyId: string, qboId: string) {
    return this.prisma.qBOVendorCache.findUnique({
      where: { companyId_qboId: { companyId, qboId } },
    });
  }

  async upsertVendor(companyId: string, qboId: string, data: any) {
    return this.prisma.qBOVendorCache.upsert({
      where: { companyId_qboId: { companyId, qboId } },
      update: {
        displayName: data.displayName,
        email: data.email,
        phone: data.phone,
        companyName: data.companyName,
        active: data.active,
      },
      create: {
        companyId,
        qboId,
        displayName: data.displayName,
        email: data.email,
        phone: data.phone,
        companyName: data.companyName,
        active: data.active,
      },
    });
  }
}
