import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth } from './src/middleware/auth.ts';
import type { AuthRequest } from './src/middleware/auth.ts';
import {
  countInvoicesForUser,
  createCustomerForUser,
  createInvoiceForUser,
  deleteCustomerForUser,
  deleteInvoiceForUser,
  FREE_PLAN_INVOICE_LIMIT,
  listCustomersForUser,
  listInvoicesForUser,
  listPaymentsForUser,
  listRemindersForUser,
  logReminderForUser,
  recordPaymentForUser,
  updateCustomerForUser,
  updateUserProfile,
} from './src/db/repository.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  const user = req.dbUser!;
  const invoiceCount = await countInvoicesForUser(user.id);
  const whatsappApiConfigured = Boolean(
    process.env.WHATSAPP_CLOUD_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
  );
  const billingGatewayConfigured = Boolean(
    (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) ||
      process.env.STRIPE_SECRET_KEY
  );
  res.json({
    user: {
      id: user.id,
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      businessName: user.businessName,
      plan: user.plan,
      invoiceCount,
      invoiceLimit: user.plan === 'pro' ? null : FREE_PLAN_INVOICE_LIMIT,
    },
    integrations: {
      whatsappApiConfigured,
      billingGatewayConfigured,
    },
  });
});

app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { displayName, businessName } = req.body ?? {};
    const cleanDisplay =
      typeof displayName === 'string' ? displayName.trim().slice(0, 120) : undefined;
    const cleanBusiness =
      typeof businessName === 'string' ? businessName.trim().slice(0, 160) : undefined;

    const updated = await updateUserProfile(req.dbUser!.id, {
      displayName: cleanDisplay,
      businessName: cleanBusiness,
    });
    res.json({ user: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update profile';
    res.status(500).json({ error: message });
  }
});

app.get('/api/workspace', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const [customers, invoices, payments, reminders] = await Promise.all([
      listCustomersForUser(userId),
      listInvoicesForUser(userId),
      listPaymentsForUser(userId),
      listRemindersForUser(userId),
    ]);

    res.json({
      customers,
      invoices,
      payments,
      reminders,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load workspace';
    res.status(500).json({ error: message });
  }
});

app.get('/api/customers', requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await listCustomersForUser(req.dbUser!.id);
    res.json({ customers: data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load customers';
    res.status(500).json({ error: message });
  }
});

app.post('/api/customers', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { name, company, phone, email, notes } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Customer name is required.' });
    }
    if (typeof phone !== 'string' || phone.replace(/\D/g, '').length < 7) {
      return res.status(400).json({ error: 'A valid phone number with country code is required.' });
    }
    if (typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ error: 'A valid email address is required.' });
    }

    const customer = await createCustomerForUser(req.dbUser!.id, {
      name: name.trim().slice(0, 120),
      company: typeof company === 'string' ? company.trim().slice(0, 120) : null,
      phone: phone.trim().slice(0, 32),
      email: email.trim().slice(0, 160),
      notes: typeof notes === 'string' ? notes.trim().slice(0, 500) : null,
    });

    res.status(201).json({ customer });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create customer';
    res.status(500).json({ error: message });
  }
});

app.put('/api/customers/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const customerId = Number(req.params.id);
    if (!Number.isInteger(customerId) || customerId <= 0) {
      return res.status(400).json({ error: 'Invalid customer ID.' });
    }

    const { name, company, phone, email, notes } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Customer name is required.' });
    }
    if (typeof phone !== 'string' || phone.replace(/\D/g, '').length < 7) {
      return res.status(400).json({ error: 'A valid phone number is required.' });
    }
    if (typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ error: 'A valid email address is required.' });
    }

    const updated = await updateCustomerForUser(req.dbUser!.id, customerId, {
      name: name.trim().slice(0, 120),
      company: typeof company === 'string' ? company.trim().slice(0, 120) : null,
      phone: phone.trim().slice(0, 32),
      email: email.trim().slice(0, 160),
      notes: typeof notes === 'string' ? notes.trim().slice(0, 500) : null,
    });

    if (!updated) {
      return res.status(404).json({ error: 'Customer not found.' });
    }

    res.json({ customer: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update customer';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/customers/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const customerId = Number(req.params.id);
    if (!Number.isInteger(customerId) || customerId <= 0) {
      return res.status(400).json({ error: 'Invalid customer ID.' });
    }

    const deleted = await deleteCustomerForUser(req.dbUser!.id, customerId);
    if (!deleted) {
      return res.status(404).json({ error: 'Customer not found.' });
    }

    res.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete customer';
    res.status(500).json({ error: message });
  }
});

app.get('/api/invoices', requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await listInvoicesForUser(req.dbUser!.id);
    res.json({ invoices: data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load invoices';
    res.status(500).json({ error: message });
  }
});

app.post('/api/invoices', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    if (user.plan !== 'pro') {
      const currentCount = await countInvoicesForUser(user.id);
      if (currentCount >= FREE_PLAN_INVOICE_LIMIT) {
        return res.status(403).json({
          code: 'PLAN_LIMIT_REACHED',
          error: `Free Plan includes up to ${FREE_PLAN_INVOICE_LIMIT} invoices. Upgrade to Pro (₹299/month) for unlimited invoices.`,
        });
      }
    }

    const { customerId, invoiceNumber, title, amount, issueDate, dueDate, notes } =
      req.body ?? {};

    const parsedCustomerId = Number(customerId);
    const parsedAmount = Number(amount);
    if (!Number.isInteger(parsedCustomerId) || parsedCustomerId <= 0) {
      return res.status(400).json({ error: 'Please select a valid customer.' });
    }
    if (typeof invoiceNumber !== 'string' || !invoiceNumber.trim()) {
      return res.status(400).json({ error: 'Invoice number is required.' });
    }
    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ error: 'Invoice description/title is required.' });
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ error: 'Amount must be greater than ₹0.' });
    }
    if (typeof issueDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(issueDate)) {
      return res.status(400).json({ error: 'Valid issue date (YYYY-MM-DD) is required.' });
    }
    if (typeof dueDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      return res.status(400).json({ error: 'Valid due date (YYYY-MM-DD) is required.' });
    }

    const result = await createInvoiceForUser(user.id, {
      customerId: parsedCustomerId,
      invoiceNumber: invoiceNumber.trim().slice(0, 48),
      title: title.trim().slice(0, 160),
      amountPaise: Math.round(parsedAmount * 100),
      issueDate,
      dueDate,
      notes: typeof notes === 'string' ? notes.trim().slice(0, 500) : null,
    });

    if ('error' in result) {
      return res.status(404).json({ error: result.error });
    }

    res.status(201).json({ invoice: result.invoice });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create invoice';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/invoices/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const invoiceId = Number(req.params.id);
    if (!Number.isInteger(invoiceId) || invoiceId <= 0) {
      return res.status(400).json({ error: 'Invalid invoice ID.' });
    }

    const deleted = await deleteInvoiceForUser(req.dbUser!.id, invoiceId);
    if (!deleted) {
      return res.status(404).json({ error: 'Invoice not found.' });
    }

    res.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete invoice';
    res.status(500).json({ error: message });
  }
});

app.get('/api/payments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await listPaymentsForUser(req.dbUser!.id);
    res.json({ payments: data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load payments';
    res.status(500).json({ error: message });
  }
});

app.post('/api/payments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { invoiceId, amount, paymentDate, method, reference } = req.body ?? {};
    const parsedInvoiceId = Number(invoiceId);
    const parsedAmount = Number(amount);

    if (!Number.isInteger(parsedInvoiceId) || parsedInvoiceId <= 0) {
      return res.status(400).json({ error: 'Invalid invoice ID.' });
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ error: 'Payment amount must be greater than ₹0.' });
    }
    if (typeof paymentDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(paymentDate)) {
      return res.status(400).json({ error: 'Valid payment date is required.' });
    }
    const allowedMethods = new Set(['UPI', 'Bank Transfer', 'Card', 'Cash']);
    const cleanMethod = allowedMethods.has(method) ? method : 'UPI';

    const result = await recordPaymentForUser(req.dbUser!.id, {
      invoiceId: parsedInvoiceId,
      amountPaise: Math.round(parsedAmount * 100),
      paymentDate,
      method: cleanMethod,
      reference: typeof reference === 'string' ? reference.trim().slice(0, 80) : null,
    });

    if ('error' in result) {
      return res.status(400).json({ error: result.error });
    }

    res.status(201).json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to record payment';
    res.status(500).json({ error: message });
  }
});

app.get('/api/reminders', requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await listRemindersForUser(req.dbUser!.id);
    res.json({ reminders: data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load reminders';
    res.status(500).json({ error: message });
  }
});

app.post('/api/reminders', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { invoiceId, templateKey, messageBody, channel } = req.body ?? {};
    const parsedInvoiceId = Number(invoiceId);

    if (!Number.isInteger(parsedInvoiceId) || parsedInvoiceId <= 0) {
      return res.status(400).json({ error: 'Invalid invoice ID.' });
    }
    if (typeof messageBody !== 'string' || !messageBody.trim()) {
      return res.status(400).json({ error: 'Reminder message cannot be empty.' });
    }

    const chosenChannel =
      channel === 'whatsapp_business_api' ? 'whatsapp_business_api' : 'whatsapp_web';

    if (chosenChannel === 'whatsapp_business_api') {
      const token = process.env.WHATSAPP_CLOUD_API_TOKEN;
      const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
      if (!token || !phoneId) {
        return res.status(400).json({
          code: 'WHATSAPP_API_NOT_CONFIGURED',
          error:
            'WhatsApp Business Cloud API credentials are not configured. Use One-Click WhatsApp Web to send from your WhatsApp app.',
        });
      }
    }

    const result = await logReminderForUser(req.dbUser!.id, {
      invoiceId: parsedInvoiceId,
      channel: chosenChannel,
      templateKey: typeof templateKey === 'string' ? templateKey.slice(0, 32) : 'custom',
      messageBody: messageBody.trim().slice(0, 1500),
      deliveryStatus:
        chosenChannel === 'whatsapp_web' ? 'launched_whatsapp' : 'queued_api',
    });

    if ('error' in result) {
      return res.status(404).json({ error: result.error });
    }

    res.status(201).json({ reminder: result.reminder });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to log reminder';
    res.status(500).json({ error: message });
  }
});

app.post('/api/billing/checkout', requireAuth, async (_req: AuthRequest, res) => {
  const gatewayConfigured = Boolean(
    (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) ||
      process.env.STRIPE_SECRET_KEY
  );

  if (!gatewayConfigured) {
    return res.status(503).json({
      code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
      error:
        'Subscription payment gateway is not configured yet. Add Razorpay or Stripe credentials in environment secrets before activating live ₹299/month billing.',
    });
  }

  return res.status(501).json({
    error: 'Payment gateway webhook handler requires live checkout configuration.',
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PayPing server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
