import {
  Injectable,
  UnauthorizedException,
  InternalServerErrorException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { IQboGateway } from './qbo.gateway';

const QuickBooks = require('node-quickbooks');
const OAuthClient = require('intuit-oauth');

@Injectable()
export class RealQboAdapter implements IQboGateway {
  private oauthClient: any;

  constructor(private readonly prisma: PrismaService) {
    this.oauthClient = new OAuthClient({
      clientId: process.env.QBO_CLIENT_ID,
      clientSecret: process.env.QBO_CLIENT_SECRET,
      environment:
        (process.env.QBO_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox',
      redirectUri: process.env.QBO_REDIRECT_URI,
    });
  }

  private async getQboInstance(companyId: string) {
    let connection = await this.prisma.qBOConnection.findUnique({
      where: { companyId },
    });

    if (!connection) {
      throw new UnauthorizedException(
        'No QuickBooks connection found. Please reconnect.',
      );
    }

    const now = new Date();
    // Refresh token if expiring in less than 5 minutes
    if (connection.tokenExpiresAt <= new Date(now.getTime() + 5 * 60 * 1000)) {
      console.log('Token expired or expiring soon. Refreshing...');
      try {
        const authResponse = await this.oauthClient.refreshUsingToken(
          connection.refreshToken,
        );
        const { access_token, refresh_token, expires_in } = authResponse.token;

        connection = await this.prisma.qBOConnection.update({
          where: { id: connection.id },
          data: {
            accessToken: access_token,
            refreshToken: refresh_token,
            tokenExpiresAt: new Date(Date.now() + expires_in * 1000),
          },
        });
        console.log('Token successfully self-healed!');
      } catch (e) {
        console.error('Failed to self-heal token:', e);
        throw new UnauthorizedException(
          'QuickBooks session expired. Please Re-Connect.',
        );
      }
    }

    return new QuickBooks(
      process.env.QBO_CLIENT_ID,
      process.env.QBO_CLIENT_SECRET,
      connection.accessToken,
      false,
      connection.realmId,
      process.env.QBO_ENVIRONMENT === 'sandbox', // sandbox mode
      true, // logging
      '65',
      '2.0',
      connection.refreshToken,
    );
  }

  async findAccounts(companyId: string, query: any): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.findAccounts(query, (err: any, data: any) => {
        if (err) rej(err);
        else res(data);
      });
    });
  }

  async findInvoices(companyId: string, query: any): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.findInvoices(query, (err: any, data: any) => {
        if (err) rej(err);
        else res(data);
      });
    });
  }

  async createInvoice(companyId: string, invoice: any): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.createInvoice(invoice, (err: any, result: any) => {
        if (err) {
          const msg =
            err.Fault?.Error[0]?.Detail ||
            err.Fault?.Error[0]?.Message ||
            JSON.stringify(err);
          rej(new InternalServerErrorException(`QBO Rejection: ${msg}`));
        } else {
          res(result);
        }
      });
    });
  }

  async getInvoice(companyId: string, id: string): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.getInvoice(id, (err: any, result: any) => {
        if (err) rej(err);
        else res(result);
      });
    });
  }

  async createPayment(companyId: string, payment: any): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.createPayment(payment, (err: any, result: any) => {
        if (err) {
          const msg =
            err.Fault?.Error[0]?.Detail ||
            err.Fault?.Error[0]?.Message ||
            JSON.stringify(err);
          rej(new InternalServerErrorException(`QBO Rejection: ${msg}`));
        } else {
          res(result);
        }
      });
    });
  }

  async findBills(companyId: string, query: any): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.findBills(query, (err: any, data: any) => {
        if (err) rej(err);
        else res(data);
      });
    });
  }

  async createBill(companyId: string, bill: any): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.createBill(bill, (err: any, result: any) => {
        if (err) {
          const msg =
            err.Fault?.Error[0]?.Detail ||
            err.Fault?.Error[0]?.Message ||
            'Internal QBO Error';
          rej(new InternalServerErrorException(`QBO Rejection: ${msg}`));
        } else {
          res(result);
        }
      });
    });
  }

  async getBill(companyId: string, id: string): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.getBill(id, (err: any, result: any) => {
        if (err) rej(err);
        else res(result);
      });
    });
  }

  async createBillPayment(companyId: string, billPayment: any): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.createBillPayment(billPayment, (err: any, result: any) => {
        if (err) {
          const msg =
            err.Fault?.Error[0]?.Detail ||
            err.Fault?.Error[0]?.Message ||
            JSON.stringify(err);
          rej(new InternalServerErrorException(`QBO Rejection: ${msg}`));
        } else {
          res(result);
        }
      });
    });
  }

  async findCustomers(companyId: string, query: any): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.findCustomers(query, (err: any, data: any) => {
        if (err) rej(err);
        else res(data);
      });
    });
  }

  async createCustomer(companyId: string, customer: any): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.createCustomer(customer, (err: any, result: any) => {
        if (err) {
          const detail =
            err.Fault?.Error[0]?.Detail ||
            err.Fault?.Error[0]?.Message ||
            'Failed to create customer';
          rej(new InternalServerErrorException(`QuickBooks Error: ${detail}`));
        } else {
          res(result);
        }
      });
    });
  }

  async getCustomer(companyId: string, id: string): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.getCustomer(id, (err: any, result: any) => {
        if (err) rej(err);
        else res(result);
      });
    });
  }

  async updateCustomer(companyId: string, payload: any): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.updateCustomer(payload, (err: any, result: any) => {
        if (err) rej(err);
        else res(result);
      });
    });
  }

  async findVendors(companyId: string, query: any): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.findVendors(query, (err: any, data: any) => {
        if (err) rej(err);
        else res(data);
      });
    });
  }

  async findJournalEntries(companyId: string, query: any): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.findJournalEntries(query, (err: any, data: any) => {
        if (err) rej(err);
        else res(data);
      });
    });
  }

  async createJournalEntry(companyId: string, entry: any): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.createJournalEntry(entry, (err: any, result: any) => {
        if (err) rej(err);
        else res(result);
      });
    });
  }

  async createAccount(companyId: string, account: any): Promise<any> {
    const qbo = await this.getQboInstance(companyId);
    return new Promise((res, rej) => {
      qbo.createAccount(account, (err: any, result: any) => {
        if (err) {
          const msg =
            err.Fault?.Error[0]?.Detail ||
            err.Fault?.Error[0]?.Message ||
            JSON.stringify(err);
          rej(new InternalServerErrorException(`QBO Rejection: ${msg}`));
        } else {
          res(result);
        }
      });
    });
  }
}
