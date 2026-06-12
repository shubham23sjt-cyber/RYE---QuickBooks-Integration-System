import { Injectable } from '@nestjs/common';
import { InvoiceRepository } from '../repositories/invoice.repository';
import { IQboGateway } from '../qbo.gateway';
import { SyncGateway } from '../../sync/sync.gateway';

@Injectable()
export class BillService {
  constructor(
    private readonly repository: InvoiceRepository,
    private readonly qboGateway: IQboGateway,
    private readonly gateway: SyncGateway,
  ) {}

  async getBills(companyId: string) {
    const cache = await this.repository.getBills(companyId);
    if (cache.length > 0) {
      return cache;
    }
    return this.syncBills(companyId);
  }

  async syncBills(companyId: string) {
    this.gateway.sendSystemLog(
      'Data Fetch',
      'Syncing bills from QuickBooks Online...',
    );
    try {
      const data = await this.qboGateway.findBills(companyId, {});
      const qboBills = data.QueryResponse.Bill || [];

      const cached: any[] = [];
      for (const bill of qboBills) {
        const dbBill = await this.repository.upsertBill(companyId, bill.Id, {
          docNumber: bill.DocNumber,
          vendorId: bill.VendorRef?.value || null,
          vendorName: bill.VendorRef?.name || null,
          totalAmount: bill.TotalAmt || 0,
          balance: bill.Balance || 0,
          status: bill.Balance === 0 ? 'PAID' : 'UNPAID',
          txnDate: new Date(bill.TxnDate),
          dueDate: new Date(bill.DueDate),
        });
        cached.push(dbBill);
      }
      this.gateway.sendSystemLog(
        'Data Fetch',
        `Cached ${cached.length} bills successfully`,
        'success',
      );
      return cached;
    } catch (e: any) {
      this.gateway.sendSystemLog(
        'Data Fetch',
        `Bill sync failed: ${e.message}`,
        'error',
      );
      throw e;
    }
  }

  async createBill(companyId: string, data: any) {
    const billPayload = {
      Line: [
        {
          Amount: data.amount,
          DetailType: 'AccountBasedExpenseLineDetail',
          AccountBasedExpenseLineDetail: {
            AccountRef: { value: '11', name: 'Insurance' },
          },
        },
      ],
      VendorRef: { value: data.vendorId },
      DueDate: data.dueDate,
      PrivateNote: data.description,
    };

    try {
      const result = await this.qboGateway.createBill(companyId, billPayload);

      await this.repository.createBill(companyId, {
        qboId: result.Id,
        docNumber: result.DocNumber,
        vendorId: result.VendorRef?.value || null,
        vendorName: result.VendorRef?.name || null,
        totalAmount: result.TotalAmt || 0,
        balance: result.Balance || 0,
        status: result.Balance === 0 ? 'PAID' : 'UNPAID',
        txnDate: new Date(result.TxnDate),
        dueDate: new Date(result.DueDate),
      });

      return result;
    } catch (e) {
      throw e;
    }
  }

  async createBillPayment(companyId: string, data: any) {
    this.gateway.sendSystemLog(
      'Accounting',
      `Recording payment for bill ID: ${data.billId}`,
    );
    const billPaymentPayload = {
      TotalAmt: data.amount,
      VendorRef: { value: data.vendorId },
      PayType: 'Check',
      CheckPayment: {
        BankAccountRef: { value: '35', name: 'Checking' },
      },
      Line: [
        {
          Amount: data.amount,
          LinkedTxn: [
            {
              TxnId: data.billId,
              TxnType: 'Bill',
            },
          ],
        },
      ],
    };

    try {
      const result = await this.qboGateway.createBillPayment(
        companyId,
        billPaymentPayload,
      );

      // Write-through cache: Update cached bill balance
      try {
        const currentBill = await this.qboGateway.getBill(
          companyId,
          data.billId,
        );
        await this.repository.updateBill(companyId, data.billId, {
          balance: currentBill.Balance || 0,
          status: currentBill.Balance === 0 ? 'PAID' : 'UNPAID',
        });
      } catch (err) {
        console.error('Failed to update cached bill balance:', err);
      }

      this.gateway.sendSystemLog(
        'Accounting',
        `Bill payment recorded successfully for Bill #${data.billId}`,
        'success',
      );
      return result;
    } catch (e) {
      this.gateway.sendSystemLog(
        'Accounting',
        `Bill payment recording failed`,
        'error',
      );
      throw e;
    }
  }
}
