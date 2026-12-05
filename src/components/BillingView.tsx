import { FormEvent, useState } from 'react';
import { Check, Info, Loader2, Shield, X } from 'lucide-react';
import { IntegrationsStatus, UserProfile } from '../types/payping';

interface BillingViewProps {
  user: UserProfile;
  integrations: IntegrationsStatus;
  onUpdateProfile: (data: {
    displayName: string;
    businessName: string;
  }) => Promise<void>;
  onStartUpgradeCheckout: () => Promise<{ error?: string }>;
}

export function BillingView({
  user,
  integrations,
  onUpdateProfile,
  onStartUpgradeCheckout,
}: BillingViewProps) {
  const [displayName, setDisplayName] = useState(user.displayName || '');
  const [businessName, setBusinessName] = useState(user.businessName || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  const [checkingOut, setCheckingOut] = useState(false);
  const [gatewayModalMessage, setGatewayModalMessage] = useState<string | null>(null);

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setProfileNotice(null);
    setSavingProfile(true);
    try {
      await onUpdateProfile({
        displayName: displayName.trim(),
        businessName: businessName.trim(),
      });
      setProfileNotice('Business profile saved. Future PDFs and reminders will use this name.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpgrade = async () => {
    setCheckingOut(true);
    try {
      const result = await onStartUpgradeCheckout();
      if (result.error) {
        setGatewayModalMessage(result.error);
      }
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="mb-5">
          <h2 className="text-base font-bold text-slate-900">Business Profile</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Appears on your downloadable PDF invoices and WhatsApp payment reminders
          </p>
        </div>

        {profileNotice && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {profileNotice}
          </div>
        )}

        <form onSubmit={handleProfileSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Your Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Ananya Rao"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Business / Studio Name
            </label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Rao Design Studio"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer disabled:opacity-60"
            >
              {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Profile
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Subscription Plans</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Transparent pricing for solo freelancers and growing agencies
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">Free Plan</span>
                <span className="text-xs font-medium text-blue-700">
                  {user.plan === 'free' ? 'Current Plan' : 'Base Tier'}
                </span>
              </div>
              <p className="mt-2 text-3xl font-bold font-mono text-slate-900 tabular-nums">
                ₹0<span className="text-sm font-sans font-normal text-slate-500">/month</span>
              </p>
              <p className="mt-2 text-xs text-slate-600">
                Ideal for getting started with invoice tracking and client ledgers.
              </p>

              <div className="mt-5 pt-5 border-t border-slate-100 space-y-2.5 text-sm text-slate-700">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Up to 10 invoices ({user.invoiceCount}/10 created)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Basic payment & partial payment tracking</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>PDF invoice download</span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100">
              <div className="text-xs font-medium text-slate-500">
                {user.plan === 'free' ? 'Active on your workspace' : 'Included baseline'}
              </div>
            </div>
          </div>

          <div className="bg-white border border-violet-300 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-violet-700">Pro Plan</span>
                <span className="text-xs font-medium text-violet-700">
                  For scaling operations
                </span>
              </div>
              <p className="mt-2 text-3xl font-bold font-mono text-slate-900 tabular-nums">
                ₹299<span className="text-sm font-sans font-normal text-slate-500">/month</span>
              </p>
              <p className="mt-2 text-xs text-slate-600">
                Built for active freelancers, tutors, and agencies billing weekly or monthly.
              </p>

              <div className="mt-5 pt-5 border-t border-slate-100 space-y-2.5 text-sm text-slate-700">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-violet-600 shrink-0" />
                  <span>Unlimited invoices</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-violet-600 shrink-0" />
                  <span>WhatsApp reminders & template history</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-violet-600 shrink-0" />
                  <span>Advanced collection & overdue CSV reports</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-violet-600 shrink-0" />
                  <span>Full customer management & payment ledgers</span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 space-y-2">
              <button
                type="button"
                onClick={handleUpgrade}
                disabled={checkingOut || user.plan === 'pro'}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-violet-600 hover:bg-violet-700 rounded-lg transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {checkingOut && <Loader2 className="w-4 h-4 animate-spin" />}
                {user.plan === 'pro' ? 'Pro Plan Active' : 'Upgrade to Pro — ₹299/mo'}
              </button>
              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                {integrations.billingGatewayConfigured
                  ? 'Subscription payment gateway is connected.'
                  : 'Payment gateway activates once Razorpay or Stripe billing keys are configured.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {gatewayModalMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Info className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Subscription Billing Not Configured
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGatewayModalMessage(null)}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              {gatewayModalMessage}
            </p>
            <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 font-mono">
              RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET or STRIPE_SECRET_KEY
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setGatewayModalMessage(null)}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
