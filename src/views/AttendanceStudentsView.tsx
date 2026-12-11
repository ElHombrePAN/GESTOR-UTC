import React, { useEffect, useRef } from 'react';
import { CalendarDays, Check, Download, Search, Upload, X } from 'lucide-react';
import { BarChart, CHART_COLORS, ChartLegend, DonutChart } from '../components/Charts.tsx';
import { FilterDrawer } from '../components/FilterDrawer.tsx';
import {
  Button,
  PageHeader,
  Panel,
  SegmentedControl,
  StatusBadge,
} from '../components/ui.tsx';
import {
  compareAttendance,
  fmt,
  isEligibleForCapture,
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
  Filters,
  RoleId,
  StudentRecord,
  ZoneName,
} from '../lib/types.ts';
import { CampusRankingTable, SourceMetricStrip } from './HomeViews.tsx';

const ATT_FILTER_LABELS: Array<[AttendanceQuickFilter, string]> = [
  ['Todos', 'Todos'],
  ['Sí', 'Sí asistió'],
  ['No', 'No asistió'],
  ['Pendiente', 'Sin registro'],
  ['Sin confirmar', 'Sin confirmar (No + pendiente)'],
  ['Discrepancias', 'Discrepancias'],
  ['Falta director', 'Falta director'],
  ['Falta biométrico', 'Falta biométrico'],
  ['Coincide', 'Coincidencias'],
];

export function StudentTableSection({
  rows,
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
  const totalPages = Math.max(1, Math.ceil(matched.length / 12));
  const safePage = Math.min(pageIdx, totalPages - 1);
  const pageSlice = matched.slice(safePage * 12, safePage * 12 + 12);
  const singleMatch = query.trim() && matched.length === 1 ? matched[0] : null;

  return (
    <div>
      <div className="relative">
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
          className="w-full rounded-[8px] border border-[#d8e1e9] bg-white py-2.5 pr-9 pl-9 text-[13.5px] text-[#13283d]"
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
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#5f7286] hover:bg-[#edf2f7]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="my-3 flex flex-wrap items-center gap-2 text-[12px]">
        <span className="text-[#5f7286]">
          Filtro de asistencia según fuente seleccionada · comparación independiente
        </span>
        <div className="flex flex-wrap gap-1.5">
          {ATT_FILTER_LABELS.map(([key, label]) => {
            const on = attFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  onAttFilterChange(key);
                  onPageChange(0);
                }}
                className={`rounded-[7px] border px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                  on
                    ? 'border-[#8db9f0] bg-[#eaf2ff] text-[#1055b7]'
                    : 'border-[#d6e0ea] bg-white text-[#52657b] hover:bg-[#f5f9ff]'
                }`}
              >
                {label}
              </button>
            );
          })}
          {attFilter === 'V+A' && (
            <button
              type="button"
              onClick={() => {
                onAttFilterChange('Todos');
                onPageChange(0);
              }}
              className="rounded-[7px] border border-[#8db9f0] bg-[#eaf2ff] px-2.5 py-1 text-[12px] font-semibold text-[#1055b7]"
            >
              Validados + admitidos ×
            </button>
          )}
        </div>
      </div>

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
                  onClick={() => onMark(singleMatch.id, 'Sí')}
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
                  onClick={() => onMark(singleMatch.id, 'No')}
                >
                  <X className="h-4 w-4" /> No asistió
                </Button>
              </>
            ) : (
              <span className="text-[12px] text-[#5f7286]">
                Captura no disponible · revisar calendario o estatus
              </span>
            )}
            <Button size="sm" onClick={() => onOpenStudent(singleMatch.id)}>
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
              return (
                <tr key={r.id} className="hover:bg-[#f7faff]">
                  <td className="border-b border-[#edf1f5] px-2.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenStudent(r.id)}
                      className="font-mono text-[12px] font-semibold text-[#1764ce] hover:underline"
                    >
                      {r.id}
                    </button>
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
                            onClick={() => onMark(r.id, 'Sí')}
                          >
                            Sí
                          </Button>
                          <Button
                            size="sm"
                            variant={dirVal === 'No' ? 'no' : 'default'}
                            onClick={() => onMark(r.id, 'No')}
                          >
                            No
                          </Button>
                        </>
                      ) : (
                        <StatusBadge value="No disponible" />
                      )}
                      {role !== 'banner' && (
                        <Button size="sm" onClick={() => onNewTicket(r.id)}>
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
          return (
            <article
              key={r.id}
              className="rounded-[10px] border border-[#e2e9f0] bg-white p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenStudent(r.id)}
                    className="font-mono text-[13px] font-bold text-[#1764ce] hover:underline"
                  >
                    {r.id}
                  </button>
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
                      onClick={() => onMark(r.id, 'Sí')}
                    >
                      Sí asistió
                    </Button>
                    <Button
                      size="sm"
                      variant={dirVal === 'No' ? 'no' : 'default'}
                      className="flex-1"
                      onClick={() => onMark(r.id, 'No')}
                    >
                      No asistió
                    </Button>
                  </>
                ) : (
                  <StatusBadge value="No disponible" />
                )}
                {role !== 'banner' && (
                  <Button size="sm" onClick={() => onNewTicket(r.id)}>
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
  ev,
  events,
  source,
  filters,
  campuses,
  calendarRules,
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
}: {
  role: RoleId;
  rows: StudentRecord[];
  ev: string;
  events: string[];
  source: AttendanceSource;
  filters: Filters;
  campuses: Array<[string, ZoneName]>;
  calendarRules: CalendarRule[];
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
}) {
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
            ? 'Registra y compara sin salir de tu campus.'
            : 'Captura y conciliación por evento y campus.'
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

      <Panel
        title="Evento y fuente de consulta"
        subtitle="Cada evento conserva su historial independiente."
        action={
          windowInfo && onOpenDates ? (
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
          ) : undefined
        }
      >
        <div className="flex flex-col gap-3">
          <SegmentedControl
            ariaLabel="Evento de asistencia"
            value={ev}
            onChange={(nextEv) => {
              onEventChange(nextEv);
              onPageChange(0);
            }}
            options={events.map((e) => ({ value: e, label: e }))}
          />
          <SegmentedControl
            ariaLabel="Fuente de asistencia"
            value={source}
            onChange={(nextSource) => {
              onSourceChange(nextSource);
              onPageChange(0);
            }}
            options={[
              { value: 'director', label: 'Directores' },
              { value: 'bio', label: 'Biométricos' },
              { value: 'consolidada', label: 'Consolidada*' },
            ]}
          />
        </div>
        <p className="mt-2 mb-0 text-[11.5px] text-[#5f7286]">
          * Regla provisional: Sí si alguna fuente confirma asistencia; No si ambas indican No.
        </p>
      </Panel>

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

export function StudentsView({
  role,
  rows,
  ev,
  source,
  filters,
  campuses,
  calendarRules,
  attFilter,
  query,
  pageIdx,
  onFiltersChange,
  onClearFilters,
  onQueryChange,
  onAttFilterChange,
  onPageChange,
  onMark,
  onOpenStudent,
  onNewTicket,
  onExportCsv,
}: {
  role: RoleId;
  rows: StudentRecord[];
  ev: string;
  source: AttendanceSource;
  filters: Filters;
  campuses: Array<[string, ZoneName]>;
  calendarRules: CalendarRule[];
  attFilter: AttendanceQuickFilter;
  query: string;
  pageIdx: number;
  onFiltersChange: (f: Filters) => void;
  onClearFilters: () => void;
  onQueryChange: (q: string) => void;
  onAttFilterChange: (f: AttendanceQuickFilter) => void;
  onPageChange: (p: number) => void;
  onMark: (studentId: string, val: 'Sí' | 'No') => void;
  onOpenStudent: (studentId: string) => void;
  onNewTicket: (studentId: string) => void;
  onExportCsv: () => void;
}) {
  return (
    <div>
      <PageHeader
        title="Consulta de alumnos"
        subtitle={`Detalle individual y evidencias de asistencia · ${ev}`}
        actions={
          <Button onClick={onExportCsv}>
            <Download className="h-4 w-4" /> Exportar CSV
          </Button>
        }
      />

      <FilterDrawer
        role={role}
        filters={filters}
        campuses={campuses}
        onChange={onFiltersChange}
        onClearAll={onClearFilters}
      />

      <Panel
        title="Alumnos del universo filtrado"
        subtitle="Busca por matrícula o nombre y registra asistencia individual; abre la ficha para consultar todos los eventos."
      >
        <StudentTableSection
          rows={rows}
          ev={ev}
          source={source}
          role={role}
          calendarRules={calendarRules}
          attFilter={attFilter}
          query={query}
          pageIdx={pageIdx}
          onQueryChange={onQueryChange}
          onAttFilterChange={onAttFilterChange}
          onPageChange={onPageChange}
          onMark={onMark}
          onOpenStudent={onOpenStudent}
          onNewTicket={onNewTicket}
        />
      </Panel>
    </div>
  );
}
