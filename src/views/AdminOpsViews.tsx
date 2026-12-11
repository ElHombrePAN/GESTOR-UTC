import React from 'react';
import {
  CalendarPlus,
  Download,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Upload,
  UserPlus,
} from 'lucide-react';
import { ColumnChart } from '../components/Charts.tsx';
import {
  Button,
  MetricCard,
  NoticeBox,
  PageHeader,
  Panel,
  StatusBadge,
} from '../components/ui.tsx';
import { fmt, pct, rate1 } from '../lib/domain.ts';
import { DIRECTOR_CAMPUS, formatDateMX, formatDayMX } from '../lib/seed.ts';
import type {
  AttendanceBatch,
  AttendanceLog,
  CalendarRule,
  CutRecord,
  CutSnapshot,
  DemoUser,
  FieldChangeEntry,
  OfficialSource,
  PageId,
  RoleId,
  StudentRecord,
  ZoneName,
} from '../lib/types.ts';

export function CalendarView({
  role,
  calendarRules,
  onEditRule,
  onNewEvent,
}: {
  role: RoleId;
  calendarRules: CalendarRule[];
  onEditRule: (ruleId?: string) => void;
  onNewEvent: () => void;
}) {
  const today = formatDayMX(new Date());
  const visible = calendarRules.filter(
    (c) => role !== 'director' || c.campus === 'Todos' || c.campus === DIRECTOR_CAMPUS,
  );

  const ruleState = (c: CalendarRule) => {
    if (c.state === 'Cerrada') return 'Cerrada';
    if (today < c.start) return 'Programada';
    if (today > c.end) return 'Cerrada';
    return 'Abierta';
  };

  return (
    <div>
      <PageHeader
        title="Calendario de asistencia"
        subtitle="Configura eventos y ventanas de captura por periodo, campus y turno."
        actions={
          role === 'admin' ? (
            <>
              <Button variant="primary" onClick={() => onEditRule()}>
                <Plus className="h-4 w-4" /> Nueva regla
              </Button>
              <Button onClick={onNewEvent}>
                <CalendarPlus className="h-4 w-4" /> Crear evento
              </Button>
            </>
          ) : undefined
        }
      />

      <NoticeBox className="mb-4">
        Regla específica prevalece sobre regla general. La demo inicia con ventanas abiertas para permitir las pruebas. El administrador puede corregir fuera de ventana; el director no.
      </NoticeBox>

      <Panel
        title="Eventos y ventanas"
        subtitle={`${visible.length} reglas configuradas`}
      >
        <div className="utc-scroll overflow-x-auto">
          <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
            <thead>
              <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Evento</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                  Periodo / Campus
                </th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Turno</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Desde</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Hasta</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                  Estado actual
                </th>
                {role === 'admin' && (
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Acción</th>
                )}
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => (
                <tr key={c.id} className="hover:bg-[#f7faff]">
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 font-semibold">
                    {c.event}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5">
                    {c.period} / {c.campus}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5">{c.turn}</td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 font-mono text-[12px]">
                    {c.start}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 font-mono text-[12px]">
                    {c.end}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5">
                    <StatusBadge value={ruleState(c)} />
                  </td>
                  {role === 'admin' && (
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right">
                      <Button size="sm" onClick={() => onEditRule(c.id)}>
                        Editar
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

export function ImportsView({
  records,
  cutHistory,
  lastImport,
  onOpenCut,
  onOpenBio,
  onDownloadTemplate,
  onOpenCutDetail,
}: {
  records: StudentRecord[];
  cutHistory: CutRecord[];
  lastImport: string | null;
  onOpenCut: () => void;
  onOpenBio: () => void;
  onDownloadTemplate: () => void;
  onOpenCutDetail: (cutId: string) => void;
}) {
  const absentCount = records.filter((r) => r.absent).length;
  const activeNiCount = records.filter((r) => !r.absent && !r.recompra).length;
  const activeRiCount = records.filter((r) => !r.absent && r.recompra).length;

  return (
    <div>
      <PageHeader
        title="Centro de importaciones"
        subtitle="Administración exclusiva · valida en vista previa antes de aplicar cualquier actualización."
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={onOpenCut}
          className="flex flex-col items-start rounded-[10px] border border-[#1764ce] bg-[#1764ce] p-4 text-left text-white transition-colors hover:bg-[#1055b7]"
        >
          <strong className="flex items-center gap-1.5 text-[14px] font-bold">
            <FileSpreadsheet className="h-4 w-4" /> Actualizar base Salesforce
          </strong>
          <small className="mt-1 text-[12px] text-[#dbeafe]">
            Comparar corte por oportunidad (18 dígitos)
          </small>
        </button>

        <button
          type="button"
          onClick={onOpenBio}
          className="flex flex-col items-start rounded-[10px] border border-[#d6e0ea] bg-white p-4 text-left transition-colors hover:bg-[#f5f9ff]"
        >
          <strong className="flex items-center gap-1.5 text-[14px] font-bold text-[#13283d]">
            <Upload className="h-4 w-4 text-[#1764ce]" /> Cargar biométricos
          </strong>
          <small className="mt-1 text-[12px] text-[#5f7286]">
            Elegir evento y validar matrículas CSV
          </small>
        </button>

        <button
          type="button"
          onClick={onDownloadTemplate}
          className="flex flex-col items-start rounded-[10px] border border-[#d6e0ea] bg-white p-4 text-left transition-colors hover:bg-[#f5f9ff]"
        >
          <strong className="flex items-center gap-1.5 text-[14px] font-bold text-[#13283d]">
            <Download className="h-4 w-4 text-[#13835c]" /> Descargar plantilla CSV
          </strong>
          <small className="mt-1 text-[12px] text-[#5f7286]">
            Incluye columna Recompra (Verdadero/Falso)
          </small>
        </button>
      </div>

      <Panel
        title="Protección de datos"
        subtitle="Los cortes no sobrescriben asistencia, tickets, notas ni auditoría."
      >
        <NoticeBox className="mb-3">
          Usa únicamente datos ficticios. Esta demo no es un entorno autorizado para datos estudiantiles reales.
        </NoticeBox>
        <div className="flex justify-between border-b border-[#edf1f5] py-2 text-[13px]">
          <span className="text-[#5f7286]">Último corte de esta sala</span>
          <b className="tabular-nums text-[#13283d]">
            {lastImport ? formatDateMX(lastImport) : 'Sin cargar'}
          </b>
        </div>
        <div className="flex justify-between border-b border-[#edf1f5] py-2 text-[13px]">
          <span className="text-[#5f7286]">Base operativa activa (Nuevo Ingreso · NI)</span>
          <b className="tabular-nums text-[#13283d]">{fmt(activeNiCount)}</b>
        </div>
        <div className="flex justify-between border-b border-[#edf1f5] py-2 text-[13px]">
          <span className="text-[#5f7286]">
            Registros de Recompra (RI · solo informativo, excluidos de métricas)
          </span>
          <b className="tabular-nums text-[#355575]">{fmt(activeRiCount)}</b>
        </div>
        <div className="flex justify-between py-2 text-[13px]">
          <span className="text-[#5f7286]">
            Oportunidades ausentes del último corte completo
          </span>
          <b className="tabular-nums text-[#13283d]">{fmt(absentCount)}</b>
        </div>
      </Panel>

      <Panel
        title="Historial de importaciones"
        subtitle="Cada lote conserva sus cifras y cambios para reversión controlada."
      >
        {cutHistory.length > 0 ? (
          <div className="utc-scroll overflow-x-auto">
            <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
              <thead>
                <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Lote</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Fecha</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Tipo</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Altas</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">
                    Actualizados
                  </th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Ausentes</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Estado</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {cutHistory.map((c) => (
                  <tr key={c.id} className="hover:bg-[#f7faff]">
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 font-mono font-semibold">
                      {c.id}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 tabular-nums">
                      {formatDateMX(c.date)}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5">{c.type}</td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                      {c.added}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                      {c.changed}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                      {c.missing}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5">
                      <StatusBadge value={c.reversed ? 'Revertida' : 'Aplicada'} />
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right">
                      <Button size="sm" onClick={() => onOpenCutDetail(c.id)}>
                        Consultar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-[13px] text-[#5f7286]">
            Prueba un corte de ejemplo para ver la comparación y el historial.
          </div>
        )}
      </Panel>
    </div>
  );
}

export function HistoryView({
  role,
  logs,
  batches,
  cutHistory,
  firstSnapshot,
  firstSnapshotDate,
  fieldChanges,
  onReverseBatch,
}: {
  role: RoleId;
  logs: AttendanceLog[];
  batches: AttendanceBatch[];
  cutHistory: CutRecord[];
  firstSnapshot: CutSnapshot;
  firstSnapshotDate: string;
  fieldChanges: FieldChangeEntry[];
  onReverseBatch: (batchId: string) => void;
}) {
  const visibleLogs = logs.filter(
    (l) => role !== 'director' || l.campus === DIRECTOR_CAMPUS,
  );

  const snapshots = [
    { id: 'Base inicial', date: firstSnapshotDate, snapshot: firstSnapshot },
    ...[...cutHistory]
      .reverse()
      .filter((c) => c.snapshot)
      .map((c) => ({
        id: c.id + (c.reversed ? ' (revertido)' : ''),
        date: c.date,
        snapshot: c.snapshot,
      })),
  ];

  const configEvents = [
    ...fieldChanges,
    ...cutHistory.map((c) => ({
      date: c.date,
      action: 'Importación ' + c.type,
      detail: `${c.id} · ${c.added} altas · ${c.changed} cambios`,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div>
      <PageHeader
        title="Histórico y auditoría"
        subtitle="Cada modificación de asistencia, lote y corte queda registrada en la sala."
      />

      {role !== 'director' && (
        <Panel
          title="Evolución de cortes"
          subtitle="Fotografías al aplicar cada corte · no se inventan fechas ni tendencias."
        >
          <ColumnChart
            rows={snapshots.map((s) => ({
              label: s.id,
              values: [
                rate1(s.snapshot.admitted + s.snapshot.validated, s.snapshot.base),
                rate1(s.snapshot.attendance, s.snapshot.base),
              ],
            }))}
            labels={['V + A', 'Asistencia director']}
            max={100}
            unit="%"
          />
        </Panel>
      )}

      <Panel
        title="Movimientos de asistencia"
        subtitle={`${visibleLogs.length} registros en esta sala`}
      >
        {visibleLogs.length > 0 ? (
          <div className="utc-scroll overflow-x-auto">
            <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
              <thead>
                <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                    Fecha y hora
                  </th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Usuario</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Matrícula</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                    Evento / Fuente
                  </th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Anterior</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Nuevo</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Motivo</th>
                </tr>
              </thead>
              <tbody>
                {visibleLogs.map((l, idx) => (
                  <tr key={`${l.id}-${l.date}-${idx}`} className="hover:bg-[#f7faff]">
                    <td className="border-b border-[#edf1f5] px-3 py-2 tabular-nums">
                      {l.date}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2">{l.user}</td>
                    <td className="border-b border-[#edf1f5] px-3 py-2 font-mono">{l.id}</td>
                    <td className="border-b border-[#edf1f5] px-3 py-2">
                      {l.event} / {l.source}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2">
                      <StatusBadge value={l.old} />
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2">
                      <StatusBadge value={l.value} />
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2">{l.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-[13px] text-[#5f7286]">
            Todavía no hay movimientos. Registra una asistencia para probar la auditoría.
          </div>
        )}
      </Panel>

      {role !== 'director' && (
        <>
          <Panel
            title="Lotes de asistencia"
            subtitle="Reversión controlada: no sobrescribe movimientos posteriores de la misma fuente y evento."
          >
            {batches.length > 0 ? (
              <div className="divide-y divide-[#edf1f5]">
                {batches.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <b className="font-mono text-[#13283d]">{b.id}</b>
                      <div className="text-[12px] text-[#5f7286]">
                        {b.changes.length} cambios · {b.event} · {b.s}
                      </div>
                    </div>
                    {b.reversed ? (
                      <StatusBadge value="Revertida" />
                    ) : (
                      <Button
                        size="sm"
                        disabled={b.s === 'bio' && role !== 'admin'}
                        onClick={() => onReverseBatch(b.id)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Revertir
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-[13px] text-[#5f7286]">
                Sin lotes registrados en esta sala.
              </div>
            )}
          </Panel>

          <Panel
            title="Historial de configuración y cortes"
            subtitle="Movimientos registrados en la sala."
          >
            <div className="utc-scroll overflow-x-auto">
              <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
                <thead>
                  <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                    <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Fecha</th>
                    <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Acción</th>
                    <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {configEvents.map((c, idx) => (
                    <tr key={`${c.date}-${idx}`} className="hover:bg-[#f7faff]">
                      <td className="border-b border-[#edf1f5] px-3 py-2 tabular-nums">
                        {formatDateMX(c.date)}
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-2 font-semibold">
                        {c.action}
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-2">{c.detail}</td>
                    </tr>
                  ))}
                  {!configEvents.length && (
                    <tr>
                      <td colSpan={3} className="py-6 text-center text-[#5f7286]">
                        Sin movimientos de configuración.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel
            title="Comparativa de cortes de la sesión"
            subtitle="Fotografías al aplicar cada corte · no cambian al editar la asistencia después."
          >
            <div className="utc-scroll overflow-x-auto">
              <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
                <thead>
                  <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                    <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Corte</th>
                    <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Fecha</th>
                    <th className="border-b border-[#edf1f5] px-3 py-2 text-right">Base NI</th>
                    <th className="border-b border-[#edf1f5] px-3 py-2 text-right">Admitidos</th>
                    <th className="border-b border-[#edf1f5] px-3 py-2 text-right">V + A</th>
                    <th className="border-b border-[#edf1f5] px-3 py-2 text-right">
                      Asistencia director
                    </th>
                    <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Evento</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshots.map((s) => (
                    <tr key={s.id} className="hover:bg-[#f7faff]">
                      <td className="border-b border-[#edf1f5] px-3 py-2 font-semibold">
                        {s.id}
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-2 tabular-nums">
                        {formatDateMX(s.date)}
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums">
                        {fmt(s.snapshot.base)}
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums">
                        {fmt(s.snapshot.admitted)}
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums">
                        {pct(s.snapshot.admitted + s.snapshot.validated, s.snapshot.base)}
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums">
                        {pct(s.snapshot.attendance, s.snapshot.base)}
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-2">
                        {s.snapshot.event}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}

export function AdminView({
  users,
  campuses,
  officialSource,
  onNewUser,
  onToggleUser,
  onResetUserPassword,
  onOfficialSourceChange,
  onNewCampus,
  onNavigate,
}: {
  users: DemoUser[];
  campuses: Array<[string, ZoneName]>;
  officialSource: OfficialSource;
  onNewUser: () => void;
  onToggleUser: (email: string, nextActive: boolean) => void;
  onResetUserPassword: () => void;
  onOfficialSourceChange: (src: OfficialSource) => void;
  onNewCampus: () => void;
  onNavigate: (p: PageId) => void;
}) {
  return (
    <div>
      <PageHeader
        title="Administración"
        subtitle="Control de cuentas simuladas, fuente oficial y catálogo de planteles."
        actions={
          <Button variant="primary" onClick={onNewUser}>
            <UserPlus className="h-4 w-4" /> Crear usuario
          </Button>
        }
      />

      <div className="mb-4 grid grid-cols-3 gap-2.5">
        <MetricCard label="Usuarios" value={users.length} />
        <MetricCard
          label="Activos"
          value={users.filter((u) => u.active).length}
          tone="green"
        />
        <MetricCard
          label="Deshabilitados"
          value={users.filter((u) => !u.active).length}
        />
      </div>

      <Panel
        title="Usuarios del sistema"
        subtitle="Gestión simulada de directores por campus."
      >
        <div className="utc-scroll overflow-x-auto">
          <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
            <thead>
              <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Correo</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                  Campus asignado
                </th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Estatus</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.email} className="hover:bg-[#f7faff]">
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 font-mono text-[12px]">
                    {u.email}
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5">{u.campus}</td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5">
                    <StatusBadge value={u.active ? 'Activo' : 'Deshabilitado'} />
                  </td>
                  <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right">
                    <div className="inline-flex gap-1.5">
                      <Button
                        size="sm"
                        onClick={() => onToggleUser(u.email, !u.active)}
                      >
                        {u.active ? 'Desactivar' : 'Activar'}
                      </Button>
                      <Button size="sm" onClick={onResetUserPassword}>
                        Restablecer
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel
        title="Configuración de operación"
        subtitle="Fuente oficial de sentados (no modifica las evidencias)."
      >
        <div className="max-w-[340px]">
          <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-[#5f7286]">
            Fuente oficial
          </label>
          <select
            value={officialSource}
            onChange={(e) => onOfficialSourceChange(e.target.value as OfficialSource)}
            className="w-full rounded-[7px] border border-[#d8e1e9] bg-white px-3 py-2 text-[13px] text-[#13283d]"
          >
            <option value="director">Directores</option>
            <option value="bio">Biométricos</option>
            <option value="consolidada">Consolidada provisional</option>
          </select>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => onNavigate('calendar')}>Calendario</Button>
          <Button onClick={() => onNavigate('imports')}>Centro de importaciones</Button>
        </div>
      </Panel>

      <Panel
        title="Catálogo de planteles"
        subtitle={`${campuses.length} planteles de muestra · los nombres no constituyen un catálogo oficial.`}
        action={
          <Button size="sm" onClick={onNewCampus}>
            <Plus className="h-3.5 w-3.5" /> Agregar campus
          </Button>
        }
      >
        <div className="utc-scroll overflow-x-auto">
          <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
            <thead>
              <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Campus</th>
                <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Zona</th>
              </tr>
            </thead>
            <tbody>
              {campuses.map(([c, z]) => (
                <tr key={c} className="hover:bg-[#f7faff]">
                  <td className="border-b border-[#edf1f5] px-3 py-2 font-semibold">{c}</td>
                  <td className="border-b border-[#edf1f5] px-3 py-2">{z}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <NoticeBox>
        No existe autenticación real en esta demo. No se envían correos ni se almacenan contraseñas. El selector superior permite probar cada perfil operativo.
      </NoticeBox>
    </div>
  );
}
