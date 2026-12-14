export type RoomEventKind =
  | 'task'
  | 'attendance'
  | 'cut'
  | 'cut_chunk'
  | 'cut_commit'
  | 'advisor'
  | 'team'
  | 'catalog'
  | 'ticket'
  | 'calendar'
  | 'note'
  | 'settings'
  | 'scenario';

export interface StoredRoomEvent {
  rev: number;
  request_id: string;
  kind: RoomEventKind;
  body: Record<string, unknown>;
}

export interface RoomStoreSnapshot {
  rooms: Record<string, StoredRoomEvent[]>;
}

export const ROOM_UUID_PATTERN = /^[a-f0-9-]{36}$/;
export const ALLOWED_ROOM_KINDS: ReadonlyArray<RoomEventKind> = [
  'task',
  'attendance',
  'cut',
  'cut_chunk',
  'cut_commit',
  'advisor',
  'team',
  'catalog',
  'ticket',
  'calendar',
  'note',
  'settings',
  'scenario',
];
export const MAX_PAYLOAD_BYTES = 1_500_000;
export const RECOMMENDED_CHUNK_BYTES = 450_000;

const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const ID_PATTERN = /^[A-Za-z0-9:_-]{1,64}$/;
const NAME_PATTERN = /^[-\p{L}\p{N} .’'_@()/:&~]{0,140}$/u;

const ALLOWED_CUT_ROW_KEYS = new Set([
  'id',
  'opp',
  'name',
  'advisor',
  'campus',
  'period',
  'turn',
  'level',
  'program',
  'month',
  'status',
  'zone',
  'absent',
  'recompra',
  'docStatus',
  'termsAccepted',
  'cutVersion',
  'brand',
  'originId',
  'enrollmentOrigin',
  'paidAt',
  'validatedAt',
  'admittedAt',
  'paymentStatus',
  'benefit',
  'contactAt',
  'initialPvStatus',
  'pvUpdatedAt',
  'advisorChangedAt',
]);

const VALID_DOC_STATUSES = new Set(['Completos', 'Incompletos', 'Faltantes']);

export function measurePayloadBytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

export function isSafeValue(value: unknown): boolean {
  if (typeof value === 'string') {
    return !/[<>]/.test(value);
  }
  if (Array.isArray(value)) {
    return value.every(isSafeValue);
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).every(
      ([k, v]) => !FORBIDDEN_KEYS.has(k) && isSafeValue(v),
    );
  }
  return true;
}

function isValidCutRow(r: unknown): boolean {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return false;
  const row = r as Record<string, unknown>;
  const isId = (v: unknown) => typeof v === 'string' && ID_PATTERN.test(v);
  const isName = (v: unknown) => typeof v === 'string' && NAME_PATTERN.test(v);

  if (!isId(row.id) || !isId(row.opp)) return false;
  if (!isName(row.advisor) || !isName(row.name)) return false;
  if (!Object.keys(row).every((k) => ALLOWED_CUT_ROW_KEYS.has(k))) return false;
  if (row.recompra !== undefined && typeof row.recompra !== 'boolean') return false;
  if (row.termsAccepted !== undefined && typeof row.termsAccepted !== 'boolean') return false;
  if (row.docStatus !== undefined && !VALID_DOC_STATUSES.has(String(row.docStatus))) return false;
  return true;
}

export function isValidRoomPayload(kind: RoomEventKind, body: unknown): boolean {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  if (!isSafeValue(body)) return false;
  const b = body as Record<string, unknown>;
  const isId = (v: unknown) => typeof v === 'string' && ID_PATTERN.test(v);
  const isName = (v: unknown) => typeof v === 'string' && NAME_PATTERN.test(v);

  if (kind === 'advisor') {
    if (b.op === 'toggle') {
      return isName(b.name) && String(b.name).trim().length > 0 && typeof b.active === 'boolean';
    }
    return (
      isName(b.name) &&
      isName(b.source) &&
      String(b.name).trim().length > 0 &&
      String(b.source).trim().length > 0 &&
      typeof b.at === 'string' &&
      (b.team === undefined || isName(b.team)) &&
      (b.role === undefined || b.role === 'advisor' || b.role === 'team_leader') &&
      (b.active === undefined || typeof b.active === 'boolean')
    );
  }

  if (kind === 'team') {
    return (
      isId(b.id) &&
      isName(b.name) &&
      String(b.name).trim().length >= 2 &&
      isName(b.leader)
    );
  }

  if (kind === 'catalog') {
    const allowedCats = new Set(['brands', 'periods', 'programs', 'levels', 'turns', 'events']);
    if (b.op === 'upsertItem') {
      return (
        allowedCats.has(String(b.category)) &&
        isId(b.id) &&
        isName(b.label) &&
        String(b.label).trim().length >= 1 &&
        Array.isArray(b.aliases) &&
        b.aliases.every((a) => isName(a))
      );
    }
    if (b.op === 'upsertGoal') {
      return (
        isName(b.campus) &&
        isName(b.period) &&
        typeof b.targetNi === 'number' &&
        b.targetNi >= 0 &&
        typeof b.targetAdmittedPct === 'number' &&
        typeof b.targetAttendancePct === 'number'
      );
    }
    return false;
  }

  if (kind === 'scenario') {
    if (b.op === 'resetPractice') {
      return isId(b.opp);
    }
    return false;
  }

  if (kind === 'task') {
    const fields = b.fields as Record<string, unknown> | undefined;
    const events = b.events as Array<Record<string, unknown>> | undefined;
    const allowedFieldKeys = new Set([
      'student',
      'name',
      'campus',
      'owner',
      'state',
      'routingSource',
      'deliveryConfirmed',
      'deliveryMode',
      'closedAt',
      'closedBy',
      'closeReason',
      'closedCount',
    ]);
    return (
      isId(b.opp) &&
      !!fields &&
      typeof fields === 'object' &&
      !Array.isArray(fields) &&
      Object.keys(fields).every((k) => allowedFieldKeys.has(k)) &&
      (fields.owner === undefined || isName(fields.owner)) &&
      (fields.closedBy === undefined || isName(fields.closedBy)) &&
      (fields.closedAt === undefined || typeof fields.closedAt === 'string') &&
      (fields.closeReason === undefined ||
        (typeof fields.closeReason === 'string' && fields.closeReason.length <= 500)) &&
      (fields.closedCount === undefined ||
        (typeof fields.closedCount === 'number' &&
          Number.isInteger(fields.closedCount) &&
          fields.closedCount >= 0)) &&
      ['Pendiente', 'En gestión', 'Resuelta', 'Cerrada'].includes(String(fields.state)) &&
      Array.isArray(events) &&
      events.length > 0 &&
      events.every(
        (e) =>
          typeof e.text === 'string' &&
          e.text.length <= 500 &&
          typeof e.kind === 'string' &&
          typeof e.actor === 'string',
      )
    );
  }

  if (kind === 'attendance') {
    const logs = b.logs as Array<Record<string, unknown>> | undefined;
    return (
      Array.isArray(logs) &&
      logs.every(
        (l) =>
          isId(l.id) &&
          (l.opp === undefined || isId(l.opp)) &&
          isName(l.event) &&
          !FORBIDDEN_KEYS.has(String(l.event)) &&
          ['director', 'bio'].includes(String(l.source)) &&
          ['Sí', 'No', 'Pendiente'].includes(String(l.value)),
      )
    );
  }

  if (kind === 'cut') {
    const rows = b.rows as unknown[] | undefined;
    return Array.isArray(rows) && rows.every(isValidCutRow);
  }

  if (kind === 'cut_chunk') {
    const rows = b.rows as unknown[] | undefined;
    const chunkIndex = Number(b.chunkIndex);
    const totalChunks = Number(b.totalChunks);
    return (
      isId(b.uploadId) &&
      Number.isInteger(chunkIndex) &&
      chunkIndex >= 0 &&
      Number.isInteger(totalChunks) &&
      totalChunks >= 1 &&
      chunkIndex < totalChunks &&
      (b.scope === 'full' || b.scope === 'partial') &&
      Array.isArray(rows) &&
      rows.every(isValidCutRow)
    );
  }

  if (kind === 'cut_commit') {
    const totalChunks = Number(b.totalChunks);
    const cut = b.cut as Record<string, unknown> | undefined;
    return (
      isId(b.uploadId) &&
      Number.isInteger(totalChunks) &&
      totalChunks >= 1 &&
      (b.scope === 'full' || b.scope === 'partial') &&
      !!cut &&
      isId(cut.id) &&
      typeof cut.date === 'string'
    );
  }

  if (kind === 'ticket') {
    const op = b.op;
    if (op === 'create') {
      const t = b.ticket as Record<string, unknown> | undefined;
      return (
        !!t &&
        isId(t.id) &&
        isId(t.student) &&
        (t.opp === undefined || isId(t.opp)) &&
        typeof t.campus === 'string' &&
        typeof t.type === 'string' &&
        typeof t.note === 'string' &&
        t.note.length <= 1000
      );
    }
    if (op === 'reply') {
      return (
        isId(b.id) &&
        typeof b.note === 'string' &&
        b.note.length > 0 &&
        b.note.length <= 1000 &&
        typeof b.action === 'string' &&
        typeof b.who === 'string'
      );
    }
    if (op === 'assign') {
      return isId(b.id) && isName(b.assignee) && typeof b.who === 'string';
    }
    return false;
  }

  if (kind === 'calendar') {
    if (b.op === 'upsertRule') {
      const rule = b.rule as Record<string, unknown> | undefined;
      return (
        !!rule &&
        isId(rule.id) &&
        isName(rule.event) &&
        typeof rule.start === 'string' &&
        typeof rule.end === 'string' &&
        rule.start <= rule.end
      );
    }
    if (b.op === 'addEvent') {
      return isName(b.name) && String(b.name).trim().length >= 2;
    }
    return false;
  }

  if (kind === 'note') {
    return (
      isId(b.opp) &&
      typeof b.text === 'string' &&
      b.text.trim().length > 0 &&
      b.text.length <= 1000 &&
      typeof b.who === 'string' &&
      typeof b.campus === 'string' &&
      (b.internal === undefined || typeof b.internal === 'boolean')
    );
  }

  if (kind === 'settings') {
    if (b.op === 'officialSource') {
      return ['director', 'bio', 'consolidada'].includes(String(b.value));
    }
    if (b.op === 'addCampus') {
      return (
        isName(b.name) &&
        String(b.name).trim().length >= 2 &&
        ['Norte', 'Oriente', 'Centro'].includes(String(b.zone))
      );
    }
    if (b.op === 'addUser') {
      const u = b.user as Record<string, unknown> | undefined;
      return !!u && typeof u.email === 'string' && u.email.includes('@') && typeof u.campus === 'string';
    }
    if (b.op === 'toggleUser') {
      return typeof b.email === 'string' && typeof b.active === 'boolean';
    }
    if (b.op === 'pvStatus') {
      return isId(b.opp) && isName(b.status) && typeof b.at === 'string';
    }
    if (b.op === 'directorContact') {
      return (
        isId(b.opp) &&
        ['Pendiente', 'Localizado', 'No localizado'].includes(String(b.value)) &&
        typeof b.at === 'string' &&
        (b.who === undefined || isName(b.who))
      );
    }
    if (b.op === 'campusModules') {
      const mods = b.modules as Record<string, unknown> | undefined;
      if (!mods || typeof mods !== 'object' || Array.isArray(mods)) return false;
      const validIds = ['postventa', 'documents', 'students', 'tickets', 'attendance'];
      const dateRe = /^\d{4}-\d{2}-\d{2}$/;
      const entries = Object.entries(mods);
      if (!entries.length) return false;
      return entries.every(([id, raw]) => {
        if (!validIds.includes(id) || !raw || typeof raw !== 'object' || Array.isArray(raw)) {
          return false;
        }
        const rule = raw as Record<string, unknown>;
        return (
          ['scheduled', 'enabled', 'hidden'].includes(String(rule.mode)) &&
          typeof rule.enableFrom === 'string' &&
          dateRe.test(rule.enableFrom)
        );
      });
    }
    return false;
  }

  return false;
}

export class InMemoryRoomStore {
  private rooms: Map<string, StoredRoomEvent[]> = new Map();

  loadSnapshot(snapshot: RoomStoreSnapshot | null): void {
    this.rooms.clear();
    if (!snapshot || !snapshot.rooms || typeof snapshot.rooms !== 'object') return;
    for (const [room, events] of Object.entries(snapshot.rooms)) {
      if (ROOM_UUID_PATTERN.test(room) && Array.isArray(events)) {
        this.rooms.set(room, events);
      }
    }
  }

  toSnapshot(): RoomStoreSnapshot {
    const rooms: Record<string, StoredRoomEvent[]> = {};
    for (const [room, events] of this.rooms.entries()) {
      rooms[room] = events;
    }
    return { rooms };
  }

  getEvents(
    room: string,
    afterRev: number,
    limit = 500,
  ): Array<{ rev: number; kind: RoomEventKind; body: Record<string, unknown> }> {
    const list = this.rooms.get(room) ?? [];
    const safeAfter = Number.isFinite(afterRev) && afterRev >= 0 ? afterRev : 0;
    return list
      .filter((e) => e.rev > safeAfter)
      .slice(0, limit)
      .map((e) => ({ rev: e.rev, kind: e.kind, body: e.body }));
  }

  commitEvent(
    room: string,
    input: { rev: number; kind: RoomEventKind; body: Record<string, unknown>; id: string },
  ): { status: 200; rev: number; deduplicated?: boolean } | { status: 400 | 409 | 413; error: string } {
    const { rev, kind, body, id } = input;
    if (
      !Number.isSafeInteger(rev) ||
      rev < 0 ||
      !ALLOWED_ROOM_KINDS.includes(kind) ||
      !body ||
      typeof id !== 'string' ||
      id.length === 0 ||
      id.length > 96
    ) {
      return { status: 400, error: 'Solicitud inválida.' };
    }

    const bytes = measurePayloadBytes(body);
    if (bytes > MAX_PAYLOAD_BYTES) {
      return {
        status: 413,
        error: `El lote pesa ${(bytes / 1_000_000).toFixed(2)} MB y excede el máximo de ${(MAX_PAYLOAD_BYTES / 1_000_000).toFixed(1)} MB. Divide la carga en lotes más pequeños.`,
      };
    }

    if (!isValidRoomPayload(kind, body)) {
      return {
        status: 400,
        error: `Estructura inválida para el evento "${kind}". Verifica los campos enviados.`,
      };
    }

    const list = this.rooms.get(room) ?? [];
    const prior = list.find((e) => e.request_id === id);
    if (prior) {
      return { status: 200, rev: prior.rev, deduplicated: true };
    }

    // For atomic cut_commit, verify all chunks for uploadId exist before activating the cut
    if (kind === 'cut_commit') {
      const uploadId = String(body.uploadId || '');
      const totalChunks = Number(body.totalChunks || 0);
      const present = new Set<number>();
      for (const ev of list) {
        if (ev.kind === 'cut_chunk' && String(ev.body.uploadId) === uploadId) {
          present.add(Number(ev.body.chunkIndex));
        }
      }
      if (present.size < totalChunks) {
        return {
          status: 400,
          error: `Faltan lotes del corte (${present.size} de ${totalChunks} recibidos). Reintenta los lotes pendientes antes de activar el corte.`,
        };
      }
    }

    const latestRev = list.length ? list[list.length - 1].rev : 0;
    if (latestRev !== rev) {
      return {
        status: 409,
        error: 'Hay cambios del equipo. Revisa la versión actual y vuelve a intentar.',
      };
    }

    const nextRev = rev + 1;
    list.push({ rev: nextRev, request_id: id, kind, body });
    this.rooms.set(room, list);
    return { status: 200, rev: nextRev };
  }
}
