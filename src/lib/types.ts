export type AttendanceValue = 'Sí' | 'No' | 'Pendiente';
export type AttendanceSource = 'director' | 'bio' | 'consolidada';
export type OfficialSource = AttendanceSource;
export type CompareDiagnosis =
  | 'Coincide'
  | 'Diferencia'
  | 'Falta director'
  | 'Falta biométrico'
  | 'Pendiente';

export type AcademicStatus = 'Admitido' | 'Validado' | 'Pagado' | 'Baja';
export type DocumentStatus = 'Completos' | 'Incompletos' | 'Faltantes';
export type PostventaStatus =
  | 'Ilocalizable'
  | 'No contactado'
  | 'En riesgo de baja'
  | 'Seguimiento pendiente'
  | 'Contactado'
  | 'Cambio de ciclo'
  | 'Admitido'
  | 'Validado'
  | 'Baja'
  | 'Sin clasificar';

export type ZoneName = 'Norte' | 'Oriente' | 'Centro';

export interface EventAttendance {
  director: AttendanceValue;
  bio: AttendanceValue;
}

export interface StudentRecord {
  id: string;
  opp: string;
  name: string;
  campus: string;
  zone: ZoneName;
  turn: string;
  level: string;
  program: string;
  period: string;
  status: AcademicStatus;
  month: string;
  advisor: string;
  att: Record<string, EventAttendance>;
  absent: boolean;
  recompra: boolean;
  docStatus: DocumentStatus;
  termsAccepted: boolean;
  cutVersion: string | number;
}

export type RoleId =
  | 'admin'
  | 'director'
  | 'operations'
  | 'supervisor'
  | 'banner'
  | 'advisor';

export type EditionMode = 'completo' | 'externo';

export type PageId =
  | 'board'
  | 'postventa'
  | 'home'
  | 'attendance'
  | 'documents'
  | 'sales'
  | 'students'
  | 'tickets'
  | 'productivity'
  | 'risks'
  | 'calendar'
  | 'imports'
  | 'history'
  | 'admin';

export type FilterKey =
  | 'zone'
  | 'campus'
  | 'period'
  | 'level'
  | 'turn'
  | 'status'
  | 'program'
  | 'advisor';

export type Filters = Record<FilterKey, string[]>;

export type AttendanceQuickFilter =
  | 'Todos'
  | 'Sí'
  | 'No'
  | 'Pendiente'
  | 'Sin confirmar'
  | 'Discrepancias'
  | 'Falta director'
  | 'Falta biométrico'
  | 'Coincide'
  | 'V+A';

export interface AttendanceLog {
  date: string;
  user: string;
  id: string;
  campus: string;
  event: string;
  source: 'director' | 'bio';
  old: AttendanceValue;
  value: AttendanceValue;
  reason: string;
  batch: string | null;
}

export interface AttendanceBatch {
  id: string;
  event: string;
  s: 'director' | 'bio';
  changes: Array<{ id: string; old: AttendanceValue }>;
  reversed: boolean;
}

export type TicketStatus =
  | 'Pendiente'
  | 'En proceso'
  | 'Requiere información'
  | 'Resuelta'
  | 'Rechazada'
  | 'Cerrada'
  | 'Reabierta';

export type TicketPriority = 'Normal' | 'Alta' | 'Crítica';

export interface TicketMessage {
  who: string;
  date: string;
  text: string;
  action: string;
  evidence?: string;
}

export interface TicketTransition {
  at: string;
  status: TicketStatus;
}

export interface Ticket {
  id: string;
  student: string;
  campus: string;
  type: string;
  status: TicketStatus;
  note: string;
  priority: TicketPriority;
  owner: string;
  assignee: string;
  date: string;
  createdAt: string;
  updatedAt: string;
  response: string;
  thread: TicketMessage[];
  transitions: TicketTransition[];
  seedTiming: boolean;
}

export interface CalendarRule {
  id: string;
  event: string;
  period: string;
  campus: string;
  turn: string;
  start: string;
  end: string;
  state: 'Automático' | 'Cerrada';
}

export interface CutSnapshot {
  base: number;
  admitted: number;
  validated: number;
  attendance: number;
  event: string;
}

export interface CutChange {
  opp: string;
  kind: 'Alta' | 'Actualización' | 'Ausente';
  before?: Partial<StudentRecord>;
}

export interface CutRecord {
  id: string;
  date: string;
  type: string;
  added: number;
  changed: number;
  missing: number;
  changes: CutChange[];
  reversed: boolean;
  snapshot: CutSnapshot;
}

export interface FieldChangeEntry {
  date: string;
  action: string;
  detail: string;
}

export interface StudentNote {
  date: string;
  who: string;
  campus: string;
  text: string;
}

export interface DemoUser {
  email: string;
  name?: string;
  campus: string;
  active: boolean;
}

export type TeamTaskState = 'Pendiente' | 'En gestión' | 'Resuelta';

export interface TeamTaskEvent {
  kind: string;
  text: string;
  internal?: boolean;
  actor: string;
  at: string;
}

export interface TeamTask {
  opp: string;
  folio: string;
  student: string;
  name: string;
  campus: string;
  owner: string;
  routingSource: string;
  state: TeamTaskState;
  revision: number;
  history: TeamTaskEvent[];
}

export interface TeamAdvisor {
  name: string;
  source: string;
}

export interface TicketFiltersState {
  campus: string[];
  type: string[];
  state: string[];
  priority: string[];
  from: string;
  to: string;
  owner: string;
  area: string;
  query: string;
  sort: 'newest' | 'oldest' | 'updated';
}

export interface AppDataState {
  campuses: Array<[string, ZoneName]>;
  events: string[];
  records: StudentRecord[];
  pvDemoContact: Record<string, PostventaStatus>;
  logs: AttendanceLog[];
  batches: AttendanceBatch[];
  tickets: Ticket[];
  ticketSeq: number;
  users: DemoUser[];
  calendarRules: CalendarRule[];
  cutHistory: CutRecord[];
  firstSnapshot: CutSnapshot;
  firstSnapshotDate: string;
  fieldChanges: FieldChangeEntry[];
  notesByOpp: Record<string, StudentNote[]>;
  officialSource: OfficialSource;
  lastImport: string | null;
  teamTasks: Record<string, TeamTask>;
  teamUsers: Record<string, TeamAdvisor>;
}
