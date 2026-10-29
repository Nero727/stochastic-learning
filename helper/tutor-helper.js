/*
 * Local tutor helper. Serves the project at http://localhost:8787 and answers the app's tutor questions with the
 * Claude Code or Codex command-line tool, so replies come out of the learner's own Claude or ChatGPT plan.
 * Start with: node helper/tutor-helper.js [--open]   (or double-click start-tutor.cmd)
 */
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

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

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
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
    'X-Content-Type-Options': 'nosniff'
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
    console.log('Keep this window open while you study. Press Ctrl+C to stop.');
    if (wantOpen) openBrowser(url);
  });
}

if (require.main === module) main();

module.exports = { BACKENDS, PORT, CODEX_OFF, cliArgs, childEnv, parseReply, checkRequest, staticPath, findCli, handle };
