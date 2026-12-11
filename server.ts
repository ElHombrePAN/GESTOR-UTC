import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  InMemoryRoomStore,
  ROOM_UUID_PATTERN,
  type RoomEventKind,
  type RoomStoreSnapshot,
} from './src/lib/roomStore.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.resolve(DATA_DIR, 'rooms.json');

const store = new InMemoryRoomStore();

function loadPersistedRooms(): void {
  try {
    if (!DATA_FILE.startsWith(DATA_DIR + path.sep)) return;
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as RoomStoreSnapshot;
      store.loadSnapshot(parsed);
    }
  } catch {
    // Start with empty rooms if snapshot is unreadable
  }
}

function savePersistedRooms(): void {
  try {
    if (!DATA_FILE.startsWith(DATA_DIR + path.sep)) return;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = path.resolve(DATA_DIR, 'rooms.json.tmp');
    if (!tmp.startsWith(DATA_DIR + path.sep)) return;
    fs.writeFileSync(tmp, JSON.stringify(store.toSnapshot()), 'utf8');
    fs.renameSync(tmp, DATA_FILE);
  } catch {
    // Non-fatal in read-only environments; in-memory store still serves the session
  }
}

loadPersistedRooms();

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  app.get('/api/team', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const room = String(req.header('X-Demo-Room') || '');
    if (!ROOM_UUID_PATTERN.test(room)) {
      res.status(400).json({ error: 'Sala inválida' });
      return;
    }
    const after = Number(req.query.after || 0);
    const events = store.getEvents(room, after, 100);
    res.json(events);
  });

  app.post('/api/team', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const room = String(req.header('X-Demo-Room') || '');
    if (!ROOM_UUID_PATTERN.test(room)) {
      res.status(400).json({ error: 'Sala inválida' });
      return;
    }

    const body = req.body as {
      rev?: number;
      kind?: RoomEventKind;
      body?: Record<string, unknown>;
      id?: string;
    };

    const result = store.commitEvent(room, {
      rev: Number(body?.rev),
      kind: body?.kind as RoomEventKind,
      body: body?.body as Record<string, unknown>,
      id: String(body?.id || ''),
    });

    if (result.status !== 200) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    savePersistedRooms();
    res.status(200).json({ rev: result.rev });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gestor UTC demo listening on http://0.0.0.0:${PORT}`);
  });
}

createServer();
