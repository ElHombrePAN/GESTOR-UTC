import {
  InMemoryRoomStore,
  MAX_PAYLOAD_BYTES,
  measurePayloadBytes,
  RECOMMENDED_CHUNK_BYTES,
  type RoomEventKind,
  type StoredRoomEvent,
} from './roomStore.ts';
import type { CutRecord } from './types.ts';

const ROOM_PATTERN = /^[a-f0-9-]{36}$/;
const LOCAL_PREFIX = 'utc-local-room-events:';
const ESTIMATED_LOCAL_STORAGE_LIMIT = 4_800_000;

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

export function estimateLocalStorageBudget(roomId: string): {
  usedBytes: number;
  roomBytes: number;
  estimatedLimitBytes: number;
  remainingBytes: number;
} {
  let usedBytes = 0;
  let roomBytes = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      const v = window.localStorage.getItem(k) || '';
      const bytes = new TextEncoder().encode(k + v).length;
      usedBytes += bytes;
      if (k === LOCAL_PREFIX + roomId) roomBytes = bytes;
    }
  } catch {
    // ignore storage access issues
  }
  return {
    usedBytes,
    roomBytes,
    estimatedLimitBytes: ESTIMATED_LOCAL_STORAGE_LIMIT,
    remainingBytes: Math.max(0, ESTIMATED_LOCAL_STORAGE_LIMIT - usedBytes),
  };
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

function saveLocalStore(
  roomId: string,
  store: InMemoryRoomStore,
): { ok: true; bytes: number } | { ok: false; error: string } {
  try {
    const snap = store.toSnapshot();
    const list = snap.rooms[roomId] || [];
    const serialized = JSON.stringify(list);
    const bytes = new TextEncoder().encode(serialized).length;
    window.localStorage.setItem(LOCAL_PREFIX + roomId, serialized);
    return { ok: true, bytes };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.code === 22 || err.code === 1014);
    return {
      ok: false,
      error: isQuota
        ? 'El almacenamiento local del navegador llegó a su límite (~5 MB). Se conservó el corte anterior intacto; usa la sala compartida del servidor o reduce el tamaño del corte local.'
        : 'No se pudo guardar en el almacenamiento local del navegador. El corte anterior se conserva intacto.',
    };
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
    return { events: store.getEvents(roomId, afterRev, 20000), mode: 'local' };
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
        return { events: store.getEvents(roomId, afterRev, 20000), mode: 'local' };
      }
      throw new Error('No se pudo consultar la sala.');
    }

    const contentType = res.headers.get('content-type') || '';
    if (
      res.status === 404 ||
      res.status === 405 ||
      (res.ok && !contentType.includes('application/json'))
    ) {
      transportMode = 'local';
      const store = loadLocalStore(roomId);
      return { events: store.getEvents(roomId, afterRev, 20000), mode: 'local' };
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
    if (batch.length < 500) break;
  }
  return { events: all, mode: 'remote' };
}

export async function postRoomEvent(
  roomId: string,
  rev: number,
  kind: RoomEventKind,
  body: Record<string, unknown>,
  explicitRequestId?: string,
): Promise<
  | { ok: true; rev: number; mode: 'remote' | 'local' }
  | { ok: false; conflict: boolean; error: string }
> {
  const requestId = explicitRequestId || crypto.randomUUID();

  if (transportMode === 'local') {
    const store = loadLocalStore(roomId);
    const result = store.commitEvent(roomId, { rev, kind, body, id: requestId });
    if (result.status !== 200) {
      return { ok: false, conflict: result.status === 409, error: result.error };
    }
    const saved = saveLocalStore(roomId, store);
    if (!saved.ok) {
      return { ok: false, conflict: false, error: saved.error };
    }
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
        const saved = saveLocalStore(roomId, store);
        if (!saved.ok) {
          return { ok: false, conflict: false, error: saved.error };
        }
        return { ok: true, rev: result.rev, mode: 'local' };
      }
      return {
        ok: false,
        conflict: false,
        error: 'Sin conexión con la sala. El corte anterior se conserva intacto; puedes reintentar.',
      };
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
    const saved = saveLocalStore(roomId, store);
    if (!saved.ok) {
      return { ok: false, conflict: false, error: saved.error };
    }
    return { ok: true, rev: result.rev, mode: 'local' };
  }

  if (!res.ok) {
    let error = `No se confirmó el guardado (HTTP ${res.status}).`;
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

export function splitRowsIntoSafeChunks(
  rows: Array<Record<string, unknown>>,
  maxBytesPerChunk = RECOMMENDED_CHUNK_BYTES,
): Array<Array<Record<string, unknown>>> {
  if (!rows.length) return [[]];
  const chunks: Array<Array<Record<string, unknown>>> = [];
  let current: Array<Record<string, unknown>> = [];
  let currentBytes = 256;

  for (const row of rows) {
    const rowBytes = measurePayloadBytes(row) + 2;
    if (current.length > 0 && (currentBytes + rowBytes > maxBytesPerChunk || current.length >= 1200)) {
      chunks.push(current);
      current = [];
      currentBytes = 256;
    }
    current.push(row);
    currentBytes += rowBytes;
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

export interface ChunkedCutProgress {
  phase: 'chunking' | 'committing' | 'done' | 'error';
  completedChunks: number;
  totalChunks: number;
  bytesSent: number;
  totalBytes: number;
  uploadId: string;
  failedChunkIndex?: number;
  error?: string;
}

export async function postChunkedCut(params: {
  roomId: string;
  startRev: number;
  rows: Array<Record<string, unknown>>;
  cut: CutRecord;
  scope: 'full' | 'partial';
  uploadId?: string;
  startFromChunk?: number;
  onProgress?: (p: ChunkedCutProgress) => void;
}): Promise<
  | { ok: true; rev: number; mode: 'remote' | 'local'; chunkCount: number; totalBytes: number; uploadId: string }
  | { ok: false; conflict: boolean; error: string; rev: number; uploadId: string; failedChunkIndex: number }
> {
  const uploadId = params.uploadId || `cut-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const totalBytes = measurePayloadBytes({ rows: params.rows, cut: params.cut });

  // Fast path: small cuts under safe limit can still use single-shot 'cut' event (100% backward compatible!)
  if (totalBytes <= Math.min(RECOMMENDED_CHUNK_BYTES, MAX_PAYLOAD_BYTES * 0.6)) {
    params.onProgress?.({
      phase: 'committing',
      completedChunks: 0,
      totalChunks: 1,
      bytesSent: 0,
      totalBytes,
      uploadId,
    });
    const res = await postRoomEvent(
      params.roomId,
      params.startRev,
      'cut',
      {
        rows: params.rows,
        cut: { ...params.cut, scope: params.scope, chunkCount: 1, payloadBytes: totalBytes, uploadId },
      },
      `${uploadId}:single`,
    );
    if (!res.ok) {
      params.onProgress?.({
        phase: 'error',
        completedChunks: 0,
        totalChunks: 1,
        bytesSent: 0,
        totalBytes,
        uploadId,
        failedChunkIndex: 0,
        error: res.error,
      });
      return { ...res, rev: params.startRev, uploadId, failedChunkIndex: 0 };
    }
    params.onProgress?.({
      phase: 'done',
      completedChunks: 1,
      totalChunks: 1,
      bytesSent: totalBytes,
      totalBytes,
      uploadId,
    });
    return {
      ok: true,
      rev: res.rev,
      mode: res.mode,
      chunkCount: 1,
      totalBytes,
      uploadId,
    };
  }

  // Chunked path for large cuts (e.g. 11,821 or 15,000 records)
  const chunks = splitRowsIntoSafeChunks(params.rows);
  const totalChunks = chunks.length;
  let currentRev = params.startRev;
  let lastMode: 'remote' | 'local' = 'remote';
  let bytesSent = 0;

  const startIdx = Math.max(0, params.startFromChunk || 0);
  for (let i = 0; i < startIdx; i++) {
    bytesSent += measurePayloadBytes(chunks[i]);
  }

  for (let i = startIdx; i < totalChunks; i++) {
    params.onProgress?.({
      phase: 'chunking',
      completedChunks: i,
      totalChunks,
      bytesSent,
      totalBytes,
      uploadId,
    });
    const chunkBody = {
      uploadId,
      chunkIndex: i,
      totalChunks,
      scope: params.scope,
      rows: chunks[i],
    };
    const res = await postRoomEvent(
      params.roomId,
      currentRev,
      'cut_chunk',
      chunkBody,
      `${uploadId}:chunk:${i}`,
    );
    if (!res.ok) {
      params.onProgress?.({
        phase: 'error',
        completedChunks: i,
        totalChunks,
        bytesSent,
        totalBytes,
        uploadId,
        failedChunkIndex: i,
        error: res.error,
      });
      return { ...res, rev: currentRev, uploadId, failedChunkIndex: i };
    }
    currentRev = res.rev;
    lastMode = res.mode;
    bytesSent += measurePayloadBytes(chunks[i]);
  }

  params.onProgress?.({
    phase: 'committing',
    completedChunks: totalChunks,
    totalChunks,
    bytesSent,
    totalBytes,
    uploadId,
  });

  // Compact cut.changes for storage efficiency on massive 15k cuts (preserve first 500 detailed entries + summary counts)
  const compactCut: CutRecord = {
    ...params.cut,
    scope: params.scope,
    chunkCount: totalChunks,
    payloadBytes: totalBytes,
    uploadId,
    changes:
      measurePayloadBytes(params.cut.changes) > 350_000
        ? params.cut.changes.slice(0, 500)
        : params.cut.changes,
  };

  const commitRes = await postRoomEvent(
    params.roomId,
    currentRev,
    'cut_commit',
    {
      uploadId,
      totalChunks,
      scope: params.scope,
      cut: compactCut,
    },
    `${uploadId}:commit`,
  );

  if (!commitRes.ok) {
    params.onProgress?.({
      phase: 'error',
      completedChunks: totalChunks,
      totalChunks,
      bytesSent,
      totalBytes,
      uploadId,
      failedChunkIndex: totalChunks,
      error: commitRes.error,
    });
    return { ...commitRes, rev: currentRev, uploadId, failedChunkIndex: totalChunks };
  }

  params.onProgress?.({
    phase: 'done',
    completedChunks: totalChunks,
    totalChunks,
    bytesSent: totalBytes,
    totalBytes,
    uploadId,
  });

  return {
    ok: true,
    rev: commitRes.rev,
    mode: commitRes.mode || lastMode,
    chunkCount: totalChunks,
    totalBytes,
    uploadId,
  };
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
