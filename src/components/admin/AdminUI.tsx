import React from 'react';
import { TrendingDown, TrendingUp, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { getInitials, isSafeImageSrc } from '../../utils/adminFormat';

interface KpiCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  delta?: string;
  trend?: 'up' | 'down' | 'warn';
  subtitle?: string;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  icon,
  label,
  value,
  delta,
  trend = 'up',
  subtitle,
}) => {
  const pillStyle =
    trend === 'down'
      ? 'bg-[#FEE2E2] text-[#B91C1C]'
      : trend === 'warn'
      ? 'bg-[#FEF3C7] text-[#92400E]'
      : 'bg-[#E6F7EE] text-[#0F7A4A]';

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
      <div className="flex items-start justify-between gap-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4F5F7] text-[#111318]">
          {icon}
        </div>
        {delta && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums whitespace-nowrap shrink-0 ${pillStyle}`}
          >
            {trend === 'down' ? (
              <TrendingDown className="h-3 w-3" />
            ) : (
              <TrendingUp className="h-3 w-3" />
            )}
            {delta}
          </span>
        )}
      </div>
      <div className="mt-4">
        <p className="text-xs font-medium text-[#6B7280]">{label}</p>
        <p className="mt-1 font-display text-2xl font-bold tracking-tight text-[#111318] tabular-nums">
          {value}
        </p>
        {subtitle && <p className="mt-1 text-[11px] text-[#9CA3AF]">{subtitle}</p>}
      </div>
    </div>
  );
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const norm = (status || '').toLowerCase();
  let cls = 'bg-[#F3F4F6] text-[#4B5563]';

  if (
    norm === 'activo' ||
    norm === 'completado' ||
    norm === 'en stock' ||
    norm === 'disponible' ||
    norm === 'entregado' ||
    norm === 'pagado' ||
    norm === 'listo'
  ) {
    cls = 'bg-[#E6F7EE] text-[#0F7A4A]';
  } else if (
    norm === 'pendiente' ||
    norm === 'stock bajo' ||
    norm === 'procesando' ||
    norm === 'enviado'
  ) {
    cls = 'bg-[#FEF3C7] text-[#92400E]';
  } else if (norm === 'agotado' || norm === 'cancelado') {
    cls = 'bg-[#FEE2E2] text-[#B91C1C]';
  } else if (norm === 'frecuente' || norm === 'nuevo' || norm === 'info') {
    cls = 'bg-[#DBEAFE] text-[#1D4ED8]';
  } else if (norm === 'inactivo') {
    cls = 'bg-[#F3F4F6] text-[#4B5563]';
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${cls}`}
    >
      {status}
    </span>
  );
};

export const ProductThumb: React.FC<{
  image?: string;
  name: string;
  tagColor?: string;
  size?: 'sm' | 'md';
}> = ({ image, name, tagColor = '#111318', size = 'md' }) => {
  const [failed, setFailed] = React.useState(false);
  const dim = size === 'sm' ? 'h-9 w-9 rounded-lg text-[10px]' : 'h-10 w-10 rounded-xl text-xs';
  const showImg = isSafeImageSrc(image) && !failed;

  if (showImg) {
    return (
      <img
        src={image}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dim} shrink-0 border border-[#E5E7EB] object-cover`}
      />
    );
  }

  return (
    <div
      className={`${dim} flex shrink-0 items-center justify-center border border-[#E5E7EB] font-bold text-white`}
      style={{ backgroundColor: /^#[0-9a-fA-F]{6}$/.test(tagColor) ? tagColor : '#111318' }}
      aria-label={name}
    >
      {getInitials(name)}
    </div>
  );
};

interface PaginationBarProps {
  page: number;
  pageSize: number;
  totalItems: number;
  label?: string;
  onPageChange: (page: number) => void;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  page,
  pageSize,
  totalItems,
  label = 'registros',
  onPageChange,
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const pageNumbers: number[] = [];
  for (let i = Math.max(1, safePage - 1); i <= Math.min(totalPages, safePage + 1); i++) {
    pageNumbers.push(i);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] px-5 py-3.5 text-xs text-[#6B7280]">
      <span className="tabular-nums">
        Mostrando <strong className="font-semibold text-[#111318]">{start}-{end}</strong> de{' '}
        <strong className="font-semibold text-[#111318]">{totalItems}</strong> {label}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          disabled={safePage <= 1}
          aria-label="Página anterior"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F4F5F7] disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pageNumbers[0] > 1 && (
          <>
            <button
              type="button"
              onClick={() => onPageChange(1)}
              className="flex h-8 min-w-[32px] items-center justify-center rounded-lg border border-[#E5E7EB] bg-white px-2 text-xs font-medium text-[#374151] hover:bg-[#F4F5F7]"
            >
              1
            </button>
            {pageNumbers[0] > 2 && <span className="px-1 text-[#9CA3AF]">…</span>}
          </>
        )}
        {pageNumbers.map((num) => (
          <button
            key={num}
            type="button"
            onClick={() => onPageChange(num)}
            className={`flex h-8 min-w-[32px] items-center justify-center rounded-lg border px-2 text-xs font-semibold tabular-nums ${
              num === safePage
                ? 'border-[#111318] bg-[#111318] text-white'
                : 'border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F4F5F7]'
            }`}
          >
            {num}
          </button>
        ))}
        {pageNumbers[pageNumbers.length - 1] < totalPages && (
          <>
            {pageNumbers[pageNumbers.length - 1] < totalPages - 1 && (
              <span className="px-1 text-[#9CA3AF]">…</span>
            )}
            <button
              type="button"
              onClick={() => onPageChange(totalPages)}
              className="flex h-8 min-w-[32px] items-center justify-center rounded-lg border border-[#E5E7EB] bg-white px-2 text-xs font-medium text-[#374151] hover:bg-[#F4F5F7]"
            >
              {totalPages}
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          disabled={safePage >= totalPages}
          aria-label="Página siguiente"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F4F5F7] disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Eliminar',
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-base font-bold text-[#111318]">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar"
            className="rounded-lg p-1 text-[#6B7280] hover:bg-[#F4F5F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#6B7280]">{description}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F4F5F7]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
