import React, { useState } from 'react';
import {
  Archive,
  Clock,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  Ticket as TicketIcon,
  UserPlus,
  X,
} from 'lucide-react';
import { FilterDrawer } from '../components/FilterDrawer.tsx';
import { Button, PageHeader, Panel, StatusBadge } from '../components/ui.tsx';
import {
  compareDirectorContact,
  computeDirectorContactSummary,
  fmt,
  getDirectorContact,
  getPvStatus,
  getTeamMembersForLeader,
  hasClosedNoticeHistory,
  isPendingTicket,
  isTaskActiveNotice,
  isTaskClosed,
  isTaskPendingNotice,
  isTaskResolvedNotice,
  pct,
  PV_COMBINED,
  suggestedReconcileMessage,
  ticketAgeLabel,
  visibleClosedBy,
} from '../lib/domain.ts';
import { DIRECTOR_CAMPUS, formatDateMX } from '../lib/seed.ts';
import type {
  DirectorContactStatus,
  Filters,
  PostventaStatus,
  RoleId,
  StudentRecord,
  TeamAdvisor,
  TeamGroup,
  TeamTask,
  TeamTaskState,
  Ticket,
  ZoneName,
} from '../lib/types.ts';

const PV_TONE_STYLES: Record<
  string,
  { border: string; bg: string; dot: string; active: string; badge: string }
> = {
  Validado: {
    border: 'hover:border-[#245ea5]',
    bg: 'bg-white',
    dot: 'bg-[#245ea5]',
    active: 'border-[#245ea5] bg-[#eff5fd]',
    badge: 'bg-[#eff5fd] text-[#1f4f8c]',
  },
  Admitido: {
    border: 'hover:border-[#13705c]',
    bg: 'bg-white',
    dot: 'bg-[#13705c]',
    active: 'border-[#13705c] bg-[#eff8f4]',
    badge: 'bg-[#e6f5ef] text-[#12664a]',
  },
  Ilocalizable: {
    border: 'hover:border-[#9d641d]',
    bg: 'bg-white',
    dot: 'bg-[#9d641d]',
    active: 'border-[#9d641d] bg-[#fff8ec]',
    badge: 'bg-[#fff4dd] text-[#92600d]',
  },
  'En riesgo de baja': {
    border: 'hover:border-[#9d641d]',
    bg: 'bg-white',
    dot: 'bg-[#9d641d]',
    active: 'border-[#9d641d] bg-[#fff8ec]',
    badge: 'bg-[#fff4dd] text-[#92600d]',
  },
  'No contactado': {
    border: 'hover:border-[#64748b]',
    bg: 'bg-white',
    dot: 'bg-[#64748b]',
    active: 'border-[#64748b] bg-[#f4f6f8]',
    badge: 'bg-[#edf2f7] text-[#46586a]',
  },
  'Seguimiento pendiente': {
    border: 'hover:border-[#64748b]',
    bg: 'bg-white',
    dot: 'bg-[#64748b]',
    active: 'border-[#64748b] bg-[#f4f6f8]',
    badge: 'bg-[#edf2f7] text-[#46586a]',
  },
  Baja: {
    border: 'hover:border-[#a04855]',
    bg: 'bg-white',
    dot: 'bg-[#a04855]',
    active: 'border-[#a04855] bg-[#fcf2f3]',
    badge: 'bg-[#fcecef] text-[#a82c3c]',
  },
};

const ACTIONABLE_STATUSES: ReadonlyArray<string> = [
  'Ilocalizable',
  'En riesgo de baja',
  'No contactado',
  'Seguimiento pendiente',
];

const PV_ACTIONABLE_FILTER = '__ACTIONABLE__';

type NoticeFilter = 'all' | 'any' | 'pending' | 'resolved' | 'closed';
type ContactMatchFilter =
  | 'all'
  | 'diff'
  | 'only_pv'
  | 'only_dir'
  | 'pending_dir'
  | 'matched';

export function PostventaCampusView({
  role,
  rows,
  filters,
  campuses,
  pvDemoContact,
  teamTasks,
  tickets,
  pvCampus,
  pvSelected,
  pvPending,
  pvPage,
  onFiltersChange,
  onClearFilters,
  onCampusChange,
  onSelectStatus,
  onPageChange,
  onOpenStudent,
  onOpenCase,
  onSetDirectorContact,
  onNewTicket,
  onOpenTicket,
}: {
  role: RoleId;
  rows: StudentRecord[];
  filters: Filters;
  campuses: Array<[string, ZoneName]>;
  pvDemoContact: Record<string, PostventaStatus>;
  teamTasks: Record<string, TeamTask>;
  tickets: Ticket[];
  pvCampus: string;
  pvSelected: string;
  pvPending: boolean;
  pvPage: number;
  onFiltersChange: (f: Filters) => void;
  onClearFilters: () => void;
  onCampusChange: (campus: string) => void;
  onSelectStatus: (status: string, pending?: boolean) => void;
  onPageChange: (p: number) => void;
  onOpenStudent: (studentId: string) => void;
  onOpenCase: (opp: string, draftNote?: string) => void;
  onSetDirectorContact?: (opp: string, value: DirectorContactStatus) => void;
  onNewTicket: (studentId: string) => void;
  onOpenTicket: (ticketId: string) => void;
}) {
  const [pvQuery, setPvQuery] = useState('');
  const [noticeFilter, setNoticeFilter] = useState<NoticeFilter>('all');
  const [contactFilter, setContactFilter] = useState<ContactMatchFilter>('all');

  const activeNoticeFilter: NoticeFilter = pvPending ? 'pending' : noticeFilter;

  const setFollowUpFilter = (next: NoticeFilter) => {
    setNoticeFilter(next);
    if (next === 'pending') {
      onSelectStatus(pvSelected, true);
    } else if (pvPending) {
      onSelectStatus(pvSelected, false);
    } else {
      onPageChange(0);
    }
  };

  const effectiveCampus = role === 'director' ? DIRECTOR_CAMPUS : pvCampus;
  const scoped = rows.filter((r) => !effectiveCampus || r.campus === effectiveCampus);
  const availableCampuses = Array.from(new Set(rows.map((r) => r.campus))).sort((a, b) =>
    a.localeCompare(b, 'es'),
  );

  const countsByStatus = new Map<string, number>();
  for (const r of scoped) {
    const st = getPvStatus(r, pvDemoContact);
    countsByStatus.set(st, (countsByStatus.get(st) || 0) + 1);
  }

  const hasUnclassified = scoped.some(
    (r) => getPvStatus(r, pvDemoContact) === 'Sin clasificar',
  );
  const progressStatuses = [
    'Validado',
    'Admitido',
    'Contactado',
    'Cambio de ciclo',
    'Baja',
    ...(hasUnclassified ? ['Sin clasificar'] : []),
  ];

  const admitted = countsByStatus.get('Admitido') || 0;
  const validated = countsByStatus.get('Validado') || 0;
  const combinedPctNum = scoped.length ? ((admitted + validated) * 100) / scoped.length : 0;
  const admittedPctNum = scoped.length ? (admitted * 100) / scoped.length : 0;
  const contactSummary = computeDirectorContactSummary(scoped, pvDemoContact);
  const dirLocatedPctNum = scoped.length ? (contactSummary.located * 100) / scoped.length : 0;
  const canEditDirectorContact = Boolean(
    onSetDirectorContact && (role === 'director' || role === 'admin' || role === 'supervisor'),
  );

  const actionableTotal = ACTIONABLE_STATUSES.reduce(
    (sum, st) => sum + (countsByStatus.get(st) || 0),
    0,
  );

  const hasActiveNotice = (r: StudentRecord) => isTaskActiveNotice(teamTasks[r.opp]);
  const needsReview = (r: StudentRecord) => isTaskPendingNotice(teamTasks[r.opp]);
  const isResolvedNotice = (r: StudentRecord) => isTaskResolvedNotice(teamTasks[r.opp]);
  const isClosedNotice = (r: StudentRecord) => hasClosedNoticeHistory(teamTasks[r.opp]);

  const notifiedCount = scoped.filter(hasActiveNotice).length;
  const pendingCount = scoped.filter(needsReview).length;
  const resolvedCount = scoped.filter(isResolvedNotice).length;
  const closedCount = scoped.filter(isClosedNotice).length;

  // Index open Banner tickets by opportunity (fallback to matrícula)
  const openBannerByOpp = new Map<string, Ticket>();
  for (const t of tickets) {
    if (!isPendingTicket(t)) continue;
    const key = t.opp || t.student;
    const prev = openBannerByOpp.get(key);
    if (!prev || t.updatedAt > prev.updatedAt) {
      openBannerByOpp.set(key, t);
    }
  }

  const canUseBannerShortcut = role !== 'banner' && role !== 'advisor';

  const qNorm = pvQuery.trim().toLowerCase();
  const selected = scoped.filter((r) => {
    const st = getPvStatus(r, pvDemoContact);
    const matchStatus =
      pvSelected === PV_COMBINED
        ? st === 'Admitido' || st === 'Validado'
        : pvSelected === PV_ACTIONABLE_FILTER
          ? ACTIONABLE_STATUSES.includes(st)
          : !pvSelected || st === pvSelected;
    if (!matchStatus) return false;
    if (activeNoticeFilter === 'any' && !hasActiveNotice(r)) return false;
    if (activeNoticeFilter === 'pending' && !needsReview(r)) return false;
    if (activeNoticeFilter === 'resolved' && !isResolvedNotice(r)) return false;
    if (activeNoticeFilter === 'closed' && !isClosedNotice(r)) return false;
    if (contactFilter !== 'all') {
      const diag = compareDirectorContact(r, pvDemoContact);
      if (contactFilter === 'diff' && diag !== 'Solo Postventa' && diag !== 'Solo Director') {
        return false;
      }
      if (contactFilter === 'only_pv' && diag !== 'Solo Postventa') return false;
      if (contactFilter === 'only_dir' && diag !== 'Solo Director') return false;
      if (contactFilter === 'pending_dir' && diag !== 'Pendiente Director') return false;
      if (contactFilter === 'matched' && diag !== 'Coincide') return false;
    }
    if (qNorm) {
      const task = teamTasks[r.opp];
      const openTicket = openBannerByOpp.get(r.opp) || openBannerByOpp.get(r.id);
      const dirC = getDirectorContact(r);
      // Director never searches by advisor identity
      return [r.name, r.id, r.opp, r.program, r.turn, st, dirC, task?.folio, openTicket?.id].some(
        (v) => String(v || '').toLowerCase().includes(qNorm),
      );
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(selected.length / 12));
  const safePage = Math.min(pvPage, totalPages - 1);
  const pageSlice = selected.slice(safePage * 12, safePage * 12 + 12);

  const renderStatusCard = (st: string, variant: 'action' | 'progress') => {
    const count = countsByStatus.get(st) || 0;
    const active = pvSelected === st && activeNoticeFilter === 'all';
    const isZero = count === 0 && !active;
    const tone = PV_TONE_STYLES[st] || {
      border: 'hover:border-[#64748b]',
      bg: 'bg-white',
      dot: 'bg-[#64748b]',
      active: 'border-[#64748b] bg-[#f4f6f8]',
      badge: 'bg-[#edf2f7] text-[#46586a]',
    };
    return (
      <button
        key={st}
        type="button"
        aria-pressed={active}
        onClick={() => {
          setNoticeFilter('all');
          onSelectStatus(active ? '' : st, false);
        }}
        className={`flex min-w-0 flex-col justify-between gap-1 rounded-[9px] border px-3 py-2 text-left transition-colors ${
          active
            ? `${tone.active} ring-1 ring-inset ring-current/15`
            : isZero
              ? 'border-[#edf1f5] bg-[#fafcfe] hover:border-[#d5dfe9] hover:bg-white'
              : variant === 'action'
                ? `border-[#e2e9f0] bg-white ${tone.border}`
                : `border-[#e2e9f0] bg-white ${tone.border}`
        }`}
      >
        <span
          className={`truncate text-[11.5px] font-semibold ${
            isZero ? 'text-[#8a9bae]' : 'text-[#46586a]'
          }`}
          title={st}
        >
          {st}
        </span>
        <div className="flex items-baseline justify-between gap-1.5">
          <strong
            className={`text-[18px] font-extrabold leading-tight tabular-nums ${
              isZero
                ? 'font-semibold text-[#9aa9b9]'
                : variant === 'action'
                  ? 'text-[#92600d]'
                  : st === 'Admitido'
                    ? 'text-[#13705c]'
                    : st === 'Validado'
                      ? 'text-[#245ea5]'
                      : 'text-[#13283d]'
            }`}
          >
            {fmt(count)}
          </strong>
          <span
            className={`text-[11px] tabular-nums ${
              isZero ? 'text-[#b0bcc9]' : 'text-[#66788a]'
            }`}
          >
            {pct(count, scoped.length)}
          </span>
        </div>
      </button>
    );
  };

  const statusTitle =
    pvSelected === PV_ACTIONABLE_FILTER
      ? 'Casos que requieren seguimiento'
      : pvSelected || 'Todos los alumnos';

  const contactTitleSuffix =
    contactFilter === 'diff'
      ? ' · Diferencias PV vs. Director'
      : contactFilter === 'only_pv'
        ? ' · Solo Postventa localizó'
        : contactFilter === 'only_dir'
          ? ' · Solo Director localizó'
          : contactFilter === 'pending_dir'
            ? ' · Pendiente de captura Director'
            : contactFilter === 'matched'
              ? ' · Contacto coincide'
              : '';

  const listTitle =
    (activeNoticeFilter === 'pending'
      ? pvSelected
        ? `${statusTitle} · Avisos pendientes`
        : 'Avisos pendientes de Postventa'
      : activeNoticeFilter === 'any'
        ? pvSelected
          ? `${statusTitle} · Avisados a Postventa (activos)`
          : 'Avisados a Postventa (activos)'
        : activeNoticeFilter === 'resolved'
          ? pvSelected
            ? `${statusTitle} · Avisos resueltos (por cerrar)`
            : 'Avisos resueltos por Postventa'
          : activeNoticeFilter === 'closed'
            ? pvSelected
              ? `${statusTitle} · Histórico de avisos cerrados`
              : 'Histórico de avisos cerrados'
            : statusTitle) + contactTitleSuffix;

  const hasActiveFilter = Boolean(
    pvSelected || activeNoticeFilter !== 'all' || contactFilter !== 'all' || qNorm,
  );

  return (
    <div>
      <PageHeader
        title="Avance postventa"
        subtitle={`${effectiveCampus || 'Todos los campus'} · Seguimiento de admisión, avisos a Postventa y acceso a Banner`}
        actions={
          role !== 'director' ? (
            <label className="flex items-center gap-2 text-[12px] font-semibold text-[#5f7286]">
              <span>Campus</span>
              <select
                value={pvCampus}
                onChange={(e) => {
                  onCampusChange(e.target.value);
                  onPageChange(0);
                }}
                className="rounded-[7px] border border-[#d8e1e9] bg-white px-2.5 py-1.5 text-[13px] font-medium text-[#13283d]"
              >
                <option value="">Todos los campus</option>
                {availableCampuses.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          ) : undefined
        }
      />

      <FilterDrawer
        role={role}
        filters={filters}
        campuses={campuses}
        onChange={onFiltersChange}
        onClearAll={onClearFilters}
      />

      {/* 1. Balanced 2-Column Executive Summary: Avance de admisión + Estatus de Postventa */}
      <div className="mb-4 grid grid-cols-1 items-stretch gap-3.5 xl:grid-cols-[340px_1fr]">
        {/* Left column: Compact, well-proportioned Admission progress card */}
        <section
          aria-label="Avance de admisión"
          className="flex flex-col justify-between rounded-[12px] border border-[#e2e9f0] bg-white p-4 shadow-[0_2px_10px_rgba(19,40,61,0.04)]"
        >
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="m-0 text-[14.5px] font-bold text-[#13283d]">Avance de admisión</h2>
            <span className="text-[11.5px] font-medium tabular-nums text-[#5f7286]">
              {fmt(scoped.length)} NI
            </span>
          </div>

          <div className="grid flex-1 grid-rows-2 gap-2.5">
            <button
              type="button"
              aria-pressed={pvSelected === PV_COMBINED && activeNoticeFilter === 'all'}
              onClick={() => {
                setNoticeFilter('all');
                onSelectStatus(pvSelected === PV_COMBINED ? '' : PV_COMBINED, false);
              }}
              className={`flex flex-col justify-center gap-2 rounded-[9px] border px-3.5 py-3 text-left transition-colors ${
                pvSelected === PV_COMBINED && activeNoticeFilter === 'all'
                  ? 'border-[#245ea5] bg-[#eff5fd] ring-1 ring-inset ring-[#245ea5]/20'
                  : 'border-[#e4ebf3] bg-[#f8fbff] hover:border-[#9ebde5]'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-[#13283d]">{PV_COMBINED}</span>
                <strong className="text-[22px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[#245ea5]">
                  {pct(admitted + validated, scoped.length)}
                </strong>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#dce7f5]">
                <div
                  className="h-full rounded-full bg-[#245ea5] transition-all"
                  style={{ width: `${Math.min(100, combinedPctNum)}%` }}
                />
              </div>
              <small className="text-[11.5px] tabular-nums text-[#5f7286]">
                {fmt(validated)} validados + {fmt(admitted)} admitidos
              </small>
            </button>

            <button
              type="button"
              aria-pressed={pvSelected === 'Admitido' && activeNoticeFilter === 'all'}
              onClick={() => {
                setNoticeFilter('all');
                onSelectStatus(pvSelected === 'Admitido' ? '' : 'Admitido', false);
              }}
              className={`flex flex-col justify-center gap-2 rounded-[9px] border px-3.5 py-3 text-left transition-colors ${
                pvSelected === 'Admitido' && activeNoticeFilter === 'all'
                  ? 'border-[#13705c] bg-[#eff8f4] ring-1 ring-inset ring-[#13705c]/20'
                  : 'border-[#e2eee8] bg-[#f7fcf9] hover:border-[#8cc7b4]'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-[#13283d]">
                  Avance de admitidos
                </span>
                <strong className="text-[22px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[#13705c]">
                  {pct(admitted, scoped.length)}
                </strong>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#d8ede4]">
                <div
                  className="h-full rounded-full bg-[#13705c] transition-all"
                  style={{ width: `${Math.min(100, admittedPctNum)}%` }}
                />
              </div>
              <small className="text-[11.5px] tabular-nums text-[#5f7286]">
                {fmt(admitted)} de {fmt(scoped.length)} alumnos
              </small>
            </button>
          </div>

          <div className="mt-3 border-t border-[#edf1f5] pt-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[12px] font-semibold text-[#13283d]">
                Localizados por Director
              </span>
              <strong className="text-[15px] font-extrabold tabular-nums text-[#13283d]">
                {pct(contactSummary.located, scoped.length)}
              </strong>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e6edf5]">
              <div
                className="h-full rounded-full bg-[#1764ce] transition-all"
                style={{ width: `${Math.min(100, dirLocatedPctNum)}%` }}
              />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[11.5px] tabular-nums text-[#5f7286]">
              <span>
                {fmt(contactSummary.located)} de {fmt(scoped.length)} · {fmt(contactSummary.pending)} pend.
              </span>
              <button
                type="button"
                aria-pressed={contactFilter === 'diff'}
                onClick={() => {
                  const next = contactFilter === 'diff' ? 'all' : 'diff';
                  setContactFilter(next);
                  setNoticeFilter('all');
                  onSelectStatus('', false);
                  onPageChange(0);
                }}
                className={`font-semibold hover:underline ${
                  contactSummary.differences > 0 ? 'text-[#b56d12]' : 'text-[#13705c]'
                }`}
              >
                {contactSummary.differences > 0
                  ? `${fmt(contactSummary.differences)} diferencias PV vs. Dir.`
                  : 'Sin diferencias'}
              </button>
            </div>
          </div>
        </section>

        {/* Right column: Full-width balanced Postventa status grid */}
        <section
          aria-label="Estatus de Postventa"
          className="flex flex-col justify-between rounded-[12px] border border-[#e2e9f0] bg-white p-4 shadow-[0_2px_10px_rgba(19,40,61,0.04)]"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="m-0 text-[14.5px] font-bold text-[#13283d]">Estatus de Postventa</h2>
              <p className="m-0 text-[12px] text-[#5f7286]">
                Pulsa cualquier estatus para filtrar la lista inferior.
              </p>
            </div>
            {actionableTotal > 0 && (
              <Button
                size="sm"
                variant={
                  pvSelected === PV_ACTIONABLE_FILTER && activeNoticeFilter === 'all'
                    ? 'primary'
                    : 'default'
                }
                onClick={() => {
                  setNoticeFilter('all');
                  onSelectStatus(
                    pvSelected === PV_ACTIONABLE_FILTER ? '' : PV_ACTIONABLE_FILTER,
                    false,
                  );
                }}
              >
                Requieren seguimiento · {fmt(actionableTotal)}
              </Button>
            )}
          </div>

          <div className="space-y-2.5">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#92600d]">
                  Requieren seguimiento ({fmt(actionableTotal)})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {ACTIONABLE_STATUSES.map((st) => renderStatusCard(st, 'action'))}
              </div>
            </div>

            <div className="border-t border-[#edf1f5] pt-2.5">
              <div className="mb-1.5">
                <span className="text-[11px] font-semibold text-[#5f7286]">Avance y cierre</span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {progressStatuses.map((st) => renderStatusCard(st, 'progress'))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 3. Searchable & Actionable Case List */}
      <Panel
        id="pv-list"
        title={listTitle}
        subtitle={`${
          hasActiveFilter || selected.length !== scoped.length
            ? `Mostrando ${fmt(selected.length)} de ${fmt(scoped.length)} ${scoped.length === 1 ? 'alumno' : 'alumnos'}`
            : `${fmt(selected.length)} ${selected.length === 1 ? 'caso' : 'casos'}`
        }${qNorm ? ` · búsqueda "${pvQuery.trim()}"` : ''}`}
        action={
          hasActiveFilter ? (
            <Button
              size="sm"
              onClick={() => {
                setPvQuery('');
                setNoticeFilter('all');
                setContactFilter('all');
                onSelectStatus('', false);
              }}
            >
              Limpiar filtros
            </Button>
          ) : undefined
        }
      >
        {/* Follow-up filter bar + Search */}
        <div className="mb-3.5 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="group"
            aria-label="Seguimiento de avisos a Postventa"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                {
                  id: 'all' as const,
                  label: 'Todos',
                  count: scoped.length,
                  dot: '',
                },
                {
                  id: 'any' as const,
                  label: 'Avisados a Postventa',
                  count: notifiedCount,
                  dot: notifiedCount > 0 ? 'bg-[#1764ce]' : '',
                },
                {
                  id: 'pending' as const,
                  label: 'Pendientes',
                  count: pendingCount,
                  dot: pendingCount > 0 ? 'bg-[#d97706]' : '',
                },
                {
                  id: 'resolved' as const,
                  label: 'Resueltos',
                  count: resolvedCount,
                  dot: resolvedCount > 0 ? 'bg-[#13705c]' : '',
                },
                {
                  id: 'closed' as const,
                  label: 'Histórico cerrados',
                  count: closedCount,
                  dot: '',
                  archived: true,
                },
              ]
            ).map((opt) => {
              const active = activeNoticeFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFollowUpFilter(opt.id)}
                  className={`inline-flex items-center gap-1.5 rounded-[7px] border px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
                    active
                      ? 'border-[#1764ce] bg-[#eff5fd] text-[#1055b7]'
                      : 'border-[#d8e1e9] bg-white text-[#46586a] hover:border-[#b7c7d9] hover:text-[#13283d]'
                  }`}
                >
                  {'archived' in opt && opt.archived ? (
                    <Archive className="h-3.5 w-3.5 text-[#5f7286]" />
                  ) : opt.dot ? (
                    <span className={`inline-block h-1.5 w-1.5 rounded-full ${opt.dot}`} />
                  ) : null}
                  <span>{opt.label}</span>
                  <span
                    className={`rounded-[4px] px-1.5 py-[1px] text-[11px] tabular-nums ${
                      active
                        ? 'bg-[#dbeafe] text-[#1055b7]'
                        : 'bg-[#f1f5f9] text-[#52657b]'
                    }`}
                  >
                    {fmt(opt.count)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:w-auto">
            <select
              aria-label="Conciliación de contacto Postventa vs Director"
              value={contactFilter}
              onChange={(e) => {
                setContactFilter(e.target.value as ContactMatchFilter);
                onPageChange(0);
              }}
              className={`rounded-[8px] border px-2.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
                contactFilter !== 'all'
                  ? 'border-[#1764ce] bg-[#eff5fd] text-[#1055b7]'
                  : 'border-[#d8e1e9] bg-white text-[#355575]'
              }`}
            >
              <option value="all">Contacto Dir.: Todos ({fmt(scoped.length)})</option>
              <option value="diff">
                Diferencias PV vs. Dir. ({fmt(contactSummary.differences)})
              </option>
              <option value="only_pv">
                Solo Postventa localizó ({fmt(contactSummary.onlyPostventa)})
              </option>
              <option value="only_dir">
                Solo Director localizó ({fmt(contactSummary.onlyDirector)})
              </option>
              <option value="pending_dir">
                Pendiente Director ({fmt(contactSummary.pending)})
              </option>
              <option value="matched">Coinciden ({fmt(contactSummary.matched)})</option>
            </select>

            <div className="relative w-full sm:w-[250px]">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7a8fa6]" />
              <input
                type="text"
                value={pvQuery}
                onChange={(e) => {
                  setPvQuery(e.target.value);
                  onPageChange(0);
                }}
                placeholder="Buscar matrícula, nombre o folio…"
                aria-label="Buscar alumno en Avance postventa"
                className="w-full rounded-[8px] border border-[#d8e1e9] bg-white py-1.5 pr-8 pl-9 text-[12.5px] text-[#13283d]"
              />
              {pvQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setPvQuery('');
                    onPageChange(0);
                  }}
                  aria-label="Limpiar búsqueda"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-[#5f7286] hover:bg-[#edf2f7]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {pageSlice.length > 0 ? (
          <>
            <div className="utc-scroll overflow-x-auto">
              <table className="w-full border-collapse text-[12.5px]">
                <thead>
                  <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left whitespace-nowrap">
                      Alumno / Matrícula
                    </th>
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left whitespace-nowrap">
                      Programa / Turno
                    </th>
                    {role !== 'director' && (
                      <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left whitespace-nowrap">
                        Campus
                      </th>
                    )}
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left whitespace-nowrap">
                      Estatus Postventa
                    </th>
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left whitespace-nowrap">
                      Contacto Director
                    </th>
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left whitespace-nowrap">
                      Seguimiento
                    </th>
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right whitespace-nowrap">
                      Acción
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageSlice.map((r) => {
                    const task = teamTasks[r.opp];
                    const isClosed = isTaskClosed(task);
                    const isActive = isTaskActiveNotice(task);
                    const pvSt = getPvStatus(r, pvDemoContact);
                    const dirContact = getDirectorContact(r);
                    const contactDiag = compareDirectorContact(r, pvDemoContact);
                    const isSoloPv = contactDiag === 'Solo Postventa';
                    const isSoloDir = contactDiag === 'Solo Director';
                    const draftHint =
                      !isActive && (isSoloPv || isSoloDir)
                        ? suggestedReconcileMessage(contactDiag, pvSt)
                        : undefined;
                    const tone = PV_TONE_STYLES[pvSt];
                    const hasReply = Boolean(
                      isActive &&
                        task?.history.some(
                          (h) =>
                            h.kind === 'Respuesta de Postventa' || h.kind === 'Respuesta a campus',
                        ),
                    );
                    const actionLabel =
                      role === 'director'
                        ? isClosed
                          ? activeNoticeFilter === 'closed'
                            ? 'Ver historial'
                            : 'Avisar / historial'
                          : hasReply
                            ? 'Ver respuesta'
                            : isActive
                              ? 'Ver seguimiento'
                              : isSoloPv
                                ? 'Empatar'
                                : 'Avisar a Postventa'
                        : isClosed
                          ? 'Ver historial'
                          : isActive
                            ? 'Ver seguimiento'
                            : 'Ver caso';

                    const openTicket = openBannerByOpp.get(r.opp) || openBannerByOpp.get(r.id);
                    const deliveryLabel = isActive && task
                      ? task.deliveryConfirmed && task.deliveryMode === 'remote'
                        ? 'Recibido por Postventa'
                        : 'Guardado en este navegador'
                      : '';

                    return (
                      <tr key={r.opp} className="hover:bg-[#f7faff]">
                        <td className="border-b border-[#edf1f5] px-3 py-2.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenStudent(r.opp)}
                            className="text-left group"
                          >
                            <div className="font-semibold text-[#1764ce] group-hover:underline">
                              {r.name}
                            </div>
                            <div className="font-mono text-[11.5px] text-[#5f7286]">
                              {r.id} ·{' '}
                              <span className="text-[10.5px] text-[#7a8fa6]">{r.opp.slice(-6)}</span>
                            </div>
                          </button>
                        </td>
                        <td className="border-b border-[#edf1f5] px-3 py-2.5 whitespace-nowrap">
                          <div className="font-medium text-[#13283d]">{r.program}</div>
                          <div className="text-[11.5px] text-[#5f7286]">{r.turn}</div>
                        </td>
                        {role !== 'director' && (
                          <td className="border-b border-[#edf1f5] px-3 py-2.5 whitespace-nowrap">
                            {r.campus}
                          </td>
                        )}
                        <td className="border-b border-[#edf1f5] px-3 py-2.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-[5px] px-2 py-[3px] text-[11.5px] font-semibold ${
                              tone?.badge || 'bg-[#edf2f7] text-[#46586a]'
                            }`}
                          >
                            <i
                              className={`inline-block h-1.5 w-1.5 rounded-full ${
                                tone?.dot || 'bg-[#64748b]'
                              }`}
                            />
                            {pvSt}
                          </span>
                        </td>
                        <td className="border-b border-[#edf1f5] px-3 py-2.5 whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            {canEditDirectorContact ? (
                              <div
                                role="group"
                                aria-label={`Contacto Director para ${r.name}`}
                                className="inline-flex w-fit items-center rounded-[7px] border border-[#dce4ed] bg-[#f6f8fb] p-0.5"
                              >
                                <button
                                  type="button"
                                  aria-pressed={dirContact === 'Localizado'}
                                  aria-label={`Marcar localizado para ${r.name}`}
                                  onClick={() =>
                                    onSetDirectorContact?.(
                                      r.opp,
                                      dirContact === 'Localizado' ? 'Pendiente' : 'Localizado',
                                    )
                                  }
                                  className={`rounded-[5px] px-2 py-0.5 text-[11.5px] font-semibold transition-colors ${
                                    dirContact === 'Localizado'
                                      ? 'bg-[#13705c] text-white'
                                      : 'text-[#52657b] hover:text-[#13283d]'
                                  }`}
                                >
                                  Sí
                                </button>
                                <button
                                  type="button"
                                  aria-pressed={dirContact === 'No localizado'}
                                  aria-label={`Marcar no localizado para ${r.name}`}
                                  onClick={() =>
                                    onSetDirectorContact?.(
                                      r.opp,
                                      dirContact === 'No localizado' ? 'Pendiente' : 'No localizado',
                                    )
                                  }
                                  className={`rounded-[5px] px-2 py-0.5 text-[11.5px] font-semibold transition-colors ${
                                    dirContact === 'No localizado'
                                      ? 'bg-[#a82c3c] text-white'
                                      : 'text-[#52657b] hover:text-[#13283d]'
                                  }`}
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <span
                                className={`text-[12px] font-semibold ${
                                  dirContact === 'Localizado'
                                    ? 'text-[#13705c]'
                                    : dirContact === 'No localizado'
                                      ? 'text-[#a82c3c]'
                                      : 'text-[#66788a]'
                                }`}
                              >
                                {dirContact}
                              </span>
                            )}
                            {isSoloPv && (
                              <span className="text-[10.5px] font-semibold text-[#92600d]">
                                Solo Postventa
                              </span>
                            )}
                            {isSoloDir && (
                              <span className="text-[10.5px] font-semibold text-[#1764ce]">
                                Solo Director
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="border-b border-[#edf1f5] px-3 py-2.5 whitespace-nowrap">
                          {isActive && task ? (
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-[11.5px] font-semibold text-[#1764ce]">
                                  {task.folio}
                                </span>
                                <StatusBadge value={task.state} />
                              </div>
                              <span className="text-[10.5px] text-[#66788a]">{deliveryLabel}</span>
                            </div>
                          ) : isClosed && task ? (
                            activeNoticeFilter === 'closed' ? (
                              <div className="flex flex-col gap-0.5">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-[11.5px] font-semibold text-[#355575]">
                                    {task.folio}
                                  </span>
                                  <StatusBadge value="Cerrada" />
                                </div>
                                <span className="text-[10.5px] text-[#5f7286]">
                                  Cerrado por {visibleClosedBy(task, role)}
                                  {task.closedAt ? ` · ${formatDateMX(task.closedAt)}` : ''}
                                </span>
                              </div>
                            ) : (
                              <div className="flex flex-col gap-0.5">
                                <span className="text-[#66788a]">Sin aviso activo</span>
                                <span className="font-mono text-[10.5px] text-[#7a8fa6]">
                                  Histórico: {task.folio} (cerrada)
                                </span>
                              </div>
                            )
                          ) : (
                            <span className="text-[#66788a]">Sin avisos</span>
                          )}
                        </td>
                        <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant={hasReply || (role === 'director' && !isActive && !isClosed && isSoloPv) ? 'primary' : 'default'}
                              onClick={() => onOpenCase(r.opp, draftHint)}
                            >
                              {role === 'director' ? (
                                isClosed ? (
                                  <Archive className="h-3.5 w-3.5" />
                                ) : isActive ? (
                                  <MessageSquare className="h-3.5 w-3.5" />
                                ) : (
                                  <Send className="h-3.5 w-3.5" />
                                )
                              ) : isClosed ? (
                                <Archive className="h-3.5 w-3.5" />
                              ) : null}
                              {actionLabel}
                            </Button>

                            {canUseBannerShortcut &&
                              (openTicket ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenTicket(openTicket.id)}
                                  title={`Abrir ticket Banner abierto (${openTicket.id} · ${openTicket.status})`}
                                  className="inline-flex min-w-[96px] items-center justify-center gap-1 rounded-[7px] border border-[#e7cfa0] bg-[#fff8ec] px-2 py-1.5 text-[11.5px] font-semibold text-[#92600d] transition-colors hover:border-[#d4a54c] hover:bg-[#ffefc9]"
                                >
                                  <TicketIcon className="h-3.5 w-3.5 shrink-0" />
                                  <span className="font-mono">{openTicket.id}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onNewTicket(r.opp)}
                                  title={`Crear ticket Banner para ${r.id}`}
                                  className="inline-flex min-w-[96px] items-center justify-center gap-1 rounded-[7px] border border-transparent bg-[#f4f7fa] px-2 py-1.5 text-[11.5px] font-medium text-[#52657b] transition-colors hover:border-[#d8e1e9] hover:bg-white hover:text-[#13283d]"
                                >
                                  <TicketIcon className="h-3.5 w-3.5 shrink-0 text-[#66788a]" />
                                  <span>Banner</span>
                                </button>
                              ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#5f7286]">
              <span className="tabular-nums">
                Página {safePage + 1} de {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={safePage === 0}
                  onClick={() => onPageChange(safePage - 1)}
                >
                  Anterior
                </Button>
                <Button
                  size="sm"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => onPageChange(safePage + 1)}
                >
                  Siguiente
                </Button>
              </div>
            </div>
          </>
        ) : (
          <p className="py-6 text-center text-[13px] text-[#5f7286]">
            Sin alumnos para esta selección.
          </p>
        )}
      </Panel>
    </div>
  );
}

const TEAM_STATES: TeamTaskState[] = ['Pendiente', 'En gestión', 'Resuelta'];

export function TeamBoardView({
  role,
  teamAdvisor,
  roster,
  teamUsers = {},
  teams = [],
  teamTasks,
  boardScope,
  boardCampus,
  boardOwner,
  onBoardScopeChange,
  onBoardCampusChange,
  onBoardOwnerChange,
  onManageTeam,
  onSyncNow,
  onOpenTask,
}: {
  role: RoleId;
  teamAdvisor: string;
  roster: string[];
  teamUsers?: Record<string, TeamAdvisor>;
  teams?: TeamGroup[];
  teamTasks: Record<string, TeamTask>;
  boardScope: 'mine' | 'all';
  boardCampus: string;
  boardOwner: string;
  onBoardScopeChange: (scope: 'mine' | 'all') => void;
  onBoardCampusChange: (campus: string) => void;
  onBoardOwnerChange: (owner: string) => void;
  onManageTeam: () => void;
  onSyncNow: () => void;
  onOpenTask: (opp: string) => void;
}) {
  const isSupervisor = role === 'supervisor' || role === 'admin';
  const isTeamLeader = role === 'team_leader';
  const [boardTeamFilter, setBoardTeamFilter] = useState('');
  const [boardTab, setBoardTab] = useState<'active' | 'history'>('active');
  const [historyQuery, setHistoryQuery] = useState('');

  const leaderTeam = isTeamLeader ? teams.find((t) => t.leader === teamAdvisor) : undefined;
  const leaderMembers = isTeamLeader
    ? getTeamMembersForLeader(teamAdvisor, teams, teamUsers).members
    : [];
  const leaderMemberSet = new Set(leaderMembers);

  const allTasks = Object.values(teamTasks);
  const taskCampuses = Array.from(new Set(allTasks.map((t) => t.campus))).sort((a, b) =>
    a.localeCompare(b, 'es'),
  );

  // Determine member set if Supervisor filters by team
  const selectedTeamMembers = boardTeamFilter
    ? new Set(
        Object.values(teamUsers)
          .filter((u) => u.team === boardTeamFilter && u.active !== false)
          .map((u) => u.name),
      )
    : null;

  const visibleTasks = allTasks.filter((t) => {
    if (boardCampus && t.campus !== boardCampus) return false;
    if (role === 'advisor') {
      if (boardScope === 'mine' && t.owner !== teamAdvisor) return false;
      return true;
    }
    if (isTeamLeader) {
      if (!leaderMemberSet.has(t.owner)) return false;
      if (boardOwner && t.owner !== boardOwner) return false;
      return true;
    }
    if (selectedTeamMembers && !selectedTeamMembers.has(t.owner)) return false;
    if (boardOwner && (t.owner || 'Sin asignar') !== boardOwner) return false;
    return true;
  });

  const activeTasks = visibleTasks.filter((t) => !isTaskClosed(t));
  const closedTasks = visibleTasks
    .filter((t) => isTaskClosed(t))
    .sort((a, b) => (b.closedAt || '').localeCompare(a.closedAt || ''));

  const hQuery = historyQuery.trim().toLowerCase();
  const filteredClosedTasks = hQuery
    ? closedTasks.filter((t) =>
        [t.folio, t.name, t.student, t.campus, t.owner, t.closedBy, t.closeReason]
          .some((v) => String(v || '').toLowerCase().includes(hQuery)),
      )
    : closedTasks;

  const unassignedCount = allTasks.filter((t) => !t.owner && isTaskPendingNotice(t)).length;
  const pendingTotal = activeTasks.filter((t) => isTaskPendingNotice(t)).length;

  const ownerOptions = isTeamLeader ? leaderMembers : roster;

  return (
    <div>
      <PageHeader
        title="Tablero de Postventa"
        subtitle={
          isSupervisor
            ? 'Concentrador global · gestión de equipos, avisos activos e histórico de cierres'
            : isTeamLeader
              ? `Supervisión de equipo · ${leaderTeam?.name || 'Mi equipo'} (${teamAdvisor}) · reasignación acotada a tu equipo`
              : `Bandeja de asesor · ${teamAdvisor} · priorizada por antigüedad y respuesta a campus`
        }
        actions={
          <>
            {isSupervisor && (
              <Button variant="primary" onClick={onManageTeam}>
                <UserPlus className="h-4 w-4" /> Usuarios y equipos
              </Button>
            )}
            <Button onClick={onSyncNow}>
              <RefreshCw className="h-4 w-4" /> Actualizar
            </Button>
          </>
        }
      />

      {/* Supervisor Global Unassigned Alert / Quick KPI Strip */}
      {isSupervisor && (
        <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => {
              setBoardTab('active');
              onBoardOwnerChange(boardOwner === 'Sin asignar' ? '' : 'Sin asignar');
            }}
            className={`flex items-center justify-between rounded-[10px] border p-3.5 text-left transition-colors ${
              boardOwner === 'Sin asignar'
                ? 'border-[#b56d12] bg-[#fff8ec]'
                : 'border-[#e2e9f0] bg-white hover:border-[#d5a95d]'
            }`}
          >
            <div>
              <span className="block text-[11px] font-semibold text-[#5f7286]">
                Cola sin asignar (asesor no registrado)
              </span>
              <strong className="mt-0.5 block text-[22px] font-extrabold tabular-nums text-[#b56d12]">
                {fmt(unassignedCount)}
              </strong>
            </div>
            <span className="rounded-[5px] bg-[#fff4dd] px-2 py-1 text-[11px] font-bold text-[#92600d]">
              {boardOwner === 'Sin asignar' ? 'Viendo cola' : 'Filtrar cola'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setBoardTab('active')}
            className={`flex items-center justify-between rounded-[10px] border p-3.5 text-left transition-colors ${
              boardTab === 'active'
                ? 'border-[#1764ce] bg-[#f6faff]'
                : 'border-[#e2e9f0] bg-white hover:border-[#9ebde5]'
            }`}
          >
            <div>
              <span className="block text-[11px] font-semibold text-[#5f7286]">
                Avisos abiertos en tablero
              </span>
              <strong className="mt-0.5 block text-[22px] font-extrabold tabular-nums text-[#1764ce]">
                {fmt(pendingTotal)}
              </strong>
            </div>
            <span className="text-[11.5px] text-[#5f7286]">
              {fmt(activeTasks.length)} activos · {fmt(closedTasks.length)} cerrados
            </span>
          </button>

          <button
            type="button"
            onClick={() => setBoardTab(boardTab === 'history' ? 'active' : 'history')}
            className={`flex items-center justify-between rounded-[10px] border p-3.5 text-left transition-colors ${
              boardTab === 'history'
                ? 'border-[#355575] bg-[#f4f7fa]'
                : 'border-[#e2e9f0] bg-white hover:border-[#9ebde5]'
            }`}
          >
            <div>
              <span className="block text-[11px] font-semibold text-[#5f7286]">
                Histórico de avisos cerrados
              </span>
              <strong className="mt-0.5 block text-[22px] font-extrabold tabular-nums text-[#355575]">
                {fmt(closedTasks.length)}
              </strong>
            </div>
            <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#e8eff6] px-2 py-1 text-[11px] font-bold text-[#355575]">
              <Archive className="h-3.5 w-3.5" />
              {boardTab === 'history' ? 'Viendo histórico' : 'Ver histórico'}
            </span>
          </button>
        </div>
      )}

      {/* Team Leader Workload Breakdown Strip */}
      {isTeamLeader && (
        <Panel
          title={`Carga de trabajo · ${leaderTeam?.name || 'Tu equipo'}`}
          subtitle="Pulsa un asesor para filtrar sus casos; los cerrados pasan al histórico para mantener la carga limpia."
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {leaderMembers.map((member) => {
              const memberTasks = allTasks.filter((t) => t.owner === member);
              const open = memberTasks.filter((t) => isTaskPendingNotice(t)).length;
              const solved = memberTasks.filter((t) => isTaskResolvedNotice(t)).length;
              const closed = memberTasks.filter((t) => isTaskClosed(t)).length;
              const active = boardOwner === member;
              return (
                <button
                  key={member}
                  type="button"
                  onClick={() => onBoardOwnerChange(active ? '' : member)}
                  className={`flex items-center justify-between rounded-[9px] border px-3.5 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-[#1764ce] bg-[#eff5fd]'
                      : 'border-[#e2e9f0] bg-[#fafcfe] hover:border-[#9ebde5] hover:bg-white'
                  }`}
                >
                  <div>
                    <div className="text-[13px] font-bold text-[#13283d]">{member}</div>
                    <div className="text-[11.5px] text-[#5f7286]">
                      {fmt(solved)} resueltas · {fmt(closed)} cerradas
                    </div>
                  </div>
                  <span
                    className={`rounded-[5px] px-2 py-0.5 text-[12px] font-extrabold tabular-nums ${
                      open > 0
                        ? 'bg-[#fff4dd] text-[#92600d]'
                        : 'bg-[#e6f5ef] text-[#12664a]'
                    }`}
                  >
                    {fmt(open)} pend.
                  </span>
                </button>
              );
            })}
          </div>
        </Panel>
      )}

      <Panel
        title="Filtros y vista del tablero"
        subtitle={`${fmt(activeTasks.length)} avisos activos · ${fmt(closedTasks.length)} archivados en histórico`}
        action={
          <div
            role="group"
            aria-label="Cambiar entre tablero activo e histórico de avisos cerrados"
            className="flex items-center gap-1.5"
          >
            <button
              type="button"
              aria-pressed={boardTab === 'active'}
              onClick={() => setBoardTab('active')}
              className={`inline-flex items-center gap-1.5 rounded-[7px] border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                boardTab === 'active'
                  ? 'border-[#1764ce] bg-[#eff5fd] text-[#1055b7]'
                  : 'border-[#d8e1e9] bg-white text-[#46586a] hover:border-[#b7c7d9]'
              }`}
            >
              <span>Tablero activo</span>
              <span className="rounded-[4px] bg-white/80 px-1.5 py-[1px] text-[11px] tabular-nums">
                {fmt(activeTasks.length)}
              </span>
            </button>
            <button
              type="button"
              aria-pressed={boardTab === 'history'}
              onClick={() => setBoardTab('history')}
              className={`inline-flex items-center gap-1.5 rounded-[7px] border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                boardTab === 'history'
                  ? 'border-[#355575] bg-[#eef3f8] text-[#13283d]'
                  : 'border-[#d8e1e9] bg-white text-[#46586a] hover:border-[#b7c7d9]'
              }`}
            >
              <Archive className="h-3.5 w-3.5" />
              <span>Histórico cerrados</span>
              <span className="rounded-[4px] bg-white/80 px-1.5 py-[1px] text-[11px] tabular-nums">
                {fmt(closedTasks.length)}
              </span>
            </button>
          </div>
        }
      >
        <div className="grid max-w-[820px] grid-cols-1 gap-3 sm:grid-cols-3">
          {isSupervisor || isTeamLeader ? (
            <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
              <span>Responsable</span>
              <select
                value={boardOwner}
                onChange={(e) => onBoardOwnerChange(e.target.value)}
                className="rounded-[7px] border border-[#bdcbd8] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
              >
                <option value="">{isTeamLeader ? 'Todo mi equipo' : 'Todos'}</option>
                {isSupervisor && <option value="Sin asignar">Sin asignar</option>}
                {ownerOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
              <span>Vista</span>
              <select
                value={boardScope}
                onChange={(e) => onBoardScopeChange(e.target.value as 'mine' | 'all')}
                className="rounded-[7px] border border-[#bdcbd8] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
              >
                <option value="mine">Mis tareas</option>
                <option value="all">Todo el equipo</option>
              </select>
            </label>
          )}

          {isSupervisor && teams.length > 0 && (
            <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
              <span>Equipo</span>
              <select
                value={boardTeamFilter}
                onChange={(e) => setBoardTeamFilter(e.target.value)}
                className="rounded-[7px] border border-[#bdcbd8] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
              >
                <option value="">Todos los equipos</option>
                {teams.map((tm) => (
                  <option key={tm.id} value={tm.name}>
                    {tm.name} ({tm.leader})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
            <span>Campus</span>
            <select
              value={boardCampus}
              onChange={(e) => onBoardCampusChange(e.target.value)}
              className="rounded-[7px] border border-[#bdcbd8] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
            >
              <option value="">Todos</option>
              {taskCampuses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Panel>

      {boardTab === 'active' ? (
        <div className="grid grid-cols-1 items-start gap-3.5 md:grid-cols-3">
          {TEAM_STATES.map((state) => {
            const group = activeTasks.filter((t) => t.state === state).reverse();
            const dotTone =
              state === 'Resuelta'
                ? 'bg-[#13835c]'
                : state === 'En gestión'
                  ? 'bg-[#b56d12]'
                  : 'bg-[#1764ce]';
            return (
              <section
                key={state}
                className="rounded-[12px] border border-[#e2e9f0] bg-white p-4 shadow-[0_2px_10px_rgba(19,40,61,0.04)]"
              >
                <h2 className="mt-0 mb-3 flex items-center gap-2 text-[15px] font-bold text-[#13283d]">
                  <span className={`inline-block h-2.5 w-2.5 rounded-full ${dotTone}`} />
                  <span>
                    {state} · <span className="tabular-nums">{group.length}</span>
                  </span>
                </h2>
                {group.length > 0 ? (
                  <div className="grid gap-2.5">
                    {group.map((t) => {
                      const firstEventAt = t.history[0]?.at;
                      const age = firstEventAt ? ticketAgeLabel({ createdAt: firstEventAt }) : '';
                      const hasCampusReply = t.history.some(
                        (h) =>
                          h.kind === 'Respuesta a campus' || h.kind === 'Respuesta de Postventa',
                      );
                      const nextAction =
                        t.state === 'Resuelta'
                          ? 'Cerrar aviso para archivar'
                          : !t.owner
                            ? 'Asignar responsable'
                            : !hasCampusReply
                              ? 'Responder al campus'
                              : 'Confirmar cierre';
                      return (
                        <button
                          key={t.opp}
                          type="button"
                          onClick={() => onOpenTask(t.opp)}
                          className="grid w-full gap-1.5 rounded-[9px] border border-[#e2e9f0] bg-[#fcfdff] p-3 text-left transition-colors hover:border-[#86b2e9] hover:bg-[#f6faff]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <small className="font-mono text-[11px] font-semibold text-[#1764ce]">
                              {t.folio} · {t.campus}
                            </small>
                            {age && (
                              <span className="inline-flex items-center gap-1 text-[10.5px] tabular-nums text-[#66788a]">
                                <Clock className="h-3 w-3" /> {age}
                              </span>
                            )}
                          </div>
                          <strong className="text-[13.5px] font-bold text-[#13283d]">
                            {t.name}
                          </strong>
                          <span className="text-[12px] text-[#52657b]">
                            {t.student} ·{' '}
                            <b className={!t.owner ? 'text-[#b56d12]' : 'font-medium'}>
                              {t.owner || 'Sin asignar'}
                            </b>
                          </span>
                          <div className="flex items-center justify-between gap-2 border-t border-[#eef2f6] pt-1.5 text-[11px]">
                            <span className="font-semibold text-[#355575]">
                              Siguiente: {nextAction}
                            </span>
                            <span className="font-mono text-[10px] text-[#7a8fa6]">
                              …{t.opp.slice(-6)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="m-0 py-4 text-[13px] text-[#5f7286]">Sin tareas</p>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <Panel
          title="Histórico de avisos cerrados"
          subtitle="Casos concluidos por Postventa o Dirección de plantel; no suman en indicadores activos pero conservan trazabilidad completa."
          action={
            <div className="relative w-full sm:w-[260px]">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8fa6]" />
              <input
                type="text"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Buscar folio, alumno o motivo…"
                aria-label="Buscar en histórico de avisos cerrados"
                className="w-full rounded-[7px] border border-[#d8e1e9] bg-white py-1.5 pr-7 pl-8 text-[12.5px] text-[#13283d]"
              />
              {historyQuery && (
                <button
                  type="button"
                  onClick={() => setHistoryQuery('')}
                  aria-label="Limpiar búsqueda del histórico"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[#5f7286] hover:bg-[#edf2f7]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          }
        >
          {filteredClosedTasks.length > 0 ? (
            <div className="utc-scroll overflow-x-auto">
              <table className="w-full border-collapse text-[12.5px]">
                <thead>
                  <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left whitespace-nowrap">
                      Folio
                    </th>
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left whitespace-nowrap">
                      Alumno / Campus
                    </th>
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left whitespace-nowrap">
                      Responsable
                    </th>
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left whitespace-nowrap">
                      Cierre
                    </th>
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Motivo</th>
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right whitespace-nowrap">
                      Acción
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredClosedTasks.map((t) => (
                    <tr key={t.opp} className="hover:bg-[#f7faff]">
                      <td className="border-b border-[#edf1f5] px-3 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-[#355575]">{t.folio}</span>
                          <StatusBadge value="Cerrada" />
                        </div>
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-2.5 whitespace-nowrap">
                        <div className="font-semibold text-[#13283d]">{t.name}</div>
                        <div className="text-[11px] text-[#5f7286]">
                          <span className="font-mono">{t.student}</span> · {t.campus}
                        </div>
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-2.5 whitespace-nowrap text-[#355575]">
                        {t.owner || 'Sin asignar'}
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-2.5 whitespace-nowrap">
                        <div className="font-medium text-[#13283d]">
                          {t.closedBy || 'Postventa'}
                        </div>
                        <div className="text-[11px] tabular-nums text-[#5f7286]">
                          {t.closedAt ? formatDateMX(t.closedAt) : '—'}
                        </div>
                      </td>
                      <td
                        className="max-w-[260px] truncate border-b border-[#edf1f5] px-3 py-2.5 text-[#455a70]"
                        title={t.closeReason || ''}
                      >
                        {t.closeReason || 'Cierre registrado'}
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right whitespace-nowrap">
                        <Button size="sm" onClick={() => onOpenTask(t.opp)}>
                          <Archive className="h-3.5 w-3.5" /> Ver historial
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="py-6 text-center text-[13px] text-[#5f7286]">
              Sin avisos cerrados para los filtros actuales.
            </p>
          )}
        </Panel>
      )}
    </div>
  );
}
