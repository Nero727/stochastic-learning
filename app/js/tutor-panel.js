/* Tutor panel: a chat about the question in focus, answered by the local tutor helper (helper/tutor-helper.js).
   On an interview problem the same panel is the interviewer, who opens the conversation itself. */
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
  // What a candidate may always say in an interview; offered while the problem is open.
  const INTERVIEW_CHIPS = [
    L('Kannst du die Aufgabe präzisieren?', 'Could you clarify the problem?'),
    L('Einen Hinweis, bitte.', 'A hint, please.')
  ];
  const CARRY_ON = L('Wie geht es weiter?', 'What comes next?');
  // The words of the panel in its two roles: the tutor of a card, task or page, and the interviewer of an interview problem.
  const ROLES = {
    tutor: {
      name: 'Tutor',
      launcher: L('Tutor fragen', 'Ask the tutor'),
      short: 'Tutor',
      placeholder: L('Was hast du dir schon überlegt?', 'What have you thought so far?'),
      message: L('Nachricht an den Tutor', 'Message to the tutor'),
      thinking: L('Der Tutor denkt nach …', 'The tutor is thinking …'),
      foot: L('Der Tutor führt dich zur Lösung, statt sie zu verraten. Fragen vor dem Lösen zählen wie ein Tipp.',
        'The tutor guides you to the solution instead of giving it away. Asking before you solve counts like a hint.')
    },
    interviewer: {
      name: 'Interviewer',
      launcher: 'Interviewer',
      short: 'Interviewer',
      placeholder: L('Erkläre, wie du vorgehst …', 'Talk through your approach …'),
      message: L('Nachricht an den Interviewer', 'Message to the interviewer'),
      thinking: L('Der Interviewer überlegt …', 'The interviewer is thinking …'),
      foot: L('Der Interviewer kennt die Lösung, verrät sie aber nicht. Deine Antwort gibst du im Antwortfeld der Seite ein; nur ein Hinweis von ihm zählt als Hilfe.',
        'The interviewer knows the solution but does not give it away. You enter your answer in the answer box on the page; only a hint from the interviewer counts as help.')
    }
  };

  const threads = new Map(); // focus id → [{ role: 'user' | 'tutor', text, hint? }]
  const told = new Set(); // interviews whose interviewer has heard that the problem is solved or its solution open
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
      renderSettings();
      render();
      return;
    }
    helper = null;
    renderSettings();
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
    const launcherLabel = h('span', { class: 'tutor-launcher-label' }, ROLES.tutor.launcher);
    // The short name stands in for the label in the bottom bar of a phone.
    const launcherShort = h('span', { class: 'tutor-launcher-short', 'aria-hidden': 'true' }, ROLES.tutor.short);
    const launcher = h('button', { type: 'button', class: 'tutor-launcher', hidden: true, 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': ROLES.tutor.launcher, onClick: open },
      h('span', { 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>' }),
      launcherLabel,
      launcherShort);
    const title = h('strong', null, ROLES.tutor.name);
    const focusLabel = h('p', { class: 'tutor-focus' });
    // The choice of engine and model is shown until the learner hides it; that is remembered with the settings.
    const choiceShown = !settings.hideChoice;
    const settingsBtn = h('button', { type: 'button', class: 'btn btn-small', 'aria-expanded': String(choiceShown), onClick: toggleSettings }, L('KI wählen', 'Choose AI'));
    const closeBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': L('Tutor schließen', 'Close the tutor'), title: L('Schließen', 'Close'), onClick: close }, '✕');
    const settingsBox = h('div', { class: 'tutor-settings', hidden: !choiceShown });
    const noticeBox = h('div', { class: 'tutor-notice', 'aria-live': 'polite' });
    const log = h('div', { class: 'tutor-log', 'aria-live': 'polite' });
    const chips = h('div', { class: 'tutor-chips' }, SUGGESTIONS.map((text) => h('button', { type: 'button', class: 'tutor-chip', onClick: () => send(text) }, text)));
    const interviewChips = h('div', { class: 'tutor-chips', hidden: true }, INTERVIEW_CHIPS.map((text) => h('button', { type: 'button', class: 'tutor-chip', onClick: () => send(text) }, text)));
    const input = h('textarea', {
      class: 'tutor-input',
      rows: '2',
      maxlength: '2000',
      placeholder: ROLES.tutor.placeholder,
      'aria-label': ROLES.tutor.message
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
    const foot = h('p', { class: 'tutor-foot' }, ROLES.tutor.foot);
    const panel = h('aside', { class: 'tutor-panel', role: 'dialog', 'aria-label': ROLES.tutor.name, hidden: true },
      h('header', { class: 'tutor-head' }, h('div', { class: 'tutor-heading' }, title, focusLabel), settingsBtn, closeBtn),
      settingsBox,
      noticeBox,
      log,
      chips,
      interviewChips,
      form,
      foot);
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
    document.body.append(launcher, panel);
    ui = { launcher, launcherLabel, launcherShort, panel, title, focusLabel, settingsBtn, settingsBox, noticeBox, log, chips, interviewChips, input, sendBtn, foot };
  }

  /*
   * Exactly one visible way to the tutor, and it never covers the page:
   * - A page with a bottom bar (card player, level practice and test) has a `.tutor-dock` in it; the button
   *   moves there, beside the main button.
   * - A focus target may bring its own button on the page (`target.entry`: a task card's "Ask the tutor",
   *   the interview page's "Open the interviewer"); while that is on the page, the floating button stays hidden.
   * - Otherwise the button floats in the corner, and body.has-tutor-launcher keeps room free for it below the page.
   */
  function place(target) {
    const dock = document.querySelector('.tutor-dock');
    const home = dock || document.body;
    if (ui.launcher.parentNode !== home) home.insertBefore(ui.launcher, dock ? null : ui.panel);
    const ownEntry = !dock && !!target && !!target.entry && target.entry.isConnected;
    ui.launcher.classList.toggle('is-docked', !!dock);
    ui.launcher.hidden = !target || isOpen || ownEntry;
    document.body.classList.toggle('has-tutor-dock', !!dock);
    document.body.classList.toggle('has-tutor-launcher', !dock && !ui.launcher.hidden);
  }

  // Where the keyboard lands when the panel opens: the button that starts an interview, else the message box.
  function focusInside() {
    const start = ui.log.querySelector('.interview-start .btn');
    (start && !start.disabled ? start : ui.input.disabled ? ui.panel.querySelector('.icon-btn') : ui.input).focus();
  }

  // On a phone the panel covers the page, so the page behind it is taken out of reach of keyboard and screen readers.
  function applyModal() {
    const modal = isOpen && narrow.matches;
    ui.panel.setAttribute('aria-modal', String(modal));
    for (const el of document.body.children) {
      if (el !== ui.panel) el.inert = modal;
    }
    if (modal && !ui.panel.contains(document.activeElement)) focusInside();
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
    focusInside();
  }

  function close() {
    if (!ui || !isOpen) return;
    isOpen = false;
    ui.panel.hidden = true;
    applyModal();
    const target = SL.tutor.getFocus();
    place(target);
    ui.launcher.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('tutor-open');
    if (!ui.launcher.hidden) ui.launcher.focus();
    else if (target && target.entry && target.entry.isConnected) target.entry.focus();
  }

  function toggleSettings() {
    const show = ui.settingsBox.hidden;
    ui.settingsBox.hidden = !show;
    ui.settingsBtn.setAttribute('aria-expanded', String(show));
    settings.hideChoice = !show;
    saveSettings();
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
      render();
    });
    const modelSelect = h('select', { class: 'tutor-select' }, b[eng.id].models.map((m) => h('option', { value: m, selected: m === eng.model },
      m + (m === b[eng.id].defaultModel ? L(' (Standard)', ' (default)') : ''))));
    modelSelect.addEventListener('change', () => {
      settings.models = Object.assign({}, settings.models, { [eng.id]: modelSelect.value });
      saveSettings();
      render();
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

  // The start of an interview: what to expect, and the button that lets the interviewer open the conversation.
  function interviewStart(ctx) {
    return h('div', { class: 'tutor-empty interview-start' },
      h('p', null, ctx.unlocked
        ? L('Du kennst die Lösung dieser Aufgabe schon. Im Interview erklärst du deinen Weg, als hörte dir jemand zu, und beantwortest die Nachfragen.',
          'You already know the solution to this problem. In the interview you explain your reasoning as if someone were listening, and answer the follow-up questions.')
        : L('Der Interviewer stellt dir die Aufgabe und fragt nach deinem Vorgehen, wie in einem Trading-Interview. Denk laut, frag nach, wenn etwas unklar ist, und nimm dir Zeit. Dein Ergebnis gibst du am Ende im Antwortfeld der Seite ein.',
          'The interviewer poses the problem and asks about your approach, as in a trading interview. Think aloud, ask when something is unclear, and take your time. At the end you enter your result in the answer box on the page.')),
      h('button', { type: 'button', class: 'btn btn-primary', disabled: !!pending, onClick: () => send('', true) }, L('Interview starten', 'Start the interview')));
  }

  function render() {
    if (!ui) return;
    const target = SL.tutor.getFocus();
    place(target);
    if (!target) {
      close();
      return;
    }
    const named = target.role === 'interviewer' ? ROLES.interviewer : ROLES.tutor;
    ui.launcherLabel.textContent = named.launcher;
    ui.launcherShort.textContent = named.short;
    ui.launcher.setAttribute('aria-label', named.launcher);
    if (!isOpen) return;
    const ctx = target.snapshot();
    const interview = !!ctx && ctx.kind === 'interview';
    const role = interview ? ROLES.interviewer : ROLES.tutor;
    const pol = SL.tutor.policy(ctx);
    ui.title.textContent = role.name;
    ui.panel.setAttribute('aria-label', role.name);
    ui.input.placeholder = role.placeholder;
    ui.input.setAttribute('aria-label', role.message);
    ui.foot.textContent = role.foot;
    const eng = engine();
    if (eng) ui.foot.textContent += ' ' + helper.backends[eng.id].label + ' · ' + eng.model;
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
      else if (notice && notice.id === target.id) {
        ui.noticeBox.appendChild(h('p', null, notice.text));
        if (notice.backend === 'claude' && helper.backends.codex && helper.backends.codex.available) {
          const failed = notice;
          ui.noticeBox.appendChild(h('button', {
            type: 'button', class: 'btn btn-small', disabled: !!pending,
            onClick: () => {
              settings.backend = 'codex';
              saveSettings();
              renderSettings();
              send(ui.input.value.trim() || failed.message, failed.unasked);
            }
          }, L('Mit Codex erneut versuchen', 'Retry with Codex')));
        }
      }
    }

    const thread = threads.get(target.id) || [];
    const answering = !!pending && pending.target === target;
    // An interview begins with the interviewer's opening; until then there is nothing to reply to.
    const begun = !interview || thread.length > 0 || answering;
    clear(ui.log);
    if (!thread.length && usable) {
      if (interview) {
        if (!begun) ui.log.appendChild(interviewStart(ctx));
      } else {
        ui.log.appendChild(h('p', { class: 'tutor-empty' }, pol.unlocked
          ? L('Frag ruhig nach dem Warum – oder nach allem, was dir noch unklar ist.', 'Feel free to ask why it works – or about anything that is still unclear.')
          : L('Wo hängst du? Erzähl, was du dir schon überlegt hast – ich helfe dir, selbst auf die Lösung zu kommen.', 'Where are you stuck? Tell me what you have thought so far – I’ll help you find the solution yourself.')));
      }
    }
    thread.forEach((msg) => ui.log.appendChild(bubble(msg)));
    if (answering) ui.log.appendChild(h('div', { class: 'tutor-msg is-tutor is-pending' }, role.thinking));
    typeset(ui.log);
    ui.log.scrollTop = ui.log.scrollHeight;

    const busy = !!pending;
    ui.input.disabled = !usable || !begun;
    ui.sendBtn.disabled = !usable || busy || !begun;
    ui.chips.hidden = !usable || thread.length > 0 || interview;
    ui.chips.querySelectorAll('button').forEach((b) => { b.disabled = busy; });
    ui.interviewChips.hidden = !usable || !interview || !thread.length || ctx.unlocked;
    ui.interviewChips.querySelectorAll('button').forEach((b) => { b.disabled = busy; });

    // The answer was accepted, or the solution opened, while an interview is running: the interviewer
    // goes on without being asked, once, as soon as the panel is open and free.
    if (interview && usable && thread.length && !busy && ctx.unlocked && !told.has(target.id)) send('', true);
  }

  // ---------- Asking ----------

  // unasked: a request without a learner message, which only the interviewer gets – to open the
  // interview, or to carry on once the answer box has accepted the answer.
  function send(raw, unasked) {
    const text = String(raw || '').trim();
    const target = SL.tutor.getFocus();
    const eng = engine();
    if (!target || !eng || pending) return;
    const ctx = target.snapshot();
    const interview = !!ctx && ctx.kind === 'interview';
    if (!text && !(unasked && interview)) return;
    if (!SL.tutor.policy(ctx).available) return;
    if (!threads.has(target.id)) threads.set(target.id, []);
    const thread = threads.get(target.id);
    const request = SL.tutor.buildRequest(ctx, thread, text);
    // Asked for with the hint button, the reply counts as a hint even if the interviewer leaves out its mark.
    const askedHint = interview && text === INTERVIEW_CHIPS[1];
    if (text) {
      thread.push({ role: 'user', text });
      ui.input.value = '';
    }
    // Every request carries the state of the page, so from here on the interviewer knows.
    if (interview && ctx.unlocked) told.add(target.id);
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
        // The interviewer marks a hint; the mark is taken out before the reply is shown.
        const reply = SL.tutor.readReply(ctx, data.text);
        if (askedHint) reply.hint = true;
        // Counted when the reply arrives, and only if the question is still open by then.
        if (target.onHelp && SL.tutor.countsAsHelp(target.snapshot(), reply)) target.onHelp();
        thread.push(reply.hint ? { role: 'tutor', text: reply.text, hint: true } : { role: 'tutor', text: reply.text });
      })
      .catch((err) => {
        if (text) thread.pop();
        if (controller.signal.aborted || err.name === 'AbortError') return;
        notice = { id: target.id, backend: eng.id, message: text, unasked: !!unasked,
          text: L('Keine Antwort: ', 'No reply: ') + err.message };
        // The learner can send again; after an unasked request that failed, a short message asks the interviewer to go on.
        if (SL.tutor.getFocus() === target && !ui.input.value) ui.input.value = text || (thread.length ? CARRY_ON : '');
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

  // Drops the conversation about a question, for a page that starts it afresh (an interview problem that is reset).
  function forget(id) {
    if (pending && pending.target.id === id) pending.controller.abort();
    threads.delete(id);
    told.delete(id);
    if (notice && notice.id === id) notice = null;
    render();
  }

  SL.tutorPanel = { open, close, isModal, forget };
})(window.SL = window.SL || {});
