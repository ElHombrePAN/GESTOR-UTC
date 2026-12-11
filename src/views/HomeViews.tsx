import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckSquare,
  Download,
  FilePlus2,
  Headphones,
  Repeat,
  RotateCcw,
  Search,
  Ticket as TicketIcon,
  Upload,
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
  fmt,
  getAttendanceVal,
  getPvStatus,
  officialSourceLabel,
  pct,
  PV_COMBINED,
  rate1,
  sourceYesCount,
  summarizeCampusEventWindow,
} from '../lib/domain.ts';
import { DIRECTOR_CAMPUS } from '../lib/seed.ts';
import type {
  AttendanceQuickFilter,
  AttendanceSource,
  CalendarRule,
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

// 1. DIRECTOR HOME — Reordered cleanly for daily campus work
export function DirectorHomeView({
  rows,
  recompraCount,
  ev,
  events,
  filters,
  campuses,
  calendarRules,
  pvDemoContact,
  teamTasks,
  openTicketCount,
  onEventChange,
  onFiltersChange,
  onClearFilters,
  onRouteAttendance,
  onOpenBulk,
  onOpenDates,
  onOpenPostventa,
  onOpenRecompra,
  onNewTicket,
  onNavigate,
  onExportCsv,
}: {
  rows: StudentRecord[];
  recompraCount: number;
  ev: string;
  events: string[];
  filters: Filters;
  campuses: Array<[string, ZoneName]>;
  calendarRules: CalendarRule[];
  pvDemoContact: Record<string, PostventaStatus>;
  teamTasks: Record<string, TeamTask>;
  openTicketCount: number;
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
  onOpenRecompra: () => void;
  onNewTicket: () => void;
  onNavigate: (p: PageId) => void;
  onExportCsv: () => void;
}) {
  const [quickQuery, setQuickQuery] = useState('');

  const admitted = rows.filter((r) => getPvStatus(r, pvDemoContact) === 'Admitido').length;
  const validated = rows.filter((r) => getPvStatus(r, pvDemoContact) === 'Validado').length;
  const ilocalizables = rows.filter(
    (r) => getPvStatus(r, pvDemoContact) === 'Ilocalizable',
  ).length;
  const pendingNotices = rows.filter((r) => {
    const t = teamTasks[r.opp];
    return t && t.state !== 'Resuelta';
  }).length;
  const windowInfo = summarizeCampusEventWindow(calendarRules, DIRECTOR_CAMPUS, ev);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onRouteAttendance('Todos', 'director', quickQuery.trim());
  };

  return (
    <div>
      <PageHeader
        title="Mi campus · ECATEPEC"
        subtitle={`Operación diaria de asistencia, admisión y solicitudes · ${ev}`}
        actions={
          <Button onClick={onExportCsv}>
            <Download className="h-4 w-4" /> Exportar CSV
          </Button>
        }
      />

      {/* 1. Primary Action Hero: Quick Attendance Capture + Event Switcher */}
      <section className="mb-4 grid grid-cols-1 gap-5 rounded-[12px] border border-[#e2e9f0] border-t-4 border-t-[#1764ce] bg-white p-4 sm:p-5 shadow-[0_2px_10px_rgba(19,40,61,0.04)] lg:grid-cols-[1.5fr_1fr]">
        <div>
          <span className="text-[10px] font-bold tracking-[0.14em] uppercase text-[#1764ce]">
            ACCIÓN PRINCIPAL
          </span>
          <h2 className="mt-1 mb-1 text-[21px] font-extrabold tracking-[-0.02em] text-[#13283d]">
            Registrar asistencia
          </h2>
          <p className="m-0 text-[13px] text-[#5f7286]">
            Busca por matrícula o nombre para abrir la ficha rápida y confirmar asistencia en segundos.
          </p>
          <form onSubmit={handleQuickSearch} className="mt-3 flex flex-wrap gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7a8fa6]" />
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Matrícula o nombre del alumno…"
                aria-label="Buscar matrícula o nombre del alumno"
                className="w-full rounded-[8px] border border-[#cdd8e3] bg-white py-2 pr-3 pl-9 text-[13.5px] text-[#13283d]"
              />
            </div>
            <Button type="submit" variant="primary">
              Buscar alumno
            </Button>
          </form>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Button onClick={() => onRouteAttendance('Todos', 'director')}>
              <CheckSquare className="h-4 w-4" /> Pasar lista
            </Button>
            <Button onClick={onOpenBulk}>
              <Upload className="h-4 w-4" /> Pegar matrículas
            </Button>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-[10px] bg-[#f0f5fb] p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#5f7286]">
                Evento activo
              </span>
              <strong className="mt-0.5 block text-[17px] font-bold text-[#13283d]">
                {ev}
              </strong>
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

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dce6f2] pt-2.5 text-[12px] text-[#465e77]">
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

      {/* 2. Academic Filters governing all indicators consistently */}
      <FilterDrawer
        role="director"
        filters={filters}
        campuses={campuses}
        onChange={onFiltersChange}
        onClearAll={onClearFilters}
      />

      {/* 3. Unified Admission & Attendance Indicators (same filtered universe) */}
      <Panel
        title="Avance de admisión"
        subtitle={`${fmt(rows.length)} alumnos en el universo actual de ECATEPEC`}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onOpenPostventa(PV_COMBINED)}
            className="flex flex-col gap-1.5 rounded-[9px] border border-[#e2e9f0] border-l-4 border-l-[#245ea5] bg-gradient-to-r from-[#eff5fd] to-white p-4 text-left transition-colors hover:border-[#245ea5]"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[13px] font-bold text-[#13283d]">
                Validados + admitidos
              </span>
              <strong className="text-[26px] font-extrabold tracking-[-0.03em] tabular-nums text-[#245ea5]">
                {pct(admitted + validated, rows.length)}
              </strong>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#dce7f5]">
              <div
                className="h-full rounded-full bg-[#245ea5] transition-all"
                style={{
                  width: `${rows.length ? Math.min(100, ((admitted + validated) * 100) / rows.length) : 0}%`,
                }}
              />
            </div>
            <small className="text-[12px] text-[#5f7286]">
              {fmt(validated)} validados + {fmt(admitted)} admitidos de {fmt(rows.length)} alumnos
            </small>
          </button>

          <button
            type="button"
            onClick={() => onOpenPostventa('Admitido')}
            className="flex flex-col gap-1.5 rounded-[9px] border border-[#e2e9f0] border-l-4 border-l-[#13705c] bg-gradient-to-r from-[#eff8f4] to-white p-4 text-left transition-colors hover:border-[#13705c]"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[13px] font-bold text-[#13283d]">
                Avance de admitidos
              </span>
              <strong className="text-[26px] font-extrabold tracking-[-0.03em] tabular-nums text-[#13705c]">
                {pct(admitted, rows.length)}
              </strong>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#d8ede4]">
              <div
                className="h-full rounded-full bg-[#13705c] transition-all"
                style={{
                  width: `${rows.length ? Math.min(100, (admitted * 100) / rows.length) : 0}%`,
                }}
              />
            </div>
            <small className="text-[12px] text-[#5f7286]">
              {fmt(admitted)} admitidos de {fmt(rows.length)} alumnos
            </small>
          </button>
        </div>
      </Panel>

      <SourceMetricStrip
        rows={rows}
        ev={ev}
        onRouteAttendance={(f, src) => onRouteAttendance(f, src)}
      />

      <RecompraNoticeStrip
        count={recompraCount}
        scopeLabel={DIRECTOR_CAMPUS}
        onOpen={onOpenRecompra}
      />

      {/* 4. Actionable Follow-up: Postventa & Banner Tickets */}
      <Panel
        title="Avance postventa"
        subtitle={`${fmt(ilocalizables)} ${ilocalizables === 1 ? 'alumno ilocalizable' : 'alumnos ilocalizables'} · ${fmt(pendingNotices)} ${pendingNotices === 1 ? 'aviso pendiente' : 'avisos pendientes'} · ECATEPEC`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => onOpenPostventa('Ilocalizable')}>
              <Headphones className="h-4 w-4" /> Ver ilocalizables
            </Button>
            {pendingNotices > 0 && (
              <Button onClick={() => onOpenPostventa('', true)}>
                Avisos pendientes · {pendingNotices}
              </Button>
            )}
            <Button onClick={() => onOpenPostventa('')}>Ver todos los estatus</Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => onRouteAttendance('Discrepancias', 'director')}
            className="flex flex-col items-start rounded-[10px] border border-[#d6e0ea] bg-white p-3.5 text-left transition-colors hover:border-[#86b2e9] hover:bg-[#f5f9ff]"
          >
            <strong className="flex items-center gap-1.5 text-[13.5px] font-bold text-[#13283d]">
              <AlertTriangle className="h-4 w-4 text-[#b56d12]" /> Revisar diferencias
            </strong>
            <small className="mt-1 text-[12px] text-[#5f7286]">
              Director vs. evidencia biométrica
            </small>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('tickets')}
            className="flex flex-col items-start rounded-[10px] border border-[#d6e0ea] bg-white p-3.5 text-left transition-colors hover:border-[#86b2e9] hover:bg-[#f5f9ff]"
          >
            <strong className="flex items-center gap-1.5 text-[13.5px] font-bold text-[#13283d]">
              <TicketIcon className="h-4 w-4 text-[#1764ce]" /> Mis solicitudes · {openTicketCount}
            </strong>
            <small className="mt-1 text-[12px] text-[#5f7286]">
              Consultar respuesta de Banner
            </small>
          </button>

          <button
            type="button"
            onClick={onNewTicket}
            className="flex flex-col items-start rounded-[10px] border border-[#d6e0ea] bg-white p-3.5 text-left transition-colors hover:border-[#86b2e9] hover:bg-[#f5f9ff]"
          >
            <strong className="flex items-center gap-1.5 text-[13.5px] font-bold text-[#13283d]">
              <FilePlus2 className="h-4 w-4 text-[#13835c]" /> Nueva solicitud
            </strong>
            <small className="mt-1 text-[12px] text-[#5f7286]">
              Levantar folio para Banner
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
        Datos ficticios de demostración. La fuente biométrica es de solo lectura para directores. * Consolidada provisional: cuenta un Sí de cualquiera de las fuentes, manteniendo visibles las discrepancias.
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
