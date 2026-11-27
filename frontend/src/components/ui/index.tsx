import React from 'react';

type BadgeVariant = 'teal' | 'navy' | 'green' | 'amber' | 'red' | 'neutral';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  teal: 'bg-[#2F7CF6] text-white border-[#2F7CF6] italic',
  navy: 'bg-[#374A67] text-white border-[#374A67]',
  green: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  amber: 'bg-amber-50 text-amber-800 border-amber-300',
  red: 'bg-red-50 text-red-800 border-red-300',
  neutral: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
};

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}> = ({ children, variant = 'neutral', className = '' }) => (
  <span
    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${VARIANT_CLASSES[variant]} ${className}`}
  >
    {children}
  </span>
);

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ children, className = '', title, subtitle, actions }) => (
  <div
    className={`overflow-hidden rounded-[4px] border border-[#D8DEE6] bg-white shadow-[0_2px_8px_rgba(34,50,71,0.06)] ${
      !title && !actions ? 'border-t-2 border-t-[#2BA6E0]' : ''
    } ${className}`}
  >
    {(title || actions) && (
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8DEE6] bg-[#3B4C66] px-5 py-3 text-white">
        <div>
          {title && <h3 className="text-sm font-bold tracking-wide text-white">{title}</h3>}
          {subtitle && <p className="mt-0.5 text-[11px] text-slate-200">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    )}
    <div className="p-5">{children}</div>
  </div>
);

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

const BTN_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-[#0D6EFD] text-white hover:bg-[#0B5ED7] border-[#0D6EFD] shadow-sm',
  secondary: 'bg-white text-[#374A67] border-[#B8C4D4] hover:bg-[#F0F4F8]',
  danger: 'bg-[#C92A2A] text-white hover:bg-[#A61E1E] border-[#C92A2A]',
  ghost: 'bg-transparent text-[#374A67] border-transparent hover:bg-slate-100',
};

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    size?: 'sm' | 'md';
  }
> = ({ variant = 'primary', size = 'md', className = '', ...props }) => (
  <button
    {...props}
    className={`inline-flex items-center justify-center gap-1.5 rounded-[4px] border font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
      size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
    } ${BTN_CLASSES[variant]} ${className}`}
  />
);

export const ScoreBar: React.FC<{ label: string; value: number; weightLabel?: string }> = ({
  label,
  value,
  weightLabel,
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  const barColor =
    clamped >= 80 ? 'bg-[#0D6EFD]' : clamped >= 55 ? 'bg-[#374A67]' : 'bg-amber-600';
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-slate-600">
          {label} {weightLabel && <span className="text-slate-400">({weightLabel})</span>}
        </span>
        <span className="font-bold text-[#374A67]">{clamped.toFixed(0)}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${clamped}%` }} />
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
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2D40]/60 p-4">
      <div
        className={`w-full ${maxWidth} overflow-hidden rounded-[4px] border border-[#D8DEE6] bg-white shadow-xl`}
      >
        <div className="flex items-center justify-between bg-[#374A67] px-5 py-3.5 text-white">
          <h3 className="text-sm font-bold tracking-wide text-white">{title}</h3>
          <button
            onClick={onClose}
            className="rounded px-2 py-0.5 text-sm text-slate-200 hover:bg-white/15 hover:text-white"
            aria-label="Fermer"
          >
            ✕
          </button>
        </div>
        <div className="max-h-[80vh] overflow-y-auto p-5">{children}</div>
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
    info: 'border-[#B6D4FE] border-l-4 border-l-[#0D6EFD] bg-white text-[#223247] shadow-sm',
  }[type];
  return (
    <div className={`flex items-start justify-between gap-3 rounded-[4px] border px-4 py-3 text-sm ${styles}`}>
      <span>{message}</span>
      {onDismiss && (
        <button onClick={onDismiss} className="text-xs font-semibold text-[#374A67] opacity-75 hover:opacity-100">
          Fermer
        </button>
      )}
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="rounded-[4px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-6 py-10 text-center">
    <h4 className="text-sm font-bold text-[#374A67]">{title}</h4>
    <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Spinner: React.FC<{ label?: string }> = ({ label = 'Chargement...' }) => (
  <div className="flex items-center justify-center gap-2 py-8 text-sm text-[#374A67]">
    <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#0D6EFD] border-t-transparent" />
    <span>{label}</span>
  </div>
);

export function statusBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case 'ACCEPTED':
    case 'APPROVED':
    case 'SCHEDULED':
    case 'DEFENDED':
    case 'OPTIMAL':
    case 'COMPLETED':
      return 'green';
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
