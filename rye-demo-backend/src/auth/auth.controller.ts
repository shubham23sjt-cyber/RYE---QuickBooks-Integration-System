import { Controller, Get, Post, Body, Res, Req, Delete } from '@nestjs/common';
import { AuthService } from './auth.service';
import { QboService } from './qbo.service';
import { PrismaService } from '../prisma.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly qboService: QboService,
    private readonly prisma: PrismaService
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
  connect(@Res() res: any) {
    const url = this.authService.getConnectUrl();
    res.redirect(url);
  }

  @Get('callback')
  async callback(@Req() req: any, @Res() res: any) {
    try {
      const realmId = req.query.realmId;
      await this.authService.handleCallback(req.url, realmId);
      res.redirect('http://localhost:5173/?connected=true');
    } catch (e) {
      res.redirect('http://localhost:5173/?error=auth_failed');
    }
  }

  @Delete('qbo/disconnect')
  async disconnect() {
    await this.prisma.qBOConnection.deleteMany({
      where: { companyId: 'demo-company-id' }
    });
    return { success: true };
  }

  // --- DATA FETCHING ---

  @Get('qbo/stats')
  async getStats() {
    return this.qboService.getStats();
  }

  @Get('qbo/history')
  async getHistory() {
    return this.prisma.syncJob.findMany({
      where: { companyId: 'demo-company-id' },
      orderBy: { startedAt: 'desc' },
      take: 10
    });
  }

  @Get('qbo/invoices')
  async getInvoices() {
    return this.qboService.getInvoices();
  }

  @Post('qbo/invoices')
  async createInvoice(@Body() body: any) {
    return this.qboService.createInvoice(body);
  }

  @Get('qbo/bills')
  async getBills() {
    return this.qboService.getBills();
  }

  @Get('qbo/customers')
  async getCustomers() {
    return this.qboService.getCustomers();
  }

  @Post('qbo/customers')
  async createCustomer(@Body() body: any) {
    return this.qboService.createCustomer(body);
  }

  @Get('qbo/vendors')
  async getVendors() {
    return this.qboService.getVendors();
  }

  @Post('qbo/bills')
  async createBill(@Body() body: any) {
    return this.qboService.createBill(body);
  }
}
