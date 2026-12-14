import type { RoomEventKind } from './roomStore.ts';
import {
  ACADEMIC_STATUSES,
  ADVISORS,
  CAMPUS_ALIASES,
  createDefaultCampusModules,
  DIRECTOR_CAMPUS,
  formatDateMX,
  formatDayMX,
  LEVELS,
  MONTHS,
  PERIODS,
  PROGRAMS,
  PV_STATUSES,
  TURNS,
} from './seed.ts';
import type {
  AppDataState,
  AttendanceBatch,
  AttendanceLog,
  AttendanceQuickFilter,
  AttendanceSource,
  AttendanceValue,
  CalendarRule,
  CampusGoal,
  CampusModuleId,
  CampusModuleMode,
  CampusModuleRule,
  CampusRolloutConfig,
  CatalogItem,
  CatalogStore,
  CompareDiagnosis,
  CutChange,
  CutRecord,
  CutSnapshot,
  DemoUser,
  DirectorContactDiagnosis,
  DirectorContactStatus,
  DocumentStatus,
  EditionMode,
  FilterKey,
  Filters,
  MetricProvenance,
  OfficialSource,
  PageId,
  PostventaStatus,
  RoleId,
  StudentNote,
  StudentRecord,
  TeamAdvisor,
  TeamGroup,
  TeamTask,
  TeamTaskEvent,
  TeamTaskState,
  Ticket,
  TicketFiltersState,
  TicketStatus,
  ZoneName,
} from './types.ts';

export const EMPTY_FILTERS: Filters = {
  zone: [],
  campus: [],
  period: [],
  level: [],
  turn: [],
  status: [],
  program: [],
  advisor: [],
};

export const EMPTY_TICKET_FILTERS: TicketFiltersState = {
  campus: [],
  type: [],
  state: [],
  priority: [],
  from: '',
  to: '',
  owner: 'Todos',
  area: 'Todos',
  query: '',
  sort: 'newest',
};

export const FILTER_LABELS: Record<FilterKey, string> = {
  zone: 'Zona',
  campus: 'Campus',
  period: 'Periodo',
  level: 'Nivel',
  turn: 'Turno',
  status: 'Estatus del alumno',
  program: 'Programa',
  advisor: 'Asesor',
};

export const IMPORT_FIELDS = [
  'opp',
  'id',
  'name',
  'campus',
  'period',
  'status',
  'turn',
  'level',
  'program',
  'advisor',
  'month',
] as const;

export const OPTIONAL_IMPORT_FIELDS = ['recompra', 'docStatus', 'termsAccepted'] as const;

export const ALL_IMPORT_FIELDS = [
  ...IMPORT_FIELDS,
  ...OPTIONAL_IMPORT_FIELDS,
] as const;

export type ImportFieldKey = (typeof IMPORT_FIELDS)[number];
export type OptionalImportFieldKey = (typeof OPTIONAL_IMPORT_FIELDS)[number];
export type AllImportFieldKey = (typeof ALL_IMPORT_FIELDS)[number];

export const IMPORT_LABELS: Record<AllImportFieldKey, string> = {
  opp: 'Id. de oportunidad 18 dígitos',
  id: 'Matrícula',
  name: 'Nombre del alumno',
  campus: 'Campus',
  period: 'Periodo',
  status: 'Estatus de alumno',
  turn: 'Turno',
  level: 'Nivel',
  program: 'Programa',
  advisor: 'Asesor',
  month: 'Mes de venta',
  recompra: 'Recompra (Verdadero/Falso)',
  docStatus: 'Estatus de documentos',
  termsAccepted: 'Términos y condiciones',
};

export const IMPORT_ALIASES: Record<AllImportFieldKey, string[]> = {
  opp: ['opp', 'id. de oportunidad 18 dígitos', 'id oportunidad', 'id de oportunidad'],
  id: ['id', 'matrícula', 'matricula'],
  name: ['name', 'nombre', 'nombre del alumno', 'contacto: nombre completo'],
  campus: ['campus', 'campus: nombre de la cuenta'],
  period: ['period', 'periodo'],
  status: ['status', 'estatus de alumno', 'estatus alumno'],
  turn: ['turn', 'turno'],
  level: ['level', 'nivel'],
  program: ['program', 'programa', 'programa 1: curso: nombre del curso'],
  advisor: ['advisor', 'asesor'],
  month: ['month', 'mes de venta'],
  recompra: [
    'recompra',
    'recompra (verdadero/falso)',
    'ri',
    'es recompra',
    'recompra (ri)',
    'alumno recompra',
  ],
  docStatus: [
    'docstatus',
    'estatus de documentos',
    'estatus documentos',
    'documentos',
    'estatus de expediente',
    'estatus expediente',
    'expediente',
    'documentación',
    'documentacion',
    'estatus de documentos (completos/incompletos/faltantes)',
  ],
  termsAccepted: [
    'termsaccepted',
    'términos y condiciones',
    'terminos y condiciones',
    'tyc',
    't&c',
    'términos',
    'terminos',
    'aceptación tyc',
    'aceptacion tyc',
    'aceptó términos y condiciones',
    'acepto terminos y condiciones',
    'términos y condiciones (aceptado/pendiente)',
    'terminos y condiciones (verdadero/falso)',
  ],
};

const RECOMPRA_TRUE_TOKENS = new Set(['verdadero', 'true', 'si', 'sí', '1', 'ri', 'recompra', 'x']);
const RECOMPRA_FALSE_TOKENS = new Set(['', 'falso', 'false', 'no', '0', 'ni', 'nuevo ingreso']);

export function isValidRecompraInput(value: unknown): boolean {
  if (typeof value === 'boolean') return true;
  const norm = String(value ?? '').trim().toLowerCase();
  return RECOMPRA_TRUE_TOKENS.has(norm) || RECOMPRA_FALSE_TOKENS.has(norm);
}

export function parseRecompraFlag(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  const norm = String(value ?? '').trim().toLowerCase();
  return RECOMPRA_TRUE_TOKENS.has(norm);
}

export function formatRecompraLabel(flag: boolean): 'Verdadero' | 'Falso' {
  return flag ? 'Verdadero' : 'Falso';
}

export function normalizeToken(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

const DOC_COMPLETE_TOKENS = new Set([
  'completo',
  'completos',
  'completa',
  'completas',
  'expediente completo',
  'documentos completos',
  'ok',
]);
const DOC_INCOMPLETE_TOKENS = new Set([
  'incompleto',
  'incompletos',
  'incompleta',
  'incompletas',
  'parcial',
  'parciales',
  'expediente incompleto',
  'documentos incompletos',
]);
const DOC_MISSING_TOKENS = new Set([
  '',
  'faltante',
  'faltantes',
  'sin documentos',
  'sin expediente',
  'pendiente',
  'pendientes',
  'ninguno',
  'no entregado',
  'no entregados',
]);

export function parseDocumentStatus(value: unknown): DocumentStatus | null {
  const norm = normalizeToken(value);
  if (DOC_COMPLETE_TOKENS.has(norm)) return 'Completos';
  if (DOC_INCOMPLETE_TOKENS.has(norm)) return 'Incompletos';
  if (DOC_MISSING_TOKENS.has(norm)) return 'Faltantes';
  return null;
}

export function isValidDocumentStatusInput(value: unknown): boolean {
  return parseDocumentStatus(value) !== null;
}

const TERMS_TRUE_TOKENS = new Set([
  'verdadero',
  'true',
  'si',
  '1',
  'aceptado',
  'aceptados',
  'aceptada',
  'aceptadas',
  'firmado',
  'firmados',
  'firmada',
  'firmadas',
  'completo',
  'completos',
  'ok',
  'x',
]);
const TERMS_FALSE_TOKENS = new Set([
  '',
  'falso',
  'false',
  'no',
  '0',
  'pendiente',
  'pendientes',
  'sin aceptar',
  'no aceptado',
  'no aceptada',
  'faltante',
  'faltantes',
  'sin firmar',
]);

export function isValidTermsAcceptedInput(value: unknown): boolean {
  if (typeof value === 'boolean') return true;
  const norm = normalizeToken(value);
  return TERMS_TRUE_TOKENS.has(norm) || TERMS_FALSE_TOKENS.has(norm);
}

export function parseTermsAccepted(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  const norm = normalizeToken(value);
  return TERMS_TRUE_TOKENS.has(norm);
}

export function formatTermsAcceptedLabel(flag: boolean): 'Aceptado' | 'Pendiente' {
  return flag ? 'Aceptado' : 'Pendiente';
}

export interface DocumentSummary {
  total: number;
  completos: number;
  incompletos: number;
  faltantes: number;
  termsAccepted: number;
  termsPending: number;
  readyCount: number;
  pendingActionCount: number;
}

export function computeDocumentSummary(records: StudentRecord[]): DocumentSummary {
  let completos = 0;
  let incompletos = 0;
  let faltantes = 0;
  let termsAccepted = 0;
  let readyCount = 0;

  for (const r of records) {
    if (r.docStatus === 'Completos') completos++;
    else if (r.docStatus === 'Incompletos') incompletos++;
    else faltantes++;

    if (r.termsAccepted) termsAccepted++;
    if (r.docStatus === 'Completos' && r.termsAccepted) readyCount++;
  }

  const total = records.length;
  return {
    total,
    completos,
    incompletos,
    faltantes,
    termsAccepted,
    termsPending: total - termsAccepted,
    readyCount,
    pendingActionCount: total - readyCount,
  };
}

export const ACTIONABLE_PV_STATUSES = new Set<PostventaStatus>([
  'Ilocalizable',
  'En riesgo de baja',
  'No contactado',
  'Seguimiento pendiente',
]);

export const CAMPUS_PRESENCE_PV_STATUSES = new Set<PostventaStatus>([
  'Ilocalizable',
  'En riesgo de baja',
]);

export interface CampusPresenceAlert {
  record: StudentRecord;
  pvStatus: PostventaStatus;
  directorAtt: AttendanceValue;
  bioAtt: AttendanceValue;
  directorAt?: string;
  bioAt?: string;
  pvAt?: string;
  hasOpenNotice: boolean;
}

export function hasCampusPresenceAlert(
  r: StudentRecord,
  ev: string,
  pvDemoContact: Record<string, PostventaStatus>,
): boolean {
  if (r.absent || r.recompra) return false;
  const pv = getPvStatus(r, pvDemoContact);
  if (!CAMPUS_PRESENCE_PV_STATUSES.has(pv)) return false;
  const cell = r.att[ev] || { director: 'Pendiente', bio: 'Pendiente' };
  return cell.director === 'Sí' || cell.bio === 'Sí';
}

export function isTaskClosed(task?: TeamTask): boolean {
  return Boolean(task && task.state === 'Cerrada');
}

export function isTaskActiveNotice(task?: TeamTask): boolean {
  return Boolean(task && task.state !== 'Cerrada');
}

export function isTaskPendingNotice(task?: TeamTask): boolean {
  return Boolean(task && (task.state === 'Pendiente' || task.state === 'En gestión'));
}

export function isTaskResolvedNotice(task?: TeamTask): boolean {
  return Boolean(task && task.state === 'Resuelta');
}

export function hasClosedNoticeHistory(task?: TeamTask): boolean {
  if (!task) return false;
  return (
    task.state === 'Cerrada' ||
    (task.closedCount ?? 0) > 0 ||
    task.history.some((h) => h.kind === 'Cierre de aviso')
  );
}

export function visibleClosedBy(task: Pick<TeamTask, 'closedBy'>, role: RoleId): string {
  const actor = task.closedBy || '';
  if (!actor) return '—';
  if (canSeeAdvisorIdentity(role)) return actor;
  return actor.startsWith('Director') ? actor : 'Postventa';
}

const PV_LOCATED_SET = new Set<PostventaStatus>(['Validado', 'Admitido', 'Contactado']);
const PV_UNLOCATED_SET = new Set<PostventaStatus>([
  'Ilocalizable',
  'No contactado',
  'En riesgo de baja',
  'Seguimiento pendiente',
]);

export function getDirectorContact(r: Pick<StudentRecord, 'directorContact'>): DirectorContactStatus {
  return r.directorContact || 'Pendiente';
}

export function isPostventaLocated(pvStatus: PostventaStatus): boolean {
  return PV_LOCATED_SET.has(pvStatus);
}

export function compareDirectorContact(
  r: StudentRecord,
  pvDemoContact: Record<string, PostventaStatus>,
): DirectorContactDiagnosis {
  const dir = getDirectorContact(r);
  if (dir === 'Pendiente') return 'Pendiente Director';
  const pv = getPvStatus(r, pvDemoContact);
  const pvLocated = PV_LOCATED_SET.has(pv);
  const pvUnlocated = PV_UNLOCATED_SET.has(pv);

  if (dir === 'Localizado') {
    return pvUnlocated ? 'Solo Director' : 'Coincide';
  }
  // dir === 'No localizado'
  return pvLocated ? 'Solo Postventa' : 'Sin contacto';
}

export interface DirectorContactSummary {
  total: number;
  located: number;
  notLocated: number;
  pending: number;
  pvLocated: number;
  onlyPostventa: number;
  onlyDirector: number;
  differences: number;
  matched: number;
  bothUnlocated: number;
}

export function computeDirectorContactSummary(
  rows: StudentRecord[],
  pvDemoContact: Record<string, PostventaStatus>,
): DirectorContactSummary {
  let located = 0;
  let notLocated = 0;
  let pending = 0;
  let pvLocated = 0;
  let onlyPostventa = 0;
  let onlyDirector = 0;
  let matched = 0;
  let bothUnlocated = 0;

  for (const r of rows) {
    const dir = getDirectorContact(r);
    if (dir === 'Localizado') located++;
    else if (dir === 'No localizado') notLocated++;
    else pending++;

    if (isPostventaLocated(getPvStatus(r, pvDemoContact))) pvLocated++;

    const diag = compareDirectorContact(r, pvDemoContact);
    if (diag === 'Solo Postventa') onlyPostventa++;
    else if (diag === 'Solo Director') onlyDirector++;
    else if (diag === 'Coincide') matched++;
    else if (diag === 'Sin contacto') bothUnlocated++;
  }

  return {
    total: rows.length,
    located,
    notLocated,
    pending,
    pvLocated,
    onlyPostventa,
    onlyDirector,
    differences: onlyPostventa + onlyDirector,
    matched,
    bothUnlocated,
  };
}

export function suggestedReconcileMessage(
  diag: DirectorContactDiagnosis,
  pvStatus: PostventaStatus,
): string {
  if (diag === 'Solo Postventa') {
    return `Postventa lo registra como ${pvStatus}, pero el plantel no ha logrado localizarlo. ¿Nos pueden compartir medio de contacto vigente o confirmar seguimiento?`;
  }
  if (diag === 'Solo Director') {
    return `El plantel ya localizó al alumno (aparece como ${pvStatus} en Postventa). Favor de retomar contacto para validación/admisión.`;
  }
  return '';
}

export function nextTaskFolio(teamTasks: Record<string, TeamTask>, fallbackSeq = 1): string {
  let maxSeq = 0;
  for (const task of Object.values(teamTasks)) {
    const m = /^PV-(\d+)$/i.exec(task.folio || '');
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  const next = Math.max(maxSeq + 1, fallbackSeq);
  return 'PV-' + String(next).padStart(5, '0');
}

export function findCampusPresenceMatches(
  records: StudentRecord[],
  ev: string,
  pvDemoContact: Record<string, PostventaStatus>,
  teamTasks: Record<string, TeamTask> = {},
): CampusPresenceAlert[] {
  const alerts: CampusPresenceAlert[] = [];
  for (const r of records) {
    if (!hasCampusPresenceAlert(r, ev, pvDemoContact)) continue;
    const cell = r.att[ev] || { director: 'Pendiente', bio: 'Pendiente' };
    const ts = r.attTimestamps?.[ev];
    const task = teamTasks[r.opp];
    alerts.push({
      record: r,
      pvStatus: getPvStatus(r, pvDemoContact),
      directorAtt: cell.director,
      bioAtt: cell.bio,
      directorAt: ts?.director,
      bioAt: ts?.bio,
      pvAt: r.pvUpdatedAt || r.paidAt,
      hasOpenNotice: isTaskPendingNotice(task),
    });
  }
  return alerts;
}

export function findPracticeCaseRecord(
  records: StudentRecord[],
  pvDemoContact: Record<string, PostventaStatus>,
): StudentRecord | undefined {
  return (
    records.find(
      (r) =>
        !r.absent &&
        !r.recompra &&
        r.campus === DIRECTOR_CAMPUS &&
        getPvStatus(r, pvDemoContact) === 'Ilocalizable',
    ) ||
    records.find(
      (r) =>
        !r.absent &&
        !r.recompra &&
        r.campus === DIRECTOR_CAMPUS &&
        CAMPUS_PRESENCE_PV_STATUSES.has(getPvStatus(r, pvDemoContact)),
    )
  );
}

// Opportunity-first identity helpers (V0.8 item 2)
export function findStudentByKey(
  records: StudentRecord[],
  oppOrId: string,
): StudentRecord | undefined {
  if (!oppOrId) return undefined;
  return records.find((r) => r.opp === oppOrId) || records.find((r) => r.id === oppOrId);
}

export function findOpportunitiesByMatricula(
  records: StudentRecord[],
  matricula: string,
  role: RoleId,
): StudentRecord[] {
  const scoped = getScopedRecords(records, role);
  const norm = matricula.trim().toLowerCase();
  if (!norm) return [];
  return scoped.filter((r) => r.id.toLowerCase() === norm);
}

export interface BulkCaptureAnalysis {
  ok: StudentRecord[];
  already: StudentRecord[];
  ambiguous: Array<{ token: string; matches: StudentRecord[] }>;
  notFound: string[];
  outOfWindow: StudentRecord[];
  recompra: StudentRecord[];
  inactive: StudentRecord[];
  duplicates: number;
}

export function analyzeBulkMatriculas(
  rawText: string,
  scopedRecords: StudentRecord[],
  calendarRules: CalendarRule[],
  ev: string,
  source: 'director' | 'bio',
  role: RoleId,
  value: 'Sí' | 'No' = 'Sí',
): BulkCaptureAnalysis {
  const tokens = rawText
    .split(/[\r\n,;\t ]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const ok: StudentRecord[] = [];
  const already: StudentRecord[] = [];
  const ambiguous: Array<{ token: string; matches: StudentRecord[] }> = [];
  const notFound: string[] = [];
  const outOfWindow: StudentRecord[] = [];
  const recompra: StudentRecord[] = [];
  const inactive: StudentRecord[] = [];
  let duplicates = 0;

  const byOpp = new Map<string, StudentRecord>();
  const byId = new Map<string, StudentRecord[]>();
  for (const r of scopedRecords) {
    byOpp.set(r.opp.toLowerCase(), r);
    const key = r.id.toLowerCase();
    const list = byId.get(key) || [];
    list.push(r);
    byId.set(key, list);
  }

  const classifySingle = (r: StudentRecord) => {
    if (r.recompra) {
      recompra.push(r);
      return;
    }
    if (r.absent || r.status === 'Baja') {
      inactive.push(r);
      return;
    }
    if (!isEligibleForCapture(calendarRules, r, ev, role)) {
      outOfWindow.push(r);
      return;
    }
    const cur = r.att[ev]?.[source] || 'Pendiente';
    if (cur === value) {
      already.push(r);
      return;
    }
    ok.push(r);
  };

  for (const rawTok of tokens) {
    const norm = rawTok.toLowerCase();
    if (seen.has(norm)) {
      duplicates++;
      continue;
    }
    seen.add(norm);

    const exactOpp = byOpp.get(norm);
    if (exactOpp) {
      classifySingle(exactOpp);
      continue;
    }

    const matches = byId.get(norm);
    if (!matches || matches.length === 0) {
      notFound.push(rawTok);
      continue;
    }

    if (matches.length === 1) {
      classifySingle(matches[0]);
      continue;
    }

    // Multiple opportunities share this matrícula — check if >1 active NI opportunity exists
    const activeNiMatches = matches.filter((m) => !m.recompra && !m.absent && m.status !== 'Baja');
    if (activeNiMatches.length === 1) {
      classifySingle(activeNiMatches[0]);
    } else if (activeNiMatches.length > 1) {
      ambiguous.push({ token: rawTok, matches: activeNiMatches });
    } else {
      // All matches are RI or inactive; still send to ambiguous if >1 so user reconciles explicitly
      ambiguous.push({ token: rawTok, matches });
    }
  }

  return { ok, already, ambiguous, notFound, outOfWindow, recompra, inactive, duplicates };
}

export function computeNavBadges(
  state: Pick<
    AppDataState,
    'records' | 'pvDemoContact' | 'teamTasks' | 'tickets' | 'teams' | 'teamUsers'
  > & { campusModules?: CampusRolloutConfig },
  role: RoleId,
  ev: string,
  teamActor = '',
  todayStr?: string,
): Partial<Record<PageId, number>> {
  const badges: Partial<Record<PageId, number>> = {};
  const activeNi = getScopedRecords(state.records, role).filter(
    (r) => !r.absent && !r.recompra,
  );

  const canShow = (mod: CampusModuleId) =>
    role !== 'director' ||
    !state.campusModules ||
    isCampusModuleActive(state.campusModules, mod, role, todayStr);

  if (canShow('attendance')) {
    const discrepancies = activeNi.filter((r) => compareAttendance(r, ev) === 'Diferencia').length;
    if (discrepancies > 0) badges.attendance = discrepancies;
  }

  if (canShow('documents')) {
    const missingDocs = activeNi.filter((r) => r.docStatus === 'Faltantes').length;
    if (missingDocs > 0) badges.documents = missingDocs;
  }

  if (canShow('postventa')) {
    const actionablePv = activeNi.filter((r) =>
      ACTIONABLE_PV_STATUSES.has(getPvStatus(r, state.pvDemoContact)),
    ).length;
    if (actionablePv > 0) badges.postventa = actionablePv;
  }

  if (canShow('tickets')) {
    const scopedTickets = getTicketScope(state.tickets, role);
    const ticketNeedAction =
      role === 'director'
        ? scopedTickets.filter((t) => ticketResponsibility(t) === 'Plantel').length
        : scopedTickets.filter((t) => ticketResponsibility(t) === 'Banner').length;
    if (ticketNeedAction > 0) badges.tickets = ticketNeedAction;
  }

  const teamMembers =
    role === 'team_leader' && teamActor
      ? new Set(getTeamMembersForLeader(teamActor, state.teams, state.teamUsers).members)
      : null;

  const openTasks = Object.values(state.teamTasks).filter((t) => {
    if (!isTaskPendingNotice(t)) return false;
    if (role === 'advisor' && teamActor) return t.owner === teamActor;
    if (role === 'team_leader' && teamMembers) return Boolean(t.owner && teamMembers.has(t.owner));
    return true;
  }).length;
  if (openTasks > 0) badges.board = openTasks;

  return badges;
}

export const PV_COMBINED = 'Validados + admitidos';

export function fmt(n: number): string {
  return n.toLocaleString('es-MX');
}

export function pct(n: number, d: number): string {
  return d ? ((100 * n) / d).toFixed(1) + '%' : '—';
}

export function rate1(n: number, d: number): number {
  return d ? Math.round((n * 1000) / d) / 10 : 0;
}

export function officialSourceLabel(source: OfficialSource): string {
  if (source === 'director') return 'Directores';
  if (source === 'bio') return 'Biométricos';
  return 'Consolidada provisional';
}

export const CAMPUS_MODULE_ORDER: ReadonlyArray<CampusModuleId> = [
  'postventa',
  'documents',
  'students',
  'tickets',
  'attendance',
];

export const PAGE_TO_CAMPUS_MODULE: Partial<Record<PageId, CampusModuleId>> = {
  postventa: 'postventa',
  documents: 'documents',
  students: 'students',
  tickets: 'tickets',
  attendance: 'attendance',
};

const CAMPUS_SHORT_MONTHS_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

export function formatIsoDayShortMX(isoDay: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDay || '');
  if (!m) return isoDay || '—';
  const y = m[1];
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  return `${d} ${CAMPUS_SHORT_MONTHS_ES[mo] || m[2]} ${y}`;
}

export function formatIsoDayCompactMX(isoDay: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDay || '');
  if (!m) return isoDay || '—';
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  return `${d} ${CAMPUS_SHORT_MONTHS_ES[mo] || m[2]}`;
}

function diffIsoDays(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86400000);
}

export interface EvaluatedCampusModule {
  id: CampusModuleId;
  label: string;
  phaseLabel: string;
  description: string;
  mode: CampusModuleMode;
  enableFrom: string;
  enabled: boolean;
  visibleToCampus: boolean;
  status: 'Activo' | 'Programado' | 'Oculto';
  daysUntil: number;
  shortDateLabel: string;
  compactDateLabel: string;
}

export function evaluateCampusModule(
  modules: CampusRolloutConfig | undefined,
  moduleId: CampusModuleId,
  todayStr?: string,
): EvaluatedCampusModule {
  const today = todayStr || formatDayMX(new Date());
  const defaults = createDefaultCampusModules();
  const rule: CampusModuleRule = modules?.[moduleId] || defaults[moduleId];
  const enableFrom = rule.enableFrom || today;
  const shortDateLabel = formatIsoDayShortMX(enableFrom);
  const compactDateLabel = formatIsoDayCompactMX(enableFrom);

  if (rule.mode === 'hidden') {
    return {
      ...rule,
      enableFrom,
      enabled: false,
      visibleToCampus: false,
      status: 'Oculto',
      daysUntil: 0,
      shortDateLabel,
      compactDateLabel,
    };
  }

  if (rule.mode === 'enabled') {
    return {
      ...rule,
      enableFrom,
      enabled: true,
      visibleToCampus: true,
      status: 'Activo',
      daysUntil: 0,
      shortDateLabel,
      compactDateLabel,
    };
  }

  // mode === 'scheduled'
  if (today >= enableFrom) {
    return {
      ...rule,
      enableFrom,
      enabled: true,
      visibleToCampus: true,
      status: 'Activo',
      daysUntil: 0,
      shortDateLabel,
      compactDateLabel,
    };
  }

  return {
    ...rule,
    enableFrom,
    enabled: false,
    visibleToCampus: true,
    status: 'Programado',
    daysUntil: Math.max(1, diffIsoDays(today, enableFrom)),
    shortDateLabel,
    compactDateLabel,
  };
}

export function isCampusModuleActive(
  modules: CampusRolloutConfig | undefined,
  moduleId: CampusModuleId,
  role: RoleId,
  todayStr?: string,
): boolean {
  if (role !== 'director') return true;
  return evaluateCampusModule(modules, moduleId, todayStr).enabled;
}

export function isCampusPageVisible(
  modules: CampusRolloutConfig | undefined,
  page: PageId,
  role: RoleId,
  todayStr?: string,
): boolean {
  if (role !== 'director') return true;
  const moduleId = PAGE_TO_CAMPUS_MODULE[page];
  if (!moduleId) return true;
  return evaluateCampusModule(modules, moduleId, todayStr).visibleToCampus;
}

export function isPageAllowed(role: RoleId, page: PageId, edition: EditionMode = 'completo'): boolean {
  if (edition === 'externo') {
    if (role === 'operations') return page === 'home' || page === 'documents';
    if (role === 'director') {
      return ['postventa', 'home', 'attendance', 'documents', 'students', 'tickets', 'history'].includes(page);
    }
    return false;
  }
  if (role === 'operations') return page === 'home' || page === 'documents';
  if (role === 'advisor') return page === 'board';
  if (role === 'team_leader') return ['board', 'productivity', 'risks'].includes(page);
  if (role === 'banner') return page === 'tickets';
  if (role === 'director') {
    return ['postventa', 'home', 'attendance', 'documents', 'students', 'tickets', 'history'].includes(page);
  }
  if (role === 'supervisor') {
    return !['admin', 'imports'].includes(page);
  }
  return true;
}

export function defaultPageForRole(role: RoleId): PageId {
  if (role === 'advisor' || role === 'team_leader') return 'board';
  if (role === 'banner') return 'tickets';
  return 'home';
}

export function actorName(role: RoleId, teamActor = ''): string {
  if (role === 'advisor') return teamActor || 'Asesor Postventa';
  if (role === 'team_leader') return teamActor || 'Team Leader';
  if (role === 'director') return 'Director Ecatepec';
  if (role === 'banner') return 'Equipo Banner';
  if (role === 'supervisor') return 'Supervisor';
  if (role === 'operations') return 'Operaciones';
  return 'Administrador';
}

// Role privacy redaction helpers (V0.8 item 6)
export function canSeeAdvisorIdentity(role: RoleId): boolean {
  return role !== 'director' && role !== 'operations';
}

export function canSeeInternalNotes(role: RoleId): boolean {
  return role !== 'director' && role !== 'operations';
}

export function redactStudentForRole(r: StudentRecord, role: RoleId): StudentRecord {
  if (canSeeAdvisorIdentity(role)) return r;
  return { ...r, advisor: '' };
}

export function filterVisibleTaskHistory(history: TeamTaskEvent[], role: RoleId): TeamTaskEvent[] {
  if (canSeeInternalNotes(role)) return history;
  return history
    .filter((h) => !h.internal)
    .map((h) => ({
      ...h,
      // Never leak individual advisor name to Director
      actor: h.actor.startsWith('Director') ? h.actor : 'Postventa',
    }));
}

export function filterVisibleNotes(notes: StudentNote[], role: RoleId): StudentNote[] {
  if (canSeeInternalNotes(role)) return notes;
  return notes.filter((n) => !n.internal);
}

// Team Leader helpers (V0.8 item 6)
export function getTeamMembersForLeader(
  leaderName: string,
  teams: TeamGroup[],
  teamUsers: Record<string, TeamAdvisor>,
): { teamName: string; members: string[] } {
  const leaderKey = userKey(leaderName);
  const team =
    teams.find((t) => userKey(t.leader) === leaderKey) ||
    teams.find((t) => {
      const u = Object.values(teamUsers).find((x) => userKey(x.name) === leaderKey);
      return u?.team ? userKey(t.name) === userKey(u.team) : false;
    });
  if (!team) return { teamName: '', members: [] };
  const members = Object.values(teamUsers)
    .filter(
      (u) =>
        u.active !== false &&
        u.role !== 'team_leader' &&
        u.team &&
        userKey(u.team) === userKey(team.name),
    )
    .map((u) => u.name)
    .sort((a, b) => a.localeCompare(b, 'es'));
  return { teamName: team.name, members };
}

export function canReassignTask(
  role: RoleId,
  actorLabel: string,
  targetOwner: string,
  teams: TeamGroup[],
  teamUsers: Record<string, TeamAdvisor>,
): boolean {
  if (role === 'supervisor' || role === 'admin') {
    if (!targetOwner) return true;
    const match = Object.values(teamUsers).find((u) => userKey(u.name) === userKey(targetOwner));
    return Boolean(match && match.active !== false);
  }
  if (role === 'team_leader') {
    if (!targetOwner) return false;
    const { members } = getTeamMembersForLeader(actorLabel, teams, teamUsers);
    return members.some((m) => userKey(m) === userKey(targetOwner));
  }
  return false;
}

export function getScopedRecords(records: StudentRecord[], role: RoleId): StudentRecord[] {
  return role === 'director'
    ? records.filter((r) => r.campus === DIRECTOR_CAMPUS)
    : records;
}

export function getFilteredRecords(
  records: StudentRecord[],
  role: RoleId,
  filters: Filters,
  includeAbsent = false,
): StudentRecord[] {
  const scoped = getScopedRecords(records, role);
  return scoped.filter((r) => {
    if (r.recompra) return false;
    if (!includeAbsent && r.absent) return false;
    for (const [k, list] of Object.entries(filters) as Array<[FilterKey, string[]]>) {
      if (!list.length) continue;
      if (role === 'director' && (k === 'zone' || k === 'campus' || k === 'advisor')) continue;
      if (role === 'operations' && k === 'advisor') continue;
      if (!list.includes(String(r[k]))) return false;
    }
    return true;
  });
}

export function getFilteredRecompraRecords(
  records: StudentRecord[],
  role: RoleId,
  filters: Filters,
  includeAbsent = false,
): StudentRecord[] {
  const scoped = getScopedRecords(records, role);
  return scoped.filter((r) => {
    if (!r.recompra) return false;
    if (!includeAbsent && r.absent) return false;
    for (const [k, list] of Object.entries(filters) as Array<[FilterKey, string[]]>) {
      if (!list.length) continue;
      if (role === 'director' && (k === 'zone' || k === 'campus' || k === 'advisor')) continue;
      if (role === 'operations' && k === 'advisor') continue;
      if (!list.includes(String(r[k]))) return false;
    }
    return true;
  });
}

export function getAttendanceVal(
  r: StudentRecord,
  ev: string,
  source: AttendanceSource,
): AttendanceValue {
  const cell = r.att[ev] ?? { director: 'Pendiente', bio: 'Pendiente' };
  if (source === 'consolidada') {
    if (cell.director === 'Sí' || cell.bio === 'Sí') return 'Sí';
    if (cell.director === 'No' && cell.bio === 'No') return 'No';
    return 'Pendiente';
  }
  return cell[source];
}

export function compareAttendance(r: StudentRecord, ev: string): CompareDiagnosis {
  const cell = r.att[ev] ?? { director: 'Pendiente', bio: 'Pendiente' };
  const d = cell.director;
  const b = cell.bio;
  if ((d === 'Sí' && b === 'Sí') || (d === 'No' && b === 'No')) return 'Coincide';
  if ((d === 'Sí' && b === 'No') || (d === 'No' && b === 'Sí')) return 'Diferencia';
  if (d === 'Pendiente' && (b === 'Sí' || b === 'No')) return 'Falta director';
  if ((d === 'Sí' || d === 'No') && b === 'Pendiente') return 'Falta biométrico';
  return 'Pendiente';
}

export function sourceYesCount(
  records: StudentRecord[],
  ev: string,
  source: AttendanceSource,
): number {
  return records.filter((r) => getAttendanceVal(r, ev, source) === 'Sí').length;
}

export function computeCounts(
  records: StudentRecord[],
  ev: string,
  source: AttendanceSource,
) {
  let adm = 0;
  let val = 0;
  let yes = 0;
  let no = 0;
  let pending = 0;
  for (const r of records) {
    if (r.status === 'Admitido') adm++;
    else if (r.status === 'Validado') val++;
    const v = getAttendanceVal(r, ev, source);
    if (v === 'Sí') yes++;
    else if (v === 'No') no++;
    else pending++;
  }
  return { n: records.length, adm, val, yes, no, pending };
}

export function getPvStatus(
  r: StudentRecord,
  pvDemoContact: Record<string, PostventaStatus>,
): PostventaStatus {
  if (PV_STATUSES.includes(r.status as PostventaStatus)) {
    return r.status as PostventaStatus;
  }
  return pvDemoContact[r.opp] || 'Sin clasificar';
}

export function userKey(value: string): string {
  return String(value || '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('es-MX');
}

export function getRoster(
  teamUsers: Record<string, TeamAdvisor>,
  includeLeaders = false,
): string[] {
  return Object.values(teamUsers)
    .filter((u) => u.active !== false && (includeLeaders || u.role !== 'team_leader'))
    .map((u) => u.name)
    .sort((a, b) => a.localeCompare(b, 'es'));
}

export function getTeamLeaders(teamUsers: Record<string, TeamAdvisor>): string[] {
  return Object.values(teamUsers)
    .filter((u) => u.active !== false && u.role === 'team_leader')
    .map((u) => u.name)
    .sort((a, b) => a.localeCompare(b, 'es'));
}

export function advisorFor(
  value: string,
  teamUsers: Record<string, TeamAdvisor>,
): string {
  const key = userKey(value);
  if (!key) return '';
  const match = Object.values(teamUsers).find(
    (u) =>
      u.active !== false &&
      u.role !== 'team_leader' &&
      (userKey(u.source) === key || userKey(u.name) === key),
  );
  return match?.name || '';
}

export function scheduleFor(
  rules: CalendarRule[],
  r: StudentRecord,
  ev: string,
): CalendarRule | undefined {
  const matching = rules
    .map((rule, idx) => ({ rule, idx }))
    .filter(
      ({ rule }) =>
        rule.event === ev &&
        (rule.period === 'Todos' || rule.period === r.period) &&
        (rule.campus === 'Todos' || rule.campus === r.campus) &&
        (rule.turn === 'Todos' || rule.turn === r.turn),
    );
  matching.sort((a, b) => {
    const specB =
      (b.rule.period !== 'Todos' ? 1 : 0) +
      (b.rule.campus !== 'Todos' ? 1 : 0) +
      (b.rule.turn !== 'Todos' ? 1 : 0);
    const specA =
      (a.rule.period !== 'Todos' ? 1 : 0) +
      (a.rule.campus !== 'Todos' ? 1 : 0) +
      (a.rule.turn !== 'Todos' ? 1 : 0);
    return specB - specA || b.idx - a.idx;
  });
  return matching[0]?.rule;
}

export function scheduleStatus(
  rules: CalendarRule[],
  r: StudentRecord,
  ev: string,
  todayStr: string = formatDayMX(new Date()),
): 'Abierta' | 'Programada' | 'Cerrada' | 'Sin calendario' {
  const c = scheduleFor(rules, r, ev);
  if (!c) return 'Sin calendario';
  if (c.state === 'Cerrada') return 'Cerrada';
  if (todayStr < c.start) return 'Programada';
  if (todayStr > c.end) return 'Cerrada';
  return 'Abierta';
}

const SHORT_MONTHS_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

export function formatShortIsoDateMX(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return iso || '—';
  const day = Number(m[3]);
  const monthIdx = Number(m[2]) - 1;
  const year = m[1];
  const monthLabel = SHORT_MONTHS_ES[monthIdx] || m[2];
  return `${day} ${monthLabel} ${year}`;
}

export interface CampusEventWindowSummary {
  status: 'Abierta' | 'Programada' | 'Cerrada' | 'Parcial' | 'Sin calendario';
  start: string;
  end: string;
  openTurns: number;
  totalTurns: number;
  hasTurnDifferences: boolean;
  summaryText: string;
  perTurn: Array<{
    turn: string;
    start: string;
    end: string;
    status: 'Abierta' | 'Programada' | 'Cerrada' | 'Sin calendario';
  }>;
}

export function summarizeCampusEventWindow(
  rules: CalendarRule[],
  campus: string,
  eventName: string,
  todayStr: string = formatDayMX(new Date()),
): CampusEventWindowSummary {
  const perTurn = TURNS.map((turn) => {
    const probe = {
      campus,
      turn,
      period: 'Todos',
    } as StudentRecord;
    const rule = scheduleFor(rules, probe, eventName);
    let status: 'Abierta' | 'Programada' | 'Cerrada' | 'Sin calendario' = 'Sin calendario';
    if (rule) {
      if (rule.state === 'Cerrada') status = 'Cerrada';
      else if (todayStr < rule.start) status = 'Programada';
      else if (todayStr > rule.end) status = 'Cerrada';
      else status = 'Abierta';
    }
    return {
      turn,
      start: rule?.start || '',
      end: rule?.end || '',
      status,
    };
  });

  const valid = perTurn.filter((t) => t.start && t.end);
  const start = valid.length ? valid.map((t) => t.start).sort()[0] : '';
  const end = valid.length ? valid.map((t) => t.end).sort().at(-1)! : '';
  const openTurns = perTurn.filter((t) => t.status === 'Abierta').length;
  const scheduledTurns = perTurn.filter((t) => t.status === 'Programada').length;
  const closedTurns = perTurn.filter((t) => t.status === 'Cerrada').length;
  const totalTurns = perTurn.length;

  const uniqueSignatures = new Set(perTurn.map((t) => `${t.status}|${t.start}|${t.end}`));
  const hasTurnDifferences = uniqueSignatures.size > 1;

  let status: CampusEventWindowSummary['status'];
  let summaryText: string;

  if (!valid.length) {
    status = 'Sin calendario';
    summaryText = 'Sin fechas configuradas';
  } else if (openTurns === totalTurns) {
    status = 'Abierta';
    summaryText = hasTurnDifferences
      ? `Ventana abierta · cierre hasta ${formatShortIsoDateMX(end)}`
      : `Captura abierta hasta ${formatShortIsoDateMX(end)}`;
  } else if (openTurns > 0) {
    status = 'Parcial';
    summaryText = `Abierta en ${openTurns} de ${totalTurns} turnos`;
  } else if (scheduledTurns === totalTurns) {
    status = 'Programada';
    summaryText = `Abre el ${formatShortIsoDateMX(start)}`;
  } else if (closedTurns === totalTurns) {
    status = 'Cerrada';
    summaryText = 'Ventana cerrada · solo consulta';
  } else {
    status = 'Parcial';
    summaryText = 'Vigencia variable por turno';
  }

  return {
    status,
    start,
    end,
    openTurns,
    totalTurns,
    hasTurnDifferences,
    summaryText,
    perTurn,
  };
}

export function isDue(
  rules: CalendarRule[],
  r: StudentRecord,
  ev: string,
  todayStr?: string,
): boolean {
  const st = scheduleStatus(rules, r, ev, todayStr);
  return st === 'Abierta' || st === 'Cerrada';
}

export function isEligibleForCapture(
  rules: CalendarRule[],
  r: StudentRecord,
  ev: string,
  role: RoleId,
  todayStr?: string,
  campusModules?: CampusRolloutConfig,
): boolean {
  if (r.recompra || r.absent || r.status === 'Baja') return false;
  if (role === 'admin') return true;
  if (role === 'director' && campusModules) {
    if (!isCampusModuleActive(campusModules, 'attendance', role, todayStr)) {
      return false;
    }
  }
  return scheduleStatus(rules, r, ev, todayStr) === 'Abierta';
}

export function studentMatchesFilters(
  r: StudentRecord,
  ev: string,
  source: AttendanceSource,
  attFilter: AttendanceQuickFilter,
  query: string,
): boolean {
  const cmp = compareAttendance(r, ev);
  const v = getAttendanceVal(r, ev, source);
  const matchesAtt =
    attFilter === 'Todos' ||
    (attFilter === 'Sin confirmar' && v !== 'Sí') ||
    (attFilter === 'V+A' && (r.status === 'Validado' || r.status === 'Admitido')) ||
    (attFilter === 'Discrepancias' && cmp === 'Diferencia') ||
    ((attFilter === 'Falta director' ||
      attFilter === 'Falta biométrico' ||
      attFilter === 'Coincide') &&
      cmp === attFilter) ||
    v === attFilter;

  if (!matchesAtt) return false;
  const q = query.trim().toLowerCase();
  if (!q) return true;
  // Never match r.advisor here (protects Director & Operations privacy in search)
  return [r.name, r.id, r.program, r.opp].some((field) =>
    field.toLowerCase().includes(q),
  );
}

// Ticket helpers
export function isPendingTicket(t: Pick<Ticket, 'status'>): boolean {
  return ['Pendiente', 'En proceso', 'Requiere información', 'Reabierta'].includes(t.status);
}

export function isSolvedTicket(t: Pick<Ticket, 'status'>): boolean {
  return t.status === 'Resuelta' || t.status === 'Cerrada';
}

export function ticketResponsibility(t: Pick<Ticket, 'status'>): 'Banner' | 'Plantel' | 'Finalizado' {
  if (['Pendiente', 'En proceso', 'Reabierta'].includes(t.status)) return 'Banner';
  if (['Requiere información', 'Resuelta', 'Rechazada'].includes(t.status)) return 'Plantel';
  return 'Finalizado';
}

export function ticketAgeHours(t: Pick<Ticket, 'createdAt'>, nowMs: number = Date.now()): number {
  return Math.max(0, Math.floor((nowMs - new Date(t.createdAt).getTime()) / 3600000));
}

export function ticketAgeLabel(t: Pick<Ticket, 'createdAt'>, nowMs: number = Date.now()): string {
  const h = ticketAgeHours(t, nowMs);
  return h >= 24 ? `${Math.floor(h / 24)} d ${h % 24} h` : `${h} h`;
}

export function computeTicketTimes(
  t: Ticket,
  nowMs: number = Date.now(),
): { Banner: string; Plantel: string; Finalizado: string } {
  const ms = { Banner: 0, Plantel: 0, Finalizado: 0 };
  const tr = t.transitions?.length
    ? t.transitions
    : [{ at: t.createdAt, status: t.status }];
  for (let i = 0; i < tr.length; i++) {
    const end = tr[i + 1] ? new Date(tr[i + 1].at).getTime() : nowMs;
    const start = new Date(tr[i].at).getTime();
    const area = ticketResponsibility({ status: tr[i].status });
    ms[area] += Math.max(0, end - start);
  }
  return {
    Banner: (ms.Banner / 3600000).toFixed(1),
    Plantel: (ms.Plantel / 3600000).toFixed(1),
    Finalizado: (ms.Finalizado / 3600000).toFixed(1),
  };
}

export function getTicketScope(tickets: Ticket[], role: RoleId): Ticket[] {
  return role === 'director'
    ? tickets.filter((t) => t.campus === DIRECTOR_CAMPUS)
    : tickets;
}

export function getFilteredTickets(
  tickets: Ticket[],
  role: RoleId,
  tf: TicketFiltersState,
  nowMs: number = Date.now(),
): Ticket[] {
  const q = tf.query.trim().toLowerCase();
  return getTicketScope(tickets, role)
    .filter((t) => {
      if (role !== 'director' && tf.campus.length && !tf.campus.includes(t.campus)) return false;
      if (tf.type.length && !tf.type.includes(t.type)) return false;
      if (tf.priority.length && !tf.priority.includes(t.priority)) return false;
      if (tf.state.length) {
        const stateMatch = tf.state.some((st) => {
          if (st === 'Abiertas') return isPendingTicket(t);
          if (st === 'Solucionadas') return isSolvedTicket(t);
          if (st === 'Sin respuesta') return !t.response;
          return t.status === st;
        });
        if (!stateMatch) return false;
      }
      if (tf.from && formatDayMX(t.createdAt) < tf.from) return false;
      if (tf.to && formatDayMX(t.createdAt) > tf.to) return false;
      if (tf.owner !== 'Todos' && (t.assignee || 'Sin asignar') !== tf.owner) return false;
      if (tf.area !== 'Todos') {
        if (tf.area === 'Más de 48 h') {
          if (!isPendingTicket(t) || ticketAgeHours(t, nowMs) < 48) return false;
        } else if (ticketResponsibility(t) !== tf.area) {
          return false;
        }
      }
      if (q) {
        const haystack = [
          t.id,
          t.student,
          t.opp || '',
          t.type,
          t.campus,
          t.note,
          t.response,
          ...t.thread.map((m) => m.text),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (tf.sort === 'oldest') return a.createdAt.localeCompare(b.createdAt);
      if (tf.sort === 'updated') return b.updatedAt.localeCompare(a.updatedAt);
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export function allowedTicketActions(role: RoleId, status: TicketStatus): string[] {
  if (status === 'Cerrada') return [];
  if (role !== 'director') {
    return ['Comentar', 'En proceso', 'Requiere información', 'Resuelta', 'Rechazada'];
  }
  const list = ['Comentar'];
  if (status === 'Resuelta') list.push('Cerrada', 'Reabierta');
  else if (status === 'Requiere información') list.push('Enviar información');
  else if (status === 'Rechazada') list.push('Reabierta');
  return list;
}

// Risk definitions (V0.8: includes "Asistió y requiere seguimiento" + opp-keyed ticket match)
export interface RiskDefinition {
  key: string;
  label: string;
  description: string;
  severity: 'red' | 'amber';
  test: (
    r: StudentRecord,
    ctx: {
      ev: string;
      rules: CalendarRule[];
      tickets: Ticket[];
      pvDemoContact?: Record<string, PostventaStatus>;
    },
  ) => boolean;
}

export const RISK_DEFINITIONS: RiskDefinition[] = [
  {
    key: 'campus_presence',
    label: 'Asistió y requiere seguimiento',
    description: 'Asistencia positiva en campus con estatus Postventa Ilocalizable o En riesgo de baja',
    severity: 'red',
    test: (r, { ev, pvDemoContact }) =>
      hasCampusPresenceAlert(r, ev, pvDemoContact || {}),
  },
  {
    key: 'admitted',
    label: 'Admitidos sin asistencia',
    description: 'Admitido, fecha de inicio alcanzada y sin Sí en ninguna fuente',
    severity: 'amber',
    test: (r, { ev, rules }) =>
      !r.absent &&
      r.status === 'Admitido' &&
      isDue(rules, r, ev) &&
      getAttendanceVal(r, ev, 'consolidada') !== 'Sí',
  },
  {
    key: 'ticket',
    label: 'Incidencias abiertas sin asistencia',
    description: 'Oportunidad con ticket abierto y sin asistencia confirmada',
    severity: 'amber',
    test: (r, { ev, rules, tickets }) =>
      !r.absent &&
      isDue(rules, r, ev) &&
      getAttendanceVal(r, ev, 'consolidada') !== 'Sí' &&
      tickets.some(
        (t) => (t.opp ? t.opp === r.opp : t.student === r.id) && isPendingTicket(t),
      ),
  },
  {
    key: 'diff',
    label: 'Discrepancias de asistencia',
    description: 'Director y biométrico se contradicen',
    severity: 'red',
    test: (r, { ev }) => !r.absent && compareAttendance(r, ev) === 'Diferencia',
  },
  {
    key: 'paid',
    label: 'Pagados sin validar',
    description: 'Estatus Pagado del corte vigente',
    severity: 'amber',
    test: (r) => !r.absent && r.status === 'Pagado',
  },
  {
    key: 'missing',
    label: 'Ausentes del último corte',
    description: 'Se conserva expediente e historial',
    severity: 'red',
    test: (r) => r.absent,
  },
  {
    key: 'director',
    label: 'Falta captura del director',
    description: 'Biométrico disponible y captura pendiente',
    severity: 'amber',
    test: (r, { ev, rules }) =>
      !r.absent && isDue(rules, r, ev) && compareAttendance(r, ev) === 'Falta director',
  },
];

// CSV helpers
export function csvParse(text: string): string[][] {
  const clean = text.replace(/^\ufeff/, '');
  const first = clean.split(/\r?\n/)[0] || '';
  const sep = first.includes('\t') ? '\t' : first.includes(';') ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let val = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '"') {
      if (inQuotes && clean[i + 1] === '"') {
        val += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === sep && !inQuotes) {
      row.push(val.trim());
      val = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(val.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      val = '';
    } else {
      val += ch;
    }
  }
  if (inQuotes) throw new Error('Comillas CSV sin cerrar');
  row.push(val.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

export function csvEncode(rows: Array<Array<string | number | boolean | null | undefined>>): string {
  return rows
    .map((r) =>
      r.map((v) => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(','),
    )
    .join('\r\n');
}

// Catalog alias resolution (V0.8 item 7: handles MATU~ MATUTINO, periods 202742/202720, 21 campuses)
export function resolveCatalogValue(
  rawValue: string,
  validLabels: readonly string[],
  catalogItems?: CatalogItem[],
  extraAliases?: Record<string, string>,
): { value: string; matched: boolean; normalized: boolean } {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) return { value: '', matched: false, normalized: false };

  // 1. Direct match
  if (validLabels.includes(trimmed)) {
    return { value: trimmed, matched: true, normalized: false };
  }

  const norm = normalizeToken(trimmed);
  const upper = trimmed.toUpperCase();

  // 2. Case/accent-insensitive match against validLabels
  for (const label of validLabels) {
    if (normalizeToken(label) === norm) {
      return { value: label, matched: true, normalized: label !== trimmed };
    }
  }

  // 3. Extra aliases (e.g., CAMPUS_ALIASES)
  if (extraAliases) {
    for (const [alias, canonical] of Object.entries(extraAliases)) {
      if (normalizeToken(alias) === norm || alias.toUpperCase() === upper) {
        if (validLabels.includes(canonical)) {
          return { value: canonical, matched: true, normalized: true };
        }
      }
    }
  }

  // 4. Catalog aliases (including coded formats like "MATU~ MATUTINO")
  if (catalogItems?.length) {
    for (const item of catalogItems) {
      if (normalizeToken(item.label) === norm) {
        return { value: item.label, matched: true, normalized: item.label !== trimmed };
      }
      if (item.aliases.some((a) => normalizeToken(a) === norm)) {
        return { value: item.label, matched: true, normalized: true };
      }
    }
  }

  // 5. Generic coded-prefix fallback "CODE~ LABEL"
  if (trimmed.includes('~')) {
    const afterTilde = trimmed.split('~').slice(1).join('~').trim();
    if (afterTilde) {
      const sub = resolveCatalogValue(afterTilde, validLabels, catalogItems, extraAliases);
      if (sub.matched) return { value: sub.value, matched: true, normalized: true };
    }
  }

  return { value: trimmed, matched: false, normalized: false };
}

export type CutIncomingRow = Record<ImportFieldKey, string> & {
  recompra: boolean;
  docStatus: DocumentStatus;
  termsAccepted: boolean;
};

export interface CutDryRunResult {
  incoming: CutIncomingRow[];
  missing: StudentRecord[];
  added: CutIncomingRow[];
  changed: CutIncomingRow[];
  reappeared: CutIncomingRow[];
  unchanged: number;
  niCount: number;
  recompraCount: number;
  multiOppMatriculas: number;
  normalizedCount: number;
  unmappedValues: Array<{ field: string; value: string; count: number }>;
  errors: string[];
  full: boolean;
}

export function validateCutData(
  cutRows: string[][],
  mapping: Record<ImportFieldKey, number> & Partial<Record<OptionalImportFieldKey, number>>,
  records: StudentRecord[],
  campuses: Array<[string, ZoneName]>,
  full: boolean,
  catalogs?: CatalogStore,
): CutDryRunResult {
  const recompraIdx = typeof mapping.recompra === 'number' ? mapping.recompra : -1;
  const docStatusIdx = typeof mapping.docStatus === 'number' ? mapping.docStatus : -1;
  const termsIdx = typeof mapping.termsAccepted === 'number' ? mapping.termsAccepted : -1;
  const requiredUsed = IMPORT_FIELDS.map((k) => mapping[k]).filter((i) => i >= 0);
  const optionalUsed = [recompraIdx, docStatusIdx, termsIdx].filter((i) => i >= 0);
  const allUsed = [...requiredUsed, ...optionalUsed];
  if (
    allUsed.length !== new Set(allUsed).size ||
    IMPORT_FIELDS.some((k) => mapping[k] < 0)
  ) {
    return {
      incoming: [],
      missing: [],
      added: [],
      changed: [],
      reappeared: [],
      unchanged: 0,
      niCount: 0,
      recompraCount: 0,
      multiOppMatriculas: 0,
      normalizedCount: 0,
      unmappedValues: [],
      errors: ['Mapea todas las columnas obligatorias sin duplicarlas.'],
      full,
    };
  }

  const periodLabels = catalogs?.periods.length
    ? Array.from(new Set([...PERIODS, ...catalogs.periods.map((p) => p.label)]))
    : PERIODS;
  const turnLabels = catalogs?.turns.length
    ? Array.from(new Set([...TURNS, ...catalogs.turns.map((t) => t.label)]))
    : TURNS;
  const levelLabels = catalogs?.levels.length
    ? Array.from(new Set([...LEVELS, ...catalogs.levels.map((l) => l.label)]))
    : LEVELS;
  const programLabels = catalogs?.programs.length
    ? Array.from(new Set([...PROGRAMS, ...catalogs.programs.map((p) => p.label)]))
    : PROGRAMS;
  const campusLabels = campuses.map((c) => c[0]);

  const existing = new Map(records.map((r) => [r.opp, r]));
  const seenOpps = new Set<string>();
  const matriculaToOpps = new Map<string, Set<string>>();
  for (const r of records) {
    const s = matriculaToOpps.get(r.id) || new Set<string>();
    s.add(r.opp);
    matriculaToOpps.set(r.id, s);
  }

  const unmappedMap = new Map<string, { field: string; value: string; count: number }>();
  const recordUnmapped = (field: string, value: string) => {
    const key = `${field}|${value}`;
    const prev = unmappedMap.get(key);
    if (prev) prev.count++;
    else unmappedMap.set(key, { field, value, count: 1 });
  };

  let normalizedCount = 0;
  const errors: string[] = [];
  const incoming: CutIncomingRow[] = [];

  for (let i = 0; i < cutRows.length; i++) {
    const row = cutRows[i];
    const baseRec = Object.fromEntries(
      IMPORT_FIELDS.map((k) => [k, String(row[mapping[k]] ?? '').trim()]),
    ) as Record<ImportFieldKey, string>;
    const old = existing.get(baseRec.opp);
    const err: string[] = [];

    // Resolve catalog aliases (21 campuses, periods 202742/202720, coded turns like MATU~ MATUTINO)
    const cRes = resolveCatalogValue(baseRec.campus, campusLabels, undefined, CAMPUS_ALIASES);
    if (cRes.matched) {
      baseRec.campus = cRes.value;
      if (cRes.normalized) normalizedCount++;
    } else {
      recordUnmapped('campus', baseRec.campus);
      err.push(`campus "${baseRec.campus}" fuera de catálogo`);
    }

    const pRes = resolveCatalogValue(baseRec.period, periodLabels, catalogs?.periods);
    if (pRes.matched) {
      baseRec.period = pRes.value;
      if (pRes.normalized) normalizedCount++;
    } else {
      recordUnmapped('period', baseRec.period);
      err.push(`periodo "${baseRec.period}" fuera de catálogo`);
    }

    const tRes = resolveCatalogValue(baseRec.turn, turnLabels, catalogs?.turns);
    if (tRes.matched) {
      baseRec.turn = tRes.value;
      if (tRes.normalized) normalizedCount++;
    } else {
      recordUnmapped('turn', baseRec.turn);
      err.push(`turno "${baseRec.turn}" fuera de catálogo`);
    }

    const lRes = resolveCatalogValue(baseRec.level, levelLabels, catalogs?.levels);
    if (lRes.matched) {
      baseRec.level = lRes.value;
      if (lRes.normalized) normalizedCount++;
    } else {
      recordUnmapped('level', baseRec.level);
      err.push(`nivel "${baseRec.level}" fuera de catálogo`);
    }

    const prRes = resolveCatalogValue(baseRec.program, programLabels, catalogs?.programs);
    if (prRes.matched) {
      baseRec.program = prRes.value;
      if (prRes.normalized) normalizedCount++;
    } else {
      recordUnmapped('program', baseRec.program);
      err.push(`programa "${baseRec.program}" fuera de catálogo`);
    }

    const sRes = resolveCatalogValue(baseRec.status, ACADEMIC_STATUSES);
    if (sRes.matched) {
      baseRec.status = sRes.value;
      if (sRes.normalized) normalizedCount++;
    } else {
      recordUnmapped('status', baseRec.status);
      err.push(`estatus "${baseRec.status}" fuera de catálogo`);
    }

    const mRes = resolveCatalogValue(baseRec.month, [
      'Ene',
      'Feb',
      'Mar',
      'Abr',
      'May',
      'Jun',
      ...MONTHS,
    ]);
    if (mRes.matched) {
      baseRec.month = mRes.value;
      if (mRes.normalized) normalizedCount++;
    } else {
      recordUnmapped('month', baseRec.month);
      err.push(`mes "${baseRec.month}" fuera de catálogo`);
    }

    const rawRecompra = recompraIdx >= 0 ? String(row[recompraIdx] ?? '').trim() : '';
    if (recompraIdx >= 0 && !isValidRecompraInput(rawRecompra)) {
      err.push('recompra inválida (usar Verdadero o Falso)');
    }
    const recompra =
      recompraIdx >= 0 ? parseRecompraFlag(rawRecompra) : Boolean(old?.recompra);

    const rawDocStatus = docStatusIdx >= 0 ? String(row[docStatusIdx] ?? '').trim() : '';
    const parsedDocStatus = docStatusIdx >= 0 ? parseDocumentStatus(rawDocStatus) : null;
    if (docStatusIdx >= 0 && parsedDocStatus === null) {
      err.push('estatus de documentos inválido (usar Completos, Incompletos o Faltantes)');
    }
    const docStatus: DocumentStatus =
      docStatusIdx >= 0 ? (parsedDocStatus ?? 'Faltantes') : (old?.docStatus ?? 'Faltantes');

    const rawTerms = termsIdx >= 0 ? String(row[termsIdx] ?? '').trim() : '';
    if (termsIdx >= 0 && !isValidTermsAcceptedInput(rawTerms)) {
      err.push('términos y condiciones inválidos (usar Aceptado/Pendiente o Verdadero/Falso)');
    }
    const termsAccepted =
      termsIdx >= 0 ? parseTermsAccepted(rawTerms) : Boolean(old?.termsAccepted);

    const rec: CutIncomingRow = { ...baseRec, recompra, docStatus, termsAccepted };

    if (!/^[A-Za-z0-9]{18}$/.test(rec.opp)) err.push('oportunidad inválida (requiere 18 caracteres)');
    if (
      !/^[A-Za-z0-9-]{1,35}$/.test(rec.id) ||
      !/^[-\p{L}\p{N} .]{1,100}$/u.test(rec.name)
    ) {
      err.push('matrícula o nombre inválidos');
    }
    if (rec.advisor && !/^[\p{L}\p{N} .’'_@-]{1,100}$/u.test(rec.advisor)) {
      err.push('asesor inválido');
    }

    // V0.8 item 2: duplicate OPP in the file IS an error, whereas 2 distinct OPPs sharing a matrícula IS ALLOWED!
    if (seenOpps.has(rec.opp)) {
      err.push('oportunidad duplicada en el archivo');
    }
    seenOpps.add(rec.opp);

    const oppSet = matriculaToOpps.get(rec.id) || new Set<string>();
    oppSet.add(rec.opp);
    matriculaToOpps.set(rec.id, oppSet);

    if (old && old.id !== rec.id) {
      err.push('cambio de matrícula sobre oportunidad existente (revisión manual)');
    }

    if (err.length) {
      errors.push(`Fila ${i + 2}: ${err.join(', ')}`);
    } else {
      incoming.push(rec);
    }
  }

  let multiOppMatriculas = 0;
  for (const opps of matriculaToOpps.values()) {
    if (opps.size > 1) multiOppMatriculas++;
  }

  const missing = full
    ? records.filter((r) => !r.absent && !seenOpps.has(r.opp))
    : [];
  const added = incoming.filter((r) => !existing.has(r.opp));
  const changed = incoming.filter((r) => {
    const old = existing.get(r.opp);
    if (!old) return false;
    return (
      old.absent ||
      old.recompra !== r.recompra ||
      old.docStatus !== r.docStatus ||
      old.termsAccepted !== r.termsAccepted ||
      IMPORT_FIELDS.some((k) => r[k] !== String(old[k]))
    );
  });
  const reappeared = changed.filter((r) => existing.get(r.opp)?.absent);
  const unchanged = incoming.length - added.length - changed.length;
  const recompraCount = incoming.filter((r) => r.recompra).length;
  const niCount = incoming.length - recompraCount;

  return {
    incoming,
    missing,
    added,
    changed,
    reappeared,
    unchanged,
    niCount,
    recompraCount,
    multiOppMatriculas,
    normalizedCount,
    unmappedValues: Array.from(unmappedMap.values()),
    errors,
    full,
  };
}

export function buildCutCommitPayload(
  preview: CutDryRunResult,
  state: AppDataState,
  ev: string,
): { rows: Array<Record<string, unknown>>; cut: CutRecord } {
  const cutId = 'CORTE-' + (state.cutHistory.length + 1);
  const nowIso = new Date().toISOString();
  const changes: CutChange[] = [];
  const recordByOpp = new Map<string, StudentRecord>();
  const nextRecords: StudentRecord[] = state.records.map((r) => {
    const copy = { ...r };
    recordByOpp.set(copy.opp, copy);
    return copy;
  });
  const campusZone = new Map(state.campuses);
  const touched = new Set<string>();

  for (const r of preview.incoming) {
    const old = recordByOpp.get(r.opp);
    const zone = campusZone.get(r.campus) ?? 'Norte';
    if (old) {
      if (
        old.absent ||
        old.recompra !== r.recompra ||
        old.docStatus !== r.docStatus ||
        old.termsAccepted !== r.termsAccepted ||
        IMPORT_FIELDS.some((k) => String(old[k]) !== r[k])
      ) {
        changes.push({
          opp: r.opp,
          kind: 'Actualización',
          before: {
            opp: old.opp,
            id: old.id,
            name: old.name,
            campus: old.campus,
            period: old.period,
            status: old.status,
            turn: old.turn,
            level: old.level,
            program: old.program,
            advisor: old.advisor,
            month: old.month,
            zone: old.zone,
            absent: old.absent,
            recompra: old.recompra,
            docStatus: old.docStatus,
            termsAccepted: old.termsAccepted,
            cutVersion: old.cutVersion,
          },
        });
        const advisorChanged = old.advisor !== r.advisor;
        Object.assign(old, r, {
          zone,
          absent: false,
          recompra: r.recompra,
          enrollmentOrigin: r.recompra ? 'RI' : 'NI',
          docStatus: r.docStatus,
          termsAccepted: r.termsAccepted,
          cutVersion: cutId,
          ...(advisorChanged ? { advisorChangedAt: nowIso } : {}),
          ...(r.status === 'Validado' && !old.validatedAt ? { validatedAt: nowIso } : {}),
          ...(r.status === 'Admitido' && !old.admittedAt ? { admittedAt: nowIso } : {}),
        });
        touched.add(r.opp);
      }
    } else {
      const att = Object.fromEntries(
        state.events.map((e) => [e, { director: 'Pendiente' as const, bio: 'Pendiente' as const }]),
      );
      const created: StudentRecord = {
        ...(r as unknown as StudentRecord),
        zone,
        att,
        absent: false,
        recompra: r.recompra,
        enrollmentOrigin: r.recompra ? 'RI' : 'NI',
        brand: 'UTC Presencial',
        docStatus: r.docStatus,
        termsAccepted: r.termsAccepted,
        cutVersion: cutId,
        paidAt: nowIso,
        validatedAt: r.status === 'Validado' || r.status === 'Admitido' ? nowIso : undefined,
        admittedAt: r.status === 'Admitido' ? nowIso : undefined,
        paymentStatus: 'Pagado',
        benefit: 'Sin beneficio',
      };
      nextRecords.push(created);
      recordByOpp.set(created.opp, created);
      changes.push({ opp: r.opp, kind: 'Alta' });
      touched.add(r.opp);
    }
  }

  for (const miss of preview.missing) {
    const target = recordByOpp.get(miss.opp);
    if (!target) continue;
    changes.push({
      opp: target.opp,
      kind: 'Ausente',
      before: { absent: target.absent, cutVersion: target.cutVersion },
    });
    target.absent = true;
    target.cutVersion = cutId;
    touched.add(target.opp);
  }

  const activeAfter = nextRecords.filter((r) => !r.absent && !r.recompra);
  const snapshot: CutSnapshot = {
    base: activeAfter.length,
    admitted: activeAfter.filter((r) => r.status === 'Admitido').length,
    validated: activeAfter.filter((r) => r.status === 'Validado').length,
    attendance: sourceYesCount(activeAfter, ev, 'director'),
    event: ev,
  };

  const rows = nextRecords
    .filter((r) => touched.has(r.opp))
    .map((r) => ({
      id: r.id,
      opp: r.opp,
      name: r.name,
      advisor: r.advisor,
      campus: r.campus,
      period: r.period,
      turn: r.turn,
      level: r.level,
      program: r.program,
      month: r.month,
      status: r.status,
      zone: r.zone,
      absent: r.absent,
      recompra: r.recompra,
      docStatus: r.docStatus,
      termsAccepted: r.termsAccepted,
      cutVersion: r.cutVersion,
      ...(r.paidAt ? { paidAt: r.paidAt } : {}),
      ...(r.validatedAt ? { validatedAt: r.validatedAt } : {}),
      ...(r.admittedAt ? { admittedAt: r.admittedAt } : {}),
    }));

  const cut: CutRecord = {
    id: cutId,
    date: nowIso,
    type: preview.full ? 'Salesforce · Completo' : 'Salesforce · Parcial',
    scope: preview.full ? 'full' : 'partial',
    added: preview.added.length,
    changed: preview.changed.length,
    missing: preview.missing.length,
    changes,
    reversed: false,
    snapshot,
  };

  return { rows, cut };
}

export function buildReverseCutPayload(
  cutId: string,
  state: AppDataState,
): { rows: Array<Record<string, unknown>>; reverse: string; restored: number; skipped: number } | null {
  const cut = state.cutHistory.find((c) => c.id === cutId);
  if (!cut || cut.reversed) return null;
  let restored = 0;
  let skipped = 0;
  const rows: Array<Record<string, unknown>> = [];
  const byOpp = new Map(state.records.map((r) => [r.opp, r]));

  for (const ch of cut.changes) {
    const r = byOpp.get(ch.opp);
    if (!r || r.cutVersion !== cutId) {
      skipped++;
      continue;
    }
    // Only revert Salesforce metadata fields; preserve attendance, notes, tickets, and Postventa tasks!
    const next =
      ch.kind === 'Alta'
        ? { ...r, absent: true, cutVersion: 'REV-' + cutId }
        : { ...r, ...(ch.before || {}), cutVersion: 'REV-' + cutId };
    rows.push({
      id: next.id,
      opp: next.opp,
      name: next.name,
      advisor: next.advisor,
      campus: next.campus,
      period: next.period,
      turn: next.turn,
      level: next.level,
      program: next.program,
      month: next.month,
      status: next.status,
      zone: next.zone,
      absent: next.absent,
      recompra: Boolean(next.recompra),
      docStatus: next.docStatus || 'Faltantes',
      termsAccepted: Boolean(next.termsAccepted),
      cutVersion: next.cutVersion,
    });
    restored++;
  }

  return { rows, reverse: cutId, restored, skipped };
}

export function getFilterOptions(
  key: FilterKey,
  filters: Filters,
  campuses: Array<[string, ZoneName]>,
  catalogs?: CatalogStore,
  teamUsers?: Record<string, TeamAdvisor>,
): string[] {
  if (key === 'zone') return ['Norte', 'Oriente', 'Centro'];
  if (key === 'campus') {
    return campuses
      .filter((c) => !filters.zone.length || filters.zone.includes(c[1]))
      .map((c) => c[0]);
  }
  if (key === 'period') {
    return catalogs?.periods.length
      ? catalogs.periods.filter((p) => p.active).map((p) => p.label)
      : PERIODS;
  }
  if (key === 'level') {
    return catalogs?.levels.length
      ? catalogs.levels.filter((l) => l.active).map((l) => l.label)
      : LEVELS;
  }
  if (key === 'turn') {
    return catalogs?.turns.length
      ? catalogs.turns.filter((t) => t.active).map((t) => t.label)
      : TURNS;
  }
  if (key === 'status') return ACADEMIC_STATUSES;
  if (key === 'program') {
    return catalogs?.programs.length
      ? catalogs.programs.filter((p) => p.active).map((p) => p.label)
      : PROGRAMS;
  }
  if (key === 'advisor') {
    const roster = teamUsers ? getRoster(teamUsers) : [];
    return Array.from(new Set([...ADVISORS, ...roster]));
  }
  return [];
}

// Indicator Provenance, 90-Day Evolution, Targets/Projection & Supervisor Cohort Recovery Funnel (V0.8 item 8)
export function buildMetricProvenance(
  numerator: number,
  denominator: number,
  cutHistory: CutRecord[],
  sourceLabel: string,
  scopeLabel?: string,
): MetricProvenance {
  const activeCut = cutHistory.find((c) => !c.reversed);
  return {
    numerator,
    denominator,
    cutLabel: activeCut ? activeCut.id : 'Base inicial',
    sourceLabel,
    scopeLabel,
  };
}

export interface DailyEvolutionPoint {
  day: string;
  label: string;
  paid: number;
  validated: number;
  admitted: number;
  cumulativeNi: number;
  cumulativeValidated: number;
  cumulativeAdmitted: number;
}

export interface TargetProjectionSummary {
  currentNi: number;
  currentValidated: number;
  currentAdmitted: number;
  targetNi: number;
  gapToTarget: number;
  dailyPace14d: number;
  dailyValidatedPace14d: number;
  dailyAdmittedPace14d: number;
  recentPaid14d: number;
  recentValidated14d: number;
  recentAdmitted14d: number;
  projectedEndOfCycle: number;
  projectionMethod: string;
  projectionWindowDays: number;
  horizonDays: number;
  deltaVsPreviousCut: number | null;
  points: DailyEvolutionPoint[];
}

export function computeDailyEvolutionAndProjection(
  records: StudentRecord[],
  goals: CampusGoal[],
  cutHistory: CutRecord[],
  days = 90,
  horizonDays = 14,
  referenceDate: Date = new Date(),
): TargetProjectionSummary {
  const activeNi = records.filter((r) => !r.absent && !r.recompra);
  const nowMs = referenceDate.getTime();
  const buckets = new Map<string, { paid: number; validated: number; admitted: number }>();

  let firstDay = '';
  let lastDay = '';
  for (let d = days - 1; d >= 0; d--) {
    const isoDay = formatDayMX(new Date(nowMs - d * 86400000));
    if (!firstDay) firstDay = isoDay;
    lastDay = isoDay;
    buckets.set(isoDay, { paid: 0, validated: 0, admitted: 0 });
  }

  let preWindowPaid = 0;
  let preWindowValidated = 0;
  let preWindowAdmitted = 0;
  let currentValidated = 0;
  let currentAdmitted = 0;

  for (const r of activeNi) {
    const paidDay = r.paidAt ? formatDayMX(r.paidAt) : firstDay;
    const paidBucket = buckets.get(paidDay);
    if (paidBucket) {
      paidBucket.paid++;
    } else if (paidDay < firstDay) {
      preWindowPaid++;
    } else if (lastDay) {
      buckets.get(lastDay)!.paid++;
    }

    const reachedValidation = r.status === 'Validado' || r.status === 'Admitido';
    if (reachedValidation) {
      currentValidated++;
      const valDay = r.validatedAt ? formatDayMX(r.validatedAt) : paidDay;
      const valBucket = buckets.get(valDay);
      if (valBucket) {
        valBucket.validated++;
      } else if (valDay < firstDay) {
        preWindowValidated++;
      } else if (lastDay) {
        buckets.get(lastDay)!.validated++;
      }
    }

    if (r.status === 'Admitido') {
      currentAdmitted++;
      const admDay = r.admittedAt
        ? formatDayMX(r.admittedAt)
        : r.validatedAt
          ? formatDayMX(r.validatedAt)
          : paidDay;
      const admBucket = buckets.get(admDay);
      if (admBucket) {
        admBucket.admitted++;
      } else if (admDay < firstDay) {
        preWindowAdmitted++;
      } else if (lastDay) {
        buckets.get(lastDay)!.admitted++;
      }
    }
  }

  let runningPaid = preWindowPaid;
  let runningValidated = preWindowValidated;
  let runningAdmitted = preWindowAdmitted;
  const points: DailyEvolutionPoint[] = [];
  for (const [day, b] of buckets.entries()) {
    runningPaid += b.paid;
    runningValidated += b.validated;
    runningAdmitted += b.admitted;
    points.push({
      day,
      label: formatShortIsoDateMX(day),
      paid: b.paid,
      validated: b.validated,
      admitted: b.admitted,
      cumulativeNi: runningPaid,
      cumulativeValidated: runningValidated,
      cumulativeAdmitted: runningAdmitted,
    });
  }

  const presentCampuses = new Set(activeNi.map((r) => r.campus));
  const targetNi = goals
    .filter((g) => presentCampuses.size === 0 || presentCampuses.has(g.campus))
    .reduce((acc, g) => acc + g.targetNi, 0);

  const windowDays = Math.min(14, points.length);
  const recentWindow = points.slice(-windowDays);
  const recentPaid14d = recentWindow.reduce((acc, p) => acc + p.paid, 0);
  const recentValidated14d = recentWindow.reduce((acc, p) => acc + p.validated, 0);
  const recentAdmitted14d = recentWindow.reduce((acc, p) => acc + p.admitted, 0);
  const dailyPace14d = windowDays ? Math.round((recentPaid14d / windowDays) * 10) / 10 : 0;
  const dailyValidatedPace14d = windowDays
    ? Math.round((recentValidated14d / windowDays) * 10) / 10
    : 0;
  const dailyAdmittedPace14d = windowDays
    ? Math.round((recentAdmitted14d / windowDays) * 10) / 10
    : 0;
  const projectedEndOfCycle = Math.round(activeNi.length + dailyPace14d * horizonDays);

  const nonReversedCuts = cutHistory.filter((c) => !c.reversed);
  const deltaVsPreviousCut =
    nonReversedCuts.length >= 2
      ? nonReversedCuts[0].snapshot.base - nonReversedCuts[1].snapshot.base
      : nonReversedCuts.length === 1
        ? nonReversedCuts[0].added - nonReversedCuts[0].missing
        : null;

  return {
    currentNi: activeNi.length,
    currentValidated,
    currentAdmitted,
    targetNi,
    gapToTarget: Math.max(0, targetNi - activeNi.length),
    dailyPace14d,
    dailyValidatedPace14d,
    dailyAdmittedPace14d,
    recentPaid14d,
    recentValidated14d,
    recentAdmitted14d,
    projectedEndOfCycle,
    projectionMethod: `Promedio lineal móvil de los últimos ${windowDays} días proyectado a +${horizonDays} días`,
    projectionWindowDays: windowDays,
    horizonDays,
    deltaVsPreviousCut,
    points,
  };
}

export interface ZoneSummaryRow {
  zone: ZoneName;
  campusCount: number;
  base: number;
  sharePct: number;
  validated: number;
  admitted: number;
  combined: number;
  combinedRate: number;
  admittedRate: number;
  director: number;
  bio: number;
  official: number;
  directorRate: number;
  bioRate: number;
  officialRate: number;
  missingOfficial: number;
  differences: number;
  targetNi: number;
  goalProgressRate: number;
  pvLocated: number;
  pvLocatedRate: number;
  directorLocated: number;
  directorLocatedRate: number;
  contactDifferences: number;
}

export function computeZoneSummary(
  rows: StudentRecord[],
  ev: string,
  officialSource: OfficialSource,
  goals: CampusGoal[] = [],
  campuses: Array<[string, ZoneName]> = [],
  pvDemoContact: Record<string, PostventaStatus> = {},
): ZoneSummaryRow[] {
  const groups = new Map<ZoneName, StudentRecord[]>();
  for (const r of rows) {
    const arr = groups.get(r.zone) || [];
    arr.push(r);
    groups.set(r.zone, arr);
  }

  const campusZoneMap = new Map<string, ZoneName>();
  for (const [campus, zone] of campuses) {
    campusZoneMap.set(campus, zone);
  }

  const totalBase = rows.length;
  const result: ZoneSummaryRow[] = [];

  for (const [zone, list] of groups.entries()) {
    const { adm, val } = computeCounts(list, ev, officialSource);
    const combined = adm + val;
    const director = sourceYesCount(list, ev, 'director');
    const bio = sourceYesCount(list, ev, 'bio');
    const official = sourceYesCount(list, ev, officialSource);
    const differences = list.filter((r) => compareAttendance(r, ev) === 'Diferencia').length;
    const contactSum = computeDirectorContactSummary(list, pvDemoContact);
    const presentCampuses = new Set(list.map((r) => r.campus));
    const targetNi = goals
      .filter((g) => presentCampuses.has(g.campus) || (presentCampuses.size === 0 && campusZoneMap.get(g.campus) === zone))
      .reduce((acc, g) => acc + g.targetNi, 0);

    result.push({
      zone,
      campusCount: presentCampuses.size,
      base: list.length,
      sharePct: rate1(list.length, totalBase),
      validated: val,
      admitted: adm,
      combined,
      combinedRate: rate1(combined, list.length),
      admittedRate: rate1(adm, list.length),
      director,
      bio,
      official,
      directorRate: rate1(director, list.length),
      bioRate: rate1(bio, list.length),
      officialRate: rate1(official, list.length),
      missingOfficial: Math.max(0, list.length - official),
      differences,
      targetNi,
      goalProgressRate: targetNi > 0 ? rate1(list.length, targetNi) : 0,
      pvLocated: contactSum.pvLocated,
      pvLocatedRate: rate1(contactSum.pvLocated, list.length),
      directorLocated: contactSum.located,
      directorLocatedRate: rate1(contactSum.located, list.length),
      contactDifferences: contactSum.differences,
    });
  }

  return result.sort(
    (a, b) => b.base - a.base || b.officialRate - a.officialRate || a.zone.localeCompare(b.zone, 'es'),
  );
}

export interface CohortRecoveryStage {
  key: 'started' | 'noticed' | 'contacted' | 'recovered';
  label: string;
  description: string;
  records: StudentRecord[];
  count: number;
  rateFromStart: number;
}

export interface CohortRecoveryFunnel {
  stages: CohortRecoveryStage[];
  noticeOnlyCount: number;
  confirmedRecoveryCount: number;
  cohortDescription: string;
}

export function computeCohortRecoveryFunnel(
  records: StudentRecord[],
  teamTasks: Record<string, TeamTask>,
  pvDemoContact: Record<string, PostventaStatus>,
  ev: string,
): CohortRecoveryFunnel {
  const activeNi = records.filter((r) => !r.absent && !r.recompra);

  // Stage 1: Same cohort of opportunities that started Ilocalizable
  const started = activeNi.filter(
    (r) =>
      r.initialPvStatus === 'Ilocalizable' ||
      getPvStatus(r, pvDemoContact) === 'Ilocalizable',
  );

  // Stage 2: Subset of Stage 1 that received an "Aviso desde campus"
  const noticedPairs: Array<{ record: StudentRecord; noticeAt: string; task: TeamTask }> = [];
  for (const r of started) {
    const task = teamTasks[r.opp];
    if (!task) continue;
    const noticeEv = task.history.find(
      (h) => h.kind === 'Aviso desde campus' || h.kind === 'Aviso de campus',
    );
    if (noticeEv) {
      noticedPairs.push({ record: r, noticeAt: noticeEv.at, task });
    }
  }
  const noticed = noticedPairs.map((p) => p.record);

  // Stage 3: Subset of Stage 2 with confirmed Postventa contact STRICTLY AFTER campus notice
  const contactedPairs = noticedPairs.filter(({ record, noticeAt, task }) => {
    const noticeMs = new Date(noticeAt).getTime();
    const hasContactDateAfter =
      Boolean(record.contactAt) && new Date(record.contactAt!).getTime() > noticeMs;
    const hasReplyAfter = task.history.some(
      (h) =>
        (h.kind === 'Respuesta a campus' || h.kind === 'Contacto confirmado') &&
        new Date(h.at).getTime() > noticeMs,
    );
    return hasContactDateAfter || hasReplyAfter;
  });
  const contacted = contactedPairs.map((p) => p.record);

  // Stage 4: Subset of Stage 3 that ended Admitido with positive attendance (director or bio)
  const recovered = contactedPairs
    .filter(({ record }) => {
      if (record.status !== 'Admitido') return false;
      const cell = record.att[ev];
      if (cell && (cell.director === 'Sí' || cell.bio === 'Sí')) return true;
      return Object.values(record.att).some((c) => c.director === 'Sí' || c.bio === 'Sí');
    })
    .map((p) => p.record);

  const totalStart = started.length;
  const stages: CohortRecoveryStage[] = [
    {
      key: 'started',
      label: 'Iniciaron Ilocalizable',
      description: 'Cohorte base de oportunidades NI que iniciaron en estatus Ilocalizable.',
      records: started,
      count: started.length,
      rateFromStart: totalStart ? 100 : 0,
    },
    {
      key: 'noticed',
      label: 'Recibieron aviso de campus',
      description: 'Oportunidades de la cohorte con folio de aviso enviado desde plantel (aún sin implicar recuperación).',
      records: noticed,
      count: noticed.length,
      rateFromStart: rate1(noticed.length, totalStart),
    },
    {
      key: 'contacted',
      label: 'Contacto confirmado posterior',
      description: 'Oportunidades con contacto o respuesta de Postventa fechada después del aviso de campus.',
      records: contacted,
      count: contacted.length,
      rateFromStart: rate1(contacted.length, totalStart),
    },
    {
      key: 'recovered',
      label: 'Admitidos con asistencia',
      description: 'Recuperación confirmada: misma cohorte que cerró Admitido y registró asistencia positiva.',
      records: recovered,
      count: recovered.length,
      rateFromStart: rate1(recovered.length, totalStart),
    },
  ];

  return {
    stages,
    noticeOnlyCount: Math.max(0, noticed.length - recovered.length),
    confirmedRecoveryCount: recovered.length,
    cohortDescription:
      'Embudo sobre la misma cohorte de oportunidades NI con origen Ilocalizable y fechas trazables.',
  };
}

function applyCutRowsToState(
  state: AppDataState,
  rows: Array<Partial<StudentRecord>>,
  cut: CutRecord | null,
  reverseId: string | null,
): AppDataState {
  const rowMap = new Map(rows.map((r) => [String(r.opp), r]));
  const existingOpps = new Set(state.records.map((r) => r.opp));

  const nextRecords = state.records.map((r) => {
    const patch = rowMap.get(r.opp);
    if (!patch) return r;
    // Preserve attendance, timestamps, and operational history when applying Salesforce metadata patches
    return {
      ...r,
      ...patch,
      att: r.att,
      automationAtt: r.automationAtt,
      attTimestamps: r.attTimestamps,
    } as StudentRecord;
  });

  for (const row of rows) {
    if (row.opp && !existingOpps.has(row.opp)) {
      const att = Object.fromEntries(
        state.events.map((e) => [e, { director: 'Pendiente' as const, bio: 'Pendiente' as const }]),
      );
      nextRecords.push({
        ...(row as StudentRecord),
        brand: row.brand || 'UTC Presencial',
        recompra: Boolean(row.recompra),
        enrollmentOrigin: row.recompra ? 'RI' : 'NI',
        docStatus: row.docStatus || 'Faltantes',
        termsAccepted: Boolean(row.termsAccepted),
        att,
      });
    }
  }

  let nextCutHistory = cut ? [cut, ...state.cutHistory] : state.cutHistory;
  const nextFieldChanges = [...state.fieldChanges];
  if (reverseId) {
    nextCutHistory = nextCutHistory.map((c) =>
      c.id === reverseId ? { ...c, reversed: true } : c,
    );
    nextFieldChanges.unshift({
      date: new Date().toISOString(),
      action: 'Reversión de corte',
      detail: `${reverseId} revertido`,
    });
  }

  return {
    ...state,
    records: nextRecords,
    cutHistory: nextCutHistory,
    lastImport: cut ? cut.date : state.lastImport,
    fieldChanges: nextFieldChanges,
  };
}

// Pure reducer applying a room event to AppDataState
export function applyRoomEvent(
  state: AppDataState,
  event: { kind: RoomEventKind; body: Record<string, unknown>; rev: number },
): AppDataState {
  const { kind, body: b, rev } = event;

  if (kind === 'advisor') {
    if (b.op === 'toggle') {
      const key = userKey(String(b.name || ''));
      const active = Boolean(b.active);
      const prev = state.teamUsers[key];
      if (!prev) return state;
      const nextUsers = {
        ...state.teamUsers,
        [key]: { ...prev, active },
      };
      // If an advisor is deactivated, unassign their open tasks back to Supervisor queue
      const nextTasks: Record<string, TeamTask> = {};
      for (const [opp, task] of Object.entries(state.teamTasks)) {
        if (!active && isTaskPendingNotice(task) && userKey(task.owner) === key) {
          nextTasks[opp] = {
            ...task,
            owner: '',
            revision: rev,
            history: [
              ...task.history,
              {
                kind: 'Reasignación por baja de asesor',
                actor: 'Supervisor',
                text: `${prev.name} dado de baja; caso devuelto a cola sin asignar.`,
                internal: true,
                at: String(b.at || new Date().toISOString()),
              },
            ],
          };
        } else {
          nextTasks[opp] = task;
        }
      }
      return { ...state, teamUsers: nextUsers, teamTasks: nextTasks };
    }

    const name = String(b.name || '');
    const source = String(b.source || name);
    const team = b.team ? String(b.team) : state.teams[0]?.name || 'Equipo Norte-Centro';
    const role = b.role === 'team_leader' ? 'team_leader' : 'advisor';
    const active = b.active !== false;
    const at = String(b.at || new Date().toISOString());
    const nextUsers: Record<string, TeamAdvisor> = {
      ...state.teamUsers,
      [userKey(name)]: { name, source, team, role, active },
    };
    const nextTasks: Record<string, TeamTask> = {};
    for (const [opp, task] of Object.entries(state.teamTasks)) {
      if (
        active &&
        role === 'advisor' &&
        isTaskPendingNotice(task) &&
        !task.owner &&
        task.routingSource &&
        advisorFor(task.routingSource, nextUsers) === name
      ) {
        nextTasks[opp] = {
          ...task,
          owner: name,
          revision: rev,
          history: [
            ...task.history,
            {
              kind: 'Asignación por alta',
              actor: 'Postventa',
              text: name,
              internal: true,
              at,
            },
          ],
        };
      } else {
        nextTasks[opp] = task;
      }
    }
    return { ...state, teamUsers: nextUsers, teamTasks: nextTasks };
  }

  if (kind === 'team') {
    const id = String(b.id || '');
    const name = String(b.name || '');
    const leader = String(b.leader || '');
    const brand = b.brand ? String(b.brand) : 'UTC Presencial';
    const exists = state.teams.some((t) => t.id === id);
    const nextTeams = exists
      ? state.teams.map((t) => (t.id === id ? { id, name, leader, brand } : t))
      : [...state.teams, { id, name, leader, brand }];
    return { ...state, teams: nextTeams };
  }

  if (kind === 'catalog') {
    if (b.op === 'upsertItem') {
      const cat = b.category as keyof CatalogStore;
      const item: CatalogItem = {
        id: String(b.id),
        label: String(b.label),
        aliases: Array.isArray(b.aliases) ? b.aliases.map(String) : [],
        active: b.active !== false,
      };
      const prevList = state.catalogs[cat] || [];
      const exists = prevList.some((x) => x.id === item.id);
      const nextList = exists
        ? prevList.map((x) => (x.id === item.id ? item : x))
        : [...prevList, item];
      return {
        ...state,
        catalogs: { ...state.catalogs, [cat]: nextList },
      };
    }
    if (b.op === 'upsertGoal') {
      const goal: CampusGoal = {
        campus: String(b.campus),
        period: String(b.period || 'Todos'),
        targetNi: Number(b.targetNi),
        targetAdmittedPct: Number(b.targetAdmittedPct),
        targetAttendancePct: Number(b.targetAttendancePct),
      };
      const exists = state.goals.some(
        (g) => g.campus === goal.campus && g.period === goal.period,
      );
      const nextGoals = exists
        ? state.goals.map((g) =>
            g.campus === goal.campus && g.period === goal.period ? goal : g,
          )
        : [...state.goals, goal];
      return { ...state, goals: nextGoals };
    }
    return state;
  }

  if (kind === 'scenario') {
    if (b.op === 'resetPractice') {
      const opp = String(b.opp || '');
      const nextTasks = { ...state.teamTasks };
      delete nextTasks[opp];
      const nextRecords = state.records.map((r) =>
        r.opp === opp
          ? {
              ...r,
              att: {
                ...r.att,
                'Inicio de clases': { director: 'Pendiente' as const, bio: 'Sí' as const },
              },
            }
          : r,
      );
      const nextPv = { ...state.pvDemoContact, [opp]: 'Ilocalizable' as PostventaStatus };
      return {
        ...state,
        records: nextRecords,
        teamTasks: nextTasks,
        pvDemoContact: nextPv,
      };
    }
    return state;
  }

  if (kind === 'task') {
    const opp = String(b.opp || '');
    const fields = b.fields as Partial<TeamTask>;
    const events = (b.events as TeamTaskEvent[]) || [];
    const prev = state.teamTasks[opp];
    const base: TeamTask = prev
      ? { ...prev, history: [...prev.history] }
      : {
          opp,
          folio: nextTaskFolio(state.teamTasks, rev),
          student: fields.student || '',
          name: fields.name || '',
          campus: fields.campus || '',
          owner: '',
          routingSource: '',
          state: 'Pendiente',
          revision: rev,
          history: [],
        };

    const rawOwner = fields.owner !== undefined ? fields.owner : base.owner;
    const owner = rawOwner ? advisorFor(rawOwner, state.teamUsers) : '';
    const routingSource =
      fields.routingSource !== undefined
        ? fields.routingSource
        : rawOwner && !owner
          ? rawOwner
          : base.routingSource;

    const nextState = (fields.state as TeamTaskState) || base.state;
    const closingNow = nextState === 'Cerrada' && base.state !== 'Cerrada';
    const reopeningNow = base.state === 'Cerrada' && nextState !== 'Cerrada';
    const closeEvent = events.find((e) => e.kind === 'Cierre de aviso');
    const prevClosedCount = base.closedCount ?? (base.state === 'Cerrada' ? 1 : 0);

    const updated: TeamTask = {
      ...base,
      ...fields,
      owner,
      routingSource,
      state: nextState,
      revision: rev,
      closedCount:
        fields.closedCount !== undefined
          ? fields.closedCount
          : closingNow
            ? prevClosedCount + 1
            : prevClosedCount,
      closedAt: reopeningNow
        ? undefined
        : nextState === 'Cerrada'
          ? fields.closedAt || closeEvent?.at || base.closedAt || new Date().toISOString()
          : base.closedAt,
      closedBy: reopeningNow
        ? undefined
        : nextState === 'Cerrada'
          ? fields.closedBy || closeEvent?.actor || base.closedBy
          : base.closedBy,
      closeReason: reopeningNow
        ? undefined
        : nextState === 'Cerrada'
          ? fields.closeReason || closeEvent?.text || base.closeReason
          : base.closeReason,
      history: [...base.history, ...events],
    };

    // If Postventa logged a public response / confirmed contact, update record.contactAt for cohort tracking
    const contactEvent = events.find(
      (e) => e.kind === 'Respuesta a campus' || e.kind === 'Contacto confirmado',
    );
    const nextRecords = contactEvent
      ? state.records.map((r) => (r.opp === opp ? { ...r, contactAt: contactEvent.at } : r))
      : state.records;

    return {
      ...state,
      records: nextRecords,
      teamTasks: {
        ...state.teamTasks,
        [opp]: updated,
      },
    };
  }

  if (kind === 'attendance') {
    const incomingLogs = (b.logs as AttendanceLog[]) || [];
    const batch = (b.batch as AttendanceBatch | null) || null;
    const reverseId = b.reverse ? String(b.reverse) : null;

    // V0.8 item 2: Key by opp when present; fallback to id ONLY for legacy logs without opp
    const logsByOpp = new Map<string, AttendanceLog[]>();
    const legacyLogsById = new Map<string, AttendanceLog[]>();
    for (const l of incomingLogs) {
      if (l.opp) {
        const arr = logsByOpp.get(l.opp) || [];
        arr.push(l);
        logsByOpp.set(l.opp, arr);
      } else {
        const arr = legacyLogsById.get(l.id) || [];
        arr.push(l);
        legacyLogsById.set(l.id, arr);
      }
    }

    const nextRecords = state.records.map((r) => {
      const changes = logsByOpp.get(r.opp) || legacyLogsById.get(r.id);
      if (!changes) return r;
      const nextAtt = { ...r.att };
      const nextTs = { ...(r.attTimestamps || {}) };
      for (const l of changes) {
        const cur = nextAtt[l.event] || { director: 'Pendiente', bio: 'Pendiente' };
        nextAtt[l.event] = { ...cur, [l.source]: l.value };
        nextTs[l.event] = {
          ...(nextTs[l.event] || {}),
          [l.source]: l.date,
        };
      }
      return { ...r, att: nextAtt, attTimestamps: nextTs };
    });

    const nextLogs = [...[...incomingLogs].reverse(), ...state.logs];
    let nextBatches = batch ? [batch, ...state.batches] : state.batches;
    if (reverseId) {
      nextBatches = nextBatches.map((item) =>
        item.id === reverseId ? { ...item, reversed: true } : item,
      );
    }

    return {
      ...state,
      records: nextRecords,
      logs: nextLogs,
      batches: nextBatches,
    };
  }

  if (kind === 'cut') {
    const rows = (b.rows as Array<Partial<StudentRecord>>) || [];
    const cut = (b.cut as CutRecord | null) || null;
    const reverseId = b.reverse ? String(b.reverse) : null;
    return applyCutRowsToState(state, rows, cut, reverseId);
  }

  if (kind === 'cut_chunk') {
    const uploadId = String(b.uploadId || '');
    const chunkIndex = Number(b.chunkIndex);
    const totalChunks = Number(b.totalChunks);
    const scope = b.scope === 'full' ? 'full' : 'partial';
    const rows = (b.rows as Array<Partial<StudentRecord>>) || [];
    const prevStaged = state.stagedCuts?.[uploadId] || {
      uploadId,
      totalChunks,
      chunks: {},
      scope,
    };
    return {
      ...state,
      stagedCuts: {
        ...(state.stagedCuts || {}),
        [uploadId]: {
          ...prevStaged,
          chunks: {
            ...prevStaged.chunks,
            [chunkIndex]: rows,
          },
        },
      },
    };
  }

  if (kind === 'cut_commit') {
    const uploadId = String(b.uploadId || '');
    const totalChunks = Number(b.totalChunks);
    const cut = (b.cut as CutRecord | null) || null;
    const staged = state.stagedCuts?.[uploadId];
    if (!staged) return state;

    const mergedRows: Array<Partial<StudentRecord>> = [];
    for (let i = 0; i < totalChunks; i++) {
      const part = staged.chunks[i];
      if (!part) return state; // incomplete staging — do not activate partial version
      mergedRows.push(...part);
    }

    const applied = applyCutRowsToState(state, mergedRows, cut, null);
    const nextStaged = { ...(applied.stagedCuts || {}) };
    delete nextStaged[uploadId];
    return { ...applied, stagedCuts: nextStaged };
  }

  if (kind === 'ticket') {
    const op = b.op;
    if (op === 'create') {
      const ticket = b.ticket as Ticket;
      if (state.tickets.some((t) => t.id === ticket.id)) return state;
      const numericPart = Number(ticket.id.replace(/\D/g, '')) || state.ticketSeq + 1;
      return {
        ...state,
        tickets: [ticket, ...state.tickets],
        ticketSeq: Math.max(state.ticketSeq, numericPart),
      };
    }
    if (op === 'reply') {
      const id = String(b.id);
      const action = String(b.action);
      const note = String(b.note);
      const who = String(b.who);
      const isOpsReply = Boolean(b.isOps);
      const evidence = b.evidence ? String(b.evidence) : '';
      const updatedAt = String(b.updatedAt || new Date().toISOString());

      const nextTickets = state.tickets.map((t) => {
        if (t.id !== id) return t;
        const nextStatus: TicketStatus =
          action === 'Comentar'
            ? t.status
            : action === 'Enviar información'
              ? 'En proceso'
              : (action as TicketStatus);
        const transitions =
          nextStatus !== t.status
            ? [...t.transitions, { at: updatedAt, status: nextStatus }]
            : t.transitions;
        return {
          ...t,
          status: nextStatus,
          response: isOpsReply ? note : t.response,
          updatedAt,
          transitions,
          thread: [
            ...t.thread,
            {
              who,
              date: formatDateMX(updatedAt),
              text: note,
              action,
              evidence: evidence || undefined,
            },
          ],
        };
      });
      return { ...state, tickets: nextTickets };
    }
    if (op === 'assign') {
      const id = String(b.id);
      const assignee = String(b.assignee);
      const who = String(b.who);
      const updatedAt = String(b.updatedAt || new Date().toISOString());
      const nextTickets = state.tickets.map((t) =>
        t.id !== id
          ? t
          : {
              ...t,
              assignee,
              updatedAt,
              thread: [
                ...t.thread,
                {
                  who,
                  date: formatDateMX(updatedAt),
                  text: 'Responsable asignado: ' + assignee,
                  action: 'Asignación',
                },
              ],
            },
      );
      return { ...state, tickets: nextTickets };
    }
  }

  if (kind === 'calendar') {
    if (b.op === 'upsertRule') {
      const rule = b.rule as CalendarRule;
      const at = String(b.at || new Date().toISOString());
      const idx = state.calendarRules.findIndex((c) => c.id === rule.id);
      const nextRules =
        idx >= 0
          ? state.calendarRules.map((c, i) => (i === idx ? rule : c))
          : [...state.calendarRules, rule];
      return {
        ...state,
        calendarRules: nextRules,
        fieldChanges: [
          {
            date: at,
            action: 'Calendario actualizado',
            detail: `${rule.event} / ${rule.campus} / ${rule.turn}`,
          },
          ...state.fieldChanges,
        ],
      };
    }
    if (b.op === 'addEvent') {
      const name = String(b.name || '').trim();
      if (!name || state.events.includes(name)) return state;
      const nextEvents = [...state.events, name];
      const nextRecords = state.records.map((r) => ({
        ...r,
        att: {
          ...r.att,
          [name]: { director: 'Pendiente' as const, bio: 'Pendiente' as const },
        },
      }));
      return { ...state, events: nextEvents, records: nextRecords };
    }
  }

  if (kind === 'note') {
    const opp = String(b.opp || '');
    const entry: StudentNote = {
      date: String(b.date || new Date().toISOString()),
      who: String(b.who || ''),
      campus: String(b.campus || ''),
      text: String(b.text || ''),
      internal: Boolean(b.internal),
    };
    const prev = state.notesByOpp[opp] || [];
    return {
      ...state,
      notesByOpp: {
        ...state.notesByOpp,
        [opp]: [entry, ...prev],
      },
    };
  }

  if (kind === 'settings') {
    if (b.op === 'officialSource') {
      return { ...state, officialSource: b.value as OfficialSource };
    }
    if (b.op === 'addCampus') {
      const name = String(b.name || '').toUpperCase();
      const zone = b.zone as ZoneName;
      const at = String(b.at || new Date().toISOString());
      if (state.campuses.some((c) => c[0] === name)) return state;
      return {
        ...state,
        campuses: [...state.campuses, [name, zone]],
        fieldChanges: [
          { date: at, action: 'Campus agregado', detail: `${name} (${zone})` },
          ...state.fieldChanges,
        ],
      };
    }
    if (b.op === 'addUser') {
      const user = b.user as DemoUser;
      if (state.users.some((u) => u.email.toLowerCase() === user.email.toLowerCase())) {
        return state;
      }
      return { ...state, users: [...state.users, user] };
    }
    if (b.op === 'toggleUser') {
      const email = String(b.email || '');
      const active = Boolean(b.active);
      return {
        ...state,
        users: state.users.map((u) =>
          u.email === email ? { ...u, active } : u,
        ),
      };
    }
    if (b.op === 'pvStatus') {
      const opp = String(b.opp || '');
      const status = String(b.status || '') as PostventaStatus;
      const at = String(b.at || new Date().toISOString());
      return {
        ...state,
        pvDemoContact: { ...state.pvDemoContact, [opp]: status },
        records: state.records.map((r) =>
          r.opp === opp
            ? {
                ...r,
                pvUpdatedAt: at,
                contactAt:
                  status === 'Contactado' || status === 'Validado' || status === 'Admitido'
                    ? at
                    : r.contactAt,
              }
            : r,
        ),
      };
    }
    if (b.op === 'directorContact') {
      const opp = String(b.opp || '');
      const value = String(b.value || 'Pendiente') as DirectorContactStatus;
      const at = String(b.at || new Date().toISOString());
      const who = String(b.who || 'Director');
      const target = state.records.find((r) => r.opp === opp);
      const prevVal = target?.directorContact || 'Pendiente';
      return {
        ...state,
        records: state.records.map((r) =>
          r.opp === opp
            ? {
                ...r,
                directorContact: value,
                directorContactAt: value === 'Pendiente' ? undefined : at,
              }
            : r,
        ),
        fieldChanges: target
          ? [
              {
                date: at,
                action: 'Contacto previo Director',
                detail: `${target.id} (${target.campus}): ${prevVal} → ${value} · ${who}`,
              },
              ...state.fieldChanges,
            ]
          : state.fieldChanges,
      };
    }
    if (b.op === 'campusModules') {
      const incoming = (b.modules || {}) as Partial<
        Record<CampusModuleId, { mode?: CampusModuleMode; enableFrom?: string }>
      >;
      const at = String(b.at || new Date().toISOString());
      const who = String(b.who || 'Administrador');
      const base = state.campusModules || createDefaultCampusModules();
      const nextModules: CampusRolloutConfig = { ...base };
      const changesSummary: string[] = [];

      for (const id of CAMPUS_MODULE_ORDER) {
        const patch = incoming[id];
        if (!patch) continue;
        const prevRule = base[id];
        const nextMode =
          patch.mode === 'scheduled' || patch.mode === 'enabled' || patch.mode === 'hidden'
            ? patch.mode
            : prevRule.mode;
        const nextDate =
          typeof patch.enableFrom === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(patch.enableFrom)
            ? patch.enableFrom
            : prevRule.enableFrom;
        if (nextMode !== prevRule.mode || nextDate !== prevRule.enableFrom) {
          const modeLabel =
            nextMode === 'scheduled'
              ? `desde ${formatIsoDayShortMX(nextDate)}`
              : nextMode === 'enabled'
                ? 'activo ahora'
                : 'oculto a campus';
          changesSummary.push(`${prevRule.label}: ${modeLabel}`);
        }
        nextModules[id] = {
          ...prevRule,
          mode: nextMode,
          enableFrom: nextDate,
        };
      }

      return {
        ...state,
        campusModules: nextModules,
        fieldChanges: [
          {
            date: at,
            action: 'Módulos campus actualizados',
            detail:
              changesSummary.length > 0
                ? `${changesSummary.join(' · ')} (${who})`
                : `Configuración confirmada (${who})`,
          },
          ...state.fieldChanges,
        ],
      };
    }
  }

  return state;
}
