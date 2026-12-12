import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  CheckSquare,
  Download,
  FileCheck2,
  FilePlus2,
  Headphones,
  Repeat,
  RotateCcw,
  Search,
  Ticket as TicketIcon,
  Upload,
  X,
} from 'lucide-react';
import {
  BarChart,
  CHART_COLORS,
  ChartLegend,
  DonutChart,
} from '../components/Charts.tsx';
import { FilterDrawer } from '../components/FilterDrawer.tsx';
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
  compareAttendance,
  computeCounts,
  computeDocumentSummary,
  fmt,
  getAttendanceVal,
  getPvStatus,
  isEligibleForCapture,
  isPendingTicket,
  officialSourceLabel,
  pct,
  PV_COMBINED,
  rate1,
  sourceYesCount,
  summarizeCampusEventWindow,
  ticketResponsibility,
} from '../lib/domain.ts';
import { DIRECTOR_CAMPUS } from '../lib/seed.ts';
import type {
  AttendanceQuickFilter,
  AttendanceSource,
  CalendarRule,
  DocumentStatus,
  Filters,
  OfficialSource,
  PageId,
  PostventaStatus,
  RoleId,
  StudentRecord,
  TeamTask,
  Ticket,
  ZoneName,
} from '../lib/types.ts';
import type { TermsFilter } from './DocumentsView.tsx';

function buildCompareSlices(
  rows: StudentRecord[],
  ev: string,
  onRouteAttendance: (f: AttendanceQuickFilter) => void,
) {
  const defs: Array<[string, AttendanceQuickFilter | null, string]> = [
    ['Coincide', 'Coincide', '#0f9f89'],
    ['Diferencia', 'Discrepancias', '#df6672'],
    ['Falta director', 'Falta director', '#e2a33d'],
    ['Falta biométrico', 'Falta biométrico', '#64748b'],
    ['Pendiente', null, '#cbd5e1'],
  ];
  return defs.map(([key, filter, color]) => ({
    label: key === 'Pendiente' ? 'Sin ambas fuentes' : key,
    v: rows.filter((r) => compareAttendance(r, ev) === key).length,
    color,
    onClick: filter ? () => onRouteAttendance(filter) : undefined,
  }));
}

function buildSourceBars(
  rows: StudentRecord[],
  ev: string,
  groupKey: 'zone' | 'turn',
  onSelectGroup: (label: string) => void,
) {
  const keys = Array.from(new Set(rows.map((r) => r[groupKey])));
  return keys
    .map((label) => {
      const subset = rows.filter((r) => r[groupKey] === label);
      return {
        label,
        values: [
          rate1(sourceYesCount(subset, ev, 'director'), subset.length),
          rate1(sourceYesCount(subset, ev, 'bio'), subset.length),
        ],
        names: ['Director', 'Biométrico'],
        colors: [CHART_COLORS[0], CHART_COLORS[1]],
        onClick: () => onSelectGroup(label),
      };
    })
    .sort((a, b) => b.values[0] - a.values[0]);
}

export function SourceMetricStrip({
  rows,
  ev,
  onRouteAttendance,
}: {
  rows: StudentRecord[];
  ev: string;
  onRouteAttendance: (f?: AttendanceQuickFilter, src?: AttendanceSource) => void;
}) {
  const dirYes = sourceYesCount(rows, ev, 'director');
  const bioYes = sourceYesCount(rows, ev, 'bio');
  const consYes = sourceYesCount(rows, ev, 'consolidada');
  const diffCount = rows.filter((r) => compareAttendance(r, ev) === 'Diferencia').length;
  const missDir = rows.filter((r) => compareAttendance(r, ev) === 'Falta director').length;

  return (
    <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
      <MetricCard
        label="Base NI"
        value={fmt(rows.length)}
        hint="Corte vigente"
        onClick={() => onRouteAttendance('Todos', 'director')}
      />
      <MetricCard
        label="Asistencia director"
        value={pct(dirYes, rows.length)}
        hint={`${fmt(dirYes)} alumnos`}
        tone="green"
        onClick={() => onRouteAttendance('Sí', 'director')}
      />
      <MetricCard
        label="Asistencia biométrica"
        value={pct(bioYes, rows.length)}
        hint={`${fmt(bioYes)} alumnos`}
        tone="blue"
        onClick={() => onRouteAttendance('Sí', 'bio')}
      />
      <MetricCard
        label="Asistencia consolidada*"
        value={pct(consYes, rows.length)}
        hint={`${fmt(consYes)} alumnos`}
        tone="green"
        onClick={() => onRouteAttendance('Sí', 'consolidada')}
      />
      <MetricCard
        label="Discrepancias"
        value={fmt(diffCount)}
        hint="Sí / No entre fuentes"
        tone="red"
        onClick={() => onRouteAttendance('Discrepancias', 'director')}
      />
      <MetricCard
        label="Falta captura director"
        value={fmt(missDir)}
        hint="Existe dato biométrico"
        tone="amber"
        onClick={() => onRouteAttendance('Falta director', 'director')}
      />
    </div>
  );
}

export function RecompraNoticeStrip({
  count,
  scopeLabel,
  onOpen,
}: {
  count: number;
  scopeLabel?: string;
  onOpen: () => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-[10px] border border-[#dce5ef] bg-[#f6f8fb] px-3.5 py-2.5 text-[12.5px] text-[#455a70]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#e7eef6] px-2 py-0.5 text-[11px] font-bold tracking-[0.02em] text-[#355575]">
          <Repeat className="h-3 w-3" /> RI · Recompra
        </span>
        <span>
          <strong className="font-bold tabular-nums text-[#13283d]">
            {fmt(count)} {count === 1 ? 'alumno' : 'alumnos'}
          </strong>
          {scopeLabel ? ` en ${scopeLabel}` : ' en el corte actual'}
          <span className="text-[#66788a]">
            {' '}
            · Solo informativo (no suma en asistencia, admisión ni tickets Banner)
          </span>
        </span>
      </div>
      <button
        type="button"
        onClick={onOpen}
        className="inline-flex items-center gap-1 font-semibold text-[#1764ce] hover:underline"
      >
        Ver listado RI <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function CampusRankingTable({
  rows,
  ev,
  source,
  sortDir,
  onToggleSort,
  onDrillCampus,
}: {
  rows: StudentRecord[];
  ev: string;
  source: AttendanceSource;
  sortDir: 'asc' | 'desc';
  onToggleSort: () => void;
  onDrillCampus: (campus: string, attFilter: AttendanceQuickFilter) => void;
}) {
  const campuses = Array.from(new Set(rows.map((r) => r.campus)));
  const grouped = campuses
    .map((campus) => ({
      campus,
      ...computeCounts(
        rows.filter((r) => r.campus === campus),
        ev,
        source,
      ),
    }))
    .sort((a, b) => {
      const ra = a.n ? a.yes / a.n : 0;
      const rb = b.n ? b.yes / b.n : 0;
      return (rb - ra) * (sortDir === 'asc' ? -1 : 1);
    });

  return (
    <div className="utc-scroll overflow-x-auto">
      <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
        <thead>
          <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
            <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Campus</th>
            <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">NI</th>
            <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Admitidos</th>
            <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">V + A</th>
            <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Sentados</th>
            <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Faltantes</th>
            <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">
              <button
                type="button"
                onClick={onToggleSort}
                className="font-bold text-[#1764ce] hover:underline"
              >
                Asistencia {sortDir === 'desc' ? '↓' : '↑'}
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          {grouped.map((g) => (
            <tr key={g.campus} className="hover:bg-[#f7faff]">
              <td className="border-b border-[#edf1f5] px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => onDrillCampus(g.campus, 'Todos')}
                  className="font-semibold text-[#1764ce] hover:underline"
                >
                  {g.campus}
                </button>
              </td>
              <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                {fmt(g.n)}
              </td>
              <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                {fmt(g.adm)}
              </td>
              <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                {pct(g.val + g.adm, g.n)}
              </td>
              <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                {fmt(g.yes)}
              </td>
              <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                <button
                  type="button"
                  onClick={() => onDrillCampus(g.campus, 'Sin confirmar')}
                  className="font-semibold text-[#1764ce] hover:underline"
                >
                  {fmt(g.n - g.yes)}
                </button>
              </td>
              <td
                className={`border-b border-[#edf1f5] px-3 py-2.5 text-right font-bold tabular-nums ${
                  g.n && g.yes / g.n >= 0.85 ? 'text-[#13835c]' : 'text-[#b56d12]'
                }`}
              >
                {pct(g.yes, g.n)}
              </td>
            </tr>
          ))}
          {!grouped.length && (
            <tr>
              <td colSpan={7} className="py-8 text-center text-[#5f7286]">
                Sin alumnos para los filtros seleccionados.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

const ACTIONABLE_PV_SET = new Set([
  'Ilocalizable',
  'En riesgo de baja',
  'No contactado',
  'Seguimiento pendiente',
]);

// 1. DIRECTOR HOME — "Qué hacer hoy" Campus Command Center
export function DirectorHomeView({
  rows,
  recompraRows,
  ev,
  events,
  filters,
  campuses,
  calendarRules,
  pvDemoContact,
  teamTasks,
  tickets,
  onEventChange,
  onFiltersChange,
  onClearFilters,
  onRouteAttendance,
  onOpenBulk,
  onOpenDates,
  onOpenPostventa,
  onOpenDocuments,
  onOpenRecompra,
  onOpenStudent,
  onMarkStudent,
  onNewTicket,
  onNavigate,
  onExportCsv,
}: {
  rows: StudentRecord[];
  recompraRows: StudentRecord[];
  ev: string;
  events: string[];
  filters: Filters;
  campuses: Array<[string, ZoneName]>;
  calendarRules: CalendarRule[];
  pvDemoContact: Record<string, PostventaStatus>;
  teamTasks: Record<string, TeamTask>;
  tickets: Ticket[];
  onEventChange: (e: string) => void;
  onFiltersChange: (f: Filters) => void;
  onClearFilters: () => void;
  onRouteAttendance: (
    attFilter?: AttendanceQuickFilter,
    src?: AttendanceSource,
    search?: string,
    extraFilter?: Partial<Filters>,
  ) => void;
  onOpenBulk: () => void;
  onOpenDates: () => void;
  onOpenPostventa: (status?: string, pendingOnly?: boolean) => void;
  onOpenDocuments: (preset?: { doc?: DocumentStatus | 'Todos'; terms?: TermsFilter }) => void;
  onOpenRecompra: () => void;
  onOpenStudent: (studentId: string) => void;
  onMarkStudent: (studentId: string, val: 'Sí' | 'No') => void;
  onNewTicket: () => void;
  onNavigate: (p: PageId) => void;
  onExportCsv: () => void;
}) {
  const [quickQuery, setQuickQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const admitted = rows.filter((r) => getPvStatus(r, pvDemoContact) === 'Admitido').length;
  const validated = rows.filter((r) => getPvStatus(r, pvDemoContact) === 'Validado').length;
  const ilocalizables = rows.filter(
    (r) => getPvStatus(r, pvDemoContact) === 'Ilocalizable',
  ).length;
  const actionablePvCount = rows.filter((r) =>
    ACTIONABLE_PV_SET.has(getPvStatus(r, pvDemoContact)),
  ).length;
  const pendingNotices = rows.filter((r) => {
    const t = teamTasks[r.opp];
    return t && t.state !== 'Resuelta';
  }).length;

  const dirYes = sourceYesCount(rows, ev, 'director');
  const bioYes = sourceYesCount(rows, ev, 'bio');
  const diffCount = rows.filter((r) => compareAttendance(r, ev) === 'Diferencia').length;
  const missDir = rows.filter((r) => compareAttendance(r, ev) === 'Falta director').length;

  const docSummary = useMemo(() => computeDocumentSummary(rows), [rows]);

  const openTickets = useMemo(() => tickets.filter(isPendingTicket), [tickets]);
  const plantelTurnTickets = useMemo(
    () => tickets.filter((t) => ticketResponsibility(t) === 'Plantel').length,
    [tickets],
  );

  const windowInfo = summarizeCampusEventWindow(calendarRules, DIRECTOR_CAMPUS, ev);

  // Instant universal search across NI & RI students
  const liveMatches = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    const niHits = rows.filter((r) =>
      `${r.id} ${r.name} ${r.program} ${r.turn}`.toLowerCase().includes(q),
    );
    const riHits = recompraRows.filter((r) =>
      `${r.id} ${r.name} ${r.program} ${r.turn}`.toLowerCase().includes(q),
    );
    return [...niHits, ...riHits].slice(0, 6);
  }, [quickQuery, rows, recompraRows]);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    if (!q) {
      onRouteAttendance('Todos', 'director');
      return;
    }
    const exact = [...rows, ...recompraRows].find(
      (r) => r.id.toLowerCase() === q.toLowerCase(),
    );
    if (exact) {
      setSearchOpen(false);
      onOpenStudent(exact.id);
      return;
    }
    setSearchOpen(false);
    onRouteAttendance('Todos', 'director', q);
  };

  const admissionPct = rows.length ? Math.min(100, ((admitted + validated) * 100) / rows.length) : 0;
  const attendancePct = rows.length ? Math.min(100, (dirYes * 100) / rows.length) : 0;
  const docsReadyPct = docSummary.total
    ? Math.min(100, (docSummary.readyCount * 100) / docSummary.total)
    : 0;

  return (
    <div>
      <PageHeader
        title={`Mi campus · ${DIRECTOR_CAMPUS}`}
        subtitle={`Centro operativo diario · ${ev} · ${fmt(rows.length)} alumnos NI`}
        actions={
          <>
            <Button onClick={onNewTicket}>
              <FilePlus2 className="h-4 w-4" /> Nueva solicitud Banner
            </Button>
            <Button onClick={onExportCsv}>
              <Download className="h-4 w-4" /> Exportar CSV
            </Button>
          </>
        }
      />

      {/* 1. Command Bar: Universal Live Search + Active Event Switcher */}
      <section className="mb-4 grid grid-cols-1 gap-4 rounded-[12px] border border-[#e2e9f0] bg-white p-4 sm:p-5 shadow-[0_2px_10px_rgba(19,40,61,0.04)] lg:grid-cols-[1.45fr_1fr]">
        <div className="flex flex-col justify-between gap-3">
          <div>
            <h2 className="m-0 text-[16px] font-bold tracking-[-0.01em] text-[#13283d]">
              Buscar alumno o iniciar pase de lista
            </h2>
            <p className="mt-0.5 mb-0 text-[12.5px] text-[#5f7286]">
              Escribe matrícula o nombre para abrir su ficha 360° o confirmar asistencia al instante.
            </p>

            <form onSubmit={handleQuickSearch} className="relative mt-3 flex flex-wrap gap-2">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7a8fa6]" />
                <input
                  type="text"
                  value={quickQuery}
                  onFocus={() => setSearchOpen(true)}
                  onBlur={() => window.setTimeout(() => setSearchOpen(false), 160)}
                  onChange={(e) => {
                    setQuickQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder="Matrícula, nombre o programa (NI / RI)…"
                  aria-label="Buscar matrícula o nombre del alumno"
                  className="w-full rounded-[8px] border border-[#cdd8e3] bg-white py-2 pr-8 pl-9 text-[13.5px] text-[#13283d] focus:border-[#1764ce] focus:outline-none"
                />
                {quickQuery && (
                  <button
                    type="button"
                    aria-label="Limpiar búsqueda rápida"
                    onClick={() => {
                      setQuickQuery('');
                      setSearchOpen(false);
                    }}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-[#5f7286] hover:bg-[#edf2f7]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}

                {/* Instant Live Search Dropdown */}
                {searchOpen && quickQuery.trim().length > 0 && (
                  <div
                    role="listbox"
                    aria-label="Resultados rápidos de alumnos"
                    onMouseDown={(e) => e.preventDefault()}
                    className="absolute top-full right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-[10px] border border-[#cfdbe7] bg-white shadow-[0_12px_28px_rgba(19,40,61,0.14)]"
                  >
                    {liveMatches.length > 0 ? (
                      <ul className="m-0 list-none divide-y divide-[#edf1f5] p-0">
                        {liveMatches.map((r) => {
                          const dirVal = r.att[ev]?.director || 'Pendiente';
                          const eligible =
                            !r.recompra &&
                            isEligibleForCapture(calendarRules, r, ev, 'director');
                          return (
                            <li
                              key={r.opp}
                              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[12.5px] hover:bg-[#f6faff]"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setSearchOpen(false);
                                  onOpenStudent(r.id);
                                }}
                                className="min-w-0 flex-1 text-left"
                              >
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-[12px] font-bold text-[#1764ce]">
                                    {r.id}
                                  </span>
                                  <span className="truncate font-semibold text-[#13283d]">
                                    {r.name}
                                  </span>
                                  {r.recompra && (
                                    <span className="inline-flex items-center gap-0.5 rounded-[4px] bg-[#e7eef6] px-1.5 py-0.5 text-[10px] font-bold text-[#355575]">
                                      RI · Informativo
                                    </span>
                                  )}
                                </div>
                                <div className="truncate text-[11.5px] text-[#5f7286]">
                                  {r.program} · {r.turn}
                                  {!r.recompra ? ` · Docs: ${r.docStatus}` : ''}
                                </div>
                              </button>
                              <div className="flex shrink-0 items-center gap-1.5">
                                {!r.recompra && <StatusBadge value={dirVal} />}
                                {eligible && dirVal !== 'Sí' && (
                                  <Button
                                    size="sm"
                                    variant="yes"
                                    onClick={() => onMarkStudent(r.id, 'Sí')}
                                  >
                                    <Check className="h-3.5 w-3.5" /> Sí
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    setSearchOpen(false);
                                    onOpenStudent(r.id);
                                  }}
                                >
                                  Ver ficha
                                </Button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <div className="px-3.5 py-3 text-[12.5px] text-[#5f7286]">
                        Sin coincidencias en {DIRECTOR_CAMPUS} para &ldquo;{quickQuery.trim()}&rdquo;.
                      </div>
                    )}
                  </div>
                )}
              </div>
              <Button type="submit" variant="primary">
                Buscar
              </Button>
            </form>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button variant="primary" onClick={() => onRouteAttendance('Todos', 'director')}>
              <CheckSquare className="h-4 w-4" /> Pasar lista ({ev})
            </Button>
            <Button onClick={onOpenBulk}>
              <Upload className="h-4 w-4" /> Pegar matrículas
            </Button>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-2.5 rounded-[10px] border border-[#e4ecf4] bg-[#f7fafe] p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#5f7286]">
                Evento activo
              </span>
              <strong className="mt-0.5 block text-[16px] font-bold text-[#13283d]">{ev}</strong>
            </div>
            <StatusBadge
              value={windowInfo.status === 'Parcial' ? 'Programada' : windowInfo.status}
            />
          </div>

          <SegmentedControl
            ariaLabel="Seleccionar evento de asistencia"
            value={ev}
            onChange={onEventChange}
            options={events.map((e) => ({ value: e, label: e }))}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e2eaf3] pt-2 text-[12px] text-[#465e77]">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#1764ce]" />
              {windowInfo.summaryText}
            </span>
            <button
              type="button"
              onClick={onOpenDates}
              className="font-semibold text-[#1764ce] hover:underline"
            >
              Ver fechas
            </button>
          </div>
        </div>
      </section>

      {/* 2. Global Academic Filters */}
      <FilterDrawer
        role="director"
        filters={filters}
        campuses={campuses}
        onChange={onFiltersChange}
        onClearAll={onClearFilters}
      />

      {/* 3. Pulso del campus — 4 Equal-Weight KPI Cards */}
      <section aria-label="Pulso del campus" className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onOpenPostventa(PV_COMBINED)}
          className="flex flex-col justify-between gap-2 rounded-[12px] border border-[#e2e9f0] bg-white p-4 text-left shadow-[0_2px_10px_rgba(19,40,61,0.04)] transition-colors hover:border-[#9ebde5]"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#52657b]">Admisión (V + A)</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#8ea2b8]" />
          </div>
          <strong className="text-[26px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[#13283d]">
            {pct(admitted + validated, rows.length)}
          </strong>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e3ecf7]">
            <div
              className="h-full rounded-full bg-[#245ea5] transition-all"
              style={{ width: `${admissionPct}%` }}
            />
          </div>
          <small className="text-[11.5px] tabular-nums text-[#5f7286]">
            {fmt(validated)} validados · {fmt(admitted)} admitidos
          </small>
        </button>

        <button
          type="button"
          onClick={() => onRouteAttendance('Todos', 'director')}
          className="flex flex-col justify-between gap-2 rounded-[12px] border border-[#e2e9f0] bg-white p-4 text-left shadow-[0_2px_10px_rgba(19,40,61,0.04)] transition-colors hover:border-[#8cc7b4]"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-[12px] font-semibold text-[#52657b]">
              Asistencia · {ev}
            </span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#8ea2b8]" />
          </div>
          <strong className="text-[26px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[#13283d]">
            {pct(dirYes, rows.length)}
          </strong>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#dcedea]">
            <div
              className="h-full rounded-full bg-[#0f9f89] transition-all"
              style={{ width: `${attendancePct}%` }}
            />
          </div>
          <small className="text-[11.5px] tabular-nums text-[#5f7286]">
            Director {fmt(dirYes)} · Biométrico {pct(bioYes, rows.length)}
          </small>
        </button>

        <button
          type="button"
          onClick={() => onOpenDocuments()}
          className="flex flex-col justify-between gap-2 rounded-[12px] border border-[#e2e9f0] bg-white p-4 text-left shadow-[0_2px_10px_rgba(19,40,61,0.04)] transition-colors hover:border-[#8cc7b4]"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#52657b]">Expediente al 100%</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#8ea2b8]" />
          </div>
          <strong className="text-[26px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[#13283d]">
            {pct(docSummary.readyCount, docSummary.total)}
          </strong>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#dff1e9]">
            <div
              className="h-full rounded-full bg-[#13705c] transition-all"
              style={{ width: `${docsReadyPct}%` }}
            />
          </div>
          <small className="text-[11.5px] tabular-nums text-[#5f7286]">
            {fmt(docSummary.completos)} docs completos · {fmt(docSummary.termsAccepted)} TyC
          </small>
        </button>

        <button
          type="button"
          onClick={onOpenRecompra}
          className="flex flex-col justify-between gap-2 rounded-[12px] border border-[#e2e9f0] bg-[#f8fafc] p-4 text-left shadow-[0_2px_10px_rgba(19,40,61,0.03)] transition-colors hover:border-[#9ebde5] hover:bg-white"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#455a70]">
              <Repeat className="h-3.5 w-3.5 text-[#52657b]" /> Recompra (RI)
            </span>
            <span className="rounded-[4px] bg-[#e7eef6] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#355575]">
              Informativo
            </span>
          </div>
          <strong className="text-[26px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[#355575]">
            {fmt(recompraRows.length)}
          </strong>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e6edf5]" />
          <small className="text-[11.5px] text-[#5f7286]">
            Fuera de asistencia, admisión y Banner
          </small>
        </button>
      </section>

      {/* 4. Actionable Daily Triage Strip: Tu lista de pendientes hoy */}
      <Panel
        title="Tu lista de pendientes hoy"
        subtitle="Prioridades accionables de tu campus; pulsa cualquier tarjeta para atenderla."
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          <button
            type="button"
            onClick={() =>
              onRouteAttendance(diffCount > 0 ? 'Discrepancias' : 'Falta director', 'director')
            }
            className="flex flex-col justify-between gap-2 rounded-[10px] border border-[#e2e9f0] bg-white p-3.5 text-left transition-colors hover:border-[#86b2e9] hover:bg-[#f6faff]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#13283d]">
                <AlertTriangle
                  className={`h-4 w-4 shrink-0 ${
                    diffCount > 0 ? 'text-[#bf3f4a]' : 'text-[#13705c]'
                  }`}
                />
                Discrepancias
              </span>
              <span
                className={`rounded-[5px] px-2 py-0.5 text-[12px] font-extrabold tabular-nums ${
                  diffCount > 0
                    ? 'bg-[#fcecef] text-[#a82c3c]'
                    : 'bg-[#e6f5ef] text-[#12664a]'
                }`}
              >
                {fmt(diffCount)}
              </span>
            </div>
            <small className="text-[11.5px] text-[#5f7286]">
              {missDir > 0
                ? `Director vs. Bio · ${fmt(missDir)} sin captura director`
                : 'Director vs. evidencia biométrica'}
            </small>
          </button>

          <button
            type="button"
            onClick={() =>
              onOpenDocuments(
                docSummary.faltantes > 0
                  ? { doc: 'Faltantes', terms: 'Todos' }
                  : { doc: 'Todos', terms: 'Atencion' },
              )
            }
            className="flex flex-col justify-between gap-2 rounded-[10px] border border-[#e2e9f0] bg-white p-3.5 text-left transition-colors hover:border-[#86b2e9] hover:bg-[#f6faff]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#13283d]">
                <FileCheck2
                  className={`h-4 w-4 shrink-0 ${
                    docSummary.pendingActionCount > 0 ? 'text-[#b56d12]' : 'text-[#13705c]'
                  }`}
                />
                Docs / TyC pendientes
              </span>
              <span
                className={`rounded-[5px] px-2 py-0.5 text-[12px] font-extrabold tabular-nums ${
                  docSummary.faltantes > 0
                    ? 'bg-[#fcecef] text-[#a82c3c]'
                    : docSummary.pendingActionCount > 0
                      ? 'bg-[#fff4dd] text-[#92600d]'
                      : 'bg-[#e6f5ef] text-[#12664a]'
                }`}
              >
                {fmt(docSummary.pendingActionCount)}
              </span>
            </div>
            <small className="text-[11.5px] text-[#5f7286]">
              {fmt(docSummary.faltantes)} faltantes · {fmt(docSummary.termsPending)} sin TyC
            </small>
          </button>

          <button
            type="button"
            onClick={() =>
              onOpenPostventa(
                actionablePvCount > 0 ? '__ACTIONABLE__' : '',
                actionablePvCount === 0 && pendingNotices > 0,
              )
            }
            className="flex flex-col justify-between gap-2 rounded-[10px] border border-[#e2e9f0] bg-white p-3.5 text-left transition-colors hover:border-[#86b2e9] hover:bg-[#f6faff]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#13283d]">
                <Headphones
                  className={`h-4 w-4 shrink-0 ${
                    actionablePvCount > 0 ? 'text-[#b56d12]' : 'text-[#13705c]'
                  }`}
                />
                Seguimiento Postventa
              </span>
              <span
                className={`rounded-[5px] px-2 py-0.5 text-[12px] font-extrabold tabular-nums ${
                  actionablePvCount > 0
                    ? 'bg-[#fff4dd] text-[#92600d]'
                    : 'bg-[#e6f5ef] text-[#12664a]'
                }`}
              >
                {fmt(actionablePvCount)}
              </span>
            </div>
            <small className="text-[11.5px] text-[#5f7286]">
              {fmt(ilocalizables)} ilocalizables · {fmt(pendingNotices)}{' '}
              {pendingNotices === 1 ? 'aviso abierto' : 'avisos abiertos'}
            </small>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('tickets')}
            className="flex flex-col justify-between gap-2 rounded-[10px] border border-[#e2e9f0] bg-white p-3.5 text-left transition-colors hover:border-[#86b2e9] hover:bg-[#f6faff]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#13283d]">
                {plantelTurnTickets > 0 ? (
                  <TicketIcon className="h-4 w-4 shrink-0 text-[#1764ce]" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#13705c]" />
                )}
                Tickets Banner
              </span>
              <span
                className={`rounded-[5px] px-2 py-0.5 text-[12px] font-extrabold tabular-nums ${
                  plantelTurnTickets > 0
                    ? 'bg-[#eaf2ff] text-[#1055b7]'
                    : openTickets.length > 0
                      ? 'bg-[#edf2f7] text-[#46586a]'
                      : 'bg-[#e6f5ef] text-[#12664a]'
                }`}
              >
                {fmt(plantelTurnTickets > 0 ? plantelTurnTickets : openTickets.length)}
              </span>
            </div>
            <small className="text-[11.5px] text-[#5f7286]">
              {plantelTurnTickets > 0
                ? `${fmt(plantelTurnTickets)} requieren tu acción · ${fmt(openTickets.length)} en proceso`
                : `${fmt(openTickets.length)} solicitudes en proceso con Banner`}
            </small>
          </button>
        </div>
      </Panel>

      {/* 5. Operational Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Panel
          title="Asistencia por turno"
          subtitle="Pulsa un turno para abrir su lista de asistencia."
        >
          <ChartLegend labels={['Director', 'Biométrico']} />
          <BarChart
            rows={buildSourceBars(rows, ev, 'turn', (turn) =>
              onRouteAttendance('Todos', 'director', '', { turn: [turn] }),
            )}
            max={100}
            unit="%"
          />
        </Panel>

        <Panel
          title="¿Qué debemos revisar?"
          subtitle="Compara las dos fuentes sin modificar los registros biométricos."
        >
          <DonutChart
            rows={buildCompareSlices(rows, ev, (f) => onRouteAttendance(f, 'director'))}
            centerLabel="NI"
          />
        </Panel>
      </div>

      <NoticeBox>
        Datos ficticios de demostración. La fuente biométrica es de solo lectura para directores.
      </NoticeBox>
    </div>
  );
}

// 2. OPERATIONS HOME — Multi-campus comparative overview with corrected labels and reset chip
export function OperationsHomeView({
  rows,
  recompraCount,
  ev,
  events,
  officialSource,
  filters,
  campuses,
  onEventChange,
  onFiltersChange,
  onClearFilters,
  onSelectCampus,
  onOpenRecompra,
  onExportCsv,
}: {
  rows: StudentRecord[];
  recompraCount: number;
  ev: string;
  events: string[];
  officialSource: OfficialSource;
  filters: Filters;
  campuses: Array<[string, ZoneName]>;
  onEventChange: (e: string) => void;
  onFiltersChange: (f: Filters) => void;
  onClearFilters: () => void;
  onSelectCampus: (campus: string) => void;
  onOpenRecompra: () => void;
  onExportCsv: () => void;
}) {
  const campusGroups = new Map<string, StudentRecord[]>();
  for (const r of rows) {
    const arr = campusGroups.get(r.campus) || [];
    arr.push(r);
    campusGroups.set(r.campus, arr);
  }

  const summarize = (list: StudentRecord[]) => {
    const { adm, val } = computeCounts(list, ev, officialSource);
    return {
      base: list.length,
      admitted: adm,
      validated: val,
      combined: adm + val,
      official: sourceYesCount(list, ev, officialSource),
      director: sourceYesCount(list, ev, 'director'),
      bio: sourceYesCount(list, ev, 'bio'),
    };
  };

  const totals = summarize(rows);
  const singleCampus = filters.campus.length === 1 ? filters.campus[0] : '';

  const focusList = Array.from(campusGroups.entries())
    .map(([campus, list]) => {
      const { adm, val } = computeCounts(list, ev, officialSource);
      const differences = list.filter((r) => compareAttendance(r, ev) === 'Diferencia').length;
      return {
        campus,
        gap: list.length - adm - val,
        missing: list.length - sourceYesCount(list, ev, officialSource),
        differences,
      };
    })
    .sort((a, b) => b.missing - a.missing || b.gap - a.gap || a.campus.localeCompare(b.campus, 'es'))
    .slice(0, 5);

  const byTurn = Array.from(new Set(rows.map((r) => r.turn)))
    .sort()
    .map((label) => {
      const subset = rows.filter((r) => r.turn === label);
      return {
        label,
        values: [
          rate1(sourceYesCount(subset, ev, 'director'), subset.length),
          rate1(sourceYesCount(subset, ev, 'bio'), subset.length),
        ],
        names: ['Director', 'Biométrico'],
        colors: ['#1d65bd', '#14806e'],
      };
    });

  const byEvent = events.map((eventName) => ({
    label: eventName,
    values: [
      rate1(
        rows.filter((r) => getAttendanceVal(r, eventName, officialSource) === 'Sí').length,
        rows.length,
      ),
    ],
    colors: [eventName === ev ? '#2563eb' : '#5b94dc'],
    onClick: () => onEventChange(eventName),
  }));

  const sortedCampuses = Array.from(campusGroups.entries()).sort(([a], [b]) =>
    a.localeCompare(b, 'es'),
  );

  return (
    <div>
      <PageHeader
        title="Operaciones por campus"
        subtitle={`Admisión y asistencia · ${ev}${singleCampus ? ` · ${singleCampus}` : ''}`}
        actions={
          <>
            <label className="flex items-center gap-2 text-[12px] font-semibold text-[#5f7286]">
              <span>Evento</span>
              <select
                aria-label="Evento de asistencia"
                value={ev}
                onChange={(e) => onEventChange(e.target.value)}
                className="rounded-[7px] border border-[#d8e1e9] bg-white px-2.5 py-1.5 text-[13px] font-medium text-[#13283d]"
              >
                {events.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
            </label>
            {singleCampus && (
              <Button onClick={() => onFiltersChange({ ...filters, campus: [] })}>
                <RotateCcw className="h-3.5 w-3.5" /> Ver todos los campus
              </Button>
            )}
            <Button onClick={onExportCsv}>
              <Download className="h-4 w-4" /> Exportar CSV
            </Button>
          </>
        }
      />

      <FilterDrawer
        role="operations"
        filters={filters}
        campuses={campuses}
        onChange={onFiltersChange}
        onClearAll={onClearFilters}
      />

      {/* 5 Top-bordered Operations KPIs */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {[
          {
            label: singleCampus ? `Base · ${singleCampus}` : 'Base total',
            value: fmt(totals.base),
            detail: 'Alumnos en la selección',
            accent: 'border-t-[#4886ba]',
          },
          {
            label: 'Validados',
            value: fmt(totals.validated),
            detail: `${pct(totals.validated, totals.base)} de la base`,
            accent: 'border-t-[#4886ba]',
          },
          {
            label: 'Admitidos',
            value: pct(totals.admitted, totals.base),
            detail: `${fmt(totals.admitted)} alumnos`,
            accent: 'border-t-[#4886ba]',
          },
          {
            label: 'Validados + admitidos',
            value: pct(totals.combined, totals.base),
            detail: `${fmt(totals.combined)} alumnos`,
            accent: 'border-t-[#4886ba]',
          },
          {
            label: 'Asistencia oficial',
            value: pct(totals.official, totals.base),
            detail: `${fmt(totals.official)} alumnos · ${officialSourceLabel(officialSource)}`,
            accent: 'border-t-[#1a8b76]',
          },
        ].map((item) => (
          <article
            key={item.label}
            className={`rounded-[9px] border border-[#e2e9f0] border-t-[3px] ${item.accent} bg-white p-3.5 shadow-[0_2px_10px_rgba(19,40,61,0.04)]`}
          >
            <span className="block text-[11.5px] font-semibold text-[#5f7286]">
              {item.label}
            </span>
            <strong className="mt-1 block text-[24px] font-extrabold leading-tight tabular-nums text-[#13283d]">
              {item.value}
            </strong>
            <small className="mt-0.5 block text-[11.5px] text-[#5f7286]">
              {item.detail}
            </small>
          </article>
        ))}
      </div>

      <RecompraNoticeStrip
        count={recompraCount}
        scopeLabel={singleCampus || undefined}
        onOpen={onOpenRecompra}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Panel
          title="Asistencia por turno"
          subtitle={`Director (azul) y biométrico (verde) · ${ev}`}
        >
          <ChartLegend labels={['Director', 'Biométrico']} colors={['#1d65bd', '#14806e']} />
          <BarChart rows={byTurn} max={100} unit="%" />
        </Panel>

        <Panel
          title="Asistencia por evento"
          subtitle={`Fuente oficial: ${officialSourceLabel(officialSource)} · selecciona un evento para actualizar el tablero.`}
        >
          <BarChart rows={byEvent} max={100} unit="%" />
        </Panel>
      </div>

      <Panel
        title="Campus que requieren seguimiento"
        subtitle={`Hasta cinco planteles, ordenados por alumnos sin asistencia oficial en ${ev}.`}
      >
        <div className="utc-scroll overflow-x-auto">
          <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
            <thead>
              <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Campus</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">
                  Por validar o admitir
                </th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">
                  Sin asistencia oficial
                </th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">
                  Diferencias entre fuentes
                </th>
              </tr>
            </thead>
            <tbody>
              {focusList.map((item) => (
                <tr key={item.campus} className="hover:bg-[#f7faff]">
                  <td className="border-b border-[#edf1f5] px-3 py-2.5">
                    <Button size="sm" onClick={() => onSelectCampus(item.campus)}>
                      {item.campus}
                    </Button>
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                    {fmt(item.gap)}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right font-semibold tabular-nums text-[#b56d12]">
                    {fmt(item.missing)}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums text-[#bf3f4a]">
                    {fmt(item.differences)}
                  </td>
                </tr>
              ))}
              {!focusList.length && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-[#5f7286]">
                    Sin alumnos en la selección.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel
        title="Comparativo de campus"
        subtitle="Cantidad y porcentaje sobre la base de cada campus. Selecciona un plantel para consultar sus indicadores."
      >
        <div className="utc-scroll overflow-x-auto">
          <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
            <thead>
              <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Campus</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Base</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Validados</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Admitidos</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">V + A</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">
                  Asistencia director
                </th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Biométrica</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Oficial</th>
              </tr>
            </thead>
            <tbody>
              {sortedCampuses.map(([campus, list]) => {
                const m = summarize(list);
                return (
                  <tr key={campus} className="hover:bg-[#f7faff]">
                    <td className="border-b border-[#edf1f5] px-3 py-2.5">
                      <Button size="sm" onClick={() => onSelectCampus(campus)}>
                        {campus}
                      </Button>
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right font-semibold tabular-nums">
                      {fmt(m.base)}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                      {fmt(m.validated)} · {pct(m.validated, m.base)}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                      {fmt(m.admitted)} · {pct(m.admitted, m.base)}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                      {fmt(m.combined)} · {pct(m.combined, m.base)}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                      {fmt(m.director)} · {pct(m.director, m.base)}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                      {fmt(m.bio)} · {pct(m.bio, m.base)}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right font-bold tabular-nums text-[#13835c]">
                      {fmt(m.official)} · {pct(m.official, m.base)}
                    </td>
                  </tr>
                );
              })}
              {!sortedCampuses.length && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#5f7286]">
                    Sin alumnos para los filtros seleccionados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

// 3. EXECUTIVE HOME (Admin & Supervisor)
export function ExecutiveHomeView({
  role,
  rows,
  recompraCount,
  ev,
  events,
  officialSource,
  filters,
  campuses,
  sortDir,
  onEventChange,
  onFiltersChange,
  onClearFilters,
  onToggleSort,
  onRouteAttendance,
  onDrillStudents,
  onOpenRecompra,
  onNavigate,
  onExportCsv,
}: {
  role: RoleId;
  rows: StudentRecord[];
  recompraCount: number;
  ev: string;
  events: string[];
  officialSource: OfficialSource;
  filters: Filters;
  campuses: Array<[string, ZoneName]>;
  sortDir: 'asc' | 'desc';
  onEventChange: (e: string) => void;
  onFiltersChange: (f: Filters) => void;
  onClearFilters: () => void;
  onToggleSort: () => void;
  onRouteAttendance: (
    attFilter?: AttendanceQuickFilter,
    src?: AttendanceSource,
    search?: string,
    extraFilter?: Partial<Filters>,
  ) => void;
  onDrillStudents: (attFilter: AttendanceQuickFilter, extraFilter?: Partial<Filters>) => void;
  onOpenRecompra: () => void;
  onNavigate: (p: PageId) => void;
  onExportCsv: () => void;
}) {
  const c = computeCounts(rows, ev, officialSource);
  const diffCount = rows.filter((r) => compareAttendance(r, ev) === 'Diferencia').length;
  const targetMissing = Math.max(0, Math.ceil(c.n * 0.85) - c.yes);

  const statusSlices = [
    { label: 'Admitido', color: CHART_COLORS[1] },
    { label: 'Validado', color: CHART_COLORS[0] },
    { label: 'Pagado', color: CHART_COLORS[2] },
    { label: 'Baja', color: CHART_COLORS[3] },
  ].map(({ label, color }) => ({
    label,
    v: rows.filter((r) => r.status === label).length,
    color,
    onClick: () => onDrillStudents('Todos', { status: [label] }),
  }));

  return (
    <div>
      <PageHeader
        title="Centro de control UTC"
        subtitle={`Vista ejecutiva · ${ev} · Fuente oficial: ${officialSourceLabel(officialSource)}`}
        actions={
          <>
            <select
              aria-label="Evento de asistencia"
              value={ev}
              onChange={(e) => onEventChange(e.target.value)}
              className="rounded-[8px] border border-[#d6e0ea] bg-white px-3 py-2 text-[13px] font-semibold text-[#13283d]"
            >
              {events.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
            <Button onClick={() => onNavigate('risks')}>
              <AlertTriangle className="h-4 w-4" /> Radar de riesgos
            </Button>
            <Button variant="primary" onClick={onExportCsv}>
              <Download className="h-4 w-4" /> Exportar CSV
            </Button>
          </>
        }
      />

      <FilterDrawer
        role={role}
        filters={filters}
        campuses={campuses}
        onChange={onFiltersChange}
        onClearAll={onClearFilters}
      />

      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
        <MetricCard
          label="Base NI"
          value={fmt(c.n)}
          hint="Corte vigente"
          onClick={() => onRouteAttendance('Todos', officialSource)}
        />
        <MetricCard
          label="Validados + admitidos"
          value={pct(c.val + c.adm, c.n)}
          hint={`${fmt(c.val + c.adm)} alumnos`}
          tone="blue"
          onClick={() => onDrillStudents('V+A', { status: [] })}
        />
        <MetricCard
          label="Solo admitidos"
          value={pct(c.adm, c.n)}
          hint={`${fmt(c.adm)} alumnos`}
          tone="blue"
          onClick={() => onDrillStudents('Todos', { status: ['Admitido'] })}
        />
        <MetricCard
          label="Sentados oficiales"
          value={pct(c.yes, c.n)}
          hint={`${fmt(c.yes)} alumnos`}
          tone="green"
          onClick={() => onRouteAttendance('Sí', officialSource)}
        />
        <MetricCard
          label="Faltantes a meta"
          value={fmt(targetMissing)}
          hint="Meta ilustrativa: 85%"
          tone="amber"
          onClick={() => onRouteAttendance('Sin confirmar', officialSource)}
        />
        <MetricCard
          label="Discrepancias"
          value={fmt(diffCount)}
          hint="Director vs. biométrico"
          tone="red"
          onClick={() => onRouteAttendance('Discrepancias', officialSource)}
        />
      </div>

      <RecompraNoticeStrip count={recompraCount} onOpen={onOpenRecompra} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Panel
          title="Asistencia por zona"
          subtitle="Comparación de ambas fuentes · porcentaje sobre base vigente."
        >
          <ChartLegend labels={['Director', 'Biométrico']} />
          <BarChart
            rows={buildSourceBars(rows, ev, 'zone', (zone) =>
              onRouteAttendance('Todos', officialSource, '', { zone: [zone], campus: [] }),
            )}
            max={100}
            unit="%"
          />
        </Panel>

        <Panel
          title="Estatus de inscripción"
          subtitle="Distribución sobre el universo filtrado."
        >
          <DonutChart rows={statusSlices} centerLabel="NI" />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Panel
          title="Asistencia por turno"
          subtitle="Compara evidencia de directores y biométrico."
        >
          <ChartLegend labels={['Director', 'Biométrico']} />
          <BarChart
            rows={buildSourceBars(rows, ev, 'turn', (turn) =>
              onRouteAttendance('Todos', officialSource, '', { turn: [turn] }),
            )}
            max={100}
            unit="%"
          />
        </Panel>

        <Panel
          title="Conciliación de asistencia"
          subtitle="Selecciona un diagnóstico para revisar los alumnos."
        >
          <DonutChart
            rows={buildCompareSlices(rows, ev, (f) => onRouteAttendance(f, officialSource))}
            centerLabel="NI"
          />
        </Panel>
      </div>

      <Panel
        title="Ranking de campus"
        subtitle="Abre el detalle desde el campus o los faltantes."
      >
        <CampusRankingTable
          rows={rows}
          ev={ev}
          source={officialSource}
          sortDir={sortDir}
          onToggleSort={onToggleSort}
          onDrillCampus={(campus, attF) =>
            onDrillStudents(attF, { campus: [campus] })
          }
        />
      </Panel>

      <NoticeBox>
        Datos simulados · {campuses.length} campus de muestra · los indicadores se recalculan en tiempo real al cambiar filtros o evento.
      </NoticeBox>
    </div>
  );
}
