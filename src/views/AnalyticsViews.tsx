import React, { useState } from 'react';
import { CheckSquare, Download } from 'lucide-react';
import { BarChart, ColumnChart } from '../components/Charts.tsx';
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
  computeCounts,
  fmt,
  getPvStatus,
  getTeamMembersForLeader,
  isPendingTicket,
  officialSourceLabel,
  pct,
  rate1,
  RISK_DEFINITIONS,
  scheduleStatus,
  sourceYesCount,
  ticketAgeHours,
} from '../lib/domain.ts';
import { MONTHS } from '../lib/seed.ts';
import type {
  AttendanceSource,
  CalendarRule,
  Filters,
  OfficialSource,
  PostventaStatus,
  RoleId,
  StudentRecord,
  TeamAdvisor,
  TeamGroup,
  Ticket,
  ZoneName,
} from '../lib/types.ts';

export function SalesView({
  role,
  rows,
  ev,
  officialSource,
  filters,
  campuses,
  onFiltersChange,
  onClearFilters,
  onExportCsv,
}: {
  role: RoleId;
  rows: StudentRecord[];
  ev: string;
  officialSource: OfficialSource;
  filters: Filters;
  campuses: Array<[string, ZoneName]>;
  onFiltersChange: (f: Filters) => void;
  onClearFilters: () => void;
  onExportCsv: () => void;
}) {
  const groups = MONTHS.map((label) => {
    const g = rows.filter((r) => r.month === label);
    const seated = sourceYesCount(g, ev, officialSource);
    return { label, n: g.length, seated, values: [g.length, seated] };
  });

  const totalSeated = sourceYesCount(rows, ev, officialSource);

  return (
    <div>
      <PageHeader
        title="Venta vs. asistencia"
        subtitle={`Conversión por mes · ${ev} · Fuente oficial: ${officialSourceLabel(officialSource)}`}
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

      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <MetricCard label="Venta NI" value={fmt(rows.length)} />
        <MetricCard label="Sentados" value={fmt(totalSeated)} tone="green" />
        <MetricCard
          label="Conversión"
          value={pct(totalSeated, rows.length)}
          tone="blue"
        />
        <MetricCard
          label="Faltantes"
          value={fmt(rows.length - totalSeated)}
          hint="Sin confirmar"
          tone="amber"
        />
      </div>

      <Panel
        title="Venta y asistencia por mes"
        subtitle="Volumen de alumnos, no porcentajes."
      >
        <ColumnChart
          rows={groups.map((g) => ({ label: g.label, values: g.values }))}
          labels={['Venta NI', 'Sentados']}
          colors={['#a8c6ee', '#2563eb']}
        />
      </Panel>

      <Panel
        title="Conversión por mes"
        subtitle="Porcentaje sobre la venta de cada mes."
      >
        <BarChart
          rows={groups.map((g) => ({
            label: g.label,
            values: [rate1(g.seated, g.n)],
          }))}
          max={100}
          unit="%"
        />
      </Panel>

      <Panel
        title="Detalle por mes"
        subtitle="Misma base vigente y fuente que las gráficas."
      >
        <div className="utc-scroll overflow-x-auto">
          <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
            <thead>
              <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Mes</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Venta NI</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Sentados</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Faltantes</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Conversión</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.label} className="hover:bg-[#f7faff]">
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 font-semibold">
                    {g.label}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                    {fmt(g.n)}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                    {fmt(g.seated)}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                    {fmt(g.n - g.seated)}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right font-bold tabular-nums text-[#1764ce]">
                    {pct(g.seated, g.n)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

export function ProductivityView({
  role,
  teamActor = '',
  teamUsers = {},
  teams = [],
  rows,
  ev,
  source,
  filters,
  campuses,
  onFiltersChange,
  onClearFilters,
  onDrillAdvisor,
}: {
  role: RoleId;
  teamActor?: string;
  teamUsers?: Record<string, TeamAdvisor>;
  teams?: TeamGroup[];
  rows: StudentRecord[];
  ev: string;
  source: AttendanceSource;
  filters: Filters;
  campuses: Array<[string, ZoneName]>;
  onFiltersChange: (f: Filters) => void;
  onClearFilters: () => void;
  onDrillAdvisor: (advisor: string) => void;
}) {
  const [prodTab, setProdTab] = useState<'va' | 'adm' | 'base'>('va');

  const teamMembers =
    role === 'team_leader'
      ? new Set(getTeamMembersForLeader(teamActor, teams, teamUsers).members)
      : null;
  const scopedRows = teamMembers ? rows.filter((r) => teamMembers.has(r.advisor)) : rows;

  const advisors = Array.from(new Set(scopedRows.map((r) => r.advisor)));
  const groups = advisors.map((label) => ({
    label,
    ...computeCounts(
      scopedRows.filter((r) => r.advisor === label),
      ev,
      source,
    ),
  }));

  const metricValue = (x: (typeof groups)[number]) =>
    prodTab === 'base'
      ? x.n
      : rate1(prodTab === 'adm' ? x.adm : x.adm + x.val, x.n);

  groups.sort((a, b) => metricValue(b) - metricValue(a));

  return (
    <div>
      <PageHeader
        title="Productividad Onboarding"
        subtitle={
          role === 'team_leader'
            ? `Supervisión de equipo · ${teamActor} · acotado a asesores de tu equipo`
            : 'Tres rankings independientes para supervisión y balanceo de cartera.'
        }
      />

      <FilterDrawer
        role={role}
        filters={filters}
        campuses={campuses}
        onChange={onFiltersChange}
        onClearAll={onClearFilters}
      />

      <div className="mb-4">
        <SegmentedControl
          ariaLabel="Tipo de ranking"
          value={prodTab}
          onChange={setProdTab}
          options={[
            { value: 'va', label: 'Validados + admitidos' },
            { value: 'adm', label: 'Solo admitidos' },
            { value: 'base', label: 'Distribución de cartera' },
          ]}
        />
      </div>

      <Panel
        title="Ranking de asesores"
        subtitle={
          prodTab === 'base'
            ? 'Número de alumnos asignados · pulsa un asesor para ver su cartera.'
            : 'Porcentaje sobre la base individual · pulsa un asesor para abrir sus registros.'
        }
      >
        <BarChart
          rows={groups.map((x) => ({
            label: x.label,
            values: [metricValue(x)],
            onClick: () => onDrillAdvisor(x.label),
          }))}
          max={prodTab === 'base' ? undefined : 100}
          unit={prodTab === 'base' ? '' : '%'}
        />
      </Panel>

      <Panel
        title="Detalle del ranking"
        subtitle="Orden de mayor a menor según la vista seleccionada."
      >
        <div className="utc-scroll overflow-x-auto">
          <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
            <thead>
              <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">#</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Asesor</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Base</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Validados</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Admitidos</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">V + A</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Admisión</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((x, idx) => (
                <tr key={x.label} className="hover:bg-[#f7faff]">
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => onDrillAdvisor(x.label)}
                      className="font-semibold text-[#1764ce] hover:underline"
                    >
                      {x.label}
                    </button>
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                    {fmt(x.n)}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                    {fmt(x.val)}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                    {fmt(x.adm)}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right font-bold tabular-nums text-[#13835c]">
                    {pct(x.val + x.adm, x.n)}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                    {pct(x.adm, x.n)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

export function RisksView({
  role,
  teamActor = '',
  teamUsers = {},
  teams = [],
  rowsWithAbsent,
  ev,
  events,
  source,
  filters,
  campuses,
  calendarRules,
  tickets,
  pvDemoContact = {},
  riskKey,
  onEventChange,
  onSourceChange,
  onFiltersChange,
  onClearFilters,
  onSelectRisk,
  onOpenStudent,
  onOpenPvCase,
  onOpenLateTickets,
  onGoAttendance,
  onExportRisk,
}: {
  role: RoleId;
  teamActor?: string;
  teamUsers?: Record<string, TeamAdvisor>;
  teams?: TeamGroup[];
  rowsWithAbsent: StudentRecord[];
  ev: string;
  events: string[];
  source: AttendanceSource;
  filters: Filters;
  campuses: Array<[string, ZoneName]>;
  calendarRules: CalendarRule[];
  tickets: Ticket[];
  pvDemoContact?: Record<string, PostventaStatus>;
  riskKey: string;
  onEventChange: (e: string) => void;
  onSourceChange: (s: AttendanceSource) => void;
  onFiltersChange: (f: Filters) => void;
  onClearFilters: () => void;
  onSelectRisk: (k: string) => void;
  onOpenStudent: (opp: string) => void;
  onOpenPvCase?: (opp: string) => void;
  onOpenLateTickets: () => void;
  onGoAttendance: () => void;
  onExportRisk: (list: StudentRecord[]) => void;
}) {
  const teamMembers =
    role === 'team_leader'
      ? new Set(getTeamMembersForLeader(teamActor, teams, teamUsers).members)
      : null;
  const scopedRisks = teamMembers
    ? rowsWithAbsent.filter((r) => teamMembers.has(r.advisor))
    : rowsWithAbsent;

  const ctx = { ev, rules: calendarRules, tickets, pvDemoContact };
  const lateTickets = tickets.filter((t) => isPendingTicket(t) && ticketAgeHours(t) >= 48);
  const selectedDef = RISK_DEFINITIONS.find((d) => d.key === riskKey);
  const selectedRows = selectedDef
    ? scopedRisks.filter((r) => selectedDef.test(r, ctx))
    : [];

  return (
    <div>
      <PageHeader
        title="Radar de riesgos UTC"
        subtitle={
          role === 'team_leader'
            ? `Alertas operativas acotadas a tu equipo (${teamActor}) · incluye señal "Asistió y requiere seguimiento"`
            : 'Identifica alertas operativas y abre exactamente las oportunidades afectadas.'
        }
        actions={
          role !== 'team_leader' ? (
            <Button onClick={onGoAttendance}>
              <CheckSquare className="h-4 w-4" /> Control de asistencia
            </Button>
          ) : undefined
        }
      />

      <Panel
        title="Evento y fuente de referencia"
        subtitle="Las alertas de inasistencia solo incluyen alumnos cuya ventana ya alcanzó su fecha de inicio."
      >
        <div className="flex flex-wrap gap-3">
          <SegmentedControl
            ariaLabel="Evento"
            value={ev}
            onChange={onEventChange}
            options={events.map((e) => ({ value: e, label: e }))}
          />
          <SegmentedControl
            ariaLabel="Fuente"
            value={source}
            onChange={onSourceChange}
            options={[
              { value: 'director', label: 'Directores' },
              { value: 'bio', label: 'Biométricos' },
              { value: 'consolidada', label: 'Consolidada*' },
            ]}
          />
        </div>
      </Panel>

      <FilterDrawer
        role={role}
        filters={filters}
        campuses={campuses}
        onChange={onFiltersChange}
        onClearAll={onClearFilters}
      />

      <Panel
        title="Volumen de alertas"
        subtitle="Los grupos se pueden superponer; no suman alumnos únicos."
      >
        <BarChart
          rows={RISK_DEFINITIONS.map((def) => ({
            label: def.label,
            values: [scopedRisks.filter((r) => def.test(r, ctx)).length],
            colors: [def.severity === 'red' ? '#df6672' : '#e2a33d'],
            onClick: () => onSelectRisk(def.key),
          }))}
        />
      </Panel>

      <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {RISK_DEFINITIONS.map((def) => {
          const count = scopedRisks.filter((r) => def.test(r, ctx)).length;
          const active = riskKey === def.key;
          return (
            <button
              key={def.key}
              type="button"
              onClick={() => onSelectRisk(def.key)}
              className={`flex items-center justify-between gap-3 rounded-[9px] border px-3.5 py-3 text-left transition-colors ${
                active
                  ? 'border-[#5b9be7] bg-[#f5f9ff]'
                  : 'border-[#e2e9f0] bg-white hover:border-[#86b2e9]'
              }`}
            >
              <div className="min-w-0">
                <strong className="block text-[13.5px] font-bold text-[#13283d]">
                  {def.label}
                </strong>
                <small className="mt-0.5 block text-[12px] text-[#5f7286]">
                  {def.description}
                </small>
              </div>
              <b
                className={`shrink-0 text-[15px] tabular-nums ${
                  def.severity === 'red' ? 'text-[#bf3f4a]' : 'text-[#b56d12]'
                }`}
              >
                {fmt(count)} →
              </b>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenLateTickets}
          className="flex items-center justify-between gap-3 rounded-[9px] border border-[#e2e9f0] bg-white px-3.5 py-3 text-left transition-colors hover:border-[#86b2e9] hover:bg-[#f5f9ff]"
        >
          <div className="min-w-0">
            <strong className="block text-[13.5px] font-bold text-[#13283d]">
              Tickets abiertos ≥48 horas
            </strong>
            <small className="mt-0.5 block text-[12px] text-[#5f7286]">
              Universo de tickets según perfil, independiente de filtros académicos
            </small>
          </div>
          <b className="shrink-0 text-[15px] tabular-nums text-[#bf3f4a]">
            {fmt(lateTickets.length)} →
          </b>
        </button>
      </div>

      <Panel
        title={selectedDef ? selectedDef.label : 'Detalle de riesgos'}
        subtitle={
          selectedDef
            ? `${fmt(selectedRows.length)} oportunidades coincidentes`
            : 'Selecciona una alerta para consultar los alumnos.'
        }
        action={
          selectedDef && selectedRows.length > 0 ? (
            <Button size="sm" onClick={() => onExportRisk(selectedRows)}>
              <Download className="h-3.5 w-3.5" /> Exportar detalle
            </Button>
          ) : undefined
        }
      >
        {selectedDef ? (
          <div className="utc-scroll overflow-x-auto">
            <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
              <thead>
                <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Matrícula / Opp</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Alumno</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Campus</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Estatus / PV</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Calendario</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Director</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Biométrico</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Acción</th>
                </tr>
              </thead>
              <tbody>
                {selectedRows.slice(0, 60).map((r) => (
                  <tr key={r.opp} className="hover:bg-[#f7faff]">
                    <td className="border-b border-[#edf1f5] px-3 py-2">
                      <Button size="sm" onClick={() => onOpenStudent(r.opp)}>
                        {r.id}
                      </Button>
                      <div className="mt-0.5 font-mono text-[10px] text-[#7a8fa6]">{r.opp}</div>
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2">{r.name}</td>
                    <td className="border-b border-[#edf1f5] px-3 py-2">{r.campus}</td>
                    <td className="border-b border-[#edf1f5] px-3 py-2">
                      <div className="flex flex-col gap-0.5">
                        <StatusBadge value={r.status} />
                        <span className="text-[11px] text-[#5f7286]">
                          PV: {getPvStatus(r, pvDemoContact)}
                        </span>
                      </div>
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2">
                      <StatusBadge value={scheduleStatus(calendarRules, r, ev)} />
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2">
                      <StatusBadge value={r.att[ev]?.director || 'Pendiente'} />
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2">
                      <StatusBadge value={r.att[ev]?.bio || 'Pendiente'} />
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2">
                      {selectedDef.key === 'campus_presence' && onOpenPvCase ? (
                        <Button size="sm" variant="primary" onClick={() => onOpenPvCase(r.opp)}>
                          Seguimiento PV
                        </Button>
                      ) : (
                        <StatusBadge value={compareAttendance(r, ev)} />
                      )}
                    </td>
                  </tr>
                ))}
                {!selectedRows.length && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-[#5f7286]">
                      Sin registros para esta alerta.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {selectedRows.length > 60 && (
              <p className="mt-2 mb-0 text-[12px] text-[#5f7286]">
                Mostrando los primeros 60 de {fmt(selectedRows.length)} registros. Usa "Exportar detalle" para descargar el listado completo.
              </p>
            )}
          </div>
        ) : (
          <div className="py-8 text-center text-[13px] text-[#5f7286]">
            El radar se recalcula al registrar asistencia, cambiar calendario, importar un corte o atender tickets.
          </div>
        )}
      </Panel>
    </div>
  );
}
