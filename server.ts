import express from 'express';
import dotenv from 'dotenv';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = 3000;
const MAX_FILE_BYTES = 2_147_483_648; // 2 GB = 2,147,483,648 bytes
const CHUNK_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const UPLOADS_ROOT = path.resolve(process.cwd(), '.nova-uploads');
const SESSIONS_DIR = path.resolve(UPLOADS_ROOT, 'sessions');
const CHUNKS_DIR = path.resolve(UPLOADS_ROOT, 'chunks');
const COMPLETED_DIR = path.resolve(UPLOADS_ROOT, 'completed');

for (const dir of [UPLOADS_ROOT, SESSIONS_DIR, CHUNKS_DIR, COMPLETED_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

function safeId(value: string): string | null {
  if (typeof value !== 'string') return null;
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(value)) return null;
  return value;
}

function resolveInside(baseDir: string, ...segments: string[]): string | null {
  const resolved = path.resolve(baseDir, ...segments);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}

interface UploadSession {
  uploadId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  totalChunks: number;
  expectedSha256?: string;
  uploadedChunks: number[];
  completed: boolean;
  fileId?: string;
  sha256?: string;
  createdAt: number;
}

// Simple per-IP rate limiter for GIPHY proxy
const giphyRateMap = new Map<string, { count: number; resetAt: number }>();
const giphyCache = new Map<string, { data: unknown; expiresAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = giphyRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    giphyRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 60) return false;
  entry.count += 1;
  return true;
}

function createProceduralGifDataUri(label: string, accent: string, bg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg}"/>
        <stop offset="100%" stop-color="#090B12"/>
      </linearGradient>
    </defs>
    <rect width="320" height="200" rx="16" fill="url(#g)"/>
    <circle cx="160" cy="88" r="34" fill="none" stroke="${accent}" stroke-width="3">
      <animate attributeName="r" values="28;38;28" dur="1.8s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0.9;0.35;0.9" dur="1.8s" repeatCount="indefinite"/>
    </circle>
    <circle cx="160" cy="88" r="14" fill="${accent}">
      <animate attributeName="r" values="12;16;12" dur="1.8s" repeatCount="indefinite"/>
    </circle>
    <text x="160" y="156" text-anchor="middle" fill="#F8FAFC" font-family="sans-serif" font-size="16" font-weight="600">${label.replace(/[<>&"']/g, '')}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const FALLBACK_GIFS = [
  { id: 'nova-gif-1', title: 'NOVA Wave', category: 'Приветствия', accent: '#7C3AED', bg: '#1E1B4B' },
  { id: 'nova-gif-2', title: 'Super Nova Pulse', category: 'Реакции', accent: '#06B6D4', bg: '#083344' },
  { id: 'nova-gif-3', title: 'Cosmic Cat', category: 'Котики', accent: '#3B82F6', bg: '#172554' },
  { id: 'nova-gif-4', title: 'GG Victory', category: 'Игры', accent: '#10B981', bg: '#064E3B' },
  { id: 'nova-gif-5', title: 'Party Orbit', category: 'Праздники', accent: '#EC4899', bg: '#500724' },
  { id: 'nova-gif-6', title: 'LOL Signal', category: 'Смешные', accent: '#F59E0B', bg: '#451A03' },
  { id: 'nova-gif-7', title: 'Pure Joy', category: 'Эмоции', accent: '#8B5CF6', bg: '#2E1065' },
  { id: 'nova-gif-8', title: 'To The Moon', category: 'Мемы', accent: '#14B8A6', bg: '#042F2E' },
].map((item) => ({
  id: item.id,
  title: item.title,
  category: item.category,
  url: createProceduralGifDataUri(item.title, item.accent, item.bg),
  previewUrl: createProceduralGifDataUri(item.title, item.accent, item.bg),
  width: 320,
  height: 200,
}));

async function startServer() {
  const app = express();

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, maxFileBytes: MAX_FILE_BYTES });
  });

  // WebRTC ICE/STUN/TURN Configuration
  app.get('/api/rtc/config', (_req, res) => {
    const iceServers: Array<{ urls: string | string[]; username?: string; credential?: string }> = [
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    ];
    if (process.env.TURN_URL) {
      iceServers.push({
        urls: process.env.TURN_URL,
        username: process.env.TURN_USERNAME || undefined,
        credential: process.env.TURN_CREDENTIAL || undefined,
      });
    }
    res.json({
      iceServers,
      turnConfigured: Boolean(process.env.TURN_URL),
      sfuModeThreshold: 4,
    });
  });

  // GIPHY Proxy Endpoints (server-side API key boundary)
  app.get('/api/giphy/trending', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Rate limit exceeded' });
      return;
    }

    const apiKey = process.env.GIPHY_API_KEY?.trim();
    const limit = Math.min(Math.max(Number(req.query.limit) || 16, 1), 32);

    if (!apiKey) {
      res.json({
        configured: false,
        items: FALLBACK_GIFS.slice(0, limit),
      });
      return;
    }

    const cacheKey = `trending:${limit}`;
    const cached = giphyCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.data);
      return;
    }

    try {
      const url = new URL('https://api.giphy.com/v1/gifs/trending');
      url.searchParams.set('api_key', apiKey);
      url.searchParams.set('limit', String(limit));
      url.searchParams.set('rating', 'pg-13');

      const response = await fetch(url.toString());
      if (!response.ok) {
        throw new Error(`GIPHY HTTP ${response.status}`);
      }
      const payload = (await response.json()) as {
        data?: Array<{
          id: string;
          title: string;
          images?: {
            fixed_height?: { url: string; width: string; height: string };
            fixed_width_small?: { url: string };
          };
        }>;
      };
      const items = (payload.data || []).map((g) => ({
        id: g.id,
        title: g.title || 'GIF',
        url: g.images?.fixed_height?.url || '',
        previewUrl: g.images?.fixed_width_small?.url || g.images?.fixed_height?.url || '',
        width: Number(g.images?.fixed_height?.width || 240),
        height: Number(g.images?.fixed_height?.height || 180),
      }));
      const result = { configured: true, items };
      giphyCache.set(cacheKey, { data: result, expiresAt: Date.now() + 5 * 60_000 });
      res.json(result);
    } catch (err) {
      res.status(502).json({
        configured: true,
        error: err instanceof Error ? err.message : 'GIPHY upstream error',
        items: FALLBACK_GIFS,
      });
    }
  });

  app.get('/api/giphy/search', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Rate limit exceeded' });
      return;
    }

    const q = String(req.query.q || '').trim().slice(0, 80);
    const limit = Math.min(Math.max(Number(req.query.limit) || 16, 1), 32);
    if (!q) {
      res.json({ configured: Boolean(process.env.GIPHY_API_KEY), items: FALLBACK_GIFS });
      return;
    }

    const apiKey = process.env.GIPHY_API_KEY?.trim();
    if (!apiKey) {
      const lower = q.toLowerCase();
      const filtered = FALLBACK_GIFS.filter(
        (g) => g.title.toLowerCase().includes(lower) || g.category.toLowerCase().includes(lower)
      );
      res.json({
        configured: false,
        items: filtered.length > 0 ? filtered : FALLBACK_GIFS,
      });
      return;
    }

    const cacheKey = `search:${q.toLowerCase()}:${limit}`;
    const cached = giphyCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.data);
      return;
    }

    try {
      const url = new URL('https://api.giphy.com/v1/gifs/search');
      url.searchParams.set('api_key', apiKey);
      url.searchParams.set('q', q);
      url.searchParams.set('limit', String(limit));
      url.searchParams.set('rating', 'pg-13');
      url.searchParams.set('lang', 'ru');

      const response = await fetch(url.toString());
      if (!response.ok) {
        throw new Error(`GIPHY HTTP ${response.status}`);
      }
      const payload = (await response.json()) as {
        data?: Array<{
          id: string;
          title: string;
          images?: {
            fixed_height?: { url: string; width: string; height: string };
            fixed_width_small?: { url: string };
          };
        }>;
      };
      const items = (payload.data || []).map((g) => ({
        id: g.id,
        title: g.title || 'GIF',
        url: g.images?.fixed_height?.url || '',
        previewUrl: g.images?.fixed_width_small?.url || g.images?.fixed_height?.url || '',
        width: Number(g.images?.fixed_height?.width || 240),
        height: Number(g.images?.fixed_height?.height || 180),
      }));
      const result = { configured: true, items };
      giphyCache.set(cacheKey, { data: result, expiresAt: Date.now() + 5 * 60_000 });
      res.json(result);
    } catch (err) {
      res.status(502).json({
        configured: true,
        error: err instanceof Error ? err.message : 'GIPHY upstream error',
        items: FALLBACK_GIFS,
      });
    }
  });

  // Chunked Resumable 2GB File Upload Engine
  app.post('/api/files/init', express.json({ limit: '64kb' }), async (req, res) => {
    const { fileName, mimeType, sizeBytes, expectedSha256 } = req.body ?? {};
    if (typeof fileName !== 'string' || !fileName.trim()) {
      res.status(400).json({ error: 'Invalid fileName' });
      return;
    }
    const sizeNum = Number(sizeBytes);
    if (!Number.isFinite(sizeNum) || sizeNum <= 0 || sizeNum > MAX_FILE_BYTES) {
      res.status(400).json({ error: 'File exceeds 2 GB (2,147,483,648 bytes) limit or is empty' });
      return;
    }

    const uploadId = crypto.randomUUID().replace(/-/g, '');
    const safeName = path.basename(fileName).slice(0, 255);
    const totalChunks = Math.max(1, Math.ceil(sizeNum / CHUNK_SIZE_BYTES));

    const session: UploadSession = {
      uploadId,
      fileName: safeName,
      mimeType: typeof mimeType === 'string' && mimeType ? mimeType.slice(0, 128) : 'application/octet-stream',
      sizeBytes: sizeNum,
      totalChunks,
      expectedSha256: typeof expectedSha256 === 'string' ? expectedSha256.toLowerCase().slice(0, 128) : undefined,
      uploadedChunks: [],
      completed: false,
      createdAt: Date.now(),
    };

    const sessionPath = resolveInside(SESSIONS_DIR, `${uploadId}.json`);
    const chunkFolder = resolveInside(CHUNKS_DIR, uploadId);
    if (!sessionPath || !chunkFolder) {
      res.status(400).json({ error: 'Invalid session path' });
      return;
    }

    await fsp.mkdir(chunkFolder, { recursive: true });
    await fsp.writeFile(sessionPath, JSON.stringify(session), 'utf8');

    res.json({
      uploadId,
      chunkSizeBytes: CHUNK_SIZE_BYTES,
      totalChunks,
      maxFileBytes: MAX_FILE_BYTES,
    });
  });

  app.get('/api/files/status/:uploadId', async (req, res) => {
    const uploadId = safeId(req.params.uploadId);
    if (!uploadId) {
      res.status(400).json({ error: 'Invalid uploadId' });
      return;
    }
    const sessionPath = resolveInside(SESSIONS_DIR, `${uploadId}.json`);
    if (!sessionPath || !fs.existsSync(sessionPath)) {
      res.status(404).json({ error: 'Upload session not found' });
      return;
    }
    const raw = await fsp.readFile(sessionPath, 'utf8');
    const session = JSON.parse(raw) as UploadSession;
    res.json(session);
  });

  app.put(
    '/api/files/chunk/:uploadId/:chunkIndex',
    express.raw({ type: '*/*', limit: '8mb' }),
    async (req, res) => {
      const uploadId = safeId(req.params.uploadId);
      const chunkIndex = Number(req.params.chunkIndex);
      if (!uploadId || !Number.isInteger(chunkIndex) || chunkIndex < 0) {
        res.status(400).json({ error: 'Invalid uploadId or chunkIndex' });
        return;
      }

      const sessionPath = resolveInside(SESSIONS_DIR, `${uploadId}.json`);
      const chunkPath = resolveInside(CHUNKS_DIR, uploadId, `chunk_${chunkIndex}.part`);
      if (!sessionPath || !chunkPath || !fs.existsSync(sessionPath)) {
        res.status(404).json({ error: 'Upload session not found' });
        return;
      }

      const session = JSON.parse(await fsp.readFile(sessionPath, 'utf8')) as UploadSession;
      if (chunkIndex >= session.totalChunks) {
        res.status(400).json({ error: 'Chunk index out of range' });
        return;
      }

      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
      await fsp.writeFile(chunkPath, buffer);

      if (!session.uploadedChunks.includes(chunkIndex)) {
        session.uploadedChunks.push(chunkIndex);
        session.uploadedChunks.sort((a, b) => a - b);
        await fsp.writeFile(sessionPath, JSON.stringify(session), 'utf8');
      }

      res.json({ ok: true, chunkIndex, uploadedCount: session.uploadedChunks.length, totalChunks: session.totalChunks });
    }
  );

  app.post('/api/files/complete/:uploadId', async (req, res) => {
    const uploadId = safeId(req.params.uploadId);
    if (!uploadId) {
      res.status(400).json({ error: 'Invalid uploadId' });
      return;
    }

    const sessionPath = resolveInside(SESSIONS_DIR, `${uploadId}.json`);
    const chunkFolder = resolveInside(CHUNKS_DIR, uploadId);
    if (!sessionPath || !chunkFolder || !fs.existsSync(sessionPath)) {
      res.status(404).json({ error: 'Upload session not found' });
      return;
    }

    const session = JSON.parse(await fsp.readFile(sessionPath, 'utf8')) as UploadSession;
    if (session.uploadedChunks.length < session.totalChunks) {
      res.status(409).json({
        error: 'Incomplete chunks',
        uploadedChunks: session.uploadedChunks.length,
        totalChunks: session.totalChunks,
      });
      return;
    }

    const fileId = `nf_${uploadId}`;
    const finalFilePath = resolveInside(COMPLETED_DIR, fileId);
    const metaPath = resolveInside(COMPLETED_DIR, `${fileId}.meta.json`);
    if (!finalFilePath || !metaPath) {
      res.status(400).json({ error: 'Invalid file destination' });
      return;
    }

    const hash = crypto.createHash('sha256');
    const writeStream = fs.createWriteStream(finalFilePath);

    try {
      for (let i = 0; i < session.totalChunks; i++) {
        const partPath = resolveInside(chunkFolder, `chunk_${i}.part`);
        if (!partPath || !fs.existsSync(partPath)) {
          throw new Error(`Missing chunk ${i}`);
        }
        const chunkData = await fsp.readFile(partPath);
        hash.update(chunkData);
        await new Promise<void>((resolve, reject) => {
          writeStream.write(chunkData, (err) => (err ? reject(err) : resolve()));
        });
      }
      await new Promise<void>((resolve, reject) => {
        writeStream.end((err?: Error | null) => (err ? reject(err) : resolve()));
      });
    } catch (err) {
      writeStream.destroy();
      res.status(500).json({ error: err instanceof Error ? err.message : 'Assembly failed' });
      return;
    }

    const sha256 = hash.digest('hex');
    if (session.expectedSha256 && session.expectedSha256 !== sha256) {
      await fsp.rm(finalFilePath, { force: true });
      res.status(422).json({ error: 'SHA-256 checksum mismatch', expected: session.expectedSha256, actual: sha256 });
      return;
    }

    session.completed = true;
    session.fileId = fileId;
    session.sha256 = sha256;
    await fsp.writeFile(sessionPath, JSON.stringify(session), 'utf8');
    await fsp.writeFile(
      metaPath,
      JSON.stringify({
        fileId,
        fileName: session.fileName,
        mimeType: session.mimeType,
        sizeBytes: session.sizeBytes,
        sha256,
        createdAt: Date.now(),
      }),
      'utf8'
    );
    await fsp.rm(chunkFolder, { recursive: true, force: true });

    res.json({
      fileId,
      fileName: session.fileName,
      mimeType: session.mimeType,
      sizeBytes: session.sizeBytes,
      sha256,
      downloadUrl: `/api/files/download/${fileId}`,
    });
  });

  app.delete('/api/files/upload/:uploadId', async (req, res) => {
    const uploadId = safeId(req.params.uploadId);
    if (!uploadId) {
      res.status(400).json({ error: 'Invalid uploadId' });
      return;
    }
    const sessionPath = resolveInside(SESSIONS_DIR, `${uploadId}.json`);
    const chunkFolder = resolveInside(CHUNKS_DIR, uploadId);
    if (sessionPath) await fsp.rm(sessionPath, { force: true });
    if (chunkFolder) await fsp.rm(chunkFolder, { recursive: true, force: true });
    res.json({ ok: true });
  });

  app.get('/api/files/download/:fileId', async (req, res) => {
    const fileId = safeId(req.params.fileId);
    if (!fileId) {
      res.status(400).json({ error: 'Invalid fileId' });
      return;
    }
    const filePath = resolveInside(COMPLETED_DIR, fileId);
    const metaPath = resolveInside(COMPLETED_DIR, `${fileId}.meta.json`);
    if (!filePath || !metaPath || !fs.existsSync(filePath) || !fs.existsSync(metaPath)) {
      res.status(404).json({ error: 'File not found' });
      return;
    }

    const meta = JSON.parse(await fsp.readFile(metaPath, 'utf8')) as {
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      sha256: string;
    };
    const stat = await fsp.stat(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    res.setHeader('Content-Type', meta.mimeType || 'application/octet-stream');
    res.setHeader('X-File-SHA256', meta.sha256);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(meta.fileName)}`);

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      if (Number.isNaN(start) || start >= fileSize || end >= fileSize || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
      res.setHeader('Content-Length', String(end - start + 1));
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.setHeader('Content-Length', String(fileSize));
    fs.createReadStream(filePath).pipe(res);
  });

  // Admin storage stats
  app.get('/api/admin/storage-stats', async (_req, res) => {
    try {
      const entries = await fsp.readdir(COMPLETED_DIR);
      let totalBytes = 0;
      let fileCount = 0;
      for (const entry of entries) {
        if (entry.endsWith('.meta.json')) continue;
        const p = resolveInside(COMPLETED_DIR, entry);
        if (p) {
          const st = await fsp.stat(p);
          totalBytes += st.size;
          fileCount += 1;
        }
      }
      res.json({ fileCount, totalBytes, maxFileBytes: MAX_FILE_BYTES });
    } catch {
      res.json({ fileCount: 0, totalBytes: 0, maxFileBytes: MAX_FILE_BYTES });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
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
    console.log(`NOVA Messenger server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NOVA Messenger server:', err);
  process.exit(1);
});
