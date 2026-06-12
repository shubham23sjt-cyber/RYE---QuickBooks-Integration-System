import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { CustomerRepository } from '../repositories/customer.repository';
import { InvoiceRepository } from '../repositories/invoice.repository';
import { InvoiceService } from './invoice.service';
import { BillService } from './bill.service';
import { IQboGateway } from '../qbo.gateway';
import { SyncGateway } from '../../sync/sync.gateway';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly customerRepository: CustomerRepository,
    private readonly invoiceRepository: InvoiceRepository,
    private readonly invoiceService: InvoiceService,
    private readonly billService: BillService,
    private readonly qboGateway: IQboGateway,
    private readonly gateway: SyncGateway,
  ) {}

  async getStats(companyId: string) {
    this.gateway.sendSystemLog(
      'Financial Audit',
      'Calculating analytics from cache...',
    );
    try {
      // Ensure we have some cached data
      const invoiceCount =
        await this.invoiceRepository.countInvoices(companyId);
      if (invoiceCount === 0) {
        // Run initial load from QBO if cache is empty
        await this.invoiceService.syncInvoices(companyId);
        await this.billService.syncBills(companyId);
      }

      const invoices = await this.invoiceRepository.getInvoices(companyId);
      const bills = await this.invoiceRepository.getBills(companyId);

      const totalReceivable = invoices.reduce(
        (sum, inv) => sum + (inv.balance || 0),
        0,
      );
      const totalPayable = bills.reduce(
        (sum, bill) => sum + (bill.balance || 0),
        0,
      );

      // Read cash balance from accounts (mock reads DB, real reads QBO)
      let cashOnHand = 0;
      try {
        const accounts = await this.qboGateway.findAccounts(companyId, {
          AccountType: 'Bank',
        });
        const accountList = accounts.QueryResponse.Account || [];
        if (accountList.length) {
          cashOnHand = accountList.reduce(
            (sum: number, acc: any) => sum + (acc.CurrentBalance || 0),
            0,
          );
        }
      } catch (e) {
        console.log('Could not fetch cash balance:', e);
      }

      const monthlyData: any = {};
      invoices.forEach((inv) => {
        const month = new Date(inv.txnDate).toLocaleString('default', {
          month: 'short',
        });
        monthlyData[month] = (monthlyData[month] || 0) + (inv.totalAmount || 0);
      });

      const revenueData = Object.keys(monthlyData).map((name) => ({
        name,
        value: monthlyData[name],
      }));

      const connection = await this.prisma.qBOConnection.findUnique({
        where: { companyId },
      });
      const isMock = connection?.realmId?.startsWith('mock-');

      return {
        totalReceivable,
        totalPayable,
        cashOnHand,
        revenueData: revenueData.length
          ? revenueData
          : [{ name: 'N/A', value: 0 }],
        isMock: !!isMock,
        realmId: connection?.realmId || null,
      };
    } catch (err) {
      console.error('Stats Error:', err);
      return {
        totalReceivable: 0,
        totalPayable: 0,
        cashOnHand: 0,
        revenueData: [],
        isMock: false,
        realmId: null,
      };
    }
  }

  async syncJournalEntries(companyId: string) {
    this.gateway.sendSystemLog(
      'Data Fetch',
      'Syncing journal entries from QuickBooks Online...',
    );
    try {
      const data = await this.qboGateway.findJournalEntries(companyId, {});
      const qboEntries = data.QueryResponse.JournalEntry || [];

      const cached: any[] = [];
      for (const entry of qboEntries) {
        await this.prisma.$transaction(async (tx) => {
          const dbEntry = await tx.qBOJournalEntryCache.upsert({
            where: { companyId_qboId: { companyId, qboId: entry.Id } },
            update: {
              docNumber: entry.DocNumber || null,
              privateNote: entry.PrivateNote || null,
              txnDate: new Date(entry.TxnDate || new Date()),
            },
            create: {
              companyId,
              qboId: entry.Id,
              docNumber: entry.DocNumber || null,
              privateNote: entry.PrivateNote || null,
              txnDate: new Date(entry.TxnDate || new Date()),
            },
          });

          await tx.qBOJournalEntryLineCache.deleteMany({
            where: { journalEntryId: dbEntry.id },
          });

          const linesToInsert = (entry.Line || []).map((line: any) => {
            const detail = line.JournalEntryLineDetail || {};
            return {
              journalEntryId: dbEntry.id,
              amount: Number(line.Amount || 0),
              postingType: detail.PostingType || 'Debit',
              accountRefId: detail.AccountRef?.value || null,
              accountRefName: detail.AccountRef?.name || null,
            };
          });

          if (linesToInsert.length > 0) {
            await tx.qBOJournalEntryLineCache.createMany({
              data: linesToInsert,
            });
          }

          const fullEntry = await tx.qBOJournalEntryCache.findUnique({
            where: { id: dbEntry.id },
            include: { lines: true },
          });
          cached.push(fullEntry);
        });
      }

      this.gateway.sendSystemLog(
        'Data Fetch',
        `Cached ${cached.length} journal entries successfully`,
        'success',
      );
      return cached;
    } catch (e: any) {
      this.gateway.sendSystemLog(
        'Data Fetch',
        `Journal entry sync failed: ${e.message}`,
        'error',
      );
      throw e;
    }
  }

  async getJournalEntries(companyId: string) {
    const cache = await this.prisma.qBOJournalEntryCache.findMany({
      where: { companyId },
      include: { lines: true },
      orderBy: { txnDate: 'desc' },
    });

    if (cache.length > 0) {
      return cache.map((entry) => ({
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
      }));
    }

    const synced = await this.syncJournalEntries(companyId);
    return synced.map((entry) => ({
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
    }));
  }

  async createJournalEntry(companyId: string, data: any) {
    this.gateway.sendSystemLog(
      'Accounting',
      'Creating new manual journal entry...',
    );
    const entryPayload = {
      Line: [
        {
          Description: data.description,
          Amount: data.amount,
          DetailType: 'JournalEntryLineDetail',
          JournalEntryLineDetail: {
            PostingType: 'Debit',
            AccountRef: { value: '31', name: 'Sales of Product Income' },
          },
        },
        {
          Description: data.description,
          Amount: data.amount,
          DetailType: 'JournalEntryLineDetail',
          JournalEntryLineDetail: {
            PostingType: 'Credit',
            AccountRef: { value: '34', name: 'Opening Balance Equity' },
          },
        },
      ],
      PrivateNote: data.description,
    };

    try {
      const result = await this.qboGateway.createJournalEntry(
        companyId,
        entryPayload,
      );

      // Save the resulting journal entry and lines into prisma cache
      await this.prisma.$transaction(async (tx) => {
        const dbEntry = await tx.qBOJournalEntryCache.upsert({
          where: { companyId_qboId: { companyId, qboId: result.Id } },
          update: {
            docNumber: result.DocNumber || null,
            privateNote: result.PrivateNote || null,
            txnDate: new Date(result.TxnDate || new Date()),
          },
          create: {
            companyId,
            qboId: result.Id,
            docNumber: result.DocNumber || null,
            privateNote: result.PrivateNote || null,
            txnDate: new Date(result.TxnDate || new Date()),
          },
        });

        await tx.qBOJournalEntryLineCache.deleteMany({
          where: { journalEntryId: dbEntry.id },
        });

        const linesToInsert = (result.Line || []).map((line: any) => {
          const detail = line.JournalEntryLineDetail || {};
          return {
            journalEntryId: dbEntry.id,
            amount: Number(line.Amount || 0),
            postingType: detail.PostingType || 'Debit',
            accountRefId: detail.AccountRef?.value || null,
            accountRefName: detail.AccountRef?.name || null,
          };
        });

        if (linesToInsert.length > 0) {
          await tx.qBOJournalEntryLineCache.createMany({
            data: linesToInsert,
          });
        }
      });

      this.gateway.sendSystemLog(
        'Accounting',
        'Journal entry recorded and cached successfully',
        'success',
      );
      return result;
    } catch (err) {
      this.gateway.sendSystemLog(
        'Accounting',
        'Journal entry creation failed',
        'error',
      );
      throw err;
    }
  }
}
