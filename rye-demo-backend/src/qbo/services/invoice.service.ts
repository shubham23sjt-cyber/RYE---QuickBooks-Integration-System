import { Injectable } from '@nestjs/common';
import { InvoiceRepository } from '../repositories/invoice.repository';
import { IQboGateway } from '../qbo.gateway';
import { SyncGateway } from '../../sync/sync.gateway';

@Injectable()
export class InvoiceService {
  constructor(
    private readonly repository: InvoiceRepository,
    private readonly qboGateway: IQboGateway,
    private readonly gateway: SyncGateway,
  ) {}

  async getInvoices(companyId: string) {
    const cache = await this.repository.getInvoices(companyId);
    if (cache.length > 0) {
      return cache;
    }
    return this.syncInvoices(companyId);
  }

  async syncInvoices(companyId: string) {
    this.gateway.sendSystemLog(
      'Data Fetch',
      'Syncing invoices from QuickBooks Online...',
    );
    try {
      const data = await this.qboGateway.findInvoices(companyId, {
        desc: 'TxnDate',
      });
      const qboInvoices = data.QueryResponse.Invoice || [];

      const cached: any[] = [];
      for (const inv of qboInvoices) {
        const dbInv = await this.repository.upsertInvoice(companyId, inv.Id, {
          docNumber: inv.DocNumber,
          customerId: inv.CustomerRef?.value || null,
          customerName: inv.CustomerRef?.name || null,
          totalAmount: inv.TotalAmt || 0,
          balance: inv.Balance || 0,
          status: inv.Balance === 0 ? 'PAID' : 'UNPAID',
          txnDate: new Date(inv.TxnDate),
          dueDate: new Date(inv.DueDate),
        });
        cached.push(dbInv);
      }
      this.gateway.sendSystemLog(
        'Data Fetch',
        `Cached ${cached.length} invoices successfully`,
        'success',
      );
      return cached;
    } catch (e: any) {
      this.gateway.sendSystemLog(
        'Data Fetch',
        `Invoice sync failed: ${e.message}`,
        'error',
      );
      throw e;
    }
  }

  async createInvoice(companyId: string, data: any) {
    this.gateway.sendSystemLog(
      'Accounting',
      `Creating new invoice for customer ID: ${data.customerId}`,
    );
    const invoicePayload = {
      Line: [
        {
          Amount: data.amount,
          Description: data.description || 'Services Rendered',
          DetailType: 'SalesItemLineDetail',
          SalesItemLineDetail: { ItemRef: { value: '1', name: 'Services' } },
        },
      ],
      CustomerRef: { value: data.customerId },
      DueDate: data.dueDate,
      CustomerMemo: { value: data.description },
    };

    try {
      const result = await this.qboGateway.createInvoice(
        companyId,
        invoicePayload,
      );

      await this.repository.createInvoice(companyId, {
        qboId: result.Id,
        docNumber: result.DocNumber,
        customerId: result.CustomerRef?.value || null,
        customerName: result.CustomerRef?.name || null,
        totalAmount: result.TotalAmt || 0,
        balance: result.Balance || 0,
        status: result.Balance === 0 ? 'PAID' : 'UNPAID',
        txnDate: new Date(result.TxnDate),
        dueDate: new Date(result.DueDate),
      });

      this.gateway.sendSystemLog(
        'Accounting',
        `Invoice #${result.DocNumber} created and cached`,
        'success',
      );
      return result;
    } catch (e) {
      this.gateway.sendSystemLog(
        'Accounting',
        `Invoice creation failed`,
        'error',
      );
      throw e;
    }
  }

  async createPayment(companyId: string, data: any) {
    this.gateway.sendSystemLog(
      'Accounting',
      `Recording payment for invoice ID: ${data.invoiceId}`,
    );
    const paymentPayload = {
      TotalAmt: data.amount,
      CustomerRef: { value: data.customerId },
      DepositToAccountRef: { value: '35', name: 'Checking' },
      Line: [
        {
          Amount: data.amount,
          LinkedTxn: [
            {
              TxnId: data.invoiceId,
              TxnType: 'Invoice',
            },
          ],
        },
      ],
    };

    try {
      const result = await this.qboGateway.createPayment(
        companyId,
        paymentPayload,
      );

      // Write-through cache: Update cached invoice balance
      try {
        const currentInvoice = await this.qboGateway.getInvoice(
          companyId,
          data.invoiceId,
        );
        await this.repository.updateInvoice(companyId, data.invoiceId, {
          balance: currentInvoice.Balance || 0,
          status: currentInvoice.Balance === 0 ? 'PAID' : 'UNPAID',
        });
      } catch (err) {
        console.error('Failed to update cached invoice balance:', err);
      }

      this.gateway.sendSystemLog(
        'Accounting',
        `Payment recorded successfully for Invoice #${data.invoiceId}`,
        'success',
      );
      return result;
    } catch (e) {
      this.gateway.sendSystemLog(
        'Accounting',
        `Payment recording failed`,
        'error',
      );
      throw e;
    }
  }
}
