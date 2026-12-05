import { useMemo } from 'react';
import { CheckCircle2, ExternalLink, MessageSquare, ShieldCheck } from 'lucide-react';
import { Invoice, Reminder } from '../types/payping';
import {
  buildWhatsAppLink,
  formatDate,
  formatDateTime,
  formatINR,
  generateReminderMessage,
} from '../utils/format';
import { StatusLabel } from './StatusBadge';

interface RemindersViewProps {
  invoices: Invoice[];
  reminders: Reminder[];
  businessName: string;
  whatsappApiConfigured: boolean;
  onOpenReminder: (invoice: Invoice) => void;
  onQuickWhatsAppLaunch: (invoice: Invoice, messageBody: string, templateKey: string) => void;
}

export function RemindersView({
  invoices,
  reminders,
  businessName,
  whatsappApiConfigured,
  onOpenReminder,
  onQuickWhatsAppLaunch,
}: RemindersViewProps) {
  const unpaidInvoices = useMemo(
    () =>
      invoices
        .filter((i) => i.status !== 'paid')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [invoices]
  );

  return (
    <div className="space-y-8">
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">
              WhatsApp Reminder Delivery Mode
            </h2>
          </div>
          <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
            Currently using <strong>One-Click WhatsApp Web / App Launch</strong> (zero setup required — opens pre-filled client messages directly in WhatsApp). Our reminder logger and message templates are structured so official <strong>WhatsApp Business Cloud API</strong> webhooks and automated schedules can be plugged in anytime via server credentials.
          </p>
        </div>
        <div className="shrink-0 text-xs font-medium px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 whitespace-nowrap">
          {whatsappApiConfigured
            ? 'Cloud API: Connected'
            : 'Channel: One-Click WhatsApp (wa.me)'}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">
            Ready for Payment Reminder ({unpaidInvoices.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Customize a template or launch a direct WhatsApp reminder in one click
          </p>
        </div>

        {unpaidInvoices.length === 0 ? (
          <div className="p-10 text-center">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-900">No pending reminders</p>
            <p className="text-xs text-slate-500 mt-1">
              All your invoices are currently paid in full.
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
                  <th className="py-3 px-6 text-right">Send Reminder</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {unpaidInvoices.map((inv) => {
                  const defaultTpl = inv.status === 'overdue' ? 'overdue' : 'friendly';
                  const directMessage = generateReminderMessage(
                    defaultTpl,
                    inv,
                    businessName
                  );
                  const directHref = buildWhatsAppLink(
                    inv.customerPhone,
                    directMessage
                  );
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/80">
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
                        <p className="text-xs font-mono text-slate-500 tabular-nums">
                          {inv.customerPhone}
                        </p>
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
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenReminder(inv)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md cursor-pointer whitespace-nowrap"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Customize
                          </button>
                          <a
                            href={directHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              onQuickWhatsAppLaunch(inv, directMessage, defaultTpl)
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-md whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            1-Click WhatsApp
                          </a>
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

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">
            Reminder History ({reminders.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit log of WhatsApp reminders launched from your workspace
          </p>
        </div>

        {reminders.length === 0 ? (
          <div className="p-10 text-center">
            <MessageSquare className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-900">No reminders sent yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Every WhatsApp reminder you launch will appear here with its exact message and timestamp.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {reminders.map((rem) => (
              <div key={rem.id} className="p-5 hover:bg-slate-50/70 transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-slate-900">
                    <span className="font-semibold">{rem.customerName}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {rem.invoiceNumber}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {rem.recipientPhone}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-slate-500">
                    <span className="text-emerald-700 font-medium">
                      {rem.deliveryStatus === 'launched_whatsapp'
                        ? 'Opened in WhatsApp'
                        : rem.deliveryStatus}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="font-mono tabular-nums">
                      {formatDateTime(rem.sentAt)}
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3 leading-relaxed">
                  {rem.messageBody}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
