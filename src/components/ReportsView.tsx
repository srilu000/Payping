import { useMemo, useState } from 'react';
import { Download, MessageSquare } from 'lucide-react';
import { Invoice, Payment } from '../types/payping';
import {
  downloadCsv,
  formatDate,
  formatINR,
  getDaysDeltaFromToday,
} from '../utils/format';
import { StatusLabel } from './StatusBadge';

interface ReportsViewProps {
  invoices: Invoice[];
  payments: Payment[];
  onOpenReminder: (invoice: Invoice) => void;
}

type ReportTab = 'monthly' | 'pending' | 'overdue';

export function ReportsView({
  invoices,
  payments,
  onOpenReminder,
}: ReportsViewProps) {
  const [activeReport, setActiveReport] = useState<ReportTab>('monthly');

  const monthlyRows = useMemo(() => {
    const map = new Map<
      string,
      {
        monthKey: string;
        monthLabel: string;
        invoiced: number;
        collected: number;
        invoiceCount: number;
        paymentCount: number;
      }
    >();

    const ensureBucket = (ym: string) => {
      let existing = map.get(ym);
      if (!existing) {
        const [y, m] = ym.split('-').map(Number);
        const date = new Date(y, (m || 1) - 1, 1);
        existing = {
          monthKey: ym,
          monthLabel: date.toLocaleDateString('en-IN', {
            month: 'long',
            year: 'numeric',
          }),
          invoiced: 0,
          collected: 0,
          invoiceCount: 0,
          paymentCount: 0,
        };
        map.set(ym, existing);
      }
      return existing;
    };

    for (const inv of invoices) {
      const b = ensureBucket(inv.issueDate.slice(0, 7));
      b.invoiced += inv.amount;
      b.invoiceCount += 1;
    }

    for (const pay of payments) {
      const b = ensureBucket(pay.paymentDate.slice(0, 7));
      b.collected += pay.amount;
      b.paymentCount += 1;
    }

    return Array.from(map.values()).sort((a, b) =>
      b.monthKey.localeCompare(a.monthKey)
    );
  }, [invoices, payments]);

  const pendingRows = useMemo(
    () =>
      invoices
        .filter((i) => i.status === 'pending' || i.status === 'partial')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [invoices]
  );

  const overdueRows = useMemo(
    () =>
      invoices
        .filter((i) => i.status === 'overdue')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [invoices]
  );

  const handleExportCsv = () => {
    if (activeReport === 'monthly') {
      downloadCsv(
        'payping-monthly-collection-report.csv',
        ['Month', 'Invoices Issued', 'Total Invoiced (INR)', 'Payments Count', 'Total Collected (INR)', 'Collection Rate (%)'],
        monthlyRows.map((r) => [
          r.monthLabel,
          r.invoiceCount,
          r.invoiced.toFixed(2),
          r.paymentCount,
          r.collected.toFixed(2),
          r.invoiced > 0 ? Math.round((r.collected / r.invoiced) * 100) : 0,
        ])
      );
      return;
    }

    if (activeReport === 'pending') {
      downloadCsv(
        'payping-pending-payments-report.csv',
        ['Invoice #', 'Customer', 'Phone', 'Title', 'Due Date', 'Status', 'Total (INR)', 'Paid (INR)', 'Balance Due (INR)'],
        pendingRows.map((i) => [
          i.invoiceNumber,
          i.customerName,
          i.customerPhone,
          i.title,
          i.dueDate,
          i.status,
          i.amount.toFixed(2),
          i.amountPaid.toFixed(2),
          i.balanceDue.toFixed(2),
        ])
      );
      return;
    }

    downloadCsv(
      'payping-overdue-payments-report.csv',
      ['Invoice #', 'Customer', 'Phone', 'Title', 'Due Date', 'Days Overdue', 'Total (INR)', 'Paid (INR)', 'Balance Due (INR)'],
      overdueRows.map((i) => [
        i.invoiceNumber,
        i.customerName,
        i.customerPhone,
        i.title,
        i.dueDate,
        Math.max(1, -getDaysDeltaFromToday(i.dueDate)),
        i.amount.toFixed(2),
        i.amountPaid.toFixed(2),
        i.balanceDue.toFixed(2),
      ])
    );
  };

  const pendingTotal = pendingRows.reduce((sum, i) => sum + i.balanceDue, 0);
  const overdueTotal = overdueRows.reduce((sum, i) => sum + i.balanceDue, 0);
  const totalCollected = payments.reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveReport('monthly')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeReport === 'monthly'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Monthly Collection
          </button>
          <button
            type="button"
            onClick={() => setActiveReport('pending')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeReport === 'pending'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pending Payments ({pendingRows.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveReport('overdue')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeReport === 'overdue'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Overdue Payments ({overdueRows.length})
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">All-Time Collected</p>
          <p className="mt-2 text-2xl font-bold font-mono text-emerald-700 tabular-nums">
            {formatINR(totalCollected)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Upcoming / Pending Balance</p>
          <p className="mt-2 text-2xl font-bold font-mono text-amber-700 tabular-nums">
            {formatINR(pendingTotal)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Overdue Balance</p>
          <p className="mt-2 text-2xl font-bold font-mono text-red-600 tabular-nums">
            {formatINR(overdueTotal)}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {activeReport === 'monthly' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Month</th>
                  <th className="py-3 px-4 text-right">Invoices Issued</th>
                  <th className="py-3 px-4 text-right">Total Billed</th>
                  <th className="py-3 px-4 text-right">Payments Logged</th>
                  <th className="py-3 px-4 text-right">Total Collected</th>
                  <th className="py-3 px-6 text-right">Collection Ratio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {monthlyRows.map((row) => {
                  const ratio =
                    row.invoiced > 0
                      ? Math.round((row.collected / row.invoiced) * 100)
                      : row.collected > 0
                      ? 100
                      : 0;
                  return (
                    <tr key={row.monthKey} className="hover:bg-slate-50/80">
                      <td className="py-3.5 px-6 font-semibold text-slate-900">
                        {row.monthLabel}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {row.invoiceCount}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                        {formatINR(row.invoiced)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {row.paymentCount}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatINR(row.collected)}
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {ratio}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {activeReport === 'pending' && (
          <div className="overflow-x-auto">
            {pendingRows.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No pending invoices right now.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-6">Invoice</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Balance Due</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {pendingRows.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/80">
                      <td className="py-3.5 px-6 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900">{inv.customerName}</p>
                        <p className="text-xs text-slate-500">{inv.title}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {formatDate(inv.dueDate)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusLabel status={inv.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatINR(inv.balanceDue)}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenReminder(inv)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md cursor-pointer whitespace-nowrap"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Remind
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeReport === 'overdue' && (
          <div className="overflow-x-auto">
            {overdueRows.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Zero overdue invoices. Great collection health!
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-6">Invoice</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4 text-right">Days Overdue</th>
                    <th className="py-3 px-4 text-right">Balance Due</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {overdueRows.map((inv) => {
                    const daysOverdue = Math.max(1, -getDaysDeltaFromToday(inv.dueDate));
                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/80">
                        <td className="py-3.5 px-6 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-slate-900">{inv.customerName}</p>
                          <p className="text-xs font-mono text-slate-500 tabular-nums">
                            {inv.customerPhone}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {formatDate(inv.dueDate)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold text-red-600 tabular-nums">
                          {daysOverdue}d
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold text-red-600 tabular-nums whitespace-nowrap">
                          {formatINR(inv.balanceDue)}
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenReminder(inv)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer whitespace-nowrap"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Follow Up
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
