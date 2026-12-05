import { Invoice } from '../types/payping';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function formatINR(amount: number): string {
  return inrFormatter.format(amount);
}

export function formatDate(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso.includes('T') ? iso : `${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getDaysDeltaFromToday(isoDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${isoDate}T00:00:00`);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function normalizeWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const digits = normalizeWhatsAppDigits(phone);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export type ReminderTemplateKey = 'friendly' | 'due_today' | 'overdue' | 'custom';

export function generateReminderMessage(
  templateKey: ReminderTemplateKey,
  invoice: Invoice,
  businessName: string
): string {
  const firstName = invoice.customerName.split(' ')[0] || invoice.customerName;
  const sender = businessName || 'PayPing';
  const dueFormatted = formatDate(invoice.dueDate);
  const amountText = formatINR(invoice.balanceDue);

  switch (templateKey) {
    case 'friendly':
      return `Hi ${firstName}, hope you're doing well! This is a quick reminder for Invoice ${invoice.invoiceNumber} (${invoice.title}) with a balance of ${amountText}, due on ${dueFormatted}. Please let us know if you need any details. — ${sender}`;
    case 'due_today':
      return `Hi ${firstName}, Invoice ${invoice.invoiceNumber} for ${amountText} (${invoice.title}) is due today (${dueFormatted}). Kindly share the payment confirmation once completed via UPI or bank transfer. Thank you! — ${sender}`;
    case 'overdue': {
      const daysOverdue = Math.max(1, -getDaysDeltaFromToday(invoice.dueDate));
      return `Hi ${firstName}, gentle follow-up on Invoice ${invoice.invoiceNumber} (${invoice.title}). The pending balance of ${amountText} was due on ${dueFormatted} (${daysOverdue} day${daysOverdue === 1 ? '' : 's'} ago). Please let us know when we can expect settlement. — ${sender}`;
    }
    case 'custom':
    default:
      return `Hi ${firstName}, following up regarding Invoice ${invoice.invoiceNumber} (${invoice.title}) for ${amountText}, due ${dueFormatted}. — ${sender}`;
  }
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const escapeCell = (val: string | number): string => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];

  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
