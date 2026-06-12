import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class InvoiceRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getInvoices(companyId: string) {
    return this.prisma.qBOInvoiceCache.findMany({
      where: { companyId },
      orderBy: { txnDate: 'desc' },
    });
  }

  async countInvoices(companyId: string) {
    return this.prisma.qBOInvoiceCache.count({
      where: { companyId },
    });
  }

  async upsertInvoice(companyId: string, qboId: string, data: any) {
    return this.prisma.qBOInvoiceCache.upsert({
      where: { companyId_qboId: { companyId, qboId } },
      update: {
        docNumber: data.docNumber,
        customerId: data.customerId,
        customerName: data.customerName,
        totalAmount: data.totalAmount,
        balance: data.balance,
        status: data.status,
        txnDate: data.txnDate,
        dueDate: data.dueDate,
      },
      create: {
        companyId,
        qboId,
        docNumber: data.docNumber,
        customerId: data.customerId,
        customerName: data.customerName,
        totalAmount: data.totalAmount,
        balance: data.balance,
        status: data.status,
        txnDate: data.txnDate,
        dueDate: data.dueDate,
      },
    });
  }

  async createInvoice(companyId: string, data: any) {
    return this.prisma.qBOInvoiceCache.create({
      data: {
        companyId,
        qboId: data.qboId,
        docNumber: data.docNumber,
        customerId: data.customerId,
        customerName: data.customerName,
        totalAmount: data.totalAmount,
        balance: data.balance,
        status: data.status,
        txnDate: data.txnDate,
        dueDate: data.dueDate,
      },
    });
  }

  async updateInvoice(companyId: string, qboId: string, data: any) {
    return this.prisma.qBOInvoiceCache.update({
      where: { companyId_qboId: { companyId, qboId } },
      data: {
        balance: data.balance,
        status: data.status,
      },
    });
  }

  async getBills(companyId: string) {
    return this.prisma.qBOBillCache.findMany({
      where: { companyId },
      orderBy: { txnDate: 'desc' },
    });
  }

  async upsertBill(companyId: string, qboId: string, data: any) {
    return this.prisma.qBOBillCache.upsert({
      where: { companyId_qboId: { companyId, qboId } },
      update: {
        docNumber: data.docNumber,
        vendorId: data.vendorId,
        vendorName: data.vendorName,
        totalAmount: data.totalAmount,
        balance: data.balance,
        status: data.status,
        txnDate: data.txnDate,
        dueDate: data.dueDate,
      },
      create: {
        companyId,
        qboId,
        docNumber: data.docNumber,
        vendorId: data.vendorId,
        vendorName: data.vendorName,
        totalAmount: data.totalAmount,
        balance: data.balance,
        status: data.status,
        txnDate: data.txnDate,
        dueDate: data.dueDate,
      },
    });
  }

  async createBill(companyId: string, data: any) {
    return this.prisma.qBOBillCache.create({
      data: {
        companyId,
        qboId: data.qboId,
        docNumber: data.docNumber,
        vendorId: data.vendorId,
        vendorName: data.vendorName,
        totalAmount: data.totalAmount,
        balance: data.balance,
        status: data.status,
        txnDate: data.txnDate,
        dueDate: data.dueDate,
      },
    });
  }

  async updateBill(companyId: string, qboId: string, data: any) {
    return this.prisma.qBOBillCache.update({
      where: { companyId_qboId: { companyId, qboId } },
      data: {
        balance: data.balance,
        status: data.status,
      },
    });
  }
}
