export type InvoiceStatus = 'paid' | 'partial' | 'pending' | 'overdue';

export type NavTab =
  | 'dashboard'
  | 'customers'
  | 'invoices'
  | 'reminders'
  | 'reports'
  | 'billing';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  businessName: string | null;
  plan: 'free' | 'pro';
  invoiceCount: number;
  invoiceLimit: number | null;
}

export interface IntegrationsStatus {
  whatsappApiConfigured: boolean;
  billingGatewayConfigured: boolean;
}

export interface Customer {
  id: number;
  userId: number;
  name: string;
  company: string | null;
  phone: string;
  email: string;
  notes: string | null;
  createdAt: string;
  invoiceCount?: number;
  totalBilled?: number;
  totalPaid?: number;
  outstanding?: number;
}

export interface Invoice {
  id: number;
  customerId: number;
  customerName: string;
  customerCompany: string | null;
  customerPhone: string;
  customerEmail: string;
  invoiceNumber: string;
  title: string;
  amount: number;
  amountPaid: number;
  balanceDue: number;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  storedStatus: string;
  notes: string | null;
  createdAt: string;
}

export interface Payment {
  id: number;
  invoiceId: number;
  invoiceNumber: string;
  invoiceTitle: string;
  customerId: number;
  customerName: string;
  amount: number;
  paymentDate: string;
  method: 'UPI' | 'Bank Transfer' | 'Card' | 'Cash';
  reference: string | null;
  createdAt: string;
}

export interface Reminder {
  id: number;
  invoiceId: number;
  invoiceNumber: string;
  customerId: number;
  customerName: string;
  channel: 'whatsapp_web' | 'whatsapp_business_api';
  templateKey: string;
  recipientPhone: string;
  messageBody: string;
  deliveryStatus: string;
  sentAt: string;
}

export interface WorkspaceData {
  customers: Customer[];
  invoices: Invoice[];
  payments: Payment[];
  reminders: Reminder[];
}
