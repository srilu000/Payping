import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  IndianRupee,
  MessageSquare,
  Wallet,
} from 'lucide-react';
import { Invoice, NavTab, Payment } from '../types/payping';
import { formatDate, formatINR, getDaysDeltaFromToday } from '../utils/format';
import { StatusLabel } from './StatusBadge';

interface DashboardViewProps {
  invoices: Invoice[];
  payments: Payment[];
  onNavigate: (tab: NavTab) => void;
  onOpenReminder: (invoice: Invoice) => void;
  onOpenPayment: (invoice: Invoice) => void;
  onQuickMarkPaid: (invoice: Invoice) => void;
}

export function DashboardView({
  invoices,
  payments,
  onNavigate,
  onOpenReminder,
  onOpenPayment,
  onQuickMarkPaid,
}: DashboardViewProps) {
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const totalCollected = invoices.reduce((sum, i) => sum + i.amountPaid, 0);
    const totalDue = invoices.reduce((sum, i) => sum + i.balanceDue, 0);

    const overdueInvoices = invoices.filter((i) => i.status === 'overdue');
    const overdueAmount = overdueInvoices.reduce((sum, i) => sum + i.balanceDue, 0);

    const upcomingInvoices = invoices.filter((i) => {
      if (i.status === 'paid' || i.status === 'overdue') return false;
      const delta = getDaysDeltaFromToday(i.dueDate);
      return delta >= 0 && delta <= 14;
    });
    const upcomingAmount = upcomingInvoices.reduce((sum, i) => sum + i.balanceDue, 0);

    return {
      totalCollected,
      totalDue,
      overdueAmount,
      overdueCount: overdueInvoices.length,
      upcomingAmount,
      upcomingCount: upcomingInvoices.length,
      paidCount: invoices.filter((i) => i.status === 'paid').length,
      pendingCount: invoices.filter((i) => i.status === 'pending').length,
      partialCount: invoices.filter((i) => i.status === 'partial').length,
    };
  }, [invoices]);

  const monthlySeries = useMemo(() => {
    const months: Array<{
      key: string;
      label: string;
      billed: number;
      collected: number;
    }> = [];
    const now = new Date();
    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short' });
      months.push({ key, label, billed: 0, collected: 0 });
    }

    const monthMap = new Map(months.map((m) => [m.key, m]));
    for (const inv of invoices) {
      const key = inv.issueDate.slice(0, 7);
      const bucket = monthMap.get(key);
      if (bucket) {
        bucket.billed += inv.amount;
      }
    }
    for (const pay of payments) {
      const key = pay.paymentDate.slice(0, 7);
      const bucket = monthMap.get(key);
      if (bucket) {
        bucket.collected += pay.amount;
      }
    }

    return months;
  }, [invoices, payments]);

  const maxChartVal = useMemo(() => {
    const peak = Math.max(
      10000,
      ...monthlySeries.map((m) => Math.max(m.billed, m.collected))
    );
    return Math.ceil(peak / 10000) * 10000;
  }, [monthlySeries]);

  const actionQueue = useMemo(() => {
    return invoices
      .filter((i) => i.status !== 'paid')
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 5);
  }, [invoices]);

  const activeHover = monthlySeries.find((m) => m.key === hoveredMonth);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Payments Due</span>
            <Wallet className="w-4 h-4 text-blue-600" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatINR(metrics.totalDue)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Across {metrics.overdueCount + metrics.pendingCount + metrics.partialCount} open invoices
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Collected</span>
            <IndianRupee className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatINR(metrics.totalCollected)}
          </p>
          <p className="mt-1.5 text-xs text-emerald-700 tabular-nums">
            {metrics.paidCount} paid in full · {payments.length} payments logged
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Overdue Payments</span>
            <AlertTriangle className="w-4 h-4 text-red-600" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-bold text-red-600 font-mono tabular-nums">
            {formatINR(metrics.overdueAmount)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {metrics.overdueCount} invoice{metrics.overdueCount === 1 ? '' : 's'} past due date
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Upcoming (14 Days)</span>
            <CalendarClock className="w-4 h-4 text-violet-600" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatINR(metrics.upcomingAmount)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {metrics.upcomingCount} invoice{metrics.upcomingCount === 1 ? '' : 's'} due soon
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Monthly Revenue Summary
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Invoiced amount vs actual collected payments over the last 6 months
              </p>
            </div>
            <div className="flex items-center gap-5 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 inline-block" />
                Invoiced
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-violet-600 inline-block" />
                Collected
              </span>
            </div>
          </div>

          <div className="relative">
            <div className="h-56 flex items-end gap-3 sm:gap-5 pt-6 pb-2 border-b border-slate-200">
              {monthlySeries.map((item) => {
                const billedHeight = Math.max(
                  item.billed > 0 ? 6 : 0,
                  Math.round((item.billed / maxChartVal) * 180)
                );
                const collectedHeight = Math.max(
                  item.collected > 0 ? 6 : 0,
                  Math.round((item.collected / maxChartVal) * 180)
                );
                const isHovered = hoveredMonth === item.key;

                return (
                  <div
                    key={item.key}
                    onMouseEnter={() => setHoveredMonth(item.key)}
                    onMouseLeave={() => setHoveredMonth(null)}
                    className={`flex-1 flex flex-col items-center justify-end h-full rounded-lg px-1 transition-colors ${
                      isHovered ? 'bg-slate-50' : ''
                    }`}
                  >
                    <div className="w-full flex items-end justify-center gap-1.5 h-[180px]">
                      <div
                        className="w-4 sm:w-6 bg-blue-600 rounded-t transition-all duration-200"
                        style={{ height: `${billedHeight}px` }}
                        title={`${item.label} Invoiced: ${formatINR(item.billed)}`}
                      />
                      <div
                        className="w-4 sm:w-6 bg-violet-600 rounded-t transition-all duration-200"
                        style={{ height: `${collectedHeight}px` }}
                        title={`${item.label} Collected: ${formatINR(item.collected)}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-3 sm:gap-5 pt-2.5">
              {monthlySeries.map((item) => (
                <div
                  key={item.key}
                  className="flex-1 text-center text-xs font-medium text-slate-600"
                >
                  {item.label}
                </div>
              ))}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              {activeHover ? (
                <div className="flex items-center gap-4 tabular-nums">
                  <span className="font-semibold text-slate-900">{activeHover.label}</span>
                  <span>Invoiced: {formatINR(activeHover.billed)}</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-violet-700 font-medium">
                    Collected: {formatINR(activeHover.collected)}
                  </span>
                </div>
              ) : (
                <span>Hover a month column to inspect billed vs collected amounts.</span>
              )}
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
              >
                Open full reports
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Invoice Breakdown</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live status across all {invoices.length} invoices
            </p>

            <div className="mt-6 space-y-4">
              <div className="flex items-center justify-between text-sm py-2 border-b border-slate-100">
                <StatusLabel status="paid" />
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {metrics.paidCount}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm py-2 border-b border-slate-100">
                <StatusLabel status="partial" />
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {metrics.partialCount}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm py-2 border-b border-slate-100">
                <StatusLabel status="pending" />
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {metrics.pendingCount}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm py-2">
                <StatusLabel status="overdue" />
                <span className="font-mono font-semibold text-red-600 tabular-nums">
                  {metrics.overdueCount}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between">
            <span className="text-xs text-slate-500">Recent payments</span>
            <span className="text-xs font-mono font-semibold text-slate-900 tabular-nums">
              {payments[0] ? `${formatINR(payments[0].amount)} · ${formatDate(payments[0].paymentDate)}` : 'None yet'}
            </span>
          </div>
        </section>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Follow-Up Queue
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Overdue and upcoming invoices sorted by earliest due date
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('invoices')}
            className="text-xs font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            View all invoices
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {actionQueue.length === 0 ? (
          <div className="p-10 text-center">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-900">All invoices are settled</p>
            <p className="text-xs text-slate-500 mt-1">
              Create a new invoice whenever you bill your next client.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Invoice</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Balance Due</th>
                  <th className="py-3 px-6 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {actionQueue.map((inv) => {
                  const delta = getDaysDeltaFromToday(inv.dueDate);
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-6">
                        <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {inv.invoiceNumber}
                        </p>
                        <p className="text-xs text-slate-500 truncate max-w-[200px]">
                          {inv.title}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900">{inv.customerName}</p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          {inv.customerPhone}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="text-xs font-mono text-slate-800 tabular-nums">
                          {formatDate(inv.dueDate)}
                        </p>
                        <p
                          className={`text-xs tabular-nums ${
                            delta < 0 ? 'text-red-600' : 'text-slate-500'
                          }`}
                        >
                          {delta < 0
                            ? `${Math.abs(delta)}d overdue`
                            : delta === 0
                            ? 'Due today'
                            : `In ${delta}d`}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusLabel status={inv.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatINR(inv.balanceDue)}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenReminder(inv)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            WhatsApp
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenPayment(inv)}
                            className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Record Pay
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickMarkPaid(inv)}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Mark Paid
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
