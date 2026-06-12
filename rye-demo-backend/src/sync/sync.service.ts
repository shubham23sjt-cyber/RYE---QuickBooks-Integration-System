import { Injectable, OnModuleInit } from '@nestjs/common';
import { SyncGateway } from './sync.gateway';
import { PrismaService } from '../prisma.service';
import { CrmService } from '../qbo/services/crm.service';
import { InvoiceService } from '../qbo/services/invoice.service';
import { BillService } from '../qbo/services/bill.service';
import { AccountService } from '../qbo/services/account.service';
import { AnalyticsService } from '../qbo/services/analytics.service';

const DEMO_COMPANY_ID = 'demo-company-id';
const DEMO_USER_ID = 'demo-user-id';

@Injectable()
export class SyncService implements OnModuleInit {
  private isSyncing = false;

  constructor(
    private readonly gateway: SyncGateway,
    private readonly prisma: PrismaService,
    private readonly crmService: CrmService,
    private readonly invoiceService: InvoiceService,
    private readonly billService: BillService,
    private readonly accountService: AccountService,
    private readonly analyticsService: AnalyticsService,
  ) {}

  async onModuleInit() {
    // Ensure demo user and company exist for legacy fallback or local tests
    const user = await this.prisma.user.upsert({
      where: { email: 'demo@rye.com' },
      update: {
        password: '$2b$10$2SujFUir8n2ylDcHN1.ucO/8F7W6W2DwLQvIxwGRvvc.pKXcCABgG',
      },
      create: {
        id: DEMO_USER_ID,
        email: 'demo@rye.com',
        name: 'Demo User',
        password: '$2b$10$2SujFUir8n2ylDcHN1.ucO/8F7W6W2DwLQvIxwGRvvc.pKXcCABgG',
      },
    });

    await this.prisma.company.upsert({
      where: { id: DEMO_COMPANY_ID },
      update: {
        qboRealmId: 'mock-12345',
      },
      create: {
        id: DEMO_COMPANY_ID,
        userId: user.id,
        name: 'RYE Demo Corp',
        qboRealmId: 'mock-12345',
        syncStatus: 'SYNCED',
      },
    });

    await this.prisma.qBOConnection.upsert({
      where: { companyId: DEMO_COMPANY_ID },
      update: {
        realmId: 'mock-12345',
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        tokenExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
      create: {
        companyId: DEMO_COMPANY_ID,
        realmId: 'mock-12345',
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        tokenExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
    });

    console.log('Demo database seeded successfully');
  }

  async triggerSync(companyId: string) {
    if (this.isSyncing) return { status: 'already_syncing' };

    this.isSyncing = true;
    this.runActualSync(companyId);
    return { status: 'started' };
  }

  public async runActualSync(companyId: string) {
    this.gateway.broadcastProgress(0, 'Initializing sync pipeline...');

    // Create sync job record in SQLite
    const syncJob = await this.prisma.syncJob.create({
      data: {
        companyId,
        jobType: 'FULL_SYNC',
        status: 'RUNNING',
        startedAt: new Date(),
      },
    });

    try {
      const connection = await this.prisma.qBOConnection.findUnique({
        where: { companyId },
      });
      const isMock = connection?.realmId?.startsWith('mock-');

      if (isMock) {
        const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

        // Step 1: Establish connection
        this.gateway.broadcastProgress(
          15,
          'Establishing QuickBooks Connection (Simulated)...',
        );
        await this.prisma.syncJob.update({
          where: { id: syncJob.id },
          data: {
            progress: 15,
            step: 'Establishing QuickBooks Connection (Simulated)',
          },
        });
        await sleep(400);

        // Step 2: Customers
        this.gateway.broadcastProgress(
          35,
          'Syncing Customer Master Data (Simulated)...',
        );
        await this.prisma.syncJob.update({
          where: { id: syncJob.id },
          data: { progress: 35, step: 'Syncing Customers (Simulated)' },
        });
        await sleep(400);

        // Step 3: Vendors
        this.gateway.broadcastProgress(
          55,
          'Processing Vendor Records (Simulated)...',
        );
        await this.prisma.syncJob.update({
          where: { id: syncJob.id },
          data: { progress: 55, step: 'Syncing Vendors (Simulated)' },
        });
        await sleep(400);

        // Step 4: Invoices
        this.gateway.broadcastProgress(
          75,
          'Reconciling Invoice Ledger (Simulated)...',
        );
        await this.prisma.syncJob.update({
          where: { id: syncJob.id },
          data: { progress: 75, step: 'Syncing Invoices (Simulated)' },
        });
        await sleep(400);

        // Step 5: Bills
        this.gateway.broadcastProgress(
          80,
          'Processing Payable Bills (Simulated)...',
        );
        await this.prisma.syncJob.update({
          where: { id: syncJob.id },
          data: { progress: 80, step: 'Syncing Bills (Simulated)' },
        });
        await sleep(400);

        // Step 6: Accounts
        this.gateway.broadcastProgress(
          95,
          'Syncing Chart of Accounts (Simulated)...',
        );
        await this.prisma.syncJob.update({
          where: { id: syncJob.id },
          data: { progress: 95, step: 'Syncing Accounts (Simulated)' },
        });
        await sleep(400);

        // Step 7: Journal Entries
        this.gateway.broadcastProgress(
          98,
          'Syncing Journal Entries (Simulated)...',
        );
        await this.prisma.syncJob.update({
          where: { id: syncJob.id },
          data: { progress: 98, step: 'Syncing Journal Entries (Simulated)' },
        });
        await this.analyticsService.syncJournalEntries(companyId);
        await sleep(400);

        // Complete
        await this.prisma.syncJob.update({
          where: { id: syncJob.id },
          data: {
            status: 'COMPLETED',
            progress: 100,
            step: 'Sync complete',
            completedAt: new Date(),
          },
        });

        await this.prisma.company.update({
          where: { id: companyId },
          data: { syncStatus: 'SYNCED' },
        });

        this.gateway.broadcastComplete();
        this.isSyncing = false;
        return;
      }

      // Step 1: Establish connection
      this.gateway.broadcastProgress(
        15,
        'Establishing QuickBooks Connection...',
      );
      await this.prisma.syncJob.update({
        where: { id: syncJob.id },
        data: { progress: 15, step: 'Establishing QuickBooks Connection' },
      });

      // Step 2: Customers
      this.gateway.broadcastProgress(35, 'Syncing Customer Master Data...');
      await this.prisma.syncJob.update({
        where: { id: syncJob.id },
        data: { progress: 35, step: 'Syncing Customers' },
      });
      await this.crmService.syncCustomers(companyId);

      // Step 3: Vendors
      this.gateway.broadcastProgress(55, 'Processing Vendor Records...');
      await this.prisma.syncJob.update({
        where: { id: syncJob.id },
        data: { progress: 55, step: 'Syncing Vendors' },
      });
      await this.crmService.syncVendors(companyId);

      // Step 4: Invoices
      this.gateway.broadcastProgress(75, 'Reconciling Invoice Ledger...');
      await this.prisma.syncJob.update({
        where: { id: syncJob.id },
        data: { progress: 75, step: 'Syncing Invoices' },
      });
      await this.invoiceService.syncInvoices(companyId);

      // Step 5: Bills
      this.gateway.broadcastProgress(80, 'Processing Payable Bills...');
      await this.prisma.syncJob.update({
        where: { id: syncJob.id },
        data: { progress: 80, step: 'Syncing Bills' },
      });
      await this.billService.syncBills(companyId);

      // Step 6: Accounts
      this.gateway.broadcastProgress(95, 'Syncing Chart of Accounts...');
      await this.prisma.syncJob.update({
        where: { id: syncJob.id },
        data: { progress: 95, step: 'Syncing Accounts' },
      });
      await this.accountService.syncAccounts(companyId);

      // Step 7: Journal Entries
      this.gateway.broadcastProgress(98, 'Syncing Journal Entries...');
      await this.prisma.syncJob.update({
        where: { id: syncJob.id },
        data: { progress: 98, step: 'Syncing Journal Entries' },
      });
      await this.analyticsService.syncJournalEntries(companyId);

      // Complete
      await this.prisma.syncJob.update({
        where: { id: syncJob.id },
        data: {
          status: 'COMPLETED',
          progress: 100,
          step: 'Sync complete',
          completedAt: new Date(),
        },
      });

      await this.prisma.company.update({
        where: { id: companyId },
        data: { syncStatus: 'SYNCED' },
      });

      this.gateway.broadcastComplete();
    } catch (error) {
      console.error('SYNC PIPELINE ERROR:', error);

      const errMsg = error.message || 'QuickBooks API connection issues';
      await this.prisma.syncJob.update({
        where: { id: syncJob.id },
        data: {
          status: 'FAILED',
          step: `Failed: ${errMsg}`,
          completedAt: new Date(),
        },
      });

      await this.prisma.company.update({
        where: { id: companyId },
        data: { syncStatus: 'FAILED' },
      });

      this.gateway.sendSystemLog(
        'Sync Pipeline',
        `Sync failed: ${errMsg}`,
        'error',
      );
      this.gateway.broadcastProgress(100, `Sync failed: ${errMsg}`);
    } finally {
      this.isSyncing = false;
    }
  }

  async getSyncStatus(companyId: string) {
    const lastJob = await this.prisma.syncJob.findFirst({
      where: { companyId },
      orderBy: { startedAt: 'desc' },
    });

    const totalJobs = await this.prisma.syncJob.count({
      where: { companyId },
    });

    return {
      isSyncing: this.isSyncing,
      lastSync: lastJob?.completedAt || new Date().toISOString(),
      health: lastJob?.status === 'FAILED' ? 'DEGRADED' : 'OPTIMAL',
      totalJobs: totalJobs,
    };
  }
}
