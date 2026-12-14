import React, { useEffect, useState } from 'react';
import {
  Archive,
  CalendarClock,
  CalendarPlus,
  Check,
  Database,
  Download,
  FileSpreadsheet,
  Lock,
  Plus,
  RotateCcw,
  SlidersHorizontal,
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
  SegmentedControl,
  StatusBadge,
} from '../components/ui.tsx';
import { estimateLocalStorageBudget } from '../lib/api.ts';
import {
  CAMPUS_MODULE_ORDER,
  evaluateCampusModule,
  fmt,
  isTaskClosed,
  pct,
  rate1,
  visibleClosedBy,
} from '../lib/domain.ts';
import {
  createDefaultCampusModules,
  DIRECTOR_CAMPUS,
  formatDateMX,
  formatDayMX,
} from '../lib/seed.ts';
import type {
  AttendanceBatch,
  AttendanceLog,
  CalendarRule,
  CampusGoal,
  CampusModuleId,
  CampusModuleMode,
  CampusRolloutConfig,
  CatalogStore,
  CutRecord,
  CutSnapshot,
  DatasetMode,
  DemoUser,
  FieldChangeEntry,
  OfficialSource,
  PageId,
  RoleId,
  StudentRecord,
  TeamTask,
  ZoneName,
} from '../lib/types.ts';

export function CalendarView({
  role,
  calendarRules,
  campusModules,
  onEditRule,
  onNewEvent,
  onNavigate,
}: {
  role: RoleId;
  calendarRules: CalendarRule[];
  campusModules?: CampusRolloutConfig;
  onEditRule: (ruleId?: string) => void;
  onNewEvent: () => void;
  onNavigate?: (p: PageId) => void;
}) {
  const today = formatDayMX(new Date());
  const attGate = evaluateCampusModule(campusModules, 'attendance', today);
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

      {role === 'admin' && onNavigate && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#dce6f2] bg-[#f4f8fd] px-4 py-3 text-[12.5px] text-[#28486b]">
          <div className="flex flex-wrap items-center gap-2">
            <CalendarClock className="h-4 w-4 shrink-0 text-[#1764ce]" />
            <span>
              Módulo <b>Captura de asistencia</b> para campus:{' '}
              {attGate.status === 'Activo' ? (
                <b className="text-[#12664a]">Habilitado hoy</b>
              ) : attGate.status === 'Programado' ? (
                <b className="text-[#92600d]">
                  Programado a partir del {attGate.shortDateLabel} (faltan {attGate.daysUntil}{' '}
                  {attGate.daysUntil === 1 ? 'día' : 'días'})
                </b>
              ) : (
                <b className="text-[#a82c3c]">Oculto para campus</b>
              )}
            </span>
          </div>
          <Button size="sm" onClick={() => onNavigate('admin')}>
            <SlidersHorizontal className="h-3.5 w-3.5" /> Ajustar etapas de campus
          </Button>
        </div>
      )}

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
  roomId = 'utc-demo',
  onOpenCut,
  onOpenBio,
  onDownloadTemplate,
  onOpenCutDetail,
}: {
  records: StudentRecord[];
  cutHistory: CutRecord[];
  lastImport: string | null;
  roomId?: string;
  onOpenCut: () => void;
  onOpenBio: () => void;
  onDownloadTemplate: () => void;
  onOpenCutDetail: (cutId: string) => void;
}) {
  const absentCount = records.filter((r) => r.absent).length;
  const activeNiCount = records.filter((r) => !r.absent && !r.recompra).length;
  const activeRiCount = records.filter((r) => !r.absent && r.recompra).length;
  const storageBudget = estimateLocalStorageBudget(roomId);

  return (
    <div>
      <PageHeader
        title="Centro de importaciones"
        subtitle="Administración exclusiva · soporte para cortes masivos por lotes (11,821+ filas) con validación previa y reversión controlada."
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
            Comparar corte por oportunidad (18 dígitos) · carga por lotes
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
            Incluye Documentos, TyC y Recompra
          </small>
        </button>
      </div>

      <Panel
        title="Protección de datos y capacidad de carga"
        subtitle="Los cortes nunca sobrescriben asistencia, tickets, notas ni auditoría; los lotes grandes se dividen automáticamente."
      >
        <NoticeBox className="mb-3">
          Usa únicamente datos ficticios. Si un corte falla o excede el almacenamiento local del navegador, el corte anterior permanece intacto y se informa la causa exacta.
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
        <div className="flex justify-between border-b border-[#edf1f5] py-2 text-[13px]">
          <span className="text-[#5f7286]">
            Oportunidades ausentes del último corte completo
          </span>
          <b className="tabular-nums text-[#13283d]">{fmt(absentCount)}</b>
        </div>
        <div className="flex justify-between py-2 text-[13px]">
          <span className="text-[#5f7286]">Uso estimado en almacenamiento local</span>
          <b className="tabular-nums text-[#355575]">
            {(storageBudget.usedBytes / 1024).toFixed(1)} KB / {(storageBudget.estimatedLimitBytes / (1024 * 1024)).toFixed(1)} MB
          </b>
        </div>
      </Panel>

      <Panel
        title="Historial de importaciones"
        subtitle="Cada lote conserva sus cifras, tamaño, alcance y cambios para reversión controlada."
      >
        {cutHistory.length > 0 ? (
          <div className="utc-scroll overflow-x-auto">
            <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
              <thead>
                <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Lote</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Fecha</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Alcance / Lotes</th>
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
                    <td className="border-b border-[#edf1f5] px-3 py-2.5">
                      <div>{c.scope === 'partial' ? 'Corte parcial' : 'Corte completo'}</div>
                      <div className="text-[11px] text-[#66788a]">
                        {c.chunkCount ? `${c.chunkCount} lotes` : '1 lote'}
                        {c.payloadBytes
                          ? ` · ${(c.payloadBytes / 1024).toFixed(0)} KB`
                          : ''}
                      </div>
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                      {fmt(c.added)}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                      {fmt(c.changed)}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right tabular-nums">
                      {fmt(c.missing)}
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
  teamTasks = {},
  onOpenPvCase,
  onReverseBatch,
}: {
  role: RoleId;
  logs: AttendanceLog[];
  batches: AttendanceBatch[];
  cutHistory: CutRecord[];
  firstSnapshot: CutSnapshot;
  firstSnapshotDate: string;
  fieldChanges: FieldChangeEntry[];
  teamTasks?: Record<string, TeamTask>;
  onOpenPvCase?: (opp: string) => void;
  onReverseBatch: (batchId: string) => void;
}) {
  const visibleLogs = logs.filter(
    (l) => role !== 'director' || l.campus === DIRECTOR_CAMPUS,
  );
  const closedNotices = Object.values(teamTasks)
    .filter((t) => isTaskClosed(t) && (role !== 'director' || t.campus === DIRECTOR_CAMPUS))
    .sort((a, b) => (b.closedAt || '').localeCompare(a.closedAt || ''));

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
                    <td className="border-b border-[#edf1f5] px-3 py-2 font-mono">
                      <div>{l.id}</div>
                      {l.opp && <div className="text-[10px] text-[#7a8fa6]">{l.opp}</div>}
                    </td>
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

      <Panel
        title="Histórico de avisos a Postventa cerrados"
        subtitle={`${closedNotices.length} ${closedNotices.length === 1 ? 'aviso cerrado' : 'avisos cerrados'} · ya no suman en indicadores activos`}
      >
        {closedNotices.length > 0 ? (
          <div className="utc-scroll overflow-x-auto">
            <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
              <thead>
                <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Folio</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                    Alumno / Matrícula
                  </th>
                  {role !== 'director' && (
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Campus</th>
                  )}
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Cerrado por</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                    Fecha cierre
                  </th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Motivo</th>
                  {onOpenPvCase && (
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Detalle</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {closedNotices.map((t) => (
                  <tr key={t.opp} className="hover:bg-[#f7faff]">
                    <td className="border-b border-[#edf1f5] px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-[#355575]">{t.folio}</span>
                        <StatusBadge value="Cerrada" />
                      </div>
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2">
                      <div className="font-semibold text-[#13283d]">{t.name}</div>
                      <div className="font-mono text-[11px] text-[#5f7286]">{t.student}</div>
                    </td>
                    {role !== 'director' && (
                      <td className="border-b border-[#edf1f5] px-3 py-2">{t.campus}</td>
                    )}
                    <td className="border-b border-[#edf1f5] px-3 py-2 font-medium text-[#13283d]">
                      {visibleClosedBy(t, role)}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2 tabular-nums text-[#5f7286]">
                      {t.closedAt ? formatDateMX(t.closedAt) : '—'}
                    </td>
                    <td
                      className="max-w-[280px] truncate border-b border-[#edf1f5] px-3 py-2 text-[#455a70]"
                      title={t.closeReason || ''}
                    >
                      {t.closeReason || 'Cierre registrado'}
                    </td>
                    {onOpenPvCase && (
                      <td className="border-b border-[#edf1f5] px-3 py-2 text-right">
                        <Button size="sm" onClick={() => onOpenPvCase(t.opp)}>
                          <Archive className="h-3.5 w-3.5" /> Ver historial
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-6 text-center text-[13px] text-[#5f7286]">
            Aún no hay avisos cerrados en este alcance. Al cerrar un aviso desde Avance postventa o Tablero de Postventa aparecerá aquí.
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
  catalogs,
  goals = [],
  datasetMode = 'pilot',
  officialSource,
  campusModules,
  onSaveCampusModules,
  onNewUser,
  onToggleUser,
  onResetUserPassword,
  onOfficialSourceChange,
  onNewCampus,
  onAddCatalogItem,
  onDatasetModeChange,
  onNavigate,
}: {
  users: DemoUser[];
  campuses: Array<[string, ZoneName]>;
  catalogs?: CatalogStore;
  goals?: CampusGoal[];
  datasetMode?: DatasetMode;
  officialSource: OfficialSource;
  campusModules?: CampusRolloutConfig;
  onSaveCampusModules?: (
    modules: Record<CampusModuleId, { mode: CampusModuleMode; enableFrom: string }>,
  ) => void;
  onNewUser: () => void;
  onToggleUser: (email: string, nextActive: boolean) => void;
  onResetUserPassword: () => void;
  onOfficialSourceChange: (src: OfficialSource) => void;
  onNewCampus: () => void;
  onAddCatalogItem?: (
    catalogKey: keyof CatalogStore,
    label: string,
    aliases: string[],
  ) => void;
  onDatasetModeChange?: (mode: DatasetMode) => void;
  onNavigate: (p: PageId) => void;
}) {
  const [catTab, setCatTab] = useState<'campuses' | keyof CatalogStore | 'goals'>('campuses');
  const [newLabel, setNewLabel] = useState('');
  const [newAliases, setNewAliases] = useState('');

  const todayIso = formatDayMX(new Date());
  const nextWeekIso = formatDayMX(new Date(Date.now() + 7 * 86400000));
  const resolvedModules = campusModules || createDefaultCampusModules();

  const [moduleDraft, setModuleDraft] = useState<
    Record<CampusModuleId, { mode: CampusModuleMode; enableFrom: string }>
  >(() =>
    Object.fromEntries(
      CAMPUS_MODULE_ORDER.map((id) => [
        id,
        { mode: resolvedModules[id].mode, enableFrom: resolvedModules[id].enableFrom },
      ]),
    ) as Record<CampusModuleId, { mode: CampusModuleMode; enableFrom: string }>,
  );

  useEffect(() => {
    setModuleDraft(
      Object.fromEntries(
        CAMPUS_MODULE_ORDER.map((id) => [
          id,
          { mode: resolvedModules[id].mode, enableFrom: resolvedModules[id].enableFrom },
        ]),
      ) as Record<CampusModuleId, { mode: CampusModuleMode; enableFrom: string }>,
    );
  }, [campusModules]);

  const isModulesDirty = CAMPUS_MODULE_ORDER.some(
    (id) =>
      moduleDraft[id].mode !== resolvedModules[id].mode ||
      moduleDraft[id].enableFrom !== resolvedModules[id].enableFrom,
  );

  const previewConfig: CampusRolloutConfig = Object.fromEntries(
    CAMPUS_MODULE_ORDER.map((id) => [
      id,
      {
        ...resolvedModules[id],
        mode: moduleDraft[id].mode,
        enableFrom: moduleDraft[id].enableFrom,
      },
    ]),
  ) as CampusRolloutConfig;

  const evaluatedDraftList = CAMPUS_MODULE_ORDER.map((id) =>
    evaluateCampusModule(previewConfig, id, todayIso),
  );
  const activeCountToday = evaluatedDraftList.filter((m) => m.enabled).length;

  const applyStagePreset = (preset: 'preinicio' | 'clases') => {
    if (preset === 'preinicio') {
      setModuleDraft({
        postventa: { mode: 'scheduled', enableFrom: todayIso },
        documents: { mode: 'scheduled', enableFrom: todayIso },
        students: { mode: 'scheduled', enableFrom: todayIso },
        tickets: { mode: 'scheduled', enableFrom: todayIso },
        attendance: { mode: 'scheduled', enableFrom: nextWeekIso },
      });
    } else {
      setModuleDraft({
        postventa: { mode: 'scheduled', enableFrom: todayIso },
        documents: { mode: 'scheduled', enableFrom: todayIso },
        students: { mode: 'scheduled', enableFrom: todayIso },
        tickets: { mode: 'scheduled', enableFrom: todayIso },
        attendance: { mode: 'scheduled', enableFrom: todayIso },
      });
    }
  };

  const handleResetModulesDraft = () => {
    setModuleDraft(
      Object.fromEntries(
        CAMPUS_MODULE_ORDER.map((id) => [
          id,
          { mode: resolvedModules[id].mode, enableFrom: resolvedModules[id].enableFrom },
        ]),
      ) as Record<CampusModuleId, { mode: CampusModuleMode; enableFrom: string }>,
    );
  };

  const handleSaveCatalogItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddCatalogItem || catTab === 'campuses' || catTab === 'goals') return;
    const clean = newLabel.trim();
    if (!clean) return;
    const aliasList = newAliases
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onAddCatalogItem(catTab, clean, aliasList);
    setNewLabel('');
    setNewAliases('');
  };

  const activeCatalogList =
    catalogs && catTab !== 'campuses' && catTab !== 'goals' ? catalogs[catTab] || [] : [];

  return (
    <div>
      <PageHeader
        title="Administración"
        subtitle="Etapas de despliegue para campus, control de cuentas, fuente oficial y catálogos institucionales."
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
          label="Módulos activos campus"
          value={`${activeCountToday} / ${CAMPUS_MODULE_ORDER.length}`}
          hint="Control exclusivo de Administrador"
          tone="blue"
        />
      </div>

      {onSaveCampusModules && (
        <Panel
          title="Módulos y etapas de activación para campus"
          subtitle="Define qué módulos ven los directores de campus y la fecha exacta en que se habilita la captura de asistencia. Ajustable únicamente por Administrador."
          action={
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                onClick={() => applyStagePreset('preinicio')}
                title="Mantiene abiertos los módulos de pre-inicio y programa Captura de asistencia para +7 días"
              >
                <CalendarClock className="h-3.5 w-3.5" /> Etapa 1: Pre-inicio
              </Button>
              <Button
                size="sm"
                onClick={() => applyStagePreset('clases')}
                title="Habilita todos los módulos para campus a partir de hoy"
              >
                <Check className="h-3.5 w-3.5" /> Etapa 2: Todo activo
              </Button>
            </div>
          }
        >
          <div className="utc-scroll overflow-x-auto">
            <table className="w-full border-collapse text-[12.5px]">
              <thead>
                <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                    Módulo y etapa
                  </th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left whitespace-nowrap">
                    Disponibilidad campus
                  </th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left whitespace-nowrap">
                    Habilitar a partir del
                  </th>
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left whitespace-nowrap">
                    Estado hoy (campus)
                  </th>
                </tr>
              </thead>
              <tbody>
                {evaluatedDraftList.map((mod) => {
                  const isAttendance = mod.id === 'attendance';
                  const draftItem = moduleDraft[mod.id];
                  return (
                    <tr
                      key={mod.id}
                      className={
                        isAttendance
                          ? 'bg-[#f7faff] hover:bg-[#eff5fd]'
                          : 'hover:bg-[#f7faff]'
                      }
                    >
                      <td className="border-b border-[#edf1f5] px-3 py-3 align-top">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#13283d]">{mod.label}</span>
                          <span
                            className={`rounded-[5px] px-1.5 py-0.5 text-[10.5px] font-semibold ${
                              isAttendance
                                ? 'bg-[#e6f0fc] text-[#1764ce]'
                                : 'bg-[#edf2f7] text-[#455a70]'
                            }`}
                          >
                            {mod.phaseLabel}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-[#5f7286]">
                          {mod.description}
                        </div>
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-3 align-middle whitespace-nowrap">
                        <select
                          aria-label={`Disponibilidad de ${mod.label} para campus`}
                          value={draftItem.mode}
                          onChange={(e) =>
                            setModuleDraft((prev) => ({
                              ...prev,
                              [mod.id]: {
                                ...prev[mod.id],
                                mode: e.target.value as CampusModuleMode,
                              },
                            }))
                          }
                          className="rounded-[7px] border border-[#cbd7e3] bg-white px-2.5 py-1.5 text-[12.5px] font-medium text-[#13283d]"
                        >
                          <option value="scheduled">Por fecha</option>
                          <option value="enabled">Activo ahora</option>
                          <option value="hidden">Oculto a campus</option>
                        </select>
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-3 align-middle whitespace-nowrap">
                        {draftItem.mode === 'scheduled' ? (
                          <input
                            type="date"
                            aria-label={`Fecha de habilitación para ${mod.label}`}
                            value={draftItem.enableFrom}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (!val) return;
                              setModuleDraft((prev) => ({
                                ...prev,
                                [mod.id]: { ...prev[mod.id], enableFrom: val },
                              }));
                            }}
                            className="rounded-[7px] border border-[#cbd7e3] bg-white px-2.5 py-1.5 text-[12.5px] tabular-nums text-[#13283d]"
                          />
                        ) : (
                          <span className="text-[12px] text-[#7a8fa6]">
                            {draftItem.mode === 'enabled' ? 'Sin fecha límite' : 'Bloqueado'}
                          </span>
                        )}
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-3 align-middle whitespace-nowrap">
                        {mod.status === 'Activo' ? (
                          <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#e6f5ef] px-2 py-0.5 text-[11.5px] font-bold text-[#12664a]">
                            <Check className="h-3 w-3" /> Activo
                          </span>
                        ) : mod.status === 'Programado' ? (
                          <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#fff4dd] px-2 py-0.5 text-[11.5px] font-bold text-[#92600d]">
                            <CalendarClock className="h-3 w-3" />
                            Programado · {mod.compactDateLabel} (en {mod.daysUntil} d)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#edf2f7] px-2 py-0.5 text-[11.5px] font-bold text-[#52657b]">
                            <Lock className="h-3 w-3" /> Oculto
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[#edf1f5] pt-3">
            <span className="text-[12px] text-[#5f7286]">
              Hoy ({todayIso}):{' '}
              <b className="text-[#13283d]">
                {activeCountToday} de {CAMPUS_MODULE_ORDER.length} módulos activos
              </b>{' '}
              para directores. El Administrador conserva acceso total siempre.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {isModulesDirty && (
                <Button size="sm" onClick={handleResetModulesDraft}>
                  Descartar
                </Button>
              )}
              <Button
                variant="primary"
                disabled={!isModulesDirty}
                onClick={() => onSaveCampusModules(moduleDraft)}
              >
                Guardar configuración para campus
              </Button>
            </div>
          </div>
        </Panel>
      )}

      {onDatasetModeChange && (
        <Panel
          title="Escenario de demostración y escala"
          subtitle="Alterna entre la base piloto comparable (Ecatepec 58 NI + 21 planteles) y el conjunto sintético de 90 días / 15,000 registros."
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[12.5px] text-[#355575]">
              <Database className="h-4 w-4 text-[#1764ce]" />
              <span>
                Escenario activo:{' '}
                <b>
                  {datasetMode === 'scale90d'
                    ? 'Operación 90 días · 15,000 registros'
                    : 'Base piloto · 21 planteles (Ecatepec 58 NI)'}
                </b>
              </span>
            </div>
            <SegmentedControl
              ariaLabel="Cambiar escenario de datos"
              value={datasetMode}
              onChange={onDatasetModeChange}
              options={[
                { value: 'pilot', label: 'Base piloto (21 planteles)' },
                { value: 'scale90d', label: '90 días · 15,000 reg.' },
              ]}
            />
          </div>
        </Panel>
      )}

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
        title="Catálogos institucionales, alias y metas"
        subtitle="Estructura multi-marca administrable: normaliza turnos codificados (ej. MATU~ MATUTINO), periodos (202742, 202720) y planteles."
        action={
          catTab === 'campuses' ? (
            <Button size="sm" onClick={onNewCampus}>
              <Plus className="h-3.5 w-3.5" /> Agregar campus
            </Button>
          ) : undefined
        }
      >
        <div className="mb-3.5 flex flex-wrap gap-1.5">
          {(
            [
              ['campuses', `Planteles (${campuses.length})`],
              ['brands', `Marcas (${catalogs?.brands.length || 0})`],
              ['periods', `Periodos (${catalogs?.periods.length || 0})`],
              ['turns', `Turnos y alias (${catalogs?.turns.length || 0})`],
              ['programs', `Programas (${catalogs?.programs.length || 0})`],
              ['levels', `Niveles (${catalogs?.levels.length || 0})`],
              ['goals', `Metas (${goals.length})`],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setCatTab(k)}
              className={`rounded-[7px] border px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                catTab === k
                  ? 'border-[#1764ce] bg-[#eff5fd] text-[#1055b7]'
                  : 'border-[#d6e0ea] bg-white text-[#52657b] hover:bg-[#f5f9ff]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {catTab === 'campuses' && (
          <div className="utc-scroll overflow-x-auto">
            <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
              <thead>
                <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                  <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Campus</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Zona</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Marca</th>
                </tr>
              </thead>
              <tbody>
                {campuses.map(([c, z]) => (
                  <tr key={c} className="hover:bg-[#f7faff]">
                    <td className="border-b border-[#edf1f5] px-3 py-2 font-semibold">{c}</td>
                    <td className="border-b border-[#edf1f5] px-3 py-2">{z}</td>
                    <td className="border-b border-[#edf1f5] px-3 py-2 text-[#5f7286]">
                      UTC Presencial
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {catTab === 'goals' && (
          <div className="utc-scroll overflow-x-auto">
            <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
              <thead>
                <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                  <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Campus</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Periodo</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2 text-right">Meta NI</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2 text-right">Meta Admitidos</th>
                  <th className="border-b border-[#edf1f5] px-3 py-2 text-right">Meta Asistencia</th>
                </tr>
              </thead>
              <tbody>
                {goals.map((g) => (
                  <tr key={`${g.campus}-${g.period}`} className="hover:bg-[#f7faff]">
                    <td className="border-b border-[#edf1f5] px-3 py-2 font-semibold">
                      {g.campus}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2 font-mono">{g.period}</td>
                    <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums">
                      {fmt(g.targetNi)}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums">
                      {g.targetAdmittedPct}%
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums">
                      {g.targetAttendancePct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {catTab !== 'campuses' && catTab !== 'goals' && (
          <>
            {onAddCatalogItem && (
              <form
                onSubmit={handleSaveCatalogItem}
                className="mb-3 flex flex-wrap items-end gap-2 rounded-[9px] border border-[#e4ebf3] bg-[#f8fbff] p-3"
              >
                <label className="flex min-w-[180px] flex-1 flex-col gap-1 text-[11.5px] font-semibold text-[#13283d]">
                  <span>Nuevo valor canónico</span>
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="Ej. 202760 o Sabatino"
                    className="rounded-[7px] border border-[#cbd7e3] bg-white px-2.5 py-1.5 text-[12.5px] font-normal"
                  />
                </label>
                <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-[11.5px] font-semibold text-[#13283d]">
                  <span>Alias admitidos (separados por coma)</span>
                  <input
                    type="text"
                    value={newAliases}
                    onChange={(e) => setNewAliases(e.target.value)}
                    placeholder="Ej. SABA~ SABATINO, SAB"
                    className="rounded-[7px] border border-[#cbd7e3] bg-white px-2.5 py-1.5 text-[12.5px] font-normal"
                  />
                </label>
                <Button type="submit" size="sm" variant="primary">
                  <Plus className="h-3.5 w-3.5" /> Agregar
                </Button>
              </form>
            )}
            <div className="utc-scroll overflow-x-auto">
              <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
                <thead>
                  <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                    <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Valor canónico</th>
                    <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Alias reconocidos</th>
                    <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Estatus</th>
                  </tr>
                </thead>
                <tbody>
                  {activeCatalogList.map((item) => (
                    <tr key={item.id} className="hover:bg-[#f7faff]">
                      <td className="border-b border-[#edf1f5] px-3 py-2 font-semibold">
                        {item.label}
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-2 font-mono text-[11.5px] text-[#52657b]">
                        {item.aliases.length > 0 ? item.aliases.join(', ') : '—'}
                      </td>
                      <td className="border-b border-[#edf1f5] px-3 py-2">
                        <StatusBadge value={item.active ? 'Activo' : 'Deshabilitado'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Panel>

      <NoticeBox>
        No existe autenticación real en esta demo. No se envían correos ni se almacenan contraseñas. El selector superior permite probar cada perfil operativo.
      </NoticeBox>
    </div>
  );
}
