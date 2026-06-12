import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { RealQboAdapter } from './real-qbo.adapter';
import { MockQboAdapter } from './mock-qbo.adapter';

export abstract class IQboGateway {
  abstract findAccounts(companyId: string, query: any): Promise<any>;
  abstract findInvoices(companyId: string, query: any): Promise<any>;
  abstract createInvoice(companyId: string, invoice: any): Promise<any>;
  abstract getInvoice(companyId: string, id: string): Promise<any>;
  abstract createPayment(companyId: string, payment: any): Promise<any>;
  abstract findBills(companyId: string, query: any): Promise<any>;
  abstract createBill(companyId: string, bill: any): Promise<any>;
  abstract getBill(companyId: string, id: string): Promise<any>;
  abstract createBillPayment(companyId: string, billPayment: any): Promise<any>;
  abstract findCustomers(companyId: string, query: any): Promise<any>;
  abstract createCustomer(companyId: string, customer: any): Promise<any>;
  abstract getCustomer(companyId: string, id: string): Promise<any>;
  abstract updateCustomer(companyId: string, payload: any): Promise<any>;
  abstract findVendors(companyId: string, query: any): Promise<any>;
  abstract findJournalEntries(companyId: string, query: any): Promise<any>;
  abstract createJournalEntry(companyId: string, entry: any): Promise<any>;
  abstract createAccount(companyId: string, account: any): Promise<any>;
}

@Injectable()
export class QboRoutingDispatcher implements IQboGateway {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realAdapter: RealQboAdapter,
    private readonly mockAdapter: MockQboAdapter,
  ) {}

  private async getAdapter(companyId: string): Promise<IQboGateway> {
    const connection = await this.prisma.qBOConnection.findUnique({
      where: { companyId },
    });

    if (!connection) {
      throw new UnauthorizedException(
        'No QuickBooks connection found. Please reconnect.',
      );
    }

    if (connection.realmId && connection.realmId.startsWith('mock-')) {
      return this.mockAdapter;
    }

    return this.realAdapter;
  }

  async findAccounts(companyId: string, query: any): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.findAccounts(companyId, query);
  }

  async findInvoices(companyId: string, query: any): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.findInvoices(companyId, query);
  }

  async createInvoice(companyId: string, invoice: any): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.createInvoice(companyId, invoice);
  }

  async getInvoice(companyId: string, id: string): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.getInvoice(companyId, id);
  }

  async createPayment(companyId: string, payment: any): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.createPayment(companyId, payment);
  }

  async findBills(companyId: string, query: any): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.findBills(companyId, query);
  }

  async createBill(companyId: string, bill: any): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.createBill(companyId, bill);
  }

  async getBill(companyId: string, id: string): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.getBill(companyId, id);
  }

  async createBillPayment(companyId: string, billPayment: any): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.createBillPayment(companyId, billPayment);
  }

  async findCustomers(companyId: string, query: any): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.findCustomers(companyId, query);
  }

  async createCustomer(companyId: string, customer: any): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.createCustomer(companyId, customer);
  }

  async getCustomer(companyId: string, id: string): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.getCustomer(companyId, id);
  }

  async updateCustomer(companyId: string, payload: any): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.updateCustomer(companyId, payload);
  }

  async findVendors(companyId: string, query: any): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.findVendors(companyId, query);
  }

  async findJournalEntries(companyId: string, query: any): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.findJournalEntries(companyId, query);
  }

  async createJournalEntry(companyId: string, entry: any): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.createJournalEntry(companyId, entry);
  }

  async createAccount(companyId: string, account: any): Promise<any> {
    const adapter = await this.getAdapter(companyId);
    return adapter.createAccount(companyId, account);
  }
}
