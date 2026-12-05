#!/usr/bin/env node
/* global process, setInterval, clearInterval, setTimeout, clearTimeout, URL, Buffer */
import { createServer } from 'node:http';
import {
  readFileSync,
  existsSync,
  readdirSync,
  statSync,
  watch,
  openSync,
  readSync,
  closeSync,
  writeFileSync,
  mkdirSync,
  unlinkSync,
} from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const STATIC_DIR = __dirname;
const TOPICS_DIR = process.env.TOPICS_DIR || join(__dirname, '..', '..', '.learn', 'topics');
const PORT = parseInt(process.env.PORT || '24278', 10);
/** Resume / LinkedIn files for skill matching: <.learn>/profile/ (personal data — keep out of git). */
const PROFILE_DIR = join(dirname(resolve(TOPICS_DIR)), 'profile');
const TARGET_FILE = join(dirname(resolve(TOPICS_DIR)), 'target.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  // pdf.js loads its worker as an ES module (.mjs): browsers refuse module
  // scripts served as application/octet-stream, which breaks PDF resume upload.
  '.mjs': 'application/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff': 'font/woff',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

/**
 * Detect whether a file is binary by inspecting its content (Git heuristic).
 * Reads only the first 8 000 bytes; a NUL byte (0x00) means binary.
 * Returns false on read errors so files are never hidden by accident.
 */
function isBinaryFile(filePath) {
  let fd;
  try {
    fd = openSync(filePath, 'r');
    const buf = Buffer.alloc(8000);
    const bytesRead = readSync(fd, buf, 0, 8000, 0);
    return buf.slice(0, bytesRead).includes(0);
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        /* ignore */
      }
    }
  }
}

const EXCLUDED_NAMES = new Set(['.learn', '.git', '.idea', 'node_modules']);

function isExcluded(name) {
  return name.startsWith('.') || EXCLUDED_NAMES.has(name);
}

function walkDir(dirPath, relativePrefix, includeBinary, filterFn, results) {
  if (!existsSync(dirPath)) return;
  const entries = readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (isExcluded(entry.name) || entry.isSymbolicLink()) continue;
    const relativePath = relativePrefix ? `${relativePrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      walkDir(join(dirPath, entry.name), relativePath, includeBinary, filterFn, results);
    } else if (entry.isFile()) {
      if (filterFn(entry.name) && (includeBinary || !isBinaryFile(join(dirPath, entry.name)))) {
        results.push(relativePath);
      }
    }
  }
}

function scanTopicFiles(topicDir) {
  const files = { sessions: [], exercises: [], quizzes: [], reports: [] };
  walkDir(
    join(topicDir, 'sessions'),
    'sessions',
    true,
    (name) => name.toLowerCase().endsWith('.md'),
    files.sessions,
  );
  walkDir(join(topicDir, 'exercises'), 'exercises', false, () => true, files.exercises);
  walkDir(
    join(topicDir, 'quizzes'),
    'quizzes',
    true,
    (name) => name.toLowerCase().endsWith('.json'),
    files.quizzes,
  );
  // AI-written course reports, e.g. reports/review-YYYY-MM-DD.md from /learn:review
  walkDir(
    join(topicDir, 'reports'),
    'reports',
    true,
    (name) => name.toLowerCase().endsWith('.md'),
    files.reports,
  );
  return files;
}

function json(res, data, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function serveStatic(res, pathname) {
  const rawPath = join(STATIC_DIR, pathname);
  const filePath = resolve(rawPath);
  if (!filePath.startsWith(resolve(STATIC_DIR))) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }
  try {
    const stat = statSync(filePath);
    if (stat.isDirectory()) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    const ext = extname(filePath).toLowerCase();
    const contentType = MIME[ext] || 'application/octet-stream';
    const content = readFileSync(filePath);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=3600',
    });
    res.end(content);
  } catch {
    res.writeHead(500);
    res.end('Internal Server Error');
  }
}

function safeReadJson(filePath) {
  try {
    return JSON.parse(readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

function safeReadText(filePath) {
  try {
    return readFileSync(filePath, 'utf-8');
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/*  Profile uploads (resume / LinkedIn) for skill matching             */
/* ------------------------------------------------------------------ */

const PROFILE_KINDS = new Set(['resume', 'linkedin', 'avatar']);
const PROFILE_EXTS = new Set(['.pdf', '.docx', '.txt', '.md']);
/** The sidebar account photo: images only. */
const AVATAR_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const extsFor = (kind) => (kind === 'avatar' ? AVATAR_EXTS : PROFILE_EXTS);
const PROFILE_MAX_BYTES = 10 * 1024 * 1024;

/**
 * Writes are only accepted from this machine, from a page served by localhost,
 * with a custom header (which a cross-site form cannot send without a CORS
 * preflight this server never approves).
 */
function isTrustedWrite(req) {
  const remote = req.socket.remoteAddress || '';
  const loopback = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
  if (!loopback) return false;
  if (req.headers['x-learn-anything'] !== '1') return false;
  const origin = req.headers.origin;
  if (origin) {
    try {
      const { hostname } = new URL(origin);
      if (hostname !== 'localhost' && hostname !== '127.0.0.1' && hostname !== '[::1]')
        return false;
    } catch {
      return false;
    }
  }
  return true;
}

const PROFILE_META = 'profile.json';

/**
 * { linkedinUrl, name, email } — the LinkedIn link is kept for reference (it
 * can't be read without sign-in); name and email label the sidebar account.
 */
function readProfileMeta() {
  const meta = safeReadJson(join(PROFILE_DIR, PROFILE_META));
  return meta && typeof meta === 'object' ? meta : {};
}

function isLinkedinUrl(value) {
  try {
    const u = new URL(value);
    return (
      u.protocol === 'https:' &&
      (u.hostname === 'linkedin.com' || u.hostname.endsWith('.linkedin.com')) &&
      u.pathname.startsWith('/in/')
    );
  } catch {
    return false;
  }
}

function profileResponse() {
  const meta = readProfileMeta();
  return {
    files: listProfileFiles(),
    linkedinUrl: meta.linkedinUrl || null,
    name: meta.name || null,
    email: meta.email || null,
  };
}

function listProfileFiles() {
  if (!existsSync(PROFILE_DIR)) return [];
  return readdirSync(PROFILE_DIR, { withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => {
      const ext = extname(e.name).toLowerCase();
      const kind = e.name.slice(0, e.name.length - ext.length);
      if (!PROFILE_KINDS.has(kind) || !extsFor(kind).has(ext)) return null;
      const st = statSync(join(PROFILE_DIR, e.name));
      return { kind, name: e.name, size: st.size, updated: st.mtime.toISOString() };
    })
    .filter(Boolean);
}

function removeProfileKind(kind) {
  for (const f of listProfileFiles()) {
    if (f.kind === kind) unlinkSync(join(PROFILE_DIR, f.name));
  }
}

function readBody(req, limit) {
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('too-large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolveBody(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/**
 * GET    /api/profile                         → { files: [...] }
 * POST   /api/profile?kind=resume&ext=.pdf    → raw file body
 * POST   /api/profile?kind=linkedin&ext=.txt  → raw text body (pasted profile)
 * DELETE /api/profile?kind=resume
 */
async function handleProfile(req, res, url) {
  if (req.method === 'GET') {
    return json(res, profileResponse());
  }
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    return json(res, { error: 'Method not allowed' }, 405);
  }
  if (!isTrustedWrite(req)) {
    return json(res, { error: 'Forbidden' }, 403);
  }
  const kind = url.searchParams.get('kind') || '';
  if (!PROFILE_KINDS.has(kind)) {
    return json(res, { error: 'kind must be resume, linkedin or avatar' }, 400);
  }
  if (req.method === 'DELETE') {
    removeProfileKind(kind);
    return json(res, profileResponse());
  }
  const ext = (url.searchParams.get('ext') || '').toLowerCase();
  if (!extsFor(kind).has(ext)) {
    return json(
      res,
      {
        error:
          kind === 'avatar'
            ? 'Use a .png, .jpg or .webp image'
            : 'Use a .pdf, .docx, .txt or .md file',
      },
      400,
    );
  }
  let body;
  try {
    body = await readBody(req, PROFILE_MAX_BYTES);
  } catch {
    return json(res, { error: 'File is larger than 10 MB' }, 413);
  }
  if (body.length === 0) {
    return json(res, { error: 'Empty file' }, 400);
  }
  mkdirSync(PROFILE_DIR, { recursive: true });
  removeProfileKind(kind);
  writeFileSync(join(PROFILE_DIR, `${kind}${ext}`), body);
  return json(res, profileResponse());
}

const PROFILE_TYPES = {
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

/** GET /api/profile/file?kind=resume — preview for the onboarding page, this machine only. */
function serveProfileFile(req, res, url) {
  const remote = req.socket.remoteAddress || '';
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote)) {
    return json(res, { error: 'Forbidden' }, 403);
  }
  const kind = url.searchParams.get('kind') || '';
  const file = listProfileFiles().find((f) => f.kind === kind);
  if (!file) return json(res, { error: 'Not found' }, 404);
  const ext = extname(file.name).toLowerCase();
  res.writeHead(200, {
    'Content-Type': PROFILE_TYPES[ext] || 'application/octet-stream',
    'Content-Disposition': 'inline',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(readFileSync(join(PROFILE_DIR, file.name)));
}

/** PUT /api/profile/meta  { linkedinUrl?, name?, email? } — only the keys sent change. */
async function handleProfileMeta(req, res) {
  if (req.method !== 'PUT') return json(res, { error: 'Method not allowed' }, 405);
  if (!isTrustedWrite(req)) return json(res, { error: 'Forbidden' }, 403);
  let body;
  try {
    body = JSON.parse((await readBody(req, 16 * 1024)).toString('utf-8'));
  } catch {
    return json(res, { error: 'Invalid JSON' }, 400);
  }
  const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const meta = readProfileMeta();
  if (body && 'name' in body) meta.name = text(body.name, 80) || undefined;
  if (body && 'email' in body) {
    const email = text(body.email, 120);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json(res, { error: 'That email address doesn’t look right' }, 400);
    }
    meta.email = email || undefined;
  }
  const url = body && 'linkedinUrl' in body ? text(body.linkedinUrl, 300) : meta.linkedinUrl;
  if (url && !isLinkedinUrl(url)) {
    return json(
      res,
      { error: 'Use a LinkedIn profile link like https://www.linkedin.com/in/your-name/' },
      400,
    );
  }
  meta.linkedinUrl = url || undefined;
  mkdirSync(PROFILE_DIR, { recursive: true });
  writeFileSync(join(PROFILE_DIR, PROFILE_META), JSON.stringify(meta, null, 2));
  return json(res, profileResponse());
}

/**
 * GET /api/target → <.learn>/target.json (the learner's target role and skill gaps)
 * PUT /api/target   { version: 1, target, skills, ... }
 */
async function handleTarget(req, res) {
  if (req.method === 'GET') {
    const data = safeReadJson(TARGET_FILE);
    return data ? json(res, data) : json(res, { error: 'No target yet' }, 404);
  }
  if (req.method !== 'PUT') return json(res, { error: 'Method not allowed' }, 405);
  if (!isTrustedWrite(req)) return json(res, { error: 'Forbidden' }, 403);
  let body;
  try {
    body = JSON.parse((await readBody(req, 256 * 1024)).toString('utf-8'));
  } catch {
    return json(res, { error: 'Invalid JSON' }, 400);
  }
  if (body?.version !== 1 || !body.target || !Array.isArray(body.skills)) {
    return json(res, { error: 'Expected a version 1 gap list' }, 400);
  }
  mkdirSync(dirname(TARGET_FILE), { recursive: true });
  writeFileSync(TARGET_FILE, JSON.stringify(body, null, 2));
  return json(res, { ok: true });
}

/* ------------------------------------------------------------------ */
/*  File watcher → SSE                                                 */
/* ------------------------------------------------------------------ */

const sseClients = new Set();

function broadcastReload() {
  searchIndexCache = null;
  for (const res of sseClients) {
    try {
      res.write('data: reload\n\n');
    } catch {
      sseClients.delete(res);
    }
  }
}

let heartbeatTimer = null;

function startHeartbeat() {
  if (heartbeatTimer) return;
  heartbeatTimer = setInterval(() => {
    for (const res of sseClients) {
      try {
        res.write(': heartbeat\n\n');
      } catch {
        sseClients.delete(res);
      }
    }
    if (sseClients.size === 0) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  }, 15000);
}

let watcherReady = false;

function startWatcher() {
  if (watcherReady) return;
  watcherReady = true;
  try {
    let timer;
    watch(TOPICS_DIR, { recursive: true }, (_event, _filename) => {
      clearTimeout(timer);
      timer = setTimeout(broadcastReload, 200);
    });
  } catch {
    // topics dir may not exist yet
  }
}

/* ------------------------------------------------------------------ */
/*  API: topic summaries                                               */
/* ------------------------------------------------------------------ */

function buildTopicSummaries() {
  const summaries = [];
  if (!existsSync(TOPICS_DIR)) return summaries;
  const entries = readdirSync(TOPICS_DIR, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const slug = entry.name;
    const state = safeReadJson(join(TOPICS_DIR, slug, 'state.json'));
    if (!state) continue;
    const allConcepts = (state.domains || []).flatMap((d) => d.concepts || []);
    const total = allConcepts.length;
    const mastered = allConcepts.filter((c) => c.status === 'mastered').length;
    summaries.push({
      slug,
      name: state.topic || slug,
      domainCount: (state.domains || []).length,
      totalConcepts: total,
      masteredCount: mastered,
      percentage: total > 0 ? Math.round((mastered / total) * 100) : 0,
    });
  }
  summaries.sort((a, b) => a.name.localeCompare(b.name));
  return summaries;
}

/* ------------------------------------------------------------------ */
/*  API: topic data (state, knowledge-map, file tree)                  */
/* ------------------------------------------------------------------ */

function buildTopicData(slug) {
  const topicDir = join(TOPICS_DIR, slug);
  if (!existsSync(topicDir)) return null;

  const state = safeReadJson(join(topicDir, 'state.json'));
  const knowledgeMap = safeReadText(join(topicDir, 'knowledge-map.md')) || '';
  const files = scanTopicFiles(topicDir);
  // Skill match from /learn:match (resume/LinkedIn vs. each concept), if one has been run.
  const match = safeReadJson(join(topicDir, 'match.json'));

  return { state, knowledgeMap, files, match };
}

/** Read and return a single quiz deck JSON file with path traversal protection. */
function serveQuizDeck(res, topic, restPath) {
  const topicDir = join(TOPICS_DIR, topic);
  if (!existsSync(topicDir)) {
    return json(res, { error: 'Topic not found' }, 404);
  }
  if (restPath.includes('..')) {
    return json(res, { error: 'Forbidden' }, 403);
  }
  const quizzesRoot = resolve(join(topicDir, 'quizzes'));
  const filePath = resolve(join(quizzesRoot, restPath));
  if (!filePath.startsWith(quizzesRoot)) {
    return json(res, { error: 'Forbidden' }, 403);
  }
  if (!existsSync(filePath)) {
    return json(res, { error: 'Quiz not found' }, 404);
  }
  const data = safeReadJson(filePath);
  if (!data) {
    return json(res, { error: 'Quiz not found' }, 404);
  }
  return json(res, data);
}

/* ------------------------------------------------------------------ */
/*  API: search index                                                  */
/* ------------------------------------------------------------------ */

let searchIndexCache = null;

/** Map both domain and concept slugs → display names from a topic's state. */
function buildSlugNameMap(state) {
  const map = new Map();
  for (const domain of (state && state.domains) || []) {
    map.set(domain.slug, domain.name);
    for (const concept of domain.concepts || []) {
      map.set(concept.slug, concept.name);
    }
  }
  return map;
}

/** Collect `.md` files at root or exactly one subdirectory deep — matching the
    sidebar's two-level navigation tree (deeper nesting is not displayed, so not indexed). */
function collectMarkdownFiles(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      const subDir = join(dir, entry.name);
      for (const f of readdirSync(subDir, { withFileTypes: true })) {
        if (f.isFile() && f.name.endsWith('.md')) out.push(`${entry.name}/${f.name}`);
      }
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      out.push(entry.name);
    }
  }
  return out;
}

const HEADING_RE = /^(#{1,6})\s+(.+)$/;

/** Extract ATX headings (level 1–6), skipping fenced code blocks. */
function extractHeadings(content) {
  const out = [];
  let inFence = false;
  for (const line of content.split('\n')) {
    if (/^\s*(`{3,}|~{3,})/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(HEADING_RE);
    if (!m) continue;
    const level = m[1].length;
    const title = m[2].replace(/\s+#+$/, '').trim();
    if (title) out.push({ title, level });
  }
  return out;
}

/** Build entries for one in-scope file: a filename pseudo-entry plus its headings. */
function buildFileEntries({ filePath, apiPath, topicSlug, topicName, section, kind }) {
  const entries = [];
  const baseName = filePath.split('/').pop().replace(/\.md$/, '');
  entries.push({ title: baseName, level: 0, path: apiPath, topicSlug, topicName, section, kind });
  const content = safeReadText(filePath);
  if (content) {
    for (const { title, level } of extractHeadings(content)) {
      entries.push({ title, level, path: apiPath, topicSlug, topicName, section, kind });
    }
  }
  return entries;
}

/** Build the full flat search index across all topics. */
function buildSearchIndex() {
  const index = [];
  if (!existsSync(TOPICS_DIR)) return index;
  for (const entry of readdirSync(TOPICS_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const slug = entry.name;
    const topicDir = join(TOPICS_DIR, slug);
    const state = safeReadJson(join(topicDir, 'state.json'));
    const topicName = (state && state.topic) || slug;
    const slugName = buildSlugNameMap(state);

    // Session notes: sessions/**/*.md
    const sessionsDir = join(topicDir, 'sessions');
    for (const rel of collectMarkdownFiles(sessionsDir)) {
      const dirName = rel.includes('/') ? rel.slice(0, rel.indexOf('/')) : '';
      const section = dirName ? slugName.get(dirName) || dirName : topicName;
      index.push(
        ...buildFileEntries({
          filePath: join(sessionsDir, rel),
          apiPath: `/topics/${slug}/sessions/${rel}`,
          topicSlug: slug,
          topicName,
          section,
          kind: 'note',
        }),
      );
    }

    // Knowledge map: knowledge-map.md
    const kmPath = join(topicDir, 'knowledge-map.md');
    if (existsSync(kmPath)) {
      index.push(
        ...buildFileEntries({
          filePath: kmPath,
          apiPath: `/topics/${slug}/knowledge-map.md`,
          topicSlug: slug,
          topicName,
          section: 'Knowledge Map',
          kind: 'knowledge-map',
        }),
      );
    }

    // Exercise docs: exercises/**/*.md
    const exercisesDir = join(topicDir, 'exercises');
    for (const rel of collectMarkdownFiles(exercisesDir)) {
      const dirName = rel.includes('/') ? rel.slice(0, rel.indexOf('/')) : '';
      const section = dirName ? slugName.get(dirName) || dirName : topicName;
      index.push(
        ...buildFileEntries({
          filePath: join(exercisesDir, rel),
          apiPath: `/topics/${slug}/exercises/${rel}`,
          topicSlug: slug,
          topicName,
          section,
          kind: 'exercise',
        }),
      );
    }
  }
  return index;
}

function getSearchIndex() {
  if (!searchIndexCache) searchIndexCache = buildSearchIndex();
  return searchIndexCache;
}

/* ------------------------------------------------------------------ */
/*  API: file content                                                  */
/* ------------------------------------------------------------------ */

function serveFileContent(res, url) {
  const reqUrl = new URL(url, 'http://localhost');
  let relPath = reqUrl.searchParams.get('path');
  if (!relPath) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }
  // Convert API path to filesystem path
  // API paths like: /topics/javascript/sessions/language-basics/2026-06-14.md
  // Map to filesystem: TOPICS_DIR/javascript/sessions/language-basics/2026-06-14.md
  const match = relPath.match(/^\/topics\/(.+)/);
  if (!match) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }
  const relativePart = match[1];
  if (relativePart.includes('..')) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  let filePath = join(TOPICS_DIR, relativePart);
  filePath = resolve(filePath);
  if (!filePath.startsWith(resolve(TOPICS_DIR))) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }
  try {
    const content = readFileSync(filePath, 'utf-8');
    const ext = extname(filePath).toLowerCase();
    const contentType = MIME[ext] || 'text/plain; charset=utf-8';
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  } catch {
    res.writeHead(500);
    res.end('Internal Server Error');
  }
}

/* ------------------------------------------------------------------ */
/*  HTTP Server                                                        */
/* ------------------------------------------------------------------ */

function handler(req, res) {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;

  // API routes
  if (pathname === '/api/topics') {
    return json(res, buildTopicSummaries());
  }

  const topicMatch = pathname.match(/^\/api\/topics\/([^/]+)$/);
  if (topicMatch) {
    const data = buildTopicData(decodeURIComponent(topicMatch[1]));
    if (!data) {
      return json(res, { error: 'Topic not found' }, 404);
    }
    return json(res, data);
  }

  const fileMatch = pathname.match(/^\/api\/file$/);
  if (fileMatch) {
    return serveFileContent(res, req.url);
  }

  const quizDeckMatch = pathname.match(/^\/api\/quizzes\/([^/]+)\/(.+)$/);
  if (quizDeckMatch) {
    return serveQuizDeck(
      res,
      decodeURIComponent(quizDeckMatch[1]),
      decodeURIComponent(quizDeckMatch[2]),
    );
  }

  // Career ladders: <.learn>/career-levels.json (404 → the site uses its bundled default)
  if (pathname === '/api/career-levels') {
    const data = safeReadJson(join(dirname(resolve(TOPICS_DIR)), 'career-levels.json'));
    if (!data) {
      return json(res, { error: 'No career-levels.json' }, 404);
    }
    return json(res, data);
  }

  // Certifications: <.learn>/certifications.json (404 → the site uses its bundled demo data)
  if (pathname === '/api/certifications') {
    const data = safeReadJson(join(dirname(resolve(TOPICS_DIR)), 'certifications.json'));
    if (!data) {
      return json(res, { error: 'No certifications.json' }, 404);
    }
    return json(res, data);
  }

  if (pathname === '/api/profile/file') {
    return serveProfileFile(req, res, url);
  }

  if (pathname === '/api/profile/meta') {
    handleProfileMeta(req, res).catch(() => json(res, { error: 'Save failed' }, 500));
    return;
  }

  if (pathname === '/api/profile') {
    handleProfile(req, res, url).catch(() => json(res, { error: 'Upload failed' }, 500));
    return;
  }

  if (pathname === '/api/target') {
    handleTarget(req, res).catch(() => json(res, { error: 'Save failed' }, 500));
    return;
  }

  if (pathname === '/api/search-index') {
    return json(res, getSearchIndex());
  }

  // SSE
  if (pathname === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    });
    res.write('data: connected\n\n');
    sseClients.add(res);
    startWatcher();
    startHeartbeat();
    req.on('close', () => {
      sseClients.delete(res);
    });
    return;
  }

  // SPA fallback: serve index.html for non-file paths
  if (!pathname.includes('.') || pathname === '/') {
    const indexPath = join(STATIC_DIR, 'index.html');
    if (existsSync(indexPath)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(readFileSync(indexPath, 'utf-8'));
      return;
    }
  }

  // Static files
  const cleanPath = pathname === '/' ? '/index.html' : decodeURIComponent(pathname);
  serveStatic(res, cleanPath);
}

const server = createServer(handler);
server.listen(PORT, () => {
  process.stdout.write(`SITE_READY|http://localhost:${PORT}\n`);
  startWatcher();
});

server.on('close', () => {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
});
