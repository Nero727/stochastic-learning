/* Tutor panel: a chat about the question in focus, answered by the local tutor helper (helper/tutor-helper.js). */
(function (SL) {
  'use strict';

  const { h, clear, typeset } = SL.ui;
  const L = SL.L;
  const KEY = 'stochastic-learning.tutor';
  const HELPER_URL = 'http://localhost:8787/app/';
  const SUGGESTIONS = [
    L('Ich komme nicht weiter.', 'I’m stuck.'),
    L('Was ist hier eigentlich gefragt?', 'What is the question actually asking?'),
    L('Wie fange ich an?', 'How do I start?')
  ];

  const threads = new Map(); // focus id → [{ role: 'user' | 'tutor', text }]
  let settings = readSettings();
  let helper = null; // null while unknown, else the helper's status or { ok: false }
  let pending = null; // { target, controller }
  let notice = null; // { id, text }: a failed request, shown with its own question only
  let isOpen = false;
  let ui = null;
  const narrow = window.matchMedia('(max-width: 600px)');

  // Engine and model are kept apart from the learning progress, so they never end up in a progress export.
  function readSettings() {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch (e) {
      // The choice then lasts for this visit.
    }
  }

  const served = () => location.protocol === 'http:' || location.protocol === 'https:';

  function checkHelper() {
    if (!served()) {
      helper = { ok: false };
      render();
      return;
    }
    helper = null;
    render();
    fetch('/api/tutor/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { ok: false }))
      .catch(() => ({ ok: false }))
      .then((data) => {
        helper = data && data.ok && data.backends ? data : { ok: false };
        renderSettings();
        render();
      });
  }

  // The chosen engine if it is installed, else the helper's default; null when neither tool was found.
  function engine() {
    const b = helper && helper.ok ? helper.backends : null;
    if (!b) return null;
    let id = b[settings.backend] && b[settings.backend].available ? settings.backend : helper.defaultBackend;
    if (!b[id] || !b[id].available) id = Object.keys(b).find((k) => b[k].available);
    if (!id) return null;
    const wanted = (settings.models || {})[id];
    return { id, model: b[id].models.includes(wanted) ? wanted : b[id].defaultModel };
  }

  // ---------- Panel ----------

  function build() {
    const launcher = h('button', { type: 'button', class: 'tutor-launcher', hidden: true, 'aria-haspopup': 'dialog', 'aria-expanded': 'false', onClick: open },
      h('span', { 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>' }),
      L('Tutor fragen', 'Ask the tutor'));
    const focusLabel = h('p', { class: 'tutor-focus' });
    const settingsBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': L('Einstellungen', 'Settings'), title: L('Einstellungen', 'Settings'), 'aria-expanded': 'false', onClick: toggleSettings }, '⚙');
    const closeBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': L('Tutor schließen', 'Close the tutor'), title: L('Schließen', 'Close'), onClick: close }, '✕');
    const settingsBox = h('div', { class: 'tutor-settings', hidden: true });
    const noticeBox = h('div', { class: 'tutor-notice', 'aria-live': 'polite' });
    const log = h('div', { class: 'tutor-log', 'aria-live': 'polite' });
    const chips = h('div', { class: 'tutor-chips' }, SUGGESTIONS.map((text) => h('button', { type: 'button', class: 'tutor-chip', onClick: () => send(text) }, text)));
    const input = h('textarea', {
      class: 'tutor-input',
      rows: '2',
      maxlength: '2000',
      placeholder: L('Was hast du dir schon überlegt?', 'What have you thought so far?'),
      'aria-label': L('Nachricht an den Tutor', 'Message to the tutor')
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        send(input.value);
      }
    });
    const sendBtn = h('button', { type: 'submit', class: 'btn btn-primary' }, L('Senden', 'Send'));
    const form = h('form', { class: 'tutor-compose' }, input, sendBtn);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      send(input.value);
    });
    const panel = h('aside', { class: 'tutor-panel', role: 'dialog', 'aria-label': 'Tutor', hidden: true },
      h('header', { class: 'tutor-head' }, h('div', { class: 'tutor-heading' }, h('strong', null, 'Tutor'), focusLabel), settingsBtn, closeBtn),
      settingsBox,
      noticeBox,
      log,
      chips,
      form,
      h('p', { class: 'tutor-foot' }, L('Der Tutor führt dich zur Lösung, statt sie zu verraten. Fragen vor dem Lösen zählen wie ein Tipp.',
        'The tutor guides you to the solution instead of giving it away. Asking before you solve counts like a hint.')));
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
    document.body.append(launcher, panel);
    ui = { launcher, panel, focusLabel, settingsBtn, settingsBox, noticeBox, log, chips, input, sendBtn };
  }

  // On a phone the panel covers the page, so the page behind it is taken out of reach of keyboard and screen readers.
  function applyModal() {
    const modal = isOpen && narrow.matches;
    ui.panel.setAttribute('aria-modal', String(modal));
    for (const el of document.body.children) {
      if (el !== ui.panel) el.inert = modal;
    }
    if (modal && !ui.panel.contains(document.activeElement)) (ui.input.disabled ? ui.panel.querySelector('.icon-btn') : ui.input).focus();
  }

  const isModal = () => isOpen && narrow.matches;

  function open() {
    const target = SL.tutor.getFocus();
    if (!ui || !target) return;
    isOpen = true;
    ui.panel.hidden = false;
    ui.launcher.setAttribute('aria-expanded', 'true');
    document.body.classList.add('tutor-open');
    applyModal();
    if (!helper || !helper.ok) checkHelper();
    render();
    (ui.input.disabled ? ui.panel.querySelector('.icon-btn') : ui.input).focus();
  }

  function close() {
    if (!ui || !isOpen) return;
    isOpen = false;
    ui.panel.hidden = true;
    applyModal();
    ui.launcher.hidden = !SL.tutor.getFocus();
    ui.launcher.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('tutor-open');
    if (!ui.launcher.hidden) ui.launcher.focus();
  }

  function toggleSettings() {
    const show = ui.settingsBox.hidden;
    ui.settingsBox.hidden = !show;
    ui.settingsBtn.setAttribute('aria-expanded', String(show));
    if (show) renderSettings();
  }

  function renderSettings() {
    if (!ui) return;
    clear(ui.settingsBox);
    const b = helper && helper.ok ? helper.backends : null;
    const eng = engine();
    if (!b || !eng) {
      ui.settingsBox.appendChild(h('p', { class: 'muted small' }, L('Die Einstellungen erscheinen, sobald der Helfer läuft.', 'Settings appear once the helper is running.')));
      return;
    }
    const plan = { claude: L('dein Claude-Abo', 'your Claude plan'), codex: L('dein ChatGPT-Abo', 'your ChatGPT plan') };
    const engineSelect = h('select', { class: 'tutor-select' }, Object.keys(b).map((id) => h('option', { value: id, selected: id === eng.id, disabled: !b[id].available },
      b[id].label + ' · ' + (b[id].available ? plan[id] || id : L('nicht gefunden', 'not found')))));
    engineSelect.addEventListener('change', () => {
      settings.backend = engineSelect.value;
      saveSettings();
      renderSettings();
    });
    const modelSelect = h('select', { class: 'tutor-select' }, b[eng.id].models.map((m) => h('option', { value: m, selected: m === eng.model },
      m + (m === b[eng.id].defaultModel ? L(' (Standard)', ' (default)') : ''))));
    modelSelect.addEventListener('change', () => {
      settings.models = Object.assign({}, settings.models, { [eng.id]: modelSelect.value });
      saveSettings();
    });
    ui.settingsBox.append(
      h('label', { class: 'tutor-field' }, h('span', null, L('Antwortet über', 'Answers via')), engineSelect),
      h('label', { class: 'tutor-field' }, h('span', null, L('Modell', 'Model')), modelSelect),
      h('p', { class: 'muted small' }, L('Größere Modelle antworten gründlicher, verbrauchen aber mehr von deinem Abo-Kontingent.',
        'Larger models answer more thoroughly but use more of your plan’s allowance.')));
  }

  function offlineNotice() {
    const start = L('Der Tutor braucht den lokalen Helfer. Doppelklicke <code>start-tutor.cmd</code> im Projektordner; er öffnet die App unter ',
      'The tutor needs the local helper. Double-click <code>start-tutor.cmd</code> in the project folder; it opens the app at ');
    const box = h('div', null, h('p', { html: start + '<a href="' + HELPER_URL + '">' + HELPER_URL + '</a>.' }));
    if (served()) box.appendChild(h('button', { type: 'button', class: 'btn btn-small', onClick: checkHelper }, L('Erneut verbinden', 'Connect again')));
    return box;
  }

  function bubble(msg) {
    if (msg.role === 'user') return h('div', { class: 'tutor-msg is-user' }, msg.text);
    return h('div', { class: 'tutor-msg is-tutor', html: SL.tutor.formatReply(msg.text) });
  }

  function render() {
    if (!ui) return;
    const target = SL.tutor.getFocus();
    ui.launcher.hidden = !target || isOpen;
    if (!target) {
      close();
      return;
    }
    if (!isOpen) return;
    const ctx = target.snapshot();
    const pol = SL.tutor.policy(ctx);
    ui.focusLabel.textContent = target.label;

    clear(ui.noticeBox);
    let usable = false;
    if (helper === null) ui.noticeBox.textContent = L('Verbinde mit dem Tutor-Helfer …', 'Connecting to the tutor helper …');
    else if (!helper.ok) ui.noticeBox.appendChild(offlineNotice());
    else if (!engine()) ui.noticeBox.textContent = L('Der Helfer findet weder Claude Code noch Codex auf diesem Computer.', 'The helper finds neither Claude Code nor Codex on this computer.');
    else if (!pol.available) ui.noticeBox.textContent = pol.reason;
    else {
      usable = true;
      if (pending && pending.target !== target) ui.noticeBox.textContent = L('Der Tutor antwortet noch auf deine Frage zu „', 'The tutor is still answering your question about “') + pending.target.label + L('“ …', '” …');
      else if (notice && notice.id === target.id) ui.noticeBox.textContent = notice.text;
    }

    const thread = threads.get(target.id) || [];
    clear(ui.log);
    if (!thread.length && usable) {
      ui.log.appendChild(h('p', { class: 'tutor-empty' }, pol.unlocked
        ? L('Frag ruhig nach dem Warum – oder nach allem, was dir noch unklar ist.', 'Feel free to ask why it works – or about anything that is still unclear.')
        : L('Wo hängst du? Erzähl, was du dir schon überlegt hast – ich helfe dir, selbst auf die Lösung zu kommen.', 'Where are you stuck? Tell me what you have thought so far – I’ll help you find the solution yourself.')));
    }
    thread.forEach((msg) => ui.log.appendChild(bubble(msg)));
    if (pending && pending.target === target) ui.log.appendChild(h('div', { class: 'tutor-msg is-tutor is-pending' }, L('Der Tutor denkt nach …', 'The tutor is thinking …')));
    typeset(ui.log);
    ui.log.scrollTop = ui.log.scrollHeight;

    const busy = !!pending;
    ui.input.disabled = !usable;
    ui.sendBtn.disabled = !usable || busy;
    ui.chips.hidden = !usable || thread.length > 0;
    ui.chips.querySelectorAll('button').forEach((b) => { b.disabled = busy; });
  }

  // ---------- Asking ----------

  function send(raw) {
    const text = String(raw || '').trim();
    const target = SL.tutor.getFocus();
    const eng = engine();
    if (!text || !target || !eng || pending) return;
    const ctx = target.snapshot();
    if (!SL.tutor.policy(ctx).available) return;
    if (!threads.has(target.id)) threads.set(target.id, []);
    const thread = threads.get(target.id);
    const request = SL.tutor.buildRequest(ctx, thread, text);
    thread.push({ role: 'user', text });
    ui.input.value = '';
    notice = null;
    const controller = new AbortController();
    pending = { target, controller };
    render();

    fetch('/api/tutor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ backend: eng.id, model: eng.model, system: request.system, prompt: request.prompt }),
      signal: controller.signal
    })
      .then((r) => r.json().catch((err) => {
        if (controller.signal.aborted) throw err;
        return { ok: false, error: 'HTTP ' + r.status };
      }))
      .then((data) => {
        if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');
        if (!data.ok) throw new Error(data.error || 'HTTP error');
        // Counted when the reply arrives, and only if the question is still open by then.
        if (target.onHelp && SL.tutor.countsAsHelp(target.snapshot())) target.onHelp();
        thread.push({ role: 'tutor', text: data.text });
      })
      .catch((err) => {
        thread.pop();
        if (controller.signal.aborted || err.name === 'AbortError') return;
        notice = { id: target.id, text: L('Keine Antwort: ', 'No reply: ') + err.message };
        if (SL.tutor.getFocus() === target && !ui.input.value) ui.input.value = text;
      })
      .then(() => {
        if (pending && pending.controller === controller) pending = null;
        render();
      });
  }

  // A reply for a question that is still on the page is kept for when the learner comes back to it;
  // one for a question that has gone (another card, another page) is cancelled.
  SL.tutor.onFocus(() => {
    if (pending && !(pending.target.alive && pending.target.alive())) pending.controller.abort();
    render();
  });

  narrow.addEventListener('change', () => { if (ui) applyModal(); });

  document.addEventListener('DOMContentLoaded', () => {
    build();
    render();
  });

  SL.tutorPanel = { open, close, isModal };
})(window.SL = window.SL || {});
