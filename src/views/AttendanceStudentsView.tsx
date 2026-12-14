import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, Download, Repeat, Search, Upload, X } from 'lucide-react';
import { BarChart, CHART_COLORS, ChartLegend, DonutChart } from '../components/Charts.tsx';
import { FilterDrawer } from '../components/FilterDrawer.tsx';
import {
  Button,
  CampusModuleGate,
  NoticeBox,
  PageHeader,
  Panel,
  StatusBadge,
} from '../components/ui.tsx';
import {
  compareAttendance,
  evaluateCampusModule,
  fmt,
  formatTermsAcceptedLabel,
  getPvStatus,
  isEligibleForCapture,
  isTaskActiveNotice,
  pct,
  rate1,
  scheduleStatus,
  sourceYesCount,
  studentMatchesFilters,
  summarizeCampusEventWindow,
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
  PageId,
  PostventaStatus,
  RoleId,
  StudentRecord,
  TeamTask,
  ZoneName,
} from '../lib/types.ts';
import {
  CampusRankingTable,
  EvolutionProjectionPanel,
  SourceMetricStrip,
} from './HomeViews.tsx';

const PRIMARY_ATT_FILTERS: Array<[AttendanceQuickFilter, string]> = [
  ['Todos', 'Todos'],
  ['Sí', 'Asistió'],
  ['No', 'No asistió'],
  ['Pendiente', 'Sin registro'],
];

const AUDIT_ATT_FILTERS: Array<[AttendanceQuickFilter, string]> = [
  ['Sin confirmar', 'Sin confirmar (No + pendiente)'],
  ['Discrepancias', 'Discrepancias (Sí / No)'],
  ['Falta director', 'Falta captura director'],
  ['Falta biométrico', 'Falta biométrico'],
  ['Coincide', 'Coincidencias entre fuentes'],
];

const AUDIT_FILTER_KEYS = new Set<AttendanceQuickFilter>(
  AUDIT_ATT_FILTERS.map(([k]) => k),
);

export function StudentTableSection({
  rows,
  recompraRows = [],
  ev,
  source,
  role,
  calendarRules,
  attFilter,
  query,
  pageIdx,
  focusSearchTrigger,
  onQueryChange,
  onAttFilterChange,
  onPageChange,
  onMark,
  onOpenStudent,
  onNewTicket,
}: {
  rows: StudentRecord[];
  recompraRows?: StudentRecord[];
  ev: string;
  source: AttendanceSource;
  role: RoleId;
  calendarRules: CalendarRule[];
  attFilter: AttendanceQuickFilter;
  query: string;
  pageIdx: number;
  focusSearchTrigger?: number;
  onQueryChange: (q: string) => void;
  onAttFilterChange: (f: AttendanceQuickFilter) => void;
  onPageChange: (p: number) => void;
  onMark: (studentId: string, val: 'Sí' | 'No') => void;
  onOpenStudent: (studentId: string) => void;
  onNewTicket: (studentId: string) => void;
}) {
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusSearchTrigger && focusSearchTrigger > 0) {
      searchRef.current?.focus();
    }
  }, [focusSearchTrigger]);

  const matched = rows.filter((r) =>
    studentMatchesFilters(r, ev, source, attFilter, query),
  );
  const matriculaCounts = new Map<string, number>();
  for (const r of rows) {
    matriculaCounts.set(r.id, (matriculaCounts.get(r.id) || 0) + 1);
  }
  const qNorm = query.trim().toLowerCase();
  const recompraHits = qNorm
    ? recompraRows.filter((r) =>
        [r.name, r.id, r.program, r.opp].some((f) => f.toLowerCase().includes(qNorm)),
      )
    : [];
  const totalPages = Math.max(1, Math.ceil(matched.length / 12));
  const safePage = Math.min(pageIdx, totalPages - 1);
  const pageSlice = matched.slice(safePage * 12, safePage * 12 + 12);
  const singleMatch = query.trim() && matched.length === 1 ? matched[0] : null;

  const queryFilteredRows = query.trim()
    ? rows.filter((r) => studentMatchesFilters(r, ev, source, 'Todos', query))
    : rows;

  const countForFilter = (f: AttendanceQuickFilter) =>
    queryFilteredRows.filter((r) => studentMatchesFilters(r, ev, source, f, '')).length;

  const isAuditActive = AUDIT_FILTER_KEYS.has(attFilter);
  const hasActiveFilter = Boolean(query.trim() || attFilter !== 'Todos');

  return (
    <div>
      {/* Unified compact filter toolbar */}
      <div className="mb-3.5 flex flex-col gap-2.5 rounded-[10px] border border-[#e6edf4] bg-[#f8fafd] p-2.5 xl:flex-row xl:items-center">
        {/* Search input */}
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7a8fa6]" />
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(e) => {
              onQueryChange(e.target.value);
              onPageChange(0);
            }}
            placeholder="Buscar por matrícula, nombre o programa…"
            aria-label="Buscar por matrícula, nombre o programa"
            className="w-full rounded-[8px] border border-[#d8e1e9] bg-white py-1.5 pr-8 pl-9 text-[13px] text-[#13283d] placeholder:text-[#7a8fa6]"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                onQueryChange('');
                onPageChange(0);
                searchRef.current?.focus();
              }}
              aria-label="Limpiar búsqueda"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-[#5f7286] hover:bg-[#edf2f7]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Primary attendance segmented control */}
        <div
          role="group"
          aria-label="Filtro rápido de asistencia"
          className="inline-flex flex-wrap items-center gap-0.5 rounded-[8px] bg-[#eaf0f6] p-0.5"
        >
          {PRIMARY_ATT_FILTERS.map(([key, label]) => {
            const on = attFilter === key;
            const cnt = countForFilter(key);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  onAttFilterChange(key);
                  onPageChange(0);
                }}
                className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap ${
                  on
                    ? 'bg-white text-[#1055b7] shadow-[0_1px_2px_rgba(19,40,61,0.08)]'
                    : 'text-[#52657b] hover:text-[#13283d]'
                }`}
              >
                <span>{label}</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    on ? 'text-[#1764ce]' : 'text-[#7a8fa6]'
                  }`}
                >
                  {fmt(cnt)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Secondary source-comparison / audit select */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Cruce y revisión de fuentes"
            value={isAuditActive ? attFilter : ''}
            onChange={(e) => {
              const val = e.target.value as AttendanceQuickFilter | '';
              onAttFilterChange(val || 'Todos');
              onPageChange(0);
            }}
            className={`rounded-[8px] border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors ${
              isAuditActive
                ? 'border-[#1764ce] bg-[#eff5fd] text-[#1055b7]'
                : 'border-[#d8e1e9] bg-white text-[#314458] hover:border-[#b7c7d9]'
            }`}
          >
            <option value="">Cruce de fuentes…</option>
            {AUDIT_ATT_FILTERS.map(([key, label]) => (
              <option key={key} value={key}>
                {label} ({fmt(countForFilter(key))})
              </option>
            ))}
          </select>

          {attFilter === 'V+A' && (
            <button
              type="button"
              onClick={() => {
                onAttFilterChange('Todos');
                onPageChange(0);
              }}
              className="inline-flex items-center gap-1 rounded-[7px] border border-[#8db9f0] bg-[#eaf2ff] px-2.5 py-1.5 text-[12px] font-semibold text-[#1055b7] whitespace-nowrap"
            >
              <span>Validados + admitidos</span>
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {hasActiveFilter && attFilter !== 'V+A' && (
            <button
              type="button"
              onClick={() => {
                onQueryChange('');
                onAttFilterChange('Todos');
                onPageChange(0);
              }}
              className="rounded-[7px] px-2 py-1.5 text-[12px] font-semibold text-[#1764ce] hover:bg-[#edf4ff] whitespace-nowrap"
            >
              Limpiar
            </button>
          )}
        </div>
      </div>

      {/* Guardrail callout when a search matches Recompra (RI) records */}
      {recompraHits.length > 0 && (
        <section
          aria-label="Coincidencia de Recompra RI"
          className="mb-3.5 rounded-[10px] border border-[#d6e0ea] bg-[#f6f8fb] p-3.5 text-[12.5px] text-[#355575]"
        >
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#e7eef6] px-2 py-0.5 text-[11px] font-bold text-[#355575]">
              <Repeat className="h-3 w-3" /> RI · Recompra (informativo)
            </span>
            <span>
              Se {recompraHits.length === 1 ? 'encontró' : 'encontraron'}{' '}
              <b>{fmt(recompraHits.length)}</b>{' '}
              {recompraHits.length === 1 ? 'registro de Recompra' : 'registros de Recompra'} para
              esta búsqueda. No aplica asistencia ni tickets Banner.
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {recompraHits.slice(0, 3).map((r) => (
              <div
                key={r.opp}
                className="flex items-center gap-2 rounded-[8px] border border-[#dce5ef] bg-white px-2.5 py-1.5"
              >
                <span className="font-mono text-[12px] font-semibold text-[#13283d]">
                  {r.id}
                </span>
                <span className="text-[#455a70]">{r.name}</span>
                <span className="text-[11.5px] text-[#66788a]">
                  ({r.program} · {r.turn})
                </span>
                <Button size="sm" onClick={() => onOpenStudent(r.opp)}>
                  Ver ficha RI
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick single-student capture card */}
      {singleMatch && (
        <section
          aria-label="Captura individual"
          className="mb-3.5 flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[#c5d9ed] bg-[#f6faff] p-4"
        >
          <div className="min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#5f7286]">
              Alumno encontrado · {ev}
            </span>
            <h3 className="mt-0.5 mb-1 text-[18px] font-bold text-[#13283d]">
              {singleMatch.name}
            </h3>
            <div className="text-[12.5px] text-[#5f7286]">
              {singleMatch.id} · {singleMatch.campus} · {singleMatch.program} ·{' '}
              {singleMatch.turn} · {singleMatch.period}
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-[12px]">
              <span>
                Director:{' '}
                <StatusBadge value={singleMatch.att[ev]?.director || 'Pendiente'} />
              </span>
              <span>
                Biométrico:{' '}
                <StatusBadge value={singleMatch.att[ev]?.bio || 'Pendiente'} />
              </span>
              <span>
                Comparación:{' '}
                <StatusBadge value={compareAttendance(singleMatch, ev)} />
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isEligibleForCapture(calendarRules, singleMatch, ev, role) ? (
              <>
                <Button
                  variant="yes"
                  className={
                    singleMatch.att[ev]?.director === 'Sí'
                      ? 'ring-2 ring-[#14653d] ring-inset'
                      : ''
                  }
                  onClick={() => onMark(singleMatch.opp, 'Sí')}
                >
                  <Check className="h-4 w-4" /> Sí asistió
                </Button>
                <Button
                  variant="no"
                  className={
                    singleMatch.att[ev]?.director === 'No'
                      ? 'ring-2 ring-[#a32836] ring-inset'
                      : ''
                  }
                  onClick={() => onMark(singleMatch.opp, 'No')}
                >
                  <X className="h-4 w-4" /> No asistió
                </Button>
              </>
            ) : (
              <span className="text-[12px] text-[#5f7286]">
                Captura no disponible · revisar calendario o estatus
              </span>
            )}
            <Button size="sm" onClick={() => onOpenStudent(singleMatch.opp)}>
              Ver ficha
            </Button>
          </div>
        </section>
      )}

      {/* Desktop Table */}
      <div className="utc-scroll hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
          <thead>
            <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
              <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-left">
                Matrícula / Alumno
              </th>
              <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-left">Campus</th>
              <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-left">
                Programa / Turno
              </th>
              <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-left">
                Inscripción
              </th>
              <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-left">Director</th>
              <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-left">
                Biométrico
              </th>
              <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-left">
                Comparación
              </th>
              <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-left">Ventana</th>
              <th className="border-b border-[#edf1f5] px-2.5 py-2.5 text-left">
                Registrar director
              </th>
            </tr>
          </thead>
          <tbody>
            {pageSlice.map((r) => {
              const eligible = isEligibleForCapture(calendarRules, r, ev, role);
              const dirVal = r.att[ev]?.director || 'Pendiente';
              const bioVal = r.att[ev]?.bio || 'Pendiente';
              const isMultiOpp = (matriculaCounts.get(r.id) || 0) > 1;
              return (
                <tr key={r.opp} className="hover:bg-[#f7faff]">
                  <td className="border-b border-[#edf1f5] px-2.5 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenStudent(r.opp)}
                        className="font-mono text-[12px] font-semibold text-[#1764ce] hover:underline"
                      >
                        {r.id}
                      </button>
                      {isMultiOpp && (
                        <span className="rounded-[4px] bg-[#fff4dd] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#92600d]">
                          {r.period} · …{r.opp.slice(-6)}
                        </span>
                      )}
                    </div>
                    <div className="text-[12px] text-[#5f7286]">{r.name}</div>
                  </td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2.5">{r.campus}</td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2.5">
                    <div>{r.program}</div>
                    <div className="text-[11.5px] text-[#5f7286]">{r.turn}</div>
                  </td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2.5">{r.status}</td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2.5">
                    <StatusBadge value={dirVal} />
                  </td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2.5">
                    <StatusBadge value={bioVal} />
                  </td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2.5">
                    <StatusBadge value={compareAttendance(r, ev)} />
                  </td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2.5">
                    <StatusBadge value={scheduleStatus(calendarRules, r, ev)} />
                  </td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2.5">
                    <div className="flex items-center gap-1.5">
                      {eligible ? (
                        <>
                          <Button
                            size="sm"
                            variant={dirVal === 'Sí' ? 'yes' : 'default'}
                            onClick={() => onMark(r.opp, 'Sí')}
                          >
                            Sí
                          </Button>
                          <Button
                            size="sm"
                            variant={dirVal === 'No' ? 'no' : 'default'}
                            onClick={() => onMark(r.opp, 'No')}
                          >
                            No
                          </Button>
                        </>
                      ) : (
                        <StatusBadge value="No disponible" />
                      )}
                      {role !== 'banner' && (
                        <Button size="sm" onClick={() => onNewTicket(r.opp)}>
                          Incidencia
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {!pageSlice.length && (
              <tr>
                <td colSpan={9} className="py-8 text-center text-[#5f7286]">
                  Sin coincidencias para la búsqueda actual.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked Cards */}
      <div className="grid gap-2.5 md:hidden">
        {pageSlice.map((r) => {
          const eligible = isEligibleForCapture(calendarRules, r, ev, role);
          const dirVal = r.att[ev]?.director || 'Pendiente';
          const bioVal = r.att[ev]?.bio || 'Pendiente';
          const isMultiOpp = (matriculaCounts.get(r.id) || 0) > 1;
          return (
            <article
              key={r.opp}
              className="rounded-[10px] border border-[#e2e9f0] bg-white p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenStudent(r.opp)}
                      className="font-mono text-[13px] font-bold text-[#1764ce] hover:underline"
                    >
                      {r.id}
                    </button>
                    {isMultiOpp && (
                      <span className="rounded-[4px] bg-[#fff4dd] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#92600d]">
                        {r.period} · …{r.opp.slice(-6)}
                      </span>
                    )}
                  </div>
                  <div className="text-[13.5px] font-semibold text-[#13283d]">
                    {r.name}
                  </div>
                  <div className="text-[12px] text-[#5f7286]">
                    {r.campus} · {r.program} · {r.turn}
                  </div>
                </div>
                <StatusBadge value={r.status} />
              </div>

              <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-[#edf1f5] pt-2.5 text-[12px]">
                <span>
                  Director: <StatusBadge value={dirVal} />
                </span>
                <span>
                  Bio: <StatusBadge value={bioVal} />
                </span>
                <span>
                  Diagnóstico: <StatusBadge value={compareAttendance(r, ev)} />
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {eligible ? (
                  <>
                    <Button
                      size="sm"
                      variant={dirVal === 'Sí' ? 'yes' : 'default'}
                      className="flex-1"
                      onClick={() => onMark(r.opp, 'Sí')}
                    >
                      Sí asistió
                    </Button>
                    <Button
                      size="sm"
                      variant={dirVal === 'No' ? 'no' : 'default'}
                      className="flex-1"
                      onClick={() => onMark(r.opp, 'No')}
                    >
                      No asistió
                    </Button>
                  </>
                ) : (
                  <StatusBadge value="No disponible" />
                )}
                {role !== 'banner' && (
                  <Button size="sm" onClick={() => onNewTicket(r.opp)}>
                    Incidencia
                  </Button>
                )}
              </div>
            </article>
          );
        })}
        {!pageSlice.length && (
          <div className="py-8 text-center text-[13px] text-[#5f7286]">
            Sin coincidencias para la búsqueda actual.
          </div>
        )}
      </div>

      {/* Pagination */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#5f7286]">
        <span className="tabular-nums">
          {fmt(matched.length)} registros · Página {safePage + 1} de {totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            size="sm"
            disabled={safePage === 0}
            onClick={() => onPageChange(Math.max(0, safePage - 1))}
          >
            Anterior
          </Button>
          <Button
            size="sm"
            disabled={safePage >= totalPages - 1}
            onClick={() => onPageChange(Math.min(totalPages - 1, safePage + 1))}
          >
            Siguiente
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AttendanceView({
  role,
  rows,
  recompraRows,
  ev,
  events,
  source,
  filters,
  campuses,
  calendarRules,
  campusModules,
  attFilter,
  query,
  pageIdx,
  sortDir,
  focusSearchTrigger,
  onEventChange,
  onSourceChange,
  onFiltersChange,
  onClearFilters,
  onQueryChange,
  onAttFilterChange,
  onPageChange,
  onToggleSort,
  onMark,
  onOpenBulk,
  onOpenBioImport,
  onOpenDates,
  onOpenStudent,
  onNewTicket,
  onDrillCampus,
  onNavigate,
}: {
  role: RoleId;
  rows: StudentRecord[];
  recompraRows: StudentRecord[];
  ev: string;
  events: string[];
  source: AttendanceSource;
  filters: Filters;
  campuses: Array<[string, ZoneName]>;
  calendarRules: CalendarRule[];
  campusModules?: CampusRolloutConfig;
  attFilter: AttendanceQuickFilter;
  query: string;
  pageIdx: number;
  sortDir: 'asc' | 'desc';
  focusSearchTrigger: number;
  onEventChange: (e: string) => void;
  onSourceChange: (s: AttendanceSource) => void;
  onFiltersChange: (f: Filters) => void;
  onClearFilters: () => void;
  onQueryChange: (q: string) => void;
  onAttFilterChange: (f: AttendanceQuickFilter) => void;
  onPageChange: (p: number) => void;
  onToggleSort: () => void;
  onMark: (studentId: string, val: 'Sí' | 'No') => void;
  onOpenBulk: () => void;
  onOpenBioImport: () => void;
  onOpenDates?: () => void;
  onOpenStudent: (studentId: string) => void;
  onNewTicket: (studentId: string) => void;
  onDrillCampus: (campus: string, attF: AttendanceQuickFilter) => void;
  onNavigate?: (p: PageId) => void;
}) {
  if (role === 'director' && campusModules) {
    const attGate = evaluateCampusModule(campusModules, 'attendance');
    if (!attGate.enabled) {
      const pvGate = evaluateCampusModule(campusModules, 'postventa');
      return (
        <CampusModuleGate
          moduleLabel="Control de asistencia"
          phaseLabel={attGate.phaseLabel}
          shortDateLabel={attGate.shortDateLabel}
          daysUntil={attGate.daysUntil}
          description={
            attGate.status === 'Programado'
              ? `El pase de lista individual y la carga masiva de matrículas se habilitarán automáticamente el ${attGate.shortDateLabel}. Mientras tanto, puedes registrar el contacto previo con tus alumnos desde Avance postventa.`
              : 'La captura de asistencia está deshabilitada temporalmente por Administración para los planteles.'
          }
          primaryActionLabel={pvGate.enabled ? 'Ir a Avance postventa y contacto' : undefined}
          onPrimaryAction={
            pvGate.enabled && onNavigate ? () => onNavigate('postventa') : undefined
          }
          secondaryActionLabel={onNavigate ? 'Volver a Mi campus' : undefined}
          onSecondaryAction={onNavigate ? () => onNavigate('home') : undefined}
        />
      );
    }
  }

  const windowInfo =
    role === 'director'
      ? summarizeCampusEventWindow(calendarRules, DIRECTOR_CAMPUS, ev)
      : null;
  const groupKey = role === 'director' ? 'turn' : 'zone';
  const groupBars = Array.from(new Set(rows.map((r) => r[groupKey])))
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
        onClick: () => {
          const next = { ...filters, [groupKey]: [label] };
          if (groupKey === 'zone') next.campus = [];
          onFiltersChange(next);
        },
      };
    })
    .sort((a, b) => b.values[0] - a.values[0]);

  const compareSlices = (
    [
      ['Coincide', 'Coincide', '#0f9f89'],
      ['Diferencia', 'Discrepancias', '#df6672'],
      ['Falta director', 'Falta director', '#e2a33d'],
      ['Falta biométrico', 'Falta biométrico', '#64748b'],
      ['Pendiente', null, '#cbd5e1'],
    ] as Array<[string, AttendanceQuickFilter | null, string]>
  ).map(([k, f, color]) => ({
    label: k === 'Pendiente' ? 'Sin ambas fuentes' : k,
    v: rows.filter((r) => compareAttendance(r, ev) === k).length,
    color,
    onClick: f
      ? () => {
          onAttFilterChange(f);
          onPageChange(0);
        }
      : undefined,
  }));

  return (
    <div>
      <PageHeader
        title="Control de asistencia"
        subtitle={
          role === 'director'
            ? 'Pase de lista por etapa, carga masiva y cruce Director vs. Biométrico en tu campus.'
            : 'Pase de lista, carga masiva y conciliación Director vs. Biométrico por evento y campus.'
        }
        actions={
          <>
            <Button variant="primary" onClick={onOpenBulk}>
              <Upload className="h-4 w-4" /> Pegar matrículas
            </Button>
            {role === 'admin' ? (
              <Button onClick={onOpenBioImport}>Importar biométricos</Button>
            ) : (
              <Button
                onClick={() => {
                  onAttFilterChange('Discrepancias');
                  onPageChange(0);
                }}
              >
                Solo discrepancias
              </Button>
            )}
          </>
        }
      />

      <section
        aria-label="Evento y fuente de consulta"
        className="mb-4 rounded-[12px] border border-[#e2e9f0] bg-white p-4 shadow-[0_2px_10px_rgba(19,40,61,0.04)] sm:p-5"
      >
        <div className="mb-3.5 flex flex-wrap items-start justify-between gap-2.5 border-b border-[#edf2f7] pb-3">
          <div>
            <h2 className="m-0 text-[15px] font-bold text-[#13283d]">
              Evento y fuente de consulta
            </h2>
            <p className="mt-0.5 mb-0 text-[12px] text-[#5f7286]">
              Elige la etapa que deseas consultar y la fuente que aplica a los filtros rápidos de la tabla.
            </p>
          </div>
          {windowInfo && onOpenDates && (
            <div className="flex flex-wrap items-center gap-2 rounded-[8px] border border-[#dce6f2] bg-[#f4f8fd] px-3 py-1.5 text-[12px] text-[#355575]">
              <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#1764ce]" />
              <StatusBadge
                value={windowInfo.status === 'Parcial' ? 'Programada' : windowInfo.status}
              />
              <span>{windowInfo.summaryText}</span>
              <button
                type="button"
                onClick={onOpenDates}
                className="font-semibold text-[#1764ce] hover:underline"
              >
                Ver fechas
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1.15fr] xl:items-start">
          {/* 1. Event stage selector */}
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#52657b]">
                1. Etapa de asistencia
              </span>
              <span className="text-[11px] text-[#6d8094]">Historial independiente por evento</span>
            </div>
            <div
              role="group"
              aria-label="Evento de asistencia"
              className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
            >
              {events.map((eName) => {
                const active = ev === eName;
                const evYes = sourceYesCount(rows, eName, source);
                return (
                  <button
                    key={eName}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onEventChange(eName);
                      onPageChange(0);
                    }}
                    className={`flex flex-col items-start justify-between rounded-[9px] border px-3 py-2 text-left transition-colors ${
                      active
                        ? 'border-[#1764ce] bg-[#eff5fd] text-[#1055b7] ring-1 ring-inset ring-[#1764ce]/15'
                        : 'border-[#e2e9f0] bg-[#fafcfe] text-[#314458] hover:border-[#b7cde7] hover:bg-white'
                    }`}
                  >
                    <span className="text-[12.5px] font-bold leading-snug">{eName}</span>
                    <span
                      className={`mt-1 text-[11px] font-semibold tabular-nums ${
                        active ? 'text-[#1764ce]' : 'text-[#6d8094]'
                      }`}
                    >
                      {pct(evYes, rows.length)} · {fmt(evYes)}/{fmt(rows.length)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Source selector with plain-language meaning and live counts */}
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#52657b]">
                2. Fuente para filtrar la tabla
              </span>
              <span className="text-[11px] text-[#6d8094]">No altera tus capturas ni el biométrico</span>
            </div>
            <div
              role="group"
              aria-label="Fuente de asistencia"
              className="grid grid-cols-1 gap-1.5 sm:grid-cols-3"
            >
              {(
                [
                  {
                    value: 'director' as const,
                    label: 'Director',
                    desc: 'Pase de lista del plantel',
                    yes: sourceYesCount(rows, ev, 'director'),
                  },
                  {
                    value: 'bio' as const,
                    label: 'Biométrico',
                    desc: 'Registro automático de acceso',
                    yes: sourceYesCount(rows, ev, 'bio'),
                  },
                  {
                    value: 'consolidada' as const,
                    label: 'Consolidada',
                    desc: 'Sí si al menos una confirma',
                    yes: sourceYesCount(rows, ev, 'consolidada'),
                  },
                ]
              ).map((opt) => {
                const active = source === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onSourceChange(opt.value);
                      onPageChange(0);
                    }}
                    className={`flex flex-col justify-between rounded-[9px] border px-3 py-2 text-left transition-colors ${
                      active
                        ? 'border-[#1764ce] bg-[#eff5fd] ring-1 ring-inset ring-[#1764ce]/15'
                        : 'border-[#e2e9f0] bg-[#fafcfe] hover:border-[#b7cde7] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`text-[12.5px] font-bold ${
                          active ? 'text-[#1055b7]' : 'text-[#13283d]'
                        }`}
                      >
                        {opt.label}
                      </span>
                      <span
                        className={`text-[12px] font-extrabold tabular-nums ${
                          active ? 'text-[#1764ce]' : 'text-[#355575]'
                        }`}
                      >
                        {pct(opt.yes, rows.length)}
                      </span>
                    </div>
                    <span className="mt-0.5 text-[11px] leading-snug text-[#5f7286]">
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <FilterDrawer
        role={role}
        filters={filters}
        campuses={campuses}
        onChange={onFiltersChange}
        onClearAll={onClearFilters}
      />

      <SourceMetricStrip
        rows={rows}
        ev={ev}
        onRouteAttendance={(f, s) => {
          if (f) onAttFilterChange(f);
          if (s) onSourceChange(s);
          onPageChange(0);
        }}
      />

      <Panel
        title="Buscar alumno y registrar asistencia"
        subtitle="Ambas fuentes, diagnóstico de conciliación y acceso a incidencias en la misma tabla."
      >
        <StudentTableSection
          rows={rows}
          recompraRows={recompraRows}
          ev={ev}
          source={source}
          role={role}
          calendarRules={calendarRules}
          attFilter={attFilter}
          query={query}
          pageIdx={pageIdx}
          focusSearchTrigger={focusSearchTrigger}
          onQueryChange={onQueryChange}
          onAttFilterChange={onAttFilterChange}
          onPageChange={onPageChange}
          onMark={onMark}
          onOpenStudent={onOpenStudent}
          onNewTicket={onNewTicket}
        />
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Panel
          title={`Asistencia por ${role === 'director' ? 'turno' : 'zona'}`}
          subtitle="Director y biométrico · misma base vigente."
        >
          <ChartLegend labels={['Director', 'Biométrico']} />
          <BarChart rows={groupBars} max={100} unit="%" />
        </Panel>

        <Panel
          title="Conciliación de registros"
          subtitle="Las diferencias no sobrescriben las evidencias."
        >
          <DonutChart rows={compareSlices} centerLabel="NI" />
        </Panel>
      </div>

      <details className="mb-4 rounded-[12px] border border-[#e2e9f0] bg-white p-4 sm:p-5 shadow-[0_2px_10px_rgba(19,40,61,0.04)]">
        <summary className="flex cursor-pointer items-center justify-between gap-2 font-bold text-[#13283d]">
          <span>Detalle de avance por campus</span>
          <span className="text-[12px] font-semibold text-[#1764ce]">Ver detalle</span>
        </summary>
        <div className="mt-4">
          <CampusRankingTable
            rows={rows}
            ev={ev}
            source={source}
            sortDir={sortDir}
            onToggleSort={onToggleSort}
            onDrillCampus={onDrillCampus}
          />
        </div>
      </details>
    </div>
  );
}

export function RecompraTableSection({
  rows,
  role,
  onOpenStudent,
}: {
  rows: StudentRecord[];
  role: RoleId;
  onOpenStudent: (studentId: string) => void;
}) {
  const [riQuery, setRiQuery] = useState('');
  const [riCampus, setRiCampus] = useState('');
  const [riPage, setRiPage] = useState(0);

  const byCampus = Array.from(
    rows.reduce((map, r) => {
      map.set(r.campus, (map.get(r.campus) || 0) + 1);
      return map;
    }, new Map<string, number>()),
  ).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'));

  const q = riQuery.trim().toLowerCase();
  const filtered = rows.filter((r) => {
    if (role !== 'director' && riCampus && r.campus !== riCampus) return false;
    if (!q) return true;
    return [r.id, r.name, r.program, r.turn, r.campus, r.level, r.period].some((v) =>
      String(v || '').toLowerCase().includes(q),
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / 12));
  const safePage = Math.min(riPage, totalPages - 1);
  const pageSlice = filtered.slice(safePage * 12, safePage * 12 + 12);

  return (
    <div>
      <NoticeBox className="mb-3.5">
        <b>Solo informativo · Recompra (RI).</b> Alumnos identificados con{' '}
        <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11.5px]">
          recompra = Verdadero
        </code>{' '}
        en el corte. No suman en indicadores de asistencia, validación/admisión, Avance postventa ni
        tickets Banner.
      </NoticeBox>

      {role !== 'director' && byCampus.length > 1 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setRiCampus('');
              setRiPage(0);
            }}
            className={`rounded-[7px] border px-2.5 py-1 text-[12px] font-semibold transition-colors ${
              !riCampus
                ? 'border-[#8db9f0] bg-[#eaf2ff] text-[#1055b7]'
                : 'border-[#d6e0ea] bg-white text-[#52657b] hover:bg-[#f5f9ff]'
            }`}
          >
            Todos · {fmt(rows.length)}
          </button>
          {byCampus.map(([campus, count]) => {
            const on = riCampus === campus;
            return (
              <button
                key={campus}
                type="button"
                onClick={() => {
                  setRiCampus(on ? '' : campus);
                  setRiPage(0);
                }}
                className={`rounded-[7px] border px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                  on
                    ? 'border-[#8db9f0] bg-[#eaf2ff] text-[#1055b7]'
                    : 'border-[#d6e0ea] bg-white text-[#52657b] hover:bg-[#f5f9ff]'
                }`}
              >
                {campus} · {fmt(count)}
              </button>
            );
          })}
        </div>
      )}

      <div className="relative mb-3.5 max-w-[440px]">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7a8fa6]" />
        <input
          type="text"
          value={riQuery}
          onChange={(e) => {
            setRiQuery(e.target.value);
            setRiPage(0);
          }}
          placeholder="Buscar alumno RI por matrícula, nombre, programa o turno…"
          aria-label="Buscar alumno de Recompra RI"
          className="w-full rounded-[8px] border border-[#d8e1e9] bg-white py-2 pr-9 pl-9 text-[13px] text-[#13283d]"
        />
        {riQuery && (
          <button
            type="button"
            onClick={() => {
              setRiQuery('');
              setRiPage(0);
            }}
            aria-label="Limpiar búsqueda RI"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#5f7286] hover:bg-[#edf2f7]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Desktop Table */}
      <div className="utc-scroll hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
          <thead>
            <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
              <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                Matrícula / Alumno
              </th>
              {role !== 'director' && (
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Campus</th>
              )}
              <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                Programa / Turno
              </th>
              <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                Nivel / Periodo
              </th>
              <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                Estatus corte
              </th>
              <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Tipo</th>
              <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Detalle</th>
            </tr>
          </thead>
          <tbody>
            {pageSlice.map((r) => (
              <tr key={r.opp} className="hover:bg-[#f7faff]">
                <td className="border-b border-[#edf1f5] px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenStudent(r.opp)}
                    className="font-mono text-[12px] font-semibold text-[#1764ce] hover:underline"
                  >
                    {r.id}
                  </button>
                  <div className="text-[12px] text-[#13283d]">{r.name}</div>
                </td>
                {role !== 'director' && (
                  <td className="border-b border-[#edf1f5] px-3 py-2.5">{r.campus}</td>
                )}
                <td className="border-b border-[#edf1f5] px-3 py-2.5">
                  <div className="font-medium text-[#13283d]">{r.program}</div>
                  <div className="text-[11.5px] text-[#5f7286]">{r.turn}</div>
                </td>
                <td className="border-b border-[#edf1f5] px-3 py-2.5">
                  <div>{r.level}</div>
                  <div className="font-mono text-[11.5px] text-[#5f7286]">{r.period}</div>
                </td>
                <td className="border-b border-[#edf1f5] px-3 py-2.5 text-[#52657b]">
                  {r.status}
                </td>
                <td className="border-b border-[#edf1f5] px-3 py-2.5">
                  <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#e7eef6] px-2 py-[3px] text-[11px] font-semibold text-[#355575]">
                    <Repeat className="h-3 w-3" /> RI · Recompra
                  </span>
                </td>
                <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right">
                  <Button size="sm" onClick={() => onOpenStudent(r.opp)}>
                    Ver ficha
                  </Button>
                </td>
              </tr>
            ))}
            {!pageSlice.length && (
              <tr>
                <td
                  colSpan={role !== 'director' ? 7 : 6}
                  className="py-8 text-center text-[#5f7286]"
                >
                  Sin alumnos de Recompra (RI) para esta selección.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="grid gap-2.5 md:hidden">
        {pageSlice.map((r) => (
          <article
            key={r.opp}
            className="rounded-[10px] border border-[#e2e9f0] bg-white p-3.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <button
                  type="button"
                  onClick={() => onOpenStudent(r.opp)}
                  className="font-mono text-[13px] font-bold text-[#1764ce] hover:underline"
                >
                  {r.id}
                </button>
                <div className="text-[13.5px] font-semibold text-[#13283d]">{r.name}</div>
                <div className="text-[12px] text-[#5f7286]">
                  {role !== 'director' ? `${r.campus} · ` : ''}
                  {r.program} · {r.turn}
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#e7eef6] px-2 py-[3px] text-[11px] font-semibold text-[#355575]">
                RI · Recompra
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between border-t border-[#edf1f5] pt-2 text-[12px] text-[#5f7286]">
              <span>
                {r.level} · {r.period} · {r.status}
              </span>
              <Button size="sm" onClick={() => onOpenStudent(r.opp)}>
                Ver ficha
              </Button>
            </div>
          </article>
        ))}
        {!pageSlice.length && (
          <div className="py-8 text-center text-[13px] text-[#5f7286]">
            Sin alumnos de Recompra (RI) para esta selección.
          </div>
        )}
      </div>

      {/* Pagination */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#5f7286]">
        <span className="tabular-nums">
          {fmt(filtered.length)} alumnos RI · Página {safePage + 1} de {totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            size="sm"
            disabled={safePage === 0}
            onClick={() => setRiPage(Math.max(0, safePage - 1))}
          >
            Anterior
          </Button>
          <Button
            size="sm"
            disabled={safePage >= totalPages - 1}
            onClick={() => setRiPage(Math.min(totalPages - 1, safePage + 1))}
          >
            Siguiente
          </Button>
        </div>
      </div>
    </div>
  );
}

type DirectoryDocFilter = 'Todos' | DocumentStatus | 'TyC pendiente' | 'Al100';

function DirectoryTableSection({
  rows,
  recompraRows,
  ev,
  source,
  role,
  pvDemoContact,
  teamTasks,
  attFilter,
  query,
  pageIdx,
  onQueryChange,
  onAttFilterChange,
  onPageChange,
  onOpenStudent,
}: {
  rows: StudentRecord[];
  recompraRows: StudentRecord[];
  ev: string;
  source: AttendanceSource;
  role: RoleId;
  pvDemoContact: Record<string, PostventaStatus>;
  teamTasks: Record<string, TeamTask>;
  attFilter: AttendanceQuickFilter;
  query: string;
  pageIdx: number;
  onQueryChange: (q: string) => void;
  onAttFilterChange: (f: AttendanceQuickFilter) => void;
  onPageChange: (p: number) => void;
  onOpenStudent: (studentId: string) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<string>('Todos');
  const [docFilter, setDocFilter] = useState<DirectoryDocFilter>('Todos');

  const qNorm = query.trim().toLowerCase();
  const recompraHits = qNorm
    ? recompraRows.filter((r) =>
        [r.name, r.id, r.program, r.opp].some((f) => f.toLowerCase().includes(qNorm)),
      )
    : [];

  const matched = rows.filter((r) => {
    if (!studentMatchesFilters(r, ev, source, attFilter, query)) return false;
    if (statusFilter === 'V+A' && r.status !== 'Validado' && r.status !== 'Admitido') {
      return false;
    }
    if (statusFilter !== 'Todos' && statusFilter !== 'V+A' && r.status !== statusFilter) {
      return false;
    }
    if (docFilter === 'TyC pendiente' && r.termsAccepted) return false;
    if (docFilter === 'Al100' && !(r.docStatus === 'Completos' && r.termsAccepted)) {
      return false;
    }
    if (
      (docFilter === 'Completos' || docFilter === 'Incompletos' || docFilter === 'Faltantes') &&
      r.docStatus !== docFilter
    ) {
      return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(matched.length / 12));
  const safePage = Math.min(pageIdx, totalPages - 1);
  const pageSlice = matched.slice(safePage * 12, safePage * 12 + 12);
  const hasActiveFilter = Boolean(
    qNorm || attFilter !== 'Todos' || statusFilter !== 'Todos' || docFilter !== 'Todos',
  );

  return (
    <div>
      {/* Clean single-row 360° directory toolbar */}
      <div className="mb-3.5 flex flex-col gap-2 rounded-[10px] border border-[#e6edf4] bg-[#f8fafd] p-2.5 xl:flex-row xl:items-center">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7a8fa6]" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              onQueryChange(e.target.value);
              onPageChange(0);
            }}
            placeholder="Buscar por matrícula, nombre, programa o turno…"
            aria-label="Buscar en directorio 360 de alumnos"
            className="w-full rounded-[8px] border border-[#d8e1e9] bg-white py-1.5 pr-8 pl-9 text-[13px] text-[#13283d] placeholder:text-[#7a8fa6]"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                onQueryChange('');
                onPageChange(0);
              }}
              aria-label="Limpiar búsqueda"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-[#5f7286] hover:bg-[#edf2f7]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por inscripción"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              onPageChange(0);
            }}
            className={`rounded-[8px] border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors ${
              statusFilter !== 'Todos'
                ? 'border-[#1764ce] bg-[#eff5fd] text-[#1055b7]'
                : 'border-[#d8e1e9] bg-white text-[#314458]'
            }`}
          >
            <option value="Todos">Inscripción: Todas</option>
            <option value="V+A">Validados + admitidos</option>
            <option value="Admitido">Admitido</option>
            <option value="Validado">Validado</option>
            <option value="Pagado">Pagado</option>
            <option value="Baja">Baja</option>
          </select>

          <select
            aria-label="Filtrar por expediente documental"
            value={docFilter}
            onChange={(e) => {
              setDocFilter(e.target.value as DirectoryDocFilter);
              onPageChange(0);
            }}
            className={`rounded-[8px] border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors ${
              docFilter !== 'Todos'
                ? 'border-[#1764ce] bg-[#eff5fd] text-[#1055b7]'
                : 'border-[#d8e1e9] bg-white text-[#314458]'
            }`}
          >
            <option value="Todos">Expediente: Todos</option>
            <option value="Al100">Al 100% (Completos + TyC)</option>
            <option value="Completos">Docs: Completos</option>
            <option value="Incompletos">Docs: Incompletos</option>
            <option value="Faltantes">Docs: Faltantes</option>
            <option value="TyC pendiente">TyC: Pendiente</option>
          </select>

          <select
            aria-label="Filtrar por asistencia del evento"
            value={attFilter}
            onChange={(e) => {
              onAttFilterChange(e.target.value as AttendanceQuickFilter);
              onPageChange(0);
            }}
            className={`rounded-[8px] border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors ${
              attFilter !== 'Todos'
                ? 'border-[#1764ce] bg-[#eff5fd] text-[#1055b7]'
                : 'border-[#d8e1e9] bg-white text-[#314458]'
            }`}
          >
            <option value="Todos">Asistencia ({ev}): Todas</option>
            <option value="Sí">Asistió</option>
            <option value="No">No asistió</option>
            <option value="Pendiente">Sin registro</option>
            <option value="Sin confirmar">Sin confirmar</option>
            <option value="Discrepancias">Discrepancias</option>
            <option value="Falta director">Falta captura director</option>
            <option value="Falta biométrico">Falta biométrico</option>
            {attFilter === 'V+A' && <option value="V+A">Validados + admitidos</option>}
          </select>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                onQueryChange('');
                onAttFilterChange('Todos');
                setStatusFilter('Todos');
                setDocFilter('Todos');
                onPageChange(0);
              }}
              className="rounded-[7px] px-2 py-1.5 text-[12px] font-semibold text-[#1764ce] hover:bg-[#edf4ff] whitespace-nowrap"
            >
              Limpiar
            </button>
          )}
        </div>
      </div>

      {/* Guardrail callout when a search matches Recompra (RI) records */}
      {recompraHits.length > 0 && (
        <section
          aria-label="Coincidencia de Recompra RI"
          className="mb-3.5 rounded-[10px] border border-[#d6e0ea] bg-[#f6f8fb] p-3.5 text-[12.5px] text-[#355575]"
        >
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#e7eef6] px-2 py-0.5 text-[11px] font-bold text-[#355575]">
              <Repeat className="h-3 w-3" /> RI · Recompra (informativo)
            </span>
            <span>
              Se {recompraHits.length === 1 ? 'encontró' : 'encontraron'}{' '}
              <b>{fmt(recompraHits.length)}</b>{' '}
              {recompraHits.length === 1 ? 'registro de Recompra' : 'registros de Recompra'} para
              esta búsqueda.
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {recompraHits.slice(0, 3).map((r) => (
              <div
                key={r.opp}
                className="flex items-center gap-2 rounded-[8px] border border-[#dce5ef] bg-white px-2.5 py-1.5"
              >
                <span className="font-mono text-[12px] font-semibold text-[#13283d]">
                  {r.id}
                </span>
                <span className="text-[#455a70]">{r.name}</span>
                <Button size="sm" onClick={() => onOpenStudent(r.opp)}>
                  Ver ficha RI
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Desktop 360° Directory Table */}
      <div className="utc-scroll hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
          <thead>
            <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
              <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                Matrícula / Alumno
              </th>
              {role !== 'director' && (
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Campus</th>
              )}
              <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                Programa / Turno
              </th>
              <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                Inscripción / Postventa
              </th>
              <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                Documentos / TyC
              </th>
              <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                Asistencia ({ev})
              </th>
              <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Ficha</th>
            </tr>
          </thead>
          <tbody>
            {pageSlice.map((r) => {
              const pvStatus = getPvStatus(r, pvDemoContact);
              const task = teamTasks[r.opp];
              const dirVal = r.att[ev]?.director || 'Pendiente';
              const bioVal = r.att[ev]?.bio || 'Pendiente';
              return (
                <tr key={r.opp} className="hover:bg-[#f7faff]">
                  <td className="border-b border-[#edf1f5] px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenStudent(r.opp)}
                      className="font-mono text-[12px] font-semibold text-[#1764ce] hover:underline"
                    >
                      {r.id}
                    </button>
                    <div className="text-[12px] font-medium text-[#13283d]">{r.name}</div>
                  </td>
                  {role !== 'director' && (
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-[#33495f]">
                      {r.campus}
                    </td>
                  )}
                  <td className="border-b border-[#edf1f5] px-3 py-2.5">
                    <div className="font-medium text-[#13283d]">{r.program}</div>
                    <div className="text-[11.5px] text-[#5f7286]">
                      {r.turn} · {r.period}
                    </div>
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5">
                    <div className="font-semibold text-[#13283d]">{r.status}</div>
                    <div className="flex items-center gap-1.5 text-[11.5px] text-[#5f7286]">
                      <span>PV: {pvStatus}</span>
                      {isTaskActiveNotice(task) && task && (
                        <span className="font-mono text-[10.5px] font-semibold text-[#1764ce]">
                          · {task.folio}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <StatusBadge value={r.docStatus} />
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-[#5f7286]">
                      TyC:{' '}
                      <span
                        className={
                          r.termsAccepted
                            ? 'font-semibold text-[#13705c]'
                            : 'font-semibold text-[#b56d12]'
                        }
                      >
                        {formatTermsAcceptedLabel(r.termsAccepted)}
                      </span>
                    </div>
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5">
                    <div className="flex items-center gap-1.5 text-[11.5px]">
                      <span className="text-[#5f7286]">Dir:</span>
                      <StatusBadge value={dirVal} />
                      <span className="text-[#5f7286]">Bio:</span>
                      <StatusBadge value={bioVal} />
                    </div>
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right">
                    <Button size="sm" onClick={() => onOpenStudent(r.opp)}>
                      Ver ficha
                    </Button>
                  </td>
                </tr>
              );
            })}
            {!pageSlice.length && (
              <tr>
                <td
                  colSpan={role !== 'director' ? 7 : 6}
                  className="py-8 text-center text-[#5f7286]"
                >
                  Sin alumnos que coincidan con estos filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile 360° Cards */}
      <div className="grid gap-2.5 md:hidden">
        {pageSlice.map((r) => {
          const pvStatus = getPvStatus(r, pvDemoContact);
          const dirVal = r.att[ev]?.director || 'Pendiente';
          const bioVal = r.att[ev]?.bio || 'Pendiente';
          return (
            <article
              key={r.opp}
              className="rounded-[10px] border border-[#e2e9f0] bg-white p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenStudent(r.opp)}
                    className="font-mono text-[13px] font-bold text-[#1764ce] hover:underline"
                  >
                    {r.id}
                  </button>
                  <div className="text-[13.5px] font-semibold text-[#13283d]">{r.name}</div>
                  <div className="text-[12px] text-[#5f7286]">
                    {role !== 'director' ? `${r.campus} · ` : ''}
                    {r.program} · {r.turn}
                  </div>
                </div>
                <StatusBadge value={r.docStatus} />
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#edf1f5] pt-2 text-[12px] text-[#52657b]">
                <span>
                  Inscripción: <b className="text-[#13283d]">{r.status}</b>
                </span>
                <span>PV: {pvStatus}</span>
                <span>TyC: {formatTermsAcceptedLabel(r.termsAccepted)}</span>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#edf1f5] pt-2 text-[12px]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-[#5f7286]">Dir:</span>
                  <StatusBadge value={dirVal} />
                  <span className="text-[#5f7286]">Bio:</span>
                  <StatusBadge value={bioVal} />
                </span>
                <Button size="sm" onClick={() => onOpenStudent(r.opp)}>
                  Ver ficha
                </Button>
              </div>
            </article>
          );
        })}
        {!pageSlice.length && (
          <div className="py-8 text-center text-[13px] text-[#5f7286]">
            Sin alumnos que coincidan con estos filtros.
          </div>
        )}
      </div>

      {/* Pagination */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#5f7286]">
        <span className="tabular-nums">
          {fmt(matched.length)} alumnos · Página {safePage + 1} de {totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            size="sm"
            disabled={safePage === 0}
            onClick={() => onPageChange(Math.max(0, safePage - 1))}
          >
            Anterior
          </Button>
          <Button
            size="sm"
            disabled={safePage >= totalPages - 1}
            onClick={() => onPageChange(Math.min(totalPages - 1, safePage + 1))}
          >
            Siguiente
          </Button>
        </div>
      </div>
    </div>
  );
}

export function StudentsView({
  role,
  rows,
  recompraRows,
  studentTab,
  ev,
  source,
  filters,
  campuses,
  goals = [],
  cutHistory = [],
  pvDemoContact,
  teamTasks,
  attFilter,
  query,
  pageIdx,
  onStudentTabChange,
  onFiltersChange,
  onClearFilters,
  onQueryChange,
  onAttFilterChange,
  onPageChange,
  onOpenStudent,
  onExportCsv,
  onExportRecompraCsv,
}: {
  role: RoleId;
  rows: StudentRecord[];
  recompraRows: StudentRecord[];
  studentTab: 'ni' | 'ri';
  ev: string;
  source: AttendanceSource;
  filters: Filters;
  campuses: Array<[string, ZoneName]>;
  goals?: CampusGoal[];
  cutHistory?: CutRecord[];
  pvDemoContact: Record<string, PostventaStatus>;
  teamTasks: Record<string, TeamTask>;
  attFilter: AttendanceQuickFilter;
  query: string;
  pageIdx: number;
  onStudentTabChange: (tab: 'ni' | 'ri') => void;
  onFiltersChange: (f: Filters) => void;
  onClearFilters: () => void;
  onQueryChange: (q: string) => void;
  onAttFilterChange: (f: AttendanceQuickFilter) => void;
  onPageChange: (p: number) => void;
  onOpenStudent: (studentId: string) => void;
  onExportCsv: () => void;
  onExportRecompraCsv: () => void;
}) {
  const scopeLabel =
    role === 'director'
      ? `Campus ${DIRECTOR_CAMPUS}`
      : filters.campus.length === 1
        ? `Campus ${filters.campus[0]}`
        : filters.zone.length === 1
          ? `Zona ${filters.zone[0]}`
          : undefined;

  return (
    <div>
      <PageHeader
        title="Directorio de alumnos"
        subtitle={
          studentTab === 'ri'
            ? 'Consulta informativa de alumnos Recompra (RI) — fuera de métricas operativas NI'
            : `Consulta 360° de venta, validación, admisión, documentos y asistencia · ${ev}`
        }
        actions={
          studentTab === 'ri' ? (
            <Button onClick={onExportRecompraCsv}>
              <Download className="h-4 w-4" /> Exportar CSV RI
            </Button>
          ) : (
            <Button onClick={onExportCsv}>
              <Download className="h-4 w-4" /> Exportar CSV
            </Button>
          )
        }
      />

      <div
        role="tablist"
        aria-label="Tipo de padrón de alumnos"
        className="mb-4 inline-flex flex-wrap gap-1 rounded-[9px] border border-[#dce5ef] bg-[#edf2f7] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={studentTab === 'ni'}
          onClick={() => onStudentTabChange('ni')}
          className={`rounded-[7px] px-3.5 py-1.5 text-[13px] font-semibold transition-all ${
            studentTab === 'ni'
              ? 'bg-white text-[#1764ce] shadow-[0_1px_4px_rgba(28,52,82,0.12)]'
              : 'text-[#52657b] hover:text-[#13283d]'
          }`}
        >
          Nuevo Ingreso (NI) · <span className="tabular-nums">{fmt(rows.length)}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={studentTab === 'ri'}
          onClick={() => onStudentTabChange('ri')}
          className={`inline-flex items-center gap-1.5 rounded-[7px] px-3.5 py-1.5 text-[13px] font-semibold transition-all ${
            studentTab === 'ri'
              ? 'bg-white text-[#13283d] shadow-[0_1px_4px_rgba(28,52,82,0.12)]'
              : 'text-[#52657b] hover:text-[#13283d]'
          }`}
        >
          <Repeat className="h-3.5 w-3.5" />
          Recompra (RI) · <span className="tabular-nums">{fmt(recompraRows.length)}</span>
        </button>
      </div>

      <FilterDrawer
        role={role}
        filters={filters}
        campuses={campuses}
        onChange={onFiltersChange}
        onClearAll={onClearFilters}
      />

      {studentTab === 'ni' ? (
        <>
          <EvolutionProjectionPanel
            rows={rows}
            goals={goals}
            cutHistory={cutHistory}
            scopeLabel={scopeLabel}
            defaultMode="cumulative"
          />

          <Panel
            title="Padrón 360° de Nuevo Ingreso (NI)"
            subtitle="Vista consolidada de solo lectura. Abre la ficha del alumno para ver su historial, enviar avisos o levantar incidencias."
          >
            <DirectoryTableSection
              rows={rows}
              recompraRows={recompraRows}
              ev={ev}
              source={source}
              role={role}
              pvDemoContact={pvDemoContact}
              teamTasks={teamTasks}
              attFilter={attFilter}
              query={query}
              pageIdx={pageIdx}
              onQueryChange={onQueryChange}
              onAttFilterChange={onAttFilterChange}
              onPageChange={onPageChange}
              onOpenStudent={onOpenStudent}
            />
          </Panel>
        </>
      ) : (
        <Panel
          title="Alumnos de Recompra (RI)"
          subtitle={`${fmt(recompraRows.length)} registros en esta selección · consulta de visibilidad`}
        >
          <RecompraTableSection
            rows={recompraRows}
            role={role}
            onOpenStudent={onOpenStudent}
          />
        </Panel>
      )}
    </div>
  );
}
