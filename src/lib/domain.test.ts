import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advisorFor,
  applyRoomEvent,
  buildCutCommitPayload,
  buildReverseCutPayload,
  compareAttendance,
  computeDocumentSummary,
  computeNavBadges,
  csvEncode,
  csvParse,
  EMPTY_FILTERS,
  formatRecompraLabel,
  formatTermsAcceptedLabel,
  getAttendanceVal,
  getFilteredRecompraRecords,
  getFilteredRecords,
  getPvStatus,
  IMPORT_FIELDS,
  isEligibleForCapture,
  isPageAllowed,
  isValidDocumentStatusInput,
  isValidRecompraInput,
  isValidTermsAcceptedInput,
  parseDocumentStatus,
  parseRecompraFlag,
  parseTermsAccepted,
  scheduleFor,
  scheduleStatus,
  summarizeCampusEventWindow,
  ticketResponsibility,
  validateCutData,
} from './domain.ts';
import { InMemoryRoomStore, isValidRoomPayload } from './roomStore.ts';
import { createSeedState } from './seed.ts';

test('deterministic seed generates 16 campuses, 1288 NI students + RI recompra students, 72 NI tickets, and 20 calendar rules', () => {
  const fixedDate = new Date('2026-12-10T12:00:00Z');
  const s1 = createSeedState(fixedDate);
  const s2 = createSeedState(fixedDate);

  const niRecords = s1.records.filter((r) => !r.recompra);
  const riRecords = s1.records.filter((r) => r.recompra);
  const riIds = new Set(riRecords.map((r) => r.id));

  assert.equal(s1.campuses.length, 16);
  assert.equal(niRecords.length, 1288);
  assert.ok(riRecords.length >= 64);
  assert.equal(riRecords.filter((r) => r.campus === 'ECATEPEC').length, 6);
  assert.equal(s1.firstSnapshot.base, 1288);
  assert.equal(s1.tickets.length, 72);
  assert.ok(s1.tickets.every((t) => !riIds.has(t.student)));
  assert.equal(s1.calendarRules.length, 20);
  assert.equal(s1.records[0].id, 'UTC000001');
  assert.equal(s1.records[0].campus, 'ECATEPEC');
  assert.equal(s1.records[0].recompra, false);
  assert.equal(s1.records[0].status, s2.records[0].status);
  assert.deepEqual(s1.records[42].att, s2.records[42].att);
});

test('attendance comparison and consolidated rule handle all combinations', () => {
  const state = createSeedState(new Date('2026-12-10T12:00:00Z'));
  const r = structuredClone(state.records[0]);

  r.att['Inicio de clases'] = { director: 'Sí', bio: 'Sí' };
  assert.equal(compareAttendance(r, 'Inicio de clases'), 'Coincide');
  assert.equal(getAttendanceVal(r, 'Inicio de clases', 'consolidada'), 'Sí');

  r.att['Inicio de clases'] = { director: 'Sí', bio: 'No' };
  assert.equal(compareAttendance(r, 'Inicio de clases'), 'Diferencia');
  assert.equal(getAttendanceVal(r, 'Inicio de clases', 'consolidada'), 'Sí');

  r.att['Inicio de clases'] = { director: 'No', bio: 'No' };
  assert.equal(compareAttendance(r, 'Inicio de clases'), 'Coincide');
  assert.equal(getAttendanceVal(r, 'Inicio de clases', 'consolidada'), 'No');

  r.att['Inicio de clases'] = { director: 'Pendiente', bio: 'Sí' };
  assert.equal(compareAttendance(r, 'Inicio de clases'), 'Falta director');
  assert.equal(getAttendanceVal(r, 'Inicio de clases', 'consolidada'), 'Sí');

  r.att['Inicio de clases'] = { director: 'No', bio: 'Pendiente' };
  assert.equal(compareAttendance(r, 'Inicio de clases'), 'Falta biométrico');
  assert.equal(getAttendanceVal(r, 'Inicio de clases', 'consolidada'), 'Pendiente');

  r.att['Inicio de clases'] = { director: 'Pendiente', bio: 'Pendiente' };
  assert.equal(compareAttendance(r, 'Inicio de clases'), 'Pendiente');
});

test('calendar schedule precedence prioritizes specific campus/period/turn and enforces director vs admin eligibility', () => {
  const state = createSeedState(new Date('2026-12-10T12:00:00Z'));
  const r = state.records.find((x) => x.campus === 'ECATEPEC' && x.status !== 'Baja')!;
  const rules = [
    ...state.calendarRules,
    {
      id: 'CAL-SPEC',
      event: 'Inicio de clases',
      period: r.period,
      campus: r.campus,
      turn: r.turn,
      start: '2026-12-01',
      end: '2026-12-31',
      state: 'Cerrada' as const,
    },
  ];

  const chosen = scheduleFor(rules, r, 'Inicio de clases');
  assert.equal(chosen?.id, 'CAL-SPEC');
  assert.equal(scheduleStatus(rules, r, 'Inicio de clases', '2026-12-10'), 'Cerrada');
  assert.equal(isEligibleForCapture(rules, r, 'Inicio de clases', 'director', '2026-12-10'), false);
  assert.equal(isEligibleForCapture(rules, r, 'Inicio de clases', 'admin', '2026-12-10'), true);

  const bajaStudent = { ...r, status: 'Baja' as const };
  assert.equal(isEligibleForCapture(rules, bajaStudent, 'Inicio de clases', 'admin', '2026-12-10'), false);
});

test('profile separation and edition modes restrict pages and campus scope accurately', () => {
  const state = createSeedState(new Date('2026-12-10T12:00:00Z'));
  const dirRows = getFilteredRecords(state.records, 'director', {
    ...EMPTY_FILTERS,
    campus: ['COACALCO'], // director cannot escape ECATEPEC
  });
  assert.ok(dirRows.length > 0);
  assert.ok(dirRows.every((r) => r.campus === 'ECATEPEC'));

  assert.equal(isPageAllowed('operations', 'home', 'completo'), true);
  assert.equal(isPageAllowed('operations', 'students', 'completo'), false);
  assert.equal(isPageAllowed('banner', 'tickets', 'completo'), true);
  assert.equal(isPageAllowed('banner', 'home', 'completo'), false);
  assert.equal(isPageAllowed('advisor', 'board', 'completo'), true);
  assert.equal(isPageAllowed('advisor', 'postventa', 'completo'), false);
  assert.equal(isPageAllowed('supervisor', 'admin', 'completo'), false);
  assert.equal(isPageAllowed('supervisor', 'imports', 'completo'), false);
  assert.equal(isPageAllowed('supervisor', 'calendar', 'completo'), true);
  assert.equal(isPageAllowed('admin', 'calendar', 'completo'), true);
  assert.equal(isPageAllowed('director', 'calendar', 'externo'), false);
  assert.equal(isPageAllowed('director', 'calendar', 'completo'), false);
  assert.equal(isPageAllowed('director', 'postventa', 'externo'), true);
  assert.equal(isPageAllowed('admin', 'admin', 'externo'), false);

  // Contextual campus event window summary (open, closed, and partial turn exceptions)
  const openSummary = summarizeCampusEventWindow(
    state.calendarRules,
    'ECATEPEC',
    'Inicio de clases',
    '2026-12-10',
  );
  assert.equal(openSummary.status, 'Abierta');
  assert.equal(openSummary.hasTurnDifferences, false);
  assert.equal(openSummary.openTurns, openSummary.totalTurns);

  const partialSummary = summarizeCampusEventWindow(
    [
      ...state.calendarRules,
      {
        id: 'CAL-SAB-CLOSED',
        event: 'Inicio de clases',
        period: 'Todos',
        campus: 'ECATEPEC',
        turn: 'Sabatino',
        start: '2026-12-01',
        end: '2026-12-05',
        state: 'Cerrada',
      },
    ],
    'ECATEPEC',
    'Inicio de clases',
    '2026-12-10',
  );
  assert.equal(partialSummary.status, 'Parcial');
  assert.equal(partialSummary.hasTurnDifferences, true);
  assert.equal(partialSummary.openTurns, partialSummary.totalTurns - 1);
});

test('Postventa advisor normalization auto-routes pending unassigned tasks when advisor registers', () => {
  let state = createSeedState(new Date('2026-12-10T12:00:00Z'));
  const student = state.records.find((r) => r.campus === 'ECATEPEC' && r.advisor === 'Asesor A')!;

  // Director sends a notice before Asesor A is registered
  state = applyRoomEvent(state, {
    rev: 1,
    kind: 'task',
    body: {
      opp: student.opp,
      fields: {
        student: student.id,
        name: student.name,
        campus: student.campus,
        owner: '',
        routingSource: student.advisor,
        state: 'Pendiente',
      },
      events: [
        {
          kind: 'Aviso de campus',
          text: 'Confirmó horario matutino',
          actor: 'Director Ecatepec',
          at: '2026-12-10T10:00:00Z',
        },
      ],
    },
  });

  assert.equal(state.teamTasks[student.opp].folio, 'PV-00001');
  assert.equal(state.teamTasks[student.opp].owner, '');

  // Supervisor registers advisor linked to "  asesor   a " (whitespace/case variation)
  state = applyRoomEvent(state, {
    rev: 2,
    kind: 'advisor',
    body: {
      name: 'María López',
      source: '  asesor   a ',
      at: '2026-12-10T10:05:00Z',
    },
  });

  assert.equal(advisorFor('Asesor A', state.teamUsers), 'María López');
  assert.equal(state.teamTasks[student.opp].owner, 'María López');
  assert.equal(state.teamTasks[student.opp].revision, 2);
  assert.equal(state.teamTasks[student.opp].history.at(-1)?.internal, true);

  // Postventa status classification preserves non-Pagado statuses and classifies Pagado
  const pagado = state.records.find((r) => r.status === 'Pagado')!;
  assert.notEqual(getPvStatus(pagado, state.pvDemoContact), 'Pagado');
  assert.notEqual(getPvStatus(pagado, state.pvDemoContact), 'Sin clasificar');
});

test('ticket responses from Banner, Supervisor, or Admin update latest ops response and responsibility', () => {
  let state = createSeedState(new Date('2026-12-10T12:00:00Z'));
  const openTicket = state.tickets.find((t) => t.status === 'Pendiente')!;
  assert.equal(ticketResponsibility(openTicket), 'Banner');
  assert.equal(openTicket.response, '');

  state = applyRoomEvent(state, {
    rev: 1,
    kind: 'ticket',
    body: {
      op: 'reply',
      id: openTicket.id,
      action: 'Requiere información',
      note: 'Favor de adjuntar comprobante de pago.',
      who: 'Supervisor',
      isOps: true,
      updatedAt: '2026-12-10T14:00:00Z',
    },
  });

  const updated = state.tickets.find((t) => t.id === openTicket.id)!;
  assert.equal(updated.status, 'Requiere información');
  assert.equal(updated.response, 'Favor de adjuntar comprobante de pago.');
  assert.equal(ticketResponsibility(updated), 'Plantel');
});

test('CSV parser, Salesforce cut dry-run validation, apply, and safe rollback preserve attendance', () => {
  let state = createSeedState(new Date('2026-12-10T12:00:00Z'));
  const first = state.records[0];
  const last = state.records[state.records.length - 1];

  // Build modified cut rows (change first status, drop last, add new student)
  const modified = state.records.slice(0, -1).map((r) => ({ ...r }));
  modified[0].status = modified[0].status === 'Admitido' ? 'Validado' : 'Admitido';
  const newOpp = '006999999999999999';
  const newId = 'UTC999999';
  modified.push({
    ...first,
    opp: newOpp,
    id: newId,
    name: 'Alumno demo nuevo',
    status: 'Pagado',
  });

  const csvText = csvEncode([
    [...IMPORT_FIELDS],
    ...modified.map((r) => IMPORT_FIELDS.map((k) => r[k])),
  ]);
  const parsed = csvParse(csvText);
  assert.equal(parsed.length, modified.length + 1);

  const mapping = Object.fromEntries(IMPORT_FIELDS.map((k, idx) => [k, idx])) as Record<
    (typeof IMPORT_FIELDS)[number],
    number
  >;
  const preview = validateCutData(parsed.slice(1), mapping, state.records, state.campuses, true);
  assert.equal(preview.errors.length, 0);
  assert.equal(preview.added.length, 1);
  assert.equal(preview.changed.length, 1);
  assert.equal(preview.missing.length, 1);

  const payload = buildCutCommitPayload(preview, state, 'Inicio de clases');
  const prevAtt = structuredClone(first.att);
  state = applyRoomEvent(state, { rev: 1, kind: 'cut', body: payload });

  const updatedFirst = state.records.find((r) => r.opp === first.opp)!;
  const missingLast = state.records.find((r) => r.opp === last.opp)!;
  const createdNew = state.records.find((r) => r.opp === newOpp)!;

  assert.equal(updatedFirst.status, modified[0].status);
  assert.deepEqual(updatedFirst.att, prevAtt); // Attendance preserved
  assert.equal(missingLast.absent, true);
  assert.equal(createdNew.id, newId);

  const rollback = buildReverseCutPayload('CORTE-1', state)!;
  assert.equal(rollback.restored, 3);
  state = applyRoomEvent(state, { rev: 2, kind: 'cut', body: rollback });
  assert.equal(state.records.find((r) => r.opp === first.opp)!.status, first.status);
  assert.equal(state.records.find((r) => r.opp === last.opp)!.absent, false);
  assert.equal(state.records.find((r) => r.opp === newOpp)!.absent, true);
});

test('Recompra (RI) records are strictly isolated from NI operations and parsed from CSV recompra column', () => {
  let state = createSeedState(new Date('2026-12-10T12:00:00Z'));

  // Parsing helper covers Spanish/English booleans and rejects invalid text
  assert.equal(parseRecompraFlag('Verdadero'), true);
  assert.equal(parseRecompraFlag('TRUE'), true);
  assert.equal(parseRecompraFlag('Sí'), true);
  assert.equal(parseRecompraFlag('Falso'), false);
  assert.equal(parseRecompraFlag('false'), false);
  assert.equal(parseRecompraFlag(''), false);
  assert.equal(isValidRecompraInput('Verdadero'), true);
  assert.equal(isValidRecompraInput('Falso'), true);
  assert.equal(isValidRecompraInput('Tal vez'), false);
  assert.equal(formatRecompraLabel(true), 'Verdadero');
  assert.equal(formatRecompraLabel(false), 'Falso');

  // Operational filtering excludes RI; RI filtering returns only RI within campus scope
  const dirNi = getFilteredRecords(state.records, 'director', EMPTY_FILTERS);
  const dirRi = getFilteredRecompraRecords(state.records, 'director', EMPTY_FILTERS);
  assert.equal(dirNi.length, 58);
  assert.ok(dirNi.every((r) => !r.recompra && r.campus === 'ECATEPEC'));
  assert.equal(dirRi.length, 6);
  assert.ok(dirRi.every((r) => r.recompra && r.campus === 'ECATEPEC'));

  // Attendance capture is blocked even for admin on RI students
  assert.equal(
    isEligibleForCapture(state.calendarRules, dirRi[0], 'Inicio de clases', 'admin', '2026-12-10'),
    false,
  );
  assert.equal(
    isEligibleForCapture(state.calendarRules, dirRi[0], 'Inicio de clases', 'director', '2026-12-10'),
    false,
  );

  // CSV cut with recompra column adds RI student without increasing NI snapshot base
  const sampleBase = state.records[0];
  const newRiOpp = '006888888888888888';
  const newRiId = 'UTC888888';
  const cutRows = [
    [...IMPORT_FIELDS.map((k) => String(sampleBase[k])), 'Falso'],
    [
      newRiOpp,
      newRiId,
      'Alumno Recompra Nuevo',
      'ECATEPEC',
      sampleBase.period,
      'Admitido',
      sampleBase.turn,
      sampleBase.level,
      sampleBase.program,
      sampleBase.advisor,
      sampleBase.month,
      'Verdadero',
    ],
  ];
  const mapping = {
    ...Object.fromEntries(IMPORT_FIELDS.map((k, idx) => [k, idx])),
    recompra: IMPORT_FIELDS.length,
  } as Record<(typeof IMPORT_FIELDS)[number], number> & { recompra: number };

  const preview = validateCutData(cutRows, mapping, state.records, state.campuses, false);
  assert.equal(preview.errors.length, 0);
  assert.equal(preview.niCount, 1);
  assert.equal(preview.recompraCount, 1);
  assert.equal(preview.added.length, 1);
  assert.equal(preview.added[0].recompra, true);

  const payload = buildCutCommitPayload(preview, state, 'Inicio de clases');
  assert.equal(payload.cut.snapshot.base, 1288); // RI addition must NOT increment NI base
  state = applyRoomEvent(state, { rev: 1, kind: 'cut', body: payload });

  const inserted = state.records.find((r) => r.opp === newRiOpp)!;
  assert.equal(inserted.recompra, true);
  assert.equal(getFilteredRecords(state.records, 'director', EMPTY_FILTERS).length, 58);
  assert.equal(getFilteredRecompraRecords(state.records, 'director', EMPTY_FILTERS).length, 7);
});

test('room store enforces optimistic concurrency (409), idempotency, and blocks XSS/prototype pollution', () => {
  const store = new InMemoryRoomStore();
  const room = '12345678-1234-4123-8123-123456789abc';

  // Reject HTML angle brackets and prototype pollution
  assert.equal(
    isValidRoomPayload('advisor', { name: '<script>x</script>', source: 'Asesor A', at: '2026-12-10T00:00:00Z' }),
    false,
  );
  const polluted = JSON.parse('{"name":"Ana","source":"Asesor A","at":"2026-12-10T00:00:00Z","__proto__":{"admin":true}}');
  assert.equal(isValidRoomPayload('advisor', polluted), false);

  // Commit valid event
  const c1 = store.commitEvent(room, {
    rev: 0,
    kind: 'advisor',
    body: { name: 'Ana Ruiz', source: 'Asesor A', at: '2026-12-10T10:00:00Z' },
    id: 'req-1',
  });
  assert.deepEqual(c1, { status: 200, rev: 1 });

  // Idempotent replay returns same rev
  const c1Replay = store.commitEvent(room, {
    rev: 0,
    kind: 'advisor',
    body: { name: 'Ana Ruiz', source: 'Asesor A', at: '2026-12-10T10:00:00Z' },
    id: 'req-1',
  });
  assert.deepEqual(c1Replay, { status: 200, rev: 1 });

  // Stale rev with new request_id yields 409 conflict
  const cConflict = store.commitEvent(room, {
    rev: 0,
    kind: 'advisor',
    body: { name: 'Luis Pérez', source: 'Asesor B', at: '2026-12-10T10:01:00Z' },
    id: 'req-2',
  });
  assert.equal(cConflict.status, 409);

  // Fresh rev succeeds
  const c2 = store.commitEvent(room, {
    rev: 1,
    kind: 'advisor',
    body: { name: 'Luis Pérez', source: 'Asesor B', at: '2026-12-10T10:01:00Z' },
    id: 'req-2',
  });
  assert.deepEqual(c2, { status: 200, rev: 2 });
  assert.equal(store.getEvents(room, 0).length, 2);
  assert.equal(store.getEvents(room, 1).length, 1);
});

test('Document status (Completos/Incompletos/Faltantes) and Terms & Conditions parse, summarize, import, and roll back cleanly', () => {
  let state = createSeedState(new Date('2026-12-10T12:00:00Z'));

  // Parsing helpers accept common Spanish/English tokens and reject unknown strings
  assert.equal(parseDocumentStatus('Completos'), 'Completos');
  assert.equal(parseDocumentStatus('Expediente completo'), 'Completos');
  assert.equal(parseDocumentStatus('incompleto'), 'Incompletos');
  assert.equal(parseDocumentStatus('Faltantes'), 'Faltantes');
  assert.equal(parseDocumentStatus('Sin documentos'), 'Faltantes');
  assert.equal(parseDocumentStatus(''), 'Faltantes');
  assert.equal(parseDocumentStatus('Otro estatus raro'), null);
  assert.equal(isValidDocumentStatusInput('Incompletos'), true);
  assert.equal(isValidDocumentStatusInput('Desconocido'), false);

  assert.equal(parseTermsAccepted('Aceptado'), true);
  assert.equal(parseTermsAccepted('Verdadero'), true);
  assert.equal(parseTermsAccepted('Sí'), true);
  assert.equal(parseTermsAccepted('Pendiente'), false);
  assert.equal(parseTermsAccepted('Falso'), false);
  assert.equal(parseTermsAccepted(''), false);
  assert.equal(isValidTermsAcceptedInput('Aceptado'), true);
  assert.equal(isValidTermsAcceptedInput('Quizás'), false);
  assert.equal(formatTermsAcceptedLabel(true), 'Aceptado');
  assert.equal(formatTermsAcceptedLabel(false), 'Pendiente');

  // Role permissions allow 'documents' for director, operations, supervisor, admin (not banner/advisor)
  assert.equal(isPageAllowed('director', 'documents', 'externo'), true);
  assert.equal(isPageAllowed('operations', 'documents', 'externo'), true);
  assert.equal(isPageAllowed('supervisor', 'documents', 'completo'), true);
  assert.equal(isPageAllowed('admin', 'documents', 'completo'), true);
  assert.equal(isPageAllowed('advisor', 'documents', 'completo'), false);
  assert.equal(isPageAllowed('banner', 'documents', 'completo'), false);

  // Summary counts add up cleanly on NI director scope
  const dirNi = getFilteredRecords(state.records, 'director', EMPTY_FILTERS);
  const summary = computeDocumentSummary(dirNi);
  assert.equal(summary.total, 58);
  assert.equal(summary.completos + summary.incompletos + summary.faltantes, 58);
  assert.equal(summary.termsAccepted + summary.termsPending, 58);
  assert.equal(summary.readyCount + summary.pendingActionCount, 58);
  assert.ok(summary.completos > 0 && summary.incompletos > 0 && summary.faltantes > 0);
  assert.ok(summary.termsAccepted > 0 && summary.termsPending > 0);

  // CSV cut validates, updates, and safely rolls back docStatus + termsAccepted
  const target = state.records[0];
  const prevDoc = target.docStatus;
  const prevTerms = target.termsAccepted;
  const nextDoc = prevDoc === 'Completos' ? 'Faltantes' : 'Completos';
  const nextTerms = !prevTerms;

  const baseIdx = IMPORT_FIELDS.length;
  const mapping = {
    ...Object.fromEntries(IMPORT_FIELDS.map((k, idx) => [k, idx])),
    docStatus: baseIdx,
    termsAccepted: baseIdx + 1,
  } as Record<(typeof IMPORT_FIELDS)[number], number> & {
    docStatus: number;
    termsAccepted: number;
  };

  // Invalid document status blocks import
  const invalidPreview = validateCutData(
    [[...IMPORT_FIELDS.map((k) => String(target[k])), 'Invalido123', 'Aceptado']],
    mapping,
    state.records,
    state.campuses,
    false,
  );
  assert.equal(invalidPreview.errors.length, 1);

  // Valid update succeeds and rolls back cleanly
  const validPreview = validateCutData(
    [
      [
        ...IMPORT_FIELDS.map((k) => String(target[k])),
        nextDoc,
        nextTerms ? 'Aceptado' : 'Pendiente',
      ],
    ],
    mapping,
    state.records,
    state.campuses,
    false,
  );
  assert.equal(validPreview.errors.length, 0);
  assert.equal(validPreview.changed.length, 1);
  assert.equal(validPreview.changed[0].docStatus, nextDoc);
  assert.equal(validPreview.changed[0].termsAccepted, nextTerms);

  const payload = buildCutCommitPayload(validPreview, state, 'Inicio de clases');
  state = applyRoomEvent(state, { rev: 1, kind: 'cut', body: payload });
  const updated = state.records.find((r) => r.opp === target.opp)!;
  assert.equal(updated.docStatus, nextDoc);
  assert.equal(updated.termsAccepted, nextTerms);

  const rollback = buildReverseCutPayload('CORTE-1', state)!;
  state = applyRoomEvent(state, { rev: 2, kind: 'cut', body: rollback });
  const restored = state.records.find((r) => r.opp === target.opp)!;
  assert.equal(restored.docStatus, prevDoc);
  assert.equal(restored.termsAccepted, prevTerms);
});

test('computeNavBadges calculates accurate pending counters per role and excludes RI records', () => {
  let state = createSeedState(new Date('2026-12-10T12:00:00Z'));

  const dirBadges = computeNavBadges(state, 'director', 'Inicio de clases');
  const dirNi = getFilteredRecords(state.records, 'director', EMPTY_FILTERS);
  const expectedDiff = dirNi.filter((r) => compareAttendance(r, 'Inicio de clases') === 'Diferencia').length;
  const expectedMissingDocs = dirNi.filter((r) => r.docStatus === 'Faltantes').length;

  assert.equal(dirBadges.attendance ?? 0, expectedDiff);
  assert.equal(dirBadges.documents ?? 0, expectedMissingDocs);
  assert.ok((dirBadges.postventa ?? 0) > 0);
  assert.equal(dirBadges.board, undefined);

  // Register advisor and add a Postventa task; increments board badge for admin & advisor
  const student = dirNi[0];
  state = applyRoomEvent(state, {
    rev: 1,
    kind: 'advisor',
    body: {
      name: 'Ana Ruiz',
      source: student.advisor,
      at: '2026-12-10T11:55:00Z',
    },
  });
  state = applyRoomEvent(state, {
    rev: 2,
    kind: 'task',
    body: {
      opp: student.opp,
      fields: {
        student: student.id,
        name: student.name,
        campus: student.campus,
        owner: 'Ana Ruiz',
        routingSource: student.advisor,
        state: 'Pendiente',
      },
      events: [
        {
          kind: 'Aviso de campus',
          text: 'Seguimiento urgente',
          actor: 'Director Ecatepec',
          at: '2026-12-10T12:00:00Z',
        },
      ],
    },
  });

  const adminBadges = computeNavBadges(state, 'admin', 'Inicio de clases');
  assert.equal(adminBadges.board, 1);
  assert.ok((adminBadges.tickets ?? 0) > 0);

  const advisorBadges = computeNavBadges(state, 'advisor', 'Inicio de clases', 'Ana Ruiz');
  assert.equal(advisorBadges.board, 1);
});


