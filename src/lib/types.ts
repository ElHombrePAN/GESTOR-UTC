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
export type EnrollmentOrigin = 'NI' | 'RI' | 'Por verificar';
export type PaymentStatus = 'Pagado' | 'Parcial' | 'Por verificar';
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

export type DirectorContactStatus = 'Pendiente' | 'Localizado' | 'No localizado';
export type DirectorContactDiagnosis =
  | 'Coincide'
  | 'Solo Postventa'
  | 'Solo Director'
  | 'Sin contacto'
  | 'Pendiente Director';

export type ZoneName = 'Norte' | 'Oriente' | 'Centro';

export interface EventAttendance {
  director: AttendanceValue;
  bio: AttendanceValue;
}

export interface EventAttendanceTimestamps {
  director?: string;
  bio?: string;
  automation?: string;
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
  // V0.8 360° & multi-brand / full-date traceability fields
  brand?: string;
  originId?: string;
  enrollmentOrigin?: EnrollmentOrigin;
  paidAt?: string;
  validatedAt?: string;
  admittedAt?: string;
  paymentStatus?: PaymentStatus;
  benefit?: string;
  automationAtt?: Record<string, AttendanceValue>;
  attTimestamps?: Record<string, EventAttendanceTimestamps>;
  contactAt?: string;
  initialPvStatus?: PostventaStatus;
  pvUpdatedAt?: string;
  advisorChangedAt?: string;
  directorContact?: DirectorContactStatus;
  directorContactAt?: string;
}

export type RoleId =
  | 'admin'
  | 'director'
  | 'operations'
  | 'supervisor'
  | 'team_leader'
  | 'banner'
  | 'advisor';

export type EditionMode = 'completo' | 'externo';
export type DatasetMode = 'pilot' | 'scale90d';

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
  opp?: string;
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
  changes: Array<{ opp?: string; id: string; old: AttendanceValue }>;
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
  opp?: string;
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
  scope?: 'full' | 'partial';
  chunkCount?: number;
  payloadBytes?: number;
  unmappedWarnings?: string[];
  uploadId?: string;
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
  internal?: boolean;
}

export interface DemoUser {
  email: string;
  name?: string;
  campus: string;
  role?: RoleId;
  active: boolean;
}

export type TeamTaskState = 'Pendiente' | 'En gestión' | 'Resuelta' | 'Cerrada';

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
  deliveryConfirmed?: boolean;
  deliveryMode?: 'remote' | 'local';
  closedAt?: string;
  closedBy?: string;
  closeReason?: string;
  closedCount?: number;
  history: TeamTaskEvent[];
}

export interface TeamAdvisor {
  name: string;
  source: string;
  team?: string;
  role?: 'advisor' | 'team_leader';
  active?: boolean;
}

export interface TeamGroup {
  id: string;
  name: string;
  leader: string;
  brand?: string;
}

export interface CatalogItem {
  id: string;
  label: string;
  aliases: string[];
  active: boolean;
  zone?: ZoneName;
  brand?: string;
}

export interface CatalogStore {
  brands: CatalogItem[];
  periods: CatalogItem[];
  programs: CatalogItem[];
  levels: CatalogItem[];
  turns: CatalogItem[];
  events: CatalogItem[];
}

export interface CampusGoal {
  campus: string;
  period: string;
  targetNi: number;
  targetAdmittedPct: number;
  targetAttendancePct: number;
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

export interface MetricProvenance {
  numerator: number;
  denominator: number;
  cutLabel: string;
  sourceLabel: string;
  scopeLabel?: string;
}

export interface StagedCutUpload {
  uploadId: string;
  totalChunks: number;
  chunks: Record<number, Array<Partial<StudentRecord>>>;
  scope: 'full' | 'partial';
}

export type CampusModuleId =
  | 'postventa'
  | 'documents'
  | 'students'
  | 'tickets'
  | 'attendance';

export type CampusModuleMode = 'scheduled' | 'enabled' | 'hidden';

export interface CampusModuleRule {
  id: CampusModuleId;
  label: string;
  phaseLabel: string;
  description: string;
  mode: CampusModuleMode;
  enableFrom: string; // YYYY-MM-DD (used when mode === 'scheduled')
}

export type CampusRolloutConfig = Record<CampusModuleId, CampusModuleRule>;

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
  campusModules: CampusRolloutConfig;
  cutHistory: CutRecord[];
  firstSnapshot: CutSnapshot;
  firstSnapshotDate: string;
  fieldChanges: FieldChangeEntry[];
  notesByOpp: Record<string, StudentNote[]>;
  officialSource: OfficialSource;
  lastImport: string | null;
  teamTasks: Record<string, TeamTask>;
  teamUsers: Record<string, TeamAdvisor>;
  // V0.8 additions
  teams: TeamGroup[];
  catalogs: CatalogStore;
  goals: CampusGoal[];
  datasetMode: DatasetMode;
  stagedCuts?: Record<string, StagedCutUpload>;
}
