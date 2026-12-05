import { AlertCircle, CheckCircle2, Clock, CircleDot } from 'lucide-react';
import { InvoiceStatus } from '../types/payping';

interface StatusLabelProps {
  status: InvoiceStatus;
}

export function StatusLabel({ status }: StatusLabelProps) {
  switch (status) {
    case 'paid':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Paid
        </span>
      );
    case 'partial':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-700 whitespace-nowrap shrink-0">
          <CircleDot className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Partial
        </span>
      );
    case 'overdue':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 whitespace-nowrap shrink-0">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Overdue
        </span>
      );
    case 'pending':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap shrink-0">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Pending
        </span>
      );
  }
}
