/*
 * Progress kept in a file through the local helper (helper/tutor-helper.js, "Progress file").
 *
 * Served by the helper (http://localhost:8787/app/), the app reads the progress file when it starts, merges it
 * with what this browser holds (SL.store.merge) and from then on writes every save to the file a moment later.
 * A save the helper refuses because the file has changed since (another computer, another tab) is merged and
 * sent again, so newer progress is never overwritten by older. The page #/fortschritt shows where the file lies,
 * changes its folder and restores a backup; the footer says where the progress is and when it was last saved.
 *
 * Opened as a file (file://), the app keeps its progress in this browser as before; the helper does not answer
 * pages from elsewhere. When the helper is running, a note says that this progress is separate and offers to
 * switch to the served app, carrying this copy's progress over once: the link holds it in its fragment
 * (#carry=…), which the served app reads, merges and removes from the address.
 *
 * SL.app.init calls start() once the page is there. Nothing here runs while the file loads.
 */
(function (SL) {
  'use strict';

  const L = SL.L;
  const API = '/api/progress';
  const CARRY = '#carry=';
  // A browser keeps addresses up to about two million characters.
  const MAX_LINK = 1900000;
  // A save reaches the file this long after the last change, and at the latest this long after the first unsaved one.
  const DELAY = 1500;
  const MAX_DELAY = 8000;
  // A body sent while the page closes must stay below the browser's limit for such requests.
  const KEEPALIVE_MAX = 60000;

  const isRecord = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const isProgress = (x) => isRecord(x) && x.version === 1 && isRecord(x.lessons);

  // ---------- Pure parts (tested in app/tests/progress.test.js) ----------

  // The progress without what belongs to one browser or one save (theme, language, time of saving), for comparing.
  function core(state) {
    const out = Object.assign({}, state);
    delete out.theme;
    delete out.lang;
    delete out.savedAt;
    return out;
  }

  const sameProgress = (a, b) => SL.store.same(core(a), core(b));

  /*
   * Whether a progress holds anything the learner did. Drawing a page creates empty records (the home page one for
   * every five-phase lesson, a tool its own stored object), so a record counts only with something in it; what the
   * features record also counts a day of activity, so their stored objects need no look of their own.
   */
  function hasProgress(state) {
    if (!isRecord(state)) return false;
    const filled = (x) => isRecord(x) && Object.keys(x).length > 0;
    const some = (x, test) => isRecord(x) && Object.keys(x).some((k) => test(x[k]));
    const lesson = (r) => isRecord(r) && (r.prediction != null || r.experimentRuns > 0 || !!r.selfExplanation || r.explainRevealed === true ||
      r.calcSolved > 0 || r.calcTried > 0 || r.apply != null || filled(r.reflection) || r.reflectionRevealed === true);
    const card = (r) => isRecord(r) && (r.started === true || r.completed === true || ['done', 'first', 'help', 'reviewed'].some((k) => filled(r[k])));
    const level = (r) => isRecord(r) && (r.testPassed === true || r.testBest > 0 || r.practiceSolved > 0 || r.practiceStage > 1 || r.bridgeRead === true || filled(r.bridgeSolved));
    return some(state.activity, (n) => n > 0) || some(state.lessons, lesson) || some(state.cards, card) || some(state.levels, level) ||
      some(state.checklist, (v) => v === true) || filled(state.checks);
  }

  /*
   * The common base for a merge with the file info ({ rev, lineage }): the version this browser last saw
   * (saved: { rev, state }), if the file is that version or descends from it; else null.
   */
  function baseFor(saved, info) {
    if (!isRecord(saved) || !isRecord(saved.state) || typeof saved.rev !== 'string' || !isRecord(info)) return null;
    const lineage = Array.isArray(info.lineage) ? info.lineage : [];
    return saved.rev === info.rev || lineage.includes(saved.rev) ? saved.state : null;
  }

  /*
   * Joins this browser's progress (local) with the file (info: what the helper says, state null when there is
   * no file or it is damaged) and, if given, the progress carried over from the copy opened as a file.
   * Returns { state, changed, write, carryLeftOut }: the progress to keep, whether it differs from local, whether
   * the file must be written (it is missing, damaged or lacks something), and whether the carried progress was
   * left out because it was saved before the last reset, import or restore here (SL.store.merge).
   */
  function reconcile(local, info, saved, carried) {
    const remote = isRecord(info) && isProgress(info.state) ? info.state : null;
    let next = remote ? SL.store.merge(baseFor(saved, info), local, remote) : local;
    let carryLeftOut = false;
    if (isProgress(carried)) {
      carryLeftOut = next.resetAt > 0 && hasProgress(carried) && !(carried.savedAt >= next.resetAt);
      next = SL.store.merge(null, next, carried, { carry: true });
    }
    return { state: next, changed: !sameProgress(next, local), write: !remote || !sameProgress(next, remote), carryLeftOut };
  }

  // 'C:\Users\Name\Documents\Stochastic Learning' → 'Documents › Stochastic Learning'.
  function shortFolder(folder) {
    return String(folder || '').split(/[\\/]+/).filter(Boolean).slice(-2).join(' › ');
  }

  const locale = () => (SL.lang === 'en' ? 'en-GB' : 'de-DE');

  // A day as the backups show it: 'Mo., 16. Nov. 2026'.
  const dayOf = (ms) => new Date(ms).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  // A time as the footer and the backups show it: the time of day for today, else with the day.
  function when(ms, withDay) {
    if (!Number.isFinite(ms) || ms <= 0) return '';
    const d = new Date(ms);
    const time = d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
    if (!withDay && SL.store.dayKey(d) === SL.store.dayKey()) return time;
    return dayOf(ms) + ', ' + time;
  }

  // The progress a copy carries over, as text for an address: compressed where the browser can, else plain.
  async function packCarry(state) {
    const json = JSON.stringify(state);
    if (typeof CompressionStream === 'function' && typeof btoa === 'function') {
      const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
      const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return 'z' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    return 'j' + encodeURIComponent(json);
  }

  // The progress from such a text, or null when it is none (cut off, damaged, not progress of this app).
  async function unpackCarry(text) {
    try {
      let json;
      if (text[0] === 'z') {
        const b64 = text.slice(1).replace(/-/g, '+').replace(/_/g, '/');
        const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
        const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        json = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
      } else if (text[0] === 'j') {
        json = decodeURIComponent(text.slice(1));
      } else {
        return null;
      }
      const state = JSON.parse(json);
      return isProgress(state) ? state : null;
    } catch (e) {
      return null;
    }
  }

  // ---------- In the browser ----------

  /*
   * mode: 'pending' until the helper has answered, then 'file' (kept in the helper's file) or 'local' (only in
   * this browser); reading: the helper serves the page and is being asked for the file. info: the helper's answer
   * (folder, file, custom, defaultFolder, suggestions). rev: the file's revision this page last saw. helper:
   * opened as a file, whether the helper answers at helperApp, the address of the served app (null: not known yet).
   */
  const sync = { mode: 'pending', reading: false, info: null, rev: null, savedAt: null, error: null, helper: null, helperApp: 'http://localhost:8787/app/' };
  let hooks = { redraw() {} };
  let ready = null;
  let timer = null;
  let firstPending = 0;
  let busy = null;
  let again = false;
  let lastCheck = 0;
  // The last progress sent when the connection broke before the answer came (see absorb).
  let unconfirmed = null;

  const isFileCopy = () => location.protocol === 'file:';

  // A request to the helper: { ok, status, data }. Throws when the helper does not answer at all.
  async function call(method, path, body, keepalive) {
    const init = { method, cache: 'no-store', headers: {} };
    if (body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
      if (keepalive && init.body.length < KEEPALIVE_MAX) init.keepalive = true;
    }
    const r = await fetch(path, init);
    let data = null;
    try {
      data = await r.json();
    } catch (e) {
      // Not the helper (another server): no JSON.
    }
    return { ok: r.ok && isRecord(data) && data.ok === true, status: r.status, data: isRecord(data) ? data : {} };
  }

  const unreachable = () => L('Helfer nicht erreichbar', 'helper not reachable');

  function noteInfo(info) {
    const keep = ['folder', 'file', 'custom', 'defaultFolder', 'suggestions'];
    if (keep.every((k) => k in info)) sync.info = Object.assign({}, ...keep.map((k) => ({ [k]: info[k] })));
    // The file was last written then, by this page or another.
    if (Number.isFinite(info.mtime)) sync.savedAt = Math.max(sync.savedAt || 0, info.mtime);
  }

  /*
   * Takes the file in (info: the helper's answer): merges it with this browser's progress and remembers it as the
   * base of the next merge. Redraws the page when the progress has changed – at the start always, later only when
   * it was replaced as a whole (a reset elsewhere), since views keep their records otherwise. Returns what
   * reconcile() says (write: whether the file must be written).
   */
  function absorb(info, carried, atStart) {
    noteInfo(info);
    // A write whose answer never came may have reached the file: if the file holds just that, it is the base.
    const saved = unconfirmed && isProgress(info.state) && sameProgress(info.state, unconfirmed) ? { rev: info.rev, state: info.state } : SL.store.fileBase();
    unconfirmed = null;
    const res = reconcile(SL.store.state, info, saved, carried);
    if (isProgress(info.state)) SL.store.setFileBase(info.rev, info.state);
    sync.rev = typeof info.rev === 'string' ? info.rev : null;
    if (res.changed) {
      const whole = SL.store.replace(res.state);
      if (atStart || whole) hooks.redraw();
    }
    return res;
  }

  // After every save: the file follows a moment later.
  function onSave() {
    if (sync.mode !== 'file') return;
    const now = Date.now();
    if (!firstPending) firstPending = now;
    clearTimeout(timer);
    timer = setTimeout(flush, Math.max(0, Math.min(DELAY, firstPending + MAX_DELAY - now)));
  }

  // Writes this browser's progress to the file now. One write at a time; a save meanwhile is sent right after it.
  function flush(keepalive) {
    clearTimeout(timer);
    timer = null;
    if (sync.mode !== 'file') return Promise.resolve();
    if (busy) {
      again = true;
      return busy;
    }
    busy = write(keepalive === true).finally(() => {
      busy = null;
      if (again) {
        again = false;
        flush();
      }
    });
    return busy;
  }

  async function write(keepalive) {
    firstPending = 0;
    let sent = null;
    try {
      // A refusal because the file has changed is merged and sent again; a few rounds settle any race.
      for (let round = 0; round < 5; round += 1) {
        sent = JSON.parse(JSON.stringify(SL.store.state));
        const r = await call('POST', API, { base: sync.rev, state: sent }, keepalive);
        if (r.ok) {
          sync.rev = r.data.rev;
          SL.store.setFileBase(r.data.rev, sent);
          sync.savedAt = Date.now();
          sync.error = null;
          return;
        }
        const why = r.data.code || r.data.error;
        if (!r.data.conflict) throw new Error(L('Datei nicht geschrieben', 'file not written') + (why ? ' (' + why + ')' : ''));
        if (!absorb(r.data).write) {
          sync.error = null;
          return;
        }
      }
      throw new Error(L('Datei ändert sich laufend', 'file keeps changing'));
    } catch (err) {
      const lost = err instanceof TypeError;
      if (lost) unconfirmed = sent;
      sync.error = lost ? unreachable() : err.message;
    } finally {
      status();
    }
  }

  // Back on this page (another tab, another window, another computer may have saved): read the file again.
  async function check() {
    if (sync.mode !== 'file' || busy || Date.now() - lastCheck < 3000) return;
    lastCheck = Date.now();
    const rev = sync.rev;
    let r;
    try {
      r = await call('GET', API);
    } catch (e) {
      sync.error = unreachable();
      status();
      return;
    }
    // A write of this page that ran meanwhile has seen the file already.
    if (!r.ok || busy || sync.rev !== rev) return;
    if (r.data.rev === sync.rev && !sync.error) {
      noteInfo(r.data);
      status();
      return;
    }
    if (absorb(r.data).write || sync.error) await flush();
    else status();
  }

  // Served by the helper: the progress carried over in the address, taken out of it before the router reads it.
  function takeCarry() {
    if (isFileCopy() || !location.hash.startsWith(CARRY)) return null;
    const text = location.hash.slice(CARRY.length);
    history.replaceState(null, '', location.pathname + location.search + '#/');
    return text;
  }

  /*
   * Starts keeping the progress: reads the file when the helper serves the page, else asks whether the helper
   * runs (opened as a file). options.redraw() draws the current page again. Returns a promise for the first round.
   */
  function start(options) {
    if (ready) return ready;
    hooks = Object.assign({ redraw() {} }, options);
    const carried = takeCarry();
    status();
    ready = begin(carried).catch((err) => console.error(err));
    return ready;
  }

  // The helper marks the pages it serves; another server (python -m http.server) is not asked for the progress
  // file, which would only log a failed request.
  async function servedByHelper() {
    try {
      const r = await fetch(location.pathname, { method: 'HEAD', cache: 'no-store' });
      return r.headers.get('X-Tutor-Helper') === '1';
    } catch (e) {
      return false;
    }
  }

  // What the served app says about progress carried over from the copy opened as a file.
  function carryToast(carried, leftOut) {
    if (!carried) {
      toast(L('Der mitgebrachte Fortschritt ließ sich nicht lesen. Exportiere ihn dort und importiere ihn hier.', 'The progress brought along could not be read. Export it there and import it here.'), true);
    } else if (leftOut) {
      toast(L('Der mitgebrachte Fortschritt ist älter als das letzte Zurücksetzen, Importieren oder Wiederherstellen hier und wurde nicht übernommen. In der als Datei geöffneten Kopie ist er noch da.',
        'The progress brought along is older than the last reset, import or restore here and was left out. It is still there in the copy opened as a file.'), true);
    } else {
      toast(L('Der Fortschritt der als Datei geöffneten Kopie ist übernommen.', 'The progress of the copy opened as a file has been taken over.'));
    }
  }

  async function begin(carriedText) {
    let info = null;
    if (!isFileCopy() && await servedByHelper()) {
      sync.reading = true;
      status();
      try {
        const r = await call('GET', API);
        if (r.ok) info = r.data;
        else sync.error = r.data.code || r.data.error || 'HTTP ' + r.status;
      } catch (e) {
        sync.error = unreachable();
      }
    }
    const carried = carriedText ? await unpackCarry(carriedText) : null;
    if (!info) {
      sync.mode = 'local';
      if (carried) {
        const res = reconcile(SL.store.state, null, null, carried);
        SL.store.replace(res.state);
        hooks.redraw();
        carryToast(carried, res.carryLeftOut);
      } else if (carriedText) {
        carryToast(null);
      }
      status();
      if (isFileCopy()) await probe();
      return;
    }
    sync.mode = 'file';
    SL.store.onSave(onSave);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
      else if (timer) flush(true);
    });
    window.addEventListener('focus', check);
    window.addEventListener('pagehide', () => { if (timer) flush(true); });
    const res = absorb(info, carried, true);
    if (carriedText) carryToast(carried, res.carryLeftOut);
    if (res.write) await flush();
    else status();
  }

  // Opened as a file: does the helper answer at its usual address? The page cannot read the answer, only see that one comes.
  async function probe() {
    try {
      await fetch(sync.helperApp + 'index.html', { mode: 'no-cors', cache: 'no-store' });
      sync.helper = true;
    } catch (e) {
      sync.helper = false;
    }
    status();
    showNote();
    const page = document.querySelector('.sync-page');
    if (page && SL.app) SL.app.route();
  }

  // Opens the served app; this copy's progress travels in the address once (the served app merges it).
  async function switchOver() {
    const state = SL.store.state;
    let link = sync.helperApp;
    if (hasProgress(state)) {
      const text = await packCarry(state);
      if (sync.helperApp.length + CARRY.length + text.length > MAX_LINK) {
        window.alert(L('Der Fortschritt ist zu groß für den Link. Exportiere ihn hier und importiere ihn in der App mit Tutor.',
          'The progress is too large for the link. Export it here and import it in the app with the tutor.'));
        return;
      }
      link += CARRY + text;
    }
    location.href = link;
  }

  // ---------- What the page shows ----------

  const h = (...args) => SL.ui.h(...args);

  // The footer line: where the progress is kept and when it was last saved.
  function status() {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('progress-status');
    const link = document.getElementById('progress-page');
    if (!el) return;
    let text = null;
    let title = '';
    let warn = false;
    if (sync.mode === 'pending') {
      // Until the helper has said that it serves this page, the footer keeps the text of index.html.
      if (sync.reading) text = L('Fortschrittsdatei wird gelesen …', 'Reading the progress file …');
    } else if (sync.mode === 'file') {
      text = L('Fortschritt in ', 'Progress in ') + shortFolder(sync.info && sync.info.folder);
      if (sync.error) {
        text += ' · ' + L('nicht gespeichert: ', 'not saved: ') + sync.error;
        warn = true;
      } else if (sync.savedAt) {
        text += ' · ' + L('gespeichert ', 'saved ') + when(sync.savedAt);
      }
      title = sync.info ? sync.info.file : '';
    } else if (isFileCopy()) {
      text = L('Als Datei geöffnet: Fortschritt nur in diesem Browser.', 'Opened as a file: progress is kept in this browser only.');
    } else if (sync.reading) {
      // The helper serves the page but could not read the file.
      text = L('Fortschrittsdatei nicht lesbar (', 'Progress file not readable (') + sync.error +
        L('), Fortschritt vorerst nur in diesem Browser', '), progress kept in this browser for now');
      warn = true;
    } else {
      // Served by another server: as in index.html.
      text = L('Fortschritt wird nur in diesem Browser gespeichert.', 'Progress is stored only in this browser.');
    }
    if (text !== null) el.textContent = text;
    el.title = title;
    el.classList.toggle('sync-warn', warn);
    if (link && sync.mode === 'file') link.textContent = L('Speicherort und Sicherungen', 'Storage and backups');
  }

  // A short message at the bottom of the window.
  function toast(text, warn) {
    const old = document.querySelector('.sync-toast');
    if (old) old.remove();
    const el = h('div', { class: 'sync-toast' + (warn ? ' is-warn' : ''), role: 'status' }, text);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 7000);
  }

  // Opened as a file with the helper running: a note above the page, until it is hidden.
  function showNote() {
    const main = document.getElementById('app');
    const data = SL.store.extra('sync');
    if (!sync.helper || !main || document.querySelector('.sync-note') || (data && data.hideFileNote)) return;
    const carry = hasProgress(SL.store.state);
    const note = h('div', { class: 'sync-note', role: 'note' },
      h('div', { class: 'container sync-note-inner' },
        h('p', { class: 'sync-note-text' },
          h('strong', null, L('Als Datei geöffnet.', 'Opened as a file.')), ' ',
          L('Dein Fortschritt hier bleibt in diesem Browser, getrennt von der App mit Tutor. Die speichert ihn in einer Datei, mit Sicherungen.',
            'Your progress here stays in this browser, separate from the app with the tutor, which keeps it in a file, with backups.')),
        h('div', { class: 'sync-note-actions' },
          SL.ui.button(carry ? L('Mit Fortschritt zur App mit Tutor', 'Take my progress to the app with the tutor') : L('Zur App mit Tutor', 'To the app with the tutor'),
            switchOver, 'btn-primary btn-small'),
          SL.ui.button(L('Ausblenden', 'Hide'), () => {
            SL.store.extra('sync', () => ({ hideFileNote: false })).hideFileNote = true;
            SL.store.save();
            note.remove();
          }, 'btn-ghost btn-small'))));
    main.parentNode.insertBefore(note, main);
  }

  function section(title, ...children) {
    return h('section', { class: 'sync-section' }, h('h2', null, title), ...children);
  }

  const MESSAGES = {
    relative: () => L('Gib den vollständigen Pfad eines Ordners an, zum Beispiel C:\\Users\\Name\\OneDrive\\Stochastic Learning.',
      'Enter the full path of a folder, for example C:\\Users\\Name\\OneDrive\\Stochastic Learning.'),
    inside: () => L('Der Ordner muss außerhalb des Projektordners liegen.', 'The folder must lie outside the project folder.'),
    'not-folder': () => L('Dieser Pfad ist eine Datei, kein Ordner.', 'This path is a file, not a folder.'),
    create: () => L('In diesen Ordner kann der Helfer nicht schreiben.', 'The helper cannot write to this folder.')
  };

  // Moves the progress file to another folder (null: the default one) and merges with a progress found there.
  async function changeFolder(folder, message) {
    message.className = 'sync-message muted small';
    message.textContent = L('Einen Moment …', 'One moment …');
    try {
      // The old file first gets what is still waiting; otherwise it stays as it is.
      if (timer || busy || sync.error) await flush();
      const r = await call('POST', API + '/folder', { folder });
      if (!r.ok) {
        const known = r.data.code && MESSAGES[r.data.code];
        const why = r.data.code || r.data.error;
        throw new Error(known ? known() : L('Der Ordner ließ sich nicht wählen', 'The folder could not be chosen') + (why ? ' (' + why + ').' : '.'));
      }
      sync.info = null;
      sync.savedAt = null;
      const found = isProgress(r.data.state);
      if (absorb(r.data).write) await flush();
      if (sync.error) throw new Error(sync.error);
      status();
      SL.app.route();
      toast(found ? L('Ordner gewechselt; der Fortschritt dort ist mit deinem zusammengeführt.', 'Folder changed; the progress found there has been merged with yours.')
        : L('Ordner gewechselt; dein Fortschritt liegt jetzt dort.', 'Folder changed; your progress is kept there now.'));
    } catch (err) {
      message.className = 'sync-message sync-warn small';
      message.textContent = err instanceof TypeError ? unreachable() : err.message;
    }
  }

  async function restoreBackup(backup) {
    const ask = L('Diesen Stand wiederherstellen? Er ersetzt deinen jetzigen Fortschritt; der jetzige bleibt als Sicherung erhalten.',
      'Restore this version? It replaces your current progress; the current one is kept as a backup.');
    if (!window.confirm(ask)) return;
    try {
      const r = await call('GET', API + '/backups/' + encodeURIComponent(backup.id));
      if (!r.ok) throw new Error(L('Die Sicherung ließ sich nicht lesen.', 'The backup could not be read.'));
      SL.store.restore(r.data.state);
      await flush();
      if (sync.error) throw new Error(sync.error);
      hooks.redraw();
      toast(L('Sicherung wiederhergestellt.', 'Backup restored.'));
    } catch (err) {
      window.alert(err instanceof TypeError ? unreachable() : err.message);
    }
  }

  function backupLabel(b) {
    if (b.kind === 'day') return L('Ende des Tages ', 'End of the day ') + dayOf(b.time);
    return when(b.time, true);
  }

  function backupMeta(b) {
    const s = b.summary;
    if (!s) return L('nicht lesbar', 'not readable');
    return s.lessons + L(s.lessons === 1 ? ' Lektion abgeschlossen' : ' Lektionen abgeschlossen', s.lessons === 1 ? ' lesson completed' : ' lessons completed') +
      '; ' + s.days + L(s.days === 1 ? ' Lerntag' : ' Lerntage', s.days === 1 ? ' day of learning' : ' days of learning');
  }

  async function fillBackups(list) {
    let r;
    try {
      r = await call('GET', API + '/backups');
    } catch (e) {
      r = null;
    }
    SL.ui.clear(list);
    const backups = r && r.ok && Array.isArray(r.data.backups) ? r.data.backups : null;
    if (!backups) {
      list.appendChild(h('li', { class: 'sync-warn small' }, L('Die Sicherungen ließen sich nicht lesen.', 'The backups could not be read.')));
      return;
    }
    if (!backups.length) {
      list.appendChild(h('li', { class: 'muted small' }, L('Noch keine: die erste entsteht, sobald die Datei zum ersten Mal überschrieben wird.',
        'None yet: the first one is made when the file is overwritten for the first time.')));
      return;
    }
    backups.forEach((b) => {
      list.appendChild(h('li', { class: 'sync-backup' },
        h('span', { class: 'sync-backup-when' }, backupLabel(b)),
        h('span', { class: 'sync-backup-meta' }, backupMeta(b)),
        b.summary ? SL.ui.button(L('Wiederherstellen', 'Restore'), () => restoreBackup(b), 'btn-small') : null));
    });
  }

  function renderFile(page) {
    const info = sync.info || {};
    const input = h('input', { class: 'sync-input', id: 'sync-folder', type: 'text', value: info.folder || '', spellcheck: false, autocomplete: 'off' });
    const message = h('p', { class: 'sync-message muted small' });
    const use = (folder) => changeFolder(folder, message);
    // Windows compares paths without regard to case. The default folder has its own button once another is chosen.
    const samePath = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();
    const others = (info.suggestions || []).filter((f) => !samePath(f, info.folder) && !(info.custom && samePath(f, info.defaultFolder)));
    page.appendChild(section(L('Wo dein Fortschritt liegt', 'Where your progress is kept'),
      h('p', null, L('Datei: ', 'File: '), h('code', { class: 'sync-path' }, info.file || '')),
      h('p', { class: sync.error ? 'sync-warn small' : 'muted small' }, sync.error
        ? L('Nicht gespeichert: ', 'Not saved: ') + sync.error
        : L('Zuletzt gespeichert: ', 'Last saved: ') + when(sync.savedAt, true)),
      h('label', { class: 'sync-label', for: 'sync-folder' }, L('Ordner', 'Folder')),
      h('div', { class: 'sync-form' }, input, SL.ui.button(L('Ordner übernehmen', 'Use this folder'), () => use(input.value), 'btn-primary btn-small')),
      others.length || info.custom ? h('div', { class: 'sync-suggestions' },
        others.map((f) => SL.ui.button(L('Verwenden: ', 'Use: ') + shortFolder(f), () => use(f), 'btn-ghost btn-small')),
        info.custom ? SL.ui.button(L('Zurück zum Standardordner', 'Back to the default folder'), () => use(null), 'btn-ghost btn-small') : null) : null,
      message,
      h('p', { class: 'muted small sync-hint' }, L('Liegt der Ordner in OneDrive, wandert dein Fortschritt mit auf deine anderen Computer: Wähle dort denselben Ordner. Findet die App im neuen Ordner schon einen Fortschritt, führt sie ihn mit deinem zusammen; die Datei im alten Ordner bleibt liegen.',
        'If the folder is in OneDrive, your progress travels to your other computers: choose the same folder there. If the app finds progress in the new folder already, it merges it with yours; the file in the old folder stays where it is.'))));
    const list = h('ul', { class: 'sync-backups' }, h('li', { class: 'muted small' }, L('Sicherungen werden gelesen …', 'Reading the backups …')));
    page.appendChild(section(L('Sicherungen', 'Backups'),
      h('p', null, L('Neben der Datei, im Ordner „backups“: der letzte Stand jedes der letzten 14 Tage und die letzten 10 Zwischenstände – höchstens einer alle zehn Minuten, und immer einer, bevor Zurücksetzen, Import oder Wiederherstellen den Fortschritt ersetzen.',
        'Next to the file, in the folder "backups": the last version of each of the last 14 days and the last 10 versions in between – at most one every ten minutes, and always one before a reset, an import or a restore replaces the progress.')),
      list));
    fillBackups(list);
  }

  function renderLocal(page) {
    const file = isFileCopy();
    if (sync.reading) {
      // The helper's message is text, not HTML.
      page.appendChild(h('div', { class: 'callout callout-warn' },
        h('strong', null, L('Der Tutor-Helfer konnte die Fortschrittsdatei nicht lesen', 'The tutor helper could not read the progress file')),
        ' (' + (sync.error || '') + L('). Dein Fortschritt liegt vorerst nur in diesem Browser. Lade die Seite neu, sobald die Datei wieder erreichbar ist; dann wird beides zusammengeführt.',
          '). Your progress is kept in this browser for now. Reload the page once the file can be reached again; the two are merged then.')));
      return;
    }
    page.appendChild(SL.ui.callout('info', file
      ? L('<strong>Diese Kopie ist als Datei geöffnet.</strong> Ihr Fortschritt liegt nur in diesem Browser – getrennt von der App mit Tutor unter <code>' + sync.helperApp + '</code>, die ihn in einer Datei mit Sicherungen speichert.',
        '<strong>This copy is opened as a file.</strong> Its progress is kept in this browser only – separate from the app with the tutor at <code>' + sync.helperApp + '</code>, which keeps it in a file with backups.')
      : L('<strong>Diese Kopie wird nicht vom Tutor-Helfer bereitgestellt.</strong> Ihr Fortschritt liegt nur in diesem Browser.',
        '<strong>This copy is not served by the tutor helper.</strong> Its progress is kept in this browser only.')));
    if (file && sync.helper) {
      page.appendChild(section(L('Zur App mit Tutor wechseln', 'Move to the app with the tutor'),
        h('p', null, hasProgress(SL.store.state)
          ? L('Der Helfer läuft. Dein Fortschritt von hier wird einmal mitgenommen und dort mit dem vorhandenen zusammengeführt; diese Kopie bleibt, wie sie ist.',
            'The helper is running. Your progress from here is taken along once and merged there with what is already there; this copy stays as it is.')
          : L('Der Helfer läuft. Hier gibt es noch keinen Fortschritt mitzunehmen.', 'The helper is running. There is no progress here to take along yet.')),
        h('div', { class: 'actions' }, SL.ui.button(hasProgress(SL.store.state) ? L('Mit Fortschritt zur App mit Tutor', 'Take my progress to the app with the tutor')
          : L('Zur App mit Tutor', 'To the app with the tutor'), switchOver, 'btn-primary'))));
    } else if (file) {
      page.appendChild(section(L('Fortschritt in einer Datei', 'Progress in a file'),
        h('p', null, sync.helper === false
          ? L('Der Tutor-Helfer läuft gerade nicht. Starte ihn mit einem Doppelklick auf start-tutor.cmd im Projektordner: Er öffnet die App mit Tutor, und diese Seite bietet dann an, deinen Fortschritt mitzunehmen.',
            'The tutor helper is not running. Start it by double-clicking start-tutor.cmd in the project folder: it opens the app with the tutor, and this page then offers to take your progress along.')
          : L('Es wird geprüft, ob der Tutor-Helfer läuft …', 'Checking whether the tutor helper is running …')),
        sync.helper === false ? h('div', { class: 'actions' }, SL.ui.button(L('Erneut prüfen', 'Check again'), () => probe())) : null));
    }
    page.appendChild(section(L('Ohne Helfer', 'Without the helper'),
      h('p', null, L('Sichere deinen Fortschritt mit „Fortschritt exportieren“ unten auf der Seite und lies ihn mit „importieren“ wieder ein – auch auf einem anderen Computer.',
        'Back up your progress with "Export progress" at the bottom of the page and read it back with "import" – on another computer, too.'))));
  }

  function render(el, id) {
    if (id !== undefined) return false;
    const page = h('div', { class: 'sync-page' });
    page.appendChild(SL.ui.breadcrumb([{ label: L('Start', 'Home'), href: '#/' }, { label: L('Speicherort und Sicherungen', 'Storage and backups') }]));
    page.appendChild(h('header', { class: 'page-head' },
      h('p', { class: 'eyebrow' }, L('Fortschritt', 'Progress')),
      h('h1', null, L('Speicherort und Sicherungen', 'Storage and backups')),
      h('p', { class: 'lead' }, L('Wo die App deinen Fortschritt speichert und wie du ihn sicherst oder auf einen anderen Computer mitnimmst.',
        'Where the app keeps your progress, and how to back it up or take it to another computer.'))));
    el.appendChild(page);
    if (sync.mode === 'pending') {
      page.appendChild(h('p', { class: 'muted' }, L('Einen Moment …', 'One moment …')));
      if (ready) ready.then(() => { if (page.isConnected) SL.app.route(); });
    } else if (sync.mode === 'file') {
      renderFile(page);
    } else {
      renderLocal(page);
    }
    return undefined;
  }

  SL.registerRoute('fortschritt', { title: () => L('Speicherort und Sicherungen', 'Storage and backups'), nav: 'home', render });

  SL.sync = {
    get mode() { return sync.mode; },
    // Where the copy opened as a file looks for the served app; a check may point it at a helper on another port.
    get helperApp() { return sync.helperApp; },
    set helperApp(url) { sync.helperApp = url; },
    start,
    flush,
    probe,
    // Pure parts, for the tests.
    sameProgress,
    hasProgress,
    baseFor,
    reconcile,
    shortFolder,
    packCarry,
    unpackCarry
  };
})(window.SL = window.SL || {});
