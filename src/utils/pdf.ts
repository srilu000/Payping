import { jsPDF } from 'jspdf';
import { Invoice } from '../types/payping';
import { formatDate } from './format';

function formatPdfCurrency(amount: number): string {
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(amount);
  return `INR ${formatted}`;
}

export function generateInvoicePdf(
  invoice: Invoice,
  businessName: string,
  ownerEmail: string
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 48;

  // Header accent bar
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, pageWidth, 8, 'F');

  // Business header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  doc.text(businessName || 'PayPing Studio', margin, 56);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(ownerEmail, margin, 74);

  // Invoice badge title on right
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(37, 99, 235);
  doc.text('INVOICE', pageWidth - margin, 56, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(invoice.invoiceNumber, pageWidth - margin, 74, { align: 'right' });

  // Divider
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(1);
  doc.line(margin, 96, pageWidth - margin, 96);

  // Bill To & Invoice Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('BILL TO', margin, 124);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(invoice.customerName, margin, 142);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  let yCustomer = 158;
  if (invoice.customerCompany) {
    doc.text(invoice.customerCompany, margin, yCustomer);
    yCustomer += 16;
  }
  doc.text(invoice.customerPhone, margin, yCustomer);
  yCustomer += 16;
  doc.text(invoice.customerEmail, margin, yCustomer);

  // Dates & Status on right
  const rightColX = pageWidth - margin - 170;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text('Issue Date:', rightColX, 124);
  doc.text('Due Date:', rightColX, 144);
  doc.text('Status:', rightColX, 164);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(formatDate(invoice.issueDate), pageWidth - margin, 124, { align: 'right' });
  doc.text(formatDate(invoice.dueDate), pageWidth - margin, 144, { align: 'right' });

  const statusText = invoice.status.toUpperCase();
  if (invoice.status === 'paid') doc.setTextColor(22, 163, 74);
  else if (invoice.status === 'overdue') doc.setTextColor(220, 38, 38);
  else if (invoice.status === 'partial') doc.setTextColor(124, 58, 237);
  else doc.setTextColor(217, 119, 6);
  doc.text(statusText, pageWidth - margin, 164, { align: 'right' });

  // Table header
  const tableTop = 230;
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, tableTop, pageWidth - margin * 2, 30, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, tableTop, pageWidth - margin, tableTop);
  doc.line(margin, tableTop + 30, pageWidth - margin, tableTop + 30);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text('Description', margin + 12, tableTop + 19);
  doc.text('Amount', pageWidth - margin - 12, tableTop + 19, { align: 'right' });

  // Line Item
  const rowY = tableTop + 56;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(invoice.title, pageWidth - margin * 2 - 160);
  doc.text(titleLines, margin + 12, rowY);

  doc.setFont('helvetica', 'bold');
  doc.text(formatPdfCurrency(invoice.amount), pageWidth - margin - 12, rowY, {
    align: 'right',
  });

  const afterRowY = rowY + Math.max(1, titleLines.length) * 16 + 18;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, afterRowY, pageWidth - margin, afterRowY);

  // Totals block
  const totalsX = pageWidth - margin - 210;
  let totalsY = afterRowY + 28;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text('Invoice Total', totalsX, totalsY);
  doc.setTextColor(15, 23, 42);
  doc.text(formatPdfCurrency(invoice.amount), pageWidth - margin - 12, totalsY, {
    align: 'right',
  });

  totalsY += 22;
  doc.setTextColor(71, 85, 105);
  doc.text('Amount Paid', totalsX, totalsY);
  doc.setTextColor(22, 163, 74);
  doc.text(`- ${formatPdfCurrency(invoice.amountPaid)}`, pageWidth - margin - 12, totalsY, {
    align: 'right',
  });

  totalsY += 14;
  doc.setDrawColor(203, 213, 225);
  doc.line(totalsX, totalsY, pageWidth - margin, totalsY);

  totalsY += 24;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Balance Due', totalsX, totalsY);
  doc.setTextColor(37, 99, 235);
  doc.text(formatPdfCurrency(invoice.balanceDue), pageWidth - margin - 12, totalsY, {
    align: 'right',
  });

  if (invoice.notes) {
    const notesY = totalsY + 48;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('NOTES', margin, notesY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    const noteLines = doc.splitTextToSize(invoice.notes, pageWidth - margin * 2);
    doc.text(noteLines, margin, notesY + 18);
  }

  // Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'Generated via PayPing — Smart Payment Reminder & Invoice Tracker',
    margin,
    doc.internal.pageSize.getHeight() - 36
  );

  doc.save(`${invoice.invoiceNumber}.pdf`);
}
