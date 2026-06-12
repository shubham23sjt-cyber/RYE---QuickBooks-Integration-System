import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { IQboGateway } from './qbo.gateway';

@Injectable()
export class MockQboAdapter implements IQboGateway {
  constructor(private readonly prisma: PrismaService) {}

  /** Ensures a default checking account row exists and returns all bank accounts for the company */
  private async ensureCashAccount(companyId: string): Promise<any> {
    const existing = await this.prisma.qBOAccountCache.findUnique({
      where: { companyId_qboId: { companyId, qboId: 'mock-bank-checking' } },
    });
    if (existing) return existing;
    // Seed with an initial balance of $45,250
    return this.prisma.qBOAccountCache.create({
      data: {
        companyId,
        qboId: 'mock-bank-checking',
        name: 'Checking',
        accountType: 'Bank',
        currentBalance: 45250.0,
      },
    });
  }

  async findAccounts(companyId: string, query: any): Promise<any> {
    await this.ensureCashAccount(companyId);
    const accounts = await this.prisma.qBOAccountCache.findMany({
      where: { companyId },
    });
    return {
      QueryResponse: {
        Account: accounts.map((acc) => ({
          Id: acc.qboId,
          Name: acc.name,
          AccountType: acc.accountType,
          CurrentBalance: acc.currentBalance,
        })),
      },
    };
  }

  async findInvoices(companyId: string, query: any): Promise<any> {
    const invoices = await this.prisma.qBOInvoiceCache.findMany({
      where: { companyId },
    });
    return {
      QueryResponse: {
        Invoice: invoices.map((inv) => ({
          Id: inv.qboId,
          DocNumber: inv.docNumber,
          CustomerRef: { value: inv.customerId, name: inv.customerName },
          TotalAmt: inv.totalAmount,
          Balance: inv.balance,
          TxnDate: inv.txnDate.toISOString(),
          DueDate: inv.dueDate.toISOString(),
        })),
      },
    };
  }

  async createInvoice(companyId: string, invoice: any): Promise<any> {
    const customerId = invoice.CustomerRef.value;
    const customer = await this.prisma.qBOCustomerCache.findUnique({
      where: { companyId_qboId: { companyId, qboId: customerId } },
    });
    const customerName = customer ? customer.displayName : 'Unknown Customer';

    return {
      Id: `mock-inv-${Math.floor(Math.random() * 100000)}`,
      DocNumber: `INV-${Math.floor(Math.random() * 9000 + 1000)}`,
      CustomerRef: {
        value: customerId,
        name: customerName,
      },
      TotalAmt: invoice.Line[0].Amount,
      Balance: invoice.Line[0].Amount,
      TxnDate: new Date().toISOString(),
      DueDate:
        invoice.DueDate ||
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    };
  }

  async getInvoice(companyId: string, id: string): Promise<any> {
    const inv = await this.prisma.qBOInvoiceCache.findUnique({
      where: { companyId_qboId: { companyId, qboId: id } },
    });
    if (!inv) throw new Error('Invoice not found');
    return {
      Id: inv.qboId,
      DocNumber: inv.docNumber,
      Balance: inv.balance,
      TotalAmt: inv.totalAmount,
      TxnDate: inv.txnDate.toISOString(),
      DueDate: inv.dueDate.toISOString(),
      CustomerRef: { name: inv.customerName },
    };
  }

  async createPayment(companyId: string, payment: any): Promise<any> {
    const invoiceId = payment.Line[0].LinkedTxn[0].TxnId;
    const amount = payment.TotalAmt;
    const inv = await this.prisma.qBOInvoiceCache.findUnique({
      where: { companyId_qboId: { companyId, qboId: invoiceId } },
    });
    if (!inv) throw new Error('Invoice not found');

    const newBalance = Math.max(0, inv.balance - amount);
    await this.prisma.qBOInvoiceCache.update({
      where: { companyId_qboId: { companyId, qboId: invoiceId } },
      data: {
        balance: newBalance,
        status: newBalance === 0 ? 'PAID' : 'UNPAID',
      },
    });

    return { Id: `mock-pmt-${Math.floor(Math.random() * 100000)}` };
  }

  async findBills(companyId: string, query: any): Promise<any> {
    const bills = await this.prisma.qBOBillCache.findMany({
      where: { companyId },
    });
    return {
      QueryResponse: {
        Bill: bills.map((bill) => ({
          Id: bill.qboId,
          DocNumber: bill.docNumber,
          VendorRef: { value: bill.vendorId, name: bill.vendorName },
          TotalAmt: bill.totalAmount,
          Balance: bill.balance,
          TxnDate: bill.txnDate.toISOString(),
          DueDate: bill.dueDate.toISOString(),
        })),
      },
    };
  }

  async createBill(companyId: string, bill: any): Promise<any> {
    const vendorId = bill.VendorRef.value;
    const vendor = await this.prisma.qBOVendorCache.findUnique({
      where: { companyId_qboId: { companyId, qboId: vendorId } },
    });
    const vendorName = vendor ? vendor.displayName : 'Unknown Vendor';

    return {
      Id: `mock-bill-${Math.floor(Math.random() * 100000)}`,
      DocNumber: `BILL-${Math.floor(Math.random() * 9000 + 1000)}`,
      VendorRef: {
        value: vendorId,
        name: vendorName,
      },
      TotalAmt: bill.Line[0].Amount,
      Balance: bill.Line[0].Amount,
      TxnDate: new Date().toISOString(),
      DueDate:
        bill.DueDate ||
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    };
  }

  async getBill(companyId: string, id: string): Promise<any> {
    const bill = await this.prisma.qBOBillCache.findUnique({
      where: { companyId_qboId: { companyId, qboId: id } },
    });
    if (!bill) throw new Error('Bill not found');
    return {
      Id: bill.qboId,
      DocNumber: bill.docNumber,
      Balance: bill.balance,
      TotalAmt: bill.totalAmount,
      TxnDate: bill.txnDate.toISOString(),
      DueDate: bill.dueDate.toISOString(),
      VendorRef: { name: bill.vendorName },
    };
  }

  async createBillPayment(companyId: string, billPayment: any): Promise<any> {
    const billId = billPayment.Line[0].LinkedTxn[0].TxnId;
    const amount = billPayment.TotalAmt;
    const bill = await this.prisma.qBOBillCache.findUnique({
      where: { companyId_qboId: { companyId, qboId: billId } },
    });
    if (!bill) throw new Error('Bill not found');

    const newBalance = Math.max(0, bill.balance - amount);

    // 1. Reduce bill balance
    await this.prisma.qBOBillCache.update({
      where: { companyId_qboId: { companyId, qboId: billId } },
      data: {
        balance: newBalance,
        status: newBalance === 0 ? 'PAID' : 'UNPAID',
      },
    });

    // 2. Deduct cash from the bank account (cash decreases when bills are paid)
    const cashAccount = await this.ensureCashAccount(companyId);
    const newCashBalance = Math.max(0, cashAccount.currentBalance - amount);
    await this.prisma.qBOAccountCache.update({
      where: { companyId_qboId: { companyId, qboId: 'mock-bank-checking' } },
      data: { currentBalance: newCashBalance },
    });

    return { Id: `mock-billpmt-${Math.floor(Math.random() * 100000)}` };
  }

  async findCustomers(companyId: string, query: any): Promise<any> {
    const customers = await this.prisma.qBOCustomerCache.findMany({
      where: { companyId },
    });
    return {
      QueryResponse: {
        Customer: customers.map((cust) => ({
          Id: cust.qboId,
          DisplayName: cust.displayName,
          PrimaryEmailAddr: cust.email ? { Address: cust.email } : null,
          PrimaryPhone: cust.phone ? { FreeFormNumber: cust.phone } : null,
          CompanyName: cust.companyName,
          Active: cust.active,
        })),
      },
    };
  }

  async createCustomer(companyId: string, customer: any): Promise<any> {
    return {
      Id: `mock-cust-${Math.floor(Math.random() * 100000)}`,
      DisplayName: customer.DisplayName,
      PrimaryEmailAddr: customer.PrimaryEmailAddr,
      PrimaryPhone: customer.PrimaryPhone,
      CompanyName: customer.CompanyName,
      Active: true,
    };
  }

  async getCustomer(companyId: string, id: string): Promise<any> {
    const cust = await this.prisma.qBOCustomerCache.findUnique({
      where: { companyId_qboId: { companyId, qboId: id } },
    });
    if (!cust) throw new Error('Customer not found');
    return {
      Id: cust.qboId,
      SyncToken: '1',
      DisplayName: cust.displayName,
      PrimaryEmailAddr: cust.email ? { Address: cust.email } : null,
      PrimaryPhone: cust.phone ? { FreeFormNumber: cust.phone } : null,
      CompanyName: cust.companyName,
      Active: cust.active,
    };
  }

  async updateCustomer(companyId: string, payload: any): Promise<any> {
    return {
      Id: payload.Id,
      SyncToken: String(Number(payload.SyncToken || 0) + 1),
      DisplayName: payload.DisplayName,
      PrimaryEmailAddr: payload.PrimaryEmailAddr,
      PrimaryPhone: payload.PrimaryPhone,
      CompanyName: payload.CompanyName,
      Active: payload.Active !== undefined ? payload.Active : true,
    };
  }

  async findVendors(companyId: string, query: any): Promise<any> {
    const vendors = await this.prisma.qBOVendorCache.findMany({
      where: { companyId },
    });
    return {
      QueryResponse: {
        Vendor: vendors.map((vend) => ({
          Id: vend.qboId,
          DisplayName: vend.displayName,
          PrimaryEmailAddr: vend.email ? { Address: vend.email } : null,
          PrimaryPhone: vend.phone ? { FreeFormNumber: vend.phone } : null,
          CompanyName: vend.companyName,
          Active: vend.active,
        })),
      },
    };
  }

  async findJournalEntries(companyId: string, query: any): Promise<any> {
    const entries = await this.prisma.qBOJournalEntryCache.findMany({
      where: { companyId },
      include: { lines: true },
    });
    return {
      QueryResponse: {
        JournalEntry: entries.map((entry) => ({
          Id: entry.qboId,
          DocNumber: entry.docNumber,
          PrivateNote: entry.privateNote,
          TxnDate: entry.txnDate.toISOString(),
          Line: entry.lines.map((line) => ({
            Amount: line.amount,
            JournalEntryLineDetail: {
              PostingType: line.postingType,
              AccountRef: {
                value: line.accountRefId,
                name: line.accountRefName,
              },
            },
          })),
        })),
      },
    };
  }

  async createJournalEntry(companyId: string, entry: any): Promise<any> {
    const qboId = `mock-je-${Math.floor(Math.random() * 100000)}`;
    const docNumber = `JE-${Math.floor(Math.random() * 9000 + 1000)}`;
    const txnDate = new Date();

    const createdEntry = await this.prisma.qBOJournalEntryCache.create({
      data: {
        companyId,
        qboId,
        docNumber,
        privateNote: entry.PrivateNote || null,
        txnDate,
      },
    });

    const linesToInsert = (entry.Line || []).map((line: any) => {
      const detail = line.JournalEntryLineDetail || {};
      return {
        journalEntryId: createdEntry.id,
        amount: Number(line.Amount || 0),
        postingType: detail.PostingType || 'Debit',
        accountRefId: detail.AccountRef?.value || null,
        accountRefName: detail.AccountRef?.name || null,
      };
    });

    if (linesToInsert.length > 0) {
      await this.prisma.qBOJournalEntryLineCache.createMany({
        data: linesToInsert,
      });
    }

    return {
      Id: qboId,
      DocNumber: docNumber,
      PrivateNote: entry.PrivateNote,
      TxnDate: txnDate.toISOString(),
      Line: entry.Line,
    };
  }

  async createAccount(companyId: string, account: any): Promise<any> {
    return {
      Id: `mock-acc-${Math.floor(Math.random() * 100000)}`,
      Name: account.Name,
      AccountType: account.AccountType,
      CurrentBalance: Number(account.CurrentBalance || 0),
    };
  }
}
