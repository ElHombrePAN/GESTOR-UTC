import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CalendarDays,
  Check,
  CheckCircle2,
  Download,
  Layers,
  MessageSquare,
  RefreshCw,
  Repeat,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  estimateLocalStorageBudget,
  type ChunkedCutProgress,
} from '../lib/api.ts';
import {
  advisorFor,
  ALL_IMPORT_FIELDS,
  type AllImportFieldKey,
  allowedTicketActions,
  analyzeBulkMatriculas,
  type BulkCaptureAnalysis,
  canReassignTask,
  canSeeAdvisorIdentity,
  canSeeInternalNotes,
  compareAttendance,
  compareDirectorContact,
  computeTicketTimes,
  csvParse,
  evaluateCampusModule,
  filterVisibleNotes,
  filterVisibleTaskHistory,
  findOpportunitiesByMatricula,
  findStudentByKey,
  fmt,
  formatRecompraLabel,
  formatShortIsoDateMX,
  formatTermsAcceptedLabel,
  getDirectorContact,
  getPvStatus,
  getRoster,
  getScopedRecords,
  getTeamMembersForLeader,
  IMPORT_ALIASES,
  IMPORT_LABELS,
  isEligibleForCapture,
  isTaskClosed,
  scheduleStatus,
  summarizeCampusEventWindow,
  ticketResponsibility,
  userKey,
  validateCutData,
  visibleClosedBy,
  type CutDryRunResult,
} from '../lib/domain.ts';
import { measurePayloadBytes } from '../lib/roomStore.ts';
import {
  ACADEMIC_STATUSES,
  ADVISORS,
  BANNER_AGENTS,
  DIRECTOR_CAMPUS,
  formatDateMX,
  formatDayMX,
  LEVELS,
  PERIODS,
  PROGRAMS,
  PV_STATUSES,
  TICKET_PRIORITIES,
  TICKET_TYPES,
  TURNS,
} from '../lib/seed.ts';
import type {
  AppDataState,
  CalendarRule,
  DirectorContactStatus,
  PostventaStatus,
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
  | { type: 'pvCase'; opp: string; draftNote?: string }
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
  roomId = 'utc-demo',
  cutProgress = null,
  onClose,
  onOpenModal,
  onMarkStudent,
  onConfirmJustify,
  onApplyBulk,
  onSaveStudentNote,
  onSendCampusNotice,
  onCloseNotice,
  onOpenTaskFromCase,
  onSaveTask,
  onUpdatePvStatus,
  onSetDirectorContact,
  onCreateAdvisor,
  onToggleAdvisor,
  onCreateTicket,
  onReplyTicket,
  onAssignTicket,
  onSaveCalendarRule,
  onCreateEvent,
  onApplyCut,
  onRetryCut,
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
  roomId?: string;
  cutProgress?: ChunkedCutProgress | null;
  onClose: () => void;
  onOpenModal: (m: ActiveModal) => void;
  onMarkStudent: (oppOrId: string, val: 'Sí' | 'No', fromStudent?: boolean) => void;
  onConfirmJustify: (oppOrId: string, reason: string, fromStudent: boolean) => void;
  onApplyBulk: (source: 'director' | 'bio', eventName: string, validOpps: string[]) => void;
  onSaveStudentNote: (oppOrId: string, text: string, internal?: boolean) => void;
  onSendCampusNotice: (opp: string, text: string) => Promise<boolean> | void;
  onCloseNotice?: (opp: string, reason?: string) => Promise<boolean> | void;
  onOpenTaskFromCase: (opp: string) => void;
  onSaveTask: (
    opp: string,
    owner: string,
    nextState: TeamTaskState,
    reply: string,
    internal?: boolean,
    nextPvStatus?: PostventaStatus,
  ) => void;
  onUpdatePvStatus?: (opp: string, status: PostventaStatus) => void;
  onSetDirectorContact?: (opp: string, value: DirectorContactStatus) => void;
  onCreateAdvisor: (name: string, source: string, team?: string, userRole?: 'advisor' | 'team_leader') => void;
  onToggleAdvisor?: (name: string, active: boolean) => void;
  onCreateTicket: (
    oppOrId: string,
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
  onRetryCut?: () => void;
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
  const [studentNoteInternal, setStudentNoteInternal] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkAnalysis, setBulkAnalysis] = useState<BulkCaptureAnalysis | null>(null);
  const [bulkResolvedOpps, setBulkResolvedOpps] = useState<Record<string, string>>({});
  const [bioEventChoice, setBioEventChoice] = useState(ev);
  const [pvNote, setPvNote] = useState('');
  const [pvSending, setPvSending] = useState(false);

  // Task modal state
  const [taskOwner, setTaskOwner] = useState('');
  const [taskState, setTaskState] = useState<TeamTaskState>('Pendiente');
  const [taskReply, setTaskReply] = useState('');
  const [taskReplyInternal, setTaskReplyInternal] = useState(false);
  const [taskPvStatus, setTaskPvStatus] = useState<PostventaStatus | ''>('');

  // Manage team state
  const [advName, setAdvName] = useState('');
  const [advSource, setAdvSource] = useState('');
  const [advTeam, setAdvTeam] = useState('');
  const [advRole, setAdvRole] = useState<'advisor' | 'team_leader'>('advisor');

  // Ticket states
  const [tStudent, setTStudent] = useState('');
  const [tSelectedOpp, setTSelectedOpp] = useState('');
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
    if (modal.type === 'student') {
      setStudentNote('');
      setStudentNoteInternal(false);
    }
    if (modal.type === 'bulk') {
      setBulkText('');
      setBulkAnalysis(null);
      setBulkResolvedOpps({});
    }
    if (modal.type === 'bioEvent') setBioEventChoice(ev);
    if (modal.type === 'pvCase') {
      setPvNote(modal.draftNote || '');
      setPvSending(false);
    }
    if (modal.type === 'task') {
      const t = state.teamTasks[modal.opp];
      const rec = state.records.find((x) => x.opp === modal.opp);
      if (t) {
        setTaskOwner(t.owner);
        setTaskState(t.state);
        setTaskReply('');
        setTaskReplyInternal(false);
        setTaskPvStatus(rec ? getPvStatus(rec, state.pvDemoContact) : '');
      }
    }
    if (modal.type === 'manageTeam') {
      setAdvName('');
      setAdvSource('');
      setAdvTeam(state.teams[0]?.name || 'Equipo Norte-Centro');
      setAdvRole('advisor');
    }
    if (modal.type === 'newTicket') {
      const pre = modal.studentId
        ? findStudentByKey(state.records, modal.studentId)
        : undefined;
      setTStudent(pre ? pre.id : modal.studentId || '');
      setTSelectedOpp(pre ? pre.opp : '');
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
  }, [
    modal?.type,
    modal && 'id' in modal ? modal.id : '',
    modal && 'opp' in modal ? modal.opp : '',
    modal?.type === 'pvCase' ? modal.draftNote || '' : '',
  ]);

  if (!modal) return null;

  const scoped = getScopedRecords(state.records, role);
  const showAdvisor = canSeeAdvisorIdentity(role);
  const showInternal = canSeeInternalNotes(role);

  // 1. STUDENT 360° DOSSIER MODAL (opportunity-keyed with multi-opp disambiguator)
  if (modal.type === 'student') {
    const r = findStudentByKey(scoped, modal.id);
    if (!r) return null;

    const siblingOpps = findOpportunitiesByMatricula(state.records, r.id, role);
    const hasMultipleOpps = siblingOpps.length > 1;

    if (r.recompra) {
      return (
        <Modal
          open
          title={r.name}
          onClose={onClose}
          maxWidth="max-w-[620px]"
          footer={
            <Button variant="primary" onClick={onClose}>
              Cerrar
            </Button>
          }
        >
          {hasMultipleOpps && (
            <div className="mb-3 rounded-[9px] border border-[#c5d9ed] bg-[#f4f8fe] p-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold text-[#13283d]">
                <Layers className="h-3.5 w-3.5 text-[#1764ce]" />
                Esta matrícula tiene {siblingOpps.length} inscripciones activas (elige la oportunidad exacta):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {siblingOpps.map((o) => (
                  <button
                    key={o.opp}
                    type="button"
                    onClick={() => onOpenModal({ type: 'student', id: o.opp })}
                    className={`rounded-[6px] border px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                      o.opp === r.opp
                        ? 'border-[#1764ce] bg-[#1764ce] text-white'
                        : 'border-[#c8d8ea] bg-white text-[#28486b] hover:bg-[#eef5fe]'
                    }`}
                  >
                    {o.campus} · {o.period} · {o.recompra ? 'RI' : 'NI'} · {o.status}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#e7eef6] px-2.5 py-1 text-[11.5px] font-bold text-[#355575]">
              <Repeat className="h-3.5 w-3.5" /> RI · Recompra (solo informativo)
            </span>
            {r.brand && (
              <span className="rounded-[5px] bg-[#eef2f6] px-2 py-0.5 text-[11px] font-semibold text-[#455a70]">
                {r.brand}
              </span>
            )}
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
                Matrícula / Origen
              </dt>
              <dd className="m-0 mt-0.5 font-mono font-semibold text-[#13283d]">
                {r.id}
                {r.originId ? ` (Origen: ${r.originId})` : ''}
              </dd>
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
                Oportunidad (identificador oficial)
              </dt>
              <dd className="m-0 mt-0.5 font-mono text-[12px] text-[#52657b]">
                {r.opp}
                {showAdvisor && r.advisor ? ` · Asesor: ${r.advisor}` : ''}
              </dd>
            </div>
          </dl>
        </Modal>
      );
    }

    const linkedTickets = state.tickets.filter(
      (t) =>
        (t.opp ? t.opp === r.opp : t.student === r.id) &&
        (role !== 'director' || t.campus === r.campus),
    );
    const linkedTask = state.teamTasks[r.opp];
    const visibleTaskHistory = linkedTask
      ? filterVisibleTaskHistory(linkedTask.history, role)
      : [];
    const notes = filterVisibleNotes(state.notesByOpp[r.opp] || [], role).filter(
      (n) => role !== 'director' || n.campus === r.campus,
    );
    const historyLogs = state.logs.filter(
      (l) =>
        (l.opp ? l.opp === r.opp : l.id === r.id) &&
        (role !== 'director' || l.campus === r.campus),
    );
    const attModuleGate = evaluateCampusModule(state.campusModules, 'attendance');
    const attendanceLockedForDirector = role === 'director' && !attModuleGate.enabled;
    const eligible = isEligibleForCapture(
      state.calendarRules,
      r,
      ev,
      role,
      undefined,
      state.campusModules,
    );
    const pvStatus = getPvStatus(r, state.pvDemoContact);
    const directorContact = getDirectorContact(r);
    const contactDiag = compareDirectorContact(r, state.pvDemoContact);
    const canEditDirectorContact = Boolean(
      onSetDirectorContact &&
        !r.absent &&
        (role === 'director' || role === 'admin' || role === 'supervisor'),
    );

    // "Pendiente por verificar" checklist (V0.8 item 7)
    const pendingChecklist: string[] = [];
    if (r.docStatus !== 'Completos') {
      pendingChecklist.push(`Documentos en estatus ${r.docStatus}`);
    }
    if (!r.termsAccepted) {
      pendingChecklist.push('Términos y condiciones pendientes de aceptación');
    }
    if (!attendanceLockedForDirector && (r.att[ev]?.director || 'Pendiente') === 'Pendiente') {
      pendingChecklist.push(`Asistencia Director pendiente en ${ev}`);
    }
    if (!r.paymentStatus || r.paymentStatus === 'Por verificar') {
      pendingChecklist.push('Confirmación de pago pendiente por verificar');
    }

    return (
      <Modal
        open
        title={`Expediente 360° · ${r.name}`}
        onClose={onClose}
        maxWidth="max-w-[760px]"
        footer={
          <>
            {role === 'director' && !r.absent && (
              <Button onClick={() => onOpenModal({ type: 'pvCase', opp: r.opp })}>
                {linkedTask ? (
                  isTaskClosed(linkedTask) ? (
                    <>
                      <Archive className="h-3.5 w-3.5" /> Histórico {linkedTask.folio}
                    </>
                  ) : (
                    <>
                      <MessageSquare className="h-3.5 w-3.5" /> Ver aviso {linkedTask.folio}
                    </>
                  )
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" /> Avisar a Postventa
                  </>
                )}
              </Button>
            )}
            {role !== 'banner' && role !== 'operations' && (
              <Button onClick={() => onOpenModal({ type: 'newTicket', studentId: r.opp })}>
                Levantar incidencia
              </Button>
            )}
            <Button variant="primary" onClick={onClose}>
              Cerrar
            </Button>
          </>
        }
      >
        {hasMultipleOpps && (
          <div className="mb-3 rounded-[9px] border border-[#c5d9ed] bg-[#f4f8fe] p-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold text-[#13283d]">
              <Layers className="h-3.5 w-3.5 text-[#1764ce]" />
              Esta matrícula tiene {siblingOpps.length} oportunidades en el sistema (cambia aquí sin perder contexto):
            </div>
            <div className="flex flex-wrap gap-1.5">
              {siblingOpps.map((o) => (
                <button
                  key={o.opp}
                  type="button"
                  onClick={() => onOpenModal({ type: 'student', id: o.opp })}
                  className={`rounded-[6px] border px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                    o.opp === r.opp
                      ? 'border-[#1764ce] bg-[#1764ce] text-white'
                      : 'border-[#c8d8ea] bg-white text-[#28486b] hover:bg-[#eef5fe]'
                  }`}
                >
                  {o.campus} · {o.period} · {o.program} · {o.status}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 360° Identity & Academic vs Postventa Status Summary */}
        <div className="mb-4 rounded-[10px] border border-[#e0e8f1] bg-[#f7faff] p-3.5 text-[12.5px] text-[#385b82]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <b className="font-mono text-[13.5px] text-[#13283d]">{r.id}</b>
              <span className="rounded bg-[#e7eef6] px-1.5 py-0.5 text-[10.5px] font-bold text-[#355575]">
                {r.enrollmentOrigin || 'NI'}
              </span>
              <span className="rounded bg-[#edf2f7] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#455a70]">
                {r.brand || 'UTC Presencial'}
              </span>
              {r.absent && <StatusBadge value="Ausente del corte" />}
            </div>
            <span className="font-mono text-[11px] text-[#5f7286]" title="ID de oportunidad de 18 caracteres">
              Opp: {r.opp}
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-1 gap-2 border-t border-[#e0e8f1] pt-2.5 sm:grid-cols-2">
            <div>
              <span className="block text-[10.5px] font-bold uppercase text-[#5f7286]">
                Estatus académico (corte) vs. Postventa
              </span>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span className="text-[11.5px] text-[#52657b]">Inscripción:</span>
                <StatusBadge value={r.status} />
                <span className="text-[11.5px] text-[#52657b]">· Postventa:</span>
                <b className="text-[#13283d]">{pvStatus}</b>
                {linkedTask && (
                  <span className="font-mono text-[11px] font-semibold text-[#1764ce]">
                    ({linkedTask.folio} · {linkedTask.state})
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11.5px]">
                <span className="text-[#52657b]">Contacto previo Director:</span>
                {canEditDirectorContact ? (
                  <div
                    className="inline-flex rounded-[6px] border border-[#d6e0ea] bg-[#f4f7fa] p-[1.5px]"
                    role="group"
                    aria-label="Contacto previo del Director"
                  >
                    <button
                      type="button"
                      aria-pressed={directorContact === 'Localizado'}
                      onClick={() =>
                        onSetDirectorContact?.(
                          r.opp,
                          directorContact === 'Localizado' ? 'Pendiente' : 'Localizado',
                        )
                      }
                      className={`rounded-[4px] px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                        directorContact === 'Localizado'
                          ? 'bg-[#12805c] text-white'
                          : 'text-[#46586a] hover:text-[#13283d]'
                      }`}
                    >
                      Sí
                    </button>
                    <button
                      type="button"
                      aria-pressed={directorContact === 'No localizado'}
                      onClick={() =>
                        onSetDirectorContact?.(
                          r.opp,
                          directorContact === 'No localizado' ? 'Pendiente' : 'No localizado',
                        )
                      }
                      className={`rounded-[4px] px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                        directorContact === 'No localizado'
                          ? 'bg-[#c43e4b] text-white'
                          : 'text-[#46586a] hover:text-[#13283d]'
                      }`}
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <b
                    className={
                      directorContact === 'Localizado'
                        ? 'text-[#12664a]'
                        : directorContact === 'No localizado'
                          ? 'text-[#a82c3c]'
                          : 'text-[#5f7286]'
                    }
                  >
                    {directorContact}
                  </b>
                )}
                {contactDiag === 'Solo Postventa' && (
                  <span className="font-semibold text-[#a82c3c]">· Solo Postventa</span>
                )}
                {contactDiag === 'Solo Director' && (
                  <span className="font-semibold text-[#1764ce]">· Solo Director</span>
                )}
              </div>
            </div>
            <div>
              <span className="block text-[10.5px] font-bold uppercase text-[#5f7286]">
                Plantel, programa y periodo
              </span>
              <div className="mt-1 text-[#13283d]">
                <b>{r.campus}</b> ({r.zone}) · Periodo <span className="font-mono">{r.period}</span>
                <div className="text-[12px] text-[#52657b]">
                  {r.program} · {r.level} · {r.turn}
                  {showAdvisor && r.advisor ? ` · Asesor: ${r.advisor}` : ''}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-[#e0e8f1] pt-2.5 text-[11.5px] sm:grid-cols-4">
            <div>
              <span className="block text-[10px] font-bold uppercase text-[#5f7286]">Pago / Beneficio</span>
              <span className="font-semibold text-[#13283d]">
                {r.paymentStatus || 'Pagado'} · {r.benefit || 'Sin beca'}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-[#5f7286]">Documentos</span>
              <StatusBadge value={r.docStatus} />
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-[#5f7286]">Términos y cond.</span>
              <StatusBadge value={formatTermsAcceptedLabel(r.termsAccepted)} />
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-[#5f7286]">Fechas clave</span>
              <span className="text-[#13283d] tabular-nums">
                {r.paidAt ? `Pago: ${r.paidAt.slice(0, 10)}` : 'Pago: s/f'}
                {r.admittedAt ? ` · Adm: ${r.admittedAt.slice(0, 10)}` : ''}
              </span>
            </div>
          </div>

          {r.originId && (
            <div className="mt-2 border-t border-[#e0e8f1] pt-1.5 text-[11.5px] text-[#52657b]">
              Matrícula de origen: <b className="font-mono text-[#13283d]">{r.originId}</b>
            </div>
          )}
        </div>

        {/* Pendiente por verificar checklist */}
        {pendingChecklist.length > 0 && (
          <div className="mb-4 rounded-[9px] border border-[#edd8b4] bg-[#fffaf0] px-3.5 py-2.5 text-[12px] text-[#7c5210]">
            <strong className="mb-1 block text-[11.5px] uppercase tracking-wide text-[#92600d]">
              Pendiente por verificar ({pendingChecklist.length})
            </strong>
            <ul className="m-0 list-disc space-y-0.5 pl-4">
              {pendingChecklist.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        <h3 className="mt-0 mb-2 text-[14px] font-bold text-[#13283d]">
          Asistencia y evidencias separadas por fuente
        </h3>
        <div className="utc-scroll mb-3 overflow-x-auto">
          <table className="w-full border-collapse text-[12px] whitespace-nowrap">
            <thead>
              <tr className="bg-[#f4f7fa] text-[10px] font-bold uppercase text-[#52657b]">
                <th className="border-b border-[#edf1f5] px-2.5 py-2 text-left">Evento</th>
                <th className="border-b border-[#edf1f5] px-2.5 py-2 text-left">Ventana</th>
                <th className="border-b border-[#edf1f5] px-2.5 py-2 text-left">Director</th>
                <th className="border-b border-[#edf1f5] px-2.5 py-2 text-left">Biométrico</th>
                <th className="border-b border-[#edf1f5] px-2.5 py-2 text-left">Automatización</th>
                <th className="border-b border-[#edf1f5] px-2.5 py-2 text-left">Comparación</th>
              </tr>
            </thead>
            <tbody>
              {state.events.map((eName) => {
                const ts = r.attTimestamps?.[eName];
                return (
                  <tr key={eName}>
                    <td className="border-b border-[#edf1f5] px-2.5 py-2 font-semibold">
                      {eName}
                    </td>
                    <td className="border-b border-[#edf1f5] px-2.5 py-2">
                      <StatusBadge value={scheduleStatus(state.calendarRules, r, eName)} />
                    </td>
                    <td className="border-b border-[#edf1f5] px-2.5 py-2">
                      <StatusBadge value={r.att[eName]?.director || 'Pendiente'} />
                      {ts?.director && (
                        <div className="mt-0.5 text-[10px] text-[#6d8094] tabular-nums">
                          {formatDateMX(ts.director)}
                        </div>
                      )}
                    </td>
                    <td className="border-b border-[#edf1f5] px-2.5 py-2">
                      <StatusBadge value={r.att[eName]?.bio || 'Pendiente'} />
                      {ts?.bio && (
                        <div className="mt-0.5 text-[10px] text-[#6d8094] tabular-nums">
                          {formatDateMX(ts.bio)}
                        </div>
                      )}
                    </td>
                    <td className="border-b border-[#edf1f5] px-2.5 py-2">
                      <StatusBadge value={r.automationAtt?.[eName] || 'Pendiente'} />
                      {ts?.automation && (
                        <div className="mt-0.5 text-[10px] text-[#6d8094] tabular-nums">
                          {formatDateMX(ts.automation)}
                        </div>
                      )}
                    </td>
                    <td className="border-b border-[#edf1f5] px-2.5 py-2">
                      <StatusBadge value={compareAttendance(r, eName)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {role !== 'operations' && role !== 'banner' && (
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-[8px] border border-[#e2e9f0] bg-[#fafcff] p-3">
            <b className="mr-1 text-[13px] text-[#13283d]">{ev}:</b>
            {eligible ? (
              <>
                <Button variant="yes" size="sm" onClick={() => onMarkStudent(r.opp, 'Sí', true)}>
                  <Check className="h-3.5 w-3.5" /> Sí asistió
                </Button>
                <Button variant="no" size="sm" onClick={() => onMarkStudent(r.opp, 'No', true)}>
                  <X className="h-3.5 w-3.5" /> No asistió
                </Button>
              </>
            ) : attendanceLockedForDirector ? (
              <span className="rounded-[6px] bg-[#fff4dd] px-2.5 py-1 text-[12px] font-semibold text-[#92600d]">
                {attModuleGate.status === 'Programado'
                  ? `Captura habilitada a partir del ${attModuleGate.shortDateLabel}`
                  : 'Captura deshabilitada por Administración'}
              </span>
            ) : (
              <StatusBadge value="Captura no disponible" />
            )}
          </div>
        )}

        {/* Linked Postventa communication (strictly privacy-filtered for Director) */}
        {linkedTask && role !== 'operations' && (
          <div className="mb-4">
            <h3 className="mb-2 text-[14px] font-bold text-[#13283d]">
              Seguimiento Postventa · {linkedTask.folio}
            </h3>
            <div className="space-y-1.5 rounded-[8px] border border-[#e2e9f0] bg-[#f8fbff] p-3 text-[12px]">
              {visibleTaskHistory.map((h, i) => (
                <div key={`${h.at}-${i}`} className="border-b border-[#e8eff6] pb-1.5 last:border-b-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[#52657b]">
                    <span>
                      <b className="text-[#13283d]">{h.kind}</b> · {h.actor}
                    </span>
                    <span className="tabular-nums">{formatDateMX(h.at)}</span>
                  </div>
                  <p className="mt-0.5 mb-0 text-[#13283d]">{h.text}</p>
                </div>
              ))}
              {visibleTaskHistory.length === 0 && (
                <p className="m-0 text-[#5f7286]">Sin mensajes públicos registrados.</p>
              )}
            </div>
          </div>
        )}

        <h3 className="mb-2 text-[14px] font-bold text-[#13283d]">
          Incidencias Banner vinculadas · {linkedTickets.length}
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
          <p className="mb-4 text-[12.5px] text-[#5f7286]">Sin incidencias vinculadas a esta oportunidad.</p>
        )}

        <h3 className="mb-2 text-[14px] font-bold text-[#13283d]">
          Anotaciones operativas
        </h3>
        <div className="mb-2 space-y-2">
          {notes.map((n, idx) => (
            <NoticeBox key={`${n.date}-${idx}`}>
              <div className="flex flex-wrap items-center gap-1.5">
                <b>
                  {showAdvisor ? n.who : n.who.startsWith('Director') ? n.who : 'Postventa'} ·{' '}
                  {formatDateMX(n.date)}
                </b>
                {n.internal && (
                  <span className="rounded bg-[#e2e9f0] px-1.5 py-0.5 text-[10px] font-bold text-[#46586a]">
                    Interna
                  </span>
                )}
              </div>
              <div className="mt-0.5 whitespace-pre-wrap">{n.text}</div>
            </NoticeBox>
          ))}
          {!notes.length && (
            <p className="text-[12.5px] text-[#5f7286]">Sin notas registradas.</p>
          )}
        </div>
        {role !== 'operations' && (
          <div className="mb-4 flex flex-col gap-2">
            <textarea
              rows={2}
              maxLength={1000}
              value={studentNote}
              onChange={(e) => setStudentNote(e.target.value)}
              placeholder="Registrar seguimiento operativo…"
              className="w-full rounded-[7px] border border-[#d8e1e9] px-3 py-2 text-[13px]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              {showInternal ? (
                <label className="flex cursor-pointer items-center gap-1.5 text-[12px] text-[#52657b]">
                  <input
                    type="checkbox"
                    checked={studentNoteInternal}
                    onChange={(e) => setStudentNoteInternal(e.target.checked)}
                    className="accent-[#1764ce]"
                  />
                  Nota interna (oculta para Director de plantel)
                </label>
              ) : (
                <span />
              )}
              <Button
                size="sm"
                onClick={() => {
                  if (!studentNote.trim()) {
                    onToast('Escribe una anotación');
                    return;
                  }
                  onSaveStudentNote(r.opp, studentNote.trim(), showInternal ? studentNoteInternal : false);
                  setStudentNote('');
                  setStudentNoteInternal(false);
                }}
              >
                Guardar anotación
              </Button>
            </div>
          </div>
        )}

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

  // 4. BULK ATTENDANCE MODAL (V0.8: opportunity-first + ambiguity reconciliation bucket)
  if (modal.type === 'bulk') {
    const isBio = modal.source === 'bio';
    const validateIds = () => {
      const analysis = analyzeBulkMatriculas(
        bulkText,
        scoped,
        state.calendarRules,
        modal.event,
        modal.source,
        role,
        'Sí',
      );
      setBulkAnalysis(analysis);
      setBulkResolvedOpps({});
    };

    const resolvedOppsList = bulkAnalysis
      ? [
          ...bulkAnalysis.ok.map((r) => r.opp),
          ...Object.values(bulkResolvedOpps).filter(Boolean),
        ]
      : [];

    return (
      <Modal
        open
        title={isBio ? 'Importar asistencia biométrica' : 'Captura masiva de asistencia'}
        onClose={onClose}
        maxWidth="max-w-[660px]"
        footer={
          <>
            <Button onClick={onClose}>Cerrar</Button>
            <Button variant="primary" onClick={validateIds}>
              Validar matrículas / oportunidades
            </Button>
          </>
        }
      >
        <NoticeBox className="mb-3">
          Evento: <b>{modal.event}</b> ·{' '}
          {role === 'director' ? 'Campus ECATEPEC' : 'Alcance de tus permisos'}. Se registrará{' '}
          <b>Sí</b> en la fuente {isBio ? 'biométrica' : 'directores'}. Puedes pegar matrículas o
          IDs de oportunidad (18 caracteres); si una matrícula tiene varias inscripciones activas,
          te pediremos elegir la oportunidad exacta.
        </NoticeBox>

        {isBio && (
          <div className="mb-3">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
              Archivo CSV (matrícula u oportunidad en primera columna)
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
                  .filter((x) => x && !/^(matr[ií]cula|oportunidad)$/i.test(x))
                  .join('\n');
                setBulkText(parsed);
                setBulkAnalysis(null);
                setBulkResolvedOpps({});
              }}
              className="w-full rounded-[7px] border border-[#d8e1e9] px-2.5 py-2 text-[13px]"
            />
          </div>
        )}

        <label className="mb-2 flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
          Matrículas u Oportunidades (una por línea o separadas por comas)
          <textarea
            rows={6}
            value={bulkText}
            onChange={(e) => {
              setBulkText(e.target.value);
              setBulkAnalysis(null);
              setBulkResolvedOpps({});
            }}
            placeholder={'UTC000001\n006000000000000002'}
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
              setBulkAnalysis(null);
              setBulkResolvedOpps({});
            }}
          >
            Usar datos de ejemplo
          </Button>
        </div>

        {bulkAnalysis && (
          <div className="space-y-3 rounded-[9px] border border-[#c5d9ed] bg-[#f4f9ff] p-3.5">
            <div className="text-[13px] text-[#13283d]">
              <b>{resolvedOppsList.length} oportunidades listas para registrar</b>
              <div className="mt-1 text-[12px] text-[#5f7286]">
                {bulkAnalysis.ok.length} inequívocas · {bulkAnalysis.ambiguous.length} ambiguas ·{' '}
                {bulkAnalysis.already.length} ya confirmadas · {bulkAnalysis.duplicates} duplicados ·{' '}
                {bulkAnalysis.notFound.length} fuera de alcance · {bulkAnalysis.outOfWindow.length} fuera de ventana
                {bulkAnalysis.recompra.length > 0
                  ? ` · ${bulkAnalysis.recompra.length} Recompra (RI) excluidos`
                  : ''}
              </div>
            </div>

            {bulkAnalysis.ambiguous.length > 0 && (
              <div className="rounded-[8px] border border-[#e2c287] bg-[#fffaf0] p-3">
                <div className="mb-2 text-[12px] font-bold text-[#92600d]">
                  Reconciliación de matrículas ambiguas ({bulkAnalysis.ambiguous.length})
                </div>
                <div className="space-y-2">
                  {bulkAnalysis.ambiguous.map((amb) => (
                    <div
                      key={amb.token}
                      className="rounded-[7px] border border-[#eedbb7] bg-white p-2.5 text-[12px]"
                    >
                      <div className="mb-1 font-mono font-bold text-[#13283d]">
                        {amb.token} · {amb.matches.length} inscripciones activas
                      </div>
                      <select
                        value={bulkResolvedOpps[amb.token] || ''}
                        onChange={(e) =>
                          setBulkResolvedOpps((prev) => ({
                            ...prev,
                            [amb.token]: e.target.value,
                          }))
                        }
                        className="w-full rounded-[6px] border border-[#d8e1e9] bg-white px-2.5 py-1.5 text-[12px] text-[#13283d]"
                      >
                        <option value="">Omitir (no registrar hasta elegir oportunidad)</option>
                        {amb.matches.map((m) => (
                          <option key={m.opp} value={m.opp}>
                            {m.opp} · {m.campus} · {m.period} · {m.program} ({m.status})
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {resolvedOppsList.length > 0 && (
              <div>
                <Button
                  variant="primary"
                  onClick={() => onApplyBulk(modal.source, modal.event, resolvedOppsList)}
                >
                  Confirmar {resolvedOppsList.length} registros
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    );
  }

  // 5. POSTVENTA CASE MODAL (V0.8+: accurate delivery badge, separate evidences, close notice + full history)
  if (modal.type === 'pvCase') {
    const r = scoped.find((x) => x.opp === modal.opp && !x.absent);
    if (!r) return null;
    const task = state.teamTasks[r.opp];
    const isDirector = role === 'director';
    const isClosed = isTaskClosed(task);
    const canCloseFromCase = Boolean(
      task && !isClosed && onCloseNotice && (isDirector || role === 'supervisor' || role === 'admin'),
    );
    const history = filterVisibleTaskHistory(task?.history || [], role);
    const pvStatus = getPvStatus(r, state.pvDemoContact);
    const directorContact = getDirectorContact(r);
    const contactDiag = compareDirectorContact(r, state.pvDemoContact);
    const dirAtt = r.att[ev]?.director || 'Pendiente';
    const bioAtt = r.att[ev]?.bio || 'Pendiente';
    const autoAtt = r.automationAtt?.[ev] || 'Pendiente';
    const ts = r.attTimestamps?.[ev];

    const deliveryLabel = task
      ? task.deliveryConfirmed && task.deliveryMode === 'remote'
        ? 'Recibido por Postventa'
        : 'Guardado en este navegador'
      : null;

    return (
      <Modal
        open
        title={isClosed ? 'Histórico de aviso a Postventa' : 'Seguimiento de Postventa'}
        onClose={onClose}
        maxWidth="max-w-[620px]"
        footer={
          isDirector ? (
            <>
              <Button onClick={onClose}>Salir</Button>
              {canCloseFromCase && (
                <Button
                  variant={task?.state === 'Resuelta' ? 'primary' : 'yes'}
                  disabled={pvSending}
                  onClick={async () => {
                    if (pvSending || !onCloseNotice) return;
                    setPvSending(true);
                    try {
                      await onCloseNotice(r.opp, pvNote.trim());
                    } finally {
                      setPvSending(false);
                    }
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {pvSending ? 'Cerrando…' : 'Cerrar aviso'}
                </Button>
              )}
              <Button
                variant={task?.state === 'Resuelta' || isClosed ? 'default' : 'primary'}
                disabled={pvSending}
                onClick={async () => {
                  if (pvSending) return;
                  if (!pvNote.trim()) {
                    onToast('Escribe lo que confirmó el campus');
                    return;
                  }
                  setPvSending(true);
                  try {
                    await onSendCampusNotice(r.opp, pvNote.trim());
                  } finally {
                    setPvSending(false);
                  }
                }}
              >
                <Send className="h-3.5 w-3.5" />
                {pvSending
                  ? 'Enviando aviso…'
                  : isClosed
                    ? 'Reabrir con nuevo aviso'
                    : task
                      ? 'Agregar seguimiento'
                      : 'Avisar a Postventa'}
              </Button>
            </>
          ) : task ? (
            <>
              <Button onClick={onClose}>Salir</Button>
              {canCloseFromCase && (
                <Button
                  variant="yes"
                  disabled={pvSending}
                  onClick={async () => {
                    if (pvSending || !onCloseNotice) return;
                    setPvSending(true);
                    try {
                      await onCloseNotice(r.opp, '');
                    } finally {
                      setPvSending(false);
                    }
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Cerrar aviso
                </Button>
              )}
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
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="m-0 text-[17px] font-bold text-[#13283d]">{r.name}</h3>
            <p className="mt-0.5 mb-0 font-mono text-[12px] text-[#5f7286]">
              {r.id} · {r.campus} · Opp: {r.opp}
            </p>
          </div>
          {deliveryLabel && (
            <span
              className={`inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1 text-[11px] font-semibold ${
                deliveryLabel === 'Recibido por Postventa'
                  ? 'bg-[#e6f5ef] text-[#12664a]'
                  : 'bg-[#edf2f7] text-[#455a70]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {deliveryLabel}
            </span>
          )}
        </div>

        {/* Both evidences clearly separated */}
        <div className="mb-3 grid grid-cols-1 gap-2 rounded-[9px] border border-[#e0e8f1] bg-[#f7faff] p-3 text-[12px] sm:grid-cols-2">
          <div>
            <span className="block text-[10.5px] font-bold uppercase text-[#5f7286]">
              Estatus de inscripción y Postventa
            </span>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <StatusBadge value={r.status} />
              <span className="font-semibold text-[#13283d]">PV: {pvStatus}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px]">
              <span className="text-[#5f7286]">Contacto Director:</span>
              <b
                className={
                  directorContact === 'Localizado'
                    ? 'text-[#12664a]'
                    : directorContact === 'No localizado'
                      ? 'text-[#a82c3c]'
                      : 'text-[#5f7286]'
                }
              >
                {directorContact}
              </b>
              {contactDiag === 'Solo Postventa' && (
                <span className="font-semibold text-[#a82c3c]">Solo Postventa</span>
              )}
              {contactDiag === 'Solo Director' && (
                <span className="font-semibold text-[#1764ce]">Solo Director</span>
              )}
            </div>
            {r.pvUpdatedAt && (
              <div className="mt-0.5 text-[10.5px] text-[#6d8094] tabular-nums">
                Actualizado PV: {formatDateMX(r.pvUpdatedAt)}
              </div>
            )}
          </div>
          <div>
            <span className="block text-[10.5px] font-bold uppercase text-[#5f7286]">
              Evidencia de asistencia · {ev}
            </span>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span>Dir:</span> <StatusBadge value={dirAtt} />
              <span>Bio:</span> <StatusBadge value={bioAtt} />
              {autoAtt !== 'Pendiente' && (
                <>
                  <span>Auto:</span> <StatusBadge value={autoAtt} />
                </>
              )}
            </div>
            {(ts?.director || ts?.bio) && (
              <div className="mt-0.5 text-[10.5px] text-[#6d8094] tabular-nums">
                {ts?.director ? `Dir: ${formatDateMX(ts.director)}` : ''}
                {ts?.director && ts?.bio ? ' · ' : ''}
                {ts?.bio ? `Bio: ${formatDateMX(ts.bio)}` : ''}
              </div>
            )}
          </div>
        </div>

        {task && (
          <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px]">
            <b className="font-mono text-[#1764ce]">{task.folio}</b>
            <StatusBadge value={task.state} />
            {(task.closedCount ?? 0) > 0 && (
              <span className="rounded bg-[#eef3f8] px-2 py-0.5 text-[11px] font-semibold text-[#455a70]">
                {task.closedCount === 1
                  ? '1 cierre registrado'
                  : `${task.closedCount} cierres registrados`}
              </span>
            )}
            {showAdvisor && (
              <span className="text-[12px] text-[#5f7286]">
                · Responsable: <b className="text-[#13283d]">{task.owner || 'Sin asignar'}</b>
              </span>
            )}
          </div>
        )}

        {task && isClosed && (
          <div className="mb-3 rounded-[9px] border border-[#cfdbe7] bg-[#f4f7fa] px-3.5 py-2.5 text-[12.5px] text-[#2c445c]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#13283d]">
                <Archive className="h-4 w-4 text-[#355575]" />
                Aviso cerrado y archivado en histórico
              </span>
              {task.closedAt && (
                <span className="text-[11.5px] text-[#5f7286] tabular-nums">
                  {formatDateMX(task.closedAt)}
                </span>
              )}
            </div>
            <div className="mt-1 text-[12px] text-[#455a70]">
              Cerrado por <b className="text-[#13283d]">{visibleClosedBy(task, role)}</b>
              {task.closeReason ? ` · ${task.closeReason}` : ''}
            </div>
            <p className="mt-1 mb-0 text-[11.5px] text-[#5f7286]">
              Ya no suma en avisos activos para mantener limpios los indicadores; el historial completo permanece disponible.
            </p>
          </div>
        )}

        {history.length > 0 ? (
          <div className="utc-scroll mb-4 max-h-[30vh] space-y-2 overflow-y-auto">
            {history.map((e, i) => (
              <div
                key={`${e.at}-${i}`}
                className={`rounded-[8px] border px-3 py-2 text-[12.5px] ${
                  e.kind === 'Cierre de aviso'
                    ? 'border-[#cfdbe7] bg-[#f4f7fa]'
                    : 'border-[#e3ebf3] bg-[#fafcff]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span>
                    <b className="text-[#13283d]">{e.kind}</b> · {e.actor}
                  </span>
                  <span className="text-[11px] text-[#5f7286] tabular-nums">
                    {formatDateMX(e.at)}
                  </span>
                </div>
                <p className="mt-1 mb-0 whitespace-pre-wrap text-[#13283d]">{e.text}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mb-4 text-[13px] text-[#5f7286]">
            Aún no hay avisos del campus para esta oportunidad.
          </p>
        )}

        {isDirector && (
          <>
            {!isClosed && (
              <NoticeBox className="mb-3">
                {task
                  ? `Puedes cerrar el aviso ${task.folio} para limpiar tus indicadores activos (quedará guardado en el histórico) o agregar una actualización sobre el mismo folio.`
                  : `Este aviso notifica al equipo de Postventa sin modificar automáticamente su estatus oficial (${pvStatus}).`}
              </NoticeBox>
            )}
            <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
              {isClosed
                ? '¿Necesitas reabrir este seguimiento? Escribe el motivo del nuevo aviso'
                : task
                  ? 'Comentario de cierre (opcional) o actualización para Postventa'
                  : '¿Qué confirmó el campus?'}
              <textarea
                rows={3}
                maxLength={500}
                value={pvNote}
                onChange={(e) => setPvNote(e.target.value)}
                placeholder={
                  isClosed
                    ? 'Ej. El alumno volvió a reportar incidencia o requiere nuevo contacto de Postventa…'
                    : task
                      ? 'Ej. Ya quedó atendido en plantel y podemos cerrar el aviso, o agrega nueva información…'
                      : 'Ej. El alumno acudió presencialmente a plantel hoy; confirmó horario y entregó teléfono actualizado…'
                }
                className="w-full rounded-[7px] border border-[#bdcbd8] px-3 py-2 text-[13px] font-normal text-[#13283d]"
              />
            </label>
          </>
        )}
      </Modal>
    );
  }

  // 6. POSTVENTA TASK MODAL (V0.8+: Team Leader scoped reassignment + public/internal reply + PV status update + Cerrar aviso + archive banner)
  if (modal.type === 'task') {
    const task = state.teamTasks[modal.opp];
    if (!task) return null;
    const rec = state.records.find((x) => x.opp === modal.opp);
    const isSupervisorOrAdmin = role === 'supervisor' || role === 'admin';
    const isTeamLeader = role === 'team_leader';
    const tlScope = isTeamLeader
      ? getTeamMembersForLeader(teamAdvisor, state.teams, state.teamUsers)
      : null;
    const canReassign = isSupervisorOrAdmin || isTeamLeader;
    const canEdit =
      isSupervisorOrAdmin ||
      (isTeamLeader &&
        (!task.owner ||
          (tlScope?.members || []).some((m) => userKey(m) === userKey(task.owner)))) ||
      task.owner === teamAdvisor;
    const roster = getRoster(state.teamUsers);
    const assignableRoster = isTeamLeader ? tlScope?.members || [] : roster;
    const hasRemoteConflict = task.revision !== modal.openedRevision;
    const currentPvStatus = rec ? getPvStatus(rec, state.pvDemoContact) : '';
    const directorContact = rec ? getDirectorContact(rec) : null;
    const contactDiag = rec ? compareDirectorContact(rec, state.pvDemoContact) : null;
    const isClosed = isTaskClosed(task);
    const hasPriorCampusReply = task.history.some(
      (h) =>
        !h.internal &&
        (h.kind === 'Respuesta a campus' || h.kind === 'Respuesta de Postventa'),
    );

    const submitTaskSave = (overrideState?: TeamTaskState) => {
      const targetState = overrideState ?? taskState;
      if (
        targetState === 'Resuelta' &&
        task.state !== 'Resuelta' &&
        (!taskReply.trim() || taskReplyInternal)
      ) {
        onToast('Para marcar como Resuelta escribe una respuesta visible para el campus');
        return;
      }
      if (
        targetState === 'Cerrada' &&
        !isClosed &&
        !hasPriorCampusReply &&
        (!taskReply.trim() || taskReplyInternal)
      ) {
        onToast(
          'Para cerrar sin respuesta previa, escribe un resumen visible para el campus',
        );
        return;
      }
      if (
        taskOwner !== task.owner &&
        !canReassignTask(role, teamAdvisor, taskOwner, state.teams, state.teamUsers)
      ) {
        onToast('No tienes permiso para asignar este caso fuera de tu equipo');
        return;
      }
      const changedPv =
        taskPvStatus && taskPvStatus !== currentPvStatus
          ? (taskPvStatus as PostventaStatus)
          : undefined;
      onSaveTask(
        task.opp,
        taskOwner,
        targetState,
        taskReply.trim(),
        taskReplyInternal,
        changedPv,
      );
    };

    return (
      <Modal
        open
        title={`${task.folio} · ${isClosed ? 'Histórico Postventa' : 'Gestión Postventa'}`}
        onClose={onClose}
        maxWidth="max-w-[660px]"
        footer={
          canEdit ? (
            <>
              <Button onClick={onClose}>Salir</Button>
              {!isClosed && (
                <Button
                  variant="yes"
                  disabled={hasRemoteConflict}
                  onClick={() => submitTaskSave('Cerrada')}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Cerrar aviso
                </Button>
              )}
              <Button
                variant="primary"
                disabled={hasRemoteConflict}
                onClick={() => submitTaskSave()}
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-[16.5px] text-[#13283d]">{task.name}</strong>
            <StatusBadge value={task.state} />
          </div>
          <span className="font-mono text-[12px] text-[#5f7286]">
            {task.student} · {task.campus} · Opp: {task.opp}
          </span>
          <small className="text-[12px] text-[#5f7286]">
            Responsable: <b className="text-[#13283d]">{task.owner || 'Sin asignar'}</b>
            {currentPvStatus ? ` · Estatus Postventa actual: ${currentPvStatus}` : ''}
            {directorContact && (
              <>
                {' · Contacto Director: '}
                <b
                  className={
                    directorContact === 'Localizado'
                      ? 'text-[#12664a]'
                      : directorContact === 'No localizado'
                        ? 'text-[#a82c3c]'
                        : 'text-[#5f7286]'
                  }
                >
                  {directorContact}
                </b>
                {contactDiag === 'Solo Postventa' && (
                  <span className="font-semibold text-[#a82c3c]"> (Solo Postventa)</span>
                )}
                {contactDiag === 'Solo Director' && (
                  <span className="font-semibold text-[#1764ce]"> (Solo Director)</span>
                )}
              </>
            )}
          </small>
        </div>

        {isClosed && (
          <div className="mb-3 rounded-[9px] border border-[#cfdbe7] bg-[#f4f7fa] px-3.5 py-2.5 text-[12.5px] text-[#2c445c]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#13283d]">
                <Archive className="h-4 w-4 text-[#355575]" />
                Aviso cerrado y archivado en histórico
              </span>
              {task.closedAt && (
                <span className="text-[11.5px] text-[#5f7286] tabular-nums">
                  {formatDateMX(task.closedAt)}
                </span>
              )}
            </div>
            <div className="mt-1 text-[12px] text-[#455a70]">
              Cerrado por <b className="text-[#13283d]">{task.closedBy || 'Postventa'}</b>
              {task.closeReason ? ` · ${task.closeReason}` : ''}
            </div>
          </div>
        )}

        <ol className="utc-scroll mb-4 max-h-[30vh] list-none space-y-2 overflow-y-auto p-0">
          {task.history.map((h, i) => (
            <li
              key={`${h.at}-${i}`}
              className={`rounded-[8px] border px-3 py-2 text-[12.5px] ${
                h.kind === 'Cierre de aviso'
                  ? 'border-[#cfdbe7] bg-[#f4f7fa]'
                  : 'border-[#e3ebf3] bg-[#fafcff]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <b className="text-[#13283d]">{h.kind}</b>
                  {h.internal ? (
                    <span className="rounded bg-[#edf2f7] px-1.5 py-0.5 text-[10px] font-semibold text-[#52657b]">
                      Solo interno (oculto a campus)
                    </span>
                  ) : (
                    <span className="rounded bg-[#e6f5ef] px-1.5 py-0.5 text-[10px] font-semibold text-[#12664a]">
                      Visible para campus
                    </span>
                  )}
                </div>
                <small className="text-[11px] text-[#5f7286] tabular-nums">
                  {h.actor} · {formatDateMX(h.at)}
                </small>
              </div>
              <p className="mt-1 mb-0 whitespace-pre-wrap text-[#13283d]">{h.text}</p>
            </li>
          ))}
        </ol>

        {canEdit && (
          <div className="grid grid-cols-1 gap-3 border-t border-[#e2e9f0] pt-4 sm:grid-cols-2">
            {canReassign && (
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
                Responsable {isTeamLeader && tlScope ? `(${tlScope.teamName})` : ''}
                <select
                  value={taskOwner}
                  onChange={(e) => setTaskOwner(e.target.value)}
                  className="rounded-[7px] border border-[#bdcbd8] bg-white px-3 py-2 text-[13px] font-normal"
                >
                  {isSupervisorOrAdmin && <option value="">Sin asignar</option>}
                  {assignableRoster.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
              Estado de la tarea
              <select
                value={taskState}
                onChange={(e) => setTaskState(e.target.value as TeamTaskState)}
                className="rounded-[7px] border border-[#bdcbd8] bg-white px-3 py-2 text-[13px] font-normal"
              >
                {(['Pendiente', 'En gestión', 'Resuelta', 'Cerrada'] as const).map((st) => (
                  <option key={st} value={st}>
                    {st === 'Cerrada' ? 'Cerrada (archivar en histórico)' : st}
                  </option>
                ))}
              </select>
            </label>

            {rec && onUpdatePvStatus && (
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d] sm:col-span-2">
                Estatus oficial de Postventa (solo lo actualiza Postventa)
                <select
                  value={taskPvStatus}
                  onChange={(e) => setTaskPvStatus(e.target.value as PostventaStatus)}
                  className="rounded-[7px] border border-[#bdcbd8] bg-white px-3 py-2 text-[13px] font-normal"
                >
                  {PV_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="sm:col-span-2">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[#13283d]">
                  {taskReplyInternal
                    ? 'Nota interna de Postventa (no visible para el Director)'
                    : 'Respuesta visible para el campus (sin mostrar tu nombre al Director)'}
                </span>
                <label className="flex cursor-pointer items-center gap-1.5 text-[11.5px] font-semibold text-[#455a70]">
                  <input
                    type="checkbox"
                    checked={taskReplyInternal}
                    onChange={(e) => setTaskReplyInternal(e.target.checked)}
                    className="accent-[#1764ce]"
                  />
                  Guardar como nota interna
                </label>
              </div>
              <textarea
                rows={3}
                maxLength={500}
                value={taskReply}
                onChange={(e) => setTaskReply(e.target.value)}
                placeholder={
                  taskReplyInternal
                    ? 'Comentario interno para equipo o Supervisor…'
                    : 'Explica la acción realizada, respuesta o motivo de cierre que verá el Director…'
                }
                className="w-full rounded-[7px] border border-[#bdcbd8] px-3 py-2 text-[13px] font-normal"
              />
            </div>
          </div>
        )}
      </Modal>
    );
  }

  // 7. MANAGE POSTVENTA ADVISORS & TEAMS MODAL (V0.8: alta/baja + team assignment + TL support)
  if (modal.type === 'manageTeam') {
    const allUsers = Object.values(state.teamUsers).sort((a, b) =>
      a.name.localeCompare(b.name, 'es'),
    );
    const activeCount = allUsers.filter((u) => u.active !== false).length;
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
        state.teamUsers[userKey(name)] ||
        [name, src].some((v) => userKey(v) === 'sin asignar')
      ) {
        onToast('El nombre ya está registrado o es inválido');
        return;
      }
      onCreateAdvisor(name, src, advTeam || state.teams[0]?.name, advRole);
    };

    return (
      <Modal
        open
        title="Equipos y usuarios de Postventa (Alta / Baja)"
        onClose={onClose}
        maxWidth="max-w-[620px]"
        footer={<Button onClick={onClose}>Cerrar</Button>}
      >
        <form onSubmit={handleSubmit} className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
            Nombre del usuario
            <input
              required
              maxLength={100}
              value={advName}
              onChange={(e) => setAdvName(e.target.value)}
              placeholder="Ej. Asesor F"
              className="w-full rounded-[7px] border border-[#bdcbd8] px-3 py-2 text-[13px] font-normal"
            />
          </label>

          <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
            Identificador en base Salesforce
            <input
              list="utc-source-advisors"
              maxLength={100}
              value={advSource}
              onChange={(e) => setAdvSource(e.target.value)}
              placeholder="Ej. Asesor F (o vacío = mismo nombre)"
              className="w-full rounded-[7px] border border-[#bdcbd8] px-3 py-2 text-[13px] font-normal"
            />
            <datalist id="utc-source-advisors">
              {knownSources.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>

          <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
            Equipo asignado
            <select
              value={advTeam}
              onChange={(e) => setAdvTeam(e.target.value)}
              className="w-full rounded-[7px] border border-[#bdcbd8] bg-white px-3 py-2 text-[13px] font-normal"
            >
              {state.teams.map((tm) => (
                <option key={tm.id} value={tm.name}>
                  {tm.name} (TL: {tm.leader})
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
            Rol en Postventa
            <select
              value={advRole}
              onChange={(e) => setAdvRole(e.target.value as 'advisor' | 'team_leader')}
              className="w-full rounded-[7px] border border-[#bdcbd8] bg-white px-3 py-2 text-[13px] font-normal"
            >
              <option value="advisor">Asesor de Postventa</option>
              <option value="team_leader">Team Leader</option>
            </select>
          </label>

          <p className="m-0 text-[12px] text-[#5f7286] sm:col-span-2">
            Al dar de alta un asesor se asignan automáticamente los avisos pendientes sin dueño que
            coincidan con su identificador. Al darlo de baja, sus casos abiertos regresan a la cola
            Sin asignar del Supervisor.
          </p>

          <div className="sm:col-span-2">
            <Button type="submit" variant="primary">
              Dar de alta en Postventa
            </Button>
          </div>
        </form>

        <h3 className="mb-2 text-[14px] font-bold text-[#13283d]">
          Plantilla Postventa · {activeCount} activos de {allUsers.length}
        </h3>
        {allUsers.length > 0 ? (
          <ul className="utc-scroll m-0 max-h-[34vh] list-none space-y-2 overflow-y-auto p-0">
            {allUsers.map((u) => {
              const isActive = u.active !== false;
              return (
                <li
                  key={u.name}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#e2e9f0] bg-[#fafcff] px-3 py-2 text-[12.5px]"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <b className="text-[#13283d]">{u.name}</b>
                      <span className="rounded bg-[#e9f0f8] px-1.5 py-0.5 text-[10px] font-semibold text-[#355575]">
                        {u.role === 'team_leader' ? 'Team Leader' : 'Asesor'}
                      </span>
                      <StatusBadge value={isActive ? 'Activo' : 'Baja'} />
                    </div>
                    <span className="text-[11.5px] text-[#5f7286]">
                      {u.team || 'Sin equipo'} · Base: {u.source}
                    </span>
                  </div>
                  {onToggleAdvisor && (
                    <Button
                      size="sm"
                      variant={isActive ? 'no' : 'yes'}
                      onClick={() => onToggleAdvisor(u.name, !isActive)}
                    >
                      {isActive ? 'Dar de baja' : 'Reactivar'}
                    </Button>
                  )}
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

  // 8. NEW TICKET MODAL (V0.8: opportunity disambiguator when matrícula has >1 enrollment)
  if (modal.type === 'newTicket') {
    const scopedNi = scoped.filter((r) => !r.recompra);
    const matchingOpps = tStudent.trim()
      ? findOpportunitiesByMatricula(state.records, tStudent.trim(), role).filter((r) => !r.recompra)
      : [];
    const directByOpp = scoped.find((r) => r.opp === tStudent.trim());

    return (
      <Modal
        open
        title="Nueva incidencia Banner"
        onClose={onClose}
        maxWidth="max-w-[560px]"
        footer={
          <>
            <Button onClick={onClose}>Cancelar</Button>
            <Button
              variant="primary"
              onClick={() => {
                const match =
                  (tSelectedOpp ? scoped.find((r) => r.opp === tSelectedOpp) : undefined) ||
                  directByOpp ||
                  (matchingOpps.length === 1 ? matchingOpps[0] : undefined) ||
                  scoped.find((r) => r.id === tStudent.trim().toUpperCase());
                if (matchingOpps.length > 1 && !tSelectedOpp) {
                  onToast('Selecciona la oportunidad exacta de esta matrícula');
                  return;
                }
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
                onCreateTicket(match.opp, tType, tPriority, tNote.trim(), tEvidence);
              }}
            >
              Crear folio
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            Matrícula u Oportunidad
            <input
              value={tStudent}
              onChange={(e) => {
                setTStudent(e.target.value);
                setTSelectedOpp('');
              }}
              placeholder={scopedNi[0]?.id || 'UTC000001'}
              className="w-full rounded-[7px] border border-[#d8e1e9] px-3 py-2 font-mono text-[13px] font-normal text-[#13283d]"
            />
          </label>

          {matchingOpps.length > 1 && (
            <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-[#92600d]">
              Oportunidad exacta ({matchingOpps.length} inscripciones para esta matrícula)
              <select
                value={tSelectedOpp}
                onChange={(e) => setTSelectedOpp(e.target.value)}
                className="w-full rounded-[7px] border border-[#e2c287] bg-[#fffaf0] px-3 py-2 text-[12.5px] font-normal text-[#13283d]"
              >
                <option value="">Selecciona la oportunidad…</option>
                {matchingOpps.map((o) => (
                  <option key={o.opp} value={o.opp}>
                    {o.opp} · {o.campus} · {o.period} · {o.program} ({o.status})
                  </option>
                ))}
              </select>
            </label>
          )}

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

  // 12. SALESFORCE CUT MODAL (V0.8: catalog alias normalization, unmapped report, 11,821-row operational generator, chunk progress & retry)
  if (modal.type === 'cut') {
    const budget = estimateLocalStorageBudget(roomId);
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

    const generateOperationalScaleSample = (count = 11821) => {
      const codedTurns = ['MATU~ MATUTINO', 'VESP~ VESPERTINO', 'NOCT~ NOCTURNO', 'SABA~ SABATINO', 'DOMI~ DOMINICAL'];
      const docVals = ['Completos', 'Completos', 'Completos', 'Incompletos', 'Faltantes'];
      const header = ALL_IMPORT_FIELDS.map((k) => IMPORT_LABELS[k]);
      const rows: string[][] = [header];
      // Preserve current active records first so ECATEPEC pilot baseline stays traceable
      for (const r of state.records.filter((x) => !x.absent)) {
        rows.push(
          ALL_IMPORT_FIELDS.map((k) =>
            k === 'recompra'
              ? formatRecompraLabel(r.recompra)
              : k === 'termsAccepted'
                ? formatTermsAcceptedLabel(r.termsAccepted)
                : String(r[k]),
          ),
        );
      }
      const campusNames = state.campuses.map((c) => c[0]);
      let seq = state.records.length + 100;
      while (rows.length - 1 < count) {
        seq++;
        const opp = '006' + String(seq).padStart(15, '0');
        // Intentionally create occasional multi-opp same matrícula to validate disambiguation
        const mat =
          seq % 400 === 0
            ? 'UTC' + String(seq - 1).padStart(6, '0')
            : 'UTC' + String(seq).padStart(6, '0');
        const camp = campusNames[seq % campusNames.length];
        const prog = PROGRAMS[seq % PROGRAMS.length];
        const lvl = LEVELS[seq % LEVELS.length];
        const trn = codedTurns[seq % codedTurns.length];
        const per = PERIODS[seq % PERIODS.length];
        const st = ACADEMIC_STATUSES[seq % ACADEMIC_STATUSES.length];
        const adv = ADVISORS[seq % ADVISORS.length];
        const isRi = seq % 11 === 0;
        const doc = docVals[seq % docVals.length];
        const tyc = seq % 5 !== 0 ? 'Aceptado' : 'Pendiente';
        rows.push([
          opp,
          mat,
          `Alumno operativo ${seq}`,
          camp,
          prog,
          lvl,
          trn,
          per,
          st,
          adv,
          isRi ? 'Verdadero' : 'Falso',
          doc,
          tyc,
        ]);
      }
      loadTable(rows, true);
      onToast(`Corte operativo sintético generado (${fmt(count)} filas con alias codificados)`);
    };

    const estimatedBytes = cutPreview ? measurePayloadBytes(cutPreview.incoming) : 0;
    const isBusyCut =
      cutProgress && (cutProgress.phase === 'chunking' || cutProgress.phase === 'committing');

    return (
      <Modal
        open
        title="Validar corte Salesforce (carga por lotes)"
        onClose={() => {
          if (!isBusyCut) onClose();
        }}
        maxWidth="max-w-[860px]"
        footer={
          <Button disabled={Boolean(isBusyCut)} onClick={onClose}>
            Cerrar
          </Button>
        }
      >
        <NoticeBox className="mb-3">
          Identificador oficial: <b>Oportunidad de 18 caracteres</b> (se admiten varias
          inscripciones con la misma matrícula si tienen oportunidad distinta). Los alias de
          catálogo (ej. <code>MATU~ MATUTINO</code>, <code>LOS REYES</code>) se normalizan
          automáticamente. Espacio local libre aprox.:{' '}
          <b>{(budget.remainingBytes / 1024 / 1024).toFixed(2)} MB</b>.
        </NoticeBox>

        <div className="mb-3">
          <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#5f7286]">
            CSV ficticio con encabezados (soporta hasta 15,000 filas por lotes)
          </label>
          <input
            type="file"
            accept=".csv,.txt"
            disabled={Boolean(isBusyCut)}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (file.size > 15_000_000) {
                onToast('Máximo 15 MB en demo');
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
          <Button variant="primary" disabled={Boolean(isBusyCut)} onClick={generateSample}>
            Generar corte de ejemplo
          </Button>
          <Button
            disabled={Boolean(isBusyCut)}
            onClick={() => generateOperationalScaleSample(11821)}
          >
            Generar corte operativo (11,821 filas)
          </Button>
          <Button onClick={onDownloadTemplate}>Descargar plantilla</Button>
        </div>

        <label className="mb-4 flex cursor-pointer items-center gap-2 rounded-[8px] border border-[#e2e9f0] p-3 text-[13px]">
          <input
            type="checkbox"
            checked={cutFull}
            disabled={Boolean(isBusyCut)}
            onChange={(e) => {
              setCutFull(e.target.checked);
              setCutPreview(null);
            }}
            className="h-4 w-4 accent-[#1764ce]"
          />
          <span>
            Es un corte completo de todos los planteles y periodos (si se desmarca, es actualización
            parcial y no marca ausentes)
          </span>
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
                      disabled={Boolean(isBusyCut)}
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
                disabled={Boolean(isBusyCut)}
                onClick={() =>
                  setCutPreview(
                    validateCutData(
                      cutRows,
                      cutMap,
                      state.records,
                      state.campuses,
                      cutFull,
                      state.catalogs,
                    ),
                  )
                }
              >
                Comparar y validar
              </Button>
            </div>
          </div>
        )}

        {cutProgress && (
          <div
            className={`mb-4 rounded-[10px] border p-3.5 text-[12.5px] ${
              cutProgress.phase === 'error'
                ? 'border-[#e2b3b8] bg-[#fff5f6] text-[#8f2431]'
                : 'border-[#b9d4f2] bg-[#f1f7fe] text-[#1d4066]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
              <span>
                {cutProgress.phase === 'chunking' &&
                  `Enviando lote ${cutProgress.completedChunks + 1} de ${cutProgress.totalChunks}…`}
                {cutProgress.phase === 'committing' &&
                  `Activando versión atómica (${cutProgress.totalChunks} lotes)…`}
                {cutProgress.phase === 'done' &&
                  `Corte aplicado en ${cutProgress.totalChunks} lote(s) · ${(cutProgress.totalBytes / 1024).toFixed(0)} KB`}
                {cutProgress.phase === 'error' &&
                  `Error en lote ${(cutProgress.failedChunkIndex ?? 0) + 1} de ${cutProgress.totalChunks}`}
              </span>
              <span className="tabular-nums">
                {(cutProgress.bytesSent / 1024 / 1024).toFixed(2)} /{' '}
                {(cutProgress.totalBytes / 1024 / 1024).toFixed(2)} MB
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/80">
              <div
                className={`h-full transition-all ${
                  cutProgress.phase === 'error' ? 'bg-[#bf3f4a]' : 'bg-[#1764ce]'
                }`}
                style={{
                  width: `${
                    cutProgress.totalChunks > 0
                      ? Math.min(
                          100,
                          Math.round(
                            ((cutProgress.phase === 'done'
                              ? cutProgress.totalChunks
                              : cutProgress.completedChunks) /
                              cutProgress.totalChunks) *
                              100,
                          ),
                        )
                      : 0
                  }%`,
                }}
              />
            </div>
            {cutProgress.error && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span>{cutProgress.error}</span>
                {onRetryCut && (
                  <Button size="sm" variant="primary" onClick={onRetryCut}>
                    <RefreshCw className="h-3.5 w-3.5" /> Reintentar lotes pendientes
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        {cutPreview && (
          <div className="rounded-[10px] border border-[#c5d9ed] bg-[#f8fbff] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="m-0 text-[14.5px] font-bold text-[#13283d]">
                Vista previa · {cutPreview.full ? 'Corte completo' : 'Actualización parcial'}
              </h3>
              <span className="text-[12px] font-semibold text-[#455a70] tabular-nums">
                NI: <b className="text-[#13283d]">{fmt(cutPreview.niCount)}</b> · RI:{' '}
                <b className="text-[#355575]">{fmt(cutPreview.recompraCount)}</b> · Peso est.:{' '}
                <b>{(estimatedBytes / 1024 / 1024).toFixed(2)} MB</b>
              </span>
            </div>
            <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <MetricCard label="Nuevos" value={fmt(cutPreview.added.length)} tone="green" />
              <MetricCard label="Actualizados" value={fmt(cutPreview.changed.length)} tone="blue" />
              <MetricCard label="Sin cambios" value={fmt(cutPreview.unchanged)} />
              <MetricCard
                label="Ausentes"
                value={fmt(cutPreview.missing.length)}
                hint="No se eliminan"
                tone="amber"
              />
              <MetricCard
                label="Errores"
                value={fmt(cutPreview.errors.length)}
                hint="Bloquean la carga"
                tone="red"
              />
              <MetricCard
                label="Normalizados / Multi-opp"
                value={`${fmt(cutPreview.normalizedCount)} / ${fmt(cutPreview.multiOppMatriculas)}`}
                hint="Alias · matrículas compartidas"
              />
            </div>

            {cutPreview.unmappedValues.length > 0 && (
              <div className="mb-3 rounded-[8px] border border-[#e5d2a7] bg-[#fffaf0] p-2.5 text-[12px] text-[#7c5210]">
                <strong className="block text-[11.5px] uppercase text-[#92600d]">
                  Valores fuera de catálogo detectados ({cutPreview.unmappedValues.length})
                </strong>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {cutPreview.unmappedValues.slice(0, 12).map((u) => (
                    <span
                      key={`${u.field}-${u.value}`}
                      className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-[#13283d] border border-[#ead9b7]"
                    >
                      {u.field}: <b>{u.value}</b> ({u.count})
                    </span>
                  ))}
                </div>
              </div>
            )}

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
                <Button
                  variant="primary"
                  disabled={Boolean(isBusyCut)}
                  onClick={() => onApplyCut(cutPreview)}
                >
                  {isBusyCut ? 'Aplicando corte…' : 'Aplicar corte validado'}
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
