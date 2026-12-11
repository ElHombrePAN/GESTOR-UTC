export type RoomEventKind =
  | 'task'
  | 'attendance'
  | 'cut'
  | 'advisor'
  | 'ticket'
  | 'calendar'
  | 'note'
  | 'settings';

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
  'advisor',
  'ticket',
  'calendar',
  'note',
  'settings',
];
export const MAX_PAYLOAD_BYTES = 1_500_000;

const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const ID_PATTERN = /^[A-Za-z0-9-]{1,40}$/;
const NAME_PATTERN = /^[-\p{L}\p{N} .’'_@()/:]{0,120}$/u;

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

export function isValidRoomPayload(kind: RoomEventKind, body: unknown): boolean {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  if (!isSafeValue(body)) return false;
  const b = body as Record<string, unknown>;
  const isId = (v: unknown) => typeof v === 'string' && ID_PATTERN.test(v);
  const isName = (v: unknown) => typeof v === 'string' && NAME_PATTERN.test(v);

  if (kind === 'advisor') {
    return (
      isName(b.name) &&
      isName(b.source) &&
      String(b.name).trim().length > 0 &&
      String(b.source).trim().length > 0 &&
      typeof b.at === 'string'
    );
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
    ]);
    return (
      isId(b.opp) &&
      !!fields &&
      typeof fields === 'object' &&
      !Array.isArray(fields) &&
      Object.keys(fields).every((k) => allowedFieldKeys.has(k)) &&
      isName(fields.owner) &&
      ['Pendiente', 'En gestión', 'Resuelta'].includes(String(fields.state)) &&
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
          isName(l.event) &&
          !FORBIDDEN_KEYS.has(String(l.event)) &&
          ['director', 'bio'].includes(String(l.source)) &&
          ['Sí', 'No', 'Pendiente'].includes(String(l.value)),
      )
    );
  }

  if (kind === 'cut') {
    const rows = b.rows as Array<Record<string, unknown>> | undefined;
    const allowedRowKeys = new Set([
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
      'cutVersion',
    ]);
    return (
      Array.isArray(rows) &&
      rows.every(
        (r) =>
          r &&
          typeof r === 'object' &&
          isId(r.id) &&
          isId(r.opp) &&
          isName(r.advisor) &&
          isName(r.name) &&
          Object.keys(r).every((k) => allowedRowKeys.has(k)),
      )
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
      typeof b.campus === 'string'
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

  getEvents(room: string, afterRev: number, limit = 100): Array<{ rev: number; kind: RoomEventKind; body: Record<string, unknown> }> {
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
  ): { status: 200; rev: number } | { status: 400 | 409 | 413; error: string } {
    const { rev, kind, body, id } = input;
    if (
      !Number.isSafeInteger(rev) ||
      rev < 0 ||
      !ALLOWED_ROOM_KINDS.includes(kind) ||
      !body ||
      typeof id !== 'string' ||
      id.length === 0 ||
      id.length > 60
    ) {
      return { status: 400, error: 'Solicitud inválida.' };
    }

    const payload = JSON.stringify(body);
    if (new TextEncoder().encode(payload).length > MAX_PAYLOAD_BYTES) {
      return { status: 413, error: 'Divide la carga en lotes más pequeños.' };
    }

    if (!isValidRoomPayload(kind, body)) {
      return { status: 400, error: 'Datos de demostración inválidos.' };
    }

    const list = this.rooms.get(room) ?? [];
    const prior = list.find((e) => e.request_id === id);
    if (prior) {
      return { status: 200, rev: prior.rev };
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
