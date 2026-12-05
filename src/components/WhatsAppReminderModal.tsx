import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Loader2, MessageSquare, X } from 'lucide-react';
import { Invoice } from '../types/payping';
import {
  buildWhatsAppLink,
  formatINR,
  generateReminderMessage,
  ReminderTemplateKey,
} from '../utils/format';

interface WhatsAppReminderModalProps {
  invoice: Invoice | null;
  businessName: string;
  whatsappApiConfigured: boolean;
  onClose: () => void;
  onLogReminder: (data: {
    invoiceId: number;
    templateKey: string;
    messageBody: string;
    channel: 'whatsapp_web' | 'whatsapp_business_api';
  }) => Promise<void>;
}

const TEMPLATES: Array<{ key: ReminderTemplateKey; label: string }> = [
  { key: 'friendly', label: 'Friendly Reminder' },
  { key: 'due_today', label: 'Due Today' },
  { key: 'overdue', label: 'Overdue Follow-up' },
  { key: 'custom', label: 'Custom Note' },
];

export function WhatsAppReminderModal({
  invoice,
  businessName,
  whatsappApiConfigured,
  onClose,
  onLogReminder,
}: WhatsAppReminderModalProps) {
  const [templateKey, setTemplateKey] = useState<ReminderTemplateKey>('friendly');
  const [messageBody, setMessageBody] = useState('');
  const [copied, setCopied] = useState(false);
  const [logging, setLogging] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [loggedSuccess, setLoggedSuccess] = useState(false);

  useEffect(() => {
    if (!invoice) return;
    const defaultTemplate: ReminderTemplateKey =
      invoice.status === 'overdue' ? 'overdue' : 'friendly';
    setTemplateKey(defaultTemplate);
    setMessageBody(generateReminderMessage(defaultTemplate, invoice, businessName));
    setCopied(false);
    setApiError(null);
    setLoggedSuccess(false);
  }, [invoice, businessName]);

  if (!invoice) return null;

  const waLink = buildWhatsAppLink(invoice.customerPhone, messageBody);

  const handleTemplateSelect = (key: ReminderTemplateKey) => {
    setTemplateKey(key);
    setMessageBody(generateReminderMessage(key, invoice, businessName));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageBody);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setApiError('Unable to copy to clipboard automatically. Please select and copy the text.');
    }
  };

  const handleLaunchWhatsApp = async () => {
    setApiError(null);
    setLogging(true);
    try {
      await onLogReminder({
        invoiceId: invoice.id,
        templateKey,
        messageBody,
        channel: 'whatsapp_web',
      });
      setLoggedSuccess(true);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Could not record reminder log.');
    } finally {
      setLogging(false);
    }
  };

  const handleApiSend = async () => {
    setApiError(null);
    setLogging(true);
    try {
      await onLogReminder({
        invoiceId: invoice.id,
        templateKey,
        messageBody,
        channel: 'whatsapp_business_api',
      });
      setLoggedSuccess(true);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'WhatsApp Business Cloud API is not configured.'
      );
    } finally {
      setLogging(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Send WhatsApp Reminder
              </h3>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                {invoice.customerName} · {invoice.customerPhone}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-4 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
          <span className="text-slate-600">
            {invoice.invoiceNumber} · {invoice.title}
          </span>
          <span className="font-mono font-bold text-slate-900 tabular-nums">
            {formatINR(invoice.balanceDue)}
          </span>
        </div>

        <div className="mb-3">
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Reminder Template
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.key}
                type="button"
                onClick={() => handleTemplateSelect(tpl.key)}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap truncate ${
                  templateKey === tpl.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-4">
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Message Preview (Editable)
            </label>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy text
                </>
              )}
            </button>
          </div>
          <textarea
            rows={4}
            value={messageBody}
            onChange={(e) => setMessageBody(e.target.value)}
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        {apiError && (
          <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
            {apiError}
          </div>
        )}

        {loggedSuccess && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            Reminder logged to history. Complete sending inside the WhatsApp window that opened.
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={handleApiSend}
            disabled={logging}
            title={
              whatsappApiConfigured
                ? 'Send via WhatsApp Business Cloud API'
                : 'Requires WhatsApp Business Cloud API configuration'
            }
            className="px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {whatsappApiConfigured ? 'Send via Business API' : 'Business API (Not Configured)'}
          </button>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Close
            </button>
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                void handleLaunchWhatsApp();
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap"
            >
              {logging ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ExternalLink className="w-4 h-4" />
              )}
              Open in WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
