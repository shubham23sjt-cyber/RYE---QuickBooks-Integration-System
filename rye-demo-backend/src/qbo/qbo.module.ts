import { Module, forwardRef } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { SyncModule } from '../sync/sync.module';
import { IQboGateway, QboRoutingDispatcher } from './qbo.gateway';
import { RealQboAdapter } from './real-qbo.adapter';
import { MockQboAdapter } from './mock-qbo.adapter';
import { CustomerRepository } from './repositories/customer.repository';
import { InvoiceRepository } from './repositories/invoice.repository';
import { AccountRepository } from './repositories/account.repository';
import { CrmService } from './services/crm.service';
import { InvoiceService } from './services/invoice.service';
import { BillService } from './services/bill.service';
import { AccountService } from './services/account.service';
import { AnalyticsService } from './services/analytics.service';
import { PdfService } from './services/pdf.service';

@Module({
  imports: [forwardRef(() => SyncModule)],
  providers: [
    PrismaService,
    RealQboAdapter,
    MockQboAdapter,
    {
      provide: IQboGateway,
      useClass: QboRoutingDispatcher,
    },
    CustomerRepository,
    InvoiceRepository,
    AccountRepository,
    CrmService,
    InvoiceService,
    BillService,
    AccountService,
    AnalyticsService,
    PdfService,
  ],
  exports: [
    IQboGateway,
    CustomerRepository,
    InvoiceRepository,
    AccountRepository,
    CrmService,
    InvoiceService,
    BillService,
    AccountService,
    AnalyticsService,
    PdfService,
  ],
})
export class QboModule {}
