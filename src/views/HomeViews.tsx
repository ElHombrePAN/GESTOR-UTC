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
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import {
  BarChart,
  CHART_COLORS,
  ChartLegend,
  ColumnChart,
  DonutChart,
} from '../components/Charts.tsx';
import { FilterDrawer } from '../components/FilterDrawer.tsx';
import {
  Button,
  MetricCard,
  PageHeader,
  Panel,
  SegmentedControl,
  StatusBadge,
} from '../components/ui.tsx';
import {
  compareAttendance,
  computeCohortRecoveryFunnel,
  computeCounts,
  computeDailyEvolutionAndProjection,
  computeDocumentSummary,
  computeZoneSummary,
  evaluateCampusModule,
  fmt,
  getAttendanceVal,
  getPvStatus,
  isEligibleForCapture,
  isTaskPendingNotice,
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
  CampusGoal,
  CampusRolloutConfig,
  CutRecord,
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
        label="Asistencia consolidada"
        value={pct(consYes, rows.length)}
        hint={`${fmt(consYes)} alumnos · Dir. o Bio`}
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

function activeCutLabel(cutHistory: CutRecord[] = []): string {
  const active = cutHistory.find((c) => !c.reversed);
  return active ? active.id : 'Base inicial';
}

export function EvolutionProjectionPanel({
  rows,
  goals,
  cutHistory,
  scopeLabel,
  defaultMode = 'cumulative',
}: {
  rows: StudentRecord[];
  goals: CampusGoal[];
  cutHistory: CutRecord[];
  scopeLabel?: string;
  defaultMode?: 'cumulative' | 'daily';
}) {
  const [windowDays, setWindowDays] = useState<30 | 90>(90);
  const [chartMode, setChartMode] = useState<'cumulative' | 'daily'>(defaultMode);
  const [dailyMetric, setDailyMetric] = useState<'paid' | 'validated' | 'admitted'>('paid');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const evo = useMemo(
    () => computeDailyEvolutionAndProjection(rows, goals, cutHistory, windowDays, 14),
    [rows, goals, cutHistory, windowDays],
  );
  const cutLbl = activeCutLabel(cutHistory);

  const pts = evo.points;
  const activePoint = hoverIdx !== null && pts[hoverIdx] ? pts[hoverIdx] : null;

  // Cumulative SVG chart coordinates (wide full-bleed viewBox so chart spans 100% of card width)
  const svgW = 1060;
  const svgH = 186;
  const padL = 42;
  const padR = 12;
  const padT = 12;
  const padB = 26;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxDataVal = Math.max(
    1,
    evo.currentNi,
    ...pts.map((p) => Math.max(p.cumulativeNi, p.cumulativeValidated, p.cumulativeAdmitted)),
  );
  const showTargetLine = evo.targetNi > 0 && evo.targetNi <= maxDataVal * 1.45;
  const yMax = Math.max(1, showTargetLine ? Math.max(maxDataVal, evo.targetNi) : maxDataVal);
  const yMaxNice = Math.ceil(yMax * 1.08);

  const xAt = (idx: number) =>
    pts.length <= 1 ? padL : padL + (idx / (pts.length - 1)) * plotW;
  const yAt = (val: number) => padT + plotH - (Math.min(val, yMaxNice) / yMaxNice) * plotH;

  const buildPolyline = (getter: (p: (typeof pts)[number]) => number) =>
    pts.map((p, i) => `${xAt(i).toFixed(1)},${yAt(getter(p)).toFixed(1)}`).join(' ');

  const paidLine = buildPolyline((p) => p.cumulativeNi);
  const valLine = buildPolyline((p) => p.cumulativeValidated);
  const admLine = buildPolyline((p) => p.cumulativeAdmitted);
  const paidArea =
    pts.length > 1
      ? `${padL},${(padT + plotH).toFixed(1)} ${paidLine} ${(padL + plotW).toFixed(1)},${(padT + plotH).toFixed(1)}`
      : '';

  const dailyValueOf = (p: (typeof pts)[number]) =>
    dailyMetric === 'paid' ? p.paid : dailyMetric === 'validated' ? p.validated : p.admitted;
  const maxDaily = Math.max(1, ...pts.map(dailyValueOf));
  const dailyBarColor =
    dailyMetric === 'paid'
      ? 'bg-[#256cc8]/85 hover:bg-[#1764ce]'
      : dailyMetric === 'validated'
        ? 'bg-[#0e9488]/85 hover:bg-[#0b7a70]'
        : 'bg-[#13835c]/85 hover:bg-[#0e6a4a]';
  const dailyMetricLabel =
    dailyMetric === 'paid'
      ? 'Venta (NI)'
      : dailyMetric === 'validated'
        ? 'Validación (V+A)'
        : 'Admisión';

  const handleSvgPointer = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!pts.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * svgW;
    const clamped = Math.max(padL, Math.min(padL + plotW, relX));
    const idx = Math.round(((clamped - padL) / plotW) * (pts.length - 1));
    setHoverIdx(Math.max(0, Math.min(pts.length - 1, idx)));
  };

  const yTicks = [0, Math.round(yMaxNice / 2), yMaxNice];

  return (
    <Panel
      title={`Evolución de venta, validación y admisión (${windowDays} días)`}
      subtitle={`${scopeLabel ? `${scopeLabel} · ` : ''}Corte: ${cutLbl} · ${evo.projectionMethod}`}
      action={
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            ariaLabel="Modo de gráfica de evolución"
            value={chartMode}
            onChange={(v) => {
              setChartMode(v === 'daily' ? 'daily' : 'cumulative');
              setHoverIdx(null);
            }}
            options={[
              { value: 'cumulative', label: 'Acumulado' },
              { value: 'daily', label: 'Diario' },
            ]}
          />
          <SegmentedControl
            ariaLabel="Ventana de evolución diaria"
            value={String(windowDays)}
            onChange={(v) => {
              setWindowDays(v === '30' ? 30 : 90);
              setHoverIdx(null);
            }}
            options={[
              { value: '30', label: '30 días' },
              { value: '90', label: '90 días' },
            ]}
          />
        </div>
      }
    >
      <div className="mb-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-[9px] border border-[#e4ebf3] bg-[#f8fbff] p-3">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5f7286]">
            <span className="h-2 w-2 rounded-[2px] bg-[#1d65bd]" />
            Venta (Base NI)
          </span>
          <strong className="mt-0.5 block text-[20px] font-extrabold tabular-nums text-[#13283d]">
            {fmt(evo.currentNi)}
          </strong>
          <small className="text-[11px] tabular-nums text-[#5f7286]">
            {evo.deltaVsPreviousCut !== null
              ? `Delta corte: ${evo.deltaVsPreviousCut >= 0 ? '+' : ''}${fmt(evo.deltaVsPreviousCut)} · ${evo.dailyPace14d}/día`
              : `+${fmt(evo.recentPaid14d)} en 14 d · ${evo.dailyPace14d}/día`}
          </small>
        </div>

        <div className="rounded-[9px] border border-[#e4ebf3] bg-[#f7fcfc] p-3">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5f7286]">
            <span className="h-2 w-2 rounded-[2px] bg-[#0e9488]" />
            Validación (V + A)
          </span>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <strong className="text-[20px] font-extrabold tabular-nums text-[#0b7a70]">
              {fmt(evo.currentValidated)}
            </strong>
            <span className="text-[12px] font-bold tabular-nums text-[#0e9488]">
              {pct(evo.currentValidated, evo.currentNi)}
            </span>
          </div>
          <small className="text-[11px] tabular-nums text-[#5f7286]">
            +{fmt(evo.recentValidated14d)} en 14 d · {evo.dailyValidatedPace14d}/día
          </small>
        </div>

        <div className="rounded-[9px] border border-[#e4ebf3] bg-[#f7fcf9] p-3">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5f7286]">
            <span className="h-2 w-2 rounded-[2px] bg-[#13835c]" />
            Admisión
          </span>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <strong className="text-[20px] font-extrabold tabular-nums text-[#13705c]">
              {fmt(evo.currentAdmitted)}
            </strong>
            <span className="text-[12px] font-bold tabular-nums text-[#13835c]">
              {pct(evo.currentAdmitted, evo.currentNi)}
            </span>
          </div>
          <small className="text-[11px] tabular-nums text-[#5f7286]">
            +{fmt(evo.recentAdmitted14d)} en 14 d · {evo.dailyAdmittedPace14d}/día
          </small>
        </div>

        <div className="rounded-[9px] border border-[#e4ebf3] bg-[#fafcfe] p-3">
          <span className="block text-[11px] font-semibold text-[#5f7286]">
            Meta y proyección (+{evo.horizonDays} d)
          </span>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <strong className="text-[20px] font-extrabold tabular-nums text-[#1764ce]">
              {fmt(evo.projectedEndOfCycle)}
            </strong>
            {evo.targetNi > 0 && (
              <span className="text-[11.5px] font-semibold tabular-nums text-[#52657b]">
                / meta {fmt(evo.targetNi)}
              </span>
            )}
          </div>
          <small className="text-[11px] tabular-nums text-[#5f7286]">
            {evo.targetNi > 0
              ? evo.gapToTarget > 0
                ? `Avance ${pct(evo.currentNi, evo.targetNi)} · Faltan ${fmt(evo.gapToTarget)}`
                : `Meta cubierta (${pct(evo.currentNi, evo.targetNi)})`
              : 'Sin meta asignada para esta selección'}
          </small>
        </div>
      </div>

      {/* Interactive Chart Card */}
      <div className="rounded-[9px] border border-[#e8eef5] bg-[#fbfdff] px-3 pt-2.5 pb-2.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
          {chartMode === 'cumulative' ? (
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[#455a70]">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <span className="h-[2.5px] w-3.5 rounded-full bg-[#1d65bd]" />
                Venta (NI)
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <span className="h-[2.5px] w-3.5 rounded-full bg-[#0e9488]" />
                Validación (V+A)
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <span className="h-[2.5px] w-3.5 rounded-full bg-[#13835c]" />
                Admisión
              </span>
              {showTargetLine && (
                <span className="inline-flex items-center gap-1.5 text-[#6d8094]">
                  <span className="w-3.5 border-t border-dashed border-[#7c90a6]" />
                  Meta ({fmt(evo.targetNi)})
                </span>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#5f7286]">Altas diarias de:</span>
              {(
                [
                  ['paid', 'Venta'],
                  ['validated', 'Validación'],
                  ['admitted', 'Admisión'],
                ] as const
              ).map(([key, lbl]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={dailyMetric === key}
                  onClick={() => setDailyMetric(key)}
                  className={`rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                    dailyMetric === key
                      ? 'border-[#1764ce] bg-[#eff5fd] text-[#1055b7]'
                      : 'border-[#dce5ef] bg-white text-[#52657b] hover:bg-[#f4f8fd]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}

          <div className="text-[11px] tabular-nums text-[#52657b]">
            {activePoint ? (
              <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <b className="text-[#13283d]">{activePoint.label}</b>
                <span className="text-[#1d65bd]">
                  Venta: <b>{fmt(activePoint.cumulativeNi)}</b>
                  {activePoint.paid > 0 ? ` (+${activePoint.paid})` : ''}
                </span>
                <span className="text-[#0b7a70]">
                  Val.: <b>{fmt(activePoint.cumulativeValidated)}</b>
                  {activePoint.validated > 0 ? ` (+${activePoint.validated})` : ''}
                </span>
                <span className="text-[#13705c]">
                  Adm.: <b>{fmt(activePoint.cumulativeAdmitted)}</b>
                  {activePoint.admitted > 0 ? ` (+${activePoint.admitted})` : ''}
                </span>
              </span>
            ) : chartMode === 'cumulative' ? (
              <span>Pasa el cursor sobre la gráfica para ver el corte de cada fecha</span>
            ) : (
              <span>
                Pico diario ({dailyMetricLabel}): <b>{fmt(maxDaily)}</b>
              </span>
            )}
          </div>
        </div>

        {pts.length > 0 && evo.currentNi > 0 ? (
          chartMode === 'cumulative' ? (
            <div>
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="block h-auto w-full select-none"
                role="img"
                aria-label={`Evolución acumulada de venta, validación y admisión en ${windowDays} días`}
                onMouseMove={handleSvgPointer}
                onMouseLeave={() => setHoverIdx(null)}
              >
                <defs>
                  <linearGradient id="utcVentaArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1d65bd" stopOpacity="0.14" />
                    <stop offset="100%" stopColor="#1d65bd" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {yTicks.map((t) => {
                  const y = yAt(t);
                  return (
                    <g key={t}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={padL + plotW}
                        y2={y}
                        stroke="#e6edf5"
                        strokeWidth="1"
                      />
                      <text
                        x={padL - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        fill="#7a8fa6"
                        fontSize="10.5"
                        fontFamily="system-ui, sans-serif"
                      >
                        {fmt(t)}
                      </text>
                    </g>
                  );
                })}

                {showTargetLine && (
                  <g>
                    <line
                      x1={padL}
                      y1={yAt(evo.targetNi)}
                      x2={padL + plotW}
                      y2={yAt(evo.targetNi)}
                      stroke="#7c90a6"
                      strokeWidth="1.2"
                      strokeDasharray="4 4"
                    />
                  </g>
                )}

                {paidArea && <polygon points={paidArea} fill="url(#utcVentaArea)" />}
                <polyline
                  fill="none"
                  stroke="#1d65bd"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={paidLine}
                />
                <polyline
                  fill="none"
                  stroke="#0e9488"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={valLine}
                />
                <polyline
                  fill="none"
                  stroke="#13835c"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={admLine}
                />

                {hoverIdx !== null && activePoint && (
                  <g>
                    <line
                      x1={xAt(hoverIdx)}
                      y1={padT}
                      x2={xAt(hoverIdx)}
                      y2={padT + plotH}
                      stroke="#94a3b8"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={xAt(hoverIdx)}
                      cy={yAt(activePoint.cumulativeNi)}
                      r="4"
                      fill="#1d65bd"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={xAt(hoverIdx)}
                      cy={yAt(activePoint.cumulativeValidated)}
                      r="3.8"
                      fill="#0e9488"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={xAt(hoverIdx)}
                      cy={yAt(activePoint.cumulativeAdmitted)}
                      r="3.8"
                      fill="#13835c"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                  </g>
                )}

                {pts.length > 1 && (
                  <g fill="#6d8094" fontSize="10.5" fontFamily="system-ui, sans-serif">
                    <text x={padL} y={svgH - 6} textAnchor="start">
                      {pts[0].label}
                    </text>
                    <text x={padL + plotW / 2} y={svgH - 6} textAnchor="middle">
                      {pts[Math.floor(pts.length / 2)].label}
                    </text>
                    <text x={padL + plotW} y={svgH - 6} textAnchor="end">
                      {pts[pts.length - 1].label}
                    </text>
                  </g>
                )}
              </svg>
            </div>
          ) : (
            <div>
              <div
                className="flex h-[112px] items-end gap-[2px] overflow-hidden"
                role="img"
                aria-label={`Serie diaria de ${dailyMetricLabel} en ${windowDays} días con pico de ${maxDaily}`}
                onMouseLeave={() => setHoverIdx(null)}
              >
                {pts.map((pt, idx) => {
                  const val = dailyValueOf(pt);
                  const hPct = Math.max(4, Math.round((val / maxDaily) * 100));
                  return (
                    <div
                      key={pt.day}
                      onMouseEnter={() => setHoverIdx(idx)}
                      title={`${pt.label}: Venta +${pt.paid} · Validación +${pt.validated} · Admisión +${pt.admitted}`}
                      className={`flex-1 rounded-t-[2px] transition-colors ${
                        val > 0 ? dailyBarColor : 'bg-[#dce5ef]'
                      }`}
                      style={{ height: `${val > 0 ? hPct : 3}%` }}
                    />
                  );
                })}
              </div>
              {pts.length > 1 && (
                <div className="mt-1.5 flex items-center justify-between text-[10.5px] tabular-nums text-[#6d8094]">
                  <span>{pts[0].label}</span>
                  <span>{pts[Math.floor(pts.length / 2)].label}</span>
                  <span>{pts[pts.length - 1].label}</span>
                </div>
              )}
            </div>
          )
        ) : (
          <div className="py-6 text-center text-[12.5px] text-[#5f7286]">
            Sin registros NI en la selección actual para graficar evolución.
          </div>
        )}
      </div>
    </Panel>
  );
}

export function CohortRecoveryFunnelPanel({
  rows,
  teamTasks,
  pvDemoContact,
  ev,
  onOpenStudent,
}: {
  rows: StudentRecord[];
  teamTasks: Record<string, TeamTask>;
  pvDemoContact: Record<string, PostventaStatus>;
  ev: string;
  onOpenStudent?: (opp: string) => void;
}) {
  const funnel = useMemo(
    () => computeCohortRecoveryFunnel(rows, teamTasks, pvDemoContact, ev),
    [rows, teamTasks, pvDemoContact, ev],
  );
  const [selectedStageKey, setSelectedStageKey] = useState<string>('');
  const selectedStage = funnel.stages.find((s) => s.key === selectedStageKey) || null;

  return (
    <Panel
      title="Embudo de recuperación por cohorte (Postventa)"
      subtitle={`${funnel.cohortDescription} Solo aviso enviado: ${fmt(funnel.noticeOnlyCount)} · Recuperación confirmada: ${fmt(funnel.confirmedRecoveryCount)}.`}
    >
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {funnel.stages.map((st, idx) => {
          const active = selectedStageKey === st.key;
          return (
            <button
              key={st.key}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedStageKey(active ? '' : st.key)}
              className={`flex flex-col justify-between gap-2 rounded-[10px] border p-3.5 text-left transition-colors ${
                active
                  ? 'border-[#1764ce] bg-[#eff5fd] ring-1 ring-inset ring-[#1764ce]/20'
                  : 'border-[#e2e9f0] bg-white hover:border-[#9ebde5] hover:bg-[#fafdff]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#52657b]">
                  Etapa {idx + 1}
                </span>
                <span className="rounded-[4px] bg-[#edf2f7] px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums text-[#355575]">
                  {st.rateFromStart}%
                </span>
              </div>
              <div>
                <div className="text-[12.5px] font-bold text-[#13283d]">{st.label}</div>
                <strong
                  className={`mt-1 block text-[24px] font-extrabold leading-none tabular-nums ${
                    st.key === 'recovered'
                      ? 'text-[#13705c]'
                      : st.key === 'contacted'
                        ? 'text-[#1764ce]'
                        : st.key === 'noticed'
                          ? 'text-[#b56d12]'
                          : 'text-[#13283d]'
                  }`}
                >
                  {fmt(st.count)}
                </strong>
              </div>
              <small className="text-[11px] leading-snug text-[#5f7286]">{st.description}</small>
            </button>
          );
        })}
      </div>

      {selectedStage && (
        <div className="mt-3.5 rounded-[10px] border border-[#dce6f2] bg-[#f8fbff] p-3.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[12.5px] font-bold text-[#13283d]">
              Detalle de cohorte: {selectedStage.label} ({fmt(selectedStage.count)})
            </div>
            <button
              type="button"
              onClick={() => setSelectedStageKey('')}
              className="text-[11.5px] font-semibold text-[#1764ce] hover:underline"
            >
              Cerrar detalle
            </button>
          </div>
          {selectedStage.records.length > 0 ? (
            <div className="utc-scroll overflow-x-auto">
              <table className="w-full border-collapse text-[12px] whitespace-nowrap">
                <thead>
                  <tr className="bg-[#edf3fa] text-[10.5px] font-bold uppercase text-[#52657b]">
                    <th className="px-2.5 py-2 text-left">Oportunidad / Matrícula</th>
                    <th className="px-2.5 py-2 text-left">Alumno</th>
                    <th className="px-2.5 py-2 text-left">Campus</th>
                    <th className="px-2.5 py-2 text-left">Estatus académico</th>
                    <th className="px-2.5 py-2 text-left">Asesor</th>
                    <th className="px-2.5 py-2 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedStage.records.slice(0, 12).map((r) => (
                    <tr key={r.opp} className="border-t border-[#e5edf5] bg-white">
                      <td className="px-2.5 py-2 font-mono text-[11.5px] text-[#355575]">
                        <div className="font-bold text-[#1764ce]">{r.id}</div>
                        <div className="text-[10.5px] text-[#66788a]">{r.opp}</div>
                      </td>
                      <td className="px-2.5 py-2 font-semibold text-[#13283d]">{r.name}</td>
                      <td className="px-2.5 py-2 text-[#46586a]">{r.campus}</td>
                      <td className="px-2.5 py-2">
                        <StatusBadge value={r.status} />
                      </td>
                      <td className="px-2.5 py-2 text-[#46586a]">{r.advisor}</td>
                      <td className="px-2.5 py-2 text-right">
                        {onOpenStudent && (
                          <Button size="sm" onClick={() => onOpenStudent(r.opp)}>
                            Ver ficha
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="m-0 py-2 text-[12px] text-[#5f7286]">
              Sin oportunidades en esta etapa bajo los filtros actuales.
            </p>
          )}
        </div>
      )}
    </Panel>
  );
}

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
  cutHistory = [],
  campusModules,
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
  cutHistory?: CutRecord[];
  campusModules?: CampusRolloutConfig;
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
  onOpenStudent: (oppOrId: string) => void;
  onMarkStudent: (oppOrId: string, val: 'Sí' | 'No') => void;
  onNewTicket: () => void;
  onNavigate: (p: PageId) => void;
  onExportCsv: () => void;
}) {
  const [quickQuery, setQuickQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const attModule = evaluateCampusModule(campusModules, 'attendance');
  const pvModule = evaluateCampusModule(campusModules, 'postventa');
  const attendanceEnabled = attModule.enabled;

  const admitted = rows.filter((r) => getPvStatus(r, pvDemoContact) === 'Admitido').length;
  const validated = rows.filter((r) => getPvStatus(r, pvDemoContact) === 'Validado').length;
  const ilocalizables = rows.filter(
    (r) => getPvStatus(r, pvDemoContact) === 'Ilocalizable',
  ).length;
  const actionablePvCount = rows.filter((r) =>
    ACTIONABLE_PV_SET.has(getPvStatus(r, pvDemoContact)),
  ).length;
  const pendingNotices = rows.filter((r) => isTaskPendingNotice(teamTasks[r.opp])).length;

  const dirYes = sourceYesCount(rows, ev, 'director');
  const bioYes = sourceYesCount(rows, ev, 'bio');
  const diffCount = rows.filter((r) => compareAttendance(r, ev) === 'Diferencia').length;
  const missDir = rows.filter((r) => compareAttendance(r, ev) === 'Falta director').length;

  const docSummary = useMemo(() => computeDocumentSummary(rows), [rows]);
  const cutLbl = activeCutLabel(cutHistory);

  const openTickets = useMemo(() => tickets.filter(isPendingTicket), [tickets]);
  const plantelTurnTickets = useMemo(
    () => tickets.filter((t) => ticketResponsibility(t) === 'Plantel').length,
    [tickets],
  );

  const windowInfo = summarizeCampusEventWindow(calendarRules, DIRECTOR_CAMPUS, ev);

  const matriculaCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of [...rows, ...recompraRows]) {
      map.set(r.id, (map.get(r.id) || 0) + 1);
    }
    return map;
  }, [rows, recompraRows]);

  // Instant universal search across NI & RI students (including opp)
  const liveMatches = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    const niHits = rows.filter((r) =>
      `${r.id} ${r.opp} ${r.name} ${r.program} ${r.turn}`.toLowerCase().includes(q),
    );
    const riHits = recompraRows.filter((r) =>
      `${r.id} ${r.opp} ${r.name} ${r.program} ${r.turn}`.toLowerCase().includes(q),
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
    const exactOpp = [...rows, ...recompraRows].find(
      (r) => r.opp.toLowerCase() === q.toLowerCase(),
    );
    if (exactOpp) {
      setSearchOpen(false);
      onOpenStudent(exactOpp.opp);
      return;
    }
    const exactMat = [...rows, ...recompraRows].filter(
      (r) => r.id.toLowerCase() === q.toLowerCase(),
    );
    if (exactMat.length === 1) {
      setSearchOpen(false);
      onOpenStudent(exactMat[0].opp);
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
              {attendanceEnabled
                ? 'Buscar alumno o iniciar pase de lista'
                : 'Buscar alumno o registrar contacto previo'}
            </h2>
            <p className="mt-0.5 mb-0 text-[12.5px] text-[#5f7286]">
              {attendanceEnabled
                ? 'Escribe matrícula o nombre para abrir su ficha 360° o confirmar asistencia al instante.'
                : 'Escribe matrícula o nombre para abrir su ficha 360° y dar seguimiento previo al inicio de clases.'}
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
                            isEligibleForCapture(
                              calendarRules,
                              r,
                              ev,
                              'director',
                              undefined,
                              campusModules,
                            );
                          return (
                            <li
                              key={r.opp}
                              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[12.5px] hover:bg-[#f6faff]"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setSearchOpen(false);
                                  onOpenStudent(r.opp);
                                }}
                                className="min-w-0 flex-1 text-left"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono text-[12px] font-bold text-[#1764ce]">
                                    {r.id}
                                  </span>
                                  <span className="truncate font-semibold text-[#13283d]">
                                    {r.name}
                                  </span>
                                  {(matriculaCounts.get(r.id) || 0) > 1 && (
                                    <span className="rounded-[4px] bg-[#fff4dd] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#92600d]">
                                      {r.period} · …{r.opp.slice(-6)}
                                    </span>
                                  )}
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
                                    onClick={() => onMarkStudent(r.opp, 'Sí')}
                                  >
                                    <Check className="h-3.5 w-3.5" /> Sí
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    setSearchOpen(false);
                                    onOpenStudent(r.opp);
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
            {attendanceEnabled ? (
              <>
                <Button variant="primary" onClick={() => onRouteAttendance('Todos', 'director')}>
                  <CheckSquare className="h-4 w-4" /> Pasar lista ({ev})
                </Button>
                <Button onClick={onOpenBulk}>
                  <Upload className="h-4 w-4" /> Pegar matrículas
                </Button>
              </>
            ) : (
              <>
                {pvModule.enabled && (
                  <Button variant="primary" onClick={() => onOpenPostventa()}>
                    <Headphones className="h-4 w-4" /> Avance postventa y contacto
                  </Button>
                )}
                <span className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#edd8b4] bg-[#fffaf0] px-3 py-1.5 text-[12px] font-semibold text-[#8c5a0c]">
                  <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                  {attModule.status === 'Programado'
                    ? `Captura de asistencia habilita el ${attModule.shortDateLabel}`
                    : 'Captura de asistencia deshabilitada por Administración'}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col justify-between gap-2.5 rounded-[10px] border border-[#e4ecf4] bg-[#f7fafe] p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#5f7286]">
                {attendanceEnabled ? 'Evento activo' : 'Etapa 2 · Asistencia'}
              </span>
              <strong className="mt-0.5 block text-[16px] font-bold text-[#13283d]">{ev}</strong>
            </div>
            <StatusBadge
              value={
                !attendanceEnabled
                  ? attModule.status === 'Programado'
                    ? 'Programada'
                    : 'Cerrada'
                  : windowInfo.status === 'Parcial'
                    ? 'Programada'
                    : windowInfo.status
              }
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
              {attendanceEnabled
                ? windowInfo.summaryText
                : attModule.status === 'Programado'
                  ? `Habilita el ${attModule.shortDateLabel} (en ${attModule.daysUntil} ${attModule.daysUntil === 1 ? 'día' : 'días'})`
                  : 'Módulo deshabilitado por Administración'}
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

      {/* 3. Pulso del campus — 4 Equal-Weight KPI Cards with explicit numerator/denominator & provenance */}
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
          <div className="flex items-baseline justify-between gap-2">
            <strong className="text-[26px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[#13283d]">
              {pct(admitted + validated, rows.length)}
            </strong>
            <span className="text-[12px] font-bold tabular-nums text-[#245ea5]">
              {fmt(admitted + validated)} de {fmt(rows.length)}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e3ecf7]">
            <div
              className="h-full rounded-full bg-[#245ea5] transition-all"
              style={{ width: `${admissionPct}%` }}
            />
          </div>
          <small className="text-[11.5px] tabular-nums text-[#5f7286]">
            Admitidos: <b className="text-[#13705c]">{fmt(admitted)} de {fmt(rows.length)}</b> ({pct(admitted, rows.length)}) · {fmt(validated)} validados
          </small>
          <span className="text-[10px] text-[#7a8fa6]">
            Corte: {cutLbl} · Base NI · Postventa / Salesforce
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            attModule.visibleToCampus
              ? onRouteAttendance('Todos', 'director')
              : onOpenPostventa()
          }
          className="flex flex-col justify-between gap-2 rounded-[12px] border border-[#e2e9f0] bg-white p-4 text-left shadow-[0_2px_10px_rgba(19,40,61,0.04)] transition-colors hover:border-[#8cc7b4]"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-[12px] font-semibold text-[#52657b]">
              Asistencia · {ev}
            </span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#8ea2b8]" />
          </div>
          {attendanceEnabled ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <strong className="text-[26px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[#13283d]">
                  {pct(dirYes, rows.length)}
                </strong>
                <span className="text-[12px] font-bold tabular-nums text-[#0f9f89]">
                  {fmt(dirYes)} de {fmt(rows.length)}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#dcedea]">
                <div
                  className="h-full rounded-full bg-[#0f9f89] transition-all"
                  style={{ width: `${attendancePct}%` }}
                />
              </div>
              <small className="text-[11.5px] tabular-nums text-[#5f7286]">
                Director {fmt(dirYes)} · Biométrico {fmt(bioYes)} ({pct(bioYes, rows.length)})
              </small>
              <span className="text-[10px] text-[#7a8fa6]">
                Corte: {cutLbl} · Evidencias separadas
              </span>
            </>
          ) : (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <strong className="text-[20px] font-extrabold leading-tight tracking-[-0.02em] text-[#92600d]">
                  {attModule.status === 'Programado' ? 'Programada' : 'Inactiva'}
                </strong>
                {attModule.status === 'Programado' && (
                  <span className="text-[12px] font-bold tabular-nums text-[#92600d]">
                    {attModule.compactDateLabel}
                  </span>
                )}
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#f4ebd8]" />
              <small className="text-[11.5px] text-[#5f7286]">
                {attModule.status === 'Programado'
                  ? `Captura habilitada el ${attModule.shortDateLabel}`
                  : 'Módulo oculto por Administración'}
              </small>
              <span className="text-[10px] text-[#7a8fa6]">
                Etapa 2 · Activación controlada por Admin
              </span>
            </>
          )}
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
          <div className="flex items-baseline justify-between gap-2">
            <strong className="text-[26px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[#13283d]">
              {pct(docSummary.readyCount, docSummary.total)}
            </strong>
            <span className="text-[12px] font-bold tabular-nums text-[#13705c]">
              {fmt(docSummary.readyCount)} de {fmt(docSummary.total)}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#dff1e9]">
            <div
              className="h-full rounded-full bg-[#13705c] transition-all"
              style={{ width: `${docsReadyPct}%` }}
            />
          </div>
          <small className="text-[11.5px] tabular-nums text-[#5f7286]">
            {fmt(docSummary.completos)} docs completos · {fmt(docSummary.termsAccepted)} TyC
          </small>
          <span className="text-[10px] text-[#7a8fa6]">
            Corte: {cutLbl} · Documentos + TyC
          </span>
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
          <span className="text-[10px] text-[#7a8fa6]">
            Corte: {cutLbl} · Exclusión RI activa
          </span>
        </button>
      </section>

      {/* 4. Actionable Daily Triage Strip: Tu lista de pendientes hoy */}
      <Panel
        title="Tu lista de pendientes hoy"
        subtitle="Prioridades accionables de tu campus; pulsa cualquier tarjeta para atenderla."
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {attendanceEnabled ? (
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
          ) : (
            <button
              type="button"
              onClick={() =>
                attModule.visibleToCampus
                  ? onRouteAttendance('Todos', 'director')
                  : onOpenPostventa()
              }
              className="flex flex-col justify-between gap-2 rounded-[10px] border border-[#edd8b4] bg-[#fffcf5] p-3.5 text-left transition-colors hover:border-[#d6b274]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#13283d]">
                  <CalendarDays className="h-4 w-4 shrink-0 text-[#b56d12]" />
                  Asistencia
                </span>
                <span className="rounded-[5px] bg-[#fff4dd] px-2 py-0.5 text-[11px] font-extrabold text-[#92600d]">
                  {attModule.status === 'Programado' ? attModule.compactDateLabel : 'Inactiva'}
                </span>
              </div>
              <small className="text-[11.5px] text-[#5f7286]">
                {attModule.status === 'Programado'
                  ? `Se habilita el ${attModule.shortDateLabel} · Etapa 2`
                  : 'Módulo deshabilitado por Administración'}
              </small>
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenDocuments({ doc: 'Todos', terms: 'Atencion' })}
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

      {/* 5. Operational Charts (only rendered once attendance capture stage is active) */}
      {attendanceEnabled && (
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
      )}
    </div>
  );
}

// 2. OPERATIONS HOME — Multi-campus comparative overview with provenance, evolution & projection
export function OperationsHomeView({
  rows,
  recompraCount,
  ev,
  events,
  officialSource,
  filters,
  campuses,
  goals = [],
  cutHistory = [],
  pvDemoContact = {},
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
  goals?: CampusGoal[];
  cutHistory?: CutRecord[];
  pvDemoContact?: Record<string, PostventaStatus>;
  onEventChange: (e: string) => void;
  onFiltersChange: (f: Filters) => void;
  onClearFilters: () => void;
  onSelectCampus: (campus: string) => void;
  onOpenRecompra: () => void;
  onExportCsv: () => void;
}) {
  const [zoneChartMode, setZoneChartMode] = useState<'attendance' | 'admission' | 'contact'>(
    'attendance',
  );
  const cutLbl = activeCutLabel(cutHistory);
  const campusZoneLookup = useMemo(() => {
    const map = new Map<string, ZoneName>();
    for (const [campus, zone] of campuses) map.set(campus, zone);
    return map;
  }, [campuses]);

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
  const singleZone = filters.zone.length === 1 ? filters.zone[0] : '';

  const zoneSummaries = useMemo(
    () => computeZoneSummary(rows, ev, officialSource, goals, campuses, pvDemoContact),
    [rows, ev, officialSource, goals, campuses, pvDemoContact],
  );

  const handleToggleZone = (zone: ZoneName) => {
    if (singleZone === zone && filters.campus.length === 0) {
      onFiltersChange({ ...filters, zone: [] });
      return;
    }
    onFiltersChange({ ...filters, zone: [zone], campus: [] });
  };

  const zoneColumns = zoneSummaries.map((z) => ({
    label: z.zone,
    values:
      zoneChartMode === 'attendance'
        ? [z.directorRate, z.bioRate]
        : zoneChartMode === 'admission'
          ? [z.combinedRate, z.admittedRate]
          : [z.pvLocatedRate, z.directorLocatedRate],
    onClick: () => handleToggleZone(z.zone),
  }));

  const focusList = Array.from(campusGroups.entries())
    .map(([campus, list]) => {
      const { adm, val } = computeCounts(list, ev, officialSource);
      const differences = list.filter((r) => compareAttendance(r, ev) === 'Diferencia').length;
      return {
        campus,
        zone: list[0]?.zone || campusZoneLookup.get(campus) || '',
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
        subtitle={`Admisión y asistencia · ${ev}${singleZone ? ` · Zona ${singleZone}` : ''}${singleCampus ? ` · ${singleCampus}` : ''}`}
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
            {singleZone && (
              <Button onClick={() => onFiltersChange({ ...filters, zone: [] })}>
                <RotateCcw className="h-3.5 w-3.5" /> Ver todas las zonas
              </Button>
            )}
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
            label: singleCampus
              ? `Base · ${singleCampus}`
              : singleZone
                ? `Base · Zona ${singleZone}`
                : 'Base total',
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
            <span className="mt-1 block text-[10px] text-[#7a8fa6]">
              Corte: {cutLbl} · Base NI ({fmt(totals.base)})
            </span>
          </article>
        ))}
      </div>

      <RecompraNoticeStrip
        count={recompraCount}
        scopeLabel={singleCampus || (singleZone ? `Zona ${singleZone}` : undefined)}
        onOpen={onOpenRecompra}
      />

      <EvolutionProjectionPanel rows={rows} goals={goals} cutHistory={cutHistory} />

      <Panel
        title="Visibilidad por zona"
        subtitle={
          singleZone
            ? `Mostrando Zona ${singleZone} · pulsa la zona o "Ver todas las zonas" para volver al comparativo completo.`
            : zoneChartMode === 'contact'
              ? 'Conciliación previa al inicio: Localizado Postventa vs. Contacto Director por zona · pulsa una zona para filtrar.'
              : `Comparativo operativo de ${ev} por zona · pulsa una zona en la gráfica o tabla para filtrar todo el tablero.`
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              ariaLabel="Métrica de gráfica por zona"
              value={zoneChartMode}
              onChange={(v) =>
                setZoneChartMode(
                  v === 'admission' ? 'admission' : v === 'contact' ? 'contact' : 'attendance',
                )
              }
              options={[
                { value: 'attendance', label: 'Asistencia' },
                { value: 'admission', label: 'Admisión' },
                { value: 'contact', label: 'Contacto Dir.' },
              ]}
            />
          </div>
        }
      >
        {zoneSummaries.length > 0 ? (
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[0.95fr_1.45fr]">
            <div>
              <ColumnChart
                rows={zoneColumns}
                labels={
                  zoneChartMode === 'attendance'
                    ? ['Director (%)', 'Biométrico (%)']
                    : zoneChartMode === 'admission'
                      ? ['Validados + admitidos (%)', 'Admitidos (%)']
                      : ['Localizado Postventa (%)', 'Localizado Director (%)']
                }
                colors={
                  zoneChartMode === 'attendance'
                    ? ['#1d65bd', '#14806e']
                    : zoneChartMode === 'admission'
                      ? ['#2563eb', '#13835c']
                      : ['#1d65bd', '#14806e']
                }
                max={100}
                unit="%"
              />
            </div>

            <div className="utc-scroll overflow-x-auto">
              <table className="w-full border-collapse text-[12.5px]">
                <thead>
                  <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                    <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-left whitespace-nowrap">
                      Zona
                    </th>
                    <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right whitespace-nowrap">
                      Base NI
                    </th>
                    {zoneChartMode === 'contact' ? (
                      <>
                        <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right whitespace-nowrap">
                          Loc. PV
                        </th>
                        <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right whitespace-nowrap">
                          Loc. Dir.
                        </th>
                        <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right whitespace-nowrap">
                          Dif. PV/Dir.
                        </th>
                      </>
                    ) : (
                      <>
                        <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right whitespace-nowrap">
                          V + A
                        </th>
                        <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right whitespace-nowrap">
                          Asist. oficial
                        </th>
                        <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right whitespace-nowrap">
                          Sin asist.
                        </th>
                      </>
                    )}
                    <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right whitespace-nowrap">
                      Avance meta
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {zoneSummaries.map((z) => {
                    const isSelected = singleZone === z.zone;
                    return (
                      <tr
                        key={z.zone}
                        className={
                          isSelected ? 'bg-[#eff5fd]' : 'transition-colors hover:bg-[#f7faff]'
                        }
                      >
                        <td className="border-b border-[#edf1f5] px-2.5 py-2.5 whitespace-nowrap">
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => handleToggleZone(z.zone)}
                            className="text-left"
                          >
                            <div className="font-bold text-[#1764ce] hover:underline">
                              Zona {z.zone}
                              {isSelected && (
                                <span className="ml-1.5 text-[11px] font-semibold text-[#13283d]">
                                  · Filtrada
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] tabular-nums text-[#5f7286]">
                              {z.campusCount} {z.campusCount === 1 ? 'campus' : 'campus'} ·{' '}
                              {z.sharePct.toFixed(1)}% de la base
                            </div>
                          </button>
                        </td>
                        <td className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right font-semibold tabular-nums text-[#13283d] whitespace-nowrap">
                          {fmt(z.base)}
                        </td>
                        {zoneChartMode === 'contact' ? (
                          <>
                            <td className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right tabular-nums whitespace-nowrap">
                              <div className="font-semibold text-[#13283d]">
                                {z.pvLocatedRate.toFixed(1)}%
                              </div>
                              <div className="text-[11px] text-[#5f7286]">
                                {fmt(z.pvLocated)} alumnos
                              </div>
                            </td>
                            <td className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right tabular-nums whitespace-nowrap">
                              <div
                                className={`font-bold ${
                                  z.directorLocatedRate >= 75 ? 'text-[#13835c]' : 'text-[#1d65bd]'
                                }`}
                              >
                                {z.directorLocatedRate.toFixed(1)}%
                              </div>
                              <div className="text-[11px] text-[#5f7286]">
                                {fmt(z.directorLocated)} alumnos
                              </div>
                            </td>
                            <td
                              className={`border-b border-[#edf1f5] px-2.5 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                                z.contactDifferences > 0 ? 'text-[#a82c3c]' : 'text-[#13835c]'
                              }`}
                            >
                              {fmt(z.contactDifferences)}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right tabular-nums whitespace-nowrap">
                              <div className="font-semibold text-[#13283d]">
                                {z.combinedRate.toFixed(1)}%
                              </div>
                              <div className="text-[11px] text-[#5f7286]">
                                Adm. {z.admittedRate.toFixed(1)}%
                              </div>
                            </td>
                            <td className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right tabular-nums whitespace-nowrap">
                              <div
                                className={`font-bold ${
                                  z.officialRate >= 70 ? 'text-[#13835c]' : 'text-[#b56d12]'
                                }`}
                              >
                                {z.officialRate.toFixed(1)}%
                              </div>
                              <div className="text-[11px] text-[#5f7286]">
                                {fmt(z.official)} alumnos
                              </div>
                            </td>
                            <td className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right font-semibold tabular-nums text-[#b56d12] whitespace-nowrap">
                              {fmt(z.missingOfficial)}
                            </td>
                          </>
                        )}
                        <td className="border-b border-[#edf1f5] px-2.5 py-2.5 text-right tabular-nums whitespace-nowrap">
                          <div className="font-semibold text-[#13283d]">
                            {z.targetNi > 0 ? `${z.goalProgressRate.toFixed(1)}%` : '—'}
                          </div>
                          <div className="text-[11px] text-[#5f7286]">
                            {z.targetNi > 0 ? `Meta ${fmt(z.targetNi)}` : 'Sin meta'}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="py-6 text-center text-[13px] text-[#5f7286]">
            Sin alumnos por zona para los filtros seleccionados.
          </p>
        )}
      </Panel>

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
                    <div className="flex items-center gap-2">
                      <Button size="sm" onClick={() => onSelectCampus(item.campus)}>
                        {item.campus}
                      </Button>
                      {item.zone && (
                        <span className="text-[11.5px] text-[#5f7286]">Zona {item.zone}</span>
                      )}
                    </div>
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
                      <div className="flex items-center gap-2">
                        <Button size="sm" onClick={() => onSelectCampus(campus)}>
                          {campus}
                        </Button>
                        <span className="text-[11.5px] text-[#5f7286]">
                          {list[0]?.zone || campusZoneLookup.get(campus) || ''}
                        </span>
                      </div>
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
  goals = [],
  cutHistory = [],
  teamTasks = {},
  pvDemoContact = {},
  sortDir,
  onEventChange,
  onFiltersChange,
  onClearFilters,
  onToggleSort,
  onRouteAttendance,
  onDrillStudents,
  onOpenStudent,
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
  goals?: CampusGoal[];
  cutHistory?: CutRecord[];
  teamTasks?: Record<string, TeamTask>;
  pvDemoContact?: Record<string, PostventaStatus>;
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
  onOpenStudent?: (opp: string) => void;
  onOpenRecompra: () => void;
  onNavigate: (p: PageId) => void;
  onExportCsv: () => void;
}) {
  const c = computeCounts(rows, ev, officialSource);
  const diffCount = rows.filter((r) => compareAttendance(r, ev) === 'Diferencia').length;
  const targetMissing = Math.max(0, Math.ceil(c.n * 0.85) - c.yes);
  const cutLbl = activeCutLabel(cutHistory);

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
          hint="Oportunidades activas"
          provenance={`${fmt(c.n)}/${fmt(c.n)} · ${cutLbl} · Salesforce`}
          onClick={() => onRouteAttendance('Todos', officialSource)}
        />
        <MetricCard
          label="Validados + admitidos"
          value={pct(c.val + c.adm, c.n)}
          hint={`${fmt(c.val + c.adm)} de ${fmt(c.n)} alumnos`}
          provenance={`${fmt(c.val + c.adm)}/${fmt(c.n)} · ${cutLbl} · Salesforce`}
          tone="blue"
          onClick={() => onDrillStudents('V+A', { status: [] })}
        />
        <MetricCard
          label="Solo admitidos"
          value={pct(c.adm, c.n)}
          hint={`${fmt(c.adm)} de ${fmt(c.n)} alumnos`}
          provenance={`${fmt(c.adm)}/${fmt(c.n)} · ${cutLbl} · Salesforce`}
          tone="blue"
          onClick={() => onDrillStudents('Todos', { status: ['Admitido'] })}
        />
        <MetricCard
          label="Sentados oficiales"
          value={pct(c.yes, c.n)}
          hint={`${fmt(c.yes)} de ${fmt(c.n)} alumnos`}
          provenance={`${fmt(c.yes)}/${fmt(c.n)} · ${officialSourceLabel(officialSource)}`}
          tone="green"
          onClick={() => onRouteAttendance('Sí', officialSource)}
        />
        <MetricCard
          label="Faltantes a meta"
          value={fmt(targetMissing)}
          hint="Meta asistencia: 85%"
          provenance={`Meta ${fmt(Math.ceil(c.n * 0.85))} · ${officialSourceLabel(officialSource)}`}
          tone="amber"
          onClick={() => onRouteAttendance('Sin confirmar', officialSource)}
        />
        <MetricCard
          label="Discrepancias"
          value={fmt(diffCount)}
          hint="Director vs. biométrico"
          provenance={`${fmt(diffCount)}/${fmt(c.n)} · Conciliación`}
          tone="red"
          onClick={() => onRouteAttendance('Discrepancias', officialSource)}
        />
      </div>

      <RecompraNoticeStrip count={recompraCount} onOpen={onOpenRecompra} />

      <EvolutionProjectionPanel rows={rows} goals={goals} cutHistory={cutHistory} />

      {(role === 'supervisor' || role === 'admin') && (
        <CohortRecoveryFunnelPanel
          rows={rows}
          teamTasks={teamTasks}
          pvDemoContact={pvDemoContact}
          ev={ev}
          onOpenStudent={onOpenStudent}
        />
      )}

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
    </div>
  );
}
