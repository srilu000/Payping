import { FormEvent, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  IndianRupee,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Customer,
  Invoice,
  InvoiceStatus,
  Payment,
  UserProfile,
} from '../types/payping';
import { formatDate, formatINR } from '../utils/format';
import { generateInvoicePdf } from '../utils/pdf';
import { StatusLabel } from './StatusBadge';

interface InvoicesViewProps {
  user: UserProfile;
  customers: Customer[];
  invoices: Invoice[];
  payments: Payment[];
  onCreateInvoice: (data: {
    customerId: number;
    invoiceNumber: string;
    title: string;
    amount: number;
    issueDate: string;
    dueDate: string;
    notes: string;
  }) => Promise<void>;
  onDeleteInvoice: (id: number) => Promise<void>;
  onRecordPayment: (data: {
    invoiceId: number;
    amount: number;
    paymentDate: string;
    method: 'UPI' | 'Bank Transfer' | 'Card' | 'Cash';
    reference: string;
  }) => Promise<void>;
  onOpenReminder: (invoice: Invoice) => void;
  onNavigateBilling: () => void;
}

type FilterTab = 'all' | InvoiceStatus;
type SubView = 'invoices' | 'payments';

export function InvoicesView({
  user,
  customers,
  invoices,
  payments,
  onCreateInvoice,
  onDeleteInvoice,
  onRecordPayment,
  onOpenReminder,
  onNavigateBilling,
}: InvoicesViewProps) {
  const [subView, setSubView] = useState<SubView>('invoices');
  const [statusFilter, setStatusFilter] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [paymentModalInvoice, setPaymentModalInvoice] = useState<Invoice | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Create invoice form state
  const [customerId, setCustomerId] = useState<number>(customers[0]?.id ?? 0);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [notes, setNotes] = useState('');
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Payment form state
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payMethod, setPayMethod] = useState<'UPI' | 'Bank Transfer' | 'Card' | 'Cash'>('UPI');
  const [payRef, setPayRef] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const atFreeLimit = Boolean(
    user.invoiceLimit && user.invoiceCount >= user.invoiceLimit
  );

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.title.toLowerCase().includes(q)
      );
    });
  }, [invoices, statusFilter, search]);

  const openCreateModal = () => {
    const nextSeq = 101 + invoices.length;
    setInvoiceNumber(`INV-${new Date().getFullYear()}-${nextSeq}`);
    setCustomerId(customers[0]?.id ?? 0);
    setTitle('');
    setAmount('');
    setIssueDate(new Date().toISOString().slice(0, 10));
    const d = new Date();
    d.setDate(d.getDate() + 14);
    setDueDate(d.toISOString().slice(0, 10));
    setNotes('');
    setCreateError(null);
    setCreateOpen(true);
  };

  const openPaymentModal = (inv: Invoice, fullBalance = false) => {
    setPaymentModalInvoice(inv);
    setPayAmount(fullBalance ? String(inv.balanceDue) : String(inv.balanceDue));
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayMethod('UPI');
    setPayRef('');
    setPayError(null);
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!customerId) {
      setCreateError('Please create or select a customer first.');
      return;
    }
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setCreateError('Enter a valid invoice amount greater than ₹0.');
      return;
    }

    setCreateSubmitting(true);
    try {
      await onCreateInvoice({
        customerId,
        invoiceNumber: invoiceNumber.trim(),
        title: title.trim(),
        amount: numericAmount,
        issueDate,
        dueDate,
        notes: notes.trim(),
      });
      setCreateOpen(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create invoice.');
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handlePaymentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!paymentModalInvoice) return;
    setPayError(null);
    const numericAmount = Number(payAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setPayError('Enter a valid payment amount.');
      return;
    }
    if (numericAmount > paymentModalInvoice.balanceDue) {
      setPayError(
        `Payment cannot exceed remaining balance of ${formatINR(paymentModalInvoice.balanceDue)}.`
      );
      return;
    }

    setPaySubmitting(true);
    try {
      await onRecordPayment({
        invoiceId: paymentModalInvoice.id,
        amount: numericAmount,
        paymentDate: payDate,
        method: payMethod,
        reference: payRef.trim(),
      });
      setPaymentModalInvoice(null);
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Unable to record payment.');
    } finally {
      setPaySubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      await onDeleteInvoice(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const counts = useMemo(
    () => ({
      all: invoices.length,
      pending: invoices.filter((i) => i.status === 'pending').length,
      partial: invoices.filter((i) => i.status === 'partial').length,
      overdue: invoices.filter((i) => i.status === 'overdue').length,
      paid: invoices.filter((i) => i.status === 'paid').length,
    }),
    [invoices]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setSubView('invoices')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              subView === 'invoices'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Invoices ({invoices.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('payments')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              subView === 'payments'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Payment History ({payments.length})
          </button>
        </div>

        <div className="flex items-center gap-3">
          {atFreeLimit && (
            <button
              type="button"
              onClick={onNavigateBilling}
              className="text-xs font-medium text-violet-700 hover:text-violet-800 cursor-pointer whitespace-nowrap"
            >
              Free limit ({user.invoiceCount}/{user.invoiceLimit}) reached · View Plans
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Create Invoice
          </button>
        </div>
      </div>

      {subView === 'invoices' ? (
        <>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
              {(['all', 'pending', 'partial', 'overdue', 'paid'] as FilterTab[]).map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer whitespace-nowrap ${
                      statusFilter === tab
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab} ({counts[tab]})
                  </button>
                )
              )}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search invoice # or customer..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredInvoices.length === 0 ? (
              <div className="p-12 text-center">
                <FileText className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-900">No invoices match this view</p>
                <p className="text-xs text-slate-500 mt-1">
                  Create a new invoice or switch status filters above.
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
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-4 text-right">Balance</th>
                      <th className="py-3 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-6">
                          <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                            {inv.invoiceNumber}
                          </p>
                          <p className="text-xs text-slate-500 truncate max-w-[210px]">
                            {inv.title}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-slate-900">{inv.customerName}</p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            {inv.customerPhone}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {formatDate(inv.dueDate)}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusLabel status={inv.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          <div>{formatINR(inv.amount)}</div>
                          {inv.amountPaid > 0 && inv.status !== 'paid' && (
                            <div className="text-[11px] text-emerald-700">
                              Paid {formatINR(inv.amountPaid)}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatINR(inv.balanceDue)}
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          {confirmDeleteId === inv.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleDelete(inv.id)}
                                disabled={deletingId === inv.id}
                                className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                              >
                                {deletingId === inv.id ? 'Deleting...' : 'Confirm Delete'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {inv.status !== 'paid' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onOpenReminder(inv)}
                                    title="Send WhatsApp Reminder"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md cursor-pointer whitespace-nowrap"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    Remind
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openPaymentModal(inv)}
                                    title="Record Full or Partial Payment"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md cursor-pointer whitespace-nowrap"
                                  >
                                    <IndianRupee className="w-3.5 h-3.5" />
                                    Pay
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  generateInvoicePdf(
                                    inv,
                                    user.businessName || user.displayName || 'PayPing Studio',
                                    user.email
                                  )
                                }
                                title="Download Invoice PDF"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded-md cursor-pointer whitespace-nowrap"
                              >
                                <Download className="w-3.5 h-3.5" />
                                PDF
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(inv.id)}
                                aria-label={`Delete ${inv.invoiceNumber}`}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {payments.length === 0 ? (
            <div className="p-12 text-center">
              <CheckCircle2 className="w-8 h-8 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-900">No payments logged yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Record a partial or full payment from any pending invoice.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-6">Payment Date</th>
                    <th className="py-3 px-4">Invoice</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-6 text-right">Amount Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/80">
                      <td className="py-3.5 px-6 font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                        {formatDate(p.paymentDate)}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {p.invoiceNumber}
                        </p>
                        <p className="text-xs text-slate-500 truncate max-w-[200px]">
                          {p.invoiceTitle}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-900 font-medium">
                        {p.customerName}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700">{p.method}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-500 tabular-nums">
                        {p.reference || '—'}
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                        + {formatINR(p.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-slate-900">Create New Invoice</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Customer *
                  </label>
                  <select
                    value={customerId}
                    onChange={(e) => setCustomerId(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    required
                  >
                    {customers.length === 0 ? (
                      <option value={0}>No customers — add one first</option>
                    ) : (
                      customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.company ? `(${c.company})` : ''}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Invoice Number *
                  </label>
                  <input
                    type="text"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description / Service Title *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Monthly Website Retainer — December"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="25000"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Issue Date *
                  </label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Due Date *
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Payment Instructions / Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="UPI ID, bank details, or milestone terms"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting || customers.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {createSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Create Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {paymentModalInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Record Payment</h3>
                <p className="text-xs text-slate-500">
                  {paymentModalInvoice.invoiceNumber} · {paymentModalInvoice.customerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModalInvoice(null)}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mb-4 p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
              <span className="text-slate-600">Remaining Balance</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {formatINR(paymentModalInvoice.balanceDue)}
              </span>
            </div>

            {payError && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {payError}
              </div>
            )}

            <form onSubmit={handlePaymentSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Amount Received (₹) *
                  </label>
                  <button
                    type="button"
                    onClick={() => setPayAmount(String(paymentModalInvoice.balanceDue))}
                    className="text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    Fill full balance
                  </button>
                </div>
                <input
                  type="number"
                  min="1"
                  max={paymentModalInvoice.balanceDue}
                  step="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Enter a lower amount to log a partial payment.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Payment Date *
                  </label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Method *
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) =>
                      setPayMethod(
                        e.target.value as 'UPI' | 'Bank Transfer' | 'Card' | 'Cash'
                      )
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Card">Card</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Transaction / UTR Reference
                </label>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="e.g. UPI-99412031"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentModalInvoice(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={paySubmitting}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {paySubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
