import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Clock, Info, X, XCircle } from 'lucide-react';

type ButtonVariant = 'primary' | 'lime' | 'solar' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#0754C8] text-white hover:bg-[#082C65] border border-transparent shadow-xs',
  lime:
    'bg-[#C9F75D] text-[#082C65] hover:bg-[#b8eb44] border border-[#b4e641] font-semibold',
  solar:
    'bg-[#C9F75D] text-[#082C65] hover:bg-[#b8eb44] border border-[#b4e641] font-semibold',
  secondary:
    'bg-white text-[#101828] border border-[#E2E8F0] hover:bg-[#EAF3FF] hover:border-[#38BDF8]/60',
  ghost:
    'bg-transparent text-[#64748B] hover:bg-[#EAF3FF] hover:text-[#082C65] border border-transparent',
  danger:
    'bg-[#DC2626] text-white hover:bg-[#b91c1c] border border-transparent',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs font-medium rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm font-medium rounded-xl gap-2',
  lg: 'h-11 px-5 text-sm font-semibold rounded-xl gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0754C8] ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-white border border-[#E2E8F0] rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3 ${className}`}
    >
      {children}
    </div>
  );
}

export function CardTitle({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <h3 className={`text-sm font-semibold text-[#101828] ${className}`}>{children}</h3>;
}

export function CardBody({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}

const positiveStatuses = new Set(['ACTIVE', 'APPROVED', 'RESOLVED', 'PROSUMER']);
const warningStatuses = new Set([
  'PENDING',
  'PENDING_REVIEW',
  'SUBMITTED',
  'UNDER_REVIEW',
  'CORRECTION_REQUESTED',
  'OPEN',
  'ACKNOWLEDGED',
  'MEDIUM',
]);
const dangerStatuses = new Set(['REJECTED', 'INACTIVE', 'LOCKED', 'HIGH']);

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toUpperCase();
  let tone = 'bg-[#EAF3FF] text-[#082C65] border-[#38BDF8]/40';
  let Icon = Info;

  if (positiveStatuses.has(normalized)) {
    tone = 'bg-[#F0FDF4] text-[#16A34A] border-[#16A34A]/25';
    Icon = CheckCircle2;
  } else if (dangerStatuses.has(normalized)) {
    tone = 'bg-[#FEF2F2] text-[#DC2626] border-[#DC2626]/25';
    Icon = XCircle;
  } else if (warningStatuses.has(normalized)) {
    tone = 'bg-[#FFFBEB] text-[#B45309] border-[#F59E0B]/30';
    Icon = Clock;
  }

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border whitespace-nowrap ${tone}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{normalized.replaceAll('_', ' ')}</span>
    </span>
  );
}

export function StatTile({
  label,
  value,
  unit,
  hint,
  icon,
  accent = 'blue',
}: {
  label: string;
  value: string | number;
  unit?: string;
  hint?: string;
  icon?: ReactNode;
  accent?: 'blue' | 'green' | 'navy';
}) {
  const barColor =
    accent === 'green' ? 'bg-[#16A34A]' : accent === 'navy' ? 'bg-[#082C65]' : 'bg-[#0754C8]';

  return (
    <Card className="p-5 relative overflow-hidden">
      <div className={`absolute top-0 left-0 right-0 h-0.5 ${barColor}`} />
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-[#64748B]">{label}</span>
        {icon && (
          <span className="w-8 h-8 rounded-xl bg-[#EAF3FF] text-[#0754C8] flex items-center justify-center shrink-0">
            {icon}
          </span>
        )}
      </div>
      <div className="mt-2.5 flex items-baseline gap-1.5">
        <span className="font-mono-num text-2xl font-bold text-[#101828]">{value}</span>
        {unit && <span className="text-xs font-medium text-[#64748B]">{unit}</span>}
      </div>
      {hint && <p className="mt-1.5 text-xs text-[#64748B]">{hint}</p>}
    </Card>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#082C65]/35 backdrop-blur-[3px]"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseRef.current();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className={`w-full ${maxWidth} bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col`}
          >
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[#101828]">{title}</h2>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={() => onCloseRef.current()}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#101828] hover:bg-[#F8FAFC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-sm"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div
      role="status"
      className="text-center py-10 px-4 border border-dashed border-[#CBD5E1] rounded-2xl bg-[#F8FAFC]"
    >
      <h4 className="text-sm font-semibold text-[#101828]">{title}</h4>
      <p className="mt-1 text-xs text-[#64748B] max-w-md mx-auto">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-14 rounded-xl bg-[#EAF3FF]/70 animate-pulse" />
      ))}
    </div>
  );
}

export const inputClass =
  'w-full h-10 px-3.5 rounded-xl border border-[#E2E8F0] bg-white text-sm text-[#101828] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0754C8] focus:ring-2 focus:ring-[#0754C8]/15';

export const textareaClass =
  'w-full p-3.5 rounded-xl border border-[#E2E8F0] bg-white text-sm text-[#101828] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0754C8] focus:ring-2 focus:ring-[#0754C8]/15';

export const labelClass = 'block text-xs font-semibold text-[#101828] mb-1.5';

export function Pagination({
  page,
  totalPages,
  totalElements,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalElements: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 pt-4 text-xs text-[#64748B]">
      <span className="font-mono-num">
        Page {page + 1} of {totalPages} ({totalElements} total)
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="secondary"
          disabled={page <= 0}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={page + 1 >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
