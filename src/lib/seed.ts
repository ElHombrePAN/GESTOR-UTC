import type {
  AcademicStatus,
  AppDataState,
  AttendanceValue,
  CalendarRule,
  CampusGoal,
  CampusRolloutConfig,
  CatalogStore,
  DirectorContactStatus,
  DocumentStatus,
  EventAttendance,
  PaymentStatus,
  PostventaStatus,
  StudentRecord,
  TeamAdvisor,
  TeamGroup,
  TeamTask,
  Ticket,
  TicketPriority,
  TicketStatus,
  ZoneName,
} from './types.ts';

// 21 historical campuses (original 16 first to keep Ecatepec 58 NI baseline deterministic + 5 historical additions)
export const INITIAL_CAMPUSES: Array<[string, ZoneName]> = [
  ['ECATEPEC', 'Norte'],
  ['COACALCO', 'Norte'],
  ['NEZA', 'Oriente'],
  ['CHALCO', 'Oriente'],
  ['ZONA ROSA', 'Centro'],
  ['TOLUCA', 'Centro'],
  ['ARAGÓN', 'Oriente'],
  ['HUEHUETOCA', 'Norte'],
  ['TLALPAN', 'Centro'],
  ['ATIZAPÁN', 'Norte'],
  ['IXTAPALUCA', 'Oriente'],
  ['OBSERVATORIO', 'Centro'],
  ['CUAUTITLÁN', 'Norte'],
  ['CUAUTITLÁN IZCALLI', 'Norte'],
  ['IZTAPALAPA', 'Oriente'],
  ['HAVRE', 'Centro'],
  ['LOS REYES', 'Oriente'],
  ['TOREO', 'Norte'],
  ['PUEBLA', 'Oriente'],
  ['TLALNEPANTLA', 'Norte'],
  ['MARTÍN CARRERA', 'Norte'],
];

export const INITIAL_EVENTS = [
  'Inducción',
  'Inicio de clases',
  'Semana 2',
  'Semana 3',
];

export const TURNS = [
  'Matutino',
  'Sabatino',
  'Sabatino vespertino',
  'Dominical',
  'Nocturno',
];

export const LEVELS = [
  'Licenciatura Escolarizada',
  'Licenciatura Ejecutiva',
  'Bachillerato',
  'Maestría',
];

export const PROGRAMS = [
  'Derecho',
  'Administración',
  'Pedagogía',
  'Psicología',
  'Contaduría',
  'Informática',
];

export const MONTHS = ['Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export const ADVISORS = [
  'Asesor A',
  'Asesor B',
  'Asesor C',
  'Asesor D',
  'Asesor E',
  'Asesor F',
];

export const BASE_SEED_PERIODS = ['202741', '202745', '202710'];
export const PERIODS = ['202741', '202745', '202710', '202742', '202720'];

export const ACADEMIC_STATUSES: AcademicStatus[] = [
  'Admitido',
  'Validado',
  'Pagado',
  'Baja',
];

export const PV_STATUSES: PostventaStatus[] = [
  'Ilocalizable',
  'No contactado',
  'En riesgo de baja',
  'Seguimiento pendiente',
  'Contactado',
  'Cambio de ciclo',
  'Admitido',
  'Validado',
  'Baja',
];

export const TICKET_STATUSES: TicketStatus[] = [
  'Pendiente',
  'En proceso',
  'Requiere información',
  'Resuelta',
  'Rechazada',
  'Cerrada',
  'Reabierta',
];

export const TICKET_TYPES = [
  'Cambio de turno',
  'Cambio de programa',
  'Cambio de campus',
  'Corrección de datos',
  'Error de inscripción',
  'Problema de matrícula',
  'Otro',
];

export const TICKET_PRIORITIES: TicketPriority[] = ['Normal', 'Alta', 'Crítica'];

export const BANNER_AGENTS = ['Sin asignar', 'Banner A', 'Banner B', 'Banner C'];

export const BENEFITS = [
  'Beca académica 25%',
  'Beca primer ingreso 20%',
  'Convenio empresarial',
  'Sin beneficio',
] as const;

export const DIRECTOR_CAMPUS = 'ECATEPEC';

export const INITIAL_TEAMS: TeamGroup[] = [
  {
    id: 'TEAM-NC',
    name: 'Equipo Norte-Centro',
    leader: 'Líder Sofía Herrera',
    brand: 'UTC Presencial',
  },
  {
    id: 'TEAM-OR',
    name: 'Equipo Oriente',
    leader: 'Líder Carlos Méndez',
    brand: 'UTC Presencial',
  },
];

export const INITIAL_TEAM_USERS: Record<string, TeamAdvisor> = {
  'asesor a': {
    name: 'Asesor A',
    source: 'Asesor A',
    team: 'Equipo Norte-Centro',
    role: 'advisor',
    active: true,
  },
  'asesor b': {
    name: 'Asesor B',
    source: 'Asesor B',
    team: 'Equipo Norte-Centro',
    role: 'advisor',
    active: true,
  },
  'asesor c': {
    name: 'Asesor C',
    source: 'Asesor C',
    team: 'Equipo Norte-Centro',
    role: 'advisor',
    active: true,
  },
  'asesor d': {
    name: 'Asesor D',
    source: 'Asesor D',
    team: 'Equipo Oriente',
    role: 'advisor',
    active: true,
  },
  'asesor e': {
    name: 'Asesor E',
    source: 'Asesor E',
    team: 'Equipo Oriente',
    role: 'advisor',
    active: true,
  },
  'líder sofía herrera': {
    name: 'Líder Sofía Herrera',
    source: 'Líder Sofía Herrera',
    team: 'Equipo Norte-Centro',
    role: 'team_leader',
    active: true,
  },
  'líder carlos méndez': {
    name: 'Líder Carlos Méndez',
    source: 'Líder Carlos Méndez',
    team: 'Equipo Oriente',
    role: 'team_leader',
    active: true,
  },
};

export function createInitialCatalogs(): CatalogStore {
  return {
    brands: [
      { id: 'BRD-UTC', label: 'UTC Presencial', aliases: ['UTC', 'UTC PRESENCIAL'], active: true },
      { id: 'BRD-UTCO', label: 'UTC Online', aliases: ['ONLINE', 'UTC EN LINEA'], active: false },
    ],
    periods: [
      { id: 'PER-202741', label: '202741', aliases: ['2027-41', '2741'], active: true },
      { id: 'PER-202745', label: '202745', aliases: ['2027-45', '2745'], active: true },
      { id: 'PER-202710', label: '202710', aliases: ['2027-10', '2710'], active: true },
      { id: 'PER-202742', label: '202742', aliases: ['2027-42', '2742'], active: true },
      { id: 'PER-202720', label: '202720', aliases: ['2027-20', '2720'], active: true },
    ],
    programs: PROGRAMS.map((p, idx) => ({
      id: `PRG-${String(idx + 1).padStart(2, '0')}`,
      label: p,
      aliases: [p.toUpperCase()],
      active: true,
    })),
    levels: [
      {
        id: 'LVL-01',
        label: 'Licenciatura Escolarizada',
        aliases: ['LIC ESC', 'LICENCIATURA ESC'],
        active: true,
      },
      {
        id: 'LVL-02',
        label: 'Licenciatura Ejecutiva',
        aliases: ['LIC EJEC', 'EJECUTIVA'],
        active: true,
      },
      {
        id: 'LVL-03',
        label: 'Bachillerato',
        aliases: ['BACH', 'PREPA'],
        active: true,
      },
      {
        id: 'LVL-04',
        label: 'Maestría',
        aliases: ['MAESTRIA', 'POSGRADO'],
        active: true,
      },
    ],
    turns: [
      {
        id: 'TRN-MATU',
        label: 'Matutino',
        aliases: ['MATU', 'MATU~ MATUTINO', 'MATU ~ MATUTINO', 'MATUTINO'],
        active: true,
      },
      {
        id: 'TRN-SABA',
        label: 'Sabatino',
        aliases: ['SABA', 'SABA~ SABATINO', 'SABATINO MATUTINO'],
        active: true,
      },
      {
        id: 'TRN-SABV',
        label: 'Sabatino vespertino',
        aliases: ['SABV', 'SABV~ SABATINO VESPERTINO', 'SABATINO VESP'],
        active: true,
      },
      {
        id: 'TRN-DOMI',
        label: 'Dominical',
        aliases: ['DOMI', 'DOMI~ DOMINICAL'],
        active: true,
      },
      {
        id: 'TRN-NOCT',
        label: 'Nocturno',
        aliases: ['NOCT', 'NOCT~ NOCTURNO', 'VESPERTINO'],
        active: true,
      },
    ],
    events: INITIAL_EVENTS.map((ev, idx) => ({
      id: `EVT-${String(idx + 1).padStart(2, '0')}`,
      label: ev,
      aliases: [ev.toUpperCase()],
      active: true,
    })),
  };
}

export const CAMPUS_ALIASES: Record<string, string> = {
  ARAGON: 'ARAGÓN',
  ATIZAPAN: 'ATIZAPÁN',
  CUAUTITLAN: 'CUAUTITLÁN',
  'CUAUTITLAN IZCALLI': 'CUAUTITLÁN IZCALLI',
  'MARTIN CARRERA': 'MARTÍN CARRERA',
  'LOS REYES LA PAZ': 'LOS REYES',
  'UTC ECATEPEC': 'ECATEPEC',
  'UTC PUEBLA': 'PUEBLA',
  'UTC TOREO': 'TOREO',
  'UTC TLALNEPANTLA': 'TLALNEPANTLA',
};

const DATETIME_FORMATTER_MX = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  dateStyle: 'short',
  timeStyle: 'short',
});

const DAY_FORMATTER_MX = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Mexico_City',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function formatDateMX(v: string | Date): string {
  if (!v) return '—';
  const d = v instanceof Date ? v : new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return DATETIME_FORMATTER_MX.format(d);
}

export function formatDayMX(v: string | Date): string {
  if (!v) return '';
  const d = v instanceof Date ? v : new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return DAY_FORMATTER_MX.format(d);
}

function monthAbbrevFromIso(iso: string): string {
  const m = new Date(iso).getUTCMonth();
  const names = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  return names[m] || 'Oct';
}

function createCalendarRules(referenceDate: Date, events: string[]): CalendarRule[] {
  const dayOffset = (n: number) =>
    formatDayMX(new Date(referenceDate.getTime() + n * 86400000));
  const calendarRules: CalendarRule[] = [];
  for (const e of events) {
    for (const turn of TURNS) {
      calendarRules.push({
        id: 'CAL-' + (calendarRules.length + 1),
        event: e,
        period: 'Todos',
        campus: 'Todos',
        turn,
        start: dayOffset(-7),
        end: dayOffset(30),
        state: 'Automático',
      });
    }
  }
  return calendarRules;
}

export function createDefaultCampusModules(referenceDate: Date = new Date()): CampusRolloutConfig {
  const today = formatDayMX(referenceDate);
  return {
    postventa: {
      id: 'postventa',
      label: 'Avance postventa y contacto',
      phaseLabel: 'Etapa 1 · Pre-inicio',
      description: 'Contacto previo por Dirección, conciliación PV vs. Campus y avisos a Postventa.',
      mode: 'scheduled',
      enableFrom: today,
    },
    documents: {
      id: 'documents',
      label: 'Documentos y TyC',
      phaseLabel: 'Etapa 1 · Pre-inicio',
      description: 'Seguimiento de expedientes faltantes, incompletos y aceptación de Términos y Condiciones.',
      mode: 'scheduled',
      enableFrom: today,
    },
    students: {
      id: 'students',
      label: 'Directorio NI / RI',
      phaseLabel: 'Etapa 1 · Pre-inicio',
      description: 'Consulta de base de alumnos, curva acumulada de venta/validación/admisión y padrón RI.',
      mode: 'scheduled',
      enableFrom: today,
    },
    tickets: {
      id: 'tickets',
      label: 'Tickets Banner',
      phaseLabel: 'Etapa 1 · Pre-inicio',
      description: 'Incidencias de matrícula, cambio de turno o programa enviadas al equipo Banner.',
      mode: 'scheduled',
      enableFrom: today,
    },
    attendance: {
      id: 'attendance',
      label: 'Captura de asistencia',
      phaseLabel: 'Etapa 2 · Inicio de clases',
      description: 'Pase de lista individual, carga masiva de matrículas y conciliación Director vs. Biométrico.',
      mode: 'scheduled',
      enableFrom: today,
    },
  };
}

function createGoalsForCampuses(
  campuses: Array<[string, ZoneName]>,
  records: StudentRecord[],
): CampusGoal[] {
  return campuses.map(([campus]) => {
    const niCount = records.filter((r) => !r.recompra && !r.absent && r.campus === campus).length;
    const targetNi = Math.max(niCount + Math.ceil(niCount * 0.14), 40);
    return {
      campus,
      period: 'Todos',
      targetNi,
      targetAdmittedPct: 88,
      targetAttendancePct: 85,
    };
  });
}

function enrichRecordsWithV08Details(
  records: StudentRecord[],
  events: string[],
  pvDemoContact: Record<string, PostventaStatus>,
  referenceDate: Date,
  seedInit = 911,
): void {
  let s = seedInit;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)];
  const nowMs = referenceDate.getTime();

  for (const r of records) {
    const paidDaysAgo = 8 + Math.floor(rnd() * 80); // spread across 90-day operational window
    const paidMs = nowMs - paidDaysAgo * 86400000;
    const paidAt = new Date(paidMs).toISOString();
    const valMs = paidMs + (1 + Math.floor(rnd() * 5)) * 86400000;
    const admMs = valMs + (1 + Math.floor(rnd() * 6)) * 86400000;

    const validatedAt =
      r.status === 'Validado' || r.status === 'Admitido'
        ? new Date(Math.min(nowMs - 3600000, valMs)).toISOString()
        : undefined;
    const admittedAt =
      r.status === 'Admitido'
        ? new Date(Math.min(nowMs - 1800000, admMs)).toISOString()
        : undefined;

    const automationAtt: Record<string, AttendanceValue> = {};
    const attTimestamps: Record<string, { director?: string; bio?: string; automation?: string }> = {};
    for (const ev of events) {
      const cell = r.att[ev] || { director: 'Pendiente', bio: 'Pendiente' };
      const autoRoll = rnd();
      const autoVal: AttendanceValue =
        cell.director === 'Sí'
          ? autoRoll < 0.72
            ? 'Sí'
            : 'Pendiente'
          : autoRoll < 0.14
            ? 'Sí'
            : 'Pendiente';
      automationAtt[ev] = autoVal;
      const evBaseMs = nowMs - (1 + Math.floor(rnd() * 7)) * 86400000;
      attTimestamps[ev] = {
        director: cell.director !== 'Pendiente' ? new Date(evBaseMs + 3600000).toISOString() : undefined,
        bio: cell.bio !== 'Pendiente' ? new Date(evBaseMs).toISOString() : undefined,
        automation: autoVal !== 'Pendiente' ? new Date(evBaseMs + 1800000).toISOString() : undefined,
      };
    }

    const payRoll = rnd();
    const paymentStatus: PaymentStatus =
      r.status === 'Pagado' && payRoll < 0.15
        ? 'Por verificar'
        : payRoll < 0.08
          ? 'Parcial'
          : 'Pagado';

    const curPv = PV_STATUSES.includes(r.status as PostventaStatus)
      ? (r.status as PostventaStatus)
      : pvDemoContact[r.opp] || 'Sin clasificar';

    r.brand = 'UTC Presencial';
    r.enrollmentOrigin = r.recompra ? 'RI' : 'NI';
    r.originId = r.recompra ? `ORI-${r.id}` : undefined;
    r.paidAt = paidAt;
    r.validatedAt = validatedAt;
    r.admittedAt = admittedAt;
    r.paymentStatus = paymentStatus;
    r.benefit = pick(BENEFITS);
    r.automationAtt = automationAtt;
    r.attTimestamps = attTimestamps;
    r.initialPvStatus = r.initialPvStatus || curPv;
    r.pvUpdatedAt = new Date(Math.min(nowMs, paidMs + 2 * 86400000)).toISOString();
    if (curPv === 'Contactado' || curPv === 'Validado' || curPv === 'Admitido') {
      r.contactAt = new Date(Math.min(nowMs, paidMs + 3 * 86400000)).toISOString();
    }
  }
}

function assignDeterministicDirectorContacts(
  records: StudentRecord[],
  pvDemoContact: Record<string, PostventaStatus>,
  referenceDate: Date,
  seedInit: number,
): void {
  let s = seedInit;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const nowMs = referenceDate.getTime();
  let ecatepecSoloPvSeeded = 0;
  let ecatepecSoloDirSeeded = 0;

  for (const r of records) {
    if (r.recompra) {
      r.directorContact = 'Pendiente';
      continue;
    }
    const pv = pvDemoContact[r.opp] || (r.status as PostventaStatus);
    const pvLocated = pv === 'Admitido' || pv === 'Validado' || pv === 'Contactado';
    const pvUnlocated =
      pv === 'Ilocalizable' ||
      pv === 'No contactado' ||
      pv === 'En riesgo de baja' ||
      pv === 'Seguimiento pendiente';
    const roll = rnd();

    let contact: DirectorContactStatus = 'Pendiente';
    if (pvLocated) {
      if (r.campus === DIRECTOR_CAMPUS && ecatepecSoloPvSeeded < 4 && roll < 0.14) {
        contact = 'No localizado';
        ecatepecSoloPvSeeded++;
      } else if (roll < 0.72) {
        contact = 'Localizado';
      } else if (roll < 0.85) {
        contact = 'No localizado';
      } else {
        contact = 'Pendiente';
      }
    } else if (pvUnlocated) {
      if (r.campus === DIRECTOR_CAMPUS && ecatepecSoloDirSeeded < 2 && pv !== 'Ilocalizable') {
        contact = 'Localizado';
        ecatepecSoloDirSeeded++;
      } else if (roll < 0.32) {
        contact = 'Localizado';
      } else if (roll < 0.68) {
        contact = 'No localizado';
      } else {
        contact = 'Pendiente';
      }
    } else {
      contact = roll < 0.4 ? 'Localizado' : roll < 0.65 ? 'No localizado' : 'Pendiente';
    }

    r.directorContact = contact;
    if (contact !== 'Pendiente') {
      const daysBack = 1 + Math.floor(rnd() * 9);
      r.directorContactAt = new Date(nowMs - daysBack * 86400000).toISOString();
    }
  }
}

export function createSeedState(referenceDate: Date = new Date()): AppDataState {
  let seed = 82;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)];

  const campuses: Array<[string, ZoneName]> = INITIAL_CAMPUSES.map(([c, z]) => [c, z]);
  const events = [...INITIAL_EVENTS];
  const records: StudentRecord[] = [];

  // Phase A: First 16 campuses preserve exact PRNG sequence so Ecatepec = 58 NI (54/58 = 93.1%, 48/58 = 82.8%)
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 58 + i * 3; j++) {
      const n = records.length + 1;
      const rStatus = rnd();
      const status: AcademicStatus =
        rStatus < 0.78
          ? 'Admitido'
          : rnd() < 0.65
            ? 'Validado'
            : rnd() < 0.18
              ? 'Baja'
              : 'Pagado';

      const att: Record<string, EventAttendance> = {};
      events.forEach((e, k) => {
        const r = rnd();
        const r2 = rnd();
        const d =
          r < 0.76 - i * 0.008 - k * 0.025
            ? 'Sí'
            : r < 0.87
              ? 'No'
              : 'Pendiente';
        att[e] = {
          director: d,
          bio: r2 < 0.67 ? (d === 'No' && rnd() < 0.6 ? 'No' : 'Sí') : 'Pendiente',
        };
      });

      records.push({
        id: 'UTC' + String(n).padStart(6, '0'),
        opp: '006' + String(n).padStart(15, '0'),
        name: 'Alumno demo ' + String(n).padStart(4, '0'),
        campus: campuses[i][0],
        zone: campuses[i][1],
        turn: pick(TURNS),
        level: pick(LEVELS),
        program: pick(PROGRAMS),
        period: pick(BASE_SEED_PERIODS),
        status,
        month: pick(MONTHS),
        advisor: pick(ADVISORS),
        att,
        absent: false,
        recompra: false,
        docStatus: 'Completos',
        termsAccepted: true,
        cutVersion: 0,
      });
    }
  }

  // Deterministic Recompra (RI) for first 16 campuses (isolated PRNG)
  let riSeed = 409;
  const riRnd = () => {
    riSeed = (riSeed * 16807) % 2147483647;
    return riSeed / 2147483647;
  };
  const riPick = <T,>(arr: readonly T[]): T => arr[Math.floor(riRnd() * arr.length)];
  const riRecords: StudentRecord[] = [];
  for (let i = 0; i < 16; i++) {
    const riCountForCampus = i === 0 ? 6 : 4 + (i % 4);
    for (let j = 0; j < riCountForCampus; j++) {
      const seq = riRecords.length + 1;
      const numId = 5000 + seq;
      const att: Record<string, EventAttendance> = {};
      for (const e of events) {
        att[e] = { director: 'Pendiente', bio: 'Pendiente' };
      }
      riRecords.push({
        id: 'UTC' + String(numId).padStart(6, '0'),
        opp: '006' + String(numId).padStart(15, '0'),
        name: 'Alumno demo RI ' + String(seq).padStart(4, '0'),
        campus: campuses[i][0],
        zone: campuses[i][1],
        turn: riPick(TURNS),
        level: riPick(LEVELS),
        program: riPick(PROGRAMS),
        period: riPick(BASE_SEED_PERIODS),
        status: riPick(['Admitido', 'Validado', 'Pagado'] as const),
        month: riPick(MONTHS),
        advisor: riPick(ADVISORS),
        att,
        absent: false,
        recompra: true,
        docStatus: 'Completos',
        termsAccepted: true,
        cutVersion: 0,
      });
    }
  }
  records.push(...riRecords);

  // Assign docStatus & termsAccepted for original records using exact original PRNG (keeps Ecatepec 18 pending / 6 faltantes!)
  let docSeed = 733;
  const docRnd = () => {
    docSeed = (docSeed * 16807) % 2147483647;
    return docSeed / 2147483647;
  };
  for (const r of records) {
    const dRoll = docRnd();
    const tRoll = docRnd();
    let docStatus: DocumentStatus;
    let termsAccepted: boolean;
    if (r.status === 'Admitido') {
      docStatus = dRoll < 0.74 ? 'Completos' : dRoll < 0.93 ? 'Incompletos' : 'Faltantes';
      termsAccepted = tRoll < 0.9;
    } else if (r.status === 'Validado') {
      docStatus = dRoll < 0.48 ? 'Completos' : dRoll < 0.85 ? 'Incompletos' : 'Faltantes';
      termsAccepted = tRoll < 0.76;
    } else if (r.status === 'Pagado') {
      docStatus = dRoll < 0.16 ? 'Completos' : dRoll < 0.62 ? 'Incompletos' : 'Faltantes';
      termsAccepted = tRoll < 0.52;
    } else {
      docStatus = dRoll < 0.22 ? 'Completos' : dRoll < 0.54 ? 'Incompletos' : 'Faltantes';
      termsAccepted = tRoll < 0.44;
    }
    r.docStatus = docStatus;
    r.termsAccepted = termsAccepted;
  }

  // Phase B: Add the 5 missing historical campuses (indices 16..20) with isolated PRNG & new periods 202742/202720
  let extraSeed = 1337;
  const extraRnd = () => {
    extraSeed = (extraSeed * 16807) % 2147483647;
    return extraSeed / 2147483647;
  };
  const extraPick = <T,>(arr: readonly T[]): T => arr[Math.floor(extraRnd() * arr.length)];
  let extraSeq = 2000;
  for (let i = 16; i < campuses.length; i++) {
    const countForCampus = 48 + (i - 16) * 6;
    for (let j = 0; j < countForCampus; j++) {
      const n = ++extraSeq;
      const rStatus = extraRnd();
      const status: AcademicStatus =
        rStatus < 0.76
          ? 'Admitido'
          : extraRnd() < 0.65
            ? 'Validado'
            : extraRnd() < 0.16
              ? 'Baja'
              : 'Pagado';
      const att: Record<string, EventAttendance> = {};
      events.forEach((e, k) => {
        const r = extraRnd();
        const r2 = extraRnd();
        const d: AttendanceValue =
          r < 0.74 - k * 0.025 ? 'Sí' : r < 0.87 ? 'No' : 'Pendiente';
        att[e] = {
          director: d,
          bio: r2 < 0.68 ? (d === 'No' && extraRnd() < 0.6 ? 'No' : 'Sí') : 'Pendiente',
        };
      });
      const dRoll = extraRnd();
      const tRoll = extraRnd();
      records.push({
        id: 'UTC' + String(n).padStart(6, '0'),
        opp: '006' + String(n).padStart(15, '0'),
        name: 'Alumno demo ' + String(n).padStart(4, '0'),
        campus: campuses[i][0],
        zone: campuses[i][1],
        turn: extraPick(TURNS),
        level: extraPick(LEVELS),
        program: extraPick(PROGRAMS),
        period: extraPick(PERIODS),
        status,
        month: extraPick(MONTHS),
        advisor: extraPick(ADVISORS),
        att,
        absent: false,
        recompra: false,
        docStatus: dRoll < 0.66 ? 'Completos' : dRoll < 0.9 ? 'Incompletos' : 'Faltantes',
        termsAccepted: tRoll < 0.84,
        cutVersion: 0,
      });
    }
    // 4 RI records per newly added campus
    for (let j = 0; j < 4; j++) {
      const seq = riRecords.length + 1 + (i - 16) * 4 + j;
      const numId = 5500 + seq;
      const att: Record<string, EventAttendance> = {};
      for (const e of events) att[e] = { director: 'Pendiente', bio: 'Pendiente' };
      records.push({
        id: 'UTC' + String(numId).padStart(6, '0'),
        opp: '006' + String(numId).padStart(15, '0'),
        name: 'Alumno demo RI ' + String(seq).padStart(4, '0'),
        campus: campuses[i][0],
        zone: campuses[i][1],
        turn: extraPick(TURNS),
        level: extraPick(LEVELS),
        program: extraPick(PROGRAMS),
        period: extraPick(PERIODS),
        status: extraPick(['Admitido', 'Validado', 'Pagado'] as const),
        month: extraPick(MONTHS),
        advisor: extraPick(ADVISORS),
        att,
        absent: false,
        recompra: true,
        docStatus: 'Completos',
        termsAccepted: true,
        cutVersion: 0,
      });
    }
  }

  // Postventa contact classification for non-academic-classified NI records (Pagado)
  const pvDemoContact: Record<string, PostventaStatus> = {};
  const pvCampusSequence = new Map<string, number>();
  for (const r of records) {
    if (r.recompra) continue;
    const n = pvCampusSequence.get(r.campus) || 0;
    if (!PV_STATUSES.includes(r.status as PostventaStatus)) {
      pvDemoContact[r.opp] = PV_STATUSES[n % 6];
      pvCampusSequence.set(r.campus, n + 1);
    }
  }

  // Ensure the Ecatepec practice case (first Ilocalizable in ECATEPEC) is cleanly set up for the 3-minute walkthrough:
  // Active advisor in Equipo Norte-Centro ('Asesor A'), positive biometric mark on 'Inicio de clases' so
  // "Asistió y requiere seguimiento" immediately lights up while Director can confirm 'Sí' and notify Postventa!
  const practiceStudent = records.find(
    (r) =>
      !r.recompra &&
      r.campus === DIRECTOR_CAMPUS &&
      pvDemoContact[r.opp] === 'Ilocalizable',
  );
  if (practiceStudent) {
    practiceStudent.advisor = 'Asesor A';
    practiceStudent.att['Inicio de clases'] = {
      director: 'Pendiente',
      bio: 'Sí',
    };
  }

  // Enrich all records with full 360° dates, benefits, automation attendance, timestamps, and cohort baseline
  enrichRecordsWithV08Details(records, events, pvDemoContact, referenceDate, 911);
  assignDeterministicDirectorContacts(records, pvDemoContact, referenceDate, 1777);

  // Seed traceable Supervisor Cohort Recovery examples on non-Ecatepec campuses so the Cohort Funnel has real data
  // (Leaving Ecatepec's 58 NI records and practice case completely untouched!)
  const teamTasks: Record<string, TeamTask> = {};
  const otherCampusesAdmitted = records
    .filter(
      (r) =>
        !r.recompra &&
        r.campus !== DIRECTOR_CAMPUS &&
        r.status === 'Admitido' &&
        r.att['Inicio de clases']?.director === 'Sí',
    )
    .slice(0, 12);

  const otherCampusesPagado = records
    .filter(
      (r) =>
        !r.recompra &&
        r.campus !== DIRECTOR_CAMPUS &&
        pvDemoContact[r.opp] === 'Ilocalizable',
    )
    .slice(0, 8);

  let taskSeedSeq = 1;
  otherCampusesAdmitted.forEach((r, idx) => {
    const noticeMs = referenceDate.getTime() - (12 + idx) * 86400000;
    const contactMs = noticeMs + 18 * 3600000;
    const closeMs = contactMs + 10 * 3600000;
    const admMs = contactMs + 28 * 3600000;
    r.initialPvStatus = 'Ilocalizable';
    r.contactAt = new Date(contactMs).toISOString();
    r.admittedAt = new Date(admMs).toISOString();
    r.pvUpdatedAt = new Date(contactMs).toISOString();
    const owner = INITIAL_TEAM_USERS[r.advisor.toLowerCase()] ? r.advisor : 'Asesor A';
    const isSeedClosed = idx < 6;
    const closedBy = idx % 2 === 0 ? `Director ${r.campus}` : owner;
    const closeReason =
      idx % 2 === 0
        ? 'Confirmado en plantel y cerrado por Dirección.'
        : 'Seguimiento concluido y cerrado por Postventa.';
    teamTasks[r.opp] = {
      opp: r.opp,
      folio: `PV-000${String(taskSeedSeq++).padStart(2, '0')}`,
      student: r.id,
      name: r.name,
      campus: r.campus,
      owner,
      routingSource: r.advisor,
      state: isSeedClosed ? 'Cerrada' : 'Resuelta',
      revision: 0,
      deliveryConfirmed: true,
      deliveryMode: 'remote',
      ...(isSeedClosed
        ? {
            closedAt: new Date(closeMs).toISOString(),
            closedBy,
            closeReason,
            closedCount: 1,
          }
        : {}),
      history: [
        {
          kind: 'Aviso desde campus',
          text: 'Alumno detectado en clase con estatus Ilocalizable. Se solicita contacto inmediato.',
          actor: `Director ${r.campus}`,
          at: new Date(noticeMs).toISOString(),
        },
        {
          kind: 'Respuesta a campus',
          text: 'Contacto confirmado con el alumno y seguimiento completado hasta admisión.',
          actor: owner,
          at: new Date(contactMs).toISOString(),
        },
        ...(isSeedClosed
          ? [
              {
                kind: 'Cierre de aviso',
                text: closeReason,
                internal: false,
                actor: closedBy,
                at: new Date(closeMs).toISOString(),
              },
            ]
          : []),
      ],
    };
  });

  // 4 active notices from other campuses (received notice, pending contact/recovery)
  otherCampusesPagado.slice(0, 4).forEach((r, idx) => {
    const noticeMs = referenceDate.getTime() - (2 + idx) * 86400000;
    r.initialPvStatus = 'Ilocalizable';
    r.att['Inicio de clases'] = { director: 'Sí', bio: 'Sí' };
    if (r.attTimestamps?.['Inicio de clases']) {
      r.attTimestamps['Inicio de clases'].director = new Date(noticeMs - 3600000).toISOString();
    }
    const owner = INITIAL_TEAM_USERS[r.advisor.toLowerCase()] ? r.advisor : '';
    teamTasks[r.opp] = {
      opp: r.opp,
      folio: `PV-000${String(taskSeedSeq++).padStart(2, '0')}`,
      student: r.id,
      name: r.name,
      campus: r.campus,
      owner,
      routingSource: r.advisor,
      state: idx % 2 === 0 ? 'Pendiente' : 'En gestión',
      revision: 0,
      deliveryConfirmed: true,
      deliveryMode: 'remote',
      history: [
        {
          kind: 'Aviso desde campus',
          text: 'Alumno asistió a Inicio de clases pero aparece como Ilocalizable.',
          actor: `Director ${r.campus}`,
          at: new Date(noticeMs).toISOString(),
        },
      ],
    };
  });

  // Initial 3 base tickets (now keyed with both student matrícula and opp!)
  const baseTickets: Array<{
    id: string;
    student: string;
    opp: string;
    campus: string;
    type: string;
    status: TicketStatus;
    note: string;
  }> = [
    {
      id: 'UTC-001',
      student: records[0].id,
      opp: records[0].opp,
      campus: 'ECATEPEC',
      type: 'Cambio de turno',
      status: 'Pendiente',
      note: 'Solicitud de ejemplo',
    },
    {
      id: 'UTC-002',
      student: records[2].id,
      opp: records[2].opp,
      campus: 'ECATEPEC',
      type: 'Corrección de datos',
      status: 'En proceso',
      note: 'Caso ficticio',
    },
    {
      id: 'UTC-003',
      student: records[90].id,
      opp: records[90].opp,
      campus: 'COACALCO',
      type: 'Cambio de programa',
      status: 'Resuelta',
      note: 'Caso ficticio',
    },
  ];

  const tickets: Ticket[] = baseTickets.map((bt, i) => {
    const createdAt = new Date(
      referenceDate.getTime() - (i === 2 ? 29 : 4 + i * 3) * 3600000,
    ).toISOString();
    const dateStr = formatDateMX(createdAt);
    const thread = [
      {
        who: 'Director ' + bt.campus,
        date: dateStr,
        text: bt.note,
        action: 'Solicitud creada',
      },
    ];
    let response = '';
    if (bt.status === 'En proceso') {
      thread.push({
        who: 'Equipo Banner',
        date: dateStr,
        text: 'Estamos revisando el expediente y el ajuste solicitado.',
        action: 'En proceso',
      });
      response = 'Estamos revisando el expediente.';
    }
    if (bt.status === 'Resuelta') {
      thread.push({
        who: 'Equipo Banner',
        date: dateStr,
        text: 'Cambio aplicado en Banner. Favor de validar.',
        action: 'Resuelta',
      });
      response = 'Cambio aplicado en Banner. Favor de validar.';
    }

    return {
      id: bt.id,
      student: bt.student,
      opp: bt.opp,
      campus: bt.campus,
      type: bt.type,
      status: bt.status,
      note: bt.note,
      priority: 'Normal',
      owner: 'Equipo Banner',
      assignee: bt.status === 'Pendiente' ? 'Sin asignar' : 'Banner A',
      date: dateStr,
      createdAt,
      updatedAt: createdAt,
      response,
      thread,
      transitions:
        bt.status === 'Pendiente'
          ? [{ at: createdAt, status: 'Pendiente' }]
          : [
              { at: createdAt, status: 'Pendiente' },
              { at: createdAt, status: bt.status },
            ],
      seedTiming: true,
    };
  });

  const comments = [
    'Pendiente de revisar documentación y validar el registro.',
    'Se está revisando el movimiento en Banner.',
    'Favor de enviar evidencia del horario autorizado.',
    'Ajuste aplicado; validar en el sistema.',
    'No procede: falta autorización del cambio.',
    'Plantel confirmó que el ajuste se refleja correctamente.',
    'El plantel reporta que el ajuste todavía no se refleja.',
  ];

  const statusPool: TicketStatus[] = [
    'Pendiente',
    'Pendiente',
    'En proceso',
    'En proceso',
    'Requiere información',
    'Resuelta',
    'Resuelta',
    'Cerrada',
    'Rechazada',
    'Reabierta',
  ];

  let ticketSeq = tickets.length;
  for (let i = 0; i < 69; i++) {
    const c = campuses[Math.floor(Math.pow(rnd(), 1.7) * 16)][0];
    const campusStudents = records.filter((r) => !r.recompra && r.campus === c);
    const r = pick(campusStudents);
    const type = pick(TICKET_TYPES);
    const status = pick(statusPool);
    const createdMs = referenceDate.getTime() - (1 + Math.floor(rnd() * 180)) * 3600000;
    const createdAt = new Date(createdMs).toISOString();
    const updatedAt = new Date(
      createdMs + Math.min(referenceDate.getTime() - createdMs, Math.floor(rnd() * 48) * 3600000),
    ).toISOString();
    const note = 'Solicito revisión de ' + type.toLowerCase() + ' para el alumno indicado.';
    const rawResponse =
      status === 'Pendiente' ? '' : comments[TICKET_STATUSES.indexOf(status)];
    const priority = pick(['Normal', 'Normal', 'Alta', 'Crítica'] as const);

    const thread = [
      {
        who: 'Director ' + c,
        date: formatDateMX(createdAt),
        text: note,
        action: 'Solicitud creada',
      },
    ];
    let response = rawResponse;
    if (rawResponse) {
      thread.push({
        who: status === 'Cerrada' || status === 'Reabierta' ? 'Director ' + c : 'Equipo Banner',
        date: formatDateMX(updatedAt),
        text: rawResponse,
        action: status,
      });
    }
    if (status === 'Cerrada' || status === 'Reabierta') {
      response = 'Ajuste aplicado; validar en el sistema.';
      thread.splice(1, 0, {
        who: 'Equipo Banner',
        date: formatDateMX(updatedAt),
        text: response,
        action: 'Resuelta',
      });
    }

    tickets.push({
      id: 'UTC-' + String(++ticketSeq).padStart(3, '0'),
      student: r.id,
      opp: r.opp,
      campus: c,
      type,
      status,
      note,
      priority,
      owner: 'Equipo Banner',
      assignee: status === 'Pendiente' ? 'Sin asignar' : pick(BANNER_AGENTS.slice(1)),
      date: formatDateMX(createdAt),
      createdAt,
      updatedAt,
      response,
      thread,
      transitions:
        status === 'Pendiente'
          ? [{ at: createdAt, status: 'Pendiente' }]
          : [
              { at: createdAt, status: 'Pendiente' },
              { at: updatedAt, status },
            ],
      seedTiming: true,
    });
  }

  for (let i = 0; i < 3; i++) {
    tickets[i].assignee =
      tickets[i].status === 'Pendiente' ? 'Sin asignar' : pick(BANNER_AGENTS.slice(1));
  }

  const calendarRules = createCalendarRules(referenceDate, events);
  const campusModules = createDefaultCampusModules(referenceDate);

  const initialEv = 'Inicio de clases';
  const activeRecords = records.filter((r) => !r.absent && !r.recompra);
  const firstSnapshot = {
    base: activeRecords.length,
    admitted: activeRecords.filter((r) => r.status === 'Admitido').length,
    validated: activeRecords.filter((r) => r.status === 'Validado').length,
    attendance: activeRecords.filter((r) => r.att[initialEv]?.director === 'Sí').length,
    event: initialEv,
  };

  return {
    campuses,
    events,
    records,
    pvDemoContact,
    logs: [],
    batches: [],
    tickets,
    ticketSeq,
    users: [
      {
        email: 'director.ecatepec@ejemplo.test',
        name: 'Director Ecatepec',
        campus: 'ECATEPEC',
        role: 'director',
        active: true,
      },
      {
        email: 'director.coacalco@ejemplo.test',
        name: 'Director Coacalco',
        campus: 'COACALCO',
        role: 'director',
        active: true,
      },
      {
        email: 'director.neza@ejemplo.test',
        name: 'Director Neza',
        campus: 'NEZA',
        role: 'director',
        active: false,
      },
      {
        email: 'lider.norte@ejemplo.test',
        name: 'Líder Sofía Herrera',
        campus: 'Todos',
        role: 'team_leader',
        active: true,
      },
    ],
    calendarRules,
    campusModules,
    cutHistory: [],
    firstSnapshot,
    firstSnapshotDate: referenceDate.toISOString(),
    fieldChanges: [],
    notesByOpp: {},
    officialSource: 'director',
    lastImport: null,
    teamTasks,
    teamUsers: { ...INITIAL_TEAM_USERS },
    teams: INITIAL_TEAMS.map((t) => ({ ...t })),
    catalogs: createInitialCatalogs(),
    goals: createGoalsForCampuses(campuses, records),
    datasetMode: 'pilot',
    stagedCuts: {},
  };
}

/**
 * Reproducible 90-day / 15,000-record operational-scale dataset generator (V0.8 item 8).
 * Includes all 21 campuses, all 5 periods (incl. 202742 & 202720), intentional multi-opportunity
 * matrículas (same matrícula, different 18-char opp), full lifecycle dates, and traceable cohort recovery.
 */
export function createScale90DayState(
  totalRecords = 15000,
  referenceDate: Date = new Date(),
): AppDataState {
  let seed = 202708;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)];

  const campuses: Array<[string, ZoneName]> = INITIAL_CAMPUSES.map(([c, z]) => [c, z]);
  const events = [...INITIAL_EVENTS];
  const records: StudentRecord[] = [];
  const pvDemoContact: Record<string, PostventaStatus> = {};
  const teamTasks: Record<string, TeamTask> = {};
  const nowMs = referenceDate.getTime();

  const riRatio = 0.08; // ~1,200 RI + ~13,800 NI = 15,000 total
  let taskSeq = 1;

  for (let i = 0; i < totalRecords; i++) {
    const n = i + 1;
    const campusIdx = i % campuses.length;
    const [campus, zone] = campuses[campusIdx];
    const recompra = rnd() < riRatio;
    const rStatus = rnd();
    const status: AcademicStatus =
      rStatus < 0.75
        ? 'Admitido'
        : rStatus < 0.87
          ? 'Validado'
          : rStatus < 0.96
            ? 'Pagado'
            : 'Baja';

    const paidDaysAgo = Math.floor(rnd() * 90);
    const paidMs = nowMs - paidDaysAgo * 86400000;
    const paidAt = new Date(paidMs).toISOString();
    const valMs = paidMs + (1 + Math.floor(rnd() * 5)) * 86400000;
    const admMs = valMs + (1 + Math.floor(rnd() * 6)) * 86400000;

    // 1.5% of records intentionally share a matrícula with an earlier opportunity (second enrollment/period)
    const shareMatricula = i > 50 && i % 67 === 0;
    const matricula = shareMatricula
      ? records[i - 40].id
      : 'UTC' + String(100000 + n).padStart(6, '0');
    const opp = '006S90' + String(n).padStart(12, '0');

    const att: Record<string, EventAttendance> = {};
    const automationAtt: Record<string, AttendanceValue> = {};
    const attTimestamps: Record<string, { director?: string; bio?: string; automation?: string }> = {};
    events.forEach((e, k) => {
      const r1 = rnd();
      const r2 = rnd();
      const d: AttendanceValue = recompra
        ? 'Pendiente'
        : r1 < 0.74 - k * 0.03
          ? 'Sí'
          : r1 < 0.86
            ? 'No'
            : 'Pendiente';
      const b: AttendanceValue = recompra
        ? 'Pendiente'
        : r2 < 0.68
          ? d === 'No' && rnd() < 0.55
            ? 'No'
            : 'Sí'
          : 'Pendiente';
      const a: AttendanceValue = recompra ? 'Pendiente' : r2 < 0.52 ? 'Sí' : 'Pendiente';
      att[e] = { director: d, bio: b };
      automationAtt[e] = a;
      const evMs = Math.min(nowMs, paidMs + (6 + k * 7) * 86400000);
      attTimestamps[e] = {
        director: d !== 'Pendiente' ? new Date(evMs).toISOString() : undefined,
        bio: b !== 'Pendiente' ? new Date(evMs - 1800000).toISOString() : undefined,
        automation: a !== 'Pendiente' ? new Date(evMs + 900000).toISOString() : undefined,
      };
    });

    const dRoll = rnd();
    const docStatus: DocumentStatus =
      status === 'Admitido'
        ? dRoll < 0.74
          ? 'Completos'
          : dRoll < 0.93
            ? 'Incompletos'
            : 'Faltantes'
        : dRoll < 0.4
          ? 'Completos'
          : dRoll < 0.78
            ? 'Incompletos'
            : 'Faltantes';
    const termsAccepted = status === 'Admitido' ? rnd() < 0.9 : rnd() < 0.68;
    const advisor = pick(ADVISORS);

    let initialPvStatus: PostventaStatus = status as PostventaStatus;
    let contactAt: string | undefined;

    if (!recompra && status === 'Pagado') {
      const pv = PV_STATUSES[i % 6];
      pvDemoContact[opp] = pv;
      initialPvStatus = pv;
    } else if (!recompra && status === 'Admitido' && i % 43 === 0 && taskSeq <= 160) {
      // Traceable recovered cohort (started Ilocalizable -> campus notice -> contact -> admitted w/ attendance)
      initialPvStatus = 'Ilocalizable';
      const noticeMs = paidMs + 2 * 86400000;
      contactAt = new Date(Math.min(nowMs - 3600000, noticeMs + 86400000)).toISOString();
      const owner = INITIAL_TEAM_USERS[advisor.toLowerCase()] ? advisor : 'Asesor A';
      teamTasks[opp] = {
        opp,
        folio: 'PV-' + String(taskSeq++).padStart(5, '0'),
        student: matricula,
        name: `Alumno 90d ${String(n).padStart(5, '0')}`,
        campus,
        owner,
        routingSource: advisor,
        state: 'Resuelta',
        revision: 0,
        deliveryConfirmed: true,
        deliveryMode: 'remote',
        history: [
          {
            kind: 'Aviso desde campus',
            text: 'Alumno detectado en clase con estatus Ilocalizable.',
            actor: `Director ${campus}`,
            at: new Date(noticeMs).toISOString(),
          },
          {
            kind: 'Respuesta a campus',
            text: 'Contacto confirmado y expediente completado.',
            actor: owner,
            at: contactAt,
          },
        ],
      };
    }

    records.push({
      id: matricula,
      opp,
      name: `Alumno 90d ${String(n).padStart(5, '0')}`,
      campus,
      zone,
      turn: pick(TURNS),
      level: pick(LEVELS),
      program: pick(PROGRAMS),
      period: pick(PERIODS),
      status,
      month: monthAbbrevFromIso(paidAt),
      advisor,
      att,
      absent: false,
      recompra,
      docStatus,
      termsAccepted,
      cutVersion: 'BASE-90D',
      brand: 'UTC Presencial',
      enrollmentOrigin: recompra ? 'RI' : 'NI',
      originId: recompra ? `ORI-${matricula}` : undefined,
      paidAt,
      validatedAt:
        status === 'Validado' || status === 'Admitido'
          ? new Date(Math.min(nowMs - 3600000, valMs)).toISOString()
          : undefined,
      admittedAt:
        status === 'Admitido'
          ? new Date(Math.min(nowMs - 1800000, admMs)).toISOString()
          : undefined,
      paymentStatus: status === 'Pagado' && rnd() < 0.15 ? 'Por verificar' : 'Pagado',
      benefit: pick(BENEFITS),
      automationAtt,
      attTimestamps,
      contactAt,
      initialPvStatus,
      pvUpdatedAt: contactAt || paidAt,
    });
  }

  // Ensure Ecatepec has a clear practice case in 90d mode too
  const ecaPractice = records.find(
    (r) => !r.recompra && r.campus === DIRECTOR_CAMPUS && pvDemoContact[r.opp] === 'Ilocalizable',
  );
  if (ecaPractice) {
    ecaPractice.advisor = 'Asesor A';
    ecaPractice.att['Inicio de clases'] = { director: 'Pendiente', bio: 'Sí' };
  }

  assignDeterministicDirectorContacts(records, pvDemoContact, referenceDate, 2777);
  const baseSeed = createSeedState(referenceDate);
  const activeNi = records.filter((r) => !r.absent && !r.recompra);
  const initialEv = 'Inicio de clases';

  return {
    ...baseSeed,
    records,
    pvDemoContact,
    teamTasks,
    goals: createGoalsForCampuses(campuses, records),
    firstSnapshot: {
      base: activeNi.length,
      admitted: activeNi.filter((r) => r.status === 'Admitido').length,
      validated: activeNi.filter((r) => r.status === 'Validado').length,
      attendance: activeNi.filter((r) => r.att[initialEv]?.director === 'Sí').length,
      event: initialEv,
    },
    firstSnapshotDate: new Date(nowMs - 89 * 86400000).toISOString(),
    datasetMode: 'scale90d',
    stagedCuts: {},
  };
}
