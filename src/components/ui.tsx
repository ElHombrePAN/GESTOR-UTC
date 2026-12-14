import React from 'react';

export function StatusBadge({ value }: { value: string }) {
  const normalized = value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  let cls = 'bg-[#edf2f7] text-[#46586a]';
  if (
    [
      'si',
      'resuelta',
      'activo',
      'coincide',
      'abierta',
      'aplicada',
      'completos',
      'aceptado',
    ].includes(normalized)
  ) {
    cls = 'bg-[#e6f5ef] text-[#12664a]';
  } else if (['no', 'rechazada', 'diferencia', 'faltantes'].includes(normalized)) {
    cls = 'bg-[#fcecef] text-[#a82c3c]';
  } else if (normalized === 'cerrada') {
    cls = 'bg-[#e8eff6] text-[#355575]';
  } else if (
    [
      'pendiente',
      'incompletos',
      'en proceso',
      'en gestion',
      'falta biometrico',
      'falta director',
      'requiere informacion',
      'reabierta',
      'programada',
    ].includes(normalized)
  ) {
    cls = 'bg-[#fff4dd] text-[#92600d]';
  }

  return (
    <span
      className={`inline-block rounded-[5px] px-2 py-[3px] text-[11px] font-semibold leading-tight whitespace-nowrap ${cls}`}
    >
      {value}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="m-0 text-[24px] sm:text-[27px] font-bold leading-tight tracking-[-0.02em] text-[#13283d]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 mb-0 text-[13px] text-[#66788a]">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  subtitle,
  action,
  children,
  className = '',
  id,
}: {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      tabIndex={id ? -1 : undefined}
      className={`mb-4 min-w-0 rounded-[12px] border border-[#e2e9f0] bg-white p-4 sm:p-5 shadow-[0_2px_10px_rgba(19,40,61,0.04)] ${className}`}
    >
      {(title || action) && (
        <div className="mb-3.5 flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0">
            {title && (
              <h2 className="m-0 text-[16px] font-bold tracking-[-0.01em] text-[#13283d]">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-0.5 mb-0 text-[12.5px] leading-snug text-[#5f7286]">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="flex flex-wrap items-center gap-2 shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function MetricCard({
  label,
  value,
  hint,
  provenance,
  tone = 'default',
  onClick,
}: {
  label: string;
  value: string | number;
  hint?: string;
  provenance?: string;
  tone?: 'default' | 'blue' | 'green' | 'amber' | 'red';
  onClick?: () => void;
}) {
  const toneClass: Record<string, string> = {
    default: 'text-[#13283d]',
    blue: 'text-[#1764ce]',
    green: 'text-[#13835c]',
    amber: 'text-[#b56d12]',
    red: 'text-[#bf3f4a]',
  };

  const baseCls =
    'w-full min-w-0 rounded-[11px] border border-[#e2e9f0] bg-white px-3.5 py-3.5 text-left shadow-[0_2px_10px_rgba(19,40,61,0.04)] transition-colors';

  const inner = (
    <>
      <span className="block text-[11px] font-semibold text-[#5f7286]">{label}</span>
      <span
        className={`mt-1.5 mb-1 block text-[23px] font-extrabold leading-tight tracking-[-0.03em] tabular-nums ${toneClass[tone]}`}
      >
        {value}
      </span>
      {hint && <span className="block text-[11px] text-[#5f7286]">{hint}</span>}
      {provenance && (
        <span className="mt-1 block truncate border-t border-[#f0f4f8] pt-1 text-[10px] tabular-nums text-[#7a8fa6]">
          {provenance}
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${baseCls} hover:border-[#86b2e9] hover:bg-[#fafdff]`}
      >
        {inner}
      </button>
    );
  }

  return <div className={baseCls}>{inner}</div>;
}

export function ReturnContextBanner({
  originLabel,
  detail,
  onReturn,
  onDismiss,
}: {
  originLabel: string;
  detail?: string;
  onReturn: () => void;
  onDismiss: () => void;
}) {
  return (
    <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-[#cfe0f5] bg-[#f4f8fe] px-3.5 py-2 text-[12px] text-[#28486b]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-[#13283d]">Vista filtrada desde {originLabel}</span>
        {detail && <span className="text-[#52657b]">· {detail}</span>}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onReturn}
          className="rounded-[6px] border border-[#b9d1ee] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#1764ce] hover:bg-[#eef5fe]"
        >
          ← Volver a {originLabel}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Cerrar barra de retorno"
          className="rounded px-1.5 py-0.5 text-[12px] font-bold text-[#5f7286] hover:bg-[#e5eef9]"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (val: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex flex-wrap gap-1 rounded-[8px] bg-[#edf2f7] p-1"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`rounded-[6px] px-2.5 py-1.5 text-[12px] font-semibold transition-all whitespace-nowrap ${
              active
                ? 'bg-white text-[#1764ce] shadow-[0_1px_4px_rgba(28,52,82,0.12)]'
                : 'text-[#5a6d82] hover:text-[#13283d]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function NoticeBox({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-[8px] border border-[#dbe7f4] bg-[#f1f6fd] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#385575] ${className}`}
    >
      {children}
    </div>
  );
}

export function Button({
  children,
  onClick,
  variant = 'default',
  size = 'md',
  type = 'button',
  disabled = false,
  className = '',
  title,
}: {
  children: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  variant?: 'default' | 'primary' | 'yes' | 'no' | 'ghost';
  size?: 'sm' | 'md';
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
  title?: string;
}) {
  const sizeCls =
    size === 'sm' ? 'px-2.5 py-1.5 text-[12px]' : 'px-3.5 py-2 text-[13px]';
  const variantCls: Record<string, string> = {
    default:
      'bg-white border border-[#d6e0ea] text-[#13283d] hover:bg-[#f1f6fd]',
    primary:
      'bg-[#1764ce] border border-[#1764ce] text-white hover:bg-[#1055b7]',
    yes: 'bg-[#e5f4eb] border border-[#98d2b0] text-[#14653d] hover:bg-[#d6eedf]',
    no: 'bg-[#fff0f0] border border-[#e3b0b0] text-[#a32836] hover:bg-[#fde2e2]',
    ghost: 'bg-transparent border border-transparent text-[#1764ce] hover:bg-[#f1f6fd]',
  };

  return (
    <button
      type={type}
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-[8px] font-semibold whitespace-nowrap transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${sizeCls} ${variantCls[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function CampusModuleGate({
  moduleLabel,
  phaseLabel,
  shortDateLabel,
  daysUntil,
  description,
  primaryActionLabel,
  onPrimaryAction,
  secondaryActionLabel,
  onSecondaryAction,
}: {
  moduleLabel: string;
  phaseLabel: string;
  shortDateLabel: string;
  daysUntil: number;
  description: string;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}) {
  return (
    <div>
      <PageHeader
        title={moduleLabel}
        subtitle={`${phaseLabel} · Módulo programado por Administración`}
      />
      <section className="rounded-[12px] border border-[#dce6f2] bg-white p-6 shadow-[0_2px_10px_rgba(19,40,61,0.04)] sm:p-8">
        <div className="max-w-[600px]">
          <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#fff4dd] px-2.5 py-1 text-[11.5px] font-bold text-[#92600d]">
            Habilita el {shortDateLabel}
            {daysUntil > 0
              ? ` · Faltan ${daysUntil} ${daysUntil === 1 ? 'día' : 'días'}`
              : ''}
          </span>
          <h2 className="mt-3 mb-2 text-[19px] font-extrabold tracking-[-0.015em] text-[#13283d]">
            {moduleLabel} aún no está disponible para captura en campus
          </h2>
          <p className="m-0 text-[13.5px] leading-relaxed text-[#455a70]">
            {description}
          </p>
          <p className="mt-2.5 mb-0 text-[12.5px] leading-relaxed text-[#5f7286]">
            La activación por etapas es administrada por el perfil <b>Administrador</b> para enfocar la operación del plantel según la fecha del ciclo.
          </p>

          {(primaryActionLabel || secondaryActionLabel) && (
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {primaryActionLabel && onPrimaryAction && (
                <Button variant="primary" onClick={onPrimaryAction}>
                  {primaryActionLabel}
                </Button>
              )}
              {secondaryActionLabel && onSecondaryAction && (
                <Button onClick={onSecondaryAction}>{secondaryActionLabel}</Button>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
