/*
 * Local tutor helper. Serves the project at http://localhost:8787 and answers the app's tutor questions with the
 * Claude Code or Codex command-line tool, so replies come out of the learner's own Claude or ChatGPT plan.
 * It also keeps the app's progress in a file outside the project, with backups (see "Progress file").
 * Start with: node helper/tutor-helper.js [--open]   (or double-click start-tutor.cmd)
 */
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, execFileSync } = require('node:child_process');

const PORT = Number(process.env.TUTOR_PORT) || 8787;
const ROOT = path.resolve(__dirname, '..');
// The tools run in an empty folder, so no project instructions or files are picked up.
const WORK_DIR = path.join(os.tmpdir(), 'stochastic-learning-tutor');
const MAX_BODY = 256 * 1024;
const MAX_SYSTEM = 20000;
const MAX_PROMPT = 100000;
const TIMEOUT_MS = 180 * 1000;
const MAX_RUNNING = 2;
const EXE = process.platform === 'win32' ? '.exe' : '';

const BACKENDS = {
  claude: { label: 'Claude Code', models: ['opus', 'sonnet', 'haiku'], defaultModel: 'opus' },
  codex: { label: 'Codex', models: ['gpt-6-astra', 'gpt-6.1-sol', 'gpt-6-luna'], defaultModel: 'gpt-6-astra' }
};

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf'
};

// ---------- Finding the command-line tools ----------

function isFile(file) {
  try {
    return fs.statSync(file).isFile();
  } catch (e) {
    return false;
  }
}

function subdirs(parent) {
  try {
    return fs.readdirSync(parent, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => path.join(parent, d.name));
  } catch (e) {
    return [];
  }
}

// The newest installed VS Code extension whose folder starts with prefix.
function newestExtension(prefix) {
  const dirs = subdirs(path.join(os.homedir(), '.vscode', 'extensions')).filter((d) => path.basename(d).startsWith(prefix));
  return dirs.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] || null;
}

function onPath(name) {
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    if (dir && isFile(path.join(dir, name + EXE))) return path.join(dir, name + EXE);
  }
  return null;
}

// TUTOR_CLAUDE / TUTOR_CODEX override the search; otherwise PATH, then the copy bundled with the VS Code extension.
function findCli(backend) {
  const override = process.env[backend === 'claude' ? 'TUTOR_CLAUDE' : 'TUTOR_CODEX'];
  if (override) return isFile(override) ? override : null;
  const found = onPath(backend);
  if (found) return found;
  if (backend === 'claude') {
    const ext = newestExtension('anthropic.claude-code-');
    const file = ext && path.join(ext, 'resources', 'native-binary', 'claude' + EXE);
    return file && isFile(file) ? file : null;
  }
  const ext = newestExtension('openai.chatgpt-');
  if (!ext) return null;
  for (const dir of subdirs(path.join(ext, 'bin'))) {
    if (isFile(path.join(dir, 'codex' + EXE))) return path.join(dir, 'codex' + EXE);
  }
  return null;
}

// ---------- Asking a tool ----------

// Codex features that give the model tools (shell, code mode with file access, browser, plugins, agents ...).
// Without them its remaining file tools fail closed; the read-only sandbox stays as a second line.
const CODEX_OFF = ['shell_tool', 'unified_exec', 'code_mode_host', 'apps', 'plugins', 'remote_plugin', 'browser_use',
  'browser_use_external', 'browser_use_full_cdp_access', 'computer_use', 'image_generation', 'multi_agent', 'view_image',
  'goals', 'skill_search', 'tool_suggest', 'hooks', 'in_app_local_automation', 'sleep_tool', 'workspace_dependencies',
  'skill_mcp_dependency_install'];

// No tools, no project files, no saved session: the model only reads the prompt and writes a reply.
function cliArgs(backend, model, system, outFile) {
  if (backend === 'claude') {
    return ['-p', '--tools', '', '--restricted', '--strict-mcp-config', '--no-session-persistence',
      '--output-format', 'json', '--model', model, '--effort', 'low', '--system-prompt', system];
  }
  return ['exec', '--skip-git-repo-check', '--ephemeral', '--ignore-user-config', '--ignore-rules',
    '-s', 'read-only', '-C', WORK_DIR, '-m', model, '-c', 'model_reasoning_effort="low"', '-c', 'web_search="disabled"']
    .concat(...CODEX_OFF.map((f) => ['--disable', f]))
    .concat(['-c', 'developer_instructions=' + JSON.stringify(system), '-o', outFile, '-']);
}

// API keys in the environment would switch the tools from the subscription to pay-per-use billing.
function childEnv() {
  const env = Object.assign({}, process.env);
  for (const key of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'OPENAI_API_KEY', 'CODEX_API_KEY', 'CLAUDECODE']) delete env[key];
  return env;
}

const tail = (text) => String(text || '').trim().split('\n').slice(-4).join(' ').slice(0, 400);

function parseReply(backend, code, stdout, stderr, fileText) {
  if (backend === 'claude') {
    let data;
    try {
      data = JSON.parse(stdout);
    } catch (e) {
      throw new Error('Claude Code did not answer (' + (tail(stderr || stdout) || 'exit code ' + code) + ')');
    }
    if (data.is_error || data.subtype !== 'success' || typeof data.result !== 'string') {
      throw new Error('Claude Code: ' + (tail(data.result) || data.subtype || 'error'));
    }
    return data.result.trim();
  }
  const text = String(fileText || '').trim();
  if (!text) throw new Error('Codex did not answer (' + (tail(stderr) || 'exit code ' + code) + ')');
  return text;
}

function ask(backend, model, system, prompt, signal) {
  return new Promise((resolve, reject) => {
    const exe = findCli(backend);
    if (!exe) {
      reject(new Error(BACKENDS[backend].label + ' was not found on this computer.'));
      return;
    }
    fs.mkdirSync(WORK_DIR, { recursive: true });
    const outFile = path.join(WORK_DIR, 'reply-' + crypto.randomUUID() + '.txt');
    const child = spawn(exe, cliArgs(backend, model, system, outFile), { cwd: WORK_DIR, env: childEnv(), windowsHide: true });
    let stdout = '';
    let stderr = '';
    let stopped = '';
    const stop = (why) => {
      stopped = why;
      child.kill();
    };
    const timer = setTimeout(() => stop('timed out'), TIMEOUT_MS);
    const onAbort = () => stop('cancelled');
    if (signal) signal.addEventListener('abort', onAbort);
    child.stdout.on('data', (d) => { if (stdout.length < 1e6) stdout += d; });
    child.stderr.on('data', (d) => { if (stderr.length < 1e5) stderr += d; });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
      let fileText = '';
      try {
        fileText = fs.readFileSync(outFile, 'utf8');
      } catch (e) {
        // Only Codex writes the reply file.
      }
      fs.rmSync(outFile, { force: true });
      if (stopped) {
        reject(new Error('The request ' + stopped + '.'));
        return;
      }
      try {
        resolve(parseReply(backend, code, stdout, stderr, fileText));
      } catch (err) {
        reject(err);
      }
    });
    child.stdin.on('error', () => {});
    child.stdin.end(prompt);
  });
}

// ---------- Request checks ----------

const ORIGINS = ['http://localhost:' + PORT, 'http://127.0.0.1:' + PORT];
const HOSTS = ['localhost:' + PORT, '127.0.0.1:' + PORT];

/*
 * Only the app served by this helper may ask: the Host header blocks DNS rebinding, the Origin header blocks
 * other websites, and requiring JSON forces a CORS preflight that this server never approves.
 * Returns null when the request is allowed, else [status, message].
 */
function checkRequest(req, isApi) {
  if (!HOSTS.includes(req.headers.host)) return [403, 'Unknown host.'];
  // A browser names the page that asks whenever it is another one; reading the API is for the app alone, too.
  if (isApi && req.headers.origin !== undefined && !ORIGINS.includes(req.headers.origin)) {
    return [403, 'Requests are only accepted from the app at ' + ORIGINS[0] + '/app/.'];
  }
  if (!isApi || req.method !== 'POST') return null;
  if (!ORIGINS.includes(req.headers.origin)) return [403, 'Requests are only accepted from the app at ' + ORIGINS[0] + '/app/.'];
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) return [415, 'Expected JSON.'];
  return null;
}

// Maps a URL path to a file inside the project; no dot files or folders (.git), nothing outside the project.
function staticPath(urlPath) {
  let rel;
  try {
    rel = decodeURIComponent(String(urlPath).split(/[?#]/)[0]);
  } catch (e) {
    return null;
  }
  if (rel.includes('\0')) return null;
  const parts = rel.split(/[\\/]+/).filter(Boolean);
  if (parts.some((p) => p.startsWith('.') || p.includes(':'))) return null;
  const file = path.join(ROOT, ...parts);
  return file === ROOT || file.startsWith(ROOT + path.sep) ? file : null;
}

// ---------- Progress file ----------

/*
 * The app served here keeps its progress in progress.json, in a folder outside the project: by default
 * "Stochastic Learning" in the user's Documents; the app can change it, for example to a OneDrive folder that
 * carries the progress to another computer. The chosen folder is remembered in helper/config.json (ignored by git).
 * Inside that folder only progress.json (through a temporary file that is then renamed, so the file is always
 * whole) and the backups in backups/ are written.
 *
 * Every version of the file has a revision, a hash of its text. A save names the revision it was based on and
 * is refused (conflict: true, with the current file) when the file has changed since, so the app merges first and
 * never writes older progress over newer. Such outcomes of normal use (a conflict, a folder that cannot be used)
 * are answered with status 200 and ok: false, since a browser reports every error status in its console. The
 * file's "lineage" lists the revisions it descends from (the last 1000, on one line at the end); the app merges
 * with the version it last saw as the common base only when that version is among them.
 *
 * Backups: the last version of each earlier day (day-YYYY-MM-DD.json, the newest 14) and the version a save
 * replaces, at most one every ten minutes and always before a reset, an import or a restore replaces the
 * progress (save-YYYY-MM-DD_HH-MM-SS.json, the newest 10).
 */
const CONFIG_FILE = process.env.TUTOR_CONFIG || path.join(__dirname, 'config.json');
const FOLDER_NAME = 'Stochastic Learning';
const PROGRESS_FILE = 'progress.json';
const BACKUP_DIR = 'backups';
const KEEP_DAYS = 14;
const KEEP_SAVES = 10;
const SAVE_GAP_MS = 10 * 60 * 1000;
const LINEAGE = 1000;
const MAX_PROGRESS = 8 * 1024 * 1024;
const BACKUP_ID = /^(day-\d{4}-\d{2}-\d{2}|save-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2})$/;

const isRecord = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const isRev = (x) => typeof x === 'string' && /^[0-9a-f]{16}$/.test(x);
const revOf = (text) => crypto.createHash('sha256').update(text).digest('hex').slice(0, 16);
// The same test as the app's import: a progress object of this app.
const isProgress = (x) => isRecord(x) && x.version === 1 && isRecord(x.lessons);
const pad = (n) => String(n).padStart(2, '0');
const dayStamp = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const timeStamp = (ms) => { const d = new Date(ms); return dayStamp(ms) + '_' + pad(d.getHours()) + '-' + pad(d.getMinutes()) + '-' + pad(d.getSeconds()); };
// Windows compares paths without regard to case.
const samePath = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
const within = (child, parent) => samePath(child, parent) || samePath(child.slice(0, parent.length + 1), parent + path.sep);

/*
 * Whether a folder lies in the project under another name (\\?\C:\…, a short 8.3 name, a junction, a share):
 * some folder on its way up then holds this very helper file.
 */
function insideProject(folder) {
  let self;
  try {
    self = fs.statSync(__filename, { bigint: true });
  } catch (e) {
    return false;
  }
  for (let dir = folder; ; dir = path.dirname(dir)) {
    try {
      const st = fs.statSync(path.join(dir, path.relative(ROOT, __filename)), { bigint: true });
      if (st.ino === self.ino && st.dev === self.dev && st.ino !== 0n) return true;
    } catch (e) {
      // Not here.
    }
    if (path.dirname(dir) === dir) return false;
  }
}

// The user's Documents folder, also when Windows has moved it (to OneDrive or another drive). Asked once.
let documents = null;
function documentsFolder() {
  if (documents) return documents;
  documents = path.join(os.homedir(), 'Documents');
  if (process.platform === 'win32') {
    try {
      const shell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
      const out = execFileSync(shell, ['-NoProfile', '-NonInteractive', '-Command',
        '[Console]::OutputEncoding = [Text.Encoding]::UTF8; [Environment]::GetFolderPath("MyDocuments")'],
      { encoding: 'utf8', windowsHide: true, timeout: 15000 }).trim();
      if (out && path.isAbsolute(out)) documents = out;
    } catch (e) {
      // The usual place then.
    }
  }
  return documents;
}

function defaultFolder() {
  return path.resolve(process.env.TUTOR_PROGRESS_DIR || path.join(documentsFolder(), FOLDER_NAME));
}

function readConfig() {
  try {
    const config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    return isRecord(config) ? config : {};
  } catch (e) {
    return {};
  }
}

function customFolder() {
  const folder = readConfig().progressFolder;
  return typeof folder === 'string' && path.isAbsolute(folder) ? path.resolve(folder) : null;
}

const progressFolder = () => customFolder() || defaultFolder();

// Folders the app offers besides the default: the same name inside each OneDrive the user has.
function folderSuggestions() {
  const out = [defaultFolder()];
  for (const key of ['OneDrive', 'OneDriveConsumer', 'OneDriveCommercial']) {
    const dir = process.env[key];
    if (dir && path.isAbsolute(dir)) {
      const folder = path.join(dir, FOLDER_NAME);
      if (!out.some((f) => samePath(f, folder))) out.push(folder);
    }
  }
  return out;
}

// Waits without giving up the thread: a save stays one uninterrupted step, so two saves never interleave.
function pause(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

// A virus scanner or a sync client (OneDrive) may hold the target for a moment; Windows then refuses the rename.
function renameRetry(from, to) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      fs.renameSync(from, to);
      return;
    } catch (err) {
      if (attempt >= 8 || !['EPERM', 'EACCES', 'EBUSY'].includes(err.code)) throw err;
      pause(25 * (attempt + 1));
    }
  }
}

// Writes the whole text to a temporary file next to the target, flushes it to the disk, then renames it over the
// target: whoever reads the target sees the old or the new version, never half of one.
function writeAtomic(file, text) {
  const tmp = file + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
  const fd = fs.openSync(tmp, 'wx');
  try {
    fs.writeSync(fd, text);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  try {
    renameRetry(tmp, file);
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    throw err;
  }
}

/*
 * A progress file: { rev, state, lineage, mtime, damaged }, or null when there is none. A file that is not
 * progress of this app (cut off, edited by hand) comes back with state null and damaged true; the next save
 * keeps it as a backup before it replaces it.
 */
function readFile(file) {
  let text;
  let stat;
  try {
    text = fs.readFileSync(file, 'utf8');
    stat = fs.statSync(file);
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'ENOTDIR') return null;
    throw err;
  }
  const out = { rev: revOf(text), state: null, lineage: [], mtime: stat.mtimeMs, damaged: false };
  let data = null;
  try {
    data = JSON.parse(text);
  } catch (e) {
    // Damaged; see above.
  }
  if (isProgress(data)) {
    out.lineage = Array.isArray(data.lineage) ? data.lineage.filter(isRev).slice(-LINEAGE) : [];
    delete data.lineage;
    out.state = data;
  } else {
    out.damaged = true;
  }
  return out;
}

const readProgress = (folder) => readFile(path.join(folder, PROGRESS_FILE));

// The backups of a folder, newest first: [{ id, kind: 'day' | 'save', time, file }].
function listBackups(folder) {
  let names = [];
  try {
    names = fs.readdirSync(path.join(folder, BACKUP_DIR));
  } catch (e) {
    return [];
  }
  return names.filter((n) => n.endsWith('.json') && BACKUP_ID.test(n.slice(0, -5))).map((n) => {
    const id = n.slice(0, -5);
    const [y, mo, d, hh, mi, ss] = id.slice(id.indexOf('-') + 1).split(/[-_]/).map(Number);
    const kind = id.startsWith('day-') ? 'day' : 'save';
    // A day's backup holds the last version of that day.
    const time = kind === 'day' ? new Date(y, mo - 1, d, 23, 59, 59).getTime() : new Date(y, mo - 1, d, hh, mi, ss).getTime();
    return { id, kind, time, file: path.join(folder, BACKUP_DIR, n) };
  }).sort((a, b) => b.time - a.time || (a.id < b.id ? 1 : -1));
}

// Copies the current file into backups/ where the rules above ask for it, then drops the oldest ones.
function keepBackups(folder, current, next) {
  const dir = path.join(folder, BACKUP_DIR);
  fs.mkdirSync(dir, { recursive: true });
  const text = fs.readFileSync(path.join(folder, PROGRESS_FILE), 'utf8');
  const day = dayStamp(current.mtime);
  if (day < dayStamp(Date.now())) writeAtomic(path.join(dir, 'day-' + day + '.json'), text);
  const saves = listBackups(folder).filter((b) => b.kind === 'save');
  const replaced = !current.state || (current.state.epoch || null) !== (next.epoch || null);
  if (replaced || !saves.length || current.mtime - saves[0].time >= SAVE_GAP_MS) {
    writeAtomic(path.join(dir, 'save-' + timeStamp(current.mtime) + '.json'), text);
  }
  const all = listBackups(folder);
  all.filter((b) => b.kind === 'day').slice(KEEP_DAYS).concat(all.filter((b) => b.kind === 'save').slice(KEEP_SAVES))
    .forEach((b) => fs.rmSync(b.file, { force: true }));
}

/*
 * Saves the progress if the file is still at revision `base` (null: there is no file yet). Returns { rev, mtime },
 * or { conflict } with the current file when it has changed since.
 */
function saveProgress(folder, state, base) {
  const current = readProgress(folder);
  if (current && current.rev !== base) return { conflict: current };
  fs.mkdirSync(folder, { recursive: true });
  if (current) keepBackups(folder, current, state);
  const data = Object.assign({}, state);
  delete data.lineage;
  const lineage = current ? current.lineage.concat(current.rev).slice(-LINEAGE) : [];
  const text = JSON.stringify(data, null, 2).replace(/\n}$/, ',\n  "lineage": ' + JSON.stringify(lineage) + '\n}') + '\n';
  const file = path.join(folder, PROGRESS_FILE);
  writeAtomic(file, text);
  return { rev: revOf(text), mtime: fs.statSync(file).mtimeMs };
}

// A few numbers for choosing a backup: card lessons completed, days with learning activity, the last save.
function summaryOf(state) {
  const cards = isRecord(state.cards) ? Object.values(state.cards) : [];
  const activity = isRecord(state.activity) ? Object.values(state.activity) : [];
  return {
    lessons: cards.filter((c) => isRecord(c) && c.completed === true).length,
    days: activity.filter((n) => Number.isFinite(n) && n > 0).length,
    savedAt: Number.isFinite(state.savedAt) ? state.savedAt : null
  };
}

/*
 * Checks a folder the app asks for: a full path outside the project (whose files this helper serves), which
 * is created if it is missing. Returns [folder, null] or [null, { code, error }].
 */
function checkFolder(raw) {
  const fail = (code, error) => [null, { code, error }];
  const text = typeof raw === 'string' ? raw.trim().replace(/^"(.*)"$/, '$1').trim() : '';
  if (!text || text.length > 400 || text.includes('\0')) return fail('relative', 'Enter the full path of a folder.');
  const full = process.platform === 'win32' ? /^([A-Za-z]:[\\/]|\\\\[^\\/]+[\\/][^\\/]+)/.test(text) : path.isAbsolute(text);
  if (!full) return fail('relative', 'Enter the full path of a folder, for example C:\\Users\\Name\\OneDrive\\Stochastic Learning.');
  const folder = path.resolve(text);
  if (within(folder, ROOT) || insideProject(folder)) return fail('inside', 'The folder must lie outside the project folder.');
  try {
    fs.mkdirSync(folder, { recursive: true });
  } catch (err) {
    return fail(err.code === 'EEXIST' || err.code === 'ENOTDIR' ? 'not-folder' : 'create', 'The folder could not be created (' + err.code + ').');
  }
  try {
    if (!fs.statSync(folder).isDirectory()) return fail('not-folder', 'This path is a file, not a folder.');
    fs.accessSync(folder, fs.constants.W_OK);
  } catch (err) {
    return fail('create', 'The folder cannot be written to (' + err.code + ').');
  }
  return [folder, null];
}

// What the app learns about its progress: where it is kept, the file with its revision, the folders on offer.
function progressInfo() {
  const folder = progressFolder();
  const current = readProgress(folder);
  return Object.assign({
    ok: true,
    folder,
    file: path.join(folder, PROGRESS_FILE),
    custom: !!customFolder(),
    defaultFolder: defaultFolder(),
    suggestions: folderSuggestions()
  }, current || { rev: null, state: null, lineage: [], mtime: null, damaged: false });
}

// POST /api/progress { base, state }
function handleProgressSave(body) {
  if (!isRecord(body) || !isProgress(body.state) || !(body.base === null || isRev(body.base))) return [400, { ok: false, error: 'Invalid progress.' }];
  const result = saveProgress(progressFolder(), body.state, body.base);
  if (result.conflict) return [200, Object.assign({ ok: false, conflict: true, error: 'The progress file has changed.' }, result.conflict)];
  return [200, { ok: true, rev: result.rev, mtime: result.mtime }];
}

// POST /api/progress/folder { folder } – a full path, or null for the default folder.
function handleProgressFolder(body) {
  if (!isRecord(body)) return [400, { ok: false, error: 'Invalid request.' }];
  const config = readConfig();
  if (body.folder === null) {
    delete config.progressFolder;
  } else {
    const [folder, problem] = checkFolder(body.folder);
    if (!folder) return [200, Object.assign({ ok: false }, problem)];
    // A progress file there that cannot be read stops the change (an error with its code, see handle()).
    readProgress(folder);
    config.progressFolder = folder;
  }
  writeAtomic(CONFIG_FILE, JSON.stringify(config, null, 2) + '\n');
  return [200, progressInfo()];
}

// GET /api/progress/backups: the list, with a summary of each. GET /api/progress/backups/<id>: one backup.
function handleBackups(id) {
  const backups = listBackups(progressFolder());
  if (id === undefined) {
    return [200, { ok: true, backups: backups.map((b) => {
      const read = readFile(b.file);
      return { id: b.id, kind: b.kind, time: b.time, summary: read && read.state ? summaryOf(read.state) : null };
    }) }];
  }
  const found = BACKUP_ID.test(id) ? backups.find((b) => b.id === id) : null;
  const read = found ? readFile(found.file) : null;
  if (!read || !read.state) return [404, { ok: false, error: 'No such backup.' }];
  return [200, { ok: true, id, state: read.state }];
}

// ---------- Server ----------

let running = 0;

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(data));
}

function status() {
  const backends = {};
  for (const [id, b] of Object.entries(BACKENDS)) backends[id] = Object.assign({ available: !!findCli(id) }, b);
  const defaultBackend = backends.claude.available || !backends.codex.available ? 'claude' : 'codex';
  return { ok: true, backends, defaultBackend };
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > (limit || MAX_BODY)) {
        reject(new Error('Request too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleTutor(req, res) {
  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch (e) {
    body = null;
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    sendJson(res, 400, { ok: false, error: 'Invalid request.' });
    return;
  }
  const backend = Object.hasOwn(BACKENDS, body.backend) ? body.backend : 'claude';
  const model = BACKENDS[backend].models.includes(body.model) ? body.model : BACKENDS[backend].defaultModel;
  if (typeof body.system !== 'string' || typeof body.prompt !== 'string' || !body.prompt.trim() ||
    body.system.length > MAX_SYSTEM || body.prompt.length > MAX_PROMPT) {
    sendJson(res, 400, { ok: false, error: 'Invalid request.' });
    return;
  }
  if (running >= MAX_RUNNING) {
    sendJson(res, 429, { ok: false, error: 'The tutor is still answering an earlier question.' });
    return;
  }
  running += 1;
  const controller = new AbortController();
  res.on('close', () => { if (!res.writableEnded) controller.abort(); });
  const started = Date.now();
  try {
    const text = await ask(backend, model, body.system, body.prompt, controller.signal);
    console.log(new Date().toLocaleTimeString() + '  ' + backend + '/' + model + '  answered in ' + ((Date.now() - started) / 1000).toFixed(1) + ' s');
    sendJson(res, 200, { ok: true, text, backend, model });
  } catch (err) {
    console.log(new Date().toLocaleTimeString() + '  ' + backend + '/' + model + '  failed: ' + err.message);
    if (!res.writableEnded && !res.destroyed) sendJson(res, 502, { ok: false, error: err.message });
  } finally {
    running -= 1;
  }
}

// The progress endpoints. Reading the body is the only wait; reading, comparing and writing the file then
// happen in one step, so two saves at the same moment are handled one after the other.
async function handleProgress(req, res, urlPath) {
  const sub = urlPath.slice('/api/progress'.length);
  let answer;
  if (req.method === 'GET' && sub === '') {
    answer = [200, progressInfo()];
  } else if (req.method === 'GET' && sub === '/backups') {
    answer = handleBackups();
  } else if (req.method === 'GET' && sub.startsWith('/backups/')) {
    // Backup ids are plain letters, digits and hyphens; anything else is not one of them.
    answer = handleBackups(sub.slice('/backups/'.length));
  } else if (req.method === 'POST' && (sub === '' || sub === '/folder')) {
    let body;
    try {
      body = JSON.parse(await readBody(req, MAX_PROGRESS));
    } catch (e) {
      body = null;
    }
    answer = sub === '' ? handleProgressSave(body) : handleProgressFolder(body);
  } else {
    answer = [404, { ok: false, error: 'Not found.' }];
  }
  if (!res.destroyed) sendJson(res, answer[0], answer[1]);
}

function serveStatic(req, res, urlPath) {
  if (urlPath === '/' || urlPath === '') {
    res.writeHead(302, { Location: '/app/' });
    res.end();
    return;
  }
  let file = staticPath(urlPath);
  if (file && fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!file || !isFile(file)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    // Tells the app that this server keeps its progress file (another server would answer the API with errors).
    'X-Tutor-Helper': '1'
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(file).pipe(res);
}

function handle(req, res) {
  const urlPath = (req.url || '/').split('?')[0];
  const isApi = urlPath.startsWith('/api/');
  const refused = checkRequest(req, isApi);
  if (refused) {
    sendJson(res, refused[0], { ok: false, error: refused[1] });
    return;
  }
  if (urlPath === '/api/tutor/status' && req.method === 'GET') {
    sendJson(res, 200, status());
  } else if (urlPath === '/api/tutor' && req.method === 'POST') {
    // One bad request must never stop the helper.
    handleTutor(req, res).catch((err) => {
      console.log('Request failed: ' + err.message);
      if (!res.headersSent && !res.destroyed) sendJson(res, 500, { ok: false, error: 'The helper could not handle this request.' });
    });
  } else if (urlPath === '/api/progress' || urlPath.startsWith('/api/progress/')) {
    handleProgress(req, res, urlPath).catch((err) => {
      console.log('Progress request failed: ' + err.message);
      if (!res.headersSent && !res.destroyed) {
        sendJson(res, 500, { ok: false, code: err.code || null, error: 'The helper could not read or write the progress file (' + (err.code || err.message) + ').' });
      }
    });
  } else if (isApi) {
    sendJson(res, 404, { ok: false, error: 'Not found.' });
  } else if (req.method === 'GET' || req.method === 'HEAD') {
    serveStatic(req, res, urlPath);
  } else {
    res.writeHead(405);
    res.end();
  }
}

function openBrowser(url) {
  const cmd = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  spawn(cmd[0], cmd[1], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}

function main() {
  const url = 'http://localhost:' + PORT + '/app/';
  const wantOpen = process.argv.includes('--open');
  const server = http.createServer(handle);
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log('Port ' + PORT + ' is in use - the tutor helper is probably running already. Open ' + url);
      if (wantOpen) openBrowser(url);
      process.exit(0);
    }
    throw err;
  });
  server.listen(PORT, '127.0.0.1', () => {
    const st = status();
    console.log('Stochastic Learning with tutor: ' + url);
    for (const b of Object.values(st.backends)) console.log('  ' + b.label + ': ' + (b.available ? 'found' : 'not found'));
    console.log('Progress is kept in ' + path.join(progressFolder(), PROGRESS_FILE));
    console.log('Keep this window open while you study. Press Ctrl+C to stop.');
    if (wantOpen) openBrowser(url);
  });
}

if (require.main === module) main();

module.exports = { BACKENDS, PORT, CODEX_OFF, cliArgs, childEnv, parseReply, checkRequest, staticPath, findCli, handle,
  checkFolder, revOf, summaryOf, KEEP_DAYS, KEEP_SAVES, SAVE_GAP_MS, LINEAGE };
