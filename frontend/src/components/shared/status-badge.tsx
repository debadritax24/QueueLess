import { Badge } from '@/components/ui/badge';
import type { AppointmentStatus, ProviderApprovalStatus, ReportStatus } from '@/types/api';

const APPOINTMENT_MAP: Record<
  AppointmentStatus,
  { label: string; variant: 'warning' | 'info' | 'success' | 'danger' | 'secondary' }
> = {
  pending: { label: 'Pending Approval', variant: 'warning' },
  confirmed: { label: 'Confirmed', variant: 'success' },
  in_progress: { label: 'In Progress', variant: 'info' },
  completed: { label: 'Completed', variant: 'success' },
  cancelled: { label: 'Cancelled', variant: 'secondary' },
  rejected: { label: 'Rejected', variant: 'danger' },
  no_show: { label: 'No Show', variant: 'danger' },
};

const APPROVAL_MAP: Record<
  ProviderApprovalStatus,
  { label: string; variant: 'warning' | 'success' | 'danger' }
> = {
  pending: { label: 'Pending Review', variant: 'warning' },
  approved: { label: 'Approved', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'danger' },
  suspended: { label: 'Suspended', variant: 'danger' },
};

const REPORT_MAP: Record<
  ReportStatus,
  { label: string; variant: 'danger' | 'warning' | 'success' | 'secondary' }
> = {
  open: { label: 'Open', variant: 'danger' },
  under_review: { label: 'Under Review', variant: 'warning' },
  resolved: { label: 'Resolved', variant: 'success' },
  dismissed: { label: 'Dismissed', variant: 'secondary' },
};

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  const cfg = APPOINTMENT_MAP[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function ProviderApprovalBadge({ status }: { status: ProviderApprovalStatus }) {
  const cfg = APPROVAL_MAP[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  const cfg = REPORT_MAP[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
