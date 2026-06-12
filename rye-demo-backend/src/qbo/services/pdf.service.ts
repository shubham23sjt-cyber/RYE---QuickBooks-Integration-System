import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';

@Injectable()
export class PdfService {
  async generateInvoicePdf(invoice: any, customer: any): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50, size: 'A4' });
        const chunks: Buffer[] = [];

        doc.on('data', (chunk) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', (err) => reject(err));

        // --- Colors & Branding ---
        const PRIMARY_COLOR = '#111318'; // Dark Slate
        const ACCENT_COLOR = '#4f9ef8'; // Bright Blue
        const TEXT_COLOR = '#2e3240'; // Charcoal
        const MUTED_COLOR = '#8b9ab0'; // Slate Grey
        const SUCCESS_COLOR = '#34d399'; // Mint Green
        const DANGER_COLOR = '#f87171'; // Coral Red
        const LIGHT_BG = '#f8fafc'; // Off-white

        // --- Header Section ---
        doc.fillColor(PRIMARY_COLOR);
        doc.font('Helvetica-Bold').fontSize(24).text('RYE APP', 50, 50);
        doc
          .font('Helvetica')
          .fontSize(10)
          .fillColor(MUTED_COLOR)
          .text('Automated FinOps Portal', 50, 75);

        doc
          .font('Helvetica-Bold')
          .fontSize(22)
          .fillColor(PRIMARY_COLOR)
          .text('INVOICE', 400, 50, { align: 'right', width: 145 });
        const docNum = invoice.docNumber || invoice.DocNumber || 'Draft';
        doc
          .font('Helvetica-Bold')
          .fontSize(12)
          .fillColor(ACCENT_COLOR)
          .text(`#${docNum}`, 400, 75, { align: 'right', width: 145 });

        // Horizontal Line
        doc
          .strokeColor('#e2e8f0')
          .lineWidth(1)
          .moveTo(50, 105)
          .lineTo(545, 105)
          .stroke();

        // --- Metadata / Billing Info Grid ---
        const gridY = 120;

        // From Address
        doc
          .font('Helvetica-Bold')
          .fontSize(10)
          .fillColor(PRIMARY_COLOR)
          .text('FROM:', 50, gridY);
        doc.font('Helvetica').fontSize(9).fillColor(TEXT_COLOR);
        doc.text('RYE Demo Corporation', 50, gridY + 15);
        doc.text('100 Pine Street, Suite 1200', 50, gridY + 28);
        doc.text('San Francisco, CA 94111', 50, gridY + 41);
        doc.text('billing@rye.app', 50, gridY + 54);

        // To Address
        doc
          .font('Helvetica-Bold')
          .fontSize(10)
          .fillColor(PRIMARY_COLOR)
          .text('BILL TO:', 200, gridY);
        doc.font('Helvetica').fontSize(9).fillColor(TEXT_COLOR);
        const custName =
          customer?.displayName || invoice.customerName || 'Client Name';
        const custCompany = customer?.companyName || '';
        const custEmail = customer?.email || '';
        const custPhone = customer?.phone || '';

        let toOffset = gridY + 15;
        doc.text(custName, 200, toOffset);
        if (custCompany) {
          toOffset += 13;
          doc.text(custCompany, 200, toOffset);
        }
        if (custEmail) {
          toOffset += 13;
          doc.text(custEmail, 200, toOffset);
        }
        if (custPhone) {
          toOffset += 13;
          doc.text(custPhone, 200, toOffset);
        }

        // Invoice metadata block (Right Column)
        const metaX = 380;
        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor(MUTED_COLOR)
          .text('DATE ISSUED:', metaX, gridY);
        const txnDateStr = invoice.txnDate
          ? new Date(invoice.txnDate).toLocaleDateString()
          : new Date().toLocaleDateString();
        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor(TEXT_COLOR)
          .text(txnDateStr, metaX + 90, gridY);

        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor(MUTED_COLOR)
          .text('DUE DATE:', metaX, gridY + 16);
        const dueDateStr = invoice.dueDate
          ? new Date(invoice.dueDate).toLocaleDateString()
          : new Date().toLocaleDateString();
        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor(TEXT_COLOR)
          .text(dueDateStr, metaX + 90, gridY + 16);

        // Status Badge
        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor(MUTED_COLOR)
          .text('PAYMENT STATUS:', metaX, gridY + 32);
        const status = (invoice.status || 'UNPAID').toUpperCase();
        const badgeColor = status === 'PAID' ? SUCCESS_COLOR : DANGER_COLOR;

        // Draw badge box
        doc.save();
        doc.fillColor(badgeColor);
        doc.roundedRect(metaX + 90, gridY + 28, 50, 14, 3).fill();
        doc
          .fillColor('#ffffff')
          .font('Helvetica-Bold')
          .fontSize(8)
          .text(status, metaX + 90, gridY + 31, { width: 50, align: 'center' });
        doc.restore();

        // Divider before items table
        doc
          .strokeColor('#e2e8f0')
          .lineWidth(1)
          .moveTo(50, 210)
          .lineTo(545, 210)
          .stroke();

        // --- Table Headers ---
        const tableY = 230;
        doc.font('Helvetica-Bold').fontSize(9).fillColor(MUTED_COLOR);
        doc.text('DESCRIPTION', 50, tableY);
        doc.text('RATE', 330, tableY, { width: 60, align: 'right' });
        doc.text('QTY', 420, tableY, { width: 40, align: 'center' });
        doc.text('AMOUNT', 480, tableY, { width: 65, align: 'right' });

        // Divider under headers
        doc
          .strokeColor(PRIMARY_COLOR)
          .lineWidth(1)
          .moveTo(50, 245)
          .lineTo(545, 245)
          .stroke();

        // --- Table Row ---
        const rowY = 260;
        doc.font('Helvetica').fontSize(9).fillColor(TEXT_COLOR);

        // Single Line summary description
        const desc = `Services Rendered - Ref Invoice #${docNum}`;
        doc.text(desc, 50, rowY, { width: 260 });

        const rateVal = invoice.totalAmount || 0;
        doc.text(`$${rateVal.toFixed(2)}`, 330, rowY, {
          width: 60,
          align: 'right',
        });
        doc.text('1', 420, rowY, { width: 40, align: 'center' });
        doc.text(`$${rateVal.toFixed(2)}`, 480, rowY, {
          width: 65,
          align: 'right',
        });

        // Table Bottom border line
        doc
          .strokeColor('#e2e8f0')
          .lineWidth(0.5)
          .moveTo(50, 310)
          .lineTo(545, 310)
          .stroke();

        // --- Summary Block ---
        const summaryY = 330;
        const summaryLabelX = 350;
        const summaryValX = 480;

        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor(MUTED_COLOR)
          .text('Subtotal:', summaryLabelX, summaryY, {
            align: 'right',
            width: 110,
          });
        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor(TEXT_COLOR)
          .text(`$${rateVal.toFixed(2)}`, summaryValX, summaryY, {
            align: 'right',
            width: 65,
          });

        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor(MUTED_COLOR)
          .text('Tax (0%):', summaryLabelX, summaryY + 16, {
            align: 'right',
            width: 110,
          });
        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor(TEXT_COLOR)
          .text('$0.00', summaryValX, summaryY + 16, {
            align: 'right',
            width: 65,
          });

        // Draw light background for total
        doc.save();
        doc.fillColor(LIGHT_BG);
        doc.roundedRect(summaryLabelX - 10, summaryY + 32, 215, 25, 4).fill();
        doc.restore();

        const totalVal = invoice.totalAmount || 0;
        doc
          .font('Helvetica-Bold')
          .fontSize(10)
          .fillColor(PRIMARY_COLOR)
          .text('Total Amount:', summaryLabelX, summaryY + 39, {
            align: 'right',
            width: 110,
          });
        doc
          .font('Helvetica-Bold')
          .fontSize(10)
          .fillColor(PRIMARY_COLOR)
          .text(`$${totalVal.toFixed(2)}`, summaryValX, summaryY + 39, {
            align: 'right',
            width: 65,
          });

        const balanceVal =
          invoice.balance !== undefined ? invoice.balance : totalVal;
        const paidVal = totalVal - balanceVal;

        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor(MUTED_COLOR)
          .text('Amount Paid:', summaryLabelX, summaryY + 70, {
            align: 'right',
            width: 110,
          });
        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor(SUCCESS_COLOR)
          .text(`$${paidVal.toFixed(2)}`, summaryValX, summaryY + 70, {
            align: 'right',
            width: 65,
          });

        doc
          .font('Helvetica-Bold')
          .fontSize(10)
          .fillColor(PRIMARY_COLOR)
          .text('Balance Due:', summaryLabelX, summaryY + 86, {
            align: 'right',
            width: 110,
          });
        doc
          .font('Helvetica-Bold')
          .fontSize(10)
          .fillColor(ACCENT_COLOR)
          .text(`$${balanceVal.toFixed(2)}`, summaryValX, summaryY + 86, {
            align: 'right',
            width: 65,
          });

        // --- Footer ---
        const footerY = 500;
        doc
          .strokeColor('#e2e8f0')
          .lineWidth(1)
          .moveTo(50, footerY)
          .lineTo(545, footerY)
          .stroke();

        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor(PRIMARY_COLOR)
          .text('Terms & Notes', 50, footerY + 15);
        doc.font('Helvetica').fontSize(8).fillColor(MUTED_COLOR);
        doc.text(
          'Payment is due immediately or within the specified due date periods. Real-time updates synchronized directly from QuickBooks Online databases.',
          50,
          footerY + 28,
          { width: 495 },
        );

        doc
          .font('Helvetica-Bold')
          .fontSize(10)
          .fillColor(ACCENT_COLOR)
          .text('Thank you for your business!', 50, footerY + 60, {
            width: 495,
            align: 'center',
          });

        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }
}
