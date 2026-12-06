import React, { useEffect } from 'react';

type BadgeVariant = 'teal' | 'navy' | 'green' | 'amber' | 'red' | 'neutral';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  teal: 'bg-[#EBF6FC] text-[#23527C] border-[#BFE4F7]',
  navy: 'bg-[#3D4D6B] text-white border-[#3D4D6B]',
  green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-red-50 text-red-800 border-red-200',
  neutral: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
};

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
  onClick?: React.MouseEventHandler<HTMLSpanElement>;
}> = ({ children, variant = 'neutral', className = '', onClick }) => (
  <span
    onClick={onClick}
    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-tight ${VARIANT_CLASSES[variant]} ${className}`}
  >
    {children}
  </span>
);

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  title?: React.ReactNode;
  subtitle?: string;
  actions?: React.ReactNode;
  headerVariant?: 'light' | 'dark';
}> = ({ children, className = '', title, subtitle, actions, headerVariant = 'light' }) => (
  <div
    className={`univ-card-hover overflow-hidden rounded-[6px] border border-[#DCE3EC] bg-white shadow-[0_1px_3px_rgba(60,78,107,0.05)] ${
      !title && !actions ? 'border-t-2 border-t-[#34A4DF]' : ''
    } ${className}`}
  >
    {(title || actions) && (
      <div
        className={`flex flex-wrap items-center justify-between gap-2.5 border-b px-3.5 py-3 sm:px-5 sm:py-3.5 ${
          headerVariant === 'dark'
            ? 'border-[#3D4D6B] bg-[#3D4D6B] text-white'
            : 'border-[#E2E8F0] border-t-2 border-t-[#34A4DF] bg-[#F8FAFC] text-[#2C3E57]'
        }`}
      >
        <div className="min-w-0">
          {title && (
            <h3
              className={`text-sm font-bold tracking-tight ${
                headerVariant === 'dark' ? 'text-white' : 'text-[#21385C]'
              }`}
            >
              {title}
            </h3>
          )}
          {subtitle && (
            <p
              className={`mt-0.5 text-xs font-medium ${
                headerVariant === 'dark' ? 'text-slate-200' : 'text-[#2E415B]'
              }`}
            >
              {subtitle}
            </p>
          )}
        </div>
        {actions && <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">{actions}</div>}
      </div>
    )}
    <div className="p-3.5 sm:p-5">{children}</div>
  </div>
);

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

const BTN_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-[#3D4D6B] text-white hover:bg-[#2F3F57] border-[#3D4D6B] shadow-sm',
  secondary: 'bg-white text-[#33537D] border-[#C5D0DF] hover:bg-[#F1F5F9]',
  danger: 'bg-[#C92A2A] text-white hover:bg-[#A61E1E] border-[#C92A2A]',
  ghost: 'bg-transparent text-[#33537D] border-transparent hover:bg-slate-100',
};

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    size?: 'sm' | 'md';
  }
> = ({ variant = 'primary', size = 'md', className = '', ...props }) => (
  <button
    {...props}
    className={`inline-flex items-center justify-center gap-1.5 rounded-[5px] border font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#34A4DF]/30 disabled:cursor-not-allowed disabled:opacity-50 ${
      size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
    } ${BTN_CLASSES[variant]} ${className}`}
  />
);

export function progressBarColor(value: number): string {
  const clamped = Math.max(0, Math.min(100, value || 0));
  if (clamped <= 33) return 'bg-red-500';
  if (clamped <= 66) return 'bg-amber-400';
  return 'bg-emerald-500';
}

export const ScoreBar: React.FC<{ label: string; value: number; weightLabel?: string }> = ({
  label,
  value,
  weightLabel,
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  const barColor = progressBarColor(clamped);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium text-slate-900">
          {label} {weightLabel && <span className="text-slate-700">({weightLabel})</span>}
        </span>
        <span className="font-bold text-slate-950">{clamped.toFixed(0)}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, title, onClose, children, maxWidth = 'max-w-lg' }) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2D40]/60 backdrop-blur-[1px] p-2.5 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`animate-modal-in w-full ${maxWidth} overflow-hidden rounded-[6px] border border-[#D8DEE6] bg-white shadow-2xl`}
      >
        <div className="flex items-center justify-between bg-[#3D4D6B] px-4 py-3 sm:px-5 sm:py-3.5 text-white">
          <h3 className="text-sm font-bold tracking-wide text-white pr-4">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded px-2 py-0.5 text-sm text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
            aria-label="Fermer"
          >
            ✕
          </button>
        </div>
        <div className="max-h-[82vh] overflow-y-auto p-4 sm:p-5">{children}</div>
      </div>
    </div>
  );
};

export const AlertBanner: React.FC<{
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  onDismiss?: () => void;
}> = ({ type, message, onDismiss }) => {
  const styles = {
    success: 'border-emerald-300 border-l-4 border-l-emerald-600 bg-white text-emerald-900 shadow-sm',
    error: 'border-red-300 border-l-4 border-l-red-600 bg-white text-red-900 shadow-sm',
    warning: 'border-amber-300 border-l-4 border-l-amber-500 bg-white text-amber-900 shadow-sm',
    info: 'border-[#BFE4F7] border-l-4 border-l-[#3D4D6B] bg-white text-[#1E2D44] shadow-sm',
  }[type];
  return (
    <div
      role="status"
      className={`flex items-start justify-between gap-3 rounded-[5px] border px-4 py-3 text-sm ${styles}`}
    >
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 text-xs font-semibold text-[#3D4D6B] opacity-75 hover:opacity-100"
        >
          Fermer
        </button>
      )}
    </div>
  );
};

export const ToastNotification: React.FC<{
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  onDismiss: () => void;
}> = ({ type, message, onDismiss }) => {
  useEffect(() => {
    if (type === 'error') return;
    const timer = window.setTimeout(onDismiss, 5500);
    return () => window.clearTimeout(timer);
  }, [type, message, onDismiss]);

  const styles = {
    success: 'border-emerald-300 border-l-4 border-l-emerald-600 bg-white text-emerald-950',
    error: 'border-red-300 border-l-4 border-l-red-600 bg-white text-red-950',
    warning: 'border-amber-300 border-l-4 border-l-amber-500 bg-white text-amber-950',
    info: 'border-[#BFE4F7] border-l-4 border-l-[#3D4D6B] bg-white text-[#1E2D44]',
  }[type];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`animate-toast-in fixed bottom-5 right-5 z-40 flex max-w-md items-start justify-between gap-3 rounded-[6px] border px-4 py-3 text-xs font-medium shadow-xl ${styles}`}
    >
      <span className="leading-relaxed">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        aria-label="Fermer la notification"
      >
        ✕
      </button>
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="rounded-[6px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-6 py-10 text-center">
    <h4 className="font-heading text-sm font-bold text-[#21385C]">{title}</h4>
    <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Spinner: React.FC<{ label?: string }> = ({ label = 'Chargement...' }) => (
  <div className="flex items-center justify-center gap-2 py-8 text-sm text-[#3D4D6B]">
    <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#34A4DF] border-t-transparent" />
    <span>{label}</span>
  </div>
);

export const DashboardSkeleton: React.FC = () => (
  <div className="space-y-5 animate-pulse">
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="rounded-[6px] border border-[#D8DEE6] bg-white p-5">
          <div className="h-3 w-24 rounded bg-slate-200" />
          <div className="mt-3 h-7 w-16 rounded bg-slate-200" />
          <div className="mt-2 h-2.5 w-32 rounded bg-slate-100" />
        </div>
      ))}
    </div>
    <div className="rounded-[6px] border border-[#D8DEE6] bg-white p-5 space-y-3">
      <div className="h-4 w-56 rounded bg-slate-200" />
      <div className="h-3 w-full max-w-xl rounded bg-slate-100" />
      <div className="grid gap-4 pt-2 md:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-28 rounded bg-slate-100" />
        ))}
      </div>
    </div>
  </div>
);

export const ConfirmModal: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) => (
  <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
    <div className="space-y-4">
      <p className="text-xs leading-relaxed text-[#1E2D44]">{message}</p>
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="secondary" size="sm" disabled={loading} onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button type="button" variant={variant} size="sm" disabled={loading} onClick={onConfirm}>
          {loading ? 'Traitement...' : confirmLabel}
        </Button>
      </div>
    </div>
  </Modal>
);

export const UniversityLogo: React.FC<{
  size?: 'sm' | 'nav' | 'md';
  variant?: 'circle' | 'rounded';
}> = ({ size = 'md', variant = 'circle' }) => {
  const dim = size === 'sm' ? 'h-8 w-8' : size === 'nav' ? 'h-9 w-9' : 'h-10 w-10';
  const radius =
    variant === 'circle'
      ? 'rounded-full border-2 border-white/85'
      : 'rounded-md border border-slate-200';
  return (
    <img
      src="/university-logo.jpg"
      alt="Université 20 Août 1955 – Skikda"
      className={`${dim} ${radius} shrink-0 bg-white object-contain p-0.5 shadow-sm`}
    />
  );
};

export function statusBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case 'ACCEPTED':
    case 'APPROVED':
    case 'FINAL_APPROVED':
    case 'SCHEDULED':
    case 'DEFENDED':
    case 'OPTIMAL':
    case 'COMPLETED':
      return 'green';
    case 'ARCHIVED':
      return 'navy';
    case 'PENDING':
    case 'IN_PROGRESS':
    case 'SUBMITTED':
    case 'FEASIBLE':
    case 'RUNNING':
      return 'amber';
    case 'REJECTED':
    case 'CANCELLED':
    case 'INFEASIBLE':
    case 'FAILED':
    case 'REVISION_REQUESTED':
      return 'red';
    case 'SUPERVISED':
    case 'READY_FOR_DEFENSE':
      return 'teal';
    default:
      return 'neutral';
  }
}
