import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { Loader2, Menu, Plus, X } from 'lucide-react';
import { auth } from './lib/firebase';
import { apiFetch, ApiError } from './lib/api';
import {
  IntegrationsStatus,
  Invoice,
  NavTab,
  UserProfile,
  WorkspaceData,
} from './types/payping';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { CustomersView } from './components/CustomersView';
import { InvoicesView } from './components/InvoicesView';
import { RemindersView } from './components/RemindersView';
import { ReportsView } from './components/ReportsView';
import { BillingView } from './components/BillingView';
import { WhatsAppReminderModal } from './components/WhatsAppReminderModal';
import { formatINR } from './utils/format';

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: 'Dashboard',
  customers: 'Customers',
  invoices: 'Invoices & Payments',
  reminders: 'WhatsApp Reminders',
  reports: 'Reports',
  billing: 'Billing & Plan',
};

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [integrations, setIntegrations] = useState<IntegrationsStatus>({
    whatsappApiConfigured: false,
    billingGatewayConfigured: false,
  });
  const [workspace, setWorkspace] = useState<WorkspaceData>({
    customers: [],
    invoices: [],
    payments: [],
    reminders: [],
  });

  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [reminderInvoice, setReminderInvoice] = useState<Invoice | null>(null);
  const [quickPayInvoice, setQuickPayInvoice] = useState<Invoice | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ kind, text });
    setTimeout(() => {
      setToast((current) => (current?.text === text ? null : current));
    }, 4000);
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      const [meRes, wsRes] = await Promise.all([
        apiFetch<{ user: UserProfile; integrations: IntegrationsStatus }>('/api/me'),
        apiFetch<WorkspaceData>('/api/workspace'),
      ]);
      setUserProfile(meRes.user);
      setIntegrations(meRes.integrations);
      setWorkspace(wsRes);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to load your workspace.'
      );
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        void loadWorkspace();
      } else {
        setUserProfile(null);
        setWorkspace({ customers: [], invoices: [], payments: [], reminders: [] });
      }
    });
    return () => unsub();
  }, [loadWorkspace]);

  const overdueCount = useMemo(
    () => workspace.invoices.filter((i) => i.status === 'overdue').length,
    [workspace.invoices]
  );

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleCreateCustomer = async (data: {
    name: string;
    company: string;
    phone: string;
    email: string;
    notes: string;
  }) => {
    await apiFetch('/api/customers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    await loadWorkspace();
    showToast('success', `Added customer ${data.name}.`);
  };

  const handleUpdateCustomer = async (
    id: number,
    data: {
      name: string;
      company: string;
      phone: string;
      email: string;
      notes: string;
    }
  ) => {
    await apiFetch(`/api/customers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    await loadWorkspace();
    showToast('success', `Updated customer ${data.name}.`);
  };

  const handleDeleteCustomer = async (id: number) => {
    await apiFetch(`/api/customers/${id}`, {
      method: 'DELETE',
    });
    await loadWorkspace();
    showToast('success', 'Customer deleted.');
  };

  const handleCreateInvoice = async (data: {
    customerId: number;
    invoiceNumber: string;
    title: string;
    amount: number;
    issueDate: string;
    dueDate: string;
    notes: string;
  }) => {
    await apiFetch('/api/invoices', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    await loadWorkspace();
    showToast('success', `Created invoice ${data.invoiceNumber}.`);
  };

  const handleDeleteInvoice = async (id: number) => {
    await apiFetch(`/api/invoices/${id}`, {
      method: 'DELETE',
    });
    await loadWorkspace();
    showToast('success', 'Invoice deleted.');
  };

  const handleRecordPayment = async (data: {
    invoiceId: number;
    amount: number;
    paymentDate: string;
    method: 'UPI' | 'Bank Transfer' | 'Card' | 'Cash';
    reference: string;
  }) => {
    await apiFetch('/api/payments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    await loadWorkspace();
    showToast('success', `Recorded payment of ${formatINR(data.amount)}.`);
  };

  const handleQuickMarkPaid = async (inv: Invoice) => {
    try {
      await handleRecordPayment({
        invoiceId: inv.id,
        amount: inv.balanceDue,
        paymentDate: new Date().toISOString().slice(0, 10),
        method: 'UPI',
        reference: 'Settled in full',
      });
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Unable to mark invoice as paid.'
      );
    }
  };

  const handleLogReminder = async (data: {
    invoiceId: number;
    templateKey: string;
    messageBody: string;
    channel: 'whatsapp_web' | 'whatsapp_business_api';
  }) => {
    await apiFetch('/api/reminders', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    await loadWorkspace();
  };

  const handleQuickWhatsAppLaunch = async (
    inv: Invoice,
    messageBody: string,
    templateKey: string
  ) => {
    try {
      await handleLogReminder({
        invoiceId: inv.id,
        templateKey,
        messageBody,
        channel: 'whatsapp_web',
      });
      showToast('success', `Logged WhatsApp reminder for ${inv.invoiceNumber}.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to log reminder.'
      );
    }
  };

  const handleUpdateProfile = async (data: {
    displayName: string;
    businessName: string;
  }) => {
    await apiFetch('/api/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
    await loadWorkspace();
    showToast('success', 'Business profile updated.');
  };

  const handleStartUpgradeCheckout = async (): Promise<{ error?: string }> => {
    try {
      await apiFetch('/api/billing/checkout', { method: 'POST' });
      return {};
    } catch (err) {
      if (err instanceof ApiError) {
        return { error: err.message };
      }
      return { error: 'Subscription checkout is not configured yet.' };
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
          <span>Loading PayPing...</span>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <AuthScreen />;
  }

  const businessName =
    userProfile?.businessName || userProfile?.displayName || 'PayPing Studio';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {userProfile && (
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          user={userProfile}
          overdueCount={overdueCount}
          onSignOut={handleSignOut}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-4 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">PayPing</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {TAB_TITLES[activeTab]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('invoices')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Invoices</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto">
          {workspaceError && (
            <div
              role="alert"
              className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-4 text-sm text-red-700"
            >
              <span>{workspaceError}</span>
              <button
                type="button"
                onClick={() => void loadWorkspace()}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-red-200 rounded-md hover:bg-red-50 cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {loadingWorkspace && !userProfile ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : (
            userProfile && (
              <>
                {activeTab === 'dashboard' && (
                  <DashboardView
                    invoices={workspace.invoices}
                    payments={workspace.payments}
                    onNavigate={setActiveTab}
                    onOpenReminder={setReminderInvoice}
                    onOpenPayment={(inv) => setQuickPayInvoice(inv)}
                    onQuickMarkPaid={handleQuickMarkPaid}
                  />
                )}

                {activeTab === 'customers' && (
                  <CustomersView
                    customers={workspace.customers}
                    invoices={workspace.invoices}
                    payments={workspace.payments}
                    onCreateCustomer={handleCreateCustomer}
                    onUpdateCustomer={handleUpdateCustomer}
                    onDeleteCustomer={handleDeleteCustomer}
                  />
                )}

                {activeTab === 'invoices' && (
                  <InvoicesView
                    user={userProfile}
                    customers={workspace.customers}
                    invoices={workspace.invoices}
                    payments={workspace.payments}
                    onCreateInvoice={handleCreateInvoice}
                    onDeleteInvoice={handleDeleteInvoice}
                    onRecordPayment={handleRecordPayment}
                    onOpenReminder={setReminderInvoice}
                    onNavigateBilling={() => setActiveTab('billing')}
                  />
                )}

                {activeTab === 'reminders' && (
                  <RemindersView
                    invoices={workspace.invoices}
                    reminders={workspace.reminders}
                    businessName={businessName}
                    whatsappApiConfigured={integrations.whatsappApiConfigured}
                    onOpenReminder={setReminderInvoice}
                    onQuickWhatsAppLaunch={handleQuickWhatsAppLaunch}
                  />
                )}

                {activeTab === 'reports' && (
                  <ReportsView
                    invoices={workspace.invoices}
                    payments={workspace.payments}
                    onOpenReminder={setReminderInvoice}
                  />
                )}

                {activeTab === 'billing' && (
                  <BillingView
                    user={userProfile}
                    integrations={integrations}
                    onUpdateProfile={handleUpdateProfile}
                    onStartUpgradeCheckout={handleStartUpgradeCheckout}
                  />
                )}
              </>
            )
          )}
        </main>
      </div>

      <WhatsAppReminderModal
        invoice={reminderInvoice}
        businessName={businessName}
        whatsappApiConfigured={integrations.whatsappApiConfigured}
        onClose={() => setReminderInvoice(null)}
        onLogReminder={handleLogReminder}
      />

      {quickPayInvoice && (
        <QuickPaymentDialog
          invoice={quickPayInvoice}
          onClose={() => setQuickPayInvoice(null)}
          onSubmit={async (payload) => {
            await handleRecordPayment(payload);
            setQuickPayInvoice(null);
          }}
        />
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg border text-sm font-medium flex items-center gap-3 shadow-sm ${
            toast.kind === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function QuickPaymentDialog({
  invoice,
  onClose,
  onSubmit,
}: {
  invoice: Invoice;
  onClose: () => void;
  onSubmit: (data: {
    invoiceId: number;
    amount: number;
    paymentDate: string;
    method: 'UPI' | 'Bank Transfer' | 'Card' | 'Cash';
    reference: string;
  }) => Promise<void>;
}) {
  const [amount, setAmount] = useState(String(invoice.balanceDue));
  const [paymentDate, setPaymentDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [method, setMethod] = useState<'UPI' | 'Bank Transfer' | 'Card' | 'Cash'>(
    'UPI'
  );
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0 || num > invoice.balanceDue) {
      setError(`Enter an amount between ₹1 and ${formatINR(invoice.balanceDue)}.`);
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        invoiceId: invoice.id,
        amount: num,
        paymentDate,
        method,
        reference: reference.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Record Payment</h3>
            <p className="text-xs text-slate-500">
              {invoice.invoiceNumber} · {invoice.customerName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Amount Received (Max {formatINR(invoice.balanceDue)})
            </label>
            <input
              type="number"
              min="1"
              max={invoice.balanceDue}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Payment Date
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Method
              </label>
              <select
                value={method}
                onChange={(e) =>
                  setMethod(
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
              Reference (Optional)
            </label>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. UPI-884120"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Payment
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
