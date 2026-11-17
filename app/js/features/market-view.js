/* Market-making game: the pages at #/markt – overview, introduction and the three modes. The numbers come from market.js. */
(function (SL) {
  'use strict';

  const { h, clear, typeset, callout, breadcrumb, button } = SL.ui;
  const L = SL.L;
  // market.js loads after this file, so the logic is looked up whenever a page is drawn.
  const M = () => SL.market;

  const GAME = L('Market-Making-Spiel', 'Market-making game');
  const INTRO = 'einfuehrung';

  // ---------- Formatting ----------

  const price = (x) => SL.fmt.num(x, 2);
  const money = (x) => (Math.abs(x) < 0.005 ? '0' : (x > 0 ? '+' : '') + SL.fmt.num(x, 2));
  const pct = (x) => SL.fmt.pct(x, 0);
  // The market as a trader says it: "6 at 8" is a bid of 6 and an offer of 8 (kept on one line).
  const say = (bid, ask) => price(bid) + ' at ' + price(ask);
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  // Whole numbers with their sign and a typographic minus: +3, 0, −2.
  const signed = (n) => (n > 0 ? '+' : '') + SL.fmt.num(n, 0);
  const tone = (x) => (x > 0.005 ? 'is-plus' : x < -0.005 ? 'is-minus' : '');
  // Numbers for the tutor, which always reads English.
  const en = (x, d) => String(Number(x.toFixed(d === undefined ? 3 : d)));
  const enMarket = (bid, ask) => en(bid, 2) + ' at ' + en(ask, 2);

  function lessonLink(id) {
    const lesson = SL.cardLessons && SL.cardLessons[id];
    return lesson ? '<a href="#/l/' + id + '">' + lesson.title + '</a>' : '';
  }

  // ---------- Shared pieces ----------

  function pageHead(page, crumb, eyebrow, title, lead) {
    const trail = [{ label: L('Start', 'Home'), href: '#/' }, { label: 'Training', href: '#/training' }];
    page.appendChild(breadcrumb(trail.concat(crumb ? [{ label: GAME, href: '#/markt' }, { label: crumb }] : [{ label: GAME }])));
    page.appendChild(h('header', { class: 'page-head' },
      h('p', { class: 'eyebrow' }, eyebrow),
      h('h1', null, title),
      lead ? h('p', { class: 'lead', html: lead }) : null));
  }

  function tiles(items) {
    return h('div', { class: 'market-stats' }, items.map((it) => h('div', { class: 'market-stat' + (it.cls ? ' ' + it.cls : '') },
      h('strong', { html: it.value }),
      h('span', { html: it.label }))));
  }

  const chip = (text) => h('span', { class: 'chip' }, text);

  // Brings what just appeared below the fold into view (on a phone the result lies under the market).
  function reveal(node) {
    if (!node || typeof node.scrollIntoView !== 'function') return;
    const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  }

  /*
   * Keyboard use: a button pressed with Enter or Space sends a click with detail 0. After such an action, or
   * a market sent with Enter, the control that comes next gets the focus – the redraw removed the old one,
   * and without this the focus would fall back to the top of the page. reveal() does the scrolling.
   */
  const byKeyboard = (e) => !!e && e.detail === 0;
  function focusQuietly(node) {
    if (node && typeof node.focus === 'function') node.focus({ preventScroll: true });
  }

  // The tutor follows the page; a page that holds tasks gives way to them (soft focus).
  function focusPage(node, id, label, snapshot, soft) {
    const target = { id, label, soft: !!soft, alive: () => node.isConnected, snapshot };
    SL.tutor.setFocus(target);
    node.addEventListener('pointerdown', () => { if (SL.tutor.getFocus() !== target) SL.tutor.setFocus(target); });
    return target;
  }

  /*
   * A price with − and + buttons on the half-point grid; typed values are put on the grid when the field
   * is left or Enter is pressed. start() gives the value a button starts from when the field is empty.
   * opts.onChange(edited): edited is true when the price itself changed (typing, a button, snapping to the
   * grid) and false when the field was only committed – the reason a market was refused must stay then.
   */
  function priceField(label, opts) {
    const input = h('input', {
      type: 'text',
      class: 'market-price-input',
      inputmode: 'decimal',
      autocomplete: 'off',
      spellcheck: 'false',
      'aria-label': label,
      onInput: () => opts.onChange(true),
      // The browser also fires "change" right after Enter; by then the value is on the grid already.
      onChange: () => opts.onChange(commit()),
      onKeydown: (e) => {
        if (e.key === 'Enter') {
          if (commit()) opts.onChange(true);
          opts.onEnter();
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          nudge(e.key === 'ArrowUp' ? 1 : -1);
        }
      }
    });
    function read() {
      const r = SL.expr.evaluate(input.value);
      return r.ok ? r.value : NaN;
    }
    function set(v) {
      input.value = Number.isFinite(v) ? SL.fmt.num(v, 2).replace(/\s/g, '') : '';
    }
    // Puts a typed price on the grid, as pressing Enter or leaving the field does; true if the text changed.
    function commit() {
      const before = input.value;
      const v = read();
      if (Number.isFinite(v)) set(M().onGrid(v));
      return input.value !== before;
    }
    function nudge(dir) {
      const v = read();
      set(Number.isFinite(v) ? M().onGrid(M().onGrid(v) + dir * M().TICK) : M().onGrid(opts.start()));
      opts.onChange(true);
    }
    const stepper = (dir, text, name) => h('button', { type: 'button', class: 'market-nudge', 'aria-label': name, onClick: () => nudge(dir) }, text);
    const buttons = [stepper(-1, '−', label + ' ' + L('kleiner', 'lower')), stepper(1, '+', label + ' ' + L('größer', 'higher'))];
    const el = h('div', { class: 'market-price' },
      h('span', { class: 'market-price-label' }, label),
      h('div', { class: 'market-price-row' }, buttons[0], input, buttons[1]));
    return {
      el,
      read,
      set,
      focus() {
        input.focus({ preventScroll: true });
        input.select();
      },
      disable() {
        input.disabled = true;
        buttons.forEach((b) => { b.disabled = true; });
      }
    };
  }

  /*
   * Bid and ask fields with the market read back ("Your market: 6 at 8 – width 2") and the reason a
   * market is not allowed. onSubmit(bid, ask, byKey) is called for an allowed market; byKey is true when
   * it was sent with Enter, so the page can give a keyboard user the next field.
   */
  function quoteForm(opts) {
    const sayLine = h('p', { class: 'market-say', 'aria-live': 'polite' });
    const problem = h('p', { class: 'market-problem', 'aria-live': 'polite' });
    const submit = (byKey) => {
      const bid = bidField.read();
      const ask = askField.read();
      const why = M().quoteProblem(bid, ask, opts.width);
      if (why) {
        problem.textContent = problemText(why, opts.width);
        return;
      }
      opts.onSubmit(bid, ask, byKey === true);
    };
    // A changed price takes the old reason away; a field that is only committed keeps it.
    const update = (edited) => {
      if (edited !== false) problem.textContent = '';
      const bid = bidField.read();
      const ask = askField.read();
      sayLine.textContent = Number.isFinite(bid) && Number.isFinite(ask)
        ? L('Dein Markt: ', 'Your market: ') + say(bid, ask) + L(' – Breite ', ' – width ') + price(ask - bid)
        : L('Dein Markt: Bid und Ask eingeben', 'Your market: enter a bid and an ask');
    };
    const bidField = priceField(L('Bid – du kaufst', 'Bid – you buy'), { start: () => opts.start() - opts.width / 2, onChange: update, onEnter: () => submit(true) });
    const askField = priceField(L('Ask – du verkaufst', 'Ask – you sell'), { start: () => opts.start() + opts.width / 2, onChange: update, onEnter: () => submit(true) });
    if (opts.value) {
      bidField.set(opts.value.bid);
      askField.set(opts.value.ask);
    }
    // Requoting mostly moves the whole market: both prices by one step, the width kept.
    const shift = (dir) => {
      const bid = bidField.read();
      const ask = askField.read();
      if (Number.isFinite(bid) && Number.isFinite(ask)) {
        bidField.set(M().onGrid(M().onGrid(bid) + dir * M().TICK));
        askField.set(M().onGrid(M().onGrid(ask) + dir * M().TICK));
      } else {
        bidField.set(M().onGrid(opts.start() - opts.width / 2));
        askField.set(M().onGrid(opts.start() + opts.width / 2));
      }
      update();
    };
    const step = price(M().TICK);
    const shifts = [
      h('button', { type: 'button', class: 'btn btn-small btn-ghost', onClick: () => shift(-1) }, '− ' + step),
      h('button', { type: 'button', class: 'btn btn-small btn-ghost', onClick: () => shift(1) }, '+ ' + step)
    ];
    const go = button(opts.label || L('Markt stellen', 'Make the market'), () => submit(false), 'btn-primary');
    update();
    return {
      el: h('div', { class: 'market-quote' },
        h('div', { class: 'market-quote-fields' }, bidField.el, askField.el),
        h('div', { class: 'market-shift', role: 'group', 'aria-label': L('Ganzen Markt verschieben', 'Move the whole market') },
          h('span', { class: 'market-shift-label' }, L('Ganzer Markt:', 'Whole market:')), shifts),
        sayLine,
        problem,
        h('div', { class: 'actions market-quote-go' }, go)),
      read: () => ({ bid: bidField.read(), ask: askField.read() }),
      focus: () => bidField.focus(),
      lock() {
        bidField.disable();
        askField.disable();
        shifts.forEach((b) => { b.disabled = true; });
        go.hidden = true;
      }
    };
  }

  function problemText(why, width) {
    if (why === 'missing') return L('Gib einen Bid und einen Ask ein.', 'Enter a bid and an ask.');
    if (why === 'grid') return L('Preise gehen in Schritten von ' + price(M().TICK) + ', zum Beispiel 6 oder 6,5.', 'Prices go in steps of ' + price(M().TICK) + ', for example 6 or 6.5.');
    if (why === 'order') return L('Der Ask muss über dem Bid liegen: Du verkaufst teurer, als du kaufst.', 'The ask must lie above the bid: you sell higher than you buy.');
    return L('Zu breit: Ask − Bid darf höchstens ' + price(width) + ' sein.', 'Too wide: ask − bid may be at most ' + price(width) + '.');
  }

  // What a trader says and does against the market bid/ask.
  function tradeLine(action, bid, ask) {
    if (action === 'buy') return L('„Take ’em!“ – kauft 1 zu ' + price(ask) + ', ein Lift deines Offers', '“Take ’em!” – buys 1 at ' + price(ask) + ', lifting your offer');
    if (action === 'sell') return L('„Sold!“ – verkauft 1 zu ' + price(bid) + ', ein Hit auf dein Bid', '“Sold!” – sells 1 at ' + price(bid) + ', hitting your bid');
    return L('lässt es – kein Handel', 'passes – no trade');
  }

  const enAction = (action, bid, ask) => (action === 'buy' ? 'bought at ' + en(ask, 2) : action === 'sell' ? 'sold at ' + en(bid, 2) : 'passed');

  const typeTag = (informed) => h('span', { class: 'market-tag ' + (informed ? 'is-informed' : 'is-noise') }, informed ? L('informiert', 'informed') : L('Zufallshändler', 'noise trader'));

  // Bars of P(X = x) with the market and the fair value drawn in.
  function distributionChart(box, analysis, bid, ask) {
    const dist = analysis.distribution.filter((d) => d.p > 5e-4);
    const xs = dist.map((d) => d.x).concat([bid, ask, analysis.fair]);
    const lo = Math.floor(Math.min(...xs)) - 1;
    const hi = Math.ceil(Math.max(...xs)) + 1;
    const top = Math.max(...dist.map((d) => d.p)) * 1.15;
    const wrap = h('div', { class: 'chart-wrap' });
    box.append(h('div', { class: 'chart-title' }, L('Was der Kontrakt zahlt, und dein Markt', 'What the contract pays, and your market')), wrap);
    const chart = SL.Chart(wrap, { x: [lo, hi], y: [0, top], height: 190, integerX: true, yFormat: (v) => pct(v), xLabel: L('Auszahlung X', 'payout X'), title: L('Verteilung der Auszahlung', 'Distribution of the payout') });
    chart.bars(dist.map((d) => ({ x: d.x, y: d.p })), { cls: 'c-emp', width: 0.7 });
    chart.vline(analysis.fair, { cls: 'c-alt2' });
    chart.vline(bid, { cls: 'c-alt' });
    chart.vline(ask, { cls: 'c-theory' });
    box.appendChild(SL.ui.legend([
      { cls: 'c-emp', label: L('P(X = x)', 'P(X = x)') },
      { cls: 'c-alt is-line', label: L('dein Bid ', 'your bid ') + price(bid) },
      { cls: 'c-theory is-line', label: L('dein Ask ', 'your ask ') + price(ask) },
      { cls: 'c-alt2 is-line', label: L('fairer Wert ', 'fair value ') + price(analysis.fair) }
    ]));
  }

  // ---------- The overview ----------

  const MODES = [
    {
      id: 'stellen', n: 1, title: L('Märkte stellen', 'Making markets'),
      blurb: L('Ein Kontrakt, ein Markt, vier Händler. Wo liegt der faire Wert – und was kosten dich die Informierten?', 'One contract, one market, four traders. Where is the fair value – and what do the informed traders cost you?')
    },
    {
      id: 'nachziehen', n: 2, title: L('Nachziehen', 'Updating'),
      blurb: L('Der Wert wird Stück für Stück aufgedeckt. Stelle deinen Markt nach jeder Aufdeckung und jedem Fill neu.', 'The value is revealed piece by piece. Requote after every reveal and every fill.')
    },
    {
      id: 'inventar', n: 3, title: L('Inventar', 'Inventory'),
      blurb: L('Dreißig Schritte um einen wandernden Mittelkurs: den Spread verdienen, ohne dass dir das Inventar davonläuft.', 'Thirty steps around a wandering mid-price: earn the spread without letting your inventory run away.')
    }
  ];

  const INTRO_QUESTIONS = 3;

  function introSolved(d) {
    let n = 0;
    for (let i = 0; i < INTRO_QUESTIONS; i += 1) if (d.intro.solved[i]) n += 1;
    return n;
  }

  function recordLine(id, d) {
    if (id === INTRO) {
      const n = introSolved(d);
      return n ? n + L(' von ', ' of ') + INTRO_QUESTIONS + L(' Fragen gelöst', ' questions solved') : L('Fünf Minuten, drei Fragen', 'Five minutes, three questions');
    }
    if (id === 'stellen') {
      const q = d.quote;
      const best = q.best === 0 ? L('noch kein bester Markt', 'no best market yet')
        : q.best === 1 ? L('einmal der beste Markt', 'the best market once')
          : L(q.best + '-mal der beste Markt', 'the best market ' + q.best + ' times');
      return q.rounds ? L(plural(q.rounds, 'Runde', 'Runden') + '; ' + best + '; beste Serie ' + q.bestStreak,
        plural(q.rounds, 'round', 'rounds') + '; ' + best + '; best streak ' + q.bestStreak) : L('Noch nicht gespielt', 'Not played yet');
    }
    if (id === 'nachziehen') {
      const u = d.update;
      return u.rounds ? L(plural(u.rounds, 'Runde', 'Runden') + (u.bestShare !== null ? '; bestes Ergebnis ' + pct(u.bestShare) + ' des möglichen Erwartungsgewinns' : ''),
        plural(u.rounds, 'round', 'rounds') + (u.bestShare !== null ? '; best result ' + pct(u.bestShare) + ' of the possible expected profit' : '')) : L('Noch nicht gespielt', 'Not played yet');
    }
    const r = d.inventory;
    return r.runs ? L(plural(r.runs, 'Lauf', 'Läufe') + (r.best !== null ? '; bester Lauf ' + money(r.best) : ''), plural(r.runs, 'run', 'runs') + (r.best !== null ? '; best run ' + money(r.best) : '')) : L('Noch nicht gespielt', 'Not played yet');
  }

  function renderHub(el) {
    const d = M().data();
    const page = h('div', { class: 'market-page' });
    el.appendChild(page);
    pageHead(page, null, 'Training', GAME,
      L('Ein Market Maker nennt einen Preis, zu dem er kauft, und einen, zu dem er verkauft – auf etwas, das noch niemand kennt. Hier übst du das wie in einem Trading-Interview: Du stellst den Markt, andere handeln gegen dich, dann wird abgerechnet. Bewertet wird deine Entscheidung, nicht das Glück einer Runde.',
        'A market maker names a price to buy at and a price to sell at – on something nobody knows yet. Here you practise it as in a trading interview: you make the market, others trade against you, then the contract settles. What counts is your decision, not the luck of one round.'));

    const introDone = introSolved(d) === INTRO_QUESTIONS;
    if (!introDone) {
      page.appendChild(h('div', { class: 'market-start' },
        h('div', null,
          h('p', { class: 'market-start-title' }, L('Neu hier? Erst die Sprache des Handels', 'New here? Start with the language of trading')),
          h('p', { class: 'muted small' }, L('Bid, Offer, „2 at 4, 10 up“, Hit, Lift, Fill – in fünf Minuten, mit drei Fragen.', 'Bid, offer, “2 at 4, 10 up”, hit, lift, fill – in five minutes, with three questions.'))),
        h('a', { class: 'btn btn-primary', href: '#/markt/' + INTRO }, L('Zur Einführung', 'To the introduction'))));
    }

    const card = (id, n, title, blurb, primary) => h('a', { class: 'market-mode', href: '#/markt/' + id },
      h('span', { class: 'market-mode-num', 'aria-hidden': 'true' }, n),
      h('span', { class: 'market-mode-text' },
        h('span', { class: 'market-mode-title' }, title),
        h('span', { class: 'market-mode-blurb' }, blurb),
        h('span', { class: 'market-mode-record' }, recordLine(id, d))),
      h('span', { class: 'btn btn-small ' + (primary ? 'btn-primary' : 'btn-ghost') + ' market-mode-go', 'aria-hidden': 'true' }, id === INTRO ? L('Öffnen', 'Open') : L('Spielen', 'Play')));
    page.appendChild(h('div', { class: 'market-modes' },
      card(INTRO, 'A', L('Einführung: die Sprache des Handels', 'Introduction: the language of trading'), L('Was „2 at 4, 10 up“ heißt, wer „sold“ sagt und was ein Fill ist.', 'What “2 at 4, 10 up” means, who says “sold” and what a fill is.'), false),
      MODES.map((m) => card(m.id, m.n, m.title, m.blurb, introDone && m.n === 1))));

    const links = [lessonLink('w3-informiert'), lessonLink('sp8-avellaneda')].filter(Boolean);
    page.appendChild(h('section', { class: 'market-section' },
      h('h2', null, L('So wird bewertet', 'How you are judged')),
      h('ul', { class: 'market-why' },
        h('li', { html: L('<strong>Fairer Wert:</strong> der Erwartungswert dessen, was der Kontrakt zahlt.', '<strong>Fair value:</strong> the expected value of what the contract pays.') }),
        h('li', { html: L('<strong>Erwarteter Gewinn deines Markts:</strong> exakt gerechnet über alle möglichen Ergebnisse und Händler, nicht das Ergebnis einer Runde.', '<strong>Expected profit of your market:</strong> computed exactly over every possible outcome and trader, not the result of one round.') }),
        h('li', { html: L('<strong>Bester Markt:</strong> der Markt der erlaubten Breite mit dem höchsten erwarteten Gewinn.', '<strong>Best market:</strong> the market of the allowed width with the highest expected profit.') }),
        h('li', { html: L('<strong>Adverse Selektion:</strong> Wer gegen dich handelt, weiß vielleicht mehr als du. Ein Fill ist eine Information – meist eine schlechte.', '<strong>Adverse selection:</strong> whoever trades against you may know more than you. A fill is information – usually bad news.') })),
      links.length ? h('p', { class: 'muted small', html: L('Die Grundlagen stehen in den Lektionen ', 'The groundwork is in the lessons ') + links.join(L(' und ', ' and ')) + '.' }) : null));

    focusPage(page, 'market:hub', GAME, () => SL.tutor.activityContext({
      mode: 'market',
      where: 'Training › Market-making game',
      title: 'Market-making game: overview',
      description: 'Overview of the market-making game with an introduction to trading vocabulary (bid, offer, "2 at 4, 10 up", sold/hit, take \'em/lift, fill) and three modes: 1 making markets on a random contract against noise and informed traders, 2 updating the market as the value is revealed and after fills, 3 quoting around a random-walk mid-price with fill intensity A e^(-kappa delta) and inventory limits, compared with a symmetric and an Avellaneda-Stoikov strategy.',
      state: ['Introduction questions solved: ' + introSolved(d) + ' of ' + INTRO_QUESTIONS, 'Making markets: ' + d.quote.rounds + ' rounds', 'Updating: ' + d.update.rounds + ' rounds', 'Inventory: ' + d.inventory.runs + ' runs'],
      unlocked: true
    }));
  }

  // ---------- Introduction: the language of trading ----------

  function introTasks() {
    return [
      {
        type: 'choice',
        prompt: L('<p>Ein Händler ruft: <strong>„I’m 2 bid for 10.“</strong> Was heißt das?</p>', '<p>A trader calls out: <strong>“I’m 2 bid for 10.”</strong> What does that mean?</p>'),
        options: [
          { value: 'two', label: L('Er kauft 2 Stück zum Preis 10.', 'They will buy 2 at a price of 10.'), why: L('Im Bid steht der Preis vorn: „2 bid“ ist der Preis, „for 10“ die Menge.', 'In a bid the price comes first: “2 bid” is the price, “for 10” the size.') },
          { value: 'buy', label: L('Er kauft bis zu 10 Stück zum Preis 2.', 'They will buy up to 10 at a price of 2.') },
          { value: 'sell', label: L('Er verkauft bis zu 10 Stück zum Preis 2.', 'They will sell up to 10 at a price of 2.'), why: L('„Bid“ ist die Kaufseite. Verkaufen wäre ein Offer, etwa „10 at 2“.', '“Bid” is the buying side. Selling would be an offer, such as “10 at 2”.') }
        ],
        answer: 'buy',
        hints: [L('„Bid“ heißt Gebot – wer bietet, will kaufen.', 'A “bid” is what someone is prepared to pay.')],
        solution: L('<p>„I’m 2 bid for 10“: Preis 2, Menge 10. Er kauft bis zu 10 Stück zu je 2. Wer ihm verkaufen will, sagt „sold“.</p>', '<p>“I’m 2 bid for 10”: price 2, size 10. They buy up to 10 at 2 each. Anyone who wants to sell to them says “sold”.</p>')
      },
      {
        type: 'choice',
        prompt: L('<p>Du stellst den Markt <strong>„2 at 4, 10 up“</strong>. Ein Händler sagt: <strong>„Sold!“</strong> Was ist passiert?</p>', '<p>You make the market <strong>“2 at 4, 10 up”</strong>. A trader says: <strong>“Sold!”</strong> What has happened?</p>'),
        options: [
          { value: 'sold', label: L('Du hast 10 Stück zu 4 verkauft.', 'You sold 10 at 4.'), why: L('Das wäre „take ’em“: Er liftet dein Offer und kauft zu 4.', 'That would be “take ’em”: they lift your offer and buy at 4.') },
          { value: 'small', label: L('Du hast 2 Stück zu 4 gekauft.', 'You bought 2 at 4.'), why: L('In „2 at 4, 10 up“ ist 2 der Bid, 4 das Offer und 10 die Menge auf beiden Seiten.', 'In “2 at 4, 10 up”, 2 is the bid, 4 the offer and 10 the size on both sides.') },
          { value: 'bought', label: L('Du hast 10 Stück zu 2 gekauft: Er hat dein Bid gehittet.', 'You bought 10 at 2: they hit your bid.') }
        ],
        answer: 'bought',
        hints: [L('„Sold“ heißt: „Ich verkaufe dir“ – zu welchem deiner beiden Preise?', '“Sold” means “I sell to you” – at which of your two prices?')],
        solution: L('<p>„Sold“ heißt „ich verkaufe dir“ – zu deinem Bid. Du kaufst also 10 Stück zu 2: Dein Bid ist gefüllt, ein <strong>Fill</strong>.</p>', '<p>“Sold” means “I sell to you” – at your bid. So you buy 10 at 2: your bid is filled, a <strong>fill</strong>.</p>')
      },
      {
        type: 'number',
        prompt: L('<p>Dein Markt auf die Augensumme zweier Würfel ist <strong>„6 at 8, 5 up“</strong>. Ein Händler sagt <strong>„Take ’em!“</strong>. Dann zeigen die Würfel zusammen <strong>9</strong>. Wie viel gewinnst du? Einen Verlust gibst du negativ ein.</p>',
          '<p>Your market on the sum of two dice is <strong>“6 at 8, 5 up”</strong>. A trader says <strong>“Take ’em!”</strong>. Then the dice show <strong>9</strong> in total. How much do you make? Enter a loss as a negative number.</p>'),
        answer: -5,
        percentHint: false,
        mistakes: [
          { value: 5, message: L('Vorzeichen: Du hast zu 8 verkauft, was am Ende 9 wert ist – das ist ein Verlust.', 'Check the sign: you sold at 8 something worth 9 in the end – that is a loss.') },
          { value: -1, message: L('Das ist der Verlust pro Stück. Gehandelt wurden 5 Stück.', 'That is the loss per unit. Five units were traded.') },
          { value: 15, message: L('„Take ’em“ kauft dein Offer zu 8 – dein Bid zu 6 bleibt unberührt.', '“Take ’em” buys your offer at 8 – your bid at 6 is left alone.') }
        ],
        hints: [
          L('„Take ’em“ heißt: Er kauft dir zu deinem Offer ab.', '“Take ’em” means: they buy from you at your offer.'),
          L('Du verkaufst 5 Stück zu 8; jedes ist am Ende 9 wert.', 'You sell 5 units at 8; each is worth 9 in the end.')
        ],
        solution: L('<p>Er kauft 5 Stück zu 8. Du bekommst 40 und musst am Ende 5 · 9 = 45 zahlen: −5.</p>', '<p>They buy 5 units at 8. You receive 40 and have to pay 5 · 9 = 45 in the end: −5.</p>')
      }
    ];
  }

  function renderIntro(el) {
    const page = h('div', { class: 'market-page' });
    el.appendChild(page);
    const title = L('Die Sprache des Handels', 'The language of trading');
    pageHead(page, L('Einführung', 'Introduction'), GAME + L(' · Einführung', ' · Introduction'), title,
      L('Im Trading-Interview und am Desk wird kurz gesprochen. Die Begriffe bleiben englisch – so hörst du sie auch in Interviews.', 'Trading talk is short, in an interview and on the desk. These are the words you will hear.'));

    const term = (word, example, text) => [h('dt', null, h('strong', null, word), example ? h('span', { class: 'market-term-example' }, example) : null), h('dd', { html: text })];
    page.appendChild(h('section', { class: 'market-section market-panel' },
      h('h2', null, L('Die Wörter', 'The words')),
      h('dl', { class: 'market-terms' },
        term('Bid', L('„I’m 2 bid for 10“', '“I’m 2 bid for 10”'), L('Ein Gebot zu kaufen: bis zu 10 Stück zum Preis 2.', 'An order to buy: up to 10 at a price of 2.')),
        term(L('Offer oder Ask', 'Offer or ask'), L('„10 at 4“', '“10 at 4”'), L('Ein Angebot zu verkaufen: 10 Stück zum Preis 4.', 'An order to sell: 10 at a price of 4.')),
        term(L('Markt', 'Market'), L('„2 at 4, 10 up“', '“2 at 4, 10 up”'), L('Bid und Offer zugleich: Du kaufst zu 2 und verkaufst zu 4, je bis zu 10 Stück. Der Abstand 4 − 2 ist die <strong>Breite</strong> oder der <strong>Spread</strong>.', 'Bid and offer at once: you buy at 2 and sell at 4, up to 10 each way. The gap 4 − 2 is the <strong>width</strong> or <strong>spread</strong>.')),
        term('Sold / hit', L('„Sold!“', '“Sold!”'), L('Jemand verkauft dir zu deinem Bid: Er <strong>hittet</strong> dein Bid.', 'Someone sells to you at your bid: they <strong>hit</strong> your bid.')),
        term('Take ’em / lift', L('„Take ’em!“', '“Take ’em!”'), L('Jemand kauft dir zu deinem Offer ab: Er <strong>liftet</strong> dein Offer.', 'Someone buys from you at your offer: they <strong>lift</strong> your offer.')),
        term('Fill', null, L('Ein Handel gegen deine Order: Deine Order wird gefüllt.', 'A trade against your order: your order is filled.')))));

    page.appendChild(h('section', { class: 'market-section market-panel' },
      h('h2', null, L('Worum es im Spiel geht', 'What the game is about')),
      h('div', { class: 'prose', html: L('<p>Ein Kontrakt zahlt am Ende eine Zufallszahl \\(X\\), etwa die Augensumme zweier Würfel. Sein <strong>fairer Wert</strong> ist der Erwartungswert \\(E[X]\\): Wer zu diesem Preis handelt, macht im Mittel weder Gewinn noch Verlust.</p><p>Du stellst einen Markt um diesen Wert. <strong>Zufallshändler</strong> kaufen oder verkaufen je zur Hälfte, egal zu welchem Preis – an ihnen verdienst du im Mittel die halbe Breite. <strong>Informierte</strong> kennen das Ergebnis und handeln nur, wenn es sich für sie lohnt: Sie kaufen, wenn \\(X\\) über deinem Ask liegt, und verkaufen, wenn \\(X\\) unter deinem Bid liegt. Das ist <strong>adverse Selektion</strong>, und gegen sie schützt dich die Breite deines Markts.</p>',
        '<p>A contract pays a random number \\(X\\) in the end, such as the sum of two dice. Its <strong>fair value</strong> is the expected value \\(E[X]\\): whoever trades at that price makes neither a profit nor a loss on average.</p><p>You make a market around that value. <strong>Noise traders</strong> buy or sell half and half, whatever the price – on them you earn half the width on average. <strong>Informed traders</strong> know the outcome and trade only when it pays them: they buy when \\(X\\) lies above your ask and sell when \\(X\\) lies below your bid. That is <strong>adverse selection</strong>, and the width of your market protects you against it.</p>') }),
      lessonLink('w3-informiert') ? h('p', { class: 'muted small', html: L('Mehr dazu in der Lektion ', 'More on this in the lesson ') + lessonLink('w3-informiert') + '.' }) : null));

    const tasks = introTasks();
    const solved = M().data().intro.solved;
    const done = h('div', { 'aria-live': 'polite' });
    const drawDone = () => {
      clear(done);
      if (introSolved(M().data()) < INTRO_QUESTIONS) return;
      done.append(callout('ok', L('<strong>Alle drei richtig.</strong> Du sprichst die Sprache – jetzt stellst du selbst Märkte.', '<strong>All three right.</strong> You speak the language – now make markets yourself.')),
        h('div', { class: 'actions' },
          h('a', { class: 'btn btn-primary', href: '#/markt/stellen' }, L('Weiter: Märkte stellen', 'Next: Making markets')),
          h('a', { class: 'btn btn-ghost', href: '#/markt' }, L('Zur Übersicht', 'To the overview'))));
    };
    const questions = h('section', { class: 'market-section' },
      h('h2', null, L('Drei Fragen', 'Three questions')),
      h('div', { class: 'market-questions' }, tasks.map((task, i) => h('div', { class: 'market-question' },
        h('p', { class: 'eyebrow' }, L('Frage ', 'Question ') + (i + 1) + L(' von ', ' of ') + tasks.length),
        SL.ui.taskCard(task, {
          state: { solved: !!solved[i] },
          onCheck: (correct) => {
            if (!correct) return;
            M().recordIntro(i);
            drawDone();
          },
          tutor: { label: GAME + ' · ' + L('Frage ', 'Question ') + (i + 1), meta: () => ({ mode: 'market', where: 'Training › Market-making game › Introduction, question ' + (i + 1) }) }
        })))),
      done);
    page.appendChild(questions);
    drawDone();

    focusPage(page, 'market:intro', GAME + ' · ' + L('Einführung', 'Introduction'), () => SL.tutor.activityContext({
      mode: 'market',
      where: 'Training › Market-making game › Introduction',
      title: 'The language of trading',
      description: 'Vocabulary of market making, as in a trading interview: a bid to buy ("I\'m 2 bid for 10": buy up to 10 at 2), an offer or ask to sell ("10 at 4": sell 10 at 4), a two-sided market ("2 at 4, 10 up": bid 2, offer 4, size 10 each way; the gap is the width or spread), "sold" hits a bid (the trader sells to you at your bid), "take \'em" lifts an offer (the trader buys from you at your offer), a fill is a trade against your order. The fair value of a contract is E[X]; noise traders pay half the width on average; informed traders cause adverse selection. Three questions follow.',
      state: ['Questions solved: ' + introSolved(M().data()) + ' of ' + INTRO_QUESTIONS],
      unlocked: true
    }), true);
  }

  // ---------- Mode 1: making markets ----------

  function renderQuoteMode(el, mode) {
    const page = h('div', { class: 'market-page' });
    el.appendChild(page);
    pageHead(page, mode.title, GAME + L(' · Modus 1', ' · Mode 1'), mode.title,
      L('Ein Kontrakt zahlt am Ende eine Zufallszahl. Stelle Bid und Ask, höchstens so weit auseinander wie erlaubt. Vier Händler handeln je eine Einheit gegen deinen Markt, dann wird abgerechnet.',
        'A contract pays a random number in the end. Set a bid and an ask, at most as far apart as allowed. Four traders each trade one unit against your market, then the contract settles.'));
    const statsBox = h('div');
    const slot = h('div');
    page.append(statsBox, slot);

    const rng = SL.random.createRng();
    let round = null;
    let number = 0;
    let last = null;
    let form = null;
    let quote = null;
    let result = null;
    let analysis = null;

    function drawStats() {
      const q = M().data().quote;
      clear(statsBox);
      if (!q.rounds) return;
      statsBox.appendChild(tiles([
        { value: String(q.rounds), label: L('Runden', 'Rounds') },
        { value: String(q.best), label: L('beste Märkte', 'best markets') },
        { value: String(q.streak), label: L('gute Märkte in Folge', 'good markets in a row') },
        { value: String(q.bestStreak), label: L('beste Serie', 'best streak') }
      ]));
    }

    function newRound(e) {
      round = M().makeRound(rng, last);
      last = round.contract;
      number += 1;
      quote = null;
      result = null;
      analysis = null;
      drawRound();
      if (number > 1) reveal(slot.firstChild);
      if (byKeyboard(e)) form.focus();
      SL.tutor.refresh();
    }

    function knowsText(contract) {
      return round.kind === 'signal' ? contract.signal.text : L('das Ergebnis', 'the outcome');
    }

    function drawRound() {
      clear(slot);
      const c = M().contractById(round.contract);
      const fair = M().mean(M().roundAtoms(round));
      // Where − and + start from an empty field: the middle of the possible payouts, not the fair value.
      const xs = M().roundAtoms(round).map((a) => a.x);
      const middle = (Math.min(...xs) + Math.min(Math.max(...xs), fair + 3 * round.width)) / 2;
      form = quoteForm({ width: round.width, start: () => middle, onSubmit: settle });
      slot.appendChild(h('section', { class: 'market-round' },
        h('div', { class: 'market-round-head' },
          h('span', { class: 'eyebrow' }, L('Runde ', 'Round ') + number),
          h('span', { class: 'market-chips' },
            chip(L('Breite höchstens ', 'Width at most ') + price(round.width)),
            chip(plural(round.traders, L('Händler', 'trader'), L('Händler', 'traders'))),
            chip(pct(round.informed) + L(' informiert', ' informed')))),
        h('h2', { class: 'market-title' }, c.title),
        h('p', null, c.text),
        h('ul', { class: 'market-rules' },
          h('li', { html: L('Dein Markt: Bid und Ask in Schritten von ' + price(M().TICK) + ', höchstens <strong>' + price(round.width) + '</strong> auseinander.', 'Your market: bid and ask in steps of ' + price(M().TICK) + ', at most <strong>' + price(round.width) + '</strong> apart.') }),
          h('li', { html: L('<strong>' + round.traders + ' Händler</strong> handeln nacheinander je eine Einheit gegen deinen Markt – oder lassen es.', '<strong>' + round.traders + ' traders</strong> each trade one unit against your market in turn – or pass.') }),
          h('li', { html: L('Jeder ist mit ' + pct(round.informed) + ' <strong>informiert</strong> und kennt ' + knowsText(c) + '. Er kauft nur, wenn der Kontrakt nach seinem Wissen mehr wert ist als dein Ask, und verkauft nur, wenn er weniger wert ist als dein Bid. Sonst ist er ein <strong>Zufallshändler</strong> und kauft oder verkauft je mit 50 %.',
            'Each one is <strong>informed</strong> with probability ' + pct(round.informed) + ' and knows ' + knowsText(c) + '. They buy only if, by what they know, the contract is worth more than your ask, and sell only if it is worth less than your bid. Otherwise they are a <strong>noise trader</strong> and buy or sell with 50% each.') })),
        form.el));
      typeset(slot);
    }

    function settle(bid, ask, byKey) {
      quote = { bid, ask };
      result = M().settleRound(round, bid, ask);
      analysis = M().analyseRound(round, bid, ask, result);
      M().recordQuote(analysis.verdict);
      form.lock();
      drawResult();
      drawStats();
      if (byKey) focusQuietly(slot.querySelector('.market-section > h2'));
      SL.tutor.refresh();
    }

    function drawResult() {
      const c = M().contractById(round.contract);
      const A = analysis;
      const { bid, ask } = quote;
      const N = round.traders;

      const happened = h('section', { class: 'market-section market-panel' },
        h('h2', { tabindex: '-1' }, L('Was passiert ist', 'What happened')),
        h('ol', { class: 'market-trades' }, result.trades.map((t, i) => h('li', { class: 'market-trade', style: '--i:' + i },
          h('span', { class: 'market-who' }, L('Händler ', 'Trader ') + (i + 1)),
          h('span', { class: 'market-what' }, tradeLine(t.action, bid, ask), ' ', typeTag(t.informed)),
          h('span', { class: 'market-profit ' + tone(t.profit) }, t.action === 'pass' ? '–' : money(t.profit))))),
        h('p', { class: 'market-settle' }, c.show(result.outcome), ' ', L('Dein Ergebnis in dieser Runde: ', 'Your result this round: '), h('strong', { class: 'market-profit ' + tone(result.pnl) }, money(result.pnl))));
      slot.appendChild(happened);

      const verdict = A.verdict === 'best'
        ? callout('ok', L('<strong>Der beste Markt.</strong> Kein Markt mit höchstens ' + price(round.width) + ' Breite bringt gegen diese Händler im Mittel mehr.', '<strong>The best market.</strong> No market at most ' + price(round.width) + ' wide earns more against these traders on average.'))
        : A.verdict === 'close'
          ? callout('info', L('<strong>Nah dran.</strong> Der beste Markt, ' + say(A.best.bid, A.best.ask) + ', bringt im Mittel ' + price(A.gap) + ' mehr.', '<strong>Close.</strong> The best market, ' + say(A.best.bid, A.best.ask) + ', earns ' + price(A.gap) + ' more on average.'))
          : callout('warn', L('<strong>Da war mehr drin.</strong> Der beste Markt, ' + say(A.best.bid, A.best.ask) + ', bringt im Mittel ' + money(A.best.total) + ' – ' + price(A.gap) + ' mehr als deiner.', '<strong>There was more in it.</strong> The best market, ' + say(A.best.bid, A.best.ask) + ', earns ' + money(A.best.total) + ' on average – ' + price(A.gap) + ' more than yours.'));

      const signal = round.kind === 'signal';
      const value = signal ? L('ihr Wert für den Kontrakt, \\(E[X \\mid\\) ' + c.signal.text + '\\(]\\),', 'their value for the contract, \\(E[X \\mid\\) ' + c.signal.text + '\\(]\\),') : '\\(X\\)';
      const informedNow = result.trades.map((t, i) => ({ t, i })).filter((r) => r.t.informed);
      const knew = signal
        ? L('Nach seinem Wissen war der Kontrakt im Mittel ' + price(result.v) + ' wert', 'by what they knew, the contract was worth ' + price(result.v) + ' on average')
        : L('Er wusste, dass X = ' + price(result.x) + ' ist', 'they knew that X = ' + price(result.x));
      const informedText = informedNow.length
        ? informedNow.map(({ t, i }) => L('Händler ' + (i + 1) + ' war informiert und ', 'Trader ' + (i + 1) + ' was informed and ') + (t.action === 'buy'
          ? L('kaufte dein Offer zu ' + price(ask) + ' (ein Lift): ' + knew + ' – mehr als dein Ask.', 'lifted your offer at ' + price(ask) + ': ' + knew + ' – more than your ask.')
          : t.action === 'sell'
            ? L('verkaufte an dein Bid zu ' + price(bid) + ' (ein Hit): ' + knew + ' – weniger als dein Bid.', 'hit your bid at ' + price(bid) + ': ' + knew + ' – less than your bid.')
            : L('ließ es: ' + (signal ? 'Sein Wert ' + price(result.v) : 'X = ' + price(result.x)) + ' lag innerhalb deines Markts.', 'passed: ' + (signal ? 'their value ' + price(result.v) : 'X = ' + price(result.x)) + ' lay inside your market.'))).join(' ')
        : L('Diesmal war kein Händler informiert.', 'This time no trader was informed.');

      // What a buy or a sell at the player's prices does to the fair value. A side on which every informed
      // trader acts alike whatever the outcome (none of them trades there, or all of them do) tells nothing.
      const silent = (share) => share < 1e-12 || share > 1 - 1e-12;
      const quietBuy = silent(A.yours.informedBuys);
      const quietSell = silent(A.yours.informedSells);
      const fillNews = (quietBuy
        ? L('Ein Kauf lässt den fairen Wert bei ' + price(A.fair), 'A buy leaves the fair value at ' + price(A.fair))
        : L('Nach einem Kauf liegt der faire Wert bei ' + price(A.afterBuy) + ' statt ' + price(A.fair), 'After a buy the fair value is ' + price(A.afterBuy) + ' instead of ' + price(A.fair))) + '; ' +
        (quietSell
          ? L('ein Verkauf lässt ihn bei ' + price(A.fair), 'a sell leaves it at ' + price(A.fair))
          : L('nach einem Verkauf liegt er bei ' + price(A.afterSell), 'after a sell it is ' + price(A.afterSell))) + '.' +
        (quietBuy || quietSell
          ? L(' Wo er bleibt, handeln alle Informierten zu deinem Preis gleich, wie es auch ausgeht – so ein Trade verrät nichts über \\(X\\).', ' Where it stays, every informed trader acts the same at your price whatever the outcome – such a trade gives nothing away about \\(X\\).')
          : '');

      const why = [
        L('<strong>Zufallshändler</strong> zahlen dir im Mittel die halbe Breite: Käufer zahlen deinen Ask, Verkäufer bekommen deinen Bid, beides gleich oft. Bei ' + pct(1 - round.informed) + ' Zufallshändlern sind das ' + money(A.yours.noise) + ' pro Händler, zusammen ' + money(A.yours.noiseTotal) + ' – egal, wo dein Markt liegt.',
          '<strong>Noise traders</strong> pay you half the width on average: buyers pay your ask, sellers get your bid, both equally often. With ' + pct(1 - round.informed) + ' noise traders that is ' + money(A.yours.noise) + ' per trader, ' + money(A.yours.noiseTotal) + ' in total – wherever your market lies.'),
        L('<strong>Informierte</strong> kaufen nur, wenn ' + value + ' über deinem Ask liegt (Wahrscheinlichkeit ' + pct(A.yours.informedBuys) + '), und verkaufen nur, wenn er unter deinem Bid liegt (' + pct(A.yours.informedSells) + '). Das kostet dich im Mittel zusammen ' + price(-A.yours.informedTotal + 0) + '. Erwartet: ' + money(A.yours.noiseTotal) + ' und ' + money(A.yours.informedTotal) + ' ergibt <strong>' + money(A.yours.total) + '</strong>.',
          '<strong>Informed traders</strong> buy only when ' + value + ' lies above your ask (probability ' + pct(A.yours.informedBuys) + ') and sell only when it lies below your bid (' + pct(A.yours.informedSells) + '). Together that costs you ' + price(-A.yours.informedTotal + 0) + ' on average. Expected: ' + money(A.yours.noiseTotal) + ' and ' + money(A.yours.informedTotal) + ' make <strong>' + money(A.yours.total) + '</strong>.'),
        L('<strong>Der beste Markt</strong> ist ' + say(A.best.bid, A.best.ask) + ' mit ' + money(A.best.total) + '.' + (Math.abs((A.best.bid + A.best.ask) / 2 - A.fair) > 0.3 ? ' Seine Mitte ' + price((A.best.bid + A.best.ask) / 2) + ' liegt nicht beim fairen Wert ' + price(A.fair) + ': Die Verteilung ist schief, und es zählt, wie viel Informierte jenseits deiner beiden Preise holen.' : ''),
          '<strong>The best market</strong> is ' + say(A.best.bid, A.best.ask) + ' with ' + money(A.best.total) + '.' + (Math.abs((A.best.bid + A.best.ask) / 2 - A.fair) > 0.3 ? ' Its middle ' + price((A.best.bid + A.best.ask) / 2) + ' is not the fair value ' + price(A.fair) + ': the distribution is skewed, and what counts is how much informed traders take beyond each of your prices.' : '')),
        ask - bid < round.width - 1e-9 ? L('<strong>Breite:</strong> Dein Markt war nur ' + price(ask - bid) + ' breit, erlaubt war ' + price(round.width) + '. Mehr Breite bringt jedem Zufallshändler mehr und macht Informierte seltener und billiger.',
          '<strong>Width:</strong> your market was only ' + price(ask - bid) + ' wide; ' + price(round.width) + ' was allowed. More width earns more from every noise trader and makes informed trades rarer and cheaper.') : null,
        L('<strong>Was ein Fill dir sagt:</strong> Ein Käufer an deinem Ask ist mit ' + pct(A.informedIfBuy) + ' informiert. ' + fillNews + ' Ab einem Ask von ' + price(A.even.ask) + ' verlierst du an Käufern im Mittel nichts mehr, bis zu einem Bid von ' + price(A.even.bid) + ' nichts an Verkäufern. An genau diesem Ask ist der Preis gleich \\(E[X \\mid \\text{Kauf}]\\): So weit hebt ein Kauf den fairen Wert.',
          '<strong>What a fill tells you:</strong> a buyer at your ask is informed with probability ' + pct(A.informedIfBuy) + '. ' + fillNews + ' From an ask of ' + price(A.even.ask) + ' up you no longer lose to buyers on average, and up to a bid of ' + price(A.even.bid) + ' you do not lose to sellers. At exactly that ask the price equals \\(E[X \\mid \\text{buy}]\\): that is how far a buy lifts the fair value.'),
        L('<strong>In dieser Runde:</strong> ' + informedText + (A.afterAll !== null ? ' Mit allen ' + N + ' Entscheidungen der Händler als Hinweis läge der faire Wert bei ' + price(A.afterAll) + '.' : ''),
          '<strong>This round:</strong> ' + informedText + (A.afterAll !== null ? ' With all ' + N + ' traders’ choices as clues the fair value would be ' + price(A.afterAll) + '.' : '')),
        L('<strong>Glück:</strong> Erwartet waren ' + money(A.yours.total) + ', die Runde brachte ' + money(result.pnl) + '. Der Unterschied von ' + money(result.pnl - A.yours.total) + ' ist Zufall – er sagt nichts über deine Entscheidung.',
          '<strong>Luck:</strong> ' + money(A.yours.total) + ' was expected, the round brought ' + money(result.pnl) + '. The difference of ' + money(result.pnl - A.yours.total) + ' is chance – it says nothing about your decision.')
      ].filter(Boolean);

      const chartBox = h('div', { class: 'market-chart' });
      const debrief = h('section', { class: 'market-section market-panel market-debrief' },
        h('h2', null, L('Die Entscheidung, nicht das Glück', 'The decision, not the luck')),
        verdict,
        tiles([
          { value: price(A.fair), label: L('fairer Wert \\(E[X]\\)', 'fair value \\(E[X]\\)') },
          { value: money(A.yours.total), label: L('erwartet für deinen Markt ', 'expected for your market ') + say(bid, ask) },
          { value: money(A.best.total), label: L('erwartet für den besten, ', 'expected for the best, ') + say(A.best.bid, A.best.ask) },
          { value: money(result.pnl), label: L('Ergebnis dieser Runde', 'result of this round'), cls: tone(result.pnl) }
        ]),
        chartBox,
        h('ul', { class: 'market-why' }, why.map((t) => h('li', { html: t }))),
        h('div', { class: 'actions' },
          button(L('Nächste Runde', 'Next round'), (e) => newRound(e), 'btn-primary'),
          h('a', { class: 'btn btn-ghost', href: '#/markt' }, L('Zur Übersicht', 'To the overview'))));
      slot.appendChild(debrief);
      distributionChart(chartBox, A, bid, ask);
      typeset(slot);
      reveal(happened);
    }

    function snapshot() {
      const c = M().contractById(round.contract);
      const knows = round.kind === 'signal' ? c.signal.en : 'the outcome';
      const typed = form ? form.read() : { bid: NaN, ask: NaN };
      const state = [
        'Round ' + number + '. Allowed width: at most ' + en(round.width) + '; prices on a grid of ' + en(M().TICK) + '.',
        round.traders + ' traders; each informed with probability ' + en(round.informed) + ' (knows ' + knows + ').'
      ];
      if (!result) {
        state.push(Number.isFinite(typed.bid) && Number.isFinite(typed.ask) ? 'Market typed so far: ' + enMarket(typed.bid, typed.ask) + ' (not submitted).' : 'No market entered yet.');
        state.push('Not settled yet.');
      } else {
        state.push('Market made: ' + enMarket(quote.bid, quote.ask) + '.');
        state.push('Trades: ' + result.trades.map((t, i) => 'trader ' + (i + 1) + ' (' + (t.informed ? 'informed' : 'noise') + ') ' + enAction(t.action, quote.bid, quote.ask)).join('; ') + '.');
        state.push('Settled at X = ' + en(result.x) + (round.kind === 'signal' ? ' (informed value ' + en(result.v) + ')' : '') + '; profit this round ' + en(result.pnl, 2) + '.');
      }
      const A = analysis;
      return SL.tutor.activityContext({
        mode: 'market',
        where: 'Training › Market-making game › Making markets',
        title: 'Round ' + number + ': ' + c.en,
        description: 'The contract settles at ' + c.en + '. The learner quotes one market (bid and ask). Then ' + round.traders + ' traders each trade one unit against it or pass: a trader is informed with probability ' + en(round.informed) + ' and knows ' + knows + ' (buys if their expected value of the contract exceeds the ask, sells if it is below the bid, otherwise passes); otherwise a noise trader who buys or sells with probability 1/2 regardless of price. Profit per buy: ask - X; per sell: X - bid. The debrief judges the market by its exact expected profit against this crowd.',
        state,
        unlocked: !!result,
        reference: A ? 'Fair value E[X] = ' + en(A.fair) + '. Expected profit of the market ' + enMarket(quote.bid, quote.ask) + ': ' + en(A.yours.total) + ' per round (noise traders ' + en(A.yours.noiseTotal) + ', informed traders ' + en(A.yours.informedTotal) + '; P(informed buy) = ' + en(A.yours.informedBuys) + ', P(informed sell) = ' + en(A.yours.informedSells) + '). Best market of width ' + en(round.width) + ': ' + enMarket(A.best.bid, A.best.ask) + ' with ' + en(A.best.total) + '; verdict: ' + A.verdict + '. Break-even against one trader (Glosten-Milgrom): lowest ask ' + en(A.even.ask) + ', highest bid ' + en(A.even.bid) + '. P(informed | buy at the ask) = ' + en(A.informedIfBuy) + '; E[X | buy] = ' + en(A.afterBuy) + ', E[X | sell] = ' + en(A.afterSell) + (A.afterAll !== null ? '; E[X | all trades of this round] = ' + en(A.afterAll) : '') + '.' : ''
      });
    }

    // The focus comes once the first round exists: an open panel reads the snapshot at once.
    drawStats();
    newRound();
    focusPage(page, 'market:quote', GAME + ' · ' + mode.title, snapshot);
  }

  // ---------- Mode 2: updating ----------

  /*
   * What one trade told the market maker, from the numbers of its entry (quoteUpdate): whether its likelihood
   * depended on the sum, how far it moved the fair value, and whether the best market moved with it.
   */
  function tradeNote(q) {
    const moved = q.after - q.fair;
    const changed = Math.abs(moved) > 1e-9;
    const after = changed ? L('Danach fairer Wert ', 'Fair value afterwards ') + price(q.after) + ' (' + money(moved) + ').'
      : L('Der faire Wert bleibt ', 'The fair value stays at ') + price(q.after) + '.';
    if (q.action === 'pass') {
      return q.informative
        ? L('Passen kann nur ein Informierter, dessen Summe in deinem Markt liegt – das grenzt die Summe ein. ', 'Only an informed trader whose sum lies inside your market passes – that narrows the sum down. ') + after
        : L('Passen kann nur ein Informierter, dessen Summe in deinem Markt liegt – und dort liegt jede noch mögliche Summe: Das verrät nichts. ', 'Only an informed trader whose sum lies inside your market passes – and every sum still possible lies there, so it tells you nothing. ') + after;
    }
    const buy = q.action === 'buy';
    if (!q.informative) {
      // Every sum still possible lies on one side of the price: the informed trader acts the same whatever it is.
      const why = q.informedIf > 0
        ? (buy ? L('Jede noch mögliche Summe liegt über deinem Ask: Ein Informierter kauft also in jedem Fall', 'Every sum still possible lies above your ask, so an informed trader buys whatever it is')
          : L('Jede noch mögliche Summe liegt unter deinem Bid: Ein Informierter verkauft also in jedem Fall', 'Every sum still possible lies below your bid, so an informed trader sells whatever it is'))
        : (buy ? L('Keine noch mögliche Summe liegt über deinem Ask: Kein Informierter kauft hier, der Kauf kommt sicher von einem Zufallshändler', 'No sum still possible lies above your ask, so no informed trader buys here: the buy surely comes from a noise trader')
          : L('Keine noch mögliche Summe liegt unter deinem Bid: Kein Informierter verkauft hier, der Verkauf kommt sicher von einem Zufallshändler', 'No sum still possible lies below your bid, so no informed trader sells here: the sale surely comes from a noise trader'));
      return why + L(' – der Trade ist bei jeder Summe gleich wahrscheinlich und verrät nichts. ', ' – the trade is equally likely whatever the sum and tells you nothing. ') + after;
    }
    const same = Math.abs(q.bestAfter.bid - q.best.bid) < 1e-9 && Math.abs(q.bestAfter.ask - q.best.ask) < 1e-9;
    let best;
    if (!q.bestStays) {
      best = L('Der beste Markt rückt von ' + say(q.best.bid, q.best.ask) + ' auf ' + say(q.bestAfter.bid, q.bestAfter.ask) + '.', 'The best market moves from ' + say(q.best.bid, q.best.ask) + ' to ' + say(q.bestAfter.bid, q.bestAfter.ask) + '.');
    } else if (same) {
      best = L('Der beste Markt bleibt trotzdem ' + say(q.best.bid, q.best.ask) + ': Nicht jede Verschiebung ändert, welcher Markt auf dem Raster aus halben Punkten am meisten erwarten lässt.',
        'The best market still stays at ' + say(q.best.bid, q.best.ask) + ': not every shift changes which market on the half-point grid earns the most.');
    } else {
      // A tie: the old best market still earns the most, another one now earns just as much.
      best = L('Der beste Markt ' + say(q.best.bid, q.best.ask) + ' bleibt optimal – er lässt weiter das Höchste erwarten (' + money(q.bestAfter.ev) + '). ' + say(q.bestAfter.bid, q.bestAfter.ask) + ' ist jetzt eine gleich gute Alternative.',
        'The best market ' + say(q.best.bid, q.best.ask) + ' remains optimal – it still expects the most (' + money(q.bestAfter.ev) + '). ' + say(q.bestAfter.bid, q.bestAfter.ask) + ' is now an equally good alternative.');
    }
    return L('So ein Trade kommt mit ' + pct(q.informedIf) + ' von einem Informierten und ist wahrscheinlicher, wenn die Summe ' + (buy ? 'über deinem Ask' : 'unter deinem Bid') + ' liegt. ',
      'A trade like this comes from an informed trader with probability ' + pct(q.informedIf) + ' and is more likely when the sum lies ' + (buy ? 'above your ask' : 'below your bid') + '. ') + after + ' ' + best;
  }

  // This round's fills in one sentence, counted from the entries (SL.market.updateLessons).
  function roundLesson(state) {
    const n = M().updateLessons(state);
    if (!n.fills) return L('In dieser Runde gab es keinen Fill: Jeder Händler hat gepasst.', 'There was no fill this round: every trader passed.');
    let text = L('In dieser Runde gab es ' + plural(n.fills, 'Fill', 'Fills') + '. ', 'This round had ' + plural(n.fills, 'fill', 'fills') + '. ');
    if (n.informative === n.fills) {
      text += n.fills === 1 ? L('Er verriet etwas über die Summe und verschob den fairen Wert. ', 'It told you something about the sum and moved the fair value. ')
        : L('Jeder verriet etwas über die Summe und verschob den fairen Wert. ', 'Each told you something about the sum and moved the fair value. ');
    } else if (!n.informative) {
      return text + (n.fills === 1 ? L('Er verriet nichts über die Summe; der faire Wert blieb, wo er war.', 'It told you nothing about the sum; the fair value stayed where it was.')
        : L('Keiner verriet etwas über die Summe; der faire Wert blieb jedes Mal, wo er war.', 'None told you anything about the sum; the fair value stayed where it was each time.'));
    } else {
      text += L(n.informative + ' davon ' + (n.informative === 1 ? 'verriet' : 'verrieten') + ' etwas über die Summe und ' + (n.informative === 1 ? 'verschob' : 'verschoben') + ' den fairen Wert; ' + n.noise + ' ' + (n.noise === 1 ? 'verriet' : 'verrieten') + ' nichts und ' + (n.noise === 1 ? 'ließ' : 'ließen') + ' ihn, wo er war. ',
        n.informative + ' of them told you something about the sum and moved the fair value; ' + n.noise + ' told you nothing and left it where it was. ');
    }
    const one = n.informative === 1;
    if (n.quoteMoved === n.informative) {
      text += one ? L('Nach dem Fill, der etwas verriet, änderte sich auch der beste Markt.', 'After the fill that told you something, the best market changed too.')
        : L('Nach jedem Fill, der etwas verriet, änderte sich auch der beste Markt.', 'After each fill that told you something, the best market changed too.');
    } else if (!n.quoteMoved) {
      text += one ? L('Nach dem Fill, der etwas verriet, blieb der beste Markt trotzdem derselbe.', 'Even so, the best market stayed the same after the fill that told you something.')
        : L('Nach jedem Fill, der etwas verriet, blieb der beste Markt trotzdem derselbe.', 'Even so, the best market stayed the same after each fill that told you something.');
    } else {
      text += L('Nach ' + n.quoteMoved + ' der Fills, die etwas verrieten, änderte sich der beste Markt, nach ' + (n.informative - n.quoteMoved) + ' blieb er derselbe.',
        'After ' + n.quoteMoved + ' of the fills that told you something the best market changed; after ' + (n.informative - n.quoteMoved) + ' it stayed the same.');
    }
    return text;
  }

  function renderUpdateMode(el, mode) {
    const page = h('div', { class: 'market-page' });
    el.appendChild(page);
    pageHead(page, mode.title, GAME + L(' · Modus 2', ' · Mode 2'), mode.title,
      L('Der Wert wird Stück für Stück aufgedeckt. Vor jedem Händler stellst du deinen Markt neu – nach jeder Aufdeckung und nach jedem Handel. Achte darauf, was ein Fill dir verrät.',
        'The value is revealed piece by piece. Before every trader you make your market again – after every reveal and after every trade. Watch what a fill tells you.'));
    const statsBox = h('div');
    const slot = h('div');
    page.append(statsBox, slot);

    const rng = SL.random.createRng();
    let state = null;
    let number = 0;
    let last = null;
    let form = null;
    let summary = null;
    let lastSubmit = 0;

    function drawStats() {
      const u = M().data().update;
      clear(statsBox);
      if (!u.rounds) return;
      statsBox.appendChild(tiles([
        { value: String(u.rounds), label: L('Runden', 'Rounds') },
        { value: u.lastShare !== null ? pct(u.lastShare) : '–', label: L('letzte Runde', 'last round') },
        { value: u.bestShare !== null ? pct(u.bestShare) : '–', label: L('beste Runde', 'best round') }
      ]));
    }

    function newRound(e) {
      state = M().startUpdate(rng, last);
      last = state.game;
      number += 1;
      summary = null;
      draw();
      if (number > 1) reveal(slot.firstChild);
      if (byKeyboard(e)) keyFocus();
      SL.tutor.refresh();
    }

    // The next field while the round runs; at its end the heading of the debrief.
    function keyFocus() {
      if (form) form.focus();
      else focusQuietly(slot.querySelector('.market-debrief > h2'));
    }

    const game = () => M().gameById(state.game);
    const partName = (k) => game().part + ' ' + (k + 1);

    function partsRow(known) {
      return h('div', { class: 'market-parts' }, state.tuple.map((v, k) => h('div', { class: 'market-part' + (k < known ? '' : ' is-hidden') + (k === known - 1 && state.quotes.length % M().PER_STAGE === 0 && state.quotes.length ? ' is-new' : '') },
        h('span', { class: 'market-part-name' }, partName(k)),
        h('span', { class: 'market-part-value' }, k < known ? String(v) : '?'))));
    }

    // The events so far, newest first: trades with the market they hit, and reveals.
    function eventLog() {
      const items = [];
      state.quotes.forEach((q, i) => {
        if (i > 0 && q.known > state.quotes[i - 1].known) items.push(h('li', { class: 'market-event is-reveal' }, partName(q.known - 1) + L(' zeigt ', ' shows ') + state.tuple[q.known - 1]));
        items.push(h('li', { class: 'market-event' },
          h('span', { class: 'market-who' }, L('Händler ', 'Trader ') + (i + 1)),
          h('span', { class: 'market-what' }, L('Markt ', 'Market ') + say(q.bid, q.ask) + ': ' + tradeLine(q.action, q.bid, q.ask))));
      });
      return items.reverse();
    }

    function draw() {
      clear(slot);
      const g = game();
      const total = M().quotesInRound(state);
      const step = state.quotes.length;
      const finished = step === total;
      const known = finished ? g.parts : M().revealedAt(step);
      const lastQ = state.quotes[step - 1];
      const news = [];
      if (lastQ) news.push(L('Händler ', 'Trader ') + step + ': ' + tradeLine(lastQ.action, lastQ.bid, lastQ.ask) + '.');
      if (!finished && step && known > lastQ.known) news.push(partName(known - 1) + L(' zeigt ', ' shows ') + state.tuple[known - 1] + '.');

      const card = h('section', { class: 'market-round' },
        h('div', { class: 'market-round-head' },
          h('span', { class: 'eyebrow' }, L('Runde ', 'Round ') + number),
          h('span', { class: 'market-chips' },
            chip(L('Breite höchstens ', 'Width at most ') + price(state.width)),
            chip(plural(total, L('Händler', 'trader'), L('Händler', 'traders'))),
            chip(pct(state.informed) + L(' informiert', ' informed')))),
        h('h2', { class: 'market-title' }, g.title),
        h('p', null, g.text),
        h('ul', { class: 'market-rules' },
          h('li', { html: L('Vor jedem der ' + total + ' Händler stellst du einen Markt, höchstens <strong>' + price(state.width) + '</strong> breit. Nach je ' + M().PER_STAGE + ' Händlern wird ' + (g.id === 'karten3' ? 'eine Karte' : 'ein Würfel') + ' aufgedeckt.',
            'Before each of the ' + total + ' traders you make a market, at most <strong>' + price(state.width) + '</strong> wide. After every ' + M().PER_STAGE + ' traders one ' + (g.id === 'karten3' ? 'card' : 'die') + ' is revealed.') }),
          h('li', { html: L('Jeder Händler ist mit ' + pct(state.informed) + ' <strong>informiert</strong> und kennt schon die Summe: Er kauft, wenn sie über deinem Ask liegt, und verkauft, wenn sie unter deinem Bid liegt. Sonst kauft oder verkauft er zufällig, je mit 50 %.',
            'Each trader is <strong>informed</strong> with probability ' + pct(state.informed) + ' and already knows the sum: they buy if it lies above your ask and sell if it lies below your bid. Otherwise they buy or sell at random, 50% each.') })),
        partsRow(known),
        news.length ? h('p', { class: 'market-news', 'aria-live': 'polite' }, news.join(' ')) : null);
      slot.appendChild(card);

      if (!finished) {
        card.appendChild(h('div', { class: 'market-progress' },
          h('span', { class: 'muted small' }, L('Händler ', 'Trader ') + (step + 1) + L(' von ', ' of ') + total),
          SL.ui.progressBar(step, total)));
        // − and + start from the middle of the sums still possible.
        const sums = M().updateAtoms(state, known, 0).map((a) => a.x);
        const middle = (Math.min(...sums) + Math.max(...sums)) / 2;
        form = quoteForm({
          width: state.width,
          start: () => middle,
          value: lastQ ? { bid: lastQ.bid, ask: lastQ.ask } : null,
          label: step ? L('Markt stellen', 'Make the market') : L('Ersten Markt stellen', 'Make the first market'),
          onSubmit: (bid, ask, byKey) => {
            // The redraw puts a new button under the finger; the second tap of a double tap must not count.
            if (Date.now() - lastSubmit < 400) return;
            lastSubmit = Date.now();
            M().quoteUpdate(state, bid, ask);
            if (state.quotes.length === total) {
              summary = M().summariseUpdate(state);
              M().recordUpdate(summary.share);
              drawStats();
            }
            draw();
            // Whoever quotes with Enter keeps typing: the redraw replaced the field, so the new one gets the focus.
            if (byKey) keyFocus();
            SL.tutor.refresh();
          }
        });
        card.appendChild(form.el);
      } else {
        form = null;
        card.appendChild(h('p', { class: 'market-settle' },
          partName(g.parts - 1) + L(' zeigt ', ' shows ') + state.tuple[g.parts - 1] + L('. Summe ', '. Sum ') + summary.x + '. ',
          L('Dein Ergebnis: ', 'Your result: '), h('strong', { class: 'market-profit ' + tone(summary.pnl) }, money(summary.pnl))));
      }
      const log = eventLog();
      if (log.length) card.appendChild(h('div', { class: 'market-log' }, h('h3', null, L('Bisher', 'So far')), h('ol', null, log)));
      if (finished) {
        const box = debrief();
        slot.appendChild(box);
        typeset(slot);
        reveal(box);
      } else {
        typeset(slot);
      }
    }

    function debrief() {
      const S = summary;
      const steps = state.quotes.map((q, i) => {
        const shown = q.known ? state.tuple.slice(0, q.known).join(', ') : L('nichts', 'nothing');
        return h('li', { class: 'market-step' + (q.gap > 1e-6 ? '' : ' is-best') },
          h('div', { class: 'market-step-head' },
            h('strong', null, L('Händler ', 'Trader ') + (i + 1)),
            h('span', { class: 'muted small' }, L('bekannt: ', 'known: ') + shown),
            typeTag(q.informed)),
          h('p', null, L('Fairer Wert davor ', 'Fair value before ') + price(q.fair) + '. ' + L('Dein Markt ', 'Your market ') + say(q.bid, q.ask) + L(': erwartet ', ': expected ') + money(q.ev) + '. ' +
            (q.gap > 1e-6 ? L('Besser: ', 'Better: ') + say(q.best.bid, q.best.ask) + ' (' + money(q.best.ev) + ').' : L('Das war der beste Markt.', 'That was the best market.'))),
          h('p', { class: 'muted small' }, tradeLine(q.action, q.bid, q.ask) + '. ' + tradeNote(q)));
      });
      return h('section', { class: 'market-section market-panel market-debrief' },
        h('h2', { tabindex: '-1' }, L('Die Entscheidung, nicht das Glück', 'The decision, not the luck')),
        S.share !== null && S.share >= 0.95
          ? callout('ok', L('<strong>Stark nachgezogen.</strong> Deine Märkte holten ' + pct(S.share) + ' des möglichen Erwartungsgewinns.', '<strong>Well updated.</strong> Your markets captured ' + pct(S.share) + ' of the possible expected profit.'))
          : callout('info', L('<strong>' + pct(S.share) + ' des möglichen Erwartungsgewinns.</strong> Wo du Gewinn liegen gelassen hast, steht unten bei jedem Händler.', '<strong>' + pct(S.share) + ' of the possible expected profit.</strong> Where you left profit behind is shown below for each trader.')),
        tiles([
          { value: money(S.ev), label: L('erwartet für deine Märkte', 'expected for your markets') },
          { value: money(S.best), label: L('erwartet für die besten', 'expected for the best ones') },
          { value: money(S.pnl), label: L('Ergebnis dieser Runde', 'result of this round'), cls: tone(S.pnl) },
          { value: money(S.luck), label: L('davon Glück oder Pech', 'of which luck') }
        ]),
        h('p', { class: 'prose', html: L('Zwei Dinge verschieben den fairen Wert: was aufgedeckt wird, und wer gegen dich handelt. Ein Fill verschiebt ihn nur, wenn er bei manchen Summen wahrscheinlicher ist als bei anderen: Ein Lift ist wahrscheinlicher, wenn die Summe über deinem Ask liegt, denn dann kaufen die Informierten – danach steigt der faire Wert; nach einem Hit fällt er ebenso. Liegt dagegen jede noch mögliche Summe auf derselben Seite deines Preises, ist der Fill bei jeder Summe gleich wahrscheinlich und verrät nichts – etwa ein Kauf, nachdem ein Passen jede Summe in deinen Markt gelegt hat: Den macht nur ein Zufallshändler. Und auch ein Fill, der etwas verrät, ändert nicht immer den besten Markt, denn die Preise liegen auf einem Raster aus halben Punkten.',
          'Two things move the fair value: what is revealed, and who trades against you. A fill moves it only when it is more likely for some sums than for others: a lift is more likely when the sum lies above your ask, because then the informed traders buy – so the fair value rises afterwards; after a hit it falls in the same way. But if every sum still possible lies on the same side of your price, the fill is equally likely whatever the sum and tells you nothing – a buy after a pass has put every sum inside your market, for example: only a noise trader buys then. And even a fill that tells you something does not always change the best market, because prices lie on a grid of half points.') }),
        h('p', { class: 'prose' }, roundLesson(state)),
        h('ol', { class: 'market-steps' }, steps),
        h('div', { class: 'actions' },
          button(L('Nächste Runde', 'Next round'), (e) => newRound(e), 'btn-primary'),
          h('a', { class: 'btn btn-ghost', href: '#/markt' }, L('Zur Übersicht', 'To the overview'))));
    }

    function snapshot() {
      const g = game();
      const total = M().quotesInRound(state);
      const step = state.quotes.length;
      const finished = step === total;
      const known = finished ? g.parts : M().revealedAt(step);
      const lines = ['Round ' + number + '. Width at most ' + en(state.width) + '; ' + total + ' traders, each informed with probability ' + en(state.informed) + ' (informed traders know the final sum).'];
      lines.push(known ? 'Revealed: ' + state.tuple.slice(0, known).join(', ') + '.' : 'Nothing revealed yet.');
      state.quotes.forEach((q, i) => lines.push('Trader ' + (i + 1) + ' (' + (finished ? (q.informed ? 'informed' : 'noise') : 'type hidden') + '): market ' + enMarket(q.bid, q.ask) + ', ' + enAction(q.action, q.bid, q.ask) + '.'));
      if (!finished) {
        const typed = form ? form.read() : { bid: NaN, ask: NaN };
        lines.push('Next: market for trader ' + (step + 1) + '. ' + (Number.isFinite(typed.bid) && Number.isFinite(typed.ask) ? 'Typed so far: ' + enMarket(typed.bid, typed.ask) + '.' : 'No market typed yet.'));
      } else {
        lines.push('Settled: sum ' + summary.x + '; profit ' + en(summary.pnl, 2) + '.');
      }
      return SL.tutor.activityContext({
        mode: 'market',
        where: 'Training › Market-making game › Updating',
        title: 'Round ' + number + ': ' + g.en,
        description: 'The contract settles at ' + g.en + '. Before each of ' + total + ' traders the learner quotes a market; after every ' + M().PER_STAGE + ' traders the next part is revealed. Each trader is informed with probability ' + en(state.informed) + ' and knows the final sum (buys if it is above the ask, sells if below the bid, else passes), otherwise buys or sells at random. Teaches conditional expectation after reveals and updating on fills (adverse selection): the fair value given the reveals and all trades so far.',
        state: lines,
        unlocked: finished,
        reference: finished ? 'Per trader (fair value before the market from reveals and earlier trades; expected profit against this one trader; best market): ' + state.quotes.map((q, i) => (i + 1) + ': fair ' + en(q.fair) + ', market ' + enMarket(q.bid, q.ask) + ' EV ' + en(q.ev) + ', best ' + enMarket(q.best.bid, q.best.ask) + ' EV ' + en(q.best.ev) + ', after the trade fair ' + en(q.after) + (q.informative ? (q.action === 'pass' ? '' : ', best market then ' + enMarket(q.bestAfter.bid, q.bestAfter.ask) + (q.bestStays && (q.bestAfter.bid !== q.best.bid || q.bestAfter.ask !== q.best.ask) ? ' (tied: the previous best ' + enMarket(q.best.bid, q.best.ask) + ' still earns the maximum)' : '')) : ' (the trade carried no information: its likelihood is the same for every sum still possible)')).join('; ') + '. Total expected ' + en(summary.ev) + ' of a possible ' + en(summary.best) + (summary.share !== null ? ' (' + Math.round(100 * summary.share) + '%)' : '') + '.' : ''
      });
    }

    drawStats();
    newRound();
    focusPage(page, 'market:update', GAME + ' · ' + mode.title, snapshot);
  }

  // ---------- Mode 3: inventory ----------

  /*
   * The two strategies over many simulated runs (E.many of the debrief), said only as far as these numbers bear
   * it out: the clamped benchmark need not earn the same as the symmetric strategy, nor always carry less risk.
   */
  function compareText(E, sdRatio) {
    const sym = E.many.sym;
    const as = E.many.as;
    const diff = as.pnl.mean - sym.pnl.mean;
    const close = Math.abs(diff) <= 0.1 * Math.max(1, Math.abs(sym.pnl.mean));
    const lessRisk = sdRatio < 1;
    const calmer = as.absQ < sym.absQ;
    let text = L('<strong>Der Vergleich:</strong> Im Mittel verdient die symmetrische Strategie ' + money(sym.pnl.mean) + ', Avellaneda–Stoikov ' + money(as.pnl.mean) + (close ? ' – fast gleich viel. ' : diff < 0 ? ' – weniger. ' : ' – mehr. '),
      '<strong>The comparison:</strong> on average the symmetric strategy earns ' + money(sym.pnl.mean) + ', Avellaneda–Stoikov ' + money(as.pnl.mean) + (close ? ' – almost the same. ' : diff < 0 ? ' – less. ' : ' – more. '));
    text += lessRisk
      ? L('Die Streuung des Gewinns ist mit Avellaneda–Stoikov aber nur ' + pct(sdRatio) + ' so groß', 'But the standard deviation of the profit with Avellaneda–Stoikov is only ' + pct(sdRatio) + ' as large')
      : L('Die Streuung des Gewinns ist mit Avellaneda–Stoikov nicht kleiner (' + pct(sdRatio) + ')', 'The standard deviation of the profit with Avellaneda–Stoikov is not smaller (' + pct(sdRatio) + ')');
    text += calmer
      ? L(', und das Inventar bleibt näher bei 0 (|q| am Ende im Mittel ' + price(as.absQ) + ' statt ' + price(sym.absQ) + ').', ', and the inventory stays closer to 0 (final |q| ' + price(as.absQ) + ' on average instead of ' + price(sym.absQ) + ').')
      : '.';
    if (lessRisk && calmer) text += close ? L(' Weniger Risiko für fast denselben Lohn.', ' Less risk for almost the same pay.') : diff < 0 ? L(' Weniger Risiko, für das du etwas Lohn aufgibst.', ' Less risk, for which you give up some pay.') : L(' Weniger Risiko und mehr Lohn.', ' Less risk and more pay.');
    return text;
  }

  // The symmetric strategy of the inventory debrief, with its distance at the start.
  function symmetricText(P) {
    const z0 = M().asQuote(P, 0, 0);
    return L('<strong>Symmetrisch</strong> heißt: Bid und Ask liegen gleich weit vom Mittelkurs, egal wie groß dein Inventar ist – hier je die halbe Breite, die die Formel unten für Inventar 0 gibt (zu Beginn \\(' + SL.fmt.tex(z0.spread / 2, 2) + '\\)). Das Inventar irrt dann umher wie eine Irrfahrt.',
      '<strong>Symmetric</strong> means: bid and ask lie equally far from the mid, whatever your inventory – here each at half the width the formula below gives for inventory 0 (\\(' + SL.fmt.tex(z0.spread / 2, 2) + '\\) at the start). The inventory then wanders like a random walk.');
  }

  /*
   * The Avellaneda–Stoikov benchmark as the game plays it (SL.market.asQuote): the formula, then what the game
   * changes – each distance clamped on its own, at most one fill per side and step, the inventory limit.
   */
  function benchmarkText(P) {
    const g = P.gamma * P.sigma * P.sigma;
    const z0 = M().asQuote(P, 0, 0);
    return L('<strong>Avellaneda–Stoikov</strong> ist hier eine an das Spiel angepasste Variante. Die Formel legt die Quotes um den Reservationspreis \\(r = s - q\\gamma\\sigma^2(T - t)\\) mit der Gesamtbreite \\(\\gamma\\sigma^2(T - t) + \\tfrac{2}{\\gamma}\\ln(1 + \\gamma/\\kappa)\\); hier \\(\\gamma = ' + SL.fmt.tex(P.gamma) + '\\). Zu Beginn verschiebt jede Einheit Inventar \\(r\\) um \\(' + SL.fmt.tex(g * P.steps) + '\\), und die Breite ist \\(' + SL.fmt.tex(z0.spread, 2) + '\\). Im Spiel wird dann jeder Abstand für sich auf deinen Bereich von 0 bis ' + price(P.maxDistance) + ' begrenzt: Ist die Verschiebung größer als die halbe Breite, steht die Seite, die das Inventar abbauen soll, genau am Mittelkurs und die andere weiter draußen – die Quotes sind dann breiter als nach der Formel und liegen nicht mehr um \\(r\\). Außerdem rechnet die Formel mit stetigem Handel, während hier jede Seite höchstens einmal pro Schritt gefüllt wird und das Inventar bei ±' + P.limit + ' endet. Sie ist also ein Maßstab, nicht das beste Verhalten in genau diesem Spiel.',
      '<strong>Avellaneda–Stoikov</strong> is used here in a version adapted to the game. The formula centres the quotes on the reservation price \\(r = s - q\\gamma\\sigma^2(T - t)\\) with total width \\(\\gamma\\sigma^2(T - t) + \\tfrac{2}{\\gamma}\\ln(1 + \\gamma/\\kappa)\\); here \\(\\gamma = ' + SL.fmt.tex(P.gamma) + '\\). At the start each unit of inventory shifts \\(r\\) by \\(' + SL.fmt.tex(g * P.steps) + '\\), and the width is \\(' + SL.fmt.tex(z0.spread, 2) + '\\). The game then clamps each distance on its own to your range of 0 to ' + price(P.maxDistance) + ': once the shift is larger than half the width, the side that should reduce the inventory sits right at the mid and the other further out – the quotes are then wider than the formula says and no longer centred on \\(r\\). The formula also assumes continuous trading, while here each side is filled at most once per step and the inventory stops at ±' + P.limit + '. So it is a benchmark, not the best play in exactly this game.');
  }

  function renderInventoryMode(el, mode) {
    const P = M().INVENTORY;
    const page = h('div', { class: 'market-page' });
    el.appendChild(page);
    pageHead(page, mode.title, GAME + L(' · Modus 3', ' · Mode 3'), mode.title,
      L('Dreißig Schritte lang stellst du Bid und Ask um einen Mittelkurs, der zufällig steigt oder fällt. Näher am Mittelkurs wirst du öfter gefüllt, verdienst aber weniger pro Fill – und jeder Fill verändert dein Inventar.',
        'For thirty steps you quote a bid and an ask around a mid-price that randomly rises or falls. Closer to the mid you are filled more often but earn less per fill – and every fill changes your inventory.'));

    page.appendChild(h('details', { class: 'market-model' },
      h('summary', null, L('Das Modell', 'The model')),
      h('div', { class: 'prose', html: L('<p>Der Mittelkurs \\(s\\) startet bei ' + P.start + ' und steigt oder fällt in jedem Schritt um ' + P.sigma + ', je mit 50 %. Dein Bid liegt \\(\\delta^b\\) unter, dein Ask \\(\\delta^a\\) über dem Mittelkurs. Fills kommen mit der Intensität \\(A e^{-\\kappa\\delta}\\), hier \\(A = ' + SL.fmt.tex(P.A) + '\\) und \\(\\kappa = ' + SL.fmt.tex(P.kappa) + '\\): In einem Schritt wird eine Seite mit Wahrscheinlichkeit \\(1 - e^{-A e^{-\\kappa\\delta}}\\) gefüllt, mit je einer Einheit.</p><p>Ein Bid-Fill erhöht dein Inventar \\(q\\) um 1, ein Ask-Fill senkt es um 1. Das Limit ist \\(|q| \\le ' + P.limit + '\\): Am Limit wird die Seite nicht gestellt, die darüber hinausführt. Am Ende wird dein Inventar zum Mittelkurs bewertet.</p>',
        '<p>The mid-price \\(s\\) starts at ' + P.start + ' and rises or falls by ' + P.sigma + ' each step, with 50% each. Your bid lies \\(\\delta^b\\) below and your ask \\(\\delta^a\\) above the mid. Fills arrive with intensity \\(A e^{-\\kappa\\delta}\\), here \\(A = ' + SL.fmt.tex(P.A) + '\\) and \\(\\kappa = ' + SL.fmt.tex(P.kappa) + '\\): in one step a side is filled with probability \\(1 - e^{-A e^{-\\kappa\\delta}}\\), one unit at a time.</p><p>A bid fill raises your inventory \\(q\\) by 1, an ask fill lowers it by 1. The limit is \\(|q| \\le ' + P.limit + '\\): at the limit the side that would go beyond it is not quoted. At the end your inventory is valued at the mid-price.</p>') })));

    const statsBox = h('div');
    const slot = h('div');
    page.append(statsBox, slot);

    let seed = 0;
    let noise = null;
    let run = null;
    let number = 0;
    let db = 1;
    let da = 1;
    let end = null;
    let view = null;

    function drawStats() {
      const r = M().data().inventory;
      clear(statsBox);
      if (!r.runs) return;
      statsBox.appendChild(tiles([
        { value: String(r.runs), label: L('Läufe', 'Runs') },
        { value: r.last !== null ? money(r.last) : '–', label: L('letzter Lauf', 'last run') },
        { value: r.best !== null ? money(r.best) : '–', label: L('bester Lauf', 'best run') }
      ]));
    }

    function newRun(e) {
      seed = SL.random.newSeed();
      noise = M().inventoryNoise(P, seed);
      run = M().freshRun(P);
      end = null;
      number += 1;
      drawRun();
      if (number > 1) reveal(slot.firstChild);
      if (byKeyboard(e)) focusQuietly(view.sB.el.querySelector('input'));
      SL.tutor.refresh();
    }

    // The price path with the quotes of every step and the fills; below it the inventory.
    function drawCharts(box) {
      clear(box);
      const prices = run.path.map((p) => p.s);
      run.steps.forEach((st) => {
        if (st.db !== null) prices.push(st.s - st.db);
        if (st.da !== null) prices.push(st.s + st.da);
      });
      const lo = Math.floor(Math.min(...prices)) - 1;
      const hi = Math.ceil(Math.max(...prices)) + 1;
      const priceBox = h('div', { class: 'chart-wrap' });
      const invBox = h('div', { class: 'chart-wrap' });
      box.append(h('div', { class: 'chart-title' }, L('Mittelkurs, deine Quotes und Fills', 'Mid-price, your quotes and fills')), priceBox,
        h('div', { class: 'chart-title' }, L('Inventar', 'Inventory')), invBox);
      const c = SL.Chart(priceBox, { x: [0, P.steps], y: [lo, hi], height: 190, xTicks: [0, 10, 20, 30], xFormat: (v) => SL.fmt.num(v, 0), title: L('Mittelkurs und Quotes', 'Mid-price and quotes') });
      const segs = [];
      const bidFills = [];
      const askFills = [];
      run.steps.forEach((st) => {
        if (st.db !== null) segs.push({ x1: st.t + 0.12, x2: st.t + 0.88, y: st.s - st.db, cls: 'c-alt' });
        if (st.da !== null) segs.push({ x1: st.t + 0.12, x2: st.t + 0.88, y: st.s + st.da, cls: 'c-theory' });
        if (st.fb) bidFills.push([st.t + 0.5, st.s - st.db]);
        if (st.fa) askFills.push([st.t + 0.5, st.s + st.da]);
      });
      c.segments(segs);
      c.step(run.path.map((p) => [p.t, p.s]), { cls: 'c-emp', until: run.t });
      c.dots(bidFills, { cls: 'c-alt', r: 4 });
      c.dots(askFills, { cls: 'c-theory', r: 4 });
      const ci = SL.Chart(invBox, { x: [0, P.steps], y: [-P.limit - 0.5, P.limit + 0.5], height: 130, xTicks: [0, 10, 20, 30], yTicks: [-P.limit, 0, P.limit], xFormat: (v) => SL.fmt.num(v, 0), yFormat: (v) => SL.fmt.num(v, 0), title: L('Inventar', 'Inventory') });
      ci.hline(0, { cls: 'c-muted' });
      ci.step(run.path.map((p) => [p.t, p.q]), { cls: 'c-emp', until: run.t });
      box.appendChild(SL.ui.legend([
        { cls: 'c-emp is-line', label: L('Mittelkurs; Inventar', 'mid-price; inventory') },
        { cls: 'c-alt', label: L('Bid und Bid-Fills', 'bid and bid fills') },
        { cls: 'c-theory', label: L('Ask und Ask-Fills', 'ask and ask fills') }
      ]));
    }

    function drawRun() {
      clear(slot);
      const status = h('div');
      const charts = h('div', { class: 'market-chart' });
      const readout = h('p', { class: 'market-readout', 'aria-live': 'polite' });
      const lastLine = h('p', { class: 'market-news', 'aria-live': 'polite' });
      const sB = SL.ui.slider({ label: L('Bid-Abstand \\(\\delta^b\\) unter dem Mittelkurs', 'Bid distance \\(\\delta^b\\) below the mid'), min: 0, max: P.maxDistance, step: P.distanceStep, value: db, format: (v) => price(v), onInput: (v) => { db = v; drawReadout(); } });
      const sA = SL.ui.slider({ label: L('Ask-Abstand \\(\\delta^a\\) über dem Mittelkurs', 'Ask distance \\(\\delta^a\\) above the mid'), min: 0, max: P.maxDistance, step: P.distanceStep, value: da, format: (v) => price(v), onInput: (v) => { da = v; drawReadout(); } });
      // The visible labels hold TeX; a screen reader gets the same words without it.
      sB.el.querySelector('input').setAttribute('aria-label', L('Bid-Abstand unter dem Mittelkurs', 'Bid distance below the mid'));
      sA.el.querySelector('input').setAttribute('aria-label', L('Ask-Abstand über dem Mittelkurs', 'Ask distance above the mid'));
      const one = button(L('Quotes stellen: 1 Schritt', 'Quote: 1 step'), () => advance(1), 'btn-primary');
      const five = button(L('5 Schritte so', '5 steps like this'), () => advance(5), 'btn-ghost');
      const card = h('section', { class: 'market-round' },
        h('div', { class: 'market-round-head' },
          h('span', { class: 'eyebrow' }, L('Lauf ', 'Run ') + number),
          h('span', { class: 'market-chips' }, chip(L('Limit ', 'Limit ') + '±' + P.limit), chip(P.steps + L(' Schritte', ' steps')))),
        status, charts, h('div', { class: 'controls market-sliders' }, sB.el, sA.el), readout,
        h('div', { class: 'actions' }, one, five), lastLine);
      slot.appendChild(card);
      view = { status, charts, readout, lastLine, sB, sA, one, five, card };
      refresh();
      typeset(card);
    }

    function drawReadout() {
      const bidOn = run.q < P.limit;
      const askOn = run.q > -P.limit;
      view.sB.el.querySelector('input').disabled = !bidOn || !!end;
      view.sA.el.querySelector('input').disabled = !askOn || !!end;
      const side = (on, name, at, d) => (on
        ? name + ' ' + price(at) + L(' (Fill-Chance ', ' (fill chance ') + pct(M().fillChance(P, d)) + ')'
        : name + L(' aus: Inventarlimit erreicht', ' off: inventory limit reached'));
      view.readout.textContent = side(bidOn, 'Bid', run.s - db, db) + '; ' + side(askOn, 'Ask', run.s + da, da);
    }

    function refresh() {
      clear(view.status);
      view.status.appendChild(tiles([
        { value: Math.min(run.t + 1, P.steps) + ' / ' + P.steps, label: L('Schritt', 'Step') },
        { value: price(run.s), label: L('Mittelkurs', 'Mid-price') },
        { value: signed(run.q), label: L('Inventar', 'Inventory') },
        { value: money(M().runPnl(run)), label: L('Gewinn zum Mittelkurs', 'Profit at the mid'), cls: tone(M().runPnl(run)) }
      ]));
      drawCharts(view.charts);
      drawReadout();
      const st = run.steps[run.steps.length - 1];
      if (st) {
        const fills = [];
        if (st.fb) fills.push(L('Bid gefüllt zu ', 'bid filled at ') + price(st.s - st.db));
        if (st.fa) fills.push(L('Ask gefüllt zu ', 'ask filled at ') + price(st.s + st.da));
        view.lastLine.textContent = L('Schritt ', 'Step ') + (st.t + 1) + ': ' + (fills.length ? fills.join(L(' und ', ' and ')) : L('kein Fill', 'no fill')) + '. ' +
          L('Der Mittelkurs ', 'The mid-price ') + (run.s > st.s ? L('steigt auf ', 'rises to ') : L('fällt auf ', 'falls to ')) + price(run.s) + '.';
      }
    }

    function advance(n) {
      if (end) return;
      for (let i = 0; i < n && run.t < P.steps; i += 1) M().inventoryStep(P, run, noise, db, da);
      if (run.t >= P.steps) finish();
      else refresh();
      SL.tutor.refresh();
    }

    function finish() {
      // The step buttons go away; a keyboard user on one of them continues at the debrief.
      const onButton = document.activeElement === view.one || document.activeElement === view.five;
      const sym = M().simulateStrategy(P, 'sym', noise, true);
      const as = M().simulateStrategy(P, 'as', noise, true);
      const many = M().compareStrategies(P, (seed ^ 0x5bd1e995) >>> 0, 2000);
      const pnl = M().runPnl(run);
      const maxQ = Math.max(...run.path.map((p) => Math.abs(p.q)));
      end = { sym, as, many, pnl, maxQ, rank: M().rankAmong(many.as.values, pnl) };
      M().recordInventory(pnl);
      refresh();
      view.one.hidden = true;
      view.five.hidden = true;
      view.lastLine.textContent += ' ' + L('Der Lauf ist zu Ende.', 'The run is over.');
      const box = drawDebrief();
      drawStats();
      typeset(slot);
      reveal(box);
      if (onButton) focusQuietly(box.querySelector('h2'));
    }

    function drawDebrief() {
      const E = end;
      const spread = run.spread;
      const inventoryPart = E.pnl - spread;
      const pathBox = h('div', { class: 'chart-wrap' });
      const histBox = h('div', { class: 'chart-wrap' });
      const sdRatio = E.many.as.pnl.sd / E.many.sym.pnl.sd;
      const row = (label, pnl, q, maxQ) => [label, money(pnl), signed(q), String(maxQ)];
      const section = h('section', { class: 'market-section market-panel market-debrief' },
        h('h2', { tabindex: '-1' }, L('Dein Lauf im Vergleich', 'Your run compared')),
        tiles([
          { value: money(E.pnl), label: L('dein Gewinn', 'your profit'), cls: tone(E.pnl) },
          { value: money(spread), label: L('davon Spread', 'of which spread') },
          { value: money(inventoryPart), label: L('davon Inventar', 'of which inventory'), cls: tone(inventoryPart) },
          { value: signed(run.q), label: L('Inventar am Ende', 'inventory at the end') }
        ]),
        h('p', { class: 'prose', html: L('Dein Gewinn hat zwei Teile: der <strong>Spread</strong>, den du an jedem Fill verdienst, und was dein <strong>Inventar</strong> gewinnt oder verliert, während der Mittelkurs wandert. Der erste Teil ist Lohn, der zweite ist Risiko.',
          'Your profit has two parts: the <strong>spread</strong> you earn on every fill, and what your <strong>inventory</strong> gains or loses while the mid-price wanders. The first part is your pay, the second is risk.') }),
        h('div', { class: 'chart-title' }, L('Inventar auf deinem Pfad', 'Inventory on your path')), pathBox,
        SL.ui.legend([
          { cls: 'c-emp is-line', label: L('du', 'you') },
          { cls: 'c-theory is-line', label: L('symmetrisch', 'symmetric') },
          { cls: 'c-alt is-line', label: 'Avellaneda–Stoikov' }
        ]),
        h('div', { class: 'table-scroll market-table' }, SL.ui.statTable(
          [L('Dein Pfad', 'Your path'), L('Gewinn', 'Profit'), L('q am Ende', 'final q'), L('max. |q|', 'max |q|')],
          [
            row(L('du', 'you'), E.pnl, run.q, E.maxQ),
            row(L('symmetrisch', 'symmetric'), E.sym.pnl, E.sym.q, E.sym.maxQ),
            row('Avellaneda–Stoikov', E.as.pnl, E.as.q, E.as.maxQ)
          ])),
        h('div', { class: 'chart-title' }, L('Im Mittel über ', 'Averages over ') + E.many.runs + L(' simulierte Läufe', ' simulated runs')),
        h('div', { class: 'table-scroll market-table' }, SL.ui.statTable(
          [L('Strategie', 'Strategy'), L('Gewinn', 'Profit'), L('Streuung', 'Std dev'), L('|q| am Ende', 'final |q|'), L('max. |q|', 'max |q|')],
          [
            [L('symmetrisch', 'symmetric'), money(E.many.sym.pnl.mean), price(E.many.sym.pnl.sd), price(E.many.sym.absQ), price(E.many.sym.maxQ)],
            ['Avellaneda–Stoikov', money(E.many.as.pnl.mean), price(E.many.as.pnl.sd), price(E.many.as.absQ), price(E.many.as.maxQ)]
          ])),
        h('div', { class: 'chart-title' }, L('Gewinn über ', 'Profit over ') + E.many.runs + L(' simulierte Läufe', ' simulated runs')), histBox,
        SL.ui.legend([
          { cls: 'c-theory is-line', label: L('symmetrisch', 'symmetric') },
          { cls: 'c-alt is-line', label: 'Avellaneda–Stoikov' },
          { cls: 'c-emp is-line', label: L('dein Lauf', 'your run') }
        ]),
        h('ul', { class: 'market-why' },
          h('li', { html: symmetricText(P) }),
          h('li', { html: benchmarkText(P) }),
          h('li', { html: compareText(E, sdRatio) }),
          h('li', { html: L('<strong>Dein Lauf</strong> liegt über ' + pct(E.rank) + ' der simulierten Läufe von Avellaneda–Stoikov. Ein einzelner Lauf ist viel Glück; aussagekräftiger ist, wie weit dein Inventar ausschlug.',
            '<strong>Your run</strong> lies above ' + pct(E.rank) + ' of the simulated Avellaneda–Stoikov runs. A single run is a lot of luck; how far your inventory swung says more.') }),
          lessonLink('sp8-avellaneda') ? h('li', { html: L('Die Formel kennst du aus der Lektion ', 'You know the formula from the lesson ') + lessonLink('sp8-avellaneda') + '.' }) : null),
        h('div', { class: 'actions' },
          button(L('Neuer Lauf', 'New run'), (e) => newRun(e), 'btn-primary'),
          h('a', { class: 'btn btn-ghost', href: '#/markt' }, L('Zur Übersicht', 'To the overview'))));
      // Charts measure their container, so the section is placed first and drawn into afterwards.
      slot.appendChild(section);
      const ci = SL.Chart(pathBox, { x: [0, P.steps], y: [-P.limit - 0.5, P.limit + 0.5], height: 160, xTicks: [0, 10, 20, 30], yTicks: [-P.limit, 0, P.limit], xFormat: (v) => SL.fmt.num(v, 0), yFormat: (v) => SL.fmt.num(v, 0), xLabel: L('Schritt', 'step'), title: L('Inventar auf deinem Pfad', 'Inventory on your path') });
      ci.hline(0, { cls: 'c-muted' });
      ci.step(E.sym.path.map((p) => [p.t, p.q]), { cls: 'c-theory', until: P.steps });
      ci.step(E.as.path.map((p) => [p.t, p.q]), { cls: 'c-alt', until: P.steps });
      ci.step(run.path.map((p) => [p.t, p.q]), { cls: 'c-emp', until: P.steps });
      pnlChart(histBox, E);
      return section;
    }

    // How the profit of both strategies is spread over many runs, as two frequency lines, with your run marked.
    function pnlChart(box, E) {
      const all = E.many.sym.values.concat(E.many.as.values, [E.pnl]);
      const lo = Math.floor(Math.min(...all) / 5) * 5;
      const hi = Math.ceil(Math.max(...all) / 5) * 5 + (Math.max(...all) % 5 === 0 ? 5 : 0);
      const bins = Math.max(8, Math.round((hi - lo) / 2.5));
      const shares = (values) => {
        const hist = SL.stats.histogram(values, lo, hi, bins);
        return hist.counts.map((c, i) => [hist.edges[i] + hist.width / 2, c / values.length]);
      };
      const sym = shares(E.many.sym.values);
      const as = shares(E.many.as.values);
      const top = Math.max(...sym.concat(as).map((p) => p[1])) * 1.12;
      const c = SL.Chart(box, { x: [lo, hi], y: [0, top], height: 180, yFormat: (v) => pct(v), xLabel: L('Gewinn eines Laufs', 'profit of one run'), title: L('Verteilung des Gewinns', 'Distribution of the profit') });
      c.line(sym, { cls: 'c-theory' });
      c.line(as, { cls: 'c-alt' });
      c.vline(E.pnl, { cls: 'c-emp' });
    }

    function snapshot() {
      const lines = ['Run ' + number + ', step ' + Math.min(run.t + 1, P.steps) + ' of ' + P.steps + '. Mid-price ' + en(run.s) + '; inventory ' + run.q + '; cash ' + en(run.cash, 2) + '; profit at the mid ' + en(M().runPnl(run), 2) + '.',
        'Current distances: bid ' + en(db, 2) + ' below the mid (fill chance ' + en(M().fillChance(P, db)) + '), ask ' + en(da, 2) + ' above (fill chance ' + en(M().fillChance(P, da)) + ').'];
      if (end) lines.push('Run finished: profit ' + en(end.pnl, 2) + ' (spread ' + en(run.spread, 2) + '), final inventory ' + run.q + '.');
      return SL.tutor.activityContext({
        mode: 'market',
        where: 'Training › Market-making game › Inventory',
        title: 'Run ' + number + ': quoting around a random-walk mid-price',
        description: 'Thirty steps. The mid starts at ' + P.start + ' and moves +-' + P.sigma + ' per step with probability 1/2. Each step the learner sets the bid distance and the ask distance from the mid (0 to ' + P.maxDistance + '); each side is filled with probability 1 - exp(-A e^(-kappa delta)), A = ' + P.A + ', kappa = ' + P.kappa + ', one unit; inventory limit |q| <= ' + P.limit + '. Profit = cash + q times the final mid. At the end the run is compared with a symmetric strategy and a clipped Avellaneda-Stoikov benchmark adapted to this discrete game (gamma = ' + P.gamma + ') on the same path and over 2000 simulated runs.',
        state: lines,
        unlocked: !!end,
        reference: end ? 'Avellaneda-Stoikov: reservation price r = s - q gamma sigma^2 (T - t), total spread gamma sigma^2 (T - t) + (2/gamma) ln(1 + gamma/kappa) (at t = 0: ' + en(M().asQuote(P, 0, 0).spread) + '); each distance from the mid clamped on its own to [0, ' + P.maxDistance + '], so once the shift exceeds half the spread one side sits at the mid and the quotes are wider than the formula and no longer centred on r; the game fills each side at most once per step and caps |q| at ' + P.limit + ', so this clipped A-S is a benchmark, not the optimum of this discrete game. Symmetric: half the zero-inventory A-S spread on each side of the mid, whatever the inventory. On the learner\'s path: symmetric profit ' + en(end.sym.pnl, 2) + ' (final q ' + end.sym.q + '), A-S profit ' + en(end.as.pnl, 2) + ' (final q ' + end.as.q + '). Over ' + end.many.runs + ' runs: symmetric ' + en(end.many.sym.pnl.mean, 2) + ' +- ' + en(end.many.sym.pnl.sd, 2) + ', mean final |q| ' + en(end.many.sym.absQ, 2) + '; A-S ' + en(end.many.as.pnl.mean, 2) + ' +- ' + en(end.many.as.pnl.sd, 2) + ', mean final |q| ' + en(end.many.as.absQ, 2) + '.' : ''
      });
    }

    drawStats();
    newRun();
    focusPage(page, 'market:inventory', GAME + ' · ' + mode.title, snapshot);
  }

  // ---------- Registration ----------

  const RENDER = { stellen: renderQuoteMode, nachziehen: renderUpdateMode, inventar: renderInventoryMode };

  SL.registerRoute('markt', {
    title: (id) => {
      const mode = MODES.find((m) => m.id === id);
      if (mode) return mode.title + ' · ' + GAME;
      return id === INTRO ? L('Einführung', 'Introduction') + ' · ' + GAME : GAME;
    },
    render(el, id, sub) {
      if (sub !== undefined || !SL.market) return false;
      if (!id) return renderHub(el);
      if (id === INTRO) return renderIntro(el);
      const mode = MODES.find((m) => m.id === id);
      return mode ? RENDER[mode.id](el, mode) : false;
    }
  });

  SL.registerTool({
    id: 'markt',
    order: 30,
    href: '#/markt',
    mark: '⇄',
    title: GAME,
    blurb: L('Stelle Bid und Ask gegen Zufallshändler und Informierte – bewertet wird die Entscheidung, nicht das Glück.', 'Quote a bid and an ask against noise and informed traders – judged on the decision, not the luck.'),
    status: () => {
      const d = SL.market ? SL.market.peek() : null;
      if (!d) return null;
      const n = d.quote.rounds + d.update.rounds + d.inventory.runs;
      return n ? plural(n, L('Runde', 'round'), L('Runden', 'rounds')) : null;
    }
  });

  SL.marketView = { MODES, introTasks, recordLine, quoteForm, tradeNote, roundLesson, symmetricText, benchmarkText, compareText };
})(window.SL = window.SL || {});
