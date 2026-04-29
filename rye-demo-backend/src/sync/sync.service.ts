import { Injectable, OnModuleInit } from '@nestjs/common';
import { SyncGateway } from './sync.gateway';
import { PrismaService } from '../prisma.service';

const DEMO_COMPANY_ID = 'demo-company-id';
const DEMO_USER_ID = 'demo-user-id';

@Injectable()
export class SyncService implements OnModuleInit {
  private isSyncing = false;

  constructor(
    private readonly gateway: SyncGateway,
    private readonly prisma: PrismaService,
  ) {}

  async onModuleInit() {
    // Ensure demo user and company exist for the demo
    const user = await this.prisma.user.upsert({
      where: { email: 'demo@rye.com' },
      update: {},
      create: {
        id: DEMO_USER_ID,
        email: 'demo@rye.com',
        name: 'Demo User',
        password: 'password123',
      }
    });

    await this.prisma.company.upsert({
      where: { id: DEMO_COMPANY_ID },
      update: {},
      create: {
        id: DEMO_COMPANY_ID,
        userId: user.id,
        name: 'RYE Demo Corp',
        qboRealmId: '12345',
        syncStatus: 'SYNCED',
      }
    });
    
    console.log('Demo database seeded successfully');
  }

  async triggerSync() {
    if (this.isSyncing) return { status: 'already_syncing' };

    this.isSyncing = true;
    this.runSimulatedSync();
    return { status: 'started' };
  }

  private async runSimulatedSync() {
    const steps = [
      'Establishing OAuth Handshake',
      'Fetching Chart of Accounts',
      'Syncing Customer Master Data',
      'Processing Vendor Records',
      'Reconciling Invoices',
      'Finalizing Transaction Logs'
    ];

    // Create a log in the database
    const syncJob = await this.prisma.syncJob.create({
      data: {
        companyId: DEMO_COMPANY_ID,
        jobType: 'FULL_SYNC',
        status: 'RUNNING',
        startedAt: new Date(),
      }
    });

    for (let i = 0; i < steps.length; i++) {
      const progress = Math.round(((i + 1) / steps.length) * 100);
      this.gateway.broadcastProgress(progress, steps[i]);
      
      // Update database with progress
      await this.prisma.syncJob.update({
        where: { id: syncJob.id },
        data: { 
          progress: progress,
          step: steps[i]
        }
      });

      await new Promise(resolve => setTimeout(resolve, 1500));
    }

    // Mark as complete in database
    await this.prisma.syncJob.update({
      where: { id: syncJob.id },
      data: { 
        status: 'COMPLETED',
        completedAt: new Date()
      }
    });

    this.gateway.broadcastComplete();
    this.isSyncing = false;
  }

  async getSyncStatus() {
    const lastJob = await this.prisma.syncJob.findFirst({
      orderBy: { startedAt: 'desc' }
    });

    return { 
      isSyncing: this.isSyncing,
      lastSync: lastJob?.completedAt || new Date().toISOString(),
      health: 'OPTIMAL',
      totalJobs: await this.prisma.syncJob.count()
    };
  }
}
