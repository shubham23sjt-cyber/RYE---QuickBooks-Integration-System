import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import OAuthClient = require('intuit-oauth');
import { PrismaService } from '../prisma.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  private oauthClient: any;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {
    this.oauthClient = new OAuthClient({
      clientId: process.env.QBO_CLIENT_ID || '',
      clientSecret: process.env.QBO_CLIENT_SECRET || '',
      environment:
        (process.env.QBO_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox',
      redirectUri: process.env.QBO_REDIRECT_URI || '',
    });
  }

  // --- USER AUTH ---

  async register(data: any) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email: data.email,
        password: hashedPassword,
        name: data.name,
      },
    });

    // Create a default company for the new user (auto-connected for Mock Onboarding)
    const company = await this.prisma.company.create({
      data: {
        userId: user.id,
        name: data.companyName || `${data.name || 'Default'}'s Company`,
        syncStatus: 'CONNECTED',
      },
    });

    // Create a mock QBO connection so they bypass the Connect screen
    await this.prisma.qBOConnection.create({
      data: {
        companyId: company.id,
        realmId: `mock-${company.id}`,
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        tokenExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year expiration
      },
    });

    // Seed mock cache data into SQLite
    await this.seedMockData(company.id, company.name, data.template || 'SAAS');

    return this.generateToken(user);
  }

  async login(data: any) {
    const user = await this.prisma.user.findUnique({
      where: { email: data.email },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(data.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.generateToken(user);
  }

  private async generateToken(user: any) {
    const company = await this.prisma.company.findFirst({
      where: { userId: user.id },
    });

    let connected = false;
    if (company) {
      const qboConn = await this.prisma.qBOConnection.findUnique({
        where: { companyId: company.id },
      });
      if (qboConn) {
        connected = true;
      }
    }

    const payload = { sub: user.id, email: user.email };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar || null,
        connected,
      },
    };
  }

  // --- QBO OAUTH ---

  getConnectUrl(companyId: string) {
    return this.oauthClient.authorizeUri({
      scope: [
        (OAuthClient as any).scopes.Accounting,
        (OAuthClient as any).scopes.OpenId,
      ],
      state: companyId,
    });
  }

  async handleCallback(url: string, realmId: string, companyId: string) {
    console.log('--- OAUTH CALLBACK STARTED ---');
    console.log('DEBUG: Full Callback URL:', url);
    console.log('DEBUG: RealmID:', realmId);
    console.log('DEBUG: CompanyID:', companyId);
    try {
      console.log('1. Exchanging code for tokens...');
      const authResponse = await this.oauthClient.createToken(url);
      const tokenData = authResponse.getJson();
      console.log('✅ 2. Tokens Received Successfully!');

      console.log('3. Saving to Database...');
      await this.prisma.qBOConnection.upsert({
        where: { companyId: companyId },
        update: {
          realmId: realmId,
          accessToken: tokenData.access_token,
          refreshToken: tokenData.refresh_token,
          tokenExpiresAt: new Date(Date.now() + tokenData.expires_in * 1000),
        },
        create: {
          companyId: companyId,
          realmId: realmId,
          accessToken: tokenData.access_token,
          refreshToken: tokenData.refresh_token,
          tokenExpiresAt: new Date(Date.now() + tokenData.expires_in * 1000),
        },
      });

      // Update the company's status
      await this.prisma.company.update({
        where: { id: companyId },
        data: {
          qboRealmId: realmId,
          syncStatus: 'CONNECTED',
        },
      });

      console.log('✅ 4. Database Updated! Connection is LIVE.');

      return { success: true };
    } catch (e) {
      console.error('❌ OAUTH ERROR:', e.message || e);
      throw e;
    }
  }

  async seedMockData(
    companyId: string,
    companyName: string,
    template: string = 'SAAS',
  ) {
    console.log(
      `Seeding mock database cache for company: ${companyName} (${companyId}) using template: ${template}`,
    );

    let mockCustomers: any[] = [];
    let mockVendors: any[] = [];
    let mockInvoices: any[] = [];
    let mockBills: any[] = [];
    let mockAccounts: any[] = [];

    if (template === 'ECOMMERCE') {
      mockCustomers = [
        {
          qboId: 'mock-cust-1',
          displayName: 'Sarah Jenkins',
          email: 'sarah@jenkins.com',
          phone: '+1 555-0111',
          companyName: '',
        },
        {
          qboId: 'mock-cust-2',
          displayName: 'David Chen',
          email: 'david@chen.com',
          phone: '+1 555-0122',
          companyName: '',
        },
        {
          qboId: 'mock-cust-3',
          displayName: 'Emma Watson',
          email: 'emma@watson.com',
          phone: '+1 555-0133',
          companyName: '',
        },
      ];
      mockVendors = [
        {
          qboId: 'mock-vend-1',
          displayName: 'Global Logistics Inc.',
          email: 'shipping@globallogistics.com',
          phone: '+1 555-0211',
          companyName: 'Global Logistics Inc.',
        },
        {
          qboId: 'mock-vend-2',
          displayName: 'Apex Packaging Corp',
          email: 'sales@apexpack.com',
          phone: '+1 555-0222',
          companyName: 'Apex Packaging Corp',
        },
        {
          qboId: 'mock-vend-3',
          displayName: 'Zhejiang Wholesale Co.',
          email: 'sales@zwholesale.com',
          phone: '+1 555-0233',
          companyName: 'Zhejiang Wholesale',
        },
      ];
      mockInvoices = [
        {
          qboId: 'mock-inv-1',
          customerId: 'mock-cust-1',
          customerName: 'Sarah Jenkins',
          docNumber: 'INV-1001',
          totalAmount: 149.0,
          balance: 0.0,
          status: 'PAID',
          txnDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + 13 * 24 * 60 * 60 * 1000),
        },
        {
          qboId: 'mock-inv-2',
          customerId: 'mock-cust-2',
          customerName: 'David Chen',
          docNumber: 'INV-1002',
          totalAmount: 325.5,
          balance: 325.5,
          status: 'UNPAID',
          txnDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + 9 * 24 * 60 * 60 * 1000),
        },
        {
          qboId: 'mock-inv-3',
          customerId: 'mock-cust-3',
          customerName: 'Emma Watson',
          docNumber: 'INV-1003',
          totalAmount: 89.99,
          balance: 0.0,
          status: 'PAID',
          txnDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + 11 * 24 * 60 * 60 * 1000),
        },
        {
          qboId: 'mock-inv-4',
          customerId: 'mock-cust-1',
          customerName: 'Sarah Jenkins',
          docNumber: 'INV-1004',
          totalAmount: 210.0,
          balance: 210.0,
          status: 'UNPAID',
          txnDate: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        },
      ];
      mockBills = [
        {
          qboId: 'mock-bill-1',
          vendorId: 'mock-vend-1',
          vendorName: 'Global Logistics Inc.',
          docNumber: 'BILL-2001',
          totalAmount: 1250.0,
          balance: 1250.0,
          status: 'UNPAID',
          txnDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
        {
          qboId: 'mock-bill-2',
          vendorId: 'mock-vend-3',
          vendorName: 'Zhejiang Wholesale Co.',
          docNumber: 'BILL-2002',
          totalAmount: 4800.0,
          balance: 0.0,
          status: 'PAID',
          txnDate: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        },
        {
          qboId: 'mock-bill-3',
          vendorId: 'mock-vend-2',
          vendorName: 'Apex Packaging Corp',
          docNumber: 'BILL-2003',
          totalAmount: 450.0,
          balance: 450.0,
          status: 'UNPAID',
          txnDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        },
      ];
      mockAccounts = [
        {
          qboId: 'mock-acc-checking',
          name: 'Checking',
          accountType: 'Bank',
          currentBalance: 28400.0,
        },
        {
          qboId: 'mock-acc-inventory',
          name: 'Inventory Asset',
          accountType: 'Other Current Asset',
          currentBalance: 62000.0,
        },
        {
          qboId: 'mock-acc-revenue',
          name: 'E-commerce Revenue',
          accountType: 'Income',
          currentBalance: 110000.0,
        },
        {
          qboId: 'mock-acc-shipping',
          name: 'Shipping Cost Expense',
          accountType: 'Expense',
          currentBalance: 15400.0,
        },
        {
          qboId: 'mock-acc-adv',
          name: 'Advertising Expense',
          accountType: 'Expense',
          currentBalance: 8200.0,
        },
      ];
    } else if (template === 'SERVICES') {
      mockCustomers = [
        {
          qboId: 'mock-cust-1',
          displayName: 'NexGen Tech Group',
          email: 'finance@nexgentech.com',
          phone: '+1 555-0311',
          companyName: 'NexGen Tech',
        },
        {
          qboId: 'mock-cust-2',
          displayName: 'Vanguard Legal LLC',
          email: 'ap@vanguardlegal.com',
          phone: '+1 555-0322',
          companyName: 'Vanguard Legal',
        },
        {
          qboId: 'mock-cust-3',
          displayName: 'Cascade Health Corp',
          email: 'billing@cascadehealth.com',
          phone: '+1 555-0333',
          companyName: 'Cascade Health',
        },
      ];
      mockVendors = [
        {
          qboId: 'mock-vend-1',
          displayName: 'Design Studio LLC',
          email: 'hello@designstudio.com',
          phone: '+1 555-0411',
          companyName: 'Design Studio',
        },
        {
          qboId: 'mock-vend-2',
          displayName: 'Adobe Creative Cloud',
          email: 'billing@adobe.com',
          phone: '',
          companyName: 'Adobe Inc.',
        },
        {
          qboId: 'mock-vend-3',
          displayName: 'Metro Office Spaces',
          email: 'rent@metrooffice.com',
          phone: '+1 555-0433',
          companyName: 'Metro Office',
        },
      ];
      mockInvoices = [
        {
          qboId: 'mock-inv-1',
          customerId: 'mock-cust-1',
          customerName: 'NexGen Tech Group',
          docNumber: 'INV-5001',
          totalAmount: 15000.0,
          balance: 15000.0,
          status: 'UNPAID',
          txnDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000),
        },
        {
          qboId: 'mock-inv-2',
          customerId: 'mock-cust-2',
          customerName: 'Vanguard Legal LLC',
          docNumber: 'INV-5002',
          totalAmount: 8500.0,
          balance: 0.0,
          status: 'PAID',
          txnDate: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        },
        {
          qboId: 'mock-inv-3',
          customerId: 'mock-cust-3',
          customerName: 'Cascade Health Corp',
          docNumber: 'INV-5003',
          totalAmount: 25000.0,
          balance: 25000.0,
          status: 'UNPAID',
          txnDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + 12 * 24 * 60 * 60 * 1000),
        },
        {
          qboId: 'mock-inv-4',
          customerId: 'mock-cust-1',
          customerName: 'NexGen Tech Group',
          docNumber: 'INV-5004',
          totalAmount: 6000.0,
          balance: 6000.0,
          status: 'UNPAID',
          txnDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        }, // Overdue
      ];
      mockBills = [
        {
          qboId: 'mock-bill-1',
          vendorId: 'mock-vend-1',
          vendorName: 'Design Studio LLC',
          docNumber: 'BILL-6001',
          totalAmount: 7500.0,
          balance: 7500.0,
          status: 'UNPAID',
          txnDate: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        },
        {
          qboId: 'mock-bill-2',
          vendorId: 'mock-vend-3',
          vendorName: 'Metro Office Spaces',
          docNumber: 'BILL-6002',
          totalAmount: 3200.0,
          balance: 0.0,
          status: 'PAID',
          txnDate: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
        },
        {
          qboId: 'mock-bill-3',
          vendorId: 'mock-vend-2',
          vendorName: 'Adobe Creative Cloud',
          docNumber: 'BILL-6003',
          totalAmount: 350.0,
          balance: 350.0,
          status: 'UNPAID',
          txnDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + 9 * 24 * 60 * 60 * 1000),
        },
      ];
      mockAccounts = [
        {
          qboId: 'mock-acc-checking',
          name: 'Checking',
          accountType: 'Bank',
          currentBalance: 18100.0,
        },
        {
          qboId: 'mock-acc-revenue',
          name: 'Consulting Revenue',
          accountType: 'Income',
          currentBalance: 95000.0,
        },
        {
          qboId: 'mock-acc-contractor',
          name: 'Contractor Expense',
          accountType: 'Expense',
          currentBalance: 35000.0,
        },
        {
          qboId: 'mock-acc-software',
          name: 'Software Licenses Expense',
          accountType: 'Expense',
          currentBalance: 4800.0,
        },
      ];
    } else {
      // Default SAAS
      mockCustomers = [
        {
          qboId: 'mock-cust-1',
          displayName: 'Acme Corporation',
          email: 'billing@acme.com',
          phone: '+1 555-0199',
          companyName: 'Acme Corp',
        },
        {
          qboId: 'mock-cust-2',
          displayName: 'Globex Corporation',
          email: 'accounts@globex.com',
          phone: '+1 555-0144',
          companyName: 'Globex Inc',
        },
        {
          qboId: 'mock-cust-3',
          displayName: 'Initech Systems',
          email: 'payables@initech.com',
          phone: '+1 555-0182',
          companyName: 'Initech Systems',
        },
      ];
      mockVendors = [
        {
          qboId: 'mock-vend-1',
          displayName: 'Amazon Web Services',
          email: 'billing@aws.amazon.com',
          phone: '',
          companyName: 'Amazon Web Services, Inc.',
        },
        {
          qboId: 'mock-vend-2',
          displayName: 'Slack Technologies',
          email: 'billing@slack.com',
          phone: '',
          companyName: 'Slack Technologies LLC',
        },
        {
          qboId: 'mock-vend-3',
          displayName: 'GitHub, Inc.',
          email: 'billing@github.com',
          phone: '',
          companyName: 'GitHub, Inc.',
        },
      ];
      mockInvoices = [
        {
          qboId: 'mock-inv-1',
          customerId: 'mock-cust-1',
          customerName: 'Acme Corporation',
          docNumber: 'INV-001',
          totalAmount: 4500.0,
          balance: 4500.0,
          status: 'UNPAID',
          txnDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000),
        },
        {
          qboId: 'mock-inv-2',
          customerId: 'mock-cust-2',
          customerName: 'Globex Corporation',
          docNumber: 'INV-002',
          totalAmount: 12500.0,
          balance: 0.0,
          status: 'PAID',
          txnDate: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        },
        {
          qboId: 'mock-inv-3',
          customerId: 'mock-cust-3',
          customerName: 'Initech Systems',
          docNumber: 'INV-003',
          totalAmount: 7800.0,
          balance: 7800.0,
          status: 'UNPAID',
          txnDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + 28 * 24 * 60 * 60 * 1000),
        },
        {
          qboId: 'mock-inv-4',
          customerId: 'mock-cust-1',
          customerName: 'Acme Corporation',
          docNumber: 'INV-004',
          totalAmount: 3200.0,
          balance: 3200.0,
          status: 'UNPAID',
          txnDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
        }, // Overdue
      ];
      mockBills = [
        {
          qboId: 'mock-bill-1',
          vendorId: 'mock-vend-1',
          vendorName: 'Amazon Web Services',
          docNumber: 'BILL-001',
          totalAmount: 3500.0,
          balance: 3500.0,
          status: 'UNPAID',
          txnDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + 12 * 24 * 60 * 60 * 1000),
        },
        {
          qboId: 'mock-bill-2',
          vendorId: 'mock-vend-2',
          vendorName: 'Slack Technologies',
          docNumber: 'BILL-002',
          totalAmount: 890.0,
          balance: 0.0,
          status: 'PAID',
          txnDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        },
        {
          qboId: 'mock-bill-3',
          vendorId: 'mock-vend-3',
          vendorName: 'GitHub, Inc.',
          docNumber: 'BILL-003',
          totalAmount: 1200.0,
          balance: 1200.0,
          status: 'UNPAID',
          txnDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
        },
      ];
      mockAccounts = [
        {
          qboId: 'mock-acc-checking',
          name: 'Checking',
          accountType: 'Bank',
          currentBalance: 45250.0,
        },
        {
          qboId: 'mock-acc-savings',
          name: 'Savings',
          accountType: 'Bank',
          currentBalance: 150000.0,
        },
        {
          qboId: 'mock-acc-revenue',
          name: 'Sales of Product Income',
          accountType: 'Income',
          currentBalance: 84000.0,
        },
        {
          qboId: 'mock-acc-supplies',
          name: 'Office Supplies Expense',
          accountType: 'Expense',
          currentBalance: 12000.0,
        },
        {
          qboId: 'mock-acc-rent',
          name: 'Rent Expense',
          accountType: 'Expense',
          currentBalance: 24000.0,
        },
      ];
    }

    for (const cust of mockCustomers) {
      await this.prisma.qBOCustomerCache.upsert({
        where: { companyId_qboId: { companyId, qboId: cust.qboId } },
        update: cust,
        create: { companyId, ...cust },
      });
    }

    for (const vend of mockVendors) {
      await this.prisma.qBOVendorCache.upsert({
        where: { companyId_qboId: { companyId, qboId: vend.qboId } },
        update: vend,
        create: { companyId, ...vend },
      });
    }

    for (const inv of mockInvoices) {
      await this.prisma.qBOInvoiceCache.upsert({
        where: { companyId_qboId: { companyId, qboId: inv.qboId } },
        update: inv,
        create: { companyId, ...inv },
      });
    }

    for (const bill of mockBills) {
      await this.prisma.qBOBillCache.upsert({
        where: { companyId_qboId: { companyId, qboId: bill.qboId } },
        update: bill,
        create: { companyId, ...bill },
      });
    }

    for (const acc of mockAccounts) {
      await this.prisma.qBOAccountCache.upsert({
        where: { companyId_qboId: { companyId, qboId: acc.qboId } },
        update: acc,
        create: { companyId, ...acc },
      });
    }

    const mockJournalEntries = [
      {
        qboId: 'mock-je-1',
        docNumber: 'JE-001',
        privateNote: 'Initial opening balance equity adjustment',
        txnDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        lines: [
          {
            amount: 5000.0,
            postingType: 'Debit',
            accountRefId: 'mock-acc-checking',
            accountRefName: 'Checking',
          },
          {
            amount: 5000.0,
            postingType: 'Credit',
            accountRefId: 'mock-acc-equity',
            accountRefName: 'Opening Balance Equity',
          },
        ],
      },
      {
        qboId: 'mock-je-2',
        docNumber: 'JE-002',
        privateNote: 'Owner investment',
        txnDate: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
        lines: [
          {
            amount: 10000.0,
            postingType: 'Debit',
            accountRefId: 'mock-acc-checking',
            accountRefName: 'Checking',
          },
          {
            amount: 10000.0,
            postingType: 'Credit',
            accountRefId: 'mock-acc-equity',
            accountRefName: 'Opening Balance Equity',
          },
        ],
      },
    ];

    for (const je of mockJournalEntries) {
      const dbJe = await this.prisma.qBOJournalEntryCache.upsert({
        where: { companyId_qboId: { companyId, qboId: je.qboId } },
        update: {
          docNumber: je.docNumber,
          privateNote: je.privateNote,
          txnDate: je.txnDate,
        },
        create: {
          companyId,
          qboId: je.qboId,
          docNumber: je.docNumber,
          privateNote: je.privateNote,
          txnDate: je.txnDate,
        },
      });

      await this.prisma.qBOJournalEntryLineCache.deleteMany({
        where: { journalEntryId: dbJe.id },
      });

      await this.prisma.qBOJournalEntryLineCache.createMany({
        data: je.lines.map((l) => ({
          journalEntryId: dbJe.id,
          amount: l.amount,
          postingType: l.postingType,
          accountRefId: l.accountRefId,
          accountRefName: l.accountRefName,
        })),
      });
    }
  }

  async toggleQboMode(
    companyId: string,
    targetMode: 'DEMO' | 'LIVE',
    template: string = 'SAAS',
  ) {
    // 1. Clear existing cache tables for this company
    await this.prisma.qBOCustomerCache.deleteMany({ where: { companyId } });
    await this.prisma.qBOVendorCache.deleteMany({ where: { companyId } });
    await this.prisma.qBOInvoiceCache.deleteMany({ where: { companyId } });
    await this.prisma.qBOBillCache.deleteMany({ where: { companyId } });
    await this.prisma.qBOAccountCache.deleteMany({ where: { companyId } });
    await this.prisma.qBOJournalEntryCache.deleteMany({ where: { companyId } });
    await this.prisma.syncJob.deleteMany({ where: { companyId } });

    if (targetMode === 'DEMO') {
      // 2. Set syncStatus and realmId to mock
      await this.prisma.company.update({
        where: { id: companyId },
        data: {
          syncStatus: 'CONNECTED',
          qboRealmId: `mock-${companyId}`,
        },
      });

      // 3. Upsert Mock Connection
      await this.prisma.qBOConnection.upsert({
        where: { companyId },
        update: {
          realmId: `mock-${companyId}`,
          accessToken: 'mock-access-token',
          refreshToken: 'mock-refresh-token',
          tokenExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        },
        create: {
          companyId,
          realmId: `mock-${companyId}`,
          accessToken: 'mock-access-token',
          refreshToken: 'mock-refresh-token',
          tokenExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        },
      });

      // 4. Seed mock cache data
      await this.seedMockData(companyId, 'Demo Company', template);

      return { success: true, isMock: true };
    } else {
      // 2. Set syncStatus to PENDING and clear realmId
      await this.prisma.company.update({
        where: { id: companyId },
        data: {
          syncStatus: 'PENDING',
          qboRealmId: null,
        },
      });

      // 3. Delete QBOConnection
      await this.prisma.qBOConnection.deleteMany({
        where: { companyId },
      });

      return { success: true, isMock: false };
    }
  }

  async updateAvatar(userId: string, avatarUrl: string) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { avatar: avatarUrl },

    });
    return user;
  }
}
