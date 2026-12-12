import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Download, Plus, Search, X } from 'lucide-react';
import {
  BarChart,
  CHART_COLORS,
  ChartLegend,
  ColumnChart,
  DonutChart,
} from '../components/Charts.tsx';
import { Modal } from '../components/Modal.tsx';
import {
  Button,
  MetricCard,
  NoticeBox,
  PageHeader,
  Panel,
  SegmentedControl,
  StatusBadge,
} from '../components/ui.tsx';
import {
  fmt,
  getFilteredTickets,
  isPendingTicket,
  isSolvedTicket,
  pct,
  ticketAgeHours,
  ticketAgeLabel,
  ticketResponsibility,
} from '../lib/domain.ts';
import {
  BANNER_AGENTS,
  formatDateMX,
  formatDayMX,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TICKET_TYPES,
} from '../lib/seed.ts';
import type {
  RoleId,
  StudentRecord,
  Ticket,
  TicketFiltersState,
  ZoneName,
} from '../lib/types.ts';

type MultiTicketKey = 'campus' | 'type' | 'state' | 'priority';

const MULTI_META: Record<MultiTicketKey, string> = {
  campus: 'Campus',
  type: 'Tipo de incidencia',
  state: 'Estatus',
  priority: 'Prioridad',
};

function TicketTable({
  tickets,
  role,
  onOpenTicket,
}: {
  tickets: Ticket[];
  role: RoleId;
  onOpenTicket: (id: string) => void;
}) {
  return (
    <div>
      {/* Desktop 6-column table */}
      <div className="utc-scroll hidden overflow-x-auto md:block">
        <table className="w-full min-w-[820px] border-collapse text-[12px]">
          <thead>
            <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
              <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-left">
                Folio / Matrícula
              </th>
              <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-left">
                Motivo / Prioridad
              </th>
              <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-left">
                Estatus / Turno
              </th>
              <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-left">
                Antigüedad / Últ. mov.
              </th>
              <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-left">
                Solicitud / Última retro
              </th>
              <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((t) => {
              const pending = isPendingTicket(t);
              const late = pending && ticketAgeHours(t) >= 48;
              const turn = ticketResponsibility(t);
              return (
                <tr key={t.id} className="align-top hover:bg-[#f7faff]">
                  <td className="border-b border-[#edf1f5] px-2.5 py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenTicket(t.id)}
                      className="font-mono font-bold text-[#1764ce] hover:underline"
                    >
                      {t.id}
                    </button>
                    <div className="font-mono text-[11.5px] text-[#5f7286]">
                      {t.student}
                      {role !== 'director' ? ` · ${t.campus}` : ''}
                    </div>
                  </td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2.5 whitespace-nowrap">
                    <div className="font-medium text-[#13283d]">{t.type}</div>
                    <div
                      className={`text-[11.5px] ${
                        t.priority === 'Crítica'
                          ? 'font-bold text-[#bf3f4a]'
                          : t.priority === 'Alta'
                            ? 'font-semibold text-[#b56d12]'
                            : 'text-[#5f7286]'
                      }`}
                    >
                      Prioridad: {t.priority}
                    </div>
                  </td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2.5 whitespace-nowrap">
                    <StatusBadge value={t.status} />
                    <div className="mt-1 text-[11.5px] text-[#5f7286]">
                      <span
                        className={
                          turn === 'Plantel' && role === 'director'
                            ? 'font-semibold text-[#1055b7]'
                            : ''
                        }
                      >
                        Turno: {turn}
                      </span>
                      {t.assignee && t.assignee !== 'Sin asignar' ? ` · ${t.assignee}` : ''}
                    </div>
                  </td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2.5 whitespace-nowrap tabular-nums">
                    <div
                      className={`font-semibold ${
                        late ? 'text-[#bf3f4a]' : 'text-[#13283d]'
                      }`}
                    >
                      {pending ? `${ticketAgeLabel(t)} abierta` : 'Cerrada'}
                    </div>
                    <div className="text-[11.5px] text-[#5f7286]">
                      {formatDateMX(t.updatedAt)}
                    </div>
                  </td>
                  <td className="min-w-[220px] max-w-[340px] border-b border-[#edf1f5] px-2.5 py-2.5 whitespace-normal">
                    <div className="line-clamp-2">
                      <b className="text-[#13283d]">Solicitud:</b> {t.note}
                    </div>
                    <div className="mt-0.5 line-clamp-2">
                      <b className="text-[#13283d]">Retro:</b>{' '}
                      {t.response || <span className="text-[#5f7286]">Sin respuesta</span>}
                    </div>
                  </td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right whitespace-nowrap">
                    <Button
                      size="sm"
                      variant={
                        (role === 'director' && turn === 'Plantel') ||
                        (role !== 'director' && turn === 'Banner' && late)
                          ? 'primary'
                          : 'default'
                      }
                      onClick={() => onOpenTicket(t.id)}
                    >
                      {role === 'director' && turn === 'Plantel' ? 'Responder' : 'Ver ticket'}
                    </Button>
                  </td>
                </tr>
              );
            })}
            {!tickets.length && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#5f7286]">
                  Sin incidencias en esta vista.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="grid gap-2.5 md:hidden">
        {tickets.map((t) => {
          const pending = isPendingTicket(t);
          const late = pending && ticketAgeHours(t) >= 48;
          const turn = ticketResponsibility(t);
          return (
            <article
              key={t.id}
              className="rounded-[10px] border border-[#e2e9f0] bg-white p-3.5 text-[12.5px]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenTicket(t.id)}
                    className="font-mono text-[13px] font-bold text-[#1764ce] hover:underline"
                  >
                    {t.id}
                  </button>
                  <div className="font-mono text-[11.5px] text-[#5f7286]">
                    {t.student}
                    {role !== 'director' ? ` · ${t.campus}` : ''}
                  </div>
                </div>
                <StatusBadge value={t.status} />
              </div>
              <div className="mt-2 font-semibold text-[#13283d]">
                {t.type}{' '}
                <span className="font-normal text-[#5f7286]">· {t.priority}</span>
              </div>
              <p className="mt-1 mb-0 line-clamp-2 text-[12px] text-[#455a70]">{t.note}</p>
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#edf1f5] pt-2 text-[11.5px] text-[#5f7286]">
                <span className={late ? 'font-semibold text-[#bf3f4a]' : ''}>
                  Turno: {turn} · {pending ? ticketAgeLabel(t) : 'Finalizado'}
                </span>
                <Button size="sm" onClick={() => onOpenTicket(t.id)}>
                  {role === 'director' && turn === 'Plantel' ? 'Responder' : 'Ver ticket'}
                </Button>
              </div>
            </article>
          );
        })}
        {!tickets.length && (
          <div className="py-8 text-center text-[13px] text-[#5f7286]">
            Sin incidencias en esta vista.
          </div>
        )}
      </div>
    </div>
  );
}

type QueueTab = 'all' | 'action' | 'inProgress' | 'resolved';

export function TicketsView({
  role,
  tickets,
  records,
  campuses,
  ticketView,
  tf,
  onViewChange,
  onFiltersChange,
  onResetFilters,
  onNewTicket,
  onOpenTicket,
  onExportTickets,
}: {
  role: RoleId;
  tickets: Ticket[];
  records: StudentRecord[];
  campuses: Array<[string, ZoneName]>;
  ticketView: 'dashboard' | 'queue';
  tf: TicketFiltersState;
  onViewChange: (v: 'dashboard' | 'queue') => void;
  onFiltersChange: (next: TicketFiltersState) => void;
  onResetFilters: () => void;
  onNewTicket: () => void;
  onOpenTicket: (id: string) => void;
  onExportTickets: (filtered: Ticket[]) => void;
}) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [pickerKey, setPickerKey] = useState<MultiTicketKey | null>(null);
  const [draft, setDraft] = useState<string[]>([]);

  // Base tickets for role (before state/area quick tab filters) so tab counts stay accurate
  const baseForCounts = getFilteredTickets(tickets, role, {
    ...tf,
    state: [],
    area: 'Todos',
  });

  const filtered = getFilteredTickets(tickets, role, tf);
  const openTickets = filtered.filter(isPendingTicket);
  const solvedTickets = filtered.filter(isSolvedTicket);
  const respondedCount = filtered.filter((t) => Boolean(t.response)).length;
  const closedCount = filtered.filter((t) => t.status === 'Cerrada').length;
  const lateOpenCount = openTickets.filter((t) => ticketAgeHours(t) >= 48).length;

  const isDirector = role === 'director';
  const myTurnArea = isDirector ? 'Plantel' : 'Banner';
  const myTurnCount = baseForCounts.filter(
    (t) => ticketResponsibility(t) === myTurnArea,
  ).length;
  const inProgressCount = isDirector
    ? baseForCounts.filter((t) => ticketResponsibility(t) === 'Banner').length
    : baseForCounts.filter(isPendingTicket).length;
  const resolvedCount = baseForCounts.filter(isSolvedTicket).length;

  const activeQueueTab: QueueTab =
    tf.area === myTurnArea && tf.state.length === 0
      ? 'action'
      : isDirector && tf.area === 'Banner' && tf.state.length === 0
        ? 'inProgress'
        : !isDirector && tf.state.length === 1 && tf.state[0] === 'Abiertas' && tf.area === 'Todos'
          ? 'inProgress'
          : tf.state.length === 1 && tf.state[0] === 'Solucionadas' && tf.area === 'Todos'
            ? 'resolved'
            : tf.state.length === 0 && tf.area === 'Todos'
              ? 'all'
              : 'all';

  const applyQueueTab = (tab: QueueTab) => {
    if (tab === 'all') {
      onFiltersChange({ ...tf, state: [], area: 'Todos' });
    } else if (tab === 'action') {
      onFiltersChange({ ...tf, state: [], area: myTurnArea });
    } else if (tab === 'inProgress') {
      onFiltersChange(
        isDirector
          ? { ...tf, state: [], area: 'Banner' }
          : { ...tf, state: ['Abiertas'], area: 'Todos' },
      );
    } else {
      onFiltersChange({ ...tf, state: ['Solucionadas'], area: 'Todos' });
    }
  };

  const pickerOptions = (k: MultiTicketKey): string[] => {
    if (k === 'campus') return campuses.map((c) => c[0]).sort((a, b) => a.localeCompare(b, 'es'));
    if (k === 'type') return [...TICKET_TYPES];
    if (k === 'state') return ['Abiertas', 'Solucionadas', 'Sin respuesta', ...TICKET_STATUSES];
    return [...TICKET_PRIORITIES];
  };

  const openPicker = (k: MultiTicketKey) => {
    setPickerKey(k);
    setDraft([...tf[k]]);
  };

  const applyPicker = () => {
    if (!pickerKey) return;
    onFiltersChange({ ...tf, [pickerKey]: draft });
    setPickerKey(null);
  };

  const drill = (patch: Partial<TicketFiltersState>) => {
    onFiltersChange({ ...tf, ...patch });
    onViewChange('queue');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Grouping for dashboard charts
  const campusGroups = Array.from(new Set(filtered.map((t) => t.campus)))
    .map((label) => ({ label, rows: filtered.filter((t) => t.campus === label) }))
    .sort((a, b) => b.rows.length - a.rows.length || a.label.localeCompare(b.label, 'es'));

  const typeGroups = Array.from(new Set(filtered.map((t) => t.type)))
    .map((label) => ({ label, rows: filtered.filter((t) => t.type === label) }))
    .sort((a, b) => b.rows.length - a.rows.length);

  const statusSlices = TICKET_STATUSES.map((label, i) => ({
    label,
    v: filtered.filter((t) => t.status === label).length,
    color: ['#e2a33d', '#2563eb', '#8259ca', '#0f9f89', '#df6672', '#08705e', '#c56a29'][i],
    onClick: () => drill({ state: [label] }),
  }));

  const ageBins = (
    [
      ['0–24 h', 0, 24],
      ['24–48 h', 24, 48],
      ['48–72 h', 48, 72],
      ['≥72 h', 72, Infinity],
    ] as const
  ).map(([label, min, max]) => ({
    label,
    values: [
      openTickets.filter((t) => {
        const h = ticketAgeHours(t);
        return h >= min && h < max;
      }).length,
    ],
  }));

  const trendDates = Array.from(new Set(filtered.map((t) => formatDayMX(t.createdAt))))
    .sort()
    .slice(-14);
  const trendCols = trendDates.map((d) => ({
    label: d.slice(5),
    values: [filtered.filter((t) => formatDayMX(t.createdAt) === d).length],
  }));

  const activeChipCount =
    (role !== 'director' && tf.campus.length ? 1 : 0) +
    (tf.type.length ? 1 : 0) +
    (tf.state.length ? 1 : 0) +
    (tf.priority.length ? 1 : 0) +
    (tf.from ? 1 : 0) +
    (tf.to ? 1 : 0) +
    (tf.owner !== 'Todos' ? 1 : 0) +
    (tf.area !== 'Todos' ? 1 : 0) +
    (tf.query.trim() ? 1 : 0);

  const multiBtn = (k: MultiTicketKey) => {
    const arr = tf[k];
    const txt = arr.length ? (arr.length === 1 ? arr[0] : `${arr.length} seleccionados`) : 'Todos';
    return (
      <div key={k} className="flex min-w-0 flex-col gap-1">
        <label className="text-[10px] font-bold tracking-[0.04em] uppercase text-[#5f7286]">
          {MULTI_META[k]}
        </label>
        <button
          type="button"
          onClick={() => openPicker(k)}
          className={`flex w-full min-w-0 items-center justify-between gap-1.5 rounded-[7px] border px-2.5 py-2 text-left text-[13px] ${
            arr.length
              ? 'border-[#8db9f0] bg-[#f3f8ff] font-semibold text-[#1055b7]'
              : 'border-[#d8e1e9] bg-white text-[#13283d] hover:border-[#1764ce]'
          }`}
        >
          <span className="truncate">{txt}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#5f7286]" />
        </button>
      </div>
    );
  };

  const viewOptions = isDirector
    ? [
        { value: 'queue' as const, label: 'Mis solicitudes' },
        { value: 'dashboard' as const, label: 'Indicadores' },
      ]
    : [
        { value: 'dashboard' as const, label: 'Dashboard de avance' },
        { value: 'queue' as const, label: 'Bandeja de tickets' },
      ];

  return (
    <div>
      <PageHeader
        title={
          role === 'banner'
            ? 'Centro de atención · Banner'
            : isDirector
              ? 'Tickets Banner'
              : 'Centro de incidencias UTC'
        }
        subtitle={
          isDirector
            ? 'Consulta tus solicitudes a Banner, responde observaciones y levanta nuevos folios.'
            : 'Seguimiento de solicitudes, retroalimentación y avance por plantel.'
        }
        actions={
          role !== 'banner' ? (
            <Button variant="primary" onClick={onNewTicket}>
              <Plus className="h-4 w-4" /> Nueva solicitud
            </Button>
          ) : undefined
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          ariaLabel="Vista de incidencias"
          value={ticketView}
          onChange={onViewChange}
          options={viewOptions}
        />
      </div>

      {/* Collapsible Advanced Filters: shown on Dashboard view (and optional for ops) */}
      {ticketView === 'dashboard' && (
        <div className="mb-4 overflow-hidden rounded-[12px] border border-[#e2e9f0] bg-white shadow-[0_2px_10px_rgba(19,40,61,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <button
              type="button"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((o) => !o)}
              className="flex flex-1 items-center justify-between gap-2 text-left"
            >
              <span>
                <strong className="block text-[13.5px] font-bold text-[#13283d]">
                  Filtros de incidencias
                </strong>
                <small className="block text-[12px] text-[#5f7286]">
                  {isDirector ? 'Campus ECATEPEC · ' : ''}
                  {activeChipCount
                    ? `${activeChipCount} ${activeChipCount === 1 ? 'filtro activo' : 'filtros activos'}`
                    : 'Sin filtros activos'}
                </small>
              </span>
              <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#1764ce]">
                {filtersOpen ? (
                  <>
                    Ocultar filtros <ChevronUp className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    Mostrar filtros <ChevronDown className="h-4 w-4" />
                  </>
                )}
              </span>
            </button>
            {activeChipCount > 0 && (
              <Button size="sm" onClick={onResetFilters}>
                Limpiar filtros
              </Button>
            )}
          </div>

          {filtersOpen && (
            <div className="grid grid-cols-2 gap-2.5 border-t border-[#e2e9f0] p-4 sm:grid-cols-3 lg:grid-cols-4">
              {!isDirector && multiBtn('campus')}
              {multiBtn('type')}
              {multiBtn('state')}
              {multiBtn('priority')}
              <div className="flex min-w-0 flex-col gap-1">
                <label className="text-[10px] font-bold tracking-[0.04em] uppercase text-[#5f7286]">
                  Solicitado desde
                </label>
                <input
                  type="date"
                  value={tf.from}
                  onChange={(e) => onFiltersChange({ ...tf, from: e.target.value })}
                  className="w-full rounded-[7px] border border-[#d8e1e9] bg-white px-2.5 py-2 text-[13px] text-[#13283d]"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <label className="text-[10px] font-bold tracking-[0.04em] uppercase text-[#5f7286]">
                  Solicitado hasta
                </label>
                <input
                  type="date"
                  value={tf.to}
                  onChange={(e) => onFiltersChange({ ...tf, to: e.target.value })}
                  className="w-full rounded-[7px] border border-[#d8e1e9] bg-white px-2.5 py-2 text-[13px] text-[#13283d]"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <label className="text-[10px] font-bold tracking-[0.04em] uppercase text-[#5f7286]">
                  Asignado a
                </label>
                <select
                  value={tf.owner}
                  onChange={(e) => onFiltersChange({ ...tf, owner: e.target.value })}
                  className="w-full rounded-[7px] border border-[#d8e1e9] bg-white px-2.5 py-2 text-[13px] text-[#13283d]"
                >
                  {['Todos', ...BANNER_AGENTS].map((ag) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <label className="text-[10px] font-bold tracking-[0.04em] uppercase text-[#5f7286]">
                  Responsable / antigüedad
                </label>
                <select
                  value={tf.area}
                  onChange={(e) => onFiltersChange({ ...tf, area: e.target.value })}
                  className="w-full rounded-[7px] border border-[#d8e1e9] bg-white px-2.5 py-2 text-[13px] text-[#13283d]"
                >
                  {['Todos', 'Banner', 'Plantel', 'Finalizado', 'Más de 48 h'].map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {ticketView === 'dashboard' ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
            <MetricCard
              label="Solicitudes"
              value={fmt(filtered.length)}
              hint="Universo filtrado"
              onClick={() => drill({ state: [] })}
            />
            <MetricCard
              label="Abiertas"
              value={fmt(openTickets.length)}
              hint="Requieren seguimiento"
              tone="amber"
              onClick={() => drill({ state: ['Abiertas'] })}
            />
            <MetricCard
              label="Solucionadas"
              value={fmt(solvedTickets.length)}
              hint={pct(solvedTickets.length, filtered.length)}
              tone="green"
              onClick={() => drill({ state: ['Solucionadas'] })}
            />
            <MetricCard
              label="Sin respuesta"
              value={fmt(filtered.length - respondedCount)}
              hint="Sin retro operativa"
              tone="red"
              onClick={() => drill({ state: ['Sin respuesta'] })}
            />
            <MetricCard
              label="Cierre efectivo"
              value={pct(closedCount, filtered.length)}
              hint={`${fmt(closedCount)} confirmadas`}
              tone="green"
              onClick={() => drill({ state: ['Cerrada'] })}
            />
            <MetricCard
              label="≥48 horas"
              value={fmt(lateOpenCount)}
              hint="Abiertas"
              tone="red"
              onClick={() => drill({ area: 'Más de 48 h' })}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1fr]">
            <Panel
              title="Incidencias por plantel"
              subtitle="Ranking por volumen · selecciona para abrir folios."
            >
              <ChartLegend
                labels={['Abiertas', 'Solucionadas', 'Rechazadas']}
                colors={['#e2a33d', '#0f9f89', '#df6672']}
              />
              <BarChart
                stack
                rows={campusGroups.map((g) => ({
                  label: g.label,
                  values: [
                    g.rows.filter(isPendingTicket).length,
                    g.rows.filter(isSolvedTicket).length,
                    g.rows.filter((t) => t.status === 'Rechazada').length,
                  ],
                  names: ['Abiertas', 'Solucionadas', 'Rechazadas'],
                  colors: ['#e2a33d', '#0f9f89', '#df6672'],
                  onClick: () => drill({ campus: [g.label] }),
                }))}
              />
            </Panel>

            <Panel
              title="Estatus de tickets"
              subtitle="Selecciona un estado para abrir su bandeja."
            >
              <DonutChart rows={statusSlices} centerLabel="Tickets" />
            </Panel>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1fr]">
            <Panel
              title="Motivos más frecuentes"
              subtitle="Volumen de solicitudes por tipo."
            >
              <BarChart
                rows={typeGroups.map((g) => ({
                  label: g.label,
                  values: [g.rows.length],
                  onClick: () => drill({ type: [g.label] }),
                }))}
              />
            </Panel>

            <Panel
              title="Antigüedad de pendientes"
              subtitle="Horas desde la solicitud · tickets abiertos."
            >
              <ColumnChart rows={ageBins} labels={['Abiertos']} colors={['#e2a33d']} />
            </Panel>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1fr]">
            <Panel
              title="Solicitudes por fecha"
              subtitle="Últimas 14 fechas con solicitudes del universo filtrado."
            >
              <ColumnChart rows={trendCols} labels={['Creadas']} />
            </Panel>

            <Panel
              title="Responsabilidad actual"
              subtitle="Quién debe ejecutar la siguiente acción."
            >
              <DonutChart
                centerLabel="Tickets"
                rows={(['Banner', 'Plantel', 'Finalizado'] as const).map((area, i) => ({
                  label: area,
                  v: filtered.filter((t) => ticketResponsibility(t) === area).length,
                  color: [CHART_COLORS[0], CHART_COLORS[2], CHART_COLORS[1]][i],
                  onClick: () => drill({ area }),
                }))}
              />
            </Panel>
          </div>

          <Panel
            title="Carga por responsable"
            subtitle="Abiertas · selecciona una persona para consultar sus tickets."
          >
            <BarChart
              rows={BANNER_AGENTS.map((agent) => ({
                label: agent,
                values: [
                  openTickets.filter((t) => (t.assignee || 'Sin asignar') === agent).length,
                ],
                onClick: () => drill({ owner: agent, state: ['Abiertas'] }),
              }))}
            />
          </Panel>

          <details className="mb-4 rounded-[12px] border border-[#e2e9f0] bg-white p-4 sm:p-5 shadow-[0_2px_10px_rgba(19,40,61,0.04)]">
            <summary className="flex cursor-pointer items-center justify-between gap-2 font-bold text-[#13283d]">
              <span>Detalle de avance por campus y tasas</span>
              <span className="text-[12px] font-semibold text-[#1764ce]">Ver detalle</span>
            </summary>
            <div className="mt-4">
              <div className="utc-scroll overflow-x-auto">
                <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
                  <thead>
                    <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                      <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Campus</th>
                      <th className="border-b border-[#edf1f5] px-3 py-2 text-right">Total</th>
                      <th className="border-b border-[#edf1f5] px-3 py-2 text-right">Abiertas</th>
                      <th className="border-b border-[#edf1f5] px-3 py-2 text-right">Solucionadas</th>
                      <th className="border-b border-[#edf1f5] px-3 py-2 text-right">Avance</th>
                      <th className="border-b border-[#edf1f5] px-3 py-2 text-right">
                        Tickets / 100 NI
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {campusGroups.map((g) => {
                      const base = records.filter(
                        (r) => r.campus === g.label && !r.absent && !r.recompra,
                      ).length;
                      const sol = g.rows.filter(isSolvedTicket).length;
                      return (
                        <tr key={g.label} className="hover:bg-[#f7faff]">
                          <td className="border-b border-[#edf1f5] px-3 py-2">
                            <button
                              type="button"
                              onClick={() => drill({ campus: [g.label] })}
                              className="font-semibold text-[#1764ce] hover:underline"
                            >
                              {g.label}
                            </button>
                          </td>
                          <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums">
                            {g.rows.length}
                          </td>
                          <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums">
                            {g.rows.filter(isPendingTicket).length}
                          </td>
                          <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums">
                            {sol}
                          </td>
                          <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums">
                            {pct(sol, g.rows.length)}
                          </td>
                          <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums">
                            {base ? ((100 * g.rows.length) / base).toFixed(1) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 mb-0 text-[12px] text-[#5f7286]">
                Denominador: NI vigente por campus (todos los periodos de la demo).
              </p>
            </div>
          </details>

          <Panel
            title="Pendientes más antiguos"
            subtitle="Prioridad para revisión."
            action={
              <Button size="sm" onClick={() => drill({ state: ['Abiertas'] })}>
                Ver todas las abiertas
              </Button>
            }
          >
            <TicketTable
              role={role}
              tickets={[...openTickets]
                .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
                .slice(0, 5)}
              onOpenTicket={onOpenTicket}
            />
          </Panel>

          <NoticeBox>
            Atención: {pct(respondedCount, filtered.length)} con respuesta · Solución:{' '}
            {pct(solvedTickets.length, filtered.length)} · Cierre:{' '}
            {pct(closedCount, filtered.length)}.
          </NoticeBox>
        </>
      ) : (
        <>
          {/* 4 Compact KPI Cards right above the queue */}
          <div className="mb-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <MetricCard
              label={isDirector ? 'Total de solicitudes' : 'Total en bandeja'}
              value={fmt(baseForCounts.length)}
              hint="Folios registrados"
              onClick={() => applyQueueTab('all')}
            />
            <MetricCard
              label={isDirector ? 'Requieren mi acción' : 'Turno Banner'}
              value={fmt(myTurnCount)}
              hint={isDirector ? 'Con respuesta o cierre pendiente' : 'Por atender en Banner'}
              tone={myTurnCount > 0 ? 'blue' : 'default'}
              onClick={() => applyQueueTab('action')}
            />
            <MetricCard
              label={isDirector ? 'En proceso Banner' : 'Abiertas totales'}
              value={fmt(inProgressCount)}
              hint={isDirector ? 'En revisión del equipo Banner' : `${fmt(lateOpenCount)} con ≥48 h`}
              tone={inProgressCount > 0 ? 'amber' : 'default'}
              onClick={() => applyQueueTab('inProgress')}
            />
            <MetricCard
              label="Resueltas / cerradas"
              value={fmt(resolvedCount)}
              hint={pct(resolvedCount, baseForCounts.length)}
              tone="green"
              onClick={() => applyQueueTab('resolved')}
            />
          </div>

          <Panel
            title={isDirector ? 'Mis solicitudes a Banner' : 'Bandeja de tickets'}
            subtitle={`${fmt(filtered.length)} ${filtered.length === 1 ? 'folio' : 'folios'} en la selección`}
            action={
              <Button size="sm" onClick={() => onExportTickets(filtered)}>
                <Download className="h-3.5 w-3.5" /> Exportar CSV
              </Button>
            }
          >
            {/* Inline single-row filter toolbar (no popup modals required) */}
            <div className="mb-3.5 flex flex-col gap-2.5 rounded-[10px] border border-[#e6edf4] bg-[#f8fafd] p-2.5">
              <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
                <div className="relative min-w-[220px] flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7a8fa6]" />
                  <input
                    type="text"
                    value={tf.query}
                    onChange={(e) => onFiltersChange({ ...tf, query: e.target.value })}
                    placeholder="Buscar folio, matrícula, motivo o comentario…"
                    aria-label="Buscar tickets Banner"
                    className="w-full rounded-[8px] border border-[#d8e1e9] bg-white py-1.5 pr-8 pl-9 text-[13px] text-[#13283d] placeholder:text-[#7a8fa6]"
                  />
                  {tf.query && (
                    <button
                      type="button"
                      aria-label="Limpiar búsqueda"
                      onClick={() => onFiltersChange({ ...tf, query: '' })}
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-[#5f7286] hover:bg-[#edf2f7]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Segmented Turn/Status Quick Tabs */}
                <div
                  role="group"
                  aria-label="Filtro rápido de estatus de tickets"
                  className="inline-flex flex-wrap items-center gap-0.5 rounded-[8px] bg-[#eaf0f6] p-0.5"
                >
                  {(
                    [
                      { id: 'all' as const, label: 'Todos', count: baseForCounts.length },
                      {
                        id: 'action' as const,
                        label: isDirector ? 'Requieren acción' : 'Turno Banner',
                        count: myTurnCount,
                      },
                      {
                        id: 'inProgress' as const,
                        label: isDirector ? 'En Banner' : 'Abiertas',
                        count: inProgressCount,
                      },
                      { id: 'resolved' as const, label: 'Resueltos', count: resolvedCount },
                    ]
                  ).map((opt) => {
                    const on = activeQueueTab === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => applyQueueTab(opt.id)}
                        className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-[12px] font-semibold whitespace-nowrap transition-colors ${
                          on
                            ? 'bg-white text-[#1055b7] shadow-[0_1px_2px_rgba(19,40,61,0.08)]'
                            : 'text-[#52657b] hover:text-[#13283d]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span
                          className={`text-[11px] tabular-nums ${
                            on ? 'text-[#1764ce]' : 'text-[#7a8fa6]'
                          }`}
                        >
                          {fmt(opt.count)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Inline secondary dropdowns */}
              <div className="flex flex-wrap items-center gap-2">
                {!isDirector && (
                  <select
                    aria-label="Filtrar por campus"
                    value={tf.campus.length === 1 ? tf.campus[0] : ''}
                    onChange={(e) =>
                      onFiltersChange({
                        ...tf,
                        campus: e.target.value ? [e.target.value] : [],
                      })
                    }
                    className={`rounded-[8px] border px-2.5 py-1.5 text-[12.5px] font-medium ${
                      tf.campus.length
                        ? 'border-[#1764ce] bg-[#eff5fd] text-[#1055b7]'
                        : 'border-[#d8e1e9] bg-white text-[#314458]'
                    }`}
                  >
                    <option value="">Campus: Todos</option>
                    {campuses
                      .map((c) => c[0])
                      .sort((a, b) => a.localeCompare(b, 'es'))
                      .map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                  </select>
                )}

                <select
                  aria-label="Filtrar por tipo de incidencia"
                  value={tf.type.length === 1 ? tf.type[0] : ''}
                  onChange={(e) =>
                    onFiltersChange({
                      ...tf,
                      type: e.target.value ? [e.target.value] : [],
                    })
                  }
                  className={`rounded-[8px] border px-2.5 py-1.5 text-[12.5px] font-medium ${
                    tf.type.length
                      ? 'border-[#1764ce] bg-[#eff5fd] text-[#1055b7]'
                      : 'border-[#d8e1e9] bg-white text-[#314458]'
                  }`}
                >
                  <option value="">Motivo: Todos</option>
                  {TICKET_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filtrar por prioridad"
                  value={tf.priority.length === 1 ? tf.priority[0] : ''}
                  onChange={(e) =>
                    onFiltersChange({
                      ...tf,
                      priority: e.target.value ? [e.target.value] : [],
                    })
                  }
                  className={`rounded-[8px] border px-2.5 py-1.5 text-[12.5px] font-medium ${
                    tf.priority.length
                      ? 'border-[#1764ce] bg-[#eff5fd] text-[#1055b7]'
                      : 'border-[#d8e1e9] bg-white text-[#314458]'
                  }`}
                >
                  <option value="">Prioridad: Todas</option>
                  {TICKET_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Orden de tickets"
                  value={tf.sort}
                  onChange={(e) =>
                    onFiltersChange({
                      ...tf,
                      sort: e.target.value as TicketFiltersState['sort'],
                    })
                  }
                  className="rounded-[8px] border border-[#d8e1e9] bg-white px-2.5 py-1.5 text-[12.5px] font-medium text-[#314458]"
                >
                  <option value="newest">Orden: Más recientes</option>
                  <option value="oldest">Orden: Más antiguos</option>
                  <option value="updated">Orden: Último movimiento</option>
                </select>

                {activeChipCount > 0 && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="rounded-[7px] px-2 py-1.5 text-[12px] font-semibold text-[#1764ce] hover:bg-[#edf4ff] whitespace-nowrap"
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>
            </div>

            <TicketTable role={role} tickets={filtered} onOpenTicket={onOpenTicket} />
          </Panel>
        </>
      )}

      <Modal
        open={pickerKey !== null}
        title={pickerKey ? `Filtrar · ${MULTI_META[pickerKey]}` : ''}
        onClose={() => setPickerKey(null)}
        maxWidth="max-w-[540px]"
        footer={
          <>
            <Button onClick={() => setPickerKey(null)}>Cancelar</Button>
            <Button variant="primary" onClick={applyPicker}>
              Aplicar selección
            </Button>
          </>
        }
      >
        <div className="mb-3 flex gap-2">
          <Button
            size="sm"
            onClick={() => pickerKey && setDraft(pickerOptions(pickerKey))}
          >
            Marcar todos
          </Button>
          <Button size="sm" onClick={() => setDraft([])}>
            Desmarcar todos
          </Button>
        </div>
        <div className="utc-scroll grid max-h-[45vh] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
          {pickerKey &&
            pickerOptions(pickerKey).map((opt) => {
              const checked = draft.includes(opt);
              return (
                <label
                  key={opt}
                  className={`flex cursor-pointer items-center gap-2 rounded-[8px] border px-3 py-2 text-[13px] ${
                    checked
                      ? 'border-[#8db9f0] bg-[#f3f8ff] font-semibold text-[#1055b7]'
                      : 'border-[#e2e9f0] bg-white text-[#13283d]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setDraft((prev) =>
                        e.target.checked
                          ? [...prev, opt]
                          : prev.filter((x) => x !== opt),
                      )
                    }
                    className="h-4 w-4 accent-[#1764ce]"
                  />
                  <span>{opt}</span>
                </label>
              );
            })}
        </div>
      </Modal>
    </div>
  );
}
