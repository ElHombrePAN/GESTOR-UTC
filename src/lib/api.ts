import {
  InMemoryRoomStore,
  type RoomEventKind,
  type StoredRoomEvent,
} from './roomStore.ts';

const ROOM_PATTERN = /^[a-f0-9-]{36}$/;
const LOCAL_PREFIX = 'utc-local-room-events:';

export function resolveRoomId(): string {
  const fromHash = window.location.hash.slice(1);
  if (ROOM_PATTERN.test(fromHash)) {
    window.localStorage.setItem('utc-demo-room', fromHash);
    return fromHash;
  }
  const stored = window.localStorage.getItem('utc-demo-room') || '';
  if (ROOM_PATTERN.test(stored)) {
    return stored;
  }
  const fresh = crypto.randomUUID();
  window.localStorage.setItem('utc-demo-room', fresh);
  return fresh;
}

export interface RoomApiEvent {
  rev: number;
  kind: RoomEventKind;
  body: Record<string, unknown>;
}

export type SyncTransportMode = 'unknown' | 'remote' | 'local';

let transportMode: SyncTransportMode = 'unknown';

export function getSyncTransportMode(): SyncTransportMode {
  return transportMode;
}

function loadLocalStore(roomId: string): InMemoryRoomStore {
  const store = new InMemoryRoomStore();
  try {
    const raw = window.localStorage.getItem(LOCAL_PREFIX + roomId);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredRoomEvent[];
      if (Array.isArray(parsed)) {
        store.loadSnapshot({ rooms: { [roomId]: parsed } });
      }
    }
  } catch {
    // Ignore unreadable localStorage entry and start clean
  }
  return store;
}

function saveLocalStore(roomId: string, store: InMemoryRoomStore): void {
  try {
    const snap = store.toSnapshot();
    const list = snap.rooms[roomId] || [];
    window.localStorage.setItem(LOCAL_PREFIX + roomId, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function isLocalRoomStorageKey(key: string | null, roomId: string): boolean {
  return key === LOCAL_PREFIX + roomId;
}

export async function fetchRoomEvents(
  roomId: string,
  afterRev: number,
): Promise<{ events: RoomApiEvent[]; mode: 'remote' | 'local' }> {
  if (transportMode === 'local') {
    const store = loadLocalStore(roomId);
    return { events: store.getEvents(roomId, afterRev, 10000), mode: 'local' };
  }

  const all: RoomApiEvent[] = [];
  let cursor = afterRev;
  while (true) {
    let res: Response;
    try {
      res = await fetch(`/api/team?after=${cursor}`, {
        headers: {
          'Content-Type': 'application/json',
          'X-Demo-Room': roomId,
        },
        cache: 'no-store',
      });
    } catch {
      if (transportMode === 'unknown') {
        transportMode = 'local';
        const store = loadLocalStore(roomId);
        return { events: store.getEvents(roomId, afterRev, 10000), mode: 'local' };
      }
      throw new Error('No se pudo consultar la sala.');
    }

    const contentType = res.headers.get('content-type') || '';
    if (
      res.status === 404 ||
      res.status === 405 ||
      (res.ok && !contentType.includes('application/json'))
    ) {
      // Static hosting (e.g. GitHub Pages) has no /api/team endpoint — use browser storage automatically
      transportMode = 'local';
      const store = loadLocalStore(roomId);
      return { events: store.getEvents(roomId, afterRev, 10000), mode: 'local' };
    }

    if (!res.ok) {
      throw new Error('No se pudo consultar la sala.');
    }

    transportMode = 'remote';
    const batch = (await res.json()) as RoomApiEvent[];
    for (const item of batch) {
      if (item.rev > cursor) {
        all.push(item);
        cursor = item.rev;
      }
    }
    if (batch.length < 100) break;
  }
  return { events: all, mode: 'remote' };
}

export async function postRoomEvent(
  roomId: string,
  rev: number,
  kind: RoomEventKind,
  body: Record<string, unknown>,
): Promise<{ ok: true; rev: number; mode: 'remote' | 'local' } | { ok: false; conflict: boolean; error: string }> {
  const requestId = crypto.randomUUID();

  if (transportMode === 'local') {
    const store = loadLocalStore(roomId);
    const result = store.commitEvent(roomId, { rev, kind, body, id: requestId });
    if (result.status !== 200) {
      return { ok: false, conflict: result.status === 409, error: result.error };
    }
    saveLocalStore(roomId, store);
    return { ok: true, rev: result.rev, mode: 'local' };
  }

  const payload = JSON.stringify({
    kind,
    body,
    rev,
    id: requestId,
  });
  const headers = {
    'Content-Type': 'application/json',
    'X-Demo-Room': roomId,
  };

  let res: Response;
  try {
    res = await fetch('/api/team', { method: 'POST', headers, body: payload });
  } catch {
    try {
      res = await fetch('/api/team', { method: 'POST', headers, body: payload });
    } catch {
      if (transportMode === 'unknown') {
        transportMode = 'local';
        const store = loadLocalStore(roomId);
        const result = store.commitEvent(roomId, { rev, kind, body, id: requestId });
        if (result.status !== 200) {
          return { ok: false, conflict: result.status === 409, error: result.error };
        }
        saveLocalStore(roomId, store);
        return { ok: true, rev: result.rev, mode: 'local' };
      }
      throw new Error('Sin conexión con la sala.');
    }
  }

  const contentType = res.headers.get('content-type') || '';
  if (
    res.status === 404 ||
    res.status === 405 ||
    (res.ok && !contentType.includes('application/json'))
  ) {
    transportMode = 'local';
    const store = loadLocalStore(roomId);
    const result = store.commitEvent(roomId, { rev, kind, body, id: requestId });
    if (result.status !== 200) {
      return { ok: false, conflict: result.status === 409, error: result.error };
    }
    saveLocalStore(roomId, store);
    return { ok: true, rev: result.rev, mode: 'local' };
  }

  if (!res.ok) {
    let error = 'No se confirmó el guardado';
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) error = data.error;
    } catch {
      // ignore JSON parse error
    }
    return { ok: false, conflict: res.status === 409, error };
  }

  transportMode = 'remote';
  const answer = (await res.json()) as { rev: number };
  return { ok: true, rev: answer.rev, mode: 'remote' };
}

export function downloadCsvFile(
  rows: Array<Array<string | number | boolean | null | undefined>>,
  filename: string,
  encode: (r: Array<Array<string | number | boolean | null | undefined>>) => string,
): void {
  const csv = encode(rows);
  const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
