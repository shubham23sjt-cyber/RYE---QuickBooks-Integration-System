import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { AccountRepository } from '../repositories/account.repository';
import { IQboGateway } from '../qbo.gateway';
import { SyncGateway } from '../../sync/sync.gateway';

@Injectable()
export class AccountService {
  constructor(
    private readonly repository: AccountRepository,
    private readonly qboGateway: IQboGateway,
    private readonly gateway: SyncGateway,
  ) {}

  async getAccounts(companyId: string) {
    const cache = await this.repository.getAccounts(companyId);
    if (cache.length > 0) {
      return cache;
    }
    return this.syncAccounts(companyId);
  }

  async syncAccounts(companyId: string) {
    this.gateway.sendSystemLog(
      'Data Fetch',
      'Syncing accounts from QuickBooks Online...',
    );
    try {
      const data = await this.qboGateway.findAccounts(companyId, {});
      const qboAccounts = data.QueryResponse.Account || [];

      const cached: any[] = [];
      for (const acc of qboAccounts) {
        const dbAcc = await this.repository.upsertAccount(companyId, acc.Id, {
          name: acc.Name,
          accountType: acc.AccountType,
          currentBalance: acc.CurrentBalance || 0,
        });
        cached.push(dbAcc);
      }
      this.gateway.sendSystemLog(
        'Data Fetch',
        `Cached ${cached.length} accounts successfully`,
        'success',
      );
      return cached;
    } catch (e: any) {
      this.gateway.sendSystemLog(
        'Data Fetch',
        `Account sync failed: ${e.message}`,
        'error',
      );
      throw e;
    }
  }

  async createAccount(companyId: string, data: any) {
    if (!data.name || data.name.trim().length < 2) {
      throw new InternalServerErrorException(
        'Account name must be at least 2 characters long',
      );
    }
    if (!data.accountType) {
      throw new InternalServerErrorException('Account type is required');
    }

    this.gateway.sendSystemLog(
      'Accounting',
      `Creating new account: ${data.name} (${data.accountType})`,
    );

    const accountPayload = {
      Name: data.name,
      AccountType: data.accountType,
      CurrentBalance: Number(data.currentBalance || 0),
    };

    try {
      const result = await this.qboGateway.createAccount(
        companyId,
        accountPayload,
      );

      const dbAcc = await this.repository.createAccount(companyId, {
        qboId: result.Id,
        name: result.Name,
        accountType: result.AccountType,
        currentBalance: result.CurrentBalance || 0,
      });

      this.gateway.sendSystemLog(
        'Accounting',
        `Account ${result.Name} created and cached`,
        'success',
      );
      return dbAcc;
    } catch (err: any) {
      const detail = err.message || 'Failed to create account';
      this.gateway.sendSystemLog(
        'Accounting',
        `Account creation failed: ${detail}`,
        'error',
      );
      throw new InternalServerErrorException(`QuickBooks Error: ${detail}`);
    }
  }
}
