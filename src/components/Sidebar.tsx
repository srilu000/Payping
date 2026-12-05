import {
  BarChart3,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Users,
  X,
} from 'lucide-react';
import { NavTab, UserProfile } from '../types/payping';
import { BrandMark } from './BrandMark';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  user: UserProfile;
  overdueCount: number;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'invoices', label: 'Invoices', icon: FileText },
  { id: 'reminders', label: 'WhatsApp Reminders', icon: MessageSquare },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'billing', label: 'Billing & Plan', icon: CreditCard },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  user,
  overdueCount,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const usagePct = user.invoiceLimit
    ? Math.min(100, Math.round((user.invoiceCount / user.invoiceLimit) * 100))
    : 0;

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <BrandMark size="sm" />
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-blue-600' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'invoices' && overdueCount > 0 && (
                <span className="text-xs font-mono font-semibold text-red-600 tabular-nums">
                  {overdueCount} due
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 space-y-4">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900">
              {user.plan === 'pro' ? 'Pro Plan' : 'Free Plan'}
            </span>
            <span className="font-mono text-slate-600 tabular-nums">
              {user.invoiceLimit ? `${user.invoiceCount}/${user.invoiceLimit}` : `${user.invoiceCount} inv`}
            </span>
          </div>
          {user.invoiceLimit && (
            <div className="mt-2 h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  usagePct >= 90 ? 'bg-violet-600' : 'bg-blue-600'
                }`}
                style={{ width: `${usagePct}%` }}
              />
            </div>
          )}
          {user.plan === 'free' && (
            <button
              type="button"
              onClick={() => {
                onSelectTab('billing');
                onCloseMobile();
              }}
              className="mt-2.5 text-xs font-medium text-violet-700 hover:text-violet-800 cursor-pointer"
            >
              Upgrade to Pro (₹299/mo)
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {user.businessName || user.displayName || 'PayPing User'}
            </p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
