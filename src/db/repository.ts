import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { customers, invoices, payments, reminders, users } from './schema.ts';

export type UserRecord = typeof users.$inferSelect;
export type CustomerRecord = typeof customers.$inferSelect;
export type InvoiceRecord = typeof invoices.$inferSelect;
export type PaymentRecord = typeof payments.$inferSelect;
export type ReminderRecord = typeof reminders.$inferSelect;

export const FREE_PLAN_INVOICE_LIMIT = 10;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(baseDate: Date, deltaDays: number): string {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function deriveEffectiveInvoiceStatus(
  amountPaise: number,
  amountPaidPaise: number,
  dueDate: string
): 'paid' | 'partial' | 'pending' | 'overdue' {
  if (amountPaidPaise >= amountPaise && amountPaise > 0) {
    return 'paid';
  }
  const today = todayIso();
  if (dueDate < today) {
    return 'overdue';
  }
  if (amountPaidPaise > 0) {
    return 'partial';
  }
  return 'pending';
}

export function serializeInvoice(
  inv: InvoiceRecord,
  customer?: CustomerRecord | null
) {
  const effectiveStatus = deriveEffectiveInvoiceStatus(
    inv.amountPaise,
    inv.amountPaidPaise,
    inv.dueDate
  );
  const balancePaise = Math.max(0, inv.amountPaise - inv.amountPaidPaise);
  return {
    id: inv.id,
    customerId: inv.customerId,
    customerName: customer?.name ?? 'Customer',
    customerCompany: customer?.company ?? null,
    customerPhone: customer?.phone ?? '',
    customerEmail: customer?.email ?? '',
    invoiceNumber: inv.invoiceNumber,
    title: inv.title,
    amount: inv.amountPaise / 100,
    amountPaid: inv.amountPaidPaise / 100,
    balanceDue: balancePaise / 100,
    issueDate: inv.issueDate,
    dueDate: inv.dueDate,
    status: effectiveStatus,
    storedStatus: inv.status,
    notes: inv.notes,
    createdAt: inv.createdAt,
  };
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName: string | null
): Promise<UserRecord> {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName,
        businessName: displayName ? `${displayName} Studio` : 'My Business',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
        },
      })
      .returning();

    const user = result[0];

    if (!user.seededDemo) {
      await seedDemoDataForUser(user.id);
      const updated = await db
        .update(users)
        .set({ seededDemo: true })
        .where(eq(users.id, user.id))
        .returning();
      return updated[0] ?? user;
    }

    return user;
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Failed to load user profile.', { cause: error });
  }
}

async function seedDemoDataForUser(userId: number): Promise<void> {
  try {
    const existingCustomers = await db
      .select({ id: customers.id })
      .from(customers)
      .where(eq(customers.userId, userId));

    if (existingCustomers.length > 0) {
      return;
    }

    const now = new Date();
    const insertedCustomers = await db
      .insert(customers)
      .values([
        {
          userId,
          name: 'Aarav Sharma',
          company: 'Apex EdTech Academy',
          phone: '+91 98201 44210',
          email: 'aarav@apexedtech.in',
          notes: 'Monthly JEE/NEET curriculum consulting & video modules',
        },
        {
          userId,
          name: 'Priya Nair',
          company: 'Nair Dental Studio',
          phone: '+91 98450 77123',
          email: 'priya@nairdental.in',
          notes: 'Social media & local SEO retainer client',
        },
        {
          userId,
          name: 'Rohan Kulkarni',
          company: 'Kulkarni & Associates',
          phone: '+91 97654 11908',
          email: 'rohan@kulkarniarch.com',
          notes: '3D architectural renders & client portal maintenance',
        },
        {
          userId,
          name: 'Meera Iyer',
          company: 'Bloom Organics',
          phone: '+91 99102 33845',
          email: 'meera@bloomorganics.in',
          notes: 'Shopify storefront development & performance audits',
        },
        {
          userId,
          name: 'Vikram Desai',
          company: 'Desai Cold Chain',
          phone: '+91 98250 66290',
          email: 'vikram@desailogistics.co.in',
          notes: 'Fleet tracking dashboard customization',
        },
      ])
      .returning();

    const [c1, c2, c3, c4, c5] = insertedCustomers;

    const insertedInvoices = await db
      .insert(invoices)
      .values([
        {
          userId,
          customerId: c1.id,
          invoiceNumber: 'INV-2026-101',
          title: 'Physics Batch Content & Doubt Portal',
          amountPaise: 32000 * 100,
          amountPaidPaise: 32000 * 100,
          issueDate: addDaysIso(now, -75),
          dueDate: addDaysIso(now, -60),
          status: 'paid',
          notes: 'Settled via UPI in full.',
        },
        {
          userId,
          customerId: c2.id,
          invoiceNumber: 'INV-2026-102',
          title: 'Clinic Website Redesign & Booking Flow',
          amountPaise: 45000 * 100,
          amountPaidPaise: 45000 * 100,
          issueDate: addDaysIso(now, -52),
          dueDate: addDaysIso(now, -38),
          status: 'paid',
          notes: 'NEFT settled on schedule.',
        },
        {
          userId,
          customerId: c3.id,
          invoiceNumber: 'INV-2026-103',
          title: '3D Villa Walkthrough Renders (Phase 1)',
          amountPaise: 54000 * 100,
          amountPaidPaise: 54000 * 100,
          issueDate: addDaysIso(now, -32),
          dueDate: addDaysIso(now, -18),
          status: 'paid',
          notes: 'Cleared via IMPS.',
        },
        {
          userId,
          customerId: c4.id,
          invoiceNumber: 'INV-2026-104',
          title: 'D2C Storefront & Checkout Optimization',
          amountPaise: 38000 * 100,
          amountPaidPaise: 18000 * 100,
          issueDate: addDaysIso(now, -22),
          dueDate: addDaysIso(now, -7),
          status: 'partial',
          notes: '50% advance received; balance overdue by 7 days.',
        },
        {
          userId,
          customerId: c5.id,
          invoiceNumber: 'INV-2026-105',
          title: 'Dispatch Telemetry API Integration',
          amountPaise: 27500 * 100,
          amountPaidPaise: 0,
          issueDate: addDaysIso(now, -19),
          dueDate: addDaysIso(now, -4),
          status: 'pending',
          notes: 'Awaiting accounts payable approval.',
        },
        {
          userId,
          customerId: c1.id,
          invoiceNumber: 'INV-2026-106',
          title: 'December Test Series Video Modules',
          amountPaise: 28000 * 100,
          amountPaidPaise: 0,
          issueDate: addDaysIso(now, -5),
          dueDate: addDaysIso(now, 6),
          status: 'pending',
          notes: 'Upcoming milestone due next week.',
        },
        {
          userId,
          customerId: c2.id,
          invoiceNumber: 'INV-2026-107',
          title: 'Monthly Growth Retainer — December',
          amountPaise: 18500 * 100,
          amountPaidPaise: 8500 * 100,
          issueDate: addDaysIso(now, -3),
          dueDate: addDaysIso(now, 11),
          status: 'partial',
          notes: 'Initial tranche received via UPI.',
        },
      ])
      .returning();

    const [inv1, inv2, inv3, inv4, _inv5, _inv6, inv7] = insertedInvoices;

    await db.insert(payments).values([
      {
        userId,
        invoiceId: inv1.id,
        customerId: c1.id,
        amountPaise: 32000 * 100,
        paymentDate: addDaysIso(now, -61),
        method: 'UPI',
        reference: 'UPI-41908211',
      },
      {
        userId,
        invoiceId: inv2.id,
        customerId: c2.id,
        amountPaise: 45000 * 100,
        paymentDate: addDaysIso(now, -39),
        method: 'Bank Transfer',
        reference: 'NEFT-8834120',
      },
      {
        userId,
        invoiceId: inv3.id,
        customerId: c3.id,
        amountPaise: 54000 * 100,
        paymentDate: addDaysIso(now, -19),
        method: 'Bank Transfer',
        reference: 'IMPS-9910234',
      },
      {
        userId,
        invoiceId: inv4.id,
        customerId: c4.id,
        amountPaise: 18000 * 100,
        paymentDate: addDaysIso(now, -21),
        method: 'UPI',
        reference: 'UPI-55201944',
      },
      {
        userId,
        invoiceId: inv7.id,
        customerId: c2.id,
        amountPaise: 8500 * 100,
        paymentDate: addDaysIso(now, -2),
        method: 'UPI',
        reference: 'UPI-67123009',
      },
    ]);

    await db.insert(reminders).values([
      {
        userId,
        invoiceId: inv4.id,
        customerId: c4.id,
        channel: 'whatsapp_web',
        templateKey: 'overdue',
        recipientPhone: c4.phone,
        messageBody: `Hi Meera, gentle reminder regarding Invoice INV-2026-104 (₹20,000 balance remaining) which was due on ${inv4.dueDate}. Please let us know once settled.`,
        deliveryStatus: 'launched_whatsapp',
      },
      {
        userId,
        invoiceId: inv3.id,
        customerId: c3.id,
        channel: 'whatsapp_web',
        templateKey: 'friendly',
        recipientPhone: c3.phone,
        messageBody: `Hi Rohan, sharing a quick reminder for Invoice INV-2026-103 (₹54,000) due on ${inv3.dueDate}. Thank you!`,
        deliveryStatus: 'launched_whatsapp',
      },
    ]);
  } catch (error) {
    console.error('Failed seeding demo data:', error);
  }
}

export async function updateUserProfile(
  userId: number,
  data: { displayName?: string; businessName?: string }
) {
  try {
    const updated = await db
      .update(users)
      .set({
        ...(data.displayName !== undefined ? { displayName: data.displayName } : {}),
        ...(data.businessName !== undefined ? { businessName: data.businessName } : {}),
      })
      .where(eq(users.id, userId))
      .returning();
    return updated[0];
  } catch (error) {
    console.error('Database query failed in updateUserProfile:', error);
    throw new Error('Failed to update profile.', { cause: error });
  }
}

export async function listCustomersForUser(userId: number) {
  try {
    const rows = await db
      .select()
      .from(customers)
      .where(eq(customers.userId, userId))
      .orderBy(desc(customers.createdAt));

    const userInvoices = await db
      .select()
      .from(invoices)
      .where(eq(invoices.userId, userId));

    return rows.map((c) => {
      const custInvoices = userInvoices.filter((inv) => inv.customerId === c.id);
      const totalBilledPaise = custInvoices.reduce((acc, inv) => acc + inv.amountPaise, 0);
      const totalPaidPaise = custInvoices.reduce((acc, inv) => acc + inv.amountPaidPaise, 0);
      return {
        ...c,
        invoiceCount: custInvoices.length,
        totalBilled: totalBilledPaise / 100,
        totalPaid: totalPaidPaise / 100,
        outstanding: Math.max(0, totalBilledPaise - totalPaidPaise) / 100,
      };
    });
  } catch (error) {
    console.error('Database query failed in listCustomersForUser:', error);
    throw new Error('Failed to load customers.', { cause: error });
  }
}

export async function createCustomerForUser(
  userId: number,
  input: { name: string; company?: string | null; phone: string; email: string; notes?: string | null }
) {
  try {
    const result = await db
      .insert(customers)
      .values({
        userId,
        name: input.name,
        company: input.company || null,
        phone: input.phone,
        email: input.email,
        notes: input.notes || null,
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database query failed in createCustomerForUser:', error);
    throw new Error('Failed to create customer.', { cause: error });
  }
}

export async function updateCustomerForUser(
  userId: number,
  customerId: number,
  input: { name: string; company?: string | null; phone: string; email: string; notes?: string | null }
) {
  try {
    const result = await db
      .update(customers)
      .set({
        name: input.name,
        company: input.company || null,
        phone: input.phone,
        email: input.email,
        notes: input.notes || null,
      })
      .where(and(eq(customers.id, customerId), eq(customers.userId, userId)))
      .returning();
    return result[0] ?? null;
  } catch (error) {
    console.error('Database query failed in updateCustomerForUser:', error);
    throw new Error('Failed to update customer.', { cause: error });
  }
}

export async function deleteCustomerForUser(userId: number, customerId: number) {
  try {
    const result = await db
      .delete(customers)
      .where(and(eq(customers.id, customerId), eq(customers.userId, userId)))
      .returning();
    return result[0] ?? null;
  } catch (error) {
    console.error('Database query failed in deleteCustomerForUser:', error);
    throw new Error('Failed to delete customer.', { cause: error });
  }
}

export async function listInvoicesForUser(userId: number) {
  try {
    const [invRows, custRows] = await Promise.all([
      db
        .select()
        .from(invoices)
        .where(eq(invoices.userId, userId))
        .orderBy(desc(invoices.issueDate), desc(invoices.id)),
      db.select().from(customers).where(eq(customers.userId, userId)),
    ]);

    const custMap = new Map(custRows.map((c) => [c.id, c]));
    return invRows.map((inv) => serializeInvoice(inv, custMap.get(inv.customerId)));
  } catch (error) {
    console.error('Database query failed in listInvoicesForUser:', error);
    throw new Error('Failed to load invoices.', { cause: error });
  }
}

export async function countInvoicesForUser(userId: number): Promise<number> {
  try {
    const rows = await db
      .select({ id: invoices.id })
      .from(invoices)
      .where(eq(invoices.userId, userId));
    return rows.length;
  } catch (error) {
    console.error('Database query failed in countInvoicesForUser:', error);
    throw new Error('Failed to check invoice count.', { cause: error });
  }
}

export async function createInvoiceForUser(
  userId: number,
  input: {
    customerId: number;
    invoiceNumber: string;
    title: string;
    amountPaise: number;
    issueDate: string;
    dueDate: string;
    notes?: string | null;
  }
) {
  try {
    const cust = await db
      .select()
      .from(customers)
      .where(and(eq(customers.id, input.customerId), eq(customers.userId, userId)));

    if (!cust.length) {
      return { error: 'Customer not found' as const };
    }

    const result = await db
      .insert(invoices)
      .values({
        userId,
        customerId: input.customerId,
        invoiceNumber: input.invoiceNumber,
        title: input.title,
        amountPaise: input.amountPaise,
        amountPaidPaise: 0,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        status: 'pending',
        notes: input.notes || null,
      })
      .returning();

    return { invoice: serializeInvoice(result[0], cust[0]) };
  } catch (error) {
    console.error('Database query failed in createInvoiceForUser:', error);
    throw new Error('Failed to create invoice.', { cause: error });
  }
}

export async function deleteInvoiceForUser(userId: number, invoiceId: number) {
  try {
    const result = await db
      .delete(invoices)
      .where(and(eq(invoices.id, invoiceId), eq(invoices.userId, userId)))
      .returning();
    return result[0] ?? null;
  } catch (error) {
    console.error('Database query failed in deleteInvoiceForUser:', error);
    throw new Error('Failed to delete invoice.', { cause: error });
  }
}

export async function listPaymentsForUser(userId: number) {
  try {
    const [payRows, invRows, custRows] = await Promise.all([
      db
        .select()
        .from(payments)
        .where(eq(payments.userId, userId))
        .orderBy(desc(payments.paymentDate), desc(payments.id)),
      db.select().from(invoices).where(eq(invoices.userId, userId)),
      db.select().from(customers).where(eq(customers.userId, userId)),
    ]);

    const invMap = new Map(invRows.map((i) => [i.id, i]));
    const custMap = new Map(custRows.map((c) => [c.id, c]));

    return payRows.map((p) => ({
      id: p.id,
      invoiceId: p.invoiceId,
      invoiceNumber: invMap.get(p.invoiceId)?.invoiceNumber ?? 'INV',
      invoiceTitle: invMap.get(p.invoiceId)?.title ?? '',
      customerId: p.customerId,
      customerName: custMap.get(p.customerId)?.name ?? 'Customer',
      amount: p.amountPaise / 100,
      paymentDate: p.paymentDate,
      method: p.method,
      reference: p.reference,
      createdAt: p.createdAt,
    }));
  } catch (error) {
    console.error('Database query failed in listPaymentsForUser:', error);
    throw new Error('Failed to load payment history.', { cause: error });
  }
}

export async function recordPaymentForUser(
  userId: number,
  input: {
    invoiceId: number;
    amountPaise: number;
    paymentDate: string;
    method: string;
    reference?: string | null;
  }
) {
  try {
    const existing = await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, input.invoiceId), eq(invoices.userId, userId)));

    if (!existing.length) {
      return { error: 'Invoice not found' as const };
    }

    const inv = existing[0];
    const remainingPaise = Math.max(0, inv.amountPaise - inv.amountPaidPaise);
    if (remainingPaise <= 0) {
      return { error: 'Invoice is already paid in full' as const };
    }
    if (input.amountPaise <= 0 || input.amountPaise > remainingPaise) {
      return {
        error: `Payment amount must be between ₹1 and remaining balance of ₹${(
          remainingPaise / 100
        ).toFixed(2)}` as const,
      };
    }

    const newPaidPaise = inv.amountPaidPaise + input.amountPaise;
    const newStoredStatus =
      newPaidPaise >= inv.amountPaise ? 'paid' : 'partial';

    const insertedPayment = await db
      .insert(payments)
      .values({
        userId,
        invoiceId: inv.id,
        customerId: inv.customerId,
        amountPaise: input.amountPaise,
        paymentDate: input.paymentDate,
        method: input.method,
        reference: input.reference || null,
      })
      .returning();

    const updatedInvoiceRows = await db
      .update(invoices)
      .set({
        amountPaidPaise: newPaidPaise,
        status: newStoredStatus,
      })
      .where(and(eq(invoices.id, inv.id), eq(invoices.userId, userId)))
      .returning();

    const custRows = await db
      .select()
      .from(customers)
      .where(and(eq(customers.id, inv.customerId), eq(customers.userId, userId)));

    return {
      payment: {
        ...insertedPayment[0],
        amount: insertedPayment[0].amountPaise / 100,
      },
      invoice: serializeInvoice(updatedInvoiceRows[0], custRows[0]),
    };
  } catch (error) {
    console.error('Database query failed in recordPaymentForUser:', error);
    throw new Error('Failed to record payment.', { cause: error });
  }
}

export async function listRemindersForUser(userId: number) {
  try {
    const [remRows, invRows, custRows] = await Promise.all([
      db
        .select()
        .from(reminders)
        .where(eq(reminders.userId, userId))
        .orderBy(desc(reminders.sentAt)),
      db.select().from(invoices).where(eq(invoices.userId, userId)),
      db.select().from(customers).where(eq(customers.userId, userId)),
    ]);

    const invMap = new Map(invRows.map((i) => [i.id, i]));
    const custMap = new Map(custRows.map((c) => [c.id, c]));

    return remRows.map((r) => ({
      id: r.id,
      invoiceId: r.invoiceId,
      invoiceNumber: invMap.get(r.invoiceId)?.invoiceNumber ?? 'INV',
      customerId: r.customerId,
      customerName: custMap.get(r.customerId)?.name ?? 'Customer',
      channel: r.channel,
      templateKey: r.templateKey,
      recipientPhone: r.recipientPhone,
      messageBody: r.messageBody,
      deliveryStatus: r.deliveryStatus,
      sentAt: r.sentAt,
    }));
  } catch (error) {
    console.error('Database query failed in listRemindersForUser:', error);
    throw new Error('Failed to load reminder history.', { cause: error });
  }
}

export async function logReminderForUser(
  userId: number,
  input: {
    invoiceId: number;
    channel: 'whatsapp_web' | 'whatsapp_business_api';
    templateKey: string;
    messageBody: string;
    deliveryStatus: string;
  }
) {
  try {
    const invRows = await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, input.invoiceId), eq(invoices.userId, userId)));

    if (!invRows.length) {
      return { error: 'Invoice not found' as const };
    }

    const inv = invRows[0];
    const custRows = await db
      .select()
      .from(customers)
      .where(and(eq(customers.id, inv.customerId), eq(customers.userId, userId)));

    if (!custRows.length) {
      return { error: 'Customer not found' as const };
    }

    const cust = custRows[0];

    const inserted = await db
      .insert(reminders)
      .values({
        userId,
        invoiceId: inv.id,
        customerId: cust.id,
        channel: input.channel,
        templateKey: input.templateKey,
        recipientPhone: cust.phone,
        messageBody: input.messageBody,
        deliveryStatus: input.deliveryStatus,
      })
      .returning();

    return {
      reminder: {
        ...inserted[0],
        invoiceNumber: inv.invoiceNumber,
        customerName: cust.name,
      },
    };
  } catch (error) {
    console.error('Database query failed in logReminderForUser:', error);
    throw new Error('Failed to log reminder.', { cause: error });
  }
}
