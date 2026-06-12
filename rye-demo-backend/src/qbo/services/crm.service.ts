import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { CustomerRepository } from '../repositories/customer.repository';
import { IQboGateway } from '../qbo.gateway';
import { SyncGateway } from '../../sync/sync.gateway';

@Injectable()
export class CrmService {
  constructor(
    private readonly repository: CustomerRepository,
    private readonly qboGateway: IQboGateway,
    private readonly gateway: SyncGateway,
  ) {}

  async getCustomers(companyId: string) {
    const cache = await this.repository.getCustomers(companyId);
    if (cache.length > 0) {
      return cache;
    }
    return this.syncCustomers(companyId);
  }

  async syncCustomers(companyId: string) {
    this.gateway.sendSystemLog(
      'Data Fetch',
      'Syncing customers from QuickBooks Online...',
    );
    try {
      const data = await this.qboGateway.findCustomers(companyId, {
        desc: 'MetaData.CreateTime',
      });
      const qboCustomers = data.QueryResponse.Customer || [];

      const cached: any[] = [];
      for (const cust of qboCustomers) {
        const dbCust = await this.repository.upsertCustomer(
          companyId,
          cust.Id,
          {
            displayName: cust.DisplayName,
            email: cust.PrimaryEmailAddr?.Address || null,
            phone: cust.PrimaryPhone?.FreeFormNumber || null,
            companyName: cust.CompanyName || null,
            active: cust.Active,
          },
        );
        cached.push(dbCust);
      }
      this.gateway.sendSystemLog(
        'Data Fetch',
        `Cached ${cached.length} customers successfully`,
        'success',
      );
      return cached;
    } catch (e: any) {
      this.gateway.sendSystemLog(
        'Data Fetch',
        `Customer sync failed: ${e.message}`,
        'error',
      );
      throw e;
    }
  }

  async createCustomer(companyId: string, data: any) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (data.email && !emailRegex.test(data.email)) {
      throw new InternalServerErrorException('Invalid email format');
    }
    if (!data.name || data.name.trim().length < 2) {
      throw new InternalServerErrorException(
        'Customer name must be at least 2 characters long',
      );
    }
    const phoneDigits = (data.phone || '').replace(/\D/g, '');
    if (data.phone && phoneDigits.length < 10) {
      throw new InternalServerErrorException(
        'Phone number must be at least 10 digits',
      );
    }

    this.gateway.sendSystemLog('CRM', `Creating new customer: ${data.name}`);
    const uniqueName = `${data.name} #${Math.floor(Math.random() * 9999)}`;
    const customerPayload = {
      DisplayName: uniqueName,
      PrimaryEmailAddr: { Address: data.email },
      PrimaryPhone: { FreeFormNumber: data.phone },
      CompanyName: data.company,
    };

    try {
      const result = await this.qboGateway.createCustomer(
        companyId,
        customerPayload,
      );

      await this.repository.createCustomer(companyId, {
        qboId: result.Id,
        displayName: result.DisplayName,
        email: result.PrimaryEmailAddr?.Address || null,
        phone: result.PrimaryPhone?.FreeFormNumber || null,
        companyName: result.CompanyName || null,
        active: result.Active,
      });

      this.gateway.sendSystemLog(
        'CRM',
        `Customer ${result.DisplayName} created and cached`,
        'success',
      );
      return result;
    } catch (err: any) {
      const detail =
        err.Fault?.Error[0]?.Detail ||
        err.Fault?.Error[0]?.Message ||
        err.message ||
        'Failed to create customer';
      this.gateway.sendSystemLog(
        'CRM',
        `Customer creation failed: ${detail}`,
        'error',
      );
      throw new InternalServerErrorException(`QuickBooks Error: ${detail}`);
    }
  }

  async updateCustomer(companyId: string, id: string, data: any) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (data.email && !emailRegex.test(data.email)) {
      throw new InternalServerErrorException('Invalid email format');
    }
    if (data.name && data.name.trim().length < 2) {
      throw new InternalServerErrorException(
        'Customer name must be at least 2 characters long',
      );
    }
    const phoneDigits = (data.phone || '').replace(/\D/g, '');
    if (data.phone && phoneDigits.length < 10) {
      throw new InternalServerErrorException(
        'Phone number must be at least 10 digits',
      );
    }

    this.gateway.sendSystemLog('CRM', `Updating customer ID: ${id}...`);
    try {
      const currentCustomer = await this.qboGateway.getCustomer(companyId, id);

      const updatePayload: any = {
        Id: id,
        SyncToken: String(currentCustomer.SyncToken),
        sparse: true,
        DisplayName: data.name || currentCustomer.DisplayName,
      };
      if (data.email) updatePayload.PrimaryEmailAddr = { Address: data.email };
      if (data.phone)
        updatePayload.PrimaryPhone = { FreeFormNumber: data.phone };
      if (data.company) updatePayload.CompanyName = data.company;

      const result = await this.qboGateway.updateCustomer(
        companyId,
        updatePayload,
      );

      await this.repository.updateCustomer(companyId, id, {
        displayName: result.DisplayName,
        email: result.PrimaryEmailAddr?.Address || null,
        phone: result.PrimaryPhone?.FreeFormNumber || null,
        companyName: result.CompanyName || null,
      });

      this.gateway.sendSystemLog(
        'CRM',
        `Customer updated successfully`,
        'success',
      );
      return result;
    } catch (err: any) {
      const msg =
        err.Fault?.Error[0]?.Detail ||
        err.Fault?.Error[0]?.Message ||
        err.message ||
        'Update failed';
      this.gateway.sendSystemLog('CRM', `Update failed: ${msg}`, 'error');
      throw new InternalServerErrorException(`QuickBooks Error: ${msg}`);
    }
  }

  async deleteCustomer(companyId: string, id: string) {
    this.gateway.sendSystemLog('CRM', `Deactivating customer ID: ${id}...`);
    try {
      const currentCustomer = await this.qboGateway.getCustomer(companyId, id);

      const deletePayload: any = {
        Id: id,
        SyncToken: String(currentCustomer.SyncToken),
        sparse: true,
        Active: false,
      };

      const result = await this.qboGateway.updateCustomer(
        companyId,
        deletePayload,
      );

      await this.repository.updateCustomer(companyId, id, {
        active: false,
      });

      this.gateway.sendSystemLog(
        'CRM',
        `Customer deactivated successfully`,
        'success',
      );
      return result;
    } catch (err: any) {
      this.gateway.sendSystemLog('CRM', `Deactivation failed`, 'error');
      throw err;
    }
  }

  async getVendors(companyId: string) {
    const cache = await this.repository.getVendors(companyId);
    if (cache.length > 0) {
      return cache;
    }
    return this.syncVendors(companyId);
  }

  async syncVendors(companyId: string) {
    this.gateway.sendSystemLog(
      'Data Fetch',
      'Syncing vendors from QuickBooks Online...',
    );
    try {
      const data = await this.qboGateway.findVendors(companyId, {
        desc: 'MetaData.CreateTime',
      });
      const qboVendors = data.QueryResponse.Vendor || [];

      const cached: any[] = [];
      for (const vendor of qboVendors) {
        const dbVendor = await this.repository.upsertVendor(
          companyId,
          vendor.Id,
          {
            displayName: vendor.DisplayName,
            email: vendor.PrimaryEmailAddr?.Address || null,
            phone: vendor.PrimaryPhone?.FreeFormNumber || null,
            companyName: vendor.CompanyName || null,
            active: vendor.Active,
          },
        );
        cached.push(dbVendor);
      }
      this.gateway.sendSystemLog(
        'Data Fetch',
        `Cached ${cached.length} vendors successfully`,
        'success',
      );
      return cached;
    } catch (e: any) {
      this.gateway.sendSystemLog(
        'Data Fetch',
        `Vendor sync failed: ${e.message}`,
        'error',
      );
      throw e;
    }
  }
}
