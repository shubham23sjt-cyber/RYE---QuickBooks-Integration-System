import { Injectable, InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

const QuickBooks = require('node-quickbooks');
const OAuthClient = require('intuit-oauth');

@Injectable()
export class QboService {
  private oauthClient: any;

  constructor(private prisma: PrismaService) {
    this.oauthClient = new OAuthClient({
      clientId: process.env.QBO_CLIENT_ID,
      clientSecret: process.env.QBO_CLIENT_SECRET,
      environment: 'sandbox',
      redirectUri: process.env.QBO_REDIRECT_URI,
    });
  }

  private async getQboInstance() {
    let connection = await this.prisma.qBOConnection.findFirst({
       where: { companyId: 'demo-company-id' }
    });

    if (!connection) throw new UnauthorizedException('No QuickBooks connection found. Please reconnect.');

    const now = new Date();
    // Use tokenExpiresAt (matching schema.prisma)
    if (connection.tokenExpiresAt <= new Date(now.getTime() + 5 * 60 * 1000)) {
      console.log('Token expired or expiring soon. Refreshing...');
      try {
        const authResponse = await this.oauthClient.refreshUsingToken(connection.refreshToken);
        const { access_token, refresh_token, expires_in } = authResponse.token;
        
        connection = await this.prisma.qBOConnection.update({
          where: { id: connection.id },
          data: {
            accessToken: access_token,
            refreshToken: refresh_token,
            tokenExpiresAt: new Date(Date.now() + expires_in * 1000),
          }
        });
        console.log('Token successfully self-healed!');
      } catch (e) {
        console.error('Failed to self-heal token:', e);
        throw new UnauthorizedException('QuickBooks session expired. Please Re-Connect.');
      }
    }

    return new QuickBooks(
      process.env.QBO_CLIENT_ID,
      process.env.QBO_CLIENT_SECRET,
      connection.accessToken,
      false, 
      connection.realmId,
      true, // sandbox mode
      true, // logging
      null, 
      '2.0', 
      connection.refreshToken
    );
  }

  async getStats() {
    try {
      const qbo = await this.getQboInstance();
      const [invoices, bills, accounts]: any = await Promise.all([
        new Promise((res, rej) => qbo.findInvoices({}, (err, data) => err ? rej(err) : res(data.QueryResponse.Invoice || []))),
        new Promise((res, rej) => qbo.findBills({}, (err, data) => err ? rej(err) : res(data.QueryResponse.Bill || []))),
        new Promise((res, rej) => qbo.findAccounts({ AccountType: 'Bank' }, (err, data) => err ? rej(err) : res(data.QueryResponse.Account || [])))
      ]);

      const totalReceivable = invoices.reduce((sum, inv) => sum + (inv.Balance || 0), 0);
      const totalPayable = bills.reduce((sum, bill) => sum + (bill.Balance || 0), 0);
      const cashOnHand = accounts.reduce((sum, acc) => sum + (acc.CurrentBalance || 0), 0);
      
      const monthlyData: any = {};
      invoices.forEach(inv => {
         const month = new Date(inv.TxnDate).toLocaleString('default', { month: 'short' });
         monthlyData[month] = (monthlyData[month] || 0) + (inv.TotalAmt || 0);
      });

      const revenueData = Object.keys(monthlyData).map(name => ({ name, value: monthlyData[name] }));

      return {
        totalReceivable,
        totalPayable,
        cashOnHand,
        revenueData: revenueData.length ? revenueData : [{ name: 'N/A', value: 0 }]
      };
    } catch (err) {
      console.error('Stats Error:', err);
      return { totalReceivable: 0, totalPayable: 0, cashOnHand: 0, revenueData: [] };
    }
  }

  async getInvoices() {
    const qbo = await this.getQboInstance();
    return new Promise((res, rej) => {
      qbo.findInvoices({ desc: 'TxnDate' }, (err, data) => {
        if (err) rej(err);
        else res(data.QueryResponse.Invoice || []);
      });
    });
  }

  async createInvoice(data: any) {
    const qbo = await this.getQboInstance();
    const invoice = {
      Line: [{
        Amount: data.amount,
        Description: data.description || 'Services Rendered',
        DetailType: 'SalesItemLineDetail',
        SalesItemLineDetail: { ItemRef: { value: '1', name: 'Services' } }
      }],
      CustomerRef: { value: data.customerId },
      DueDate: data.dueDate,
      CustomerMemo: { value: data.description }
    };

    return new Promise((res, rej) => {
      qbo.createInvoice(invoice, (err, data) => {
        if (err) {
          console.error('QBO ERROR (Invoice):', JSON.stringify(err, null, 2));
          const msg = err.Fault?.Error[0]?.Detail || err.Fault?.Error[0]?.Message || JSON.stringify(err);
          rej(new InternalServerErrorException(`QBO Rejection: ${msg}`));
        }
        else res(data);
      });
    });
  }

  async getBills() {
    const qbo = await this.getQboInstance();
    return new Promise((res, rej) => {
      qbo.findBills({}, (err, data) => {
        if (err) rej(err);
        else res(data.QueryResponse.Bill || []);
      });
    });
  }

  async getCustomers() {
    const qbo = await this.getQboInstance();
    return new Promise((res, rej) => {
      qbo.findCustomers({ desc: 'MetaData.CreateTime' }, (err, data) => {
        if (err) rej(err);
        else res(data.QueryResponse.Customer || []);
      });
    });
  }

  async createCustomer(data: any) {
    const qbo = await this.getQboInstance();
    
    // Auto-unique name for demo stability
    const uniqueName = `${data.name} #${Math.floor(Math.random() * 9999)}`;
    
    const customer = {
      DisplayName: uniqueName,
      PrimaryEmailAddr: { Address: data.email },
      PrimaryPhone: { FreeFormNumber: data.phone },
      CompanyName: data.company
    };

    return new Promise((res, rej) => {
      qbo.createCustomer(customer, (err, result) => {
        if (err) {
          console.error('CRITICAL QBO REJECTION:', JSON.stringify(err, null, 2));
          const detail = err.Fault?.Error[0]?.Detail || err.Fault?.Error[0]?.Message || (err.statusCode ? `HTTP ${err.statusCode}` : 'Network Error');
          rej(new InternalServerErrorException(`QuickBooks Error: ${detail}`));
        }
        else res(result);
      });
    });
  }

  async getVendors() {
    const qbo = await this.getQboInstance();
    return new Promise((res, rej) => {
      qbo.findVendors({ desc: 'MetaData.CreateTime' }, (err, data) => {
        if (err) rej(err);
        else res(data.QueryResponse.Vendor || []);
      });
    });
  }

  async createBill(data: any) {
    const qbo = await this.getQboInstance();
    const bill = {
      Line: [{
        Amount: data.amount,
        DetailType: 'AccountBasedExpenseLineDetail',
        AccountBasedExpenseLineDetail: {
          AccountRef: { value: '11', name: 'Insurance' } // Defaulting to Insurance for the demo
        }
      }],
      VendorRef: { value: data.vendorId },
      DueDate: data.dueDate,
      PrivateNote: data.description
    };

    return new Promise((res, rej) => {
      qbo.createBill(bill, (err, result) => {
        if (err) {
          console.error('QBO BILL ERROR:', JSON.stringify(err, null, 2));
          const msg = err.Fault?.Error[0]?.Detail || err.Fault?.Error[0]?.Message || 'Internal QBO Error';
          rej(new InternalServerErrorException(`QBO Rejection: ${msg}`));
        }
        else res(result);
      });
    });
  }
}
