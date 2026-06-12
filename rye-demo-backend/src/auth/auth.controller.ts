import {
  Controller,
  Get,
  Post,
  Body,
  Res,
  Req,
  Delete,
  Param,
  Patch,
  Query,
  UseGuards,
  UnauthorizedException,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { CrmService } from '../qbo/services/crm.service';
import { InvoiceService } from '../qbo/services/invoice.service';
import { BillService } from '../qbo/services/bill.service';
import { AccountService } from '../qbo/services/account.service';
import { AnalyticsService } from '../qbo/services/analytics.service';
import { PdfService } from '../qbo/services/pdf.service';
import { PrismaService } from '../prisma.service';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import * as fs from 'fs';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly crmService: CrmService,
    private readonly invoiceService: InvoiceService,
    private readonly billService: BillService,
    private readonly accountService: AccountService,
    private readonly analyticsService: AnalyticsService,
    private readonly pdfService: PdfService,
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  @Post('register')
  async register(@Body() body: any) {
    return this.authService.register(body);
  }

  @Post('login')
  async login(@Body() body: any) {
    return this.authService.login(body);
  }

  @Get('qbo/connect')
  async connect(@Query('token') token: string, @Res() res: any) {
    if (!token) {
      throw new UnauthorizedException('No token provided');
    }
    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret:
          process.env.JWT_SECRET || 'rye_demo_secret_key_change_in_production',
      });
      const companyId = await this.getCompanyIdForUser(payload.sub);
      const url = this.authService.getConnectUrl(companyId);
      res.redirect(url);
    } catch (e) {
      res.redirect('http://localhost:5173/?error=auth_failed');
    }
  }

  @Get('callback')
  async callback(@Req() req: any, @Res() res: any) {
    console.log('DEBUG: AuthController callback hit!');
    const protocol = req.protocol;
    const host = req.get('host');
    const fullUrl = `${protocol}://${host}${req.originalUrl}`;
    console.log('DEBUG: Full Callback URL:', fullUrl);

    try {
      const realmId = req.query.realmId;
      const companyId = req.query.state; // Passed via oauth state
      await this.authService.handleCallback(fullUrl, realmId, companyId);
      res.redirect('http://localhost:5173/?connected=true');
    } catch (e) {
      res.redirect('http://localhost:5173/?error=auth_failed');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete('qbo/disconnect')
  async disconnect(@Req() req: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    await this.prisma.qBOConnection.deleteMany({
      where: { companyId },
    });
    await this.prisma.company.update({
      where: { id: companyId },
      data: {
        qboRealmId: null,
        syncStatus: 'PENDING',
      },
    });
    return { success: true };
  }

  @UseGuards(JwtAuthGuard)
  @Post('qbo/toggle')
  async toggleMode(@Req() req: any, @Body() body: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.authService.toggleQboMode(
      companyId,
      body.targetMode,
      body.template,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('avatar/upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (req, file, cb) => {
          const dir = './uploads/avatars';
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          cb(null, dir);
        },
        filename: (req: any, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          const ext = extname(file.originalname);
          cb(null, `avatar-${req.user.sub}-${uniqueSuffix}${ext}`);
        },
      }),
    }),
  )
  async uploadAvatar(@Req() req: any, @UploadedFile() file: any) {
    if (!file) {
      throw new UnauthorizedException('No file uploaded');
    }
    const avatarUrl = `/auth/avatar/${file.filename}`;
    const user = await this.prisma.user.update({
      where: { id: req.user.sub },
      data: { avatar: avatarUrl },
    });

    const company = await this.prisma.company.findFirst({
      where: { userId: user.id },
    });
    let connected = false;
    if (company) {
      const qboConn = await this.prisma.qBOConnection.findUnique({
        where: { companyId: company.id },
      });
      if (qboConn) connected = true;
    }

    return {
      success: true,
      avatarUrl,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        connected,
      },
    };
  }

  @Get('avatar/:filename')
  async serveAvatar(@Param('filename') filename: string, @Res() res: any) {
    return res.sendFile(filename, { root: './uploads/avatars' });
  }

  @UseGuards(JwtAuthGuard)
  @Get('qbo/invoices/:id/pdf')
  async downloadInvoicePdf(
    @Req() req: any,
    @Param('id') id: string,
    @Res() res: any,
  ) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    const invoice = await this.prisma.qBOInvoiceCache.findFirst({
      where: { companyId, qboId: id },
    });
    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }
    let customer: any = null;
    if (invoice.customerId) {
      customer = await this.prisma.qBOCustomerCache.findFirst({
        where: { companyId, qboId: invoice.customerId },
      });
    }
    try {
      const pdfBuffer = await this.pdfService.generateInvoicePdf(
        invoice,
        customer,
      );
      const docNum = invoice.docNumber || 'invoice';
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="invoice-${docNum}.pdf"`,
        'Content-Length': pdfBuffer.length,
      });
      return res.end(pdfBuffer);
    } catch (e: any) {
      console.error('PDF Generation Error:', e);
      return res.status(500).json({ message: 'Failed to generate PDF' });
    }
  }

  // --- DATA FETCHING ---

  @UseGuards(JwtAuthGuard)
  @Get('qbo/stats')
  async getStats(@Req() req: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.analyticsService.getStats(companyId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('qbo/history')
  async getHistory(@Req() req: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.prisma.syncJob.findMany({
      where: { companyId },
      orderBy: { startedAt: 'desc' },
      take: 10,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Get('qbo/invoices')
  async getInvoices(@Req() req: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.invoiceService.getInvoices(companyId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('qbo/invoices')
  async createInvoice(@Req() req: any, @Body() body: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.invoiceService.createInvoice(companyId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get('qbo/bills')
  async getBills(@Req() req: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.billService.getBills(companyId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('qbo/journal-entries')
  async getJournalEntries(@Req() req: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.analyticsService.getJournalEntries(companyId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('qbo/customers')
  async getCustomers(@Req() req: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.crmService.getCustomers(companyId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('qbo/customers')
  async createCustomer(@Req() req: any, @Body() body: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.crmService.createCustomer(companyId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('qbo/customers/:id')
  async updateCustomer(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.crmService.updateCustomer(companyId, id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('qbo/customers/:id')
  async deleteCustomer(@Req() req: any, @Param('id') id: string) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.crmService.deleteCustomer(companyId, id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('qbo/vendors')
  async getVendors(@Req() req: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.crmService.getVendors(companyId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('qbo/bills')
  async createBill(@Req() req: any, @Body() body: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.billService.createBill(companyId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post('qbo/journal-entries')
  async createJournalEntry(@Req() req: any, @Body() body: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.analyticsService.createJournalEntry(companyId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post('qbo/payments')
  async createPayment(@Req() req: any, @Body() body: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.invoiceService.createPayment(companyId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post('qbo/bill-payments')
  async createBillPayment(@Req() req: any, @Body() body: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.billService.createBillPayment(companyId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get('qbo/accounts')
  async getAccounts(@Req() req: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.accountService.getAccounts(companyId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('qbo/accounts')
  async createAccount(@Req() req: any, @Body() body: any) {
    const companyId = await this.getCompanyIdForUser(req.user.sub);
    return this.accountService.createAccount(companyId, body);
  }

  private async getCompanyIdForUser(userId: string): Promise<string> {
    const company = await this.prisma.company.findFirst({
      where: { userId },
    });
    if (!company) {
      throw new UnauthorizedException('No company found for this user');
    }
    return company.id;
  }
}
