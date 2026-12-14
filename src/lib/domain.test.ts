import assert from 'node:assert/strict';
import test from 'node:test';
import { splitRowsIntoSafeChunks } from './api.ts';
import {
  advisorFor,
  analyzeBulkMatriculas,
  applyRoomEvent,
  buildCutCommitPayload,
  buildReverseCutPayload,
  canReassignTask,
  compareAttendance,
  compareDirectorContact,
  computeCohortRecoveryFunnel,
  computeDailyEvolutionAndProjection,
  computeDirectorContactSummary,
  computeDocumentSummary,
  computeNavBadges,
  computeZoneSummary,
  csvEncode,
  csvParse,
  EMPTY_FILTERS,
  evaluateCampusModule,
  filterVisibleNotes,
  filterVisibleTaskHistory,
  findCampusPresenceMatches,
  findPracticeCaseRecord,
  formatRecompraLabel,
  formatTermsAcceptedLabel,
  getAttendanceVal,
  getDirectorContact,
  getFilteredRecompraRecords,
  getFilteredRecords,
  getPvStatus,
  getTeamMembersForLeader,
  hasClosedNoticeHistory,
  IMPORT_FIELDS,
  isCampusModuleActive,
  isCampusPageVisible,
  isEligibleForCapture,
  isPageAllowed,
  isPostventaLocated,
  isTaskActiveNotice,
  isTaskClosed,
  isTaskPendingNotice,
  isTaskResolvedNotice,
  isValidDocumentStatusInput,
  isValidRecompraInput,
  isValidTermsAcceptedInput,
  parseDocumentStatus,
  parseRecompraFlag,
  parseTermsAccepted,
  pct,
  redactStudentForRole,
  scheduleFor,
  scheduleStatus,
  studentMatchesFilters,
  suggestedReconcileMessage,
  summarizeCampusEventWindow,
  ticketResponsibility,
  validateCutData,
  visibleClosedBy,
} from './domain.ts';
import {
  InMemoryRoomStore,
  isValidRoomPayload,
  MAX_PAYLOAD_BYTES,
  measurePayloadBytes,
} from './roomStore.ts';
import { createScale90DayState, createSeedState } from './seed.ts';

test('deterministic seed generates all 21 historical campuses, preserves Ecatepec 58 NI baseline, and includes 5 periods', () => {
  const fixedDate = new Date('2026-12-10T12:00:00Z');
  const s1 = createSeedState(fixedDate);
  const s2 = createSeedState(fixedDate);

  const campusNames = s1.campuses.map((c) => c[0]);
  assert.equal(s1.campuses.length, 21);
  for (const required of ['LOS REYES', 'TOREO', 'PUEBLA', 'TLALNEPANTLA', 'MARTÍN CARRERA']) {
    assert.ok(campusNames.includes(required), `Missing campus ${required}`);
  }

  // Ecatepec 58 NI baseline preserved identically (54/58 = 93.1% V+A, 48/58 = 82.8% Admitidos, 18 docs/TyC pendientes, 6 faltantes, 4 PV)
  const ecaNi = getFilteredRecords(s1.records, 'director', EMPTY_FILTERS);
  const ecaRi = getFilteredRecompraRecords(s1.records, 'director', EMPTY_FILTERS);
  assert.equal(ecaNi.length, 58);
  assert.equal(ecaRi.length, 6);

  const adm = ecaNi.filter((r) => getPvStatus(r, s1.pvDemoContact) === 'Admitido').length;
  const val = ecaNi.filter((r) => getPvStatus(r, s1.pvDemoContact) === 'Validado').length;
  assert.equal(adm, 48);
  assert.equal(val + adm, 54);
  assert.equal(pct(val + adm, ecaNi.length), '93.1%');
  assert.equal(pct(adm, ecaNi.length), '82.8%');

  const docSum = computeDocumentSummary(ecaNi);
  assert.equal(docSum.pendingActionCount, 18);
  assert.equal(docSum.faltantes, 6);

  // Determinism check
  assert.equal(s1.records[0].status, s2.records[0].status);
  assert.deepEqual(s1.records[42].att, s2.records[42].att);
  assert.ok(s1.tickets.every((t) => Boolean(t.opp)));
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

test('FASE 1 #1: Salesforce cut persistence accepts recompra, docStatus, termsAccepted, supports backward compatibility, and retries idempotently', () => {
  const fixedDate = new Date('2026-12-10T12:00:00Z');
  let state = createSeedState(fixedDate);
  const store = new InMemoryRoomStore();
  const room = '11111111-1111-4111-8111-111111111111';

  const target = state.records[0];
  const baseIdx = IMPORT_FIELDS.length;
  const mapping = {
    ...Object.fromEntries(IMPORT_FIELDS.map((k, idx) => [k, idx])),
    recompra: baseIdx,
    docStatus: baseIdx + 1,
    termsAccepted: baseIdx + 2,
  } as Record<(typeof IMPORT_FIELDS)[number], number> & {
    recompra: number;
    docStatus: number;
    termsAccepted: number;
  };

  const nextStatus = target.status === 'Admitido' ? 'Validado' : 'Admitido';
  const nextDoc = target.docStatus === 'Completos' ? 'Incompletos' : 'Completos';
  const nextTerms = !target.termsAccepted;

  const preview = validateCutData(
    [
      [
        ...IMPORT_FIELDS.map((k) => (k === 'status' ? nextStatus : String(target[k]))),
        'Falso',
        nextDoc,
        nextTerms ? 'Aceptado' : 'Pendiente',
      ],
    ],
    mapping,
    state.records,
    state.campuses,
    false,
    state.catalogs,
  );
  assert.equal(preview.errors.length, 0);
  const payload = buildCutCommitPayload(preview, state, 'Inicio de clases');

  // Verify RoomStore accepts the exact payload built by buildCutCommitPayload (fixes V0.7 400 bug!)
  assert.equal(isValidRoomPayload('cut', payload), true);

  const c1 = store.commitEvent(room, {
    rev: 0,
    kind: 'cut',
    body: payload as unknown as Record<string, unknown>,
    id: 'cut-retry-req-1',
  });
  assert.equal(c1.status, 200);

  // Idempotent retry with same request_id creates ONLY 1 cut
  const c1Retry = store.commitEvent(room, {
    rev: 0,
    kind: 'cut',
    body: payload as unknown as Record<string, unknown>,
    id: 'cut-retry-req-1',
  });
  assert.equal(c1Retry.status, 200);
  assert.equal(store.getEvents(room, 0).length, 1);

  // Simulate full reload by replaying room events onto a fresh seed state
  let reloaded = createSeedState(fixedDate);
  for (const ev of store.getEvents(room, 0)) {
    reloaded = applyRoomEvent(reloaded, ev);
  }
  const afterReload = reloaded.records.find((r) => r.opp === target.opp)!;
  assert.equal(afterReload.status, nextStatus);
  assert.equal(afterReload.docStatus, nextDoc);
  assert.equal(afterReload.termsAccepted, nextTerms);
  assert.equal(reloaded.cutHistory.length, 1);

  // Backward compatibility: older cut payload omitting recompra/docStatus/termsAccepted is still valid
  const legacyPayload = {
    rows: [
      {
        id: target.id,
        opp: target.opp,
        name: target.name,
        advisor: target.advisor,
        campus: target.campus,
        period: target.period,
        turn: target.turn,
        level: target.level,
        program: target.program,
        month: target.month,
        status: target.status,
        zone: target.zone,
        absent: false,
        cutVersion: 'CORTE-LEGACY',
      },
    ],
  };
  assert.equal(isValidRoomPayload('cut', legacyPayload), true);
});

test('FASE 1 #2 (MANDATORY REGRESSION): two opportunities sharing the same matrícula isolate attendance, tickets, bulk ambiguity, and reversals strictly by opp', () => {
  const fixedDate = new Date('2026-12-10T12:00:00Z');
  let state = createSeedState(fixedDate);
  const baseStudent = state.records.find((r) => r.campus === 'ECATEPEC' && !r.recompra && r.status !== 'Baja')!;
  const oppA = baseStudent.opp;
  const oppB = '006DUPLICATEOPP002';

  // CSV cut adds a SECOND distinct opportunity with the EXACT SAME matrícula, campus & period (allowed in V0.8!)
  const mapping = Object.fromEntries(IMPORT_FIELDS.map((k, idx) => [k, idx])) as Record<
    (typeof IMPORT_FIELDS)[number],
    number
  >;
  const secondOppRow = IMPORT_FIELDS.map((k) =>
    k === 'opp' ? oppB : k === 'program' ? 'Derecho' : String(baseStudent[k]),
  );
  const preview = validateCutData([secondOppRow], mapping, state.records, state.campuses, false, state.catalogs);
  assert.equal(preview.errors.length, 0);
  assert.equal(preview.added.length, 1);
  assert.ok(preview.multiOppMatriculas >= 1);

  // Duplicate OPP inside the SAME CSV file IS rejected as an error
  const dupOppPreview = validateCutData(
    [secondOppRow, secondOppRow],
    mapping,
    state.records,
    state.campuses,
    false,
    state.catalogs,
  );
  assert.equal(dupOppPreview.errors.length, 1);
  assert.match(dupOppPreview.errors[0], /oportunidad duplicada/i);

  // Apply second opportunity
  state = applyRoomEvent(state, {
    rev: 1,
    kind: 'cut',
    body: buildCutCommitPayload(preview, state, 'Inicio de clases') as unknown as Record<string, unknown>,
  });

  const recABefore = state.records.find((r) => r.opp === oppA)!;
  const recBBefore = state.records.find((r) => r.opp === oppB)!;
  assert.equal(recABefore.id, recBBefore.id);
  const origAttA = recABefore.att['Inicio de clases'].director;
  const origAttB = recBBefore.att['Inicio de clases'].director;
  const nextAttA = origAttA === 'Sí' ? 'No' : 'Sí';

  // Bulk capture with ambiguous matrícula MUST put it into ambiguous reconciliation bucket (NOT blindly overwrite!)
  const bulkCheck = analyzeBulkMatriculas(
    baseStudent.id,
    state.records.filter((r) => r.campus === 'ECATEPEC'),
    state.calendarRules,
    'Inicio de clases',
    'director',
    'director',
    'Sí',
  );
  assert.equal(bulkCheck.ok.length, 0);
  assert.equal(bulkCheck.ambiguous.length, 1);
  assert.equal(bulkCheck.ambiguous[0].matches.length, 2);

  // 1) Change attendance ONLY on oppA (with batch)
  state = applyRoomEvent(state, {
    rev: 2,
    kind: 'attendance',
    body: {
      logs: [
        {
          date: '2026-12-10T12:05:00Z',
          user: 'Director Ecatepec',
          id: baseStudent.id,
          opp: oppA,
          campus: baseStudent.campus,
          event: 'Inicio de clases',
          source: 'director',
          old: origAttA,
          value: nextAttA,
          reason: 'Captura por oportunidad',
          batch: 'LOT-OPP-TEST',
        },
      ],
      batch: {
        id: 'LOT-OPP-TEST',
        event: 'Inicio de clases',
        s: 'director',
        changes: [{ opp: oppA, id: baseStudent.id, old: origAttA }],
        reversed: false,
      },
    },
  });

  assert.equal(state.records.find((r) => r.opp === oppA)!.att['Inicio de clases'].director, nextAttA);
  assert.equal(state.records.find((r) => r.opp === oppB)!.att['Inicio de clases'].director, origAttB);

  // 2) Open ticket on oppA
  state = applyRoomEvent(state, {
    rev: 3,
    kind: 'ticket',
    body: {
      op: 'create',
      ticket: {
        id: 'UTC-901',
        student: baseStudent.id,
        opp: oppA,
        campus: baseStudent.campus,
        type: 'Cambio de turno',
        status: 'Pendiente',
        note: 'Ticket exclusivo para oppA',
        priority: 'Alta',
        owner: 'Equipo Banner',
        assignee: 'Sin asignar',
        date: '10/12/26',
        createdAt: '2026-12-10T12:10:00Z',
        updatedAt: '2026-12-10T12:10:00Z',
        response: '',
        thread: [],
        transitions: [{ at: '2026-12-10T12:10:00Z', status: 'Pendiente' }],
        seedTiming: false,
      },
    },
  });

  // 3) Reverse batch LOT-OPP-TEST -> ONLY oppA reverts, oppB untouched, ticket UTC-901 preserved!
  state = applyRoomEvent(state, {
    rev: 4,
    kind: 'attendance',
    body: {
      reverse: 'LOT-OPP-TEST',
      logs: [
        {
          date: '2026-12-10T12:15:00Z',
          user: 'Director Ecatepec',
          id: baseStudent.id,
          opp: oppA,
          campus: baseStudent.campus,
          event: 'Inicio de clases',
          source: 'director',
          old: nextAttA,
          value: origAttA,
          reason: 'Reversión LOT-OPP-TEST',
          batch: 'LOT-OPP-TEST',
        },
      ],
    },
  });

  assert.equal(state.records.find((r) => r.opp === oppA)!.att['Inicio de clases'].director, origAttA);
  assert.equal(state.records.find((r) => r.opp === oppB)!.att['Inicio de clases'].director, origAttB);
  assert.equal(state.batches.find((b) => b.id === 'LOT-OPP-TEST')!.reversed, true);
  const preservedTicket = state.tickets.find((t) => t.id === 'UTC-901');
  assert.ok(preservedTicket);
  assert.equal(preservedTicket?.opp, oppA);
});

test('FASE 1 #4: operational-scale chunked cut (11,821 & 15,000 rows), interrupted upload retry, partial vs full scope, reappearance, and rollback preserving manual edits', () => {
  const fixedDate = new Date('2026-12-10T12:00:00Z');
  const scaleState = createScale90DayState(11821, fixedDate);
  assert.equal(scaleState.records.length, 11821);

  // Measure payload size and confirm single-shot exceeds MAX_PAYLOAD_BYTES while chunking splits safely below it
  const sampleRows = scaleState.records.map((r) => ({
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
    cutVersion: 'CORTE-SCALE-1',
  }));
  const fullBytes = measurePayloadBytes({ rows: sampleRows });
  assert.ok(fullBytes > MAX_PAYLOAD_BYTES, `Expected 11,821 rows (${fullBytes} B) > 1.5 MB`);

  const chunks = splitRowsIntoSafeChunks(sampleRows);
  assert.ok(chunks.length >= 4);
  for (const ch of chunks) {
    assert.ok(measurePayloadBytes({ rows: ch }) < MAX_PAYLOAD_BYTES);
  }

  // Test chunked staging & atomic activation in InMemoryRoomStore + retry of interrupted chunk
  const store = new InMemoryRoomStore();
  const room = '22222222-2222-4222-8222-222222222222';
  const uploadId = 'upload-scale-test';
  let rev = 0;

  // Send chunks 0..N-2, then try premature commit -> MUST reject (400) without activating!
  for (let i = 0; i < chunks.length - 1; i++) {
    const res = store.commitEvent(room, {
      rev,
      kind: 'cut_chunk',
      body: {
        uploadId,
        chunkIndex: i,
        totalChunks: chunks.length,
        scope: 'full',
        rows: chunks[i],
      },
      id: `${uploadId}:chunk:${i}`,
    });
    assert.equal(res.status, 200);
    if (res.status === 200) rev = res.rev;
  }

  const prematureCommit = store.commitEvent(room, {
    rev,
    kind: 'cut_commit',
    body: {
      uploadId,
      totalChunks: chunks.length,
      scope: 'full',
      cut: {
        id: 'CORTE-1',
        date: fixedDate.toISOString(),
        type: 'Salesforce · Completo',
        added: 11821,
        changed: 0,
        missing: 0,
        changes: [],
        reversed: false,
        snapshot: { base: 10800, admitted: 8000, validated: 1200, attendance: 7500, event: 'Inicio de clases' },
      },
    },
    id: `${uploadId}:commit`,
  });
  assert.equal(prematureCommit.status, 400);

  // Retry chunk 0 (idempotent -> deduplicated!) and upload final chunk -> commit succeeds!
  const retryChunk0 = store.commitEvent(room, {
    rev,
    kind: 'cut_chunk',
    body: {
      uploadId,
      chunkIndex: 0,
      totalChunks: chunks.length,
      scope: 'full',
      rows: chunks[0],
    },
    id: `${uploadId}:chunk:0`,
  });
  assert.equal(retryChunk0.status, 200);

  const lastChunkIdx = chunks.length - 1;
  const lastChunkRes = store.commitEvent(room, {
    rev,
    kind: 'cut_chunk',
    body: {
      uploadId,
      chunkIndex: lastChunkIdx,
      totalChunks: chunks.length,
      scope: 'full',
      rows: chunks[lastChunkIdx],
    },
    id: `${uploadId}:chunk:${lastChunkIdx}`,
  });
  assert.equal(lastChunkRes.status, 200);
  if (lastChunkRes.status === 200) rev = lastChunkRes.rev;

  const finalCommit = store.commitEvent(room, {
    rev,
    kind: 'cut_commit',
    body: {
      uploadId,
      totalChunks: chunks.length,
      scope: 'full',
      cut: {
        id: 'CORTE-1',
        date: fixedDate.toISOString(),
        type: 'Salesforce · Completo',
        added: 11821,
        changed: 0,
        missing: 0,
        changes: [],
        reversed: false,
        snapshot: { base: 10800, admitted: 8000, validated: 1200, attendance: 7500, event: 'Inicio de clases' },
      },
    },
    id: `${uploadId}:commit`,
  });
  assert.equal(finalCommit.status, 200);

  // Replay onto pilot state and confirm atomic activation
  let replayed = createSeedState(fixedDate);
  for (const ev of store.getEvents(room, 0, 500)) {
    replayed = applyRoomEvent(replayed, ev);
  }
  assert.equal(replayed.cutHistory.length, 1);
  assert.equal(replayed.cutHistory[0].id, 'CORTE-1');
  assert.ok(replayed.records.length >= 11821);

  // Partial update preserves omitted records; rollback after manual edit preserves attendance & logs
  let pilot = createSeedState(fixedDate);
  const target = pilot.records[0];
  const mapping = Object.fromEntries(IMPORT_FIELDS.map((k, idx) => [k, idx])) as Record<
    (typeof IMPORT_FIELDS)[number],
    number
  >;
  const partialPrev = validateCutData(
    [IMPORT_FIELDS.map((k) => (k === 'status' ? 'Pagado' : String(target[k])))],
    mapping,
    pilot.records,
    pilot.campuses,
    false,
    pilot.catalogs,
  );
  assert.equal(partialPrev.missing.length, 0); // partial never marks absences!
  pilot = applyRoomEvent(pilot, {
    rev: 1,
    kind: 'cut',
    body: buildCutCommitPayload(partialPrev, pilot, 'Inicio de clases') as unknown as Record<string, unknown>,
  });
  // Manual edit after cut (attendance + note)
  pilot = applyRoomEvent(pilot, {
    rev: 2,
    kind: 'attendance',
    body: {
      logs: [
        {
          date: '2026-12-10T15:00:00Z',
          user: 'Director Ecatepec',
          id: target.id,
          opp: target.opp,
          campus: target.campus,
          event: 'Inicio de clases',
          source: 'director',
          old: target.att['Inicio de clases'].director,
          value: 'Sí',
          reason: 'Edición manual post-corte',
          batch: null,
        },
      ],
    },
  });
  // Rollback CORTE-1 -> status restores, manual attendance & audit log remain intact!
  const rb = buildReverseCutPayload('CORTE-1', pilot)!;
  pilot = applyRoomEvent(pilot, { rev: 3, kind: 'cut', body: rb as unknown as Record<string, unknown> });
  const afterRb = pilot.records.find((r) => r.opp === target.opp)!;
  assert.equal(afterRb.status, target.status);
  assert.equal(afterRb.att['Inicio de clases'].director, 'Sí');
  assert.equal(pilot.logs.length, 1);
});

test('FASE 2 #5 & #6: campus presence alert, no auto-overwrite of Postventa status, Team Leader scope, and Director privacy redaction', () => {
  let state = createSeedState(new Date('2026-12-10T12:00:00Z'));

  // Practice case in Ecatepec is immediately detected as "Asistió y requiere seguimiento"
  const practice = findPracticeCaseRecord(state.records, state.pvDemoContact)!;
  assert.ok(practice);
  assert.equal(practice.campus, 'ECATEPEC');
  assert.equal(getPvStatus(practice, state.pvDemoContact), 'Ilocalizable');

  const alerts = findCampusPresenceMatches(
    getFilteredRecords(state.records, 'director', EMPTY_FILTERS),
    'Inicio de clases',
    state.pvDemoContact,
    state.teamTasks,
  );
  assert.ok(alerts.some((a) => a.record.opp === practice.opp));

  // Registering attendance 'Sí' NEVER alters Postventa status!
  state = applyRoomEvent(state, {
    rev: 1,
    kind: 'attendance',
    body: {
      logs: [
        {
          date: '2026-12-10T16:00:00Z',
          user: 'Director Ecatepec',
          id: practice.id,
          opp: practice.opp,
          campus: practice.campus,
          event: 'Inicio de clases',
          source: 'director',
          old: 'Pendiente',
          value: 'Sí',
          reason: 'Confirmado en salón',
          batch: null,
        },
      ],
    },
  });
  assert.equal(getPvStatus(state.records.find((r) => r.opp === practice.opp)!, state.pvDemoContact), 'Ilocalizable');

  // Director privacy: advisor hidden, internal task history/notes stripped, search never matches advisor
  const redacted = redactStudentForRole(practice, 'director');
  assert.equal(redacted.advisor, '');
  assert.equal(studentMatchesFilters(practice, 'Inicio de clases', 'director', 'Todos', 'Asesor A'), false);

  const visibleHistory = filterVisibleTaskHistory(
    [
      { kind: 'Nota interna', text: 'Solo Postventa', internal: true, actor: 'Asesor A', at: '2026-12-10T16:05:00Z' },
      { kind: 'Respuesta a campus', text: 'Contactaremos hoy', internal: false, actor: 'Asesor A', at: '2026-12-10T16:10:00Z' },
    ],
    'director',
  );
  assert.equal(visibleHistory.length, 1);
  assert.equal(visibleHistory[0].actor, 'Postventa'); // Advisor name never leaked!
  assert.equal(
    filterVisibleNotes([{ date: '2026-12-10', who: 'Asesor A', campus: 'ECATEPEC', text: 'Secreto', internal: true }], 'director').length,
    0,
  );

  // Team Leader scope: can reassign ONLY within own team
  const tlScope = getTeamMembersForLeader('Líder Sofía Herrera', state.teams, state.teamUsers);
  assert.equal(tlScope.teamName, 'Equipo Norte-Centro');
  assert.ok(tlScope.members.includes('Asesor A'));
  assert.ok(!tlScope.members.includes('Asesor D'));
  assert.equal(canReassignTask('team_leader', 'Líder Sofía Herrera', 'Asesor B', state.teams, state.teamUsers), true);
  assert.equal(canReassignTask('team_leader', 'Líder Sofía Herrera', 'Asesor D', state.teams, state.teamUsers), false);
  assert.equal(canReassignTask('supervisor', 'Supervisor', 'Asesor D', state.teams, state.teamUsers), true);

  // Edition & role guards
  assert.equal(isPageAllowed('operations', 'board', 'completo'), false);
  assert.equal(isPageAllowed('operations', 'postventa', 'completo'), false);
  assert.equal(isPageAllowed('operations', 'productivity', 'completo'), false);
  assert.equal(isPageAllowed('team_leader', 'board', 'completo'), true);
  assert.equal(isPageAllowed('team_leader', 'admin', 'completo'), false);
  assert.equal(isPageAllowed('team_leader', 'board', 'externo'), false);
  assert.equal(isPageAllowed('director', 'home', 'externo'), true);
  assert.equal(isPageAllowed('operations', 'home', 'externo'), true);

  // Unregistered advisor routes to Sin asignar, and deactivating an advisor returns open tasks to Sin asignar
  assert.equal(advisorFor('Asesor F', state.teamUsers), '');
  state = applyRoomEvent(state, {
    rev: 2,
    kind: 'task',
    body: {
      opp: practice.opp,
      fields: {
        student: practice.id,
        name: practice.name,
        campus: practice.campus,
        owner: 'Asesor A',
        routingSource: 'Asesor A',
        state: 'Pendiente',
      },
      events: [{ kind: 'Aviso desde campus', text: 'Está en salón', actor: 'Director Ecatepec', at: '2026-12-10T16:02:00Z' }],
    },
  });
  assert.equal(state.teamTasks[practice.opp].owner, 'Asesor A');
  state = applyRoomEvent(state, {
    rev: 3,
    kind: 'advisor',
    body: { op: 'toggle', name: 'Asesor A', active: false, at: '2026-12-10T16:15:00Z' },
  });
  assert.equal(state.teamTasks[practice.opp].owner, '');

  // Practice reset resets ONLY practice opp
  state = applyRoomEvent(state, { rev: 4, kind: 'scenario', body: { op: 'resetPractice', opp: practice.opp } });
  assert.equal(state.teamTasks[practice.opp], undefined);
  assert.equal(state.records.find((r) => r.opp === practice.opp)!.att['Inicio de clases'].director, 'Pendiente');
});

test('FASE 3 #7 & #8: catalog aliases (MATU~ MATUTINO, periods 202742/202720, unmapped report), 15k 90-day dataset, and Supervisor Cohort Recovery Funnel', () => {
  const fixedDate = new Date('2026-12-10T12:00:00Z');
  const pilot = createSeedState(fixedDate);
  const mapping = Object.fromEntries(IMPORT_FIELDS.map((k, idx) => [k, idx])) as Record<
    (typeof IMPORT_FIELDS)[number],
    number
  >;

  // Coded turn "MATU~ MATUTINO", period "202742", campus alias "MARTIN CARRERA" normalize cleanly!
  const goodRow = [
    '006CATALOGTEST0001',
    'UTC777001',
    'Alumno Catálogo',
    'MARTIN CARRERA',
    '202742',
    'Admitido',
    'MATU~ MATUTINO',
    'Licenciatura Escolarizada',
    'Derecho',
    'Asesor A',
    'Nov',
  ];
  const badRow = [
    '006CATALOGTEST0002',
    'UTC777002',
    'Alumno No Mapeado',
    'PLANTEL FANTASMA',
    '202720',
    'Admitido',
    'TURNO DESCONOCIDO',
    'Licenciatura Escolarizada',
    'Derecho',
    'Asesor A',
    'Nov',
  ];

  const preview = validateCutData([goodRow, badRow], mapping, pilot.records, pilot.campuses, false, pilot.catalogs);
  assert.equal(preview.incoming.length, 1);
  assert.equal(preview.incoming[0].campus, 'MARTÍN CARRERA');
  assert.equal(preview.incoming[0].period, '202742');
  assert.equal(preview.incoming[0].turn, 'Matutino');
  assert.ok(preview.normalizedCount >= 2);
  assert.equal(preview.errors.length, 1);
  assert.ok(preview.unmappedValues.some((u) => u.field === 'campus' && u.value === 'PLANTEL FANTASMA'));
  assert.ok(preview.unmappedValues.some((u) => u.field === 'turn' && u.value === 'TURNO DESCONOCIDO'));

  // 15,000-record 90-day reproducible dataset
  const scale15k = createScale90DayState(15000, fixedDate);
  assert.equal(scale15k.records.length, 15000);
  assert.equal(scale15k.datasetMode, 'scale90d');
  assert.ok(scale15k.records.some((r) => r.period === '202742'));
  assert.ok(scale15k.records.some((r) => r.period === '202720'));

  // Daily evolution + projection
  const evo = computeDailyEvolutionAndProjection(
    scale15k.records,
    scale15k.goals,
    scale15k.cutHistory,
    90,
    14,
    fixedDate,
  );
  assert.equal(evo.points.length, 90);
  assert.ok(evo.targetNi > evo.currentNi);
  assert.equal(evo.gapToTarget, evo.targetNi - evo.currentNi);
  assert.ok(evo.dailyPace14d > 0);
  assert.match(evo.projectionMethod, /14 días/);

  // Supervisor Cohort Recovery Funnel: strictly decreasing same-cohort counts
  const funnel = computeCohortRecoveryFunnel(
    scale15k.records,
    scale15k.teamTasks,
    scale15k.pvDemoContact,
    'Inicio de clases',
  );
  const [s1, s2, s3, s4] = funnel.stages;
  assert.ok(s1.count >= s2.count);
  assert.ok(s2.count >= s3.count);
  assert.ok(s3.count >= s4.count);
  assert.ok(s4.count > 0, 'Expected recovered cohort records in 90-day dataset');
  // Every recovered opportunity MUST belong to Stage 1 cohort
  const startSet = new Set(s1.records.map((r) => r.opp));
  assert.ok(s4.records.every((r) => startSet.has(r.opp)));
});

test('Recompra, Documentos/TyC parsing and nav badges remain accurate across all roles', () => {
  const state = createSeedState(new Date('2026-12-10T12:00:00Z'));

  assert.equal(parseRecompraFlag('Verdadero'), true);
  assert.equal(isValidRecompraInput('Tal vez'), false);
  assert.equal(formatRecompraLabel(true), 'Verdadero');
  assert.equal(parseDocumentStatus('Expediente completo'), 'Completos');
  assert.equal(isValidDocumentStatusInput('Desconocido'), false);
  assert.equal(parseTermsAccepted('Aceptado'), true);
  assert.equal(isValidTermsAcceptedInput('Quizás'), false);
  assert.equal(formatTermsAcceptedLabel(false), 'Pendiente');

  const dirBadges = computeNavBadges(state, 'director', 'Inicio de clases');
  assert.equal(dirBadges.documents, 6);
  assert.equal(dirBadges.postventa, 4);

  const tlBadges = computeNavBadges(state, 'team_leader', 'Inicio de clases', 'Líder Sofía Herrera');
  assert.ok((tlBadges.board ?? 0) >= 0);

  // CSV roundtrip
  const encoded = csvEncode([['a', 'b'], ['uno', 'dos "tres"']]);
  assert.deepEqual(csvParse(encoded), [['a', 'b'], ['uno', 'dos "tres"']]);

  // Contextual campus window summary
  const summary = summarizeCampusEventWindow(
    state.calendarRules,
    'ECATEPEC',
    'Inicio de clases',
    '2026-12-10',
  );
  assert.equal(summary.status, 'Abierta');

  // Ticket responsibility
  const pending = state.tickets.find((t) => t.status === 'Pendiente')!;
  assert.equal(ticketResponsibility(pending), 'Banner');
});

test('Postventa notices can be closed by Director or Postventa, clearing active indicators while preserving archived history and reopening safely', () => {
  const fixedDate = new Date('2026-12-10T12:00:00Z');
  let state = createSeedState(fixedDate);

  // Seed includes 6 historical closed notices outside Ecatepec
  const seededClosed = Object.values(state.teamTasks).filter((t) => isTaskClosed(t));
  assert.equal(seededClosed.length, 6);
  assert.ok(seededClosed.every((t) => t.campus !== 'ECATEPEC'));
  assert.ok(seededClosed.every((t) => hasClosedNoticeHistory(t)));
  assert.ok(seededClosed.every((t) => !isTaskActiveNotice(t) && !isTaskPendingNotice(t) && !isTaskResolvedNotice(t)));

  // RoomStore validation accepts Cerrada + closure fields and rejects malformed closure fields
  const practice = findPracticeCaseRecord(state.records, state.pvDemoContact)!;
  const closePayload = {
    opp: practice.opp,
    fields: {
      student: practice.id,
      name: practice.name,
      campus: practice.campus,
      owner: 'Asesor A',
      routingSource: 'Asesor A',
      state: 'Cerrada',
      closedAt: '2026-12-10T17:00:00Z',
      closedBy: 'Asesor A',
      closeReason: 'Alumno confirmado en clases y expediente al corriente.',
      closedCount: 1,
    },
    events: [
      {
        kind: 'Cierre de aviso',
        text: 'Alumno confirmado en clases y expediente al corriente.',
        actor: 'Asesor A',
        at: '2026-12-10T17:00:00Z',
      },
    ],
  };
  assert.equal(isValidRoomPayload('task', closePayload), true);
  assert.equal(
    isValidRoomPayload('task', {
      opp: practice.opp,
      fields: { state: 'Cerrada', closedCount: -2 },
    }),
    false,
  );

  // 1) Director opens a notice on Ecatepec practice student
  const badgesBeforeNotice = computeNavBadges(state, 'supervisor', 'Inicio de clases');
  state = applyRoomEvent(state, {
    rev: 1,
    kind: 'task',
    body: {
      opp: practice.opp,
      fields: {
        student: practice.id,
        name: practice.name,
        campus: practice.campus,
        owner: 'Asesor A',
        routingSource: 'Asesor A',
        state: 'Pendiente',
      },
      events: [
        {
          kind: 'Aviso desde campus',
          text: 'El alumno asistió al plantel hoy.',
          actor: 'Director Ecatepec',
          at: '2026-12-10T16:00:00Z',
        },
      ],
    },
  });

  const activeTask = state.teamTasks[practice.opp];
  assert.equal(isTaskActiveNotice(activeTask), true);
  assert.equal(isTaskPendingNotice(activeTask), true);
  assert.equal(isTaskClosed(activeTask), false);
  const allFolios = Object.values(state.teamTasks).map((t) => t.folio);
  assert.equal(new Set(allFolios).size, allFolios.length, 'Every Postventa notice folio must be unique');
  assert.notEqual(activeTask.folio, 'PV-00001');

  const badgesWithOpen = computeNavBadges(state, 'supervisor', 'Inicio de clases');
  assert.equal(badgesWithOpen.board, (badgesBeforeNotice.board ?? 0) + 1);

  const matchWithOpen = findCampusPresenceMatches(
    getFilteredRecords(state.records, 'director', EMPTY_FILTERS),
    'Inicio de clases',
    state.pvDemoContact,
    state.teamTasks,
  ).find((m) => m.record.opp === practice.opp);
  assert.equal(matchWithOpen?.hasOpenNotice, true);

  // 2) Postventa closes the notice -> active indicators clear, history stays archived, advisor identity redacted for Director
  state = applyRoomEvent(state, {
    rev: 2,
    kind: 'task',
    body: {
      opp: practice.opp,
      fields: {
        state: 'Cerrada',
        closedAt: '2026-12-10T17:00:00Z',
        closedBy: 'Asesor A',
        closeReason: 'Validación completada con alumno.',
      },
      events: [
        {
          kind: 'Cierre de aviso',
          text: 'Validación completada con alumno.',
          actor: 'Asesor A',
          at: '2026-12-10T17:00:00Z',
        },
      ],
    },
  });

  const closedTask = state.teamTasks[practice.opp];
  assert.equal(closedTask.state, 'Cerrada');
  assert.equal(isTaskClosed(closedTask), true);
  assert.equal(isTaskActiveNotice(closedTask), false);
  assert.equal(isTaskPendingNotice(closedTask), false);
  assert.equal(hasClosedNoticeHistory(closedTask), true);
  assert.equal(closedTask.closedCount, 1);
  assert.equal(closedTask.closedBy, 'Asesor A');
  assert.equal(visibleClosedBy(closedTask, 'director'), 'Postventa');
  assert.equal(visibleClosedBy(closedTask, 'operations'), 'Postventa');
  assert.equal(visibleClosedBy(closedTask, 'supervisor'), 'Asesor A');

  // Supervisor board badge returns to baseline, and campus presence alert no longer thinks there is an open notice
  const badgesAfterClose = computeNavBadges(state, 'supervisor', 'Inicio de clases');
  assert.equal(badgesAfterClose.board, badgesBeforeNotice.board);

  const matchAfterClose = findCampusPresenceMatches(
    getFilteredRecords(state.records, 'director', EMPTY_FILTERS),
    'Inicio de clases',
    state.pvDemoContact,
    state.teamTasks,
  ).find((m) => m.record.opp === practice.opp);
  assert.equal(matchAfterClose?.hasOpenNotice, false);

  // Deactivating Asesor A does NOT touch closed historical task ownership
  state = applyRoomEvent(state, {
    rev: 3,
    kind: 'advisor',
    body: { op: 'toggle', name: 'Asesor A', active: false, at: '2026-12-10T17:10:00Z' },
  });
  assert.equal(state.teamTasks[practice.opp].owner, 'Asesor A');
  assert.equal(state.teamTasks[practice.opp].state, 'Cerrada');

  // 3) Director reopens the notice -> prior closure history & closedCount preserved, active notice restored
  state = applyRoomEvent(state, {
    rev: 4,
    kind: 'task',
    body: {
      opp: practice.opp,
      fields: {
        state: 'Pendiente',
      },
      events: [
        {
          kind: 'Aviso desde campus',
          text: 'Reapertura: alumno solicita confirmación de horario.',
          actor: 'Director Ecatepec',
          at: '2026-12-10T18:00:00Z',
        },
      ],
    },
  });

  const reopenedTask = state.teamTasks[practice.opp];
  assert.equal(reopenedTask.state, 'Pendiente');
  assert.equal(isTaskActiveNotice(reopenedTask), true);
  assert.equal(isTaskClosed(reopenedTask), false);
  assert.equal(hasClosedNoticeHistory(reopenedTask), true);
  assert.equal(reopenedTask.closedCount, 1);
  assert.equal(reopenedTask.closedAt, undefined);
  assert.equal(reopenedTask.history.length, 3);

  // 4) Director closes the reopened notice -> closedCount increments to 2 and Director identity stays visible
  state = applyRoomEvent(state, {
    rev: 5,
    kind: 'task',
    body: {
      opp: practice.opp,
      fields: {
        state: 'Cerrada',
        closedAt: '2026-12-10T18:30:00Z',
        closedBy: 'Director Ecatepec',
        closeReason: 'Cerrado por Director tras confirmar asistencia en plantel.',
      },
      events: [
        {
          kind: 'Cierre de aviso',
          text: 'Cerrado por Director tras confirmar asistencia en plantel.',
          actor: 'Director Ecatepec',
          at: '2026-12-10T18:30:00Z',
        },
      ],
    },
  });

  const reclosedTask = state.teamTasks[practice.opp];
  assert.equal(reclosedTask.state, 'Cerrada');
  assert.equal(reclosedTask.closedCount, 2);
  assert.equal(visibleClosedBy(reclosedTask, 'director'), 'Director Ecatepec');
  assert.equal(reclosedTask.history.filter((h) => h.kind === 'Cierre de aviso').length, 2);
});

test('computeZoneSummary aggregates all zones accurately for Operations summary and handles filtering and empty states', () => {
  const state = createSeedState(new Date('2026-12-10T12:00:00Z'));
  const opsRows = getFilteredRecords(state.records, 'operations', EMPTY_FILTERS);
  const zones = computeZoneSummary(opsRows, 'Inicio de clases', state.officialSource, state.goals, state.campuses);

  assert.equal(zones.length, 3);
  const zoneNames = new Set(zones.map((z) => z.zone));
  assert.ok(zoneNames.has('Norte'));
  assert.ok(zoneNames.has('Oriente'));
  assert.ok(zoneNames.has('Centro'));

  const totalBase = zones.reduce((acc, z) => acc + z.base, 0);
  const totalCampuses = zones.reduce((acc, z) => acc + z.campusCount, 0);
  const totalTarget = zones.reduce((acc, z) => acc + z.targetNi, 0);
  assert.equal(totalBase, opsRows.length);
  assert.equal(totalCampuses, state.campuses.length);
  assert.equal(totalTarget, state.goals.reduce((acc, g) => acc + g.targetNi, 0));

  for (const z of zones) {
    assert.equal(z.combined, z.validated + z.admitted);
    assert.equal(z.missingOfficial, z.base - z.official);
    assert.ok(z.officialRate >= 0 && z.officialRate <= 100);
    assert.ok(z.goalProgressRate > 0);
  }

  // Filtering down to a single zone yields 100% share of filtered selection
  const norteRows = opsRows.filter((r) => r.zone === 'Norte');
  const onlyNorte = computeZoneSummary(norteRows, 'Inicio de clases', state.officialSource, state.goals, state.campuses);
  assert.equal(onlyNorte.length, 1);
  assert.equal(onlyNorte[0].zone, 'Norte');
  assert.equal(onlyNorte[0].sharePct, 100);

  // Empty selection returns empty array safely
  assert.deepEqual(computeZoneSummary([], 'Inicio de clases', state.officialSource, state.goals, state.campuses), []);
});

test('Director pre-class contact tracking reconciles differences against Postventa without overwriting official Postventa status', () => {
  const fixedDate = new Date('2026-12-10T12:00:00Z');
  let state = createSeedState(fixedDate);
  const ecaNi = getFilteredRecords(state.records, 'director', EMPTY_FILTERS);
  const summary = computeDirectorContactSummary(ecaNi, state.pvDemoContact);

  assert.equal(summary.total, 58);
  assert.equal(summary.located + summary.notLocated + summary.pending, 58);
  assert.ok(summary.onlyPostventa >= 1, 'Seed should expose Solo Postventa differences in Ecatepec');
  assert.ok(summary.onlyDirector >= 1, 'Seed should expose Solo Director differences in Ecatepec');
  assert.equal(summary.differences, summary.onlyPostventa + summary.onlyDirector);

  // RoomStore validation accepts valid directorContact setting and rejects unknown values
  const admittedRec = ecaNi.find((r) => isPostventaLocated(getPvStatus(r, state.pvDemoContact)))!;
  const ilocRec = ecaNi.find((r) => getPvStatus(r, state.pvDemoContact) === 'Ilocalizable')!;
  assert.equal(
    isValidRoomPayload('settings', {
      op: 'directorContact',
      opp: admittedRec.opp,
      value: 'No localizado',
      who: 'Director Ecatepec',
      at: fixedDate.toISOString(),
    }),
    true,
  );
  assert.equal(
    isValidRoomPayload('settings', {
      op: 'directorContact',
      opp: admittedRec.opp,
      value: 'Desconocido',
      at: fixedDate.toISOString(),
    }),
    false,
  );

  // Marking a Postventa-validated/admitted student as No localizado produces 'Solo Postventa' difference without altering PV status
  const pvBefore = getPvStatus(admittedRec, state.pvDemoContact);
  state = applyRoomEvent(state, {
    rev: 1,
    kind: 'settings',
    body: {
      op: 'directorContact',
      opp: admittedRec.opp,
      value: 'No localizado',
      who: 'Director Ecatepec',
      at: '2026-12-10T13:00:00Z',
    },
  });
  const updatedAdmitted = state.records.find((r) => r.opp === admittedRec.opp)!;
  assert.equal(getDirectorContact(updatedAdmitted), 'No localizado');
  assert.equal(getPvStatus(updatedAdmitted, state.pvDemoContact), pvBefore);
  assert.equal(compareDirectorContact(updatedAdmitted, state.pvDemoContact), 'Solo Postventa');
  assert.match(
    suggestedReconcileMessage('Solo Postventa', pvBefore),
    /no ha logrado localizarlo/i,
  );

  // Marking an Ilocalizable student as Localizado produces 'Solo Director' difference while keeping PV status 'Ilocalizable'
  state = applyRoomEvent(state, {
    rev: 2,
    kind: 'settings',
    body: {
      op: 'directorContact',
      opp: ilocRec.opp,
      value: 'Localizado',
      who: 'Director Ecatepec',
      at: '2026-12-10T13:05:00Z',
    },
  });
  const updatedIloc = state.records.find((r) => r.opp === ilocRec.opp)!;
  assert.equal(getPvStatus(updatedIloc, state.pvDemoContact), 'Ilocalizable');
  assert.equal(compareDirectorContact(updatedIloc, state.pvDemoContact), 'Solo Director');

  // Zone summary includes Director vs Postventa contact rates
  const opsRows = getFilteredRecords(state.records, 'operations', EMPTY_FILTERS);
  const zones = computeZoneSummary(
    opsRows,
    'Inicio de clases',
    state.officialSource,
    state.goals,
    state.campuses,
    state.pvDemoContact,
  );
  assert.ok(zones.every((z) => z.pvLocatedRate > 0 && z.directorLocatedRate > 0));
});

test('computeDailyEvolutionAndProjection tracks cumulative Venta, Validación (V+A), and Admisión accurately across 30d/90d and Director campus scope', () => {
  const fixedDate = new Date('2026-12-10T12:00:00Z');
  const state = createSeedState(fixedDate);

  // Director (Ecatepec) scope: 58 NI, 54 V+A, 48 Admitidos
  const ecatepecRows = getFilteredRecords(state.records, 'director', EMPTY_FILTERS);
  const evo90 = computeDailyEvolutionAndProjection(
    ecatepecRows,
    state.goals,
    state.cutHistory,
    90,
    14,
    fixedDate,
  );
  const evo30 = computeDailyEvolutionAndProjection(
    ecatepecRows,
    state.goals,
    state.cutHistory,
    30,
    14,
    fixedDate,
  );

  assert.equal(evo90.currentNi, 58);
  assert.equal(evo90.currentValidated, 54);
  assert.equal(evo90.currentAdmitted, 48);
  assert.ok(evo90.targetNi > 0);
  assert.equal(evo90.points.length, 90);
  assert.equal(evo30.points.length, 30);

  // Both 90d and 30d cumulative endpoints must land exactly on current totals (pre-window baseline preserved)
  const last90 = evo90.points[evo90.points.length - 1];
  const last30 = evo30.points[evo30.points.length - 1];
  assert.equal(last90.cumulativeNi, evo90.currentNi);
  assert.equal(last90.cumulativeValidated, evo90.currentValidated);
  assert.equal(last90.cumulativeAdmitted, evo90.currentAdmitted);
  assert.equal(last30.cumulativeNi, evo30.currentNi);
  assert.equal(last30.cumulativeValidated, evo30.currentValidated);
  assert.equal(last30.cumulativeAdmitted, evo30.currentAdmitted);

  // Cumulative curves are non-decreasing and respect funnel order (Venta >= Validación >= Admisión)
  for (let i = 0; i < evo90.points.length; i++) {
    const p = evo90.points[i];
    assert.ok(p.cumulativeNi >= p.cumulativeValidated);
    assert.ok(p.cumulativeValidated >= p.cumulativeAdmitted);
    if (i > 0) {
      const prev = evo90.points[i - 1];
      assert.ok(p.cumulativeNi >= prev.cumulativeNi);
      assert.ok(p.cumulativeValidated >= prev.cumulativeValidated);
      assert.ok(p.cumulativeAdmitted >= prev.cumulativeAdmitted);
    }
  }
});

test('Admin-controlled campus module rollout gates attendance capture by date, supports hidden/enabled overrides, and logs audit history', () => {
  const fixedDate = new Date('2026-12-10T12:00:00Z');
  const todayIso = '2026-12-10';
  let state = createSeedState(fixedDate);

  const sampleStudent = state.records.find(
    (r) => !r.recompra && !r.absent && r.campus === 'ECATEPEC' && r.status !== 'Baja',
  )!;

  // By default, all campus modules open on seed reference date
  assert.equal(isCampusModuleActive(state.campusModules, 'attendance', 'director', todayIso), true);
  assert.equal(
    isEligibleForCapture(state.calendarRules, sampleStudent, 'Inicio de clases', 'director', todayIso, state.campusModules),
    true,
  );

  // Schedule attendance for 2026-12-17 (+7 days) and hide tickets from campus
  const payload = {
    op: 'campusModules',
    modules: {
      attendance: { mode: 'scheduled', enableFrom: '2026-12-17' },
      tickets: { mode: 'hidden', enableFrom: '2026-12-10' },
    },
    who: 'Administrador',
    at: '2026-12-10T13:00:00Z',
  };
  assert.equal(isValidRoomPayload('settings', payload), true);
  assert.equal(
    isValidRoomPayload('settings', {
      op: 'campusModules',
      modules: { attendance: { mode: 'scheduled', enableFrom: 'invalid-date' } },
    }),
    false,
  );

  state = applyRoomEvent(state, { rev: 1, kind: 'settings', body: payload });

  // Before opening date (2026-12-10): attendance is Programado (7 days left) and blocked for Director
  const attBefore = evaluateCampusModule(state.campusModules, 'attendance', todayIso);
  assert.equal(attBefore.status, 'Programado');
  assert.equal(attBefore.enabled, false);
  assert.equal(attBefore.visibleToCampus, true);
  assert.equal(attBefore.daysUntil, 7);
  assert.equal(isCampusModuleActive(state.campusModules, 'attendance', 'director', todayIso), false);
  assert.equal(
    isEligibleForCapture(state.calendarRules, sampleStudent, 'Inicio de clases', 'director', todayIso, state.campusModules),
    false,
  );
  // Admin always retains access even when campus module is scheduled
  assert.equal(isCampusModuleActive(state.campusModules, 'attendance', 'admin', todayIso), true);
  assert.equal(
    isEligibleForCapture(state.calendarRules, sampleStudent, 'Inicio de clases', 'admin', todayIso, state.campusModules),
    true,
  );

  // Hidden module disappears from Director navigation, stays visible to Admin
  assert.equal(isCampusPageVisible(state.campusModules, 'tickets', 'director', todayIso), false);
  assert.equal(isCampusPageVisible(state.campusModules, 'tickets', 'admin', todayIso), true);

  // Nav badges suppressed for Director on gated modules (attendance & tickets), preserved for Postventa
  const dirBadges = computeNavBadges(state, 'director', 'Inicio de clases', '', todayIso);
  assert.equal(dirBadges.attendance, undefined);
  assert.equal(dirBadges.tickets, undefined);
  assert.ok((dirBadges.postventa ?? 0) > 0);

  // On opening date (2026-12-17): attendance automatically activates for Director
  const attOnDay = evaluateCampusModule(state.campusModules, 'attendance', '2026-12-17');
  assert.equal(attOnDay.status, 'Activo');
  assert.equal(attOnDay.enabled, true);
  assert.equal(
    isEligibleForCapture(state.calendarRules, sampleStudent, 'Inicio de clases', 'director', '2026-12-17', state.campusModules),
    true,
  );

  // Audit log entry recorded
  assert.ok(state.fieldChanges.some((c) => c.action === 'Módulos campus actualizados'));
});



