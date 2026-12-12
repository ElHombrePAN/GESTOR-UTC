import type { RoomEventKind } from './roomStore.ts';
import {
  ACADEMIC_STATUSES,
  ADVISORS,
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
  CompareDiagnosis,
  CutChange,
  CutRecord,
  CutSnapshot,
  DemoUser,
  DocumentStatus,
  EditionMode,
  FilterKey,
  Filters,
  OfficialSource,
  PageId,
  PostventaStatus,
  RoleId,
  StudentRecord,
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

function normalizeToken(value: unknown): string {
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

const ACTIONABLE_PV_STATUSES = new Set<PostventaStatus>([
  'Ilocalizable',
  'En riesgo de baja',
  'No contactado',
  'Seguimiento pendiente',
]);

export function computeNavBadges(
  state: Pick<AppDataState, 'records' | 'pvDemoContact' | 'teamTasks' | 'tickets'>,
  role: RoleId,
  ev: string,
  teamAdvisor = '',
): Partial<Record<PageId, number>> {
  const badges: Partial<Record<PageId, number>> = {};
  const activeNi = getScopedRecords(state.records, role).filter(
    (r) => !r.absent && !r.recompra,
  );

  const discrepancies = activeNi.filter((r) => compareAttendance(r, ev) === 'Diferencia').length;
  if (discrepancies > 0) badges.attendance = discrepancies;

  const missingDocs = activeNi.filter((r) => r.docStatus === 'Faltantes').length;
  if (missingDocs > 0) badges.documents = missingDocs;

  const actionablePv = activeNi.filter((r) =>
    ACTIONABLE_PV_STATUSES.has(getPvStatus(r, state.pvDemoContact)),
  ).length;
  if (actionablePv > 0) badges.postventa = actionablePv;

  const scopedTickets = getTicketScope(state.tickets, role);
  const ticketNeedAction =
    role === 'director'
      ? scopedTickets.filter((t) => ticketResponsibility(t) === 'Plantel').length
      : scopedTickets.filter((t) => ticketResponsibility(t) === 'Banner').length;
  if (ticketNeedAction > 0) badges.tickets = ticketNeedAction;

  const openTasks = Object.values(state.teamTasks).filter((t) => {
    if (t.state === 'Resuelta') return false;
    if (role === 'advisor' && teamAdvisor) return t.owner === teamAdvisor;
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
  if (role === 'advisor') return 'board';
  if (role === 'banner') return 'tickets';
  return 'home';
}

export function actorName(role: RoleId, teamAdvisor = ''): string {
  if (role === 'advisor') return teamAdvisor || 'Asesor Postventa';
  if (role === 'director') return 'Director Ecatepec';
  if (role === 'banner') return 'Equipo Banner';
  if (role === 'supervisor') return 'Supervisor';
  if (role === 'operations') return 'Operaciones';
  return 'Administrador';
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

export function getRoster(teamUsers: Record<string, { name: string; source: string }>): string[] {
  return Object.values(teamUsers)
    .map((u) => u.name)
    .sort((a, b) => a.localeCompare(b, 'es'));
}

export function advisorFor(
  value: string,
  teamUsers: Record<string, { name: string; source: string }>,
): string {
  const key = userKey(value);
  if (!key) return '';
  const match = Object.values(teamUsers).find(
    (u) => userKey(u.source) === key || userKey(u.name) === key,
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
): boolean {
  if (r.recompra || r.absent || r.status === 'Baja') return false;
  if (role === 'admin') return true;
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

// Risk definitions
export interface RiskDefinition {
  key: string;
  label: string;
  description: string;
  severity: 'red' | 'amber';
  test: (r: StudentRecord, ctx: { ev: string; rules: CalendarRule[]; tickets: Ticket[] }) => boolean;
}

export const RISK_DEFINITIONS: RiskDefinition[] = [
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
    description: 'Alumno con ticket abierto y sin asistencia confirmada',
    severity: 'amber',
    test: (r, { ev, rules, tickets }) =>
      !r.absent &&
      isDue(rules, r, ev) &&
      getAttendanceVal(r, ev, 'consolidada') !== 'Sí' &&
      tickets.some((t) => t.student === r.id && isPendingTicket(t)),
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
  errors: string[];
  full: boolean;
}

export function validateCutData(
  cutRows: string[][],
  mapping: Record<ImportFieldKey, number> & Partial<Record<OptionalImportFieldKey, number>>,
  records: StudentRecord[],
  campuses: Array<[string, ZoneName]>,
  full: boolean,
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
      errors: ['Mapea todas las columnas obligatorias sin duplicarlas.'],
      full,
    };
  }

  const enumValues: Record<string, readonly string[]> = {
    campus: campuses.map((c) => c[0]),
    period: PERIODS,
    status: ACADEMIC_STATUSES,
    turn: TURNS,
    level: LEVELS,
    program: PROGRAMS,
    month: MONTHS,
  };

  const existing = new Map(records.map((r) => [r.opp, r]));
  const seenOpps = new Set<string>();
  const seenIds = new Set<string>();
  const errors: string[] = [];
  const incoming: CutIncomingRow[] = [];

  for (let i = 0; i < cutRows.length; i++) {
    const row = cutRows[i];
    const baseRec = Object.fromEntries(
      IMPORT_FIELDS.map((k) => [k, String(row[mapping[k]] ?? '').trim()]),
    ) as Record<ImportFieldKey, string>;
    const old = existing.get(baseRec.opp);
    const err: string[] = [];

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

    if (!/^[A-Za-z0-9]{18}$/.test(rec.opp)) err.push('oportunidad inválida');
    if (
      !/^[A-Za-z0-9-]{1,35}$/.test(rec.id) ||
      !/^[-\p{L}\p{N} .]{1,100}$/u.test(rec.name)
    ) {
      err.push('matrícula o nombre inválidos');
    }
    if (rec.advisor && !/^[\p{L}\p{N} .’'_@-]{1,100}$/u.test(rec.advisor)) {
      err.push('asesor inválido');
    }
    if (seenOpps.has(rec.opp) || seenIds.has(rec.id)) err.push('duplicado');
    seenOpps.add(rec.opp);
    seenIds.add(rec.id);

    if (records.some((x) => x.id === rec.id && x.opp !== rec.opp)) {
      err.push('matrícula asociada a otra oportunidad (revisión)');
    }
    if (old && old.id !== rec.id) {
      err.push('cambio de matrícula (revisión manual)');
    }
    for (const [k, validList] of Object.entries(enumValues)) {
      if (!validList.includes(rec[k as ImportFieldKey])) {
        err.push(`${k} fuera de catálogo`);
      }
    }

    if (err.length) {
      errors.push(`Fila ${i + 2}: ${err.join(', ')}`);
    } else {
      incoming.push(rec);
    }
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
  const nextRecords = state.records.map((r) => ({ ...r }));
  const campusZone = new Map(state.campuses);
  const touched = new Set<string>();

  for (const r of preview.incoming) {
    const old = nextRecords.find((x) => x.opp === r.opp);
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
        Object.assign(old, r, {
          zone,
          absent: false,
          recompra: r.recompra,
          docStatus: r.docStatus,
          termsAccepted: r.termsAccepted,
          cutVersion: cutId,
        });
        touched.add(r.opp);
      }
    } else {
      const att = Object.fromEntries(
        state.events.map((e) => [e, { director: 'Pendiente' as const, bio: 'Pendiente' as const }]),
      );
      nextRecords.push({
        ...(r as unknown as StudentRecord),
        zone,
        att,
        absent: false,
        recompra: r.recompra,
        docStatus: r.docStatus,
        termsAccepted: r.termsAccepted,
        cutVersion: cutId,
      });
      changes.push({ opp: r.opp, kind: 'Alta' });
      touched.add(r.opp);
    }
  }

  for (const miss of preview.missing) {
    const target = nextRecords.find((x) => x.opp === miss.opp);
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

  // Operational snapshot tracks NI-only active base (never includes Recompra / RI)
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
    }));

  const cut: CutRecord = {
    id: cutId,
    date: nowIso,
    type: 'Salesforce',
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

  for (const ch of cut.changes) {
    const r = state.records.find((x) => x.opp === ch.opp);
    if (!r || r.cutVersion !== cutId) {
      skipped++;
      continue;
    }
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
): string[] {
  if (key === 'zone') return ['Norte', 'Oriente', 'Centro'];
  if (key === 'campus') {
    return campuses
      .filter((c) => !filters.zone.length || filters.zone.includes(c[1]))
      .map((c) => c[0]);
  }
  if (key === 'period') return PERIODS;
  if (key === 'level') return LEVELS;
  if (key === 'turn') return TURNS;
  if (key === 'status') return ACADEMIC_STATUSES;
  if (key === 'program') return PROGRAMS;
  if (key === 'advisor') return ADVISORS;
  return [];
}

// Pure reducer applying a room event to AppDataState
export function applyRoomEvent(
  state: AppDataState,
  event: { kind: RoomEventKind; body: Record<string, unknown>; rev: number },
): AppDataState {
  const { kind, body: b, rev } = event;

  if (kind === 'advisor') {
    const name = String(b.name || '');
    const source = String(b.source || name);
    const at = String(b.at || new Date().toISOString());
    const nextUsers = {
      ...state.teamUsers,
      [userKey(name)]: { name, source },
    };
    const nextTasks: Record<string, TeamTask> = {};
    for (const [opp, task] of Object.entries(state.teamTasks)) {
      if (
        task.state !== 'Resuelta' &&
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

  if (kind === 'task') {
    const opp = String(b.opp || '');
    const fields = b.fields as Partial<TeamTask>;
    const events = (b.events as TeamTaskEvent[]) || [];
    const prev = state.teamTasks[opp];
    const base: TeamTask = prev
      ? { ...prev, history: [...prev.history] }
      : {
          opp,
          folio: 'PV-' + String(rev).padStart(5, '0'),
          student: fields.student || '',
          name: fields.name || '',
          campus: fields.campus || '',
          owner: '',
          routingSource: '',
          state: 'Pendiente',
          revision: rev,
          history: [],
        };

    const rawOwner = fields.owner ?? base.owner;
    const owner = advisorFor(rawOwner, state.teamUsers);
    const routingSource =
      fields.routingSource !== undefined
        ? fields.routingSource
        : rawOwner && !owner
          ? rawOwner
          : base.routingSource;

    const updated: TeamTask = {
      ...base,
      ...fields,
      owner,
      routingSource,
      state: (fields.state as TeamTaskState) || base.state,
      revision: rev,
      history: [...base.history, ...events],
    };

    return {
      ...state,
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

    const logsById = new Map<string, AttendanceLog[]>();
    for (const l of incomingLogs) {
      const arr = logsById.get(l.id) || [];
      arr.push(l);
      logsById.set(l.id, arr);
    }

    const nextRecords = state.records.map((r) => {
      const changes = logsById.get(r.id);
      if (!changes) return r;
      const nextAtt = { ...r.att };
      for (const l of changes) {
        const cur = nextAtt[l.event] || { director: 'Pendiente', bio: 'Pendiente' };
        nextAtt[l.event] = { ...cur, [l.source]: l.value };
      }
      return { ...r, att: nextAtt };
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
    const rowMap = new Map(rows.map((r) => [String(r.opp), r]));
    const existingOpps = new Set(state.records.map((r) => r.opp));

    const nextRecords = state.records.map((r) => {
      const patch = rowMap.get(r.opp);
      return patch ? ({ ...r, ...patch } as StudentRecord) : r;
    });

    for (const row of rows) {
      if (row.opp && !existingOpps.has(row.opp)) {
        const att = Object.fromEntries(
          state.events.map((e) => [e, { director: 'Pendiente' as const, bio: 'Pendiente' as const }]),
        );
        nextRecords.push({
          ...(row as StudentRecord),
          recompra: Boolean(row.recompra),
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
          // Fix V0.7 bug: Banner, Supervisor, and Admin replies all update latest ops feedback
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
    const entry = {
      date: String(b.date || new Date().toISOString()),
      who: String(b.who || ''),
      campus: String(b.campus || ''),
      text: String(b.text || ''),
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
  }

  return state;
}
