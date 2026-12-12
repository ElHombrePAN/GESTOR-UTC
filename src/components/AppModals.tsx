import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  Download,
  MessageSquare,
  RefreshCw,
  Repeat,
  Send,
  X,
} from 'lucide-react';
import {
  advisorFor,
  ALL_IMPORT_FIELDS,
  type AllImportFieldKey,
  allowedTicketActions,
  compareAttendance,
  computeTicketTimes,
  csvParse,
  fmt,
  formatRecompraLabel,
  formatShortIsoDateMX,
  formatTermsAcceptedLabel,
  getPvStatus,
  getRoster,
  getScopedRecords,
  IMPORT_ALIASES,
  IMPORT_LABELS,
  isEligibleForCapture,
  scheduleStatus,
  summarizeCampusEventWindow,
  ticketResponsibility,
  userKey,
  validateCutData,
  type CutDryRunResult,
} from '../lib/domain.ts';
import {
  BANNER_AGENTS,
  DIRECTOR_CAMPUS,
  formatDateMX,
  formatDayMX,
  PERIODS,
  TICKET_PRIORITIES,
  TICKET_TYPES,
  TURNS,
} from '../lib/seed.ts';
import type {
  AppDataState,
  CalendarRule,
  RoleId,
  StudentRecord,
  TeamTaskState,
  ZoneName,
} from '../lib/types.ts';
import { RecompraTableSection } from '../views/AttendanceStudentsView.tsx';
import { Modal } from './Modal.tsx';
import { Button, MetricCard, NoticeBox, StatusBadge } from './ui.tsx';

export type ActiveModal =
  | null
  | { type: 'student'; id: string }
  | { type: 'justify'; id: string; value: 'No'; fromStudent: boolean }
  | { type: 'bulk'; source: 'director' | 'bio'; event: string }
  | { type: 'bioEvent' }
  | { type: 'pvCase'; opp: string }
  | { type: 'task'; opp: string; openedRevision: number }
  | { type: 'manageTeam' }
  | { type: 'newTicket'; studentId?: string }
  | { type: 'ticket'; id: string }
  | { type: 'calendarRule'; id?: string }
  | { type: 'newEvent' }
  | { type: 'cut' }
  | { type: 'cutDetail'; id: string }
  | { type: 'newUser' }
  | { type: 'newCampus' }
  | { type: 'campusDates' }
  | { type: 'recompraList' }
  | { type: 'shareRoom'; url: string };

export function AppModals({
  modal,
  state,
  role,
  teamAdvisor,
  ev,
  onClose,
  onOpenModal,
  onMarkStudent,
  onConfirmJustify,
  onApplyBulk,
  onSaveStudentNote,
  onSendCampusNotice,
  onOpenTaskFromCase,
  onSaveTask,
  onCreateAdvisor,
  onCreateTicket,
  onReplyTicket,
  onAssignTicket,
  onSaveCalendarRule,
  onCreateEvent,
  onApplyCut,
  onReverseCut,
  onDownloadTemplate,
  onCreateUser,
  onCreateCampus,
  onSelectEventForAttendance,
  recompraRows = [],
  onExportRecompraCsv,
  onToast,
}: {
  modal: ActiveModal;
  state: AppDataState;
  role: RoleId;
  teamAdvisor: string;
  ev: string;
  onClose: () => void;
  onOpenModal: (m: ActiveModal) => void;
  onMarkStudent: (id: string, val: 'Sí' | 'No', fromStudent?: boolean) => void;
  onConfirmJustify: (id: string, reason: string, fromStudent: boolean) => void;
  onApplyBulk: (source: 'director' | 'bio', eventName: string, validIds: string[]) => void;
  onSaveStudentNote: (id: string, text: string) => void;
  onSendCampusNotice: (opp: string, text: string) => void;
  onOpenTaskFromCase: (opp: string) => void;
  onSaveTask: (opp: string, owner: string, nextState: TeamTaskState, reply: string) => void;
  onCreateAdvisor: (name: string, source: string) => void;
  onCreateTicket: (
    studentId: string,
    type: string,
    priority: 'Normal' | 'Alta' | 'Crítica',
    note: string,
    evidence: string,
  ) => void;
  onReplyTicket: (id: string, action: string, note: string, evidence: string) => void;
  onAssignTicket: (id: string, assignee: string) => void;
  onSaveCalendarRule: (rule: CalendarRule) => void;
  onCreateEvent: (name: string) => void;
  onApplyCut: (preview: CutDryRunResult) => void;
  onReverseCut: (cutId: string) => void;
  onDownloadTemplate: () => void;
  onCreateUser: (email: string, campuses: string[]) => void;
  onCreateCampus: (name: string, zone: ZoneName) => void;
  onSelectEventForAttendance?: (eventName: string) => void;
  recompraRows?: StudentRecord[];
  onExportRecompraCsv?: () => void;
  onToast: (msg: string) => void;
}) {
  // Local form states reset when modal changes
  const [justifyReason, setJustifyReason] = useState('');
  const [studentNote, setStudentNote] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [bulkPreview, setBulkPreview] = useState<{
    valid: string[];
    already: number;
    duplicate: number;
    invalid: number;
    review: number;
    recompra: number;
  } | null>(null);
  const [bioEventChoice, setBioEventChoice] = useState(ev);
  const [pvNote, setPvNote] = useState('');

  // Task modal state
  const [taskOwner, setTaskOwner] = useState('');
  const [taskState, setTaskState] = useState<TeamTaskState>('Pendiente');
  const [taskReply, setTaskReply] = useState('');

  // Manage team state
  const [advName, setAdvName] = useState('');
  const [advSource, setAdvSource] = useState('');

  // Ticket states
  const [tStudent, setTStudent] = useState('');
  const [tType, setTType] = useState(TICKET_TYPES[0]);
  const [tPriority, setTPriority] = useState<'Normal' | 'Alta' | 'Crítica'>('Normal');
  const [tNote, setTNote] = useState('');
  const [tEvidence, setTEvidence] = useState('');

  const [tAction, setTAction] = useState('Comentar');
  const [tReply, setTReply] = useState('');
  const [tReplyEvidence, setTReplyEvidence] = useState('');

  // Calendar rule state
  const [calForm, setCalForm] = useState<CalendarRule>({
    id: '',
    event: ev,
    period: 'Todos',
    campus: 'Todos',
    turn: 'Todos',
    start: formatDayMX(new Date()),
    end: formatDayMX(new Date(Date.now() + 14 * 86400000)),
    state: 'Automático',
  });
  const [newEventName, setNewEventName] = useState('');

  // Cut state
  const [cutHeaders, setCutHeaders] = useState<string[]>([]);
  const [cutRows, setCutRows] = useState<string[][]>([]);
  const [cutMap, setCutMap] = useState<Record<AllImportFieldKey, number>>(
    Object.fromEntries(ALL_IMPORT_FIELDS.map((k) => [k, -1])) as Record<AllImportFieldKey, number>,
  );
  const [cutFull, setCutFull] = useState(false);
  const [cutPreview, setCutPreview] = useState<CutDryRunResult | null>(null);

  // User & campus modal state
  const [userEmail, setUserEmail] = useState('');
  const [userCampuses, setUserCampuses] = useState<string[]>([]);
  const [campusName, setCampusName] = useState('');
  const [campusZone, setCampusZone] = useState<ZoneName>('Norte');

  useEffect(() => {
    if (!modal) return;
    if (modal.type === 'justify') setJustifyReason('');
    if (modal.type === 'student') setStudentNote('');
    if (modal.type === 'bulk') {
      setBulkText('');
      setBulkPreview(null);
    }
    if (modal.type === 'bioEvent') setBioEventChoice(ev);
    if (modal.type === 'pvCase') setPvNote('');
    if (modal.type === 'task') {
      const t = state.teamTasks[modal.opp];
      if (t) {
        setTaskOwner(t.owner);
        setTaskState(t.state);
        setTaskReply('');
      }
    }
    if (modal.type === 'manageTeam') {
      setAdvName('');
      setAdvSource('');
    }
    if (modal.type === 'newTicket') {
      setTStudent(modal.studentId || '');
      setTType(TICKET_TYPES[0]);
      setTPriority('Normal');
      setTNote('');
      setTEvidence('');
    }
    if (modal.type === 'ticket') {
      const t = state.tickets.find((x) => x.id === modal.id);
      if (t) {
        const acts = allowedTicketActions(role, t.status);
        setTAction(acts[0] || 'Comentar');
        setTReply('');
        setTReplyEvidence('');
      }
    }
    if (modal.type === 'calendarRule') {
      const existing = modal.id
        ? state.calendarRules.find((x) => x.id === modal.id)
        : undefined;
      setCalForm(
        existing
          ? { ...existing }
          : {
              id: '',
              event: ev,
              period: 'Todos',
              campus: 'Todos',
              turn: 'Todos',
              start: formatDayMX(new Date()),
              end: formatDayMX(new Date(Date.now() + 14 * 86400000)),
              state: 'Automático',
            },
      );
    }
    if (modal.type === 'newEvent') setNewEventName('');
    if (modal.type === 'cut') {
      setCutHeaders([]);
      setCutRows([]);
      setCutFull(false);
      setCutPreview(null);
    }
    if (modal.type === 'newUser') {
      setUserEmail('');
      setUserCampuses([]);
    }
    if (modal.type === 'newCampus') {
      setCampusName('');
      setCampusZone('Norte');
    }
  }, [modal?.type, modal && 'id' in modal ? modal.id : '', modal && 'opp' in modal ? modal.opp : '']);

  if (!modal) return null;

  const scoped = getScopedRecords(state.records, role);

  // 1. STUDENT DOSSIER MODAL
  if (modal.type === 'student') {
    const r = scoped.find((x) => x.id === modal.id);
    if (!r) return null;

    if (r.recompra) {
      return (
        <Modal
          open
          title={r.name}
          onClose={onClose}
          maxWidth="max-w-[580px]"
          footer={
            <Button variant="primary" onClick={onClose}>
              Cerrar
            </Button>
          }
        >
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#e7eef6] px-2.5 py-1 text-[11.5px] font-bold text-[#355575]">
              <Repeat className="h-3.5 w-3.5" /> RI · Recompra (solo informativo)
            </span>
            {r.absent && <StatusBadge value="Ausente del corte" />}
          </div>

          <NoticeBox className="mb-4">
            Este alumno viene tipificado con <b>recompra = Verdadero</b> en el corte. Se muestra
            únicamente para visibilidad y <b>no suma</b> en asistencia, validación/admisión,
            Avance postventa ni tickets Banner.
          </NoticeBox>

          <dl className="m-0 grid grid-cols-1 gap-2.5 rounded-[10px] border border-[#e2e9f0] bg-[#f8fafc] p-4 text-[13px] sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
                Matrícula
              </dt>
              <dd className="m-0 mt-0.5 font-mono font-semibold text-[#13283d]">{r.id}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
                Campus / Zona
              </dt>
              <dd className="m-0 mt-0.5 font-semibold text-[#13283d]">
                {r.campus} · {r.zone}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
                Programa
              </dt>
              <dd className="m-0 mt-0.5 text-[#13283d]">{r.program}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
                Nivel y turno
              </dt>
              <dd className="m-0 mt-0.5 text-[#13283d]">
                {r.level} · {r.turn}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
                Periodo / Estatus corte
              </dt>
              <dd className="m-0 mt-0.5 text-[#13283d]">
                <span className="font-mono">{r.period}</span> · {r.status}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
                Columna recompra
              </dt>
              <dd className="m-0 mt-0.5 font-semibold text-[#355575]">Verdadero (RI)</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
                Oportunidad
              </dt>
              <dd className="m-0 mt-0.5 font-mono text-[12px] text-[#52657b]">
                {r.opp}
                {role !== 'director' ? ` · Asesor: ${r.advisor}` : ''}
              </dd>
            </div>
          </dl>
        </Modal>
      );
    }

    const linkedTickets = state.tickets.filter(
      (t) => t.student === r.id && (role !== 'director' || t.campus === r.campus),
    );
    const linkedTask = state.teamTasks[r.opp];
    const notes = (state.notesByOpp[r.opp] || []).filter(
      (n) => role !== 'director' || n.campus === r.campus,
    );
    const historyLogs = state.logs.filter(
      (l) => l.id === r.id && (role !== 'director' || l.campus === r.campus),
    );
    const eligible = isEligibleForCapture(state.calendarRules, r, ev, role);

    return (
      <Modal
        open
        title={r.name}
        onClose={onClose}
        footer={
          <>
            {role === 'director' && !r.absent && (
              <Button onClick={() => onOpenModal({ type: 'pvCase', opp: r.opp })}>
                {linkedTask ? (
                  <>
                    <MessageSquare className="h-3.5 w-3.5" /> Ver aviso {linkedTask.folio}
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" /> Avisar a Postventa
                  </>
                )}
              </Button>
            )}
            {role !== 'banner' && (
              <Button onClick={() => onOpenModal({ type: 'newTicket', studentId: r.id })}>
                Levantar incidencia
              </Button>
            )}
            <Button variant="primary" onClick={onClose}>
              Cerrar
            </Button>
          </>
        }
      >
        <div className="mb-4 rounded-[9px] border border-[#e0e8f1] bg-[#f7faff] p-3 text-[12.5px] text-[#385b82]">
          <div className="flex flex-wrap items-center gap-1.5">
            <b className="font-mono text-[#13283d]">{r.id}</b> · {r.campus} · Inscripción:{' '}
            <StatusBadge value={r.status} /> · Postventa:{' '}
            <b className="text-[#13283d]">{getPvStatus(r, state.pvDemoContact)}</b>
            {linkedTask && (
              <span className="font-mono text-[11.5px] font-semibold text-[#1764ce]">
                · {linkedTask.folio} ({linkedTask.state})
              </span>
            )}
            {r.absent && <StatusBadge value="Ausente del corte" />}
          </div>
          <div className="mt-1">
            Oportunidad: <span className="font-mono">{r.opp}</span> · Periodo: {r.period}
          </div>
          <div>
            {r.program} · {r.level} · {r.turn}
            {role !== 'director' ? ` · ${r.advisor}` : ''}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-[#e0e8f1] pt-1.5">
            <span>Documentos:</span> <StatusBadge value={r.docStatus} />
            <span>· Términos y condiciones:</span>{' '}
            <StatusBadge value={formatTermsAcceptedLabel(r.termsAccepted)} />
          </div>
        </div>

        <h3 className="mt-0 mb-2 text-[14px] font-bold text-[#13283d]">
          Asistencia y evidencias
        </h3>
        <div className="utc-scroll mb-3 overflow-x-auto">
          <table className="w-full border-collapse text-[12px] whitespace-nowrap">
            <thead>
              <tr className="bg-[#f4f7fa] text-[10px] font-bold uppercase text-[#52657b]">
                <th className="border-b border-[#edf1f5] px-2.5 py-2 text-left">Evento</th>
                <th className="border-b border-[#edf1f5] px-2.5 py-2 text-left">Ventana</th>
                <th className="border-b border-[#edf1f5] px-2.5 py-2 text-left">Director</th>
                <th className="border-b border-[#edf1f5] px-2.5 py-2 text-left">Biométrico</th>
                <th className="border-b border-[#edf1f5] px-2.5 py-2 text-left">Comparación</th>
              </tr>
            </thead>
            <tbody>
              {state.events.map((eName) => (
                <tr key={eName}>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2 font-semibold">
                    {eName}
                  </td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2">
                    <StatusBadge value={scheduleStatus(state.calendarRules, r, eName)} />
                  </td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2">
                    <StatusBadge value={r.att[eName]?.director || 'Pendiente'} />
                  </td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2">
                    <StatusBadge value={r.att[eName]?.bio || 'Pendiente'} />
                  </td>
                  <td className="border-b border-[#edf1f5] px-2.5 py-2">
                    <StatusBadge value={compareAttendance(r, eName)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-[8px] border border-[#e2e9f0] bg-[#fafcff] p-3">
          <b className="mr-1 text-[13px] text-[#13283d]">{ev}:</b>
          {eligible ? (
            <>
              <Button variant="yes" size="sm" onClick={() => onMarkStudent(r.id, 'Sí', true)}>
                <Check className="h-3.5 w-3.5" /> Sí asistió
              </Button>
              <Button variant="no" size="sm" onClick={() => onMarkStudent(r.id, 'No', true)}>
                <X className="h-3.5 w-3.5" /> No asistió
              </Button>
            </>
          ) : (
            <StatusBadge value="Captura no disponible" />
          )}
        </div>

        <h3 className="mb-2 text-[14px] font-bold text-[#13283d]">
          Incidencias vinculadas · {linkedTickets.length}
        </h3>
        {linkedTickets.length > 0 ? (
          <div className="mb-4 space-y-1.5">
            {linkedTickets.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-[7px] border border-[#edf1f5] px-3 py-2 text-[12.5px]"
              >
                <span className="flex items-center gap-2">
                  <Button size="sm" onClick={() => onOpenModal({ type: 'ticket', id: t.id })}>
                    {t.id}
                  </Button>
                  <span>{t.type}</span>
                </span>
                <StatusBadge value={t.status} />
              </div>
            ))}
          </div>
        ) : (
          <p className="mb-4 text-[12.5px] text-[#5f7286]">Sin incidencias vinculadas.</p>
        )}

        <h3 className="mb-2 text-[14px] font-bold text-[#13283d]">
          Anotaciones operativas
        </h3>
        <div className="mb-2 space-y-2">
          {notes.map((n, idx) => (
            <NoticeBox key={`${n.date}-${idx}`}>
              <b>
                {n.who} · {formatDateMX(n.date)}
              </b>
              <div className="mt-0.5 whitespace-pre-wrap">{n.text}</div>
            </NoticeBox>
          ))}
          {!notes.length && (
            <p className="text-[12.5px] text-[#5f7286]">Sin notas registradas.</p>
          )}
        </div>
        <div className="mb-4 flex flex-col gap-2">
          <textarea
            rows={2}
            maxLength={1000}
            value={studentNote}
            onChange={(e) => setStudentNote(e.target.value)}
            placeholder="Registrar seguimiento operativo…"
            className="w-full rounded-[7px] border border-[#d8e1e9] px-3 py-2 text-[13px]"
          />
          <div>
            <Button
              size="sm"
              onClick={() => {
                if (!studentNote.trim()) {
                  onToast('Escribe una anotación');
                  return;
                }
                onSaveStudentNote(r.id, studentNote.trim());
                setStudentNote('');
              }}
            >
              Guardar anotación
            </Button>
          </div>
        </div>

        <h3 className="mb-2 text-[14px] font-bold text-[#13283d]">
          Últimos movimientos de asistencia
        </h3>
        {historyLogs.length > 0 ? (
          <div className="space-y-1.5 text-[12px]">
            {historyLogs.slice(0, 10).map((l, idx) => (
              <div
                key={`${l.date}-${idx}`}
                className="flex flex-wrap justify-between gap-2 border-b border-[#edf1f5] py-1.5"
              >
                <span className="text-[#5f7286]">
                  {l.date} · {l.user} · {l.event} / {l.source}
                </span>
                <b>
                  {l.old} → {l.value}
                </b>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[12.5px] text-[#5f7286]">Sin movimientos durante esta sala.</p>
        )}
      </Modal>
    );
  }

  // 2. JUSTIFY CHANGE MODAL (Sí -> No)
  if (modal.type === 'justify') {
    return (
      <Modal
        open
        title="Justificar cambio de asistencia"
        onClose={onClose}
        maxWidth="max-w-[500px]"
        footer={
          <>
            <Button onClick={onClose}>Cancelar</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!justifyReason.trim()) {
                  onToast('Escribe la justificación');
                  return;
                }
                onConfirmJustify(modal.id, justifyReason.trim(), modal.fromStudent);
              }}
            >
              Guardar cambio
            </Button>
          </>
        }
      >
        <p className="mt-0 mb-3 text-[13px] text-[#13283d]">
          El alumno <b className="font-mono">{modal.id}</b> ya tiene asistencia confirmada. Indica el motivo obligatorio para cambiar a <b>No</b>.
        </p>
        <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
          Motivo obligatorio
          <textarea
            rows={3}
            maxLength={300}
            value={justifyReason}
            onChange={(e) => setJustifyReason(e.target.value)}
            placeholder="Ej. Error de captura en pase de lista…"
            className="w-full rounded-[7px] border border-[#d8e1e9] px-3 py-2 text-[13px] font-normal text-[#13283d]"
          />
        </label>
      </Modal>
    );
  }

  // 3. BIO EVENT SELECTOR MODAL
  if (modal.type === 'bioEvent') {
    return (
      <Modal
        open
        title="Carga biométrica administrativa"
        onClose={onClose}
        maxWidth="max-w-[500px]"
        footer={
          <>
            <Button onClick={onClose}>Cancelar</Button>
            <Button
              variant="primary"
              onClick={() =>
                onOpenModal({ type: 'bulk', source: 'bio', event: bioEventChoice })
              }
            >
              Continuar
            </Button>
          </>
        }
      >
        <label className="mb-3 flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
          Evento
          <select
            value={bioEventChoice}
            onChange={(e) => setBioEventChoice(e.target.value)}
            className="w-full rounded-[7px] border border-[#d8e1e9] px-3 py-2 text-[13px] font-normal text-[#13283d]"
          >
            {state.events.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
        </label>
        <NoticeBox>
          Se registrará únicamente asistencia positiva. No aparecer en el archivo no equivale a &ldquo;No asistió&rdquo;.
        </NoticeBox>
      </Modal>
    );
  }

  // 4. BULK ATTENDANCE MODAL
  if (modal.type === 'bulk') {
    const isBio = modal.source === 'bio';
    const validateIds = () => {
      const ids = bulkText
        .toUpperCase()
        .split(/[\s,;]+/)
        .filter(Boolean);
      const seen = new Set<string>();
      const valid: string[] = [];
      let duplicate = 0;
      let already = 0;
      let invalid = 0;
      let review = 0;
      let recompra = 0;
      for (const id of ids) {
        if (seen.has(id)) {
          duplicate++;
          continue;
        }
        seen.add(id);
        const r = scoped.find((x) => x.id === id);
        if (!r) {
          invalid++;
          continue;
        }
        if (r.recompra) {
          recompra++;
          continue;
        }
        if (!isEligibleForCapture(state.calendarRules, r, modal.event, role)) {
          review++;
          continue;
        }
        if (r.att[modal.event]?.[modal.source] === 'Sí') {
          already++;
          continue;
        }
        valid.push(id);
      }
      setBulkPreview({ valid, already, duplicate, invalid, review, recompra });
    };

    return (
      <Modal
        open
        title={isBio ? 'Importar asistencia biométrica' : 'Captura masiva de asistencia'}
        onClose={onClose}
        footer={
          <>
            <Button onClick={onClose}>Cerrar</Button>
            <Button variant="primary" onClick={validateIds}>
              Validar matrículas
            </Button>
          </>
        }
      >
        <NoticeBox className="mb-3">
          Evento: <b>{modal.event}</b> ·{' '}
          {role === 'director' ? 'Campus ECATEPEC' : 'Alcance de tus permisos'}. Se registrará{' '}
          <b>Sí</b> en la fuente {isBio ? 'biométrica' : 'directores'}.
        </NoticeBox>

        {isBio && (
          <div className="mb-3">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
              Archivo CSV (matrícula en primera columna)
            </label>
            <input
              type="file"
              accept=".csv,.txt"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const txt = await file.text();
                const parsed = txt
                  .split(/\r?\n/)
                  .map((l) => l.split(/[,;\t]/)[0].trim().replace(/^"|"$/g, ''))
                  .filter((x) => x && !/^matr[ií]cula$/i.test(x))
                  .join('\n');
                setBulkText(parsed);
                setBulkPreview(null);
              }}
              className="w-full rounded-[7px] border border-[#d8e1e9] px-2.5 py-2 text-[13px]"
            />
          </div>
        )}

        <label className="mb-2 flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
          Matrículas (una por línea o separadas por comas)
          <textarea
            rows={6}
            value={bulkText}
            onChange={(e) => {
              setBulkText(e.target.value);
              setBulkPreview(null);
            }}
            placeholder={'UTC000001\nUTC000002'}
            className="w-full rounded-[7px] border border-[#d8e1e9] px-3 py-2 font-mono text-[13px] font-normal text-[#13283d]"
          />
        </label>

        <div className="mb-3">
          <Button
            size="sm"
            onClick={() => {
              setBulkText(
                scoped
                  .filter((r) => !r.recompra && !r.absent)
                  .slice(0, 10)
                  .map((r) => r.id)
                  .join('\n') + '\nUTC999999',
              );
              setBulkPreview(null);
            }}
          >
            Usar datos de ejemplo
          </Button>
        </div>

        {bulkPreview && (
          <div className="rounded-[9px] border border-[#c5d9ed] bg-[#f4f9ff] p-3.5">
            <div className="text-[13px] text-[#13283d]">
              <b>{bulkPreview.valid.length} listos para registrar</b>
              <div className="mt-1 text-[12px] text-[#5f7286]">
                {bulkPreview.already} ya confirmados · {bulkPreview.duplicate} duplicados ·{' '}
                {bulkPreview.invalid} fuera de alcance · {bulkPreview.review} requieren revisión
                {bulkPreview.recompra > 0
                  ? ` · ${bulkPreview.recompra} Recompra (RI) excluidos`
                  : ''}
              </div>
            </div>
            {bulkPreview.valid.length > 0 && (
              <div className="mt-3">
                <Button
                  variant="primary"
                  onClick={() =>
                    onApplyBulk(modal.source, modal.event, bulkPreview.valid)
                  }
                >
                  Confirmar {bulkPreview.valid.length} registros
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    );
  }

  // 5. POSTVENTA CASE MODAL
  if (modal.type === 'pvCase') {
    const r = scoped.find((x) => x.opp === modal.opp && !x.absent);
    if (!r) return null;
    const task = state.teamTasks[r.opp];
    const isDirector = role === 'director';
    const history = (task?.history || []).filter((e) => !isDirector || !e.internal);

    return (
      <Modal
        open
        title="Seguimiento de Postventa"
        onClose={onClose}
        footer={
          isDirector ? (
            <>
              <Button onClick={onClose}>Cerrar</Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (!pvNote.trim()) {
                    onToast('Escribe lo que confirmó el campus');
                    return;
                  }
                  onSendCampusNotice(r.opp, pvNote.trim());
                }}
              >
                Avisar a Postventa
              </Button>
            </>
          ) : task ? (
            <>
              <Button onClick={onClose}>Cerrar</Button>
              <Button variant="primary" onClick={() => onOpenTaskFromCase(r.opp)}>
                Gestionar tarea
              </Button>
            </>
          ) : (
            <Button variant="primary" onClick={onClose}>
              Cerrar
            </Button>
          )
        }
      >
        <h3 className="m-0 text-[17px] font-bold text-[#13283d]">{r.name}</h3>
        <p className="mt-0.5 mb-3 font-mono text-[12.5px] text-[#5f7286]">
          {r.id} · {r.campus}
        </p>

        <NoticeBox className="mb-3">
          Inscripción: <b>{r.status}</b> · Postventa:{' '}
          <b>{getPvStatus(r, state.pvDemoContact)}</b>
        </NoticeBox>

        {task && (
          <div className="mb-3 flex items-center gap-2 text-[13px]">
            <b className="font-mono text-[#1764ce]">{task.folio}</b>
            <StatusBadge value={task.state} />
          </div>
        )}

        {history.length > 0 ? (
          <div className="utc-scroll mb-4 max-h-[30vh] space-y-2 overflow-y-auto">
            {history.map((e, i) => (
              <div
                key={`${e.at}-${i}`}
                className="border-l-[3px] border-[#c2d9ed] pl-3 py-1 text-[12.5px]"
              >
                <div>
                  <b>{e.kind}</b> ·{' '}
                  {isDirector
                    ? e.kind === 'Aviso de campus'
                      ? 'Campus'
                      : 'Postventa'
                    : e.actor}{' '}
                  · <span className="text-[#5f7286]">{formatDateMX(e.at)}</span>
                </div>
                <p className="mt-1 mb-0 whitespace-pre-wrap text-[#13283d]">{e.text}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mb-4 text-[13px] text-[#5f7286]">Sin avisos del campus.</p>
        )}

        {isDirector && (
          <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
            ¿Qué confirmó el campus?
            <textarea
              rows={3}
              maxLength={500}
              value={pvNote}
              onChange={(e) => setPvNote(e.target.value)}
              placeholder="Ej. El alumno acudió a plantel y confirmó asistencia en horario sabatino…"
              className="w-full rounded-[7px] border border-[#bdcbd8] px-3 py-2 text-[13px] font-normal text-[#13283d]"
            />
          </label>
        )}
      </Modal>
    );
  }

  // 6. POSTVENTA TASK MODAL (with live conflict banner!)
  if (modal.type === 'task') {
    const task = state.teamTasks[modal.opp];
    if (!task) return null;
    const isSupervisor = role !== 'advisor';
    const canEdit = isSupervisor || task.owner === teamAdvisor;
    const roster = getRoster(state.teamUsers);
    const hasRemoteConflict = task.revision !== modal.openedRevision;

    return (
      <Modal
        open
        title={task.folio}
        onClose={onClose}
        footer={
          canEdit ? (
            <>
              <Button onClick={onClose}>Cerrar</Button>
              <Button
                variant="primary"
                disabled={hasRemoteConflict}
                onClick={() => {
                  if (
                    taskState === 'Resuelta' &&
                    task.state !== 'Resuelta' &&
                    !taskReply.trim()
                  ) {
                    onToast('Indica la resolución para el campus');
                    return;
                  }
                  onSaveTask(task.opp, taskOwner, taskState, taskReply.trim());
                }}
              >
                Guardar cambios
              </Button>
            </>
          ) : (
            <Button variant="primary" onClick={onClose}>
              Cerrar
            </Button>
          )
        }
      >
        {hasRemoteConflict && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-[#e2a33d] bg-[#fff8ec] p-3 text-[12.5px] text-[#92600d]">
            <span className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Otro usuario actualizó esta tarea en la sala. Recarga antes de guardar.
            </span>
            <Button
              size="sm"
              onClick={() => {
                setTaskOwner(task.owner);
                setTaskState(task.state);
                onOpenModal({ type: 'task', opp: task.opp, openedRevision: task.revision });
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" /> Cargar versión reciente
            </Button>
          </div>
        )}

        <div className="mb-4 grid gap-0.5 rounded-[8px] bg-[#f1f6fb] px-4 py-3">
          <strong className="text-[16.5px] text-[#13283d]">{task.name}</strong>
          <span className="font-mono text-[12.5px] text-[#5f7286]">
            {task.student} · {task.campus}
          </span>
          <small className="text-[12px] text-[#5f7286]">
            {task.owner || 'Sin asignar'} · {task.state}
          </small>
        </div>

        <ol className="utc-scroll mb-4 max-h-[30vh] list-none space-y-2 overflow-y-auto p-0">
          {task.history.map((h, i) => (
            <li
              key={`${h.at}-${i}`}
              className="border-l-[3px] border-[#c2d9ed] pl-3 py-1 text-[12.5px]"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <b>{h.kind}</b>
                {h.internal && (
                  <span className="rounded bg-[#edf2f7] px-1.5 py-0.5 text-[10px] font-semibold text-[#52657b]">
                    Interno
                  </span>
                )}
              </div>
              <small className="block text-[11.5px] text-[#5f7286]">
                {h.actor} · {formatDateMX(h.at)}
              </small>
              <p className="mt-1 mb-0 whitespace-pre-wrap text-[#13283d]">{h.text}</p>
            </li>
          ))}
        </ol>

        {canEdit && (
          <div className="grid grid-cols-1 gap-3 border-t border-[#e2e9f0] pt-4 sm:grid-cols-2">
            {isSupervisor && (
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
                Responsable
                <select
                  value={taskOwner}
                  onChange={(e) => setTaskOwner(e.target.value)}
                  className="rounded-[7px] border border-[#bdcbd8] bg-white px-3 py-2 text-[13px] font-normal"
                >
                  <option value="">Sin asignar</option>
                  {roster.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
              Estado
              <select
                value={taskState}
                onChange={(e) => setTaskState(e.target.value as TeamTaskState)}
                className="rounded-[7px] border border-[#bdcbd8] bg-white px-3 py-2 text-[13px] font-normal"
              >
                {(['Pendiente', 'En gestión', 'Resuelta'] as const).map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d] sm:col-span-2">
              Respuesta visible para el campus
              <textarea
                rows={3}
                maxLength={500}
                value={taskReply}
                onChange={(e) => setTaskReply(e.target.value)}
                placeholder="Explica la acción realizada o la confirmación para el campus…"
                className="w-full rounded-[7px] border border-[#bdcbd8] px-3 py-2 text-[13px] font-normal"
              />
            </label>
          </div>
        )}
      </Modal>
    );
  }

  // 7. MANAGE POSTVENTA ADVISORS MODAL
  if (modal.type === 'manageTeam') {
    const roster = getRoster(state.teamUsers);
    const knownSources = Array.from(
      new Set(
        state.records
          .map((r) => r.advisor)
          .filter((v) => v && !advisorFor(v, state.teamUsers)),
      ),
    ).sort();

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const name = advName.trim();
      const src = advSource.trim() || name;
      if (
        !name ||
        advisorFor(name, state.teamUsers) ||
        advisorFor(src, state.teamUsers) ||
        [name, src].some((v) => userKey(v) === 'sin asignar')
      ) {
        onToast('El nombre o el identificador ya está en uso o es inválido');
        return;
      }
      onCreateAdvisor(name, src);
    };

    return (
      <Modal
        open
        title="Usuarios de Postventa"
        onClose={onClose}
        maxWidth="max-w-[540px]"
        footer={<Button onClick={onClose}>Cerrar</Button>}
      >
        <form onSubmit={handleSubmit} className="mb-5 grid gap-3">
          <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
            Nombre del asesor
            <input
              required
              maxLength={100}
              value={advName}
              onChange={(e) => setAdvName(e.target.value)}
              placeholder="Nombre que verá el equipo"
              className="w-full rounded-[7px] border border-[#bdcbd8] px-3 py-2 text-[13px] font-normal"
            />
          </label>

          <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
            Asesor en la base
            <input
              list="utc-source-advisors"
              maxLength={100}
              value={advSource}
              onChange={(e) => setAdvSource(e.target.value)}
              placeholder="Ej. Asesor A (o dejar vacío para usar el mismo nombre)"
              className="w-full rounded-[7px] border border-[#bdcbd8] px-3 py-2 text-[13px] font-normal"
            />
            <datalist id="utc-source-advisors">
              {knownSources.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>

          <p className="m-0 text-[12px] text-[#5f7286]">
            El valor de la columna Asesor vincula las matrículas con su bandeja y asigna automáticamente tareas pendientes sin dueño.
          </p>

          <div>
            <Button type="submit" variant="primary">
              Dar de alta
            </Button>
          </div>
        </form>

        <h3 className="mb-2 text-[14px] font-bold text-[#13283d]">
          Asesores activos · {roster.length}
        </h3>
        {roster.length > 0 ? (
          <ul className="m-0 list-none space-y-2 p-0">
            {roster.map((name) => {
              const u = state.teamUsers[userKey(name)];
              return (
                <li
                  key={name}
                  className="border-l-[3px] border-[#c2d9ed] pl-3 py-1 text-[13px]"
                >
                  <b className="block text-[#13283d]">{name}</b>
                  <span className="text-[12px] text-[#5f7286]">
                    Vinculado a: {u?.source}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="m-0 text-[13px] text-[#5f7286]">
            Aún no hay asesores dados de alta en esta sala.
          </p>
        )}
      </Modal>
    );
  }

  // 8. NEW TICKET MODAL
  if (modal.type === 'newTicket') {
    const scopedNi = scoped.filter((r) => !r.recompra);
    return (
      <Modal
        open
        title="Nueva incidencia"
        onClose={onClose}
        maxWidth="max-w-[560px]"
        footer={
          <>
            <Button onClick={onClose}>Cancelar</Button>
            <Button
              variant="primary"
              onClick={() => {
                const match = scoped.find(
                  (r) => r.id === tStudent.trim().toUpperCase(),
                );
                if (match?.recompra) {
                  onToast(
                    'Esta matrícula es Recompra (RI): solo informativo, no aplica para tickets Banner',
                  );
                  return;
                }
                if (!match || !tNote.trim()) {
                  onToast('Indica una matrícula NI de tu alcance y una descripción');
                  return;
                }
                onCreateTicket(match.id, tType, tPriority, tNote.trim(), tEvidence);
              }}
            >
              Crear folio
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            Matrícula
            <input
              value={tStudent}
              onChange={(e) => setTStudent(e.target.value)}
              placeholder={scopedNi[0]?.id || 'UTC000001'}
              className="w-full rounded-[7px] border border-[#d8e1e9] px-3 py-2 font-mono text-[13px] font-normal text-[#13283d]"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
              Tipo de ajuste
              <select
                value={tType}
                onChange={(e) => setTType(e.target.value)}
                className="w-full rounded-[7px] border border-[#d8e1e9] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
              >
                {TICKET_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
              Prioridad
              <select
                value={tPriority}
                onChange={(e) =>
                  setTPriority(e.target.value as 'Normal' | 'Alta' | 'Crítica')
                }
                className="w-full rounded-[7px] border border-[#d8e1e9] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
              >
                {TICKET_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            Descripción · ¿qué debe corregirse?
            <textarea
              rows={4}
              maxLength={1000}
              value={tNote}
              onChange={(e) => setTNote(e.target.value)}
              className="w-full rounded-[7px] border border-[#d8e1e9] px-3 py-2 text-[13px] font-normal text-[#13283d]"
            />
          </label>

          <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            Evidencia opcional (solo nombre de archivo en demo)
            <input
              type="file"
              onChange={(e) => setTEvidence(e.target.files?.[0]?.name || '')}
              className="w-full rounded-[7px] border border-[#d8e1e9] px-2.5 py-2 text-[12.5px] font-normal text-[#13283d]"
            />
          </label>
        </div>
      </Modal>
    );
  }

  // 9. TICKET DETAIL MODAL
  if (modal.type === 'ticket') {
    const t = state.tickets.find((x) => x.id === modal.id);
    if (!t) return null;
    const isOps = role !== 'director';
    const actions = allowedTicketActions(role, t.status);
    const times = computeTicketTimes(t);

    return (
      <Modal
        open
        title={`Incidencia ${t.id}`}
        onClose={onClose}
        footer={
          actions.length > 0 ? (
            <>
              <Button onClick={onClose}>Cerrar</Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (!tReply.trim()) {
                    onToast('Escribe una retroalimentación antes de continuar');
                    return;
                  }
                  onReplyTicket(t.id, tAction, tReply.trim(), tReplyEvidence);
                  setTReply('');
                  setTReplyEvidence('');
                }}
              >
                Registrar respuesta
              </Button>
            </>
          ) : (
            <Button variant="primary" onClick={onClose}>
              Cerrar
            </Button>
          )
        }
      >
        <div className="mb-3 rounded-[9px] border border-[#e0e8f1] bg-[#f7faff] p-3 text-[12.5px] text-[#385b82]">
          <div>
            <b className="text-[#13283d]">{t.type}</b> · {t.campus} ·{' '}
            <span className="font-mono">{t.student}</span>
          </div>
          <div className="mt-1">
            Solicitado: {formatDateMX(t.createdAt)} · Último movimiento:{' '}
            {formatDateMX(t.updatedAt)}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span>
              Prioridad: <b>{t.priority}</b>
            </span>
            <StatusBadge value={t.status} />
          </div>
        </div>

        <div className="mb-3 grid grid-cols-3 gap-2">
          <MetricCard label="Responsable actual" value={ticketResponsibility(t)} />
          <MetricCard label="Tiempo Banner" value={`${times.Banner} h`} />
          <MetricCard label="Tiempo plantel" value={`${times.Plantel} h`} />
        </div>

        <NoticeBox className="mb-3">
          {t.seedTiming
            ? 'Tiempos estimados para el historial ficticio inicial. '
            : 'Tiempos calculados con transiciones de esta sala. '}
          Asignado a: <b>{t.assignee || 'Sin asignar'}</b>.
        </NoticeBox>

        {isOps && (
          <label className="mb-3 flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            Asignar responsable Banner
            <select
              value={t.assignee || 'Sin asignar'}
              onChange={(e) => onAssignTicket(t.id, e.target.value)}
              className="max-w-[280px] rounded-[7px] border border-[#d8e1e9] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
            >
              {BANNER_AGENTS.map((ag) => (
                <option key={ag} value={ag}>
                  {ag}
                </option>
              ))}
            </select>
          </label>
        )}

        <h3 className="mb-2 text-[14px] font-bold text-[#13283d]">
          Historial de comunicación
        </h3>
        <div className="utc-scroll mb-4 max-h-[32vh] space-y-2 overflow-y-auto">
          {t.thread.map((m, idx) => (
            <div
              key={`${m.date}-${idx}`}
              className={`rounded-[9px] border border-[#e2e9f0] p-3 text-[12.5px] ${
                m.who.includes('Banner') || m.who === 'Supervisor' || m.who === 'Administrador'
                  ? 'border-l-[3px] border-l-[#1764ce] bg-[#f5f9ff]'
                  : 'bg-white'
              }`}
            >
              <div className="flex justify-between gap-2">
                <b className="text-[#13283d]">{m.who}</b>
                <small className="text-[#5f7286]">{m.date}</small>
              </div>
              <div className="text-[11.5px] text-[#5f7286]">{m.action}</div>
              <p className="mt-1.5 mb-0 whitespace-pre-wrap text-[#13283d]">{m.text}</p>
              {m.evidence && (
                <div className="mt-1.5 inline-block rounded bg-[#e9f0f8] px-2 py-0.5 text-[11px] font-semibold text-[#355575]">
                  Adjunto: {m.evidence} (nombre simulado)
                </div>
              )}
            </div>
          ))}
        </div>

        {actions.length > 0 && (
          <div className="grid gap-3 border-t border-[#e2e9f0] pt-4">
            <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
              {isOps ? 'Respuesta / acción operativa' : 'Responder a Banner'}
              <select
                value={tAction}
                onChange={(e) => setTAction(e.target.value)}
                className="w-full rounded-[7px] border border-[#d8e1e9] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
              >
                {actions.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
              Retroalimentación obligatoria
              <textarea
                rows={3}
                maxLength={1000}
                value={tReply}
                onChange={(e) => setTReply(e.target.value)}
                placeholder="Explica qué se hizo, qué falta o qué debe validar el plantel…"
                className="w-full rounded-[7px] border border-[#d8e1e9] px-3 py-2 text-[13px] font-normal text-[#13283d]"
              />
            </label>

            <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
              Evidencia opcional (solo nombre en demo)
              <input
                type="file"
                onChange={(e) => setTReplyEvidence(e.target.files?.[0]?.name || '')}
                className="w-full rounded-[7px] border border-[#d8e1e9] px-2.5 py-2 text-[12.5px] font-normal text-[#13283d]"
              />
            </label>
          </div>
        )}
      </Modal>
    );
  }

  // 10. CALENDAR RULE MODAL
  if (modal.type === 'calendarRule') {
    return (
      <Modal
        open
        title="Configurar ventana de captura"
        onClose={onClose}
        footer={
          <>
            <Button onClick={onClose}>Cancelar</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!calForm.start || !calForm.end || calForm.start > calForm.end) {
                  onToast('Verifica que la fecha de inicio sea anterior o igual al fin');
                  return;
                }
                onSaveCalendarRule({
                  ...calForm,
                  id: calForm.id || 'CAL-' + (state.calendarRules.length + 1),
                });
              }}
            >
              Guardar regla
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            Evento
            <select
              value={calForm.event}
              onChange={(e) => setCalForm({ ...calForm, event: e.target.value })}
              className="rounded-[7px] border border-[#d8e1e9] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
            >
              {state.events.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            Periodo
            <select
              value={calForm.period}
              onChange={(e) => setCalForm({ ...calForm, period: e.target.value })}
              className="rounded-[7px] border border-[#d8e1e9] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
            >
              {['Todos', ...PERIODS].map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            Campus
            <select
              value={calForm.campus}
              onChange={(e) => setCalForm({ ...calForm, campus: e.target.value })}
              className="rounded-[7px] border border-[#d8e1e9] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
            >
              {['Todos', ...state.campuses.map((c) => c[0])].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            Turno
            <select
              value={calForm.turn}
              onChange={(e) => setCalForm({ ...calForm, turn: e.target.value })}
              className="rounded-[7px] border border-[#d8e1e9] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
            >
              {['Todos', ...TURNS].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            Desde
            <input
              type="date"
              value={calForm.start}
              onChange={(e) => setCalForm({ ...calForm, start: e.target.value })}
              className="rounded-[7px] border border-[#d8e1e9] px-3 py-2 text-[13px] font-normal text-[#13283d]"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            Hasta
            <input
              type="date"
              value={calForm.end}
              onChange={(e) => setCalForm({ ...calForm, end: e.target.value })}
              className="rounded-[7px] border border-[#d8e1e9] px-3 py-2 text-[13px] font-normal text-[#13283d]"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            Control
            <select
              value={calForm.state}
              onChange={(e) =>
                setCalForm({
                  ...calForm,
                  state: e.target.value as 'Automático' | 'Cerrada',
                })
              }
              className="rounded-[7px] border border-[#d8e1e9] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
            >
              <option value="Automático">Automático</option>
              <option value="Cerrada">Cerrada</option>
            </select>
          </label>
        </div>
      </Modal>
    );
  }

  // 11. NEW EVENT MODAL
  if (modal.type === 'newEvent') {
    return (
      <Modal
        open
        title="Nuevo evento"
        onClose={onClose}
        maxWidth="max-w-[460px]"
        footer={
          <>
            <Button onClick={onClose}>Cancelar</Button>
            <Button
              variant="primary"
              onClick={() => {
                const n = newEventName.trim();
                if (
                  !n ||
                  !/^[-\p{L}\p{N} ]{2,50}$/u.test(n) ||
                  state.events.includes(n)
                ) {
                  onToast('Nombre válido y único requerido');
                  return;
                }
                onCreateEvent(n);
              }}
            >
              Crear evento
            </Button>
          </>
        }
      >
        <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
          Nombre del evento
          <input
            value={newEventName}
            onChange={(e) => setNewEventName(e.target.value)}
            placeholder="Actividad de integración"
            className="w-full rounded-[7px] border border-[#d8e1e9] px-3 py-2 text-[13px] font-normal text-[#13283d]"
          />
        </label>
      </Modal>
    );
  }

  // 12. SALESFORCE CUT MODAL
  if (modal.type === 'cut') {
    const loadTable = (rows: string[][], markFull = false) => {
      if (rows.length < 2) {
        onToast('No hay filas de datos');
        return;
      }
      const headers = rows[0];
      const autoMap = Object.fromEntries(
        ALL_IMPORT_FIELDS.map((k) => [
          k,
          headers.findIndex((h) =>
            IMPORT_ALIASES[k].includes(h.toLowerCase().trim()),
          ),
        ]),
      ) as Record<AllImportFieldKey, number>;
      setCutHeaders(headers);
      setCutRows(rows.slice(1));
      setCutMap(autoMap);
      setCutFull(markFull);
      setCutPreview(null);
    };

    const generateSample = () => {
      const active = state.records.filter((r) => !r.absent).map((r) => ({ ...r }));
      if (active.length > 4) {
        active[0].status = active[0].status === 'Admitido' ? 'Validado' : 'Admitido';
        active[0].docStatus = active[0].docStatus === 'Completos' ? 'Incompletos' : 'Completos';
        active[1].campus = active[1].campus === 'ECATEPEC' ? 'COACALCO' : 'ECATEPEC';
        active[1].termsAccepted = !active[1].termsAccepted;
        active.pop();
      }
      let nextNum = state.records.length + 1;
      while (state.records.some((r) => r.id === 'UTC' + String(nextNum).padStart(6, '0'))) {
        nextNum++;
      }
      active.push({
        ...state.records[0],
        opp: '006' + String(nextNum).padStart(15, '0'),
        id: 'UTC' + String(nextNum).padStart(6, '0'),
        name: 'Alumno demo nuevo ' + nextNum,
        status: 'Pagado',
        recompra: false,
        docStatus: 'Faltantes',
        termsAccepted: false,
      });
      const riNum = nextNum + 1;
      active.push({
        ...state.records[0],
        opp: '006' + String(riNum).padStart(15, '0'),
        id: 'UTC' + String(riNum).padStart(6, '0'),
        name: 'Alumno demo RI nuevo ' + riNum,
        status: 'Admitido',
        recompra: true,
        docStatus: 'Completos',
        termsAccepted: true,
      });
      loadTable(
        [
          ALL_IMPORT_FIELDS.map((k) => IMPORT_LABELS[k]),
          ...active.map((r) =>
            ALL_IMPORT_FIELDS.map((k) =>
              k === 'recompra'
                ? formatRecompraLabel(r.recompra)
                : k === 'termsAccepted'
                  ? formatTermsAcceptedLabel(r.termsAccepted)
                  : String(r[k]),
            ),
          ),
        ],
        true,
      );
    };

    return (
      <Modal
        open
        title="Validar corte Salesforce"
        onClose={onClose}
        maxWidth="max-w-[820px]"
        footer={<Button onClick={onClose}>Cerrar</Button>}
      >
        <NoticeBox className="mb-3">
          Identificador: oportunidad de 18 caracteres. Las columnas opcionales{' '}
          <b>Estatus de documentos</b> (Completos / Incompletos / Faltantes),{' '}
          <b>Términos y condiciones</b> (Aceptado / Pendiente o Verdadero / Falso) y{' '}
          <b>Recompra</b> se mapean automáticamente si vienen en tu archivo.
        </NoticeBox>

        <div className="mb-3">
          <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            CSV ficticio con encabezados
          </label>
          <input
            type="file"
            accept=".csv,.txt"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (file.size > 5_000_000) {
                onToast('Máximo 5 MB en demo');
                return;
              }
              try {
                loadTable(csvParse(await file.text()));
              } catch (err) {
                onToast('Archivo inválido: ' + (err instanceof Error ? err.message : ''));
              }
            }}
            className="w-full rounded-[7px] border border-[#d8e1e9] px-2.5 py-2 text-[13px]"
          />
        </div>

        <div className="mb-3 flex flex-wrap gap-2">
          <Button variant="primary" onClick={generateSample}>
            Generar corte de ejemplo
          </Button>
          <Button onClick={onDownloadTemplate}>Descargar plantilla</Button>
        </div>

        <label className="mb-4 flex cursor-pointer items-center gap-2 rounded-[8px] border border-[#e2e9f0] p-3 text-[13px]">
          <input
            type="checkbox"
            checked={cutFull}
            onChange={(e) => {
              setCutFull(e.target.checked);
              setCutPreview(null);
            }}
            className="h-4 w-4 accent-[#1764ce]"
          />
          <span>Es un corte completo de todos los planteles y periodos de esta demo</span>
        </label>

        {cutHeaders.length > 0 && (
          <div className="mb-4 border-t border-[#e2e9f0] pt-4">
            <h3 className="mt-0 mb-3 text-[14px] font-bold text-[#13283d]">
              Mapeo de columnas · {fmt(cutRows.length)} filas
            </h3>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {ALL_IMPORT_FIELDS.map((k) => {
                const isOptional =
                  k === 'recompra' || k === 'docStatus' || k === 'termsAccepted';
                const emptyOptionLabel =
                  k === 'recompra'
                    ? 'No incluida (todos NI)'
                    : k === 'docStatus' || k === 'termsAccepted'
                      ? 'No incluida (conservar actual)'
                      : 'No asignada';
                return (
                  <label
                    key={k}
                    className="flex flex-col gap-1 text-[10.5px] font-bold uppercase tracking-wide text-[#5f7286]"
                  >
                    {isOptional ? `${IMPORT_LABELS[k]} (opcional)` : IMPORT_LABELS[k]}
                    <select
                      value={cutMap[k]}
                      onChange={(e) => {
                        setCutMap({ ...cutMap, [k]: Number(e.target.value) });
                        setCutPreview(null);
                      }}
                      className="rounded-[7px] border border-[#d8e1e9] bg-white px-2.5 py-1.5 text-[12.5px] font-normal text-[#13283d]"
                    >
                      <option value={-1}>{emptyOptionLabel}</option>
                      {cutHeaders.map((h, i) => (
                        <option key={`${h}-${i}`} value={i}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
            <div className="mt-3">
              <Button
                variant="primary"
                onClick={() =>
                  setCutPreview(
                    validateCutData(
                      cutRows,
                      cutMap,
                      state.records,
                      state.campuses,
                      cutFull,
                    ),
                  )
                }
              >
                Comparar y validar
              </Button>
            </div>
          </div>
        )}

        {cutPreview && (
          <div className="rounded-[10px] border border-[#c5d9ed] bg-[#f8fbff] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="m-0 text-[14.5px] font-bold text-[#13283d]">
                Vista previa · {cutPreview.full ? 'Corte completo' : 'Actualización parcial'}
              </h3>
              <span className="text-[12px] font-semibold text-[#455a70] tabular-nums">
                NI operativos: <b className="text-[#13283d]">{fmt(cutPreview.niCount)}</b> ·
                Recompra (RI): <b className="text-[#355575]">{fmt(cutPreview.recompraCount)}</b>
              </span>
            </div>
            <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <MetricCard label="Nuevos" value={cutPreview.added.length} tone="green" />
              <MetricCard label="Actualizados" value={cutPreview.changed.length} tone="blue" />
              <MetricCard label="Sin cambios" value={cutPreview.unchanged} />
              <MetricCard
                label="Ausentes"
                value={cutPreview.missing.length}
                hint="No se eliminan"
                tone="amber"
              />
              <MetricCard
                label="Errores"
                value={cutPreview.errors.length}
                hint="Bloquean la carga"
                tone="red"
              />
              <MetricCard
                label="Recompra (RI)"
                value={cutPreview.recompraCount}
                hint="Solo informativo"
              />
            </div>

            {cutPreview.errors.length > 0 ? (
              <NoticeBox>
                {cutPreview.errors.slice(0, 15).map((err, i) => (
                  <div key={i}>{err}</div>
                ))}
              </NoticeBox>
            ) : (
              <>
                <NoticeBox className="mb-3">
                  Asistencias, incidencias, notas y auditoría se conservan. Los registros de
                  Recompra (RI) quedan separados del conteo NI.{' '}
                  {cutPreview.full
                    ? 'Los ausentes quedan fuera del corte vigente, nunca se eliminan.'
                    : 'Ningún registro ausente se marcará.'}
                </NoticeBox>
                <Button variant="primary" onClick={() => onApplyCut(cutPreview)}>
                  Aplicar corte validado
                </Button>
              </>
            )}
          </div>
        )}
      </Modal>
    );
  }

  // 13. CUT DETAIL MODAL
  if (modal.type === 'cutDetail') {
    const cut = state.cutHistory.find((c) => c.id === modal.id);
    if (!cut) return null;

    return (
      <Modal
        open
        title={`Detalle ${cut.id}`}
        onClose={onClose}
        footer={
          <>
            {role === 'admin' && !cut.reversed && (
              <Button onClick={() => onReverseCut(cut.id)}>
                Revertir cambios del corte
              </Button>
            )}
            <Button variant="primary" onClick={onClose}>
              Cerrar
            </Button>
          </>
        }
      >
        <p className="mt-0 mb-3 text-[13px] text-[#5f7286]">
          {formatDateMX(cut.date)} · {cut.added} altas · {cut.changed} cambios ·{' '}
          {cut.missing} ausentes
        </p>
        <div className="utc-scroll max-h-[45vh] overflow-y-auto">
          <table className="w-full border-collapse text-[12.5px]">
            <thead>
              <tr className="bg-[#f4f7fa] text-[10.5px] font-bold uppercase text-[#52657b]">
                <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Oportunidad</th>
                <th className="border-b border-[#edf1f5] px-3 py-2 text-left">Movimiento</th>
              </tr>
            </thead>
            <tbody>
              {cut.changes.map((ch, idx) => (
                <tr key={`${ch.opp}-${idx}`}>
                  <td className="border-b border-[#edf1f5] px-3 py-2 font-mono">{ch.opp}</td>
                  <td className="border-b border-[#edf1f5] px-3 py-2">{ch.kind}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>
    );
  }

  // 14. NEW USER MODAL
  if (modal.type === 'newUser') {
    return (
      <Modal
        open
        title="Crear cuenta de director"
        onClose={onClose}
        maxWidth="max-w-[500px]"
        footer={
          <>
            <Button onClick={onClose}>Cancelar</Button>
            <Button
              variant="primary"
              onClick={() => {
                const email = userEmail.trim();
                if (
                  !email.includes('@') ||
                  !userCampuses.length ||
                  state.users.some((u) => u.email.toLowerCase() === email.toLowerCase())
                ) {
                  onToast('Correo válido, no duplicado y al menos un campus obligatorio');
                  return;
                }
                onCreateUser(email, userCampuses);
              }}
            >
              Crear cuenta de prueba
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            Correo institucional de ejemplo
            <input
              type="email"
              value={userEmail}
              onChange={(e) => setUserEmail(e.target.value)}
              placeholder="director@ejemplo.test"
              className="w-full rounded-[7px] border border-[#d8e1e9] px-3 py-2 text-[13px] font-normal text-[#13283d]"
            />
          </label>
          <div>
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
              Campus asignados
            </span>
            <div className="utc-scroll grid max-h-[34vh] grid-cols-2 gap-1.5 overflow-y-auto rounded-[8px] border border-[#e2e9f0] p-2.5">
              {state.campuses.map(([c]) => {
                const checked = userCampuses.includes(c);
                return (
                  <label key={c} className="flex cursor-pointer items-center gap-2 text-[12.5px]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setUserCampuses((prev) =>
                          e.target.checked ? [...prev, c] : prev.filter((x) => x !== c),
                        )
                      }
                      className="accent-[#1764ce]"
                    />
                    <span>{c}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </Modal>
    );
  }

  // 15. NEW CAMPUS MODAL
  if (modal.type === 'newCampus') {
    return (
      <Modal
        open
        title="Nuevo campus de muestra"
        onClose={onClose}
        maxWidth="max-w-[440px]"
        footer={
          <>
            <Button onClick={onClose}>Cancelar</Button>
            <Button
              variant="primary"
              onClick={() => {
                const n = campusName.trim().toUpperCase();
                if (
                  !/^[-\p{L}\p{N} ]{2,60}$/u.test(n) ||
                  state.campuses.some((c) => c[0] === n)
                ) {
                  onToast('Nombre válido y único requerido');
                  return;
                }
                onCreateCampus(n, campusZone);
              }}
            >
              Agregar
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            Nombre
            <input
              value={campusName}
              onChange={(e) => setCampusName(e.target.value)}
              placeholder="Ej. QUERÉTARO"
              className="w-full rounded-[7px] border border-[#d8e1e9] px-3 py-2 text-[13px] font-normal text-[#13283d]"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            Zona
            <select
              value={campusZone}
              onChange={(e) => setCampusZone(e.target.value as ZoneName)}
              className="w-full rounded-[7px] border border-[#d8e1e9] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
            >
              {(['Norte', 'Oriente', 'Centro'] as const).map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Modal>
    );
  }

  // 16. CAMPUS CAPTURE DATES SUMMARY MODAL (Director)
  if (modal.type === 'campusDates') {
    return (
      <Modal
        open
        title={`Fechas habilitadas · ${DIRECTOR_CAMPUS}`}
        onClose={onClose}
        maxWidth="max-w-[580px]"
        footer={
          <Button variant="primary" onClick={onClose}>
            Cerrar
          </Button>
        }
      >
        <p className="mt-0 mb-3 text-[13px] text-[#5f7286]">
          Solo puedes capturar asistencia cuando el evento está abierto. Si una ventana cerró, solicita el ajuste al administrador.
        </p>
        <div className="grid gap-2.5">
          {state.events.map((eventName) => {
            const info = summarizeCampusEventWindow(
              state.calendarRules,
              DIRECTOR_CAMPUS,
              eventName,
            );
            const canCapture = info.openTurns > 0;
            return (
              <div
                key={eventName}
                className={`rounded-[10px] border p-3.5 ${
                  eventName === ev
                    ? 'border-[#86b2e9] bg-[#f4f8fd]'
                    : 'border-[#e2e9f0] bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-[14px] font-bold text-[#13283d]">
                        {eventName}
                      </strong>
                      <StatusBadge
                        value={info.status === 'Parcial' ? 'Programada' : info.status}
                      />
                    </div>
                    <p className="mt-1 mb-0 flex items-center gap-1.5 text-[12.5px] text-[#5f7286]">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#1764ce]" />
                      {info.start && info.end
                        ? `${formatShortIsoDateMX(info.start)} – ${formatShortIsoDateMX(info.end)}`
                        : info.summaryText}
                    </p>
                  </div>
                  {canCapture && onSelectEventForAttendance && (
                    <Button
                      size="sm"
                      variant={eventName === ev ? 'primary' : 'default'}
                      onClick={() => {
                        onSelectEventForAttendance(eventName);
                        onClose();
                      }}
                    >
                      Pasar lista
                    </Button>
                  )}
                </div>

                {info.hasTurnDifferences && (
                  <div className="mt-2.5 grid gap-1 border-t border-[#e2e9f0] pt-2 text-[11.5px] text-[#5f7286]">
                    {info.perTurn.map((t) => (
                      <div key={t.turn} className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#13283d]">{t.turn}</span>
                        <span>
                          {t.start && t.end
                            ? `${formatShortIsoDateMX(t.start)} – ${formatShortIsoDateMX(t.end)}`
                            : 'Sin calendario'}
                        </span>
                        <StatusBadge value={t.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Modal>
    );
  }

  // 17. RECOMPRA (RI) VISIBILITY MODAL (Operations quick directory)
  if (modal.type === 'recompraList') {
    return (
      <Modal
        open
        title={`Alumnos de Recompra (RI) · ${fmt(recompraRows.length)}`}
        onClose={onClose}
        maxWidth="max-w-[920px]"
        footer={
          <>
            {onExportRecompraCsv && (
              <Button onClick={onExportRecompraCsv}>
                <Download className="h-4 w-4" /> Exportar CSV RI
              </Button>
            )}
            <Button variant="primary" onClick={onClose}>
              Cerrar
            </Button>
          </>
        }
      >
        <RecompraTableSection
          rows={recompraRows}
          role={role}
          onOpenStudent={(id) => onOpenModal({ type: 'student', id })}
        />
      </Modal>
    );
  }

  // 18. SHARE ROOM FALLBACK MODAL
  if (modal.type === 'shareRoom') {
    return (
      <Modal
        open
        title="Compartir sala de prueba"
        onClose={onClose}
        maxWidth="max-w-[520px]"
        footer={
          <Button variant="primary" onClick={onClose}>
            Cerrar
          </Button>
        }
      >
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
          Enlace de sala compartida
          <input
            readOnly
            value={modal.url}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-[7px] border border-[#bdcbd8] px-3 py-2 font-mono text-[12.5px]"
          />
        </label>
      </Modal>
    );
  }

  return null;
}
