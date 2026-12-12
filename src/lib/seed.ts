import type {
  AcademicStatus,
  AppDataState,
  CalendarRule,
  DocumentStatus,
  EventAttendance,
  PostventaStatus,
  StudentRecord,
  Ticket,
  TicketPriority,
  TicketStatus,
  ZoneName,
} from './types.ts';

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

export const PERIODS = ['202741', '202745', '202710'];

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

export const DIRECTOR_CAMPUS = 'ECATEPEC';

export function formatDateMX(v: string | Date): string {
  return new Date(v).toLocaleString('es-MX', {
    timeZone: 'America/Mexico_City',
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export function formatDayMX(v: string | Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(v));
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

  for (let i = 0; i < campuses.length; i++) {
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
        period: pick(PERIODS),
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

  // Deterministic Recompra (RI) sample records — visibility only, never counted in NI operations
  let riSeed = 409;
  const riRnd = () => {
    riSeed = (riSeed * 16807) % 2147483647;
    return riSeed / 2147483647;
  };
  const riPick = <T,>(arr: readonly T[]): T => arr[Math.floor(riRnd() * arr.length)];
  const riRecords: StudentRecord[] = [];
  for (let i = 0; i < campuses.length; i++) {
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
        period: riPick(PERIODS),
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

  // Deterministic document status & Terms/Conditions assignment (isolated PRNG preserves attendance/ticket seed)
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

  // Initial 3 base tickets
  const baseTickets: Array<{
    id: string;
    student: string;
    campus: string;
    type: string;
    status: TicketStatus;
    note: string;
  }> = [
    {
      id: 'UTC-001',
      student: records[0].id,
      campus: 'ECATEPEC',
      type: 'Cambio de turno',
      status: 'Pendiente',
      note: 'Solicitud de ejemplo',
    },
    {
      id: 'UTC-002',
      student: records[2].id,
      campus: 'ECATEPEC',
      type: 'Corrección de datos',
      status: 'En proceso',
      note: 'Caso ficticio',
    },
    {
      id: 'UTC-003',
      student: records[90].id,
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
    const c = campuses[Math.floor(Math.pow(rnd(), 1.7) * campuses.length)][0];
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

  // Re-assign deterministic assignees for first 3 tickets just like V0.7
  for (let i = 0; i < 3; i++) {
    tickets[i].assignee =
      tickets[i].status === 'Pendiente' ? 'Sin asignar' : pick(BANNER_AGENTS.slice(1));
  }

  // Calendar rules: open windows (-7d to +30d) for all 4 events x 5 turns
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
        active: true,
      },
      {
        email: 'director.coacalco@ejemplo.test',
        name: 'Director Coacalco',
        campus: 'COACALCO',
        active: true,
      },
      {
        email: 'director.neza@ejemplo.test',
        name: 'Director Neza',
        campus: 'NEZA',
        active: false,
      },
    ],
    calendarRules,
    cutHistory: [],
    firstSnapshot,
    firstSnapshotDate: referenceDate.toISOString(),
    fieldChanges: [],
    notesByOpp: {},
    officialSource: 'director',
    lastImport: null,
    teamTasks: {},
    teamUsers: {},
  };
}
