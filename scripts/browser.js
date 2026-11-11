// Drives headless Microsoft Edge over the DevTools protocol, for checks of the app in a real browser.
//
// As a module (see docs/AUTHORING.md, "Checking a page in the browser"):
//
//   const { openBrowser } = require('./scripts/browser.js');
//   const b = await openBrowser({ lang: 'en' });
//   try {
//     await b.goto('#/uebung/wahrscheinlichkeit-1');
//     await b.type('.answer-input', '1/2');
//     await b.click('.answer-row .btn-primary');
//     console.log(await b.text('.task-feedback'), b.errors());
//     await b.screenshot(require('node:path').join(require('node:os').tmpdir(), 'practice.png'));
//   } finally {
//     await b.close();
//   }
//
// From the command line, a smoke check of one route (exit code 1 if the page logged an error):
//
//   node scripts/browser.js bereich/maerkte --lang en --width 360 --shot %TEMP%\area.png
//
// (Write the route without its leading "#/" there: Git Bash would turn "#/…" into a file path.)
//
// Every run starts its own Edge on a free port with its own profile folder under the temp folder
// and removes both at the end, so several runs at the same time do not get in each other's way.
'use strict';

const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const APP_URL = pathToFileURL(path.join(__dirname, '..', 'app', 'index.html')).href;
const STORE_KEY = 'stochastic-learning.v1';
const EDGE_PATHS = [
  process.env.SL_EDGE,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// '#/bereich/maerkte', '/bereich/maerkte' and 'bereich/maerkte' name the same route; '' is the home page.
const toHash = (route) => '#/' + String(route || '').replace(/^#/, '').replace(/^\//, '');

function findEdge() {
  const found = EDGE_PATHS.find((p) => p && fs.existsSync(p));
  if (!found) throw new Error('Microsoft Edge not found. Set SL_EDGE to the path of msedge.exe.');
  return found;
}

// Edge detaches from the process that started it, so killing the child does not stop it. Its processes
// are found by the profile folder in their command line instead. Returns how many were stopped.
function stopEdge(profileName) {
  if (process.platform !== 'win32') {
    spawnSync('pkill', ['-f', profileName], { stdio: 'ignore' });
    return 0;
  }
  const script = "$found = @(Get-CimInstance Win32_Process -Filter \"Name = 'msedge.exe'\" | Where-Object { $_.CommandLine -like '*" + profileName + "*' }); " +
    '$found | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; $found.Count';
  const shell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const run = spawnSync(shell, ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
    { encoding: 'utf8', windowsHide: true, timeout: 30000 });
  return parseInt(String(run.stdout || '').trim(), 10) || 0;
}

function removeFolder(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 150 });
  } catch (err) {
    // A file Edge still held open; the folder is in the temp folder and harmless.
  }
}

// Browsers that are still open when the process ends (a crash, Ctrl+C) are closed on the way out.
const open = new Set();
let exitHooked = false;
function hookExit() {
  if (exitHooked) return;
  exitHooked = true;
  process.on('exit', () => open.forEach((b) => b.destroy()));
  process.on('SIGINT', () => process.exit(130));
  process.on('SIGTERM', () => process.exit(143));
}

// ---------- DevTools protocol ----------

function connect(url, timeout) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const pending = new Map();
    const listeners = [];
    let nextId = 0;
    const client = {
      send(method, params) {
        return new Promise((res, rej) => {
          const id = (nextId += 1);
          const timer = setTimeout(() => {
            pending.delete(id);
            rej(new Error(method + ': no answer from the browser within ' + timeout + ' ms'));
          }, timeout);
          pending.set(id, { method, res, rej, timer });
          ws.send(JSON.stringify({ id, method, params: params || {} }));
        });
      },
      on(fn) { listeners.push(fn); },
      // Resolves with the parameters of the next event of that name.
      once(name) {
        return new Promise((res, rej) => {
          const timer = setTimeout(() => rej(new Error('Timed out after ' + timeout + ' ms waiting for ' + name)), timeout);
          const fn = (method, params) => {
            if (method !== name) return;
            clearTimeout(timer);
            listeners.splice(listeners.indexOf(fn), 1);
            res(params);
          };
          listeners.push(fn);
        });
      },
      close() { try { ws.close(); } catch (err) { /* already closed */ } }
    };
    ws.addEventListener('open', () => resolve(client));
    ws.addEventListener('error', () => reject(new Error('Could not connect to the browser at ' + url)));
    ws.addEventListener('close', () => {
      pending.forEach((p) => {
        clearTimeout(p.timer);
        p.rej(new Error(p.method + ': the browser connection closed'));
      });
      pending.clear();
    });
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id) {
        const p = pending.get(msg.id);
        if (!p) return;
        pending.delete(msg.id);
        clearTimeout(p.timer);
        if (msg.error) p.rej(new Error(p.method + ': ' + msg.error.message));
        else p.res(msg.result);
      } else {
        listeners.slice().forEach((fn) => fn(msg.method, msg.params));
      }
    });
  });
}

// Edge writes the port it chose into its profile folder once it listens.
async function debuggingPort(profile, timeout) {
  const file = path.join(profile, 'DevToolsActivePort');
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    try {
      const port = parseInt(fs.readFileSync(file, 'utf8').split('\n')[0], 10);
      if (port > 0) return port;
    } catch (err) {
      // Not written yet.
    }
    await sleep(50);
  }
  throw new Error('Edge did not start within ' + timeout + ' ms');
}

async function pageSocket(port) {
  const base = 'http://127.0.0.1:' + port;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const targets = await fetch(base + '/json/list').then((r) => r.json()).catch(() => []);
    const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
    if (page) return page.webSocketDebuggerUrl;
    if (attempt === 10) await fetch(base + '/json/new?about:blank', { method: 'PUT' }).catch(() => null);
    await sleep(100);
  }
  throw new Error('Edge opened no page to drive');
}

// ---------- Keys for press() ----------

const KEYS = {
  Enter: { code: 'Enter', vk: 13, text: '\r' },
  Tab: { code: 'Tab', vk: 9 },
  Escape: { code: 'Escape', vk: 27 },
  Backspace: { code: 'Backspace', vk: 8 },
  Delete: { code: 'Delete', vk: 46 },
  ArrowLeft: { code: 'ArrowLeft', vk: 37 },
  ArrowUp: { code: 'ArrowUp', vk: 38 },
  ArrowRight: { code: 'ArrowRight', vk: 39 },
  ArrowDown: { code: 'ArrowDown', vk: 40 },
  ' ': { code: 'Space', vk: 32, text: ' ' }
};

// ---------- The browser ----------

/*
 * options: {
 *   lang: 'de' | 'en' (default 'de'; null leaves the choice to the browser language, as on a first visit),
 *   theme: 'light' | 'dark',
 *   progress: further fields of the stored progress (cards, levels, extras, …), set before the first load,
 *   width, height: the viewport (default 1280 × 900),
 *   baseUrl: where the app is (default: app/index.html of this project as a file:// address;
 *            'http://localhost:8787/app/' for the app served by the tutor helper),
 *   timeout: milliseconds for starting and for each protocol call (default 20000)
 * }
 */
async function openBrowser(options) {
  const o = Object.assign({ lang: 'de', theme: null, progress: null, width: 1280, height: 900, baseUrl: APP_URL, timeout: 20000 }, options);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-edge-' + process.pid + '-'));
  const profileName = path.basename(profile);
  let cdp = null;
  let closed = false;

  const handle = {
    // Last resort, also from the exit hook: stop Edge and remove the profile without talking to it.
    destroy() {
      if (closed) return;
      closed = true;
      open.delete(handle);
      if (cdp) cdp.close();
      stopEdge(profileName);
      removeFolder(profile);
    }
  };
  hookExit();
  open.add(handle);

  const errors = [];
  const messages = [];
  let loaded = false;

  try {
    const child = spawn(findEdge(), [
      '--headless=new',
      '--remote-debugging-port=0',
      '--user-data-dir=' + profile,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-sync',
      '--disable-component-update',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--window-size=' + o.width + ',' + o.height,
      'about:blank'
    ], { detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', () => { /* reported by the port wait below */ });
    child.unref();

    const port = await debuggingPort(profile, o.timeout);
    cdp = await connect(await pageSocket(port), o.timeout);
  } catch (err) {
    handle.destroy();
    throw err;
  }

  const origin = /^file:/.test(o.baseUrl) ? 'file:' : new URL(o.baseUrl).origin;
  const argText = (a) => (a.value !== undefined ? String(a.value) : a.description || a.unserializableValue || a.type);
  cdp.on((method, p) => {
    if (method === 'Runtime.exceptionThrown') {
      const d = p.exceptionDetails;
      errors.push({ kind: 'exception', text: (d.exception && (d.exception.description || String(d.exception.value))) || d.text, url: d.url || '', line: d.lineNumber });
    } else if (method === 'Runtime.consoleAPICalled') {
      const text = p.args.map(argText).join(' ');
      const frame = p.stackTrace && p.stackTrace.callFrames[0];
      messages.push({ type: p.type, text });
      if (p.type === 'error' || p.type === 'assert') errors.push({ kind: 'console', text, url: frame ? frame.url : '', line: frame ? frame.lineNumber : undefined });
    } else if (method === 'Log.entryAdded' && p.entry.level === 'error') {
      const url = p.entry.url || '';
      // A resource from elsewhere that did not load (the KaTeX CDN without a connection) is not the app's fault.
      const external = p.entry.source === 'network' && url !== '' && !url.startsWith(origin);
      errors.push({ kind: external ? 'external' : p.entry.source === 'network' ? 'network' : 'log', text: p.entry.text, url, line: p.entry.lineNumber });
    }
  });

  async function evaluate(fn, ...args) {
    const expression = typeof fn === 'function'
      ? '(' + fn.toString() + ')(' + args.map((a) => (a === undefined ? 'undefined' : JSON.stringify(a))).join(', ') + ')'
      : String(fn);
    const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error('evaluate: ' + ((d.exception && (d.exception.description || String(d.exception.value))) || d.text));
    }
    return r.result.value;
  }

  // Lets the page finish what it queued (timers of zero length, a frame) before the next step looks at it.
  function settle() {
    return evaluate(() => new Promise((resolve) => {
      const done = () => setTimeout(resolve, 0);
      setTimeout(done, 300);
      requestAnimationFrame(() => requestAnimationFrame(done));
    }));
  }

  async function waitFor(condition, opts) {
    const w = Object.assign({ timeout: 5000, interval: 50, args: [] }, opts);
    const until = Date.now() + w.timeout;
    for (;;) {
      const ok = typeof condition === 'function'
        ? await evaluate(condition, ...w.args)
        : await evaluate((sel) => !!document.querySelector(sel), condition);
      if (ok) return ok;
      if (Date.now() > until) throw new Error('waitFor: gave up after ' + w.timeout + ' ms waiting for ' + (typeof condition === 'function' ? condition.toString().slice(0, 120) : condition));
      await sleep(w.interval);
    }
  }

  async function setViewport(width, height) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    if (loaded) await settle();
  }

  async function finishLoad(opts) {
    loaded = true;
    await waitFor(() => !!(window.SL && window.SL.app) && document.getElementById('app').childElementCount > 0, { timeout: o.timeout });
    // Formulas are typeset once KaTeX has arrived from its CDN; without a connection the page stays as it is.
    if (!(opts && opts.math === false)) {
      await waitFor(() => typeof window.renderMathInElement === 'function', { timeout: 5000 }).catch(() => null);
    }
    await settle();
  }

  /*
   * Opens a route of the app, e.g. '#/bereich/maerkte' or 'bereich/maerkte' ('' is the home page). The first call
   * loads the page; later calls only change the address, as a click on a link would, so what the page
   * keeps in memory stays. opts.reload: true loads the page anew; opts.math: false does not wait for KaTeX.
   */
  async function goto(route, opts) {
    const hash = toHash(route);
    if (!loaded) {
      const fired = cdp.once('Page.loadEventFired');
      fired.catch(() => null); // reported by the await below; no stray rejection if the navigation itself fails
      const answer = await cdp.send('Page.navigate', { url: o.baseUrl + hash });
      if (answer.errorText) throw new Error('goto: ' + o.baseUrl + hash + ' did not load (' + answer.errorText + ')');
      await fired;
      await finishLoad(opts);
    } else if (opts && opts.reload) {
      await evaluate((h) => { if (location.hash !== h) history.replaceState(null, '', h); }, hash);
      await reload(opts);
    } else {
      await evaluate(async (h) => {
        if (location.hash === h) {
          window.SL.app.route();
          return;
        }
        // The app's own listener was added first, so the page is drawn by the time this one runs.
        const drawn = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }));
        location.hash = h;
        await drawn;
      }, hash);
      await settle();
    }
  }

  async function reload(opts) {
    const fired = cdp.once('Page.loadEventFired');
    fired.catch(() => null);
    await cdp.send('Page.reload');
    await fired;
    await finishLoad(opts);
  }

  // The first element matching the selector, or the first whose text contains opts.text.
  // Returns its centre in the viewport after scrolling it into view.
  function locate(selector, opts) {
    return evaluate((sel, text) => {
      const all = Array.from(document.querySelectorAll(sel));
      const el = text === null ? all[0] : all.find((x) => (x.innerText || x.textContent || '').includes(text));
      if (!el) return null;
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width, height: r.height };
    }, selector, opts && opts.text !== undefined ? String(opts.text) : null);
  }

  // A real click (pointer, mouse and click events) in the middle of the element.
  async function click(selector, opts) {
    const what = selector + (opts && opts.text !== undefined ? ' with the text "' + opts.text + '"' : '');
    const box = await locate(selector, opts);
    if (!box) throw new Error('click: nothing matches ' + what);
    if (!box.width || !box.height) throw new Error('click: ' + what + ' is not visible');
    const at = { x: box.x, y: box.y, button: 'left', clickCount: 1 };
    await cdp.send('Input.dispatchMouseEvent', Object.assign({}, at, { type: 'mouseMoved', button: 'none', clickCount: 0 }));
    await cdp.send('Input.dispatchMouseEvent', Object.assign({}, at, { type: 'mousePressed' }));
    await cdp.send('Input.dispatchMouseEvent', Object.assign({}, at, { type: 'mouseReleased' }));
    await settle();
  }

  // Types into an input or textarea as the keyboard would (input events fire). opts.clear: false appends;
  // opts.enter: true presses Enter afterwards.
  async function type(selector, text, opts) {
    const t = Object.assign({ clear: true, enter: false }, opts);
    const found = await evaluate((sel, clear) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      el.scrollIntoView({ block: 'center', inline: 'center' });
      el.focus();
      if (clear && 'value' in el && el.value !== '') {
        el.value = '';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return true;
    }, selector, t.clear);
    if (!found) throw new Error('type: nothing matches ' + selector);
    await cdp.send('Input.insertText', { text: String(text) });
    if (t.enter) await press('Enter');
    else await settle();
  }

  // One key on the focused element: 'Enter', 'Escape', 'Tab', 'Backspace', 'ArrowLeft', …, or a single character.
  async function press(key) {
    const k = KEYS[key] || { code: '', vk: String(key).toUpperCase().charCodeAt(0), text: String(key) };
    const base = { key: String(key), code: k.code, windowsVirtualKeyCode: k.vk, nativeVirtualKeyCode: k.vk };
    await cdp.send('Input.dispatchKeyEvent', Object.assign({ type: k.text ? 'keyDown' : 'rawKeyDown', text: k.text }, base));
    await cdp.send('Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, base));
    await settle();
  }

  // PNG of the viewport, or of the whole page with opts.fullPage: true. Keep screenshots outside the repository.
  async function screenshot(file, opts) {
    const params = { format: 'png' };
    if (opts && opts.fullPage) {
      const metrics = await cdp.send('Page.getLayoutMetrics');
      const size = metrics.cssContentSize || metrics.contentSize;
      params.clip = { x: 0, y: 0, width: Math.ceil(size.width), height: Math.ceil(size.height), scale: 1 };
      params.captureBeyondViewport = true;
    }
    const shot = await cdp.send('Page.captureScreenshot', params);
    fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
    return path.resolve(file);
  }

  async function close() {
    if (closed) return;
    await Promise.race([cdp.send('Browser.close').catch(() => null), sleep(1500)]);
    handle.destroy();
  }

  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await setViewport(o.width, o.height);
    // Language and progress are read when the page loads, so they are in place before the first load.
    // The marker in sessionStorage keeps a reload from overwriting what the app has saved since.
    if (o.lang || o.theme || o.progress) {
      const stored = Object.assign({ version: 1 }, o.lang ? { lang: o.lang } : null, o.theme ? { theme: o.theme } : null, o.progress);
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
        source: '(function () { try { if (sessionStorage.getItem("sl-browser-seeded")) return; sessionStorage.setItem("sl-browser-seeded", "1"); ' +
          'localStorage.setItem(' + JSON.stringify(STORE_KEY) + ', ' + JSON.stringify(JSON.stringify(stored)) + '); } catch (e) {} })();'
      });
    }
  } catch (err) {
    handle.destroy();
    throw err;
  }

  return Object.assign(handle, {
    goto,
    reload,
    wait: sleep,
    waitFor,
    evaluate,
    click,
    type,
    press,
    // Visible text of the first match (null if nothing matches), of all matches, and how many there are.
    text: (selector) => evaluate((sel) => { const el = document.querySelector(sel); return el ? el.innerText : null; }, selector),
    texts: (selector) => evaluate((sel) => Array.from(document.querySelectorAll(sel), (el) => el.innerText), selector),
    count: (selector) => evaluate((sel) => document.querySelectorAll(sel).length, selector),
    exists: (selector) => evaluate((sel) => !!document.querySelector(sel), selector),
    screenshot,
    setViewport,
    // Console errors, uncaught exceptions and failed loads of the app's own files since the start or the
    // last clearErrors(): [{ kind: 'console' | 'exception' | 'network' | 'log', text, url, line }].
    // { external: true } adds resources from other hosts that did not load (kind 'external').
    errors: (opts) => errors.filter((e) => e.kind !== 'external' || (opts && opts.external)),
    clearErrors() { errors.length = 0; },
    // Everything the page wrote to the console: [{ type: 'log' | 'warning' | 'error' | …, text }].
    console: () => messages.slice(),
    close,
    profile,
    url: o.baseUrl
  });
}

// ---------- Command line: smoke check of one route ----------

async function main(argv) {
  const opts = { route: '', lang: 'de', width: 1280, height: 900 };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const value = () => {
      i += 1;
      if (argv[i] === undefined) throw new Error('Missing value for ' + arg);
      return argv[i];
    };
    if (arg === '--lang') opts.lang = value();
    else if (arg === '--theme') opts.theme = value();
    else if (arg === '--width') opts.width = parseInt(value(), 10);
    else if (arg === '--height') opts.height = parseInt(value(), 10);
    else if (arg === '--shot') opts.shot = value();
    else if (arg === '--full') opts.full = true;
    else if (arg === '--wait') opts.wait = value();
    else if (arg === '--eval') opts.eval = value();
    else if (arg === '--progress') opts.progress = JSON.parse(fs.readFileSync(value(), 'utf8'));
    else if (arg === '--url') opts.baseUrl = value();
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg.startsWith('--')) throw new Error('Unknown option ' + arg);
    else opts.route = arg;
  }
  if (opts.help) {
    console.log('Usage: node scripts/browser.js [route] [--lang de|en] [--theme light|dark] [--width 1280] [--height 900]\n' +
      '         [--wait <selector>] [--eval <expression>] [--shot <file.png>] [--full] [--progress <file.json>] [--url <base address>]\n' +
      'Opens the route (default: the home page) in headless Edge and prints title, heading and errors; exit code 1 if the\n' +
      'page logged an error. Write the route without "#/", for example bereich/maerkte or l/w1-zufall/2.');
    return 0;
  }
  if (/^#?[A-Za-z]:[\\/]/.test(opts.route)) {
    throw new Error('The shell turned the route into a file path (Git Bash does that to "#/…"). Write it without "#/": node scripts/browser.js bereich/maerkte');
  }

  const b = await openBrowser({ lang: opts.lang, theme: opts.theme, width: opts.width, height: opts.height, progress: opts.progress, baseUrl: opts.baseUrl || APP_URL });
  try {
    await b.goto(opts.route);
    if (opts.wait) await b.waitFor(opts.wait);
    const info = await b.evaluate(() => ({
      hash: location.hash,
      home: !!document.querySelector('#app > .hero'),
      title: document.title,
      heading: (document.querySelector('#app h1') || { innerText: '' }).innerText,
      chars: document.getElementById('app').innerText.length,
      width: document.documentElement.clientWidth,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    }));
    console.log(info.hash + '  (' + opts.lang + ', ' + opts.width + ' × ' + opts.height + (opts.theme ? ', ' + opts.theme : '') + ')');
    console.log('  title:    ' + info.title);
    console.log('  heading:  ' + info.heading);
    console.log('  content:  ' + info.chars + ' characters of text' + (info.overflow > 0 ? '; the page is ' + info.overflow + ' px wider than the window' : ''));
    if (opts.eval) console.log('  eval:     ' + JSON.stringify(await b.evaluate(opts.eval)));
    if (opts.shot) console.log('  shot:     ' + await b.screenshot(opts.shot, { fullPage: !!opts.full }));
    const errors = b.errors();
    console.log('  errors:   ' + (errors.length ? errors.length : 'none'));
    errors.forEach((e) => console.log('    [' + e.kind + '] ' + e.text + (e.url ? '  (' + e.url + (e.line !== undefined ? ':' + e.line : '') + ')' : '')));
    // The app answers an address it does not know with the home page; a check of that would prove nothing.
    const unknown = info.home && info.hash !== '#/';
    if (unknown) console.log('  unknown route: the app showed the home page instead');
    return errors.length || unknown ? 1 : 0;
  } finally {
    await b.close();
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (err) => {
    console.error(err.message);
    process.exitCode = 2;
  });
}

module.exports = { openBrowser, APP_URL, STORE_KEY };
