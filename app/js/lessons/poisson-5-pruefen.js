/* Lektion 5: Ist es überhaupt Poisson? – Diagnosen für echte Ankunftsdaten. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear, typeset } = SL.ui;
  const { num, pct, tex } = SL.fmt;
  const S = SL.stats;

  // Fixed sample for the prediction: all three sequences have 31 arrivals and typical
  // gap variation (CV 1.79 clustered, 0.50 regular, 0.96 Poisson).
  const PREDICT_SEED = 89;

  const MODELS = {
    poisson: { label: L('Poisson (konstante Rate)', 'Poisson (constant rate)') },
    hawkes: { label: L('Gebündelt (selbsterregend)', 'Clustered (self-exciting)') },
    season: { label: L('Zeitabhängige Rate', 'Time-varying rate') },
    regular: { label: L('Regelmäßig', 'Regular') }
  };

  // All models share the same long-run mean rate.
  function simulate(model, rng, rate, horizon) {
    switch (model) {
      case 'hawkes':
        return SL.random.hawkesArrivals(rng, rate * 0.4, 0.6, 3, horizon);
      case 'season': {
        const period = horizon / 2;
        return SL.random.inhomogeneousArrivals(rng, (t) => rate * (1 + 0.8 * Math.sin(2 * Math.PI * t / period)), rate * 1.8, horizon);
      }
      case 'regular':
        return SL.random.gammaRenewalArrivals(rng, rate, 4, horizon);
      default:
        return SL.random.poissonArrivals(rng, rate, horizon);
    }
  }

  function diagnostics(times, horizon, width) {
    const counts = S.countsPerWindow(times, horizon, width);
    const gaps = S.gaps(times);
    const n = counts.length;
    const m = gaps.length;
    return {
      counts,
      gaps,
      mean: S.mean(counts),
      D: S.dispersionIndex(counts),
      dBand: 2 * Math.sqrt(2 / (n - 1)),
      cv: S.sd(gaps) / S.mean(gaps),
      rho: S.autocorrelation(gaps, 1),
      gBand: 2 / Math.sqrt(m)
    };
  }

  // Correlation of the per-window counts with the seasonal wave used in simulate().
  function waveCorrelation(counts, horizon) {
    const period = horizon / 2;
    const wave = counts.map((_, i) => Math.sin(2 * Math.PI * (i + 0.5) / period));
    return S.correlation(counts, wave);
  }

  function showsFingerprint(model, d, horizon) {
    const highD = d.D > 1 + d.dBand;
    const lowD = d.D < 1 - d.dBand;
    const wave = waveCorrelation(d.counts, horizon);
    switch (model) {
      case 'hawkes': return highD && d.cv > 1 + d.gBand && wave < 0.3;
      case 'season': return highD && wave > 0.5;
      case 'regular': return lowD && d.cv < 1 - d.gBand;
      default: return !highD && !lowD && Math.abs(d.cv - 1) <= d.gBand && wave < 0.3;
    }
  }

  // ---------- Calculation tasks ----------

  function dispersionFromCounts(rng) {
    const over = rng.bernoulli(0.5);
    const counts = Array.from({ length: 8 }, () => (over ? rng.poisson(rng.pick([1, 6])) : rng.poisson(4)));
    if (S.variance(counts) === 0) counts[0] += 2;
    const m = S.mean(counts);
    const v = S.variance(counts);
    const ans = v / m;
    return {
      prompt: L(T`<p>Zählungen von Orders in acht aufeinanderfolgenden Minuten:</p><p class="data-block">${counts.join(', ')}</p><p>Berechne den <strong>Dispersionsindex</strong> \(D = s^2/\bar x\) (Stichprobenvarianz mit \(n-1\)).</p>`,
        T`<p>Order counts in eight consecutive minutes:</p><p class="data-block">${counts.join(', ')}</p><p>Compute the <strong>index of dispersion</strong> \(D = s^2/\bar x\) (sample variance with \(n-1\)).</p>`),
      answer: ans,
      tol: { rel: 0.02, abs: 0.01 },
      percentHint: false,
      hints: [
        L(T`Mittelwert \(\bar x\) bilden, dann \(s^2 = \frac{1}{n-1}\sum (x_i - \bar x)^2\).`,
          T`Compute the mean \(\bar x\), then \(s^2 = \frac{1}{n-1}\sum (x_i - \bar x)^2\).`),
        L('Für Poisson-Zählungen erwartet man D ≈ 1.', 'For Poisson counts you expect D ≈ 1.')
      ],
      solution: L(
        T`\(\bar x = ${tex(m, 4)}\), \(s^2 = ${tex(v, 4)}\), also \(D = ${tex(v, 4)}/${tex(m, 4)} \approx ${tex(ans, 3)}\). ${ans > 1.8 ? 'Deutlich größer als 1: Hinweis auf Bündelung oder schwankende Rate.' : ans < 0.5 ? 'Deutlich kleiner als 1: regelmäßiger als Poisson.' : 'Bei nur acht Fenstern ist das mit Poisson verträglich.'}`,
        T`\(\bar x = ${tex(m, 4)}\), \(s^2 = ${tex(v, 4)}\), so \(D = ${tex(v, 4)}/${tex(m, 4)} \approx ${tex(ans, 3)}\). ${ans > 1.8 ? 'Clearly above 1: a sign of clustering or a fluctuating rate.' : ans < 0.5 ? 'Clearly below 1: more regular than Poisson.' : 'With only eight windows this is compatible with Poisson.'}`),
      mistakes: [{ value: (v * 7 / 8) / m, message: L('Verwende die Stichprobenvarianz mit n − 1 im Nenner.', 'Use the sample variance with n − 1 in the denominator.') }]
    };
  }

  function coefficientOfVariation(rng) {
    const mean = rng.pick([12, 15, 20, 30]);
    const factor = rng.pick([0.5, 0.7, 1, 1.4, 1.8]);
    const sd = Math.round(mean * factor * (0.95 + 0.1 * rng.uniform()) * 10) / 10;
    const ans = sd / mean;
    return {
      prompt: L(T`<p>Die Abstände zwischen aufeinanderfolgenden Orders haben den Mittelwert <strong>${tex(mean)} s</strong> und die Standardabweichung <strong>${tex(sd)} s</strong>. Berechne den <strong>Variationskoeffizienten</strong> der Abstände.</p>`,
        T`<p>The gaps between successive orders have a mean of <strong>${tex(mean)} s</strong> and a standard deviation of <strong>${tex(sd)} s</strong>. Compute the <strong>coefficient of variation</strong> of the gaps.</p>`),
      answer: ans,
      tol: { rel: 0.01, abs: 0.005 },
      percentHint: false,
      hints: [L(T`\(\mathrm{CV} = s/\bar x\). Für exponentielle Abstände ist \(\mathrm{CV} = 1\).`, T`\(\mathrm{CV} = s/\bar x\). For exponential gaps, \(\mathrm{CV} = 1\).`)],
      solution: L(
        T`\(\mathrm{CV} = ${tex(sd)}/${tex(mean)} \approx ${tex(ans, 3)}\). ${ans > 1.2 ? 'Größer als 1: Abstände streuen stärker als exponentiell – typisch für Bündelung.' : ans < 0.8 ? 'Kleiner als 1: regelmäßiger als ein Poisson-Prozess.' : 'Nahe 1, wie bei exponentiellen Abständen.'}`,
        T`\(\mathrm{CV} = ${tex(sd)}/${tex(mean)} \approx ${tex(ans, 3)}\). ${ans > 1.2 ? 'Above 1: the gaps vary more than exponential ones – typical of clustering.' : ans < 0.8 ? 'Below 1: more regular than a Poisson process.' : 'Close to 1, as for exponential gaps.'}`)
    };
  }

  function mixtureDispersion(rng) {
    const l1 = rng.pick([1, 2, 3]);
    const l2 = l1 + rng.pick([2, 3, 4, 6]);
    const w = rng.pick([1, 2]);
    const mean = (l1 + l2) / 2;
    const varRate = Math.pow((l2 - l1) / 2, 2);
    const ans = 1 + varRate * w / mean;
    return {
      prompt: L(T`<p>Ein Markt wechselt zwischen ruhigen und hektischen Phasen. In jedem Fenster von \(${w}\) Minute${w === 1 ? '' : 'n'} ist die Rate mit Wahrscheinlichkeit 1/2 \(\lambda_1 = ${l1}\) und sonst \(\lambda_2 = ${l2}\) pro Minute; gegeben die Rate ist die Anzahl Poisson-verteilt. Wie groß ist der Dispersionsindex \(D = \operatorname{Var}(N)/E[N]\) der Fensterzählungen?</p>`,
        T`<p>A market switches between quiet and hectic phases. In each window of \(${w}\) minute${w === 1 ? '' : 's'} the rate is \(\lambda_1 = ${l1}\) per minute with probability 1/2 and \(\lambda_2 = ${l2}\) otherwise; given the rate, the count is Poisson distributed. What is the index of dispersion \(D = \operatorname{Var}(N)/E[N]\) of the window counts?</p>`),
      answer: ans,
      tol: { rel: 0.01, abs: 0.01 },
      percentHint: false,
      hints: [
        L(T`Satz von der totalen Varianz: \(\operatorname{Var}(N) = E[\operatorname{Var}(N\mid\Lambda)] + \operatorname{Var}(E[N\mid\Lambda])\).`,
          T`Law of total variance: \(\operatorname{Var}(N) = E[\operatorname{Var}(N\mid\Lambda)] + \operatorname{Var}(E[N\mid\Lambda])\).`),
        L(T`Mit \(E[N\mid\Lambda] = \operatorname{Var}(N\mid\Lambda) = \Lambda w\) folgt \(D = 1 + w\operatorname{Var}(\Lambda)/E[\Lambda]\).`,
          T`Since \(E[N\mid\Lambda] = \operatorname{Var}(N\mid\Lambda) = \Lambda w\), it follows that \(D = 1 + w\operatorname{Var}(\Lambda)/E[\Lambda]\).`)
      ],
      solution: L(
        T`\(E[\Lambda] = ${tex(mean)}\), \(\operatorname{Var}(\Lambda) = \big(\tfrac{${l2} - ${l1}}{2}\big)^2 = ${tex(varRate)}\). \[D = 1 + \frac{${w}\cdot ${tex(varRate)}}{${tex(mean)}} \approx ${tex(ans, 3)}.\] Schwankende Raten erzeugen Überdispersion – und zwar umso mehr, je länger das Fenster ist.`,
        T`\(E[\Lambda] = ${tex(mean)}\), \(\operatorname{Var}(\Lambda) = \big(\tfrac{${l2} - ${l1}}{2}\big)^2 = ${tex(varRate)}\). \[D = 1 + \frac{${w}\cdot ${tex(varRate)}}{${tex(mean)}} \approx ${tex(ans, 3)}.\] Fluctuating rates create overdispersion – and the longer the window, the more so.`),
      // Forgetting w only shows for windows longer than one minute.
      mistakes: w === 1 ? [] : [{ value: 1 + varRate / mean, message: L('Die Fensterlänge w geht mit ein: Var(Λw) = w²·Var(Λ).', 'The window length w matters too: Var(Λw) = w²·Var(Λ).') }]
    };
  }

  function inhomogeneous(rng) {
    const r1 = rng.pick([1, 1.5, 2]);
    const t1 = rng.pick([1, 2]);
    const r2 = rng.pick([0.2, 0.3, 0.5]);
    let t2;
    do { t2 = rng.pick([2, 3]); } while (t2 === t1); // phases of different length: with equal ones, averaging the rates would be right
    const lam = r1 * t1 + r2 * t2;
    const ans = Math.exp(-lam) * (1 + lam);
    return {
      prompt: L(T`<p>Nach einer Nachricht kommen Orders zunächst \(${t1}\) Minute${t1 === 1 ? '' : 'n'} lang mit Rate \(${tex(r1)}\), danach \(${t2}\) Minuten lang mit Rate \(${tex(r2)}\) pro Minute (inhomogener Poisson-Prozess). Wie wahrscheinlich sind in diesen \(${t1 + t2}\) Minuten <strong>höchstens eine</strong> Order?</p>`,
        T`<p>After a news release, orders first arrive at rate \(${tex(r1)}\) for \(${t1}\) minute${t1 === 1 ? '' : 's'}, then at rate \(${tex(r2)}\) per minute for \(${t2}\) minutes (inhomogeneous Poisson process). How likely is it that <strong>at most one</strong> order arrives in these \(${t1 + t2}\) minutes?</p>`),
      answer: ans,
      hints: [
        L(T`Die Anzahl ist Poisson-verteilt mit Parameter \(\Lambda = \int \lambda(t)\,dt\).`, T`The count is Poisson distributed with parameter \(\Lambda = \int \lambda(t)\,dt\).`),
        T`\(P(N \le 1) = e^{-\Lambda}(1 + \Lambda)\).`
      ],
      solution: T`\(\Lambda = ${tex(r1)}\cdot ${t1} + ${tex(r2)}\cdot ${t2} = ${tex(lam)}\). \[P(N\le 1) = e^{-${tex(lam)}}(1 + ${tex(lam)}) \approx ${tex(ans, 4)}.\]`,
      mistakes: [{ value: Math.exp(-((r1 + r2) / 2) * (t1 + t2)) * (1 + ((r1 + r2) / 2) * (t1 + t2)), message: L('Die Raten dürfen nicht einfach gemittelt werden – die Phasen sind unterschiedlich lang. Integriere die Rate.', 'You cannot simply average the rates – the phases have different lengths. Integrate the rate.') }]
    };
  }

  function band(rng) {
    const n = rng.pick([30, 60, 120, 240]);
    const ans = 1 + 2 * Math.sqrt(2 / (n - 1));
    return {
      prompt: L(T`<p>Unter dem Poisson-Modell ist der Dispersionsindex aus \(n\) Fensterzählungen näherungsweise normalverteilt mit Mittelwert 1 und Varianz \(2/(n-1)\). Wo liegt bei <strong>\(n = ${n}\)</strong> Fenstern die obere Grenze des Bereichs „1 ± 2 Standardabweichungen“?</p>`,
        T`<p>Under the Poisson model, the index of dispersion from \(n\) window counts is approximately normal with mean 1 and variance \(2/(n-1)\). For <strong>\(n = ${n}\)</strong> windows, where is the upper end of the range “1 ± 2 standard deviations”?</p>`),
      answer: ans,
      tol: { rel: 0.005, abs: 0.005 },
      percentHint: false,
      hints: [L(T`Standardabweichung \(\sqrt{2/(n-1)}\).`, T`Standard deviation \(\sqrt{2/(n-1)}\).`)],
      solution: L(T`\(1 + 2\sqrt{2/${n - 1}} \approx ${tex(ans, 3)}\). Werte von \(D\) darüber sprechen gegen eine konstante Poisson-Rate.`,
        T`\(1 + 2\sqrt{2/${n - 1}} \approx ${tex(ans, 3)}\). Values of \(D\) above it speak against a constant Poisson rate.`),
      mistakes: [{ value: 1 + 2 * (2 / (n - 1)), message: L('Die Wurzel aus der Varianz ist die Standardabweichung.', 'The standard deviation is the square root of the variance.') }]
    };
  }

  // ---------- Shared drawing ----------

  function drawDiagnostics(el, times, horizon, width, opts) {
    const d = diagnostics(times, horizon, width);
    const o = opts || {};
    const countsBox = h('div', { class: 'chart-wrap' });
    el.appendChild(h('div', { class: 'chart-title' }, L('Anzahl pro Fenster im Zeitverlauf', 'Count per window over time')));
    el.appendChild(countsBox);
    const cMax = Math.max(4, ...d.counts) * 1.1;
    SL.Chart(countsBox, { x: [0, horizon], y: [0, cMax], height: 180, xLabel: L('Zeit in Minuten', 'Time in minutes'), yLabel: L('Anzahl', 'Count') })
      .bars(d.counts.map((c, i) => ({ x: (i + 0.5) * width, y: c })), { cls: 'c-emp', width: width * 0.85 })
      .hline(d.mean, { cls: 'c-theory', label: L('Mittelwert', 'Mean') });
    if (o.countsOnly) return d;

    const grid = h('div', { class: 'two-col' });
    el.appendChild(grid);
    const left = h('div');
    const right = h('div');
    grid.append(left, right);
    left.appendChild(h('div', { class: 'chart-title' }, L('Fensterzählungen vs. Poisson', 'Window counts vs. Poisson')));
    const maxK = Math.max(6, Math.ceil(d.mean + 5 * Math.sqrt(d.mean) + 2), ...d.counts);
    const tallied = S.tally(d.counts, maxK);
    const emp = tallied.counts.map((c, k) => ({ x: k, y: c / d.counts.length }));
    const theo = tallied.counts.map((_, k) => [k, S.poissonPmf(k, d.mean)]);
    const yMax = Math.max(...emp.map((e) => e.y), ...theo.map((x) => x[1])) * 1.15;
    SL.Chart(left, { x: [-0.7, maxK + 0.7], y: [0, yMax], height: 200, integerX: true, xLabel: L('Anzahl pro Fenster', 'Count per window'), yFormat: (v) => pct(v, 0) })
      .bars(emp, { cls: 'c-emp', width: 0.7 })
      .dots(theo, { cls: 'c-theory', r: 3 });

    right.appendChild(h('div', { class: 'chart-title' }, L('Abstände vs. Exponentialverteilung', 'Gaps vs. exponential distribution')));
    const meanGap = S.mean(d.gaps);
    const hi = 5 * meanGap;
    const hist = S.histogram(d.gaps, 0, hi, 25);
    const dens = hist.counts.map((c) => c / (d.gaps.length * hist.width));
    const curve = Array.from({ length: 101 }, (_, i) => [hi * i / 100, Math.exp(-hi * i / 100 / meanGap) / meanGap]);
    SL.Chart(right, { x: [0, hi], y: [0, Math.max(...dens, 1 / meanGap) * 1.1], height: 200, xLabel: L('Abstand in Minuten', 'Gap in minutes') })
      .hist(hist.edges, dens, { cls: 'c-emp' })
      .line(curve, { cls: 'c-theory' });
    el.appendChild(SL.ui.legend([{ cls: 'c-emp', label: L('Daten', 'Data') }, { cls: 'c-theory', label: L('Poisson-Referenz mit gleicher Rate', 'Poisson reference with the same rate') }]));
    return d;
  }

  function verdict(value, lo, hi) {
    if (value < lo) return '<span style="color:var(--warn)">' + L('zu klein', 'too small') + '</span>';
    if (value > hi) return '<span style="color:var(--warn)">' + L('zu groß', 'too large') + '</span>';
    return '<span style="color:var(--ok)">' + L('im Poisson-Bereich', 'within the Poisson range') + '</span>';
  }

  function diagnosticsTable(d) {
    return SL.ui.statTable([L('Kennzahl', 'Statistic'), L('Wert', 'Value'), L('Poisson-Bereich', 'Poisson range'), L('Urteil', 'Verdict')], [
      [L('Dispersionsindex D der Fensterzählungen', 'Index of dispersion D of the window counts'), num(d.D, 2), num(1 - d.dBand, 2) + ' – ' + num(1 + d.dBand, 2), verdict(d.D, 1 - d.dBand, 1 + d.dBand)],
      [L('Variationskoeffizient der Abstände', 'Coefficient of variation of the gaps'), num(d.cv, 2), num(1 - d.gBand, 2) + ' – ' + num(1 + d.gBand, 2), verdict(d.cv, 1 - d.gBand, 1 + d.gBand)],
      [L('Autokorrelation aufeinanderfolgender Abstände', 'Autocorrelation of successive gaps'), num(d.rho, 2), num(-d.gBand, 2) + ' – ' + num(d.gBand, 2), verdict(d.rho, -d.gBand, d.gBand)]
    ]);
  }

  // ---------- Python lab ----------

  const LAB_CODE_DE = [
    'import numpy as np',
    '',
    'rng = np.random.default_rng(4)',
    'H, lam = 120.0, 2.0                    # Minuten, mittlere Rate pro Minute',
    '',
    'def poisson(rng):',
    '    return np.cumsum(rng.exponential(1 / lam, int(3 * lam * H)))',
    '',
    'def regular(rng, shape=4):',
    '    return np.cumsum(rng.gamma(shape, 1 / (shape * lam), int(3 * lam * H)))',
    '',
    'def seasonal(rng, amp=0.8, period=60.0):',
    '    # Ausdünnung eines Prozesses mit Maximalrate (Lewis–Shedler)',
    '    lam_max = lam * (1 + amp)',
    '    t = np.cumsum(rng.exponential(1 / lam_max, int(3 * lam_max * H)))',
    '    keep = rng.uniform(0, lam_max, t.size) < lam * (1 + amp * np.sin(2 * np.pi * t / period))',
    '    return t[keep]',
    '',
    'def diagnose(times, width=1.0):',
    '    times = times[times < H]',
    '    n = int(H / width)',
    '    counts = np.bincount((times // width).astype(int), minlength=n)[:n]',
    '    gaps = np.diff(times)',
    '    m = gaps.size',
    '    D = counts.var(ddof=1) / counts.mean()',
    '    cv = gaps.std(ddof=1) / gaps.mean()',
    '    rho = np.corrcoef(gaps[:-1], gaps[1:])[0, 1]',
    '    print(f"D = {D:.2f} (Poisson: 1 ± {2 * np.sqrt(2 / (n - 1)):.2f}), "',
    '          f"CV = {cv:.2f} (1 ± {2 / np.sqrt(m):.2f}), rho1 = {rho:.2f} (0 ± {2 / np.sqrt(m):.2f})")',
    '',
    'for name, gen in [("Poisson", poisson), ("Regelmäßig", regular), ("Tagesmuster", seasonal)]:',
    '    print(f"{name:<12}", end=" ")',
    '    diagnose(gen(rng))'
  ].join('\n');

  const LAB_CODE_EN = [
    'import numpy as np',
    '',
    'rng = np.random.default_rng(4)',
    'H, lam = 120.0, 2.0                    # minutes, mean rate per minute',
    '',
    'def poisson(rng):',
    '    return np.cumsum(rng.exponential(1 / lam, int(3 * lam * H)))',
    '',
    'def regular(rng, shape=4):',
    '    return np.cumsum(rng.gamma(shape, 1 / (shape * lam), int(3 * lam * H)))',
    '',
    'def seasonal(rng, amp=0.8, period=60.0):',
    '    # thinning of a process with maximum rate (Lewis–Shedler)',
    '    lam_max = lam * (1 + amp)',
    '    t = np.cumsum(rng.exponential(1 / lam_max, int(3 * lam_max * H)))',
    '    keep = rng.uniform(0, lam_max, t.size) < lam * (1 + amp * np.sin(2 * np.pi * t / period))',
    '    return t[keep]',
    '',
    'def diagnose(times, width=1.0):',
    '    times = times[times < H]',
    '    n = int(H / width)',
    '    counts = np.bincount((times // width).astype(int), minlength=n)[:n]',
    '    gaps = np.diff(times)',
    '    m = gaps.size',
    '    D = counts.var(ddof=1) / counts.mean()',
    '    cv = gaps.std(ddof=1) / gaps.mean()',
    '    rho = np.corrcoef(gaps[:-1], gaps[1:])[0, 1]',
    '    print(f"D = {D:.2f} (Poisson: 1 ± {2 * np.sqrt(2 / (n - 1)):.2f}), "',
    '          f"CV = {cv:.2f} (1 ± {2 / np.sqrt(m):.2f}), rho1 = {rho:.2f} (0 ± {2 / np.sqrt(m):.2f})")',
    '',
    'for name, gen in [("Poisson", poisson), ("Regular", regular), ("Intraday", seasonal)]:',
    '    print(f"{name:<12}", end=" ")',
    '    diagnose(gen(rng))'
  ].join('\n');

  // ---------- Lesson ----------

  SL.registerLesson({
    id: 'poisson-pruefen',
    module: 'poisson',
    order: 5,
    title: L('Ist es überhaupt Poisson?', 'Is it Poisson at all?'),
    summary: L('Echte Order-Ankünfte bündeln sich, folgen Tagesmustern und reagieren auf den Markt. Mit drei Kennzahlen prüfst du, ob das Poisson-Modell trägt.',
      'Real order arrivals cluster, follow intraday patterns and react to the market. With three statistics you check whether the Poisson model holds up.'),
    objectives: [
      L('Die Fingerabdrücke des Poisson-Prozesses kennen: D ≈ 1, CV ≈ 1, keine Autokorrelation.', 'Know the fingerprints of the Poisson process: D ≈ 1, CV ≈ 1, no autocorrelation.'),
      L('Überdispersion mit dem Satz von der totalen Varianz erklären.', 'Explain overdispersion with the law of total variance.'),
      L('Gebündelte, zeitabhängige und regelmäßige Ankünfte an Kennzahlen und Bildern unterscheiden.', 'Tell clustered, time-varying and regular arrivals apart from statistics and pictures.'),
      L('Mindestens zwei Gründe nennen, warum Order-Ankünfte nicht Poisson sind.', 'Name at least two reasons why order arrivals are not Poisson.')
    ],
    reading: [
      { pdf: 'poissonII', note: L('Wiederholung der definierenden Eigenschaften', 'Recap of the defining properties') },
      { pdf: 'grinstead', note: L('Abschnitt 6.2: Varianz; Kapitel 9 für Normalapproximationen', 'Section 6.2: variance; Chapter 9 for normal approximations') }
    ],

    predict: {
      prompt: L('<p>Unten siehst du drei Folgen von Order-Ankünften über 10 Minuten, alle mit etwa derselben mittleren Rate. <strong>Genau eine</strong> stammt aus einem Poisson-Prozess. Welche?</p>',
        '<p>Below are three sequences of order arrivals over 10 minutes, all with roughly the same mean rate. <strong>Exactly one</strong> comes from a Poisson process. Which one?</p>'),
      kind: 'choice',
      render(el) {
        const rng = SL.random.createRng(PREDICT_SEED);
        const rows = [
          { times: simulate('hawkes', rng, 3, 10), label: L('Folge A', 'Sequence A'), cls: 'c-emp' },
          { times: simulate('regular', rng, 3, 10), label: L('Folge B', 'Sequence B'), cls: 'c-emp' },
          { times: simulate('poisson', rng, 3, 10), label: L('Folge C', 'Sequence C'), cls: 'c-emp' }
        ];
        SL.timeline(el, rows, 10, { xLabel: L('Zeit in Minuten', 'Time in minutes'), rowHeight: 44 });
      },
      options: [
        { value: 'A', label: L('Folge A', 'Sequence A') },
        { value: 'B', label: L('Folge B', 'Sequence B') },
        { value: 'C', label: L('Folge C', 'Sequence C') }
      ],
      feedback(v) {
        const texts = {
          A: L('Nicht ganz. A ist zu stark gebündelt: Es ist ein selbsterregender (Hawkes-)Prozess, in dem jede Ankunft weitere nach sich zieht.',
            'Not quite. A is too clustered: it is a self-exciting (Hawkes) process in which every arrival triggers further ones.'),
          B: L('Damit bist du in guter Gesellschaft – die meisten wählen B, weil die Punkte „schön zufällig“ verteilt wirken. Gerade diese Gleichmäßigkeit verrät aber, dass B kein Poisson-Prozess ist: B hat Gamma-verteilte Abstände, die regelmäßiger sind als exponentielle.',
            'You are in good company – most people choose B because the points look “nicely random”. But precisely this evenness gives away that B is not a Poisson process: B has gamma-distributed gaps, which are more regular than exponential ones.'),
          C: L('Richtig. C ist Poisson – mit Klumpen und Lücken, denn die gehören zum reinen Zufall.',
            'Correct. C is Poisson – with clumps and gaps, because they are part of pure chance.')
        };
        return L('<p>' + texts[v] + ' Die Auflösung: A ist gebündelt (Hawkes), B regelmäßig (Gamma-Abstände), C Poisson.</p><p>Echter Zufall wirkt auf Menschen oft „zu klumpig“. Mit bloßem Auge ist die Entscheidung schwer – deshalb brauchst du Kennzahlen.</p>',
          '<p>' + texts[v] + ' The answer: A is clustered (Hawkes), B regular (gamma gaps), C Poisson.</p><p>To people, genuine randomness often looks “too clumpy”. By eye the decision is hard – that is why you need statistics.</p>');
      }
    },

    experiment: {
      intro: L('<p>Erzeuge Daten aus vier Modellen mit derselben mittleren Rate und vergleiche die Diagnosen. Achte darauf, wie der Dispersionsindex von der Fensterlänge abhängt.</p>',
        '<p>Generate data from four models with the same mean rate and compare the diagnostics. Watch how the index of dispersion depends on the window length.</p>'),
      render(el, ctx) {
        let model = 'poisson';
        let width = 1;
        let times = null;
        const rate = 2;
        const horizon = 120;
        const modelS = SL.ui.segmented({
          label: L('Modell', 'Model'),
          value: model,
          options: Object.keys(MODELS).map((k) => ({ value: k, label: MODELS[k].label })),
          onChange: (v) => { model = v; generate(); }
        });
        const widthS = SL.ui.segmented({
          label: L('Fensterlänge für die Zählungen', 'Window length for the counts'),
          value: width,
          options: [0.5, 1, 2, 5].map((w) => ({ value: w, label: num(w, 1) + ' min' })),
          onChange: (v) => { width = v; draw(); }
        });
        const out = h('div');
        el.appendChild(h('div', { class: 'controls' }, modelS.el, widthS.el));
        el.appendChild(h('div', { class: 'actions' }, SL.ui.button(L('Neue Daten erzeugen', 'Generate new data'), () => generate(), 'btn-primary'),
          h('span', { class: 'muted small' }, L('Mittlere Rate 2 pro Minute, 120 Minuten Beobachtung.', 'Mean rate 2 per minute, 120 minutes of observation.'))));
        el.appendChild(out);

        function generate() {
          times = simulate(model, SL.random.createRng(), rate, horizon);
          ctx.markRun();
          draw();
        }

        function draw() {
          clear(out);
          if (!times) {
            out.appendChild(h('p', { class: 'muted' }, L('Noch keine Daten – wähle ein Modell und erzeuge Daten.', 'No data yet – choose a model and generate data.')));
            return;
          }
          out.appendChild(h('div', { class: 'chart-title' }, L('Die ersten 30 Minuten', 'The first 30 minutes')));
          const tl = h('div', { class: 'chart-wrap' });
          out.appendChild(tl);
          SL.timeline(tl, [{ times: times.filter((t) => t < 30), label: MODELS[model].label.split(' ')[0], cls: 'c-emp' }], 30, { xLabel: L('Zeit in Minuten', 'Time in minutes'), labelWidth: 100 });
          const d = drawDiagnostics(out, times, horizon, width);
          out.appendChild(h('div', { class: 'table-scroll' }, diagnosticsTable(d)));
          out.appendChild(h('p', { class: 'muted small' }, times.length + L(' Ankünfte. Poisson-Bereiche: ±2 Standardabweichungen unter dem Poisson-Modell.', ' arrivals. Poisson ranges: ±2 standard deviations under the Poisson model.')));
          typeset(out);
        }
        draw();
      }
    },

    explain: {
      selfPrompt: L('<p>Welche Kennzahl reagiert auf welche Abweichung vom Poisson-Modell? Erkläre insbesondere, warum eine schwankende Rate den Dispersionsindex über 1 treibt. Nenne außerdem zwei Gründe, warum echte Order-Ankünfte nicht Poisson sind.</p>',
        '<p>Which statistic reacts to which departure from the Poisson model? In particular, explain why a fluctuating rate pushes the index of dispersion above 1. Also name two reasons why real order arrivals are not Poisson.</p>'),
      html: L(T`
<h3>Die Fingerabdrücke des Poisson-Prozesses</h3>
<ul>
  <li><strong>Zählungen:</strong> Anzahlen in disjunkten Fenstern sind unabhängig und Poisson-verteilt, also \(D = \operatorname{Var}/\text{Mittelwert} \approx 1\) – für <em>jede</em> Fensterlänge.</li>
  <li><strong>Abstände:</strong> u.i.v. exponentialverteilt, also Variationskoeffizient \(\mathrm{CV} = \sigma/\mu = 1\) und keine Korrelation zwischen aufeinanderfolgenden Abständen.</li>
  <li><strong>Zeitverlauf:</strong> Die Rate ist konstant; die Zählungen schwanken ohne Muster um den Mittelwert.</li>
</ul>
<p>Auch echte Poisson-Daten weichen zufällig ab. Grobe Bereiche für „±2 Standardabweichungen“: \(D \approx 1 \pm 2\sqrt{2/(n-1)}\) bei \(n\) Fenstern, \(\mathrm{CV} \approx 1 \pm 2/\sqrt{m}\) und Autokorrelation \(\approx 0 \pm 2/\sqrt{m}\) bei \(m\) Abständen.</p>

<h3>Warum schwankende Raten Überdispersion erzeugen</h3>
<p>Ist die Rate innerhalb eines Fensters konstant, aber von Fenster zu Fenster zufällig (\(\Lambda\)), so gilt in einem Fenster der Länge \(w\) nach dem Satz von der totalen Varianz</p>
\[\operatorname{Var}(N) = E[\operatorname{Var}(N\mid\Lambda)] + \operatorname{Var}(E[N\mid\Lambda]) = E[\Lambda]\,w + \operatorname{Var}(\Lambda)\,w^2,\]
\[D = 1 + w\,\frac{\operatorname{Var}(\Lambda)}{E[\Lambda]} > 1.\]
<p>In diesem Modell wächst die Überdispersion mit der Fensterlänge. Bei Tagesmustern und Bündelung hängt \(D\) ebenfalls von der Fensterlänge ab, aber nicht unbedingt so einfach: Umfassen die Fenster jeweils eine ganze Periode eines festen Tagesmusters, haben alle Fenster wieder denselben Erwartungswert – das Muster verschwindet dann aus \(D\). Prüfe deshalb mehrere Fensterlängen und schau dir immer auch den Zeitverlauf an.</p>

<div class="definition">
  <div class="box-title">Diagnose-Tabelle</div>
  <ul>
    <li><strong>Gebündelt (Hawkes):</strong> \(D > 1\), \(\mathrm{CV} > 1\), Autokorrelation \(> 0\); zufällige Spitzen im Zeitverlauf.</li>
    <li><strong>Zeitabhängige Rate:</strong> \(D > 1\) bei Fenstern, die deutlich kürzer als das Muster sind; systematische Welle im Zeitverlauf; Abstände leicht überstreut.</li>
    <li><strong>Regelmäßig:</strong> \(D < 1\), \(\mathrm{CV} < 1\) – regelmäßiger als ein homogener Poisson-Prozess, aber trotzdem zufällig.</li>
  </ul>
</div>
<p>Wichtig: Diagnosen können das Poisson-Modell nur <em>verwerfen</em>, nie beweisen. Wer viele Kennzahlen prüft, sieht auch bei echten Poisson-Daten gelegentlich einen Ausreißer.</p>

<h3>Warum Order-Ankünfte selten Poisson sind</h3>
<ol>
  <li><strong>Tageszeitmuster:</strong> Hohe Aktivität zur Eröffnung und zum Schluss, Flaute über Mittag – die Rate ist nicht konstant.</li>
  <li><strong>Selbsterregung:</strong> Algorithmen reagieren aufeinander, große Orders werden in viele kleine zerlegt, eine Order zieht weitere nach sich.</li>
  <li><strong>Zustandsabhängigkeit:</strong> Die Rate hängt von Spread, Queue-Größe, Volatilität und jüngsten Preisbewegungen ab.</li>
  <li><strong>Nachrichten und Regimewechsel:</strong> Ereignisse verschieben die Rate sprunghaft.</li>
  <li><strong>Mikrostruktur der Messung:</strong> Zeitstempel-Auflösung, Batch-Verarbeitung und Latenz erzeugen gleichzeitige oder künstlich regelmäßige Ankünfte.</li>
</ol>
<div class="bridge">
  <div class="box-title">Brücke zum Market Making</div>
  <p>Die Erweiterungen sind direkte Nachfolger des Poisson-Prozesses: inhomogene Poisson-Prozesse mit \(\lambda(t)\) für Tagesmuster, Cox-Prozesse mit zufälliger Rate und Hawkes-Prozesse für Selbsterregung. Sie sind Standardwerkzeuge für Orderflow-Modelle. Für die eigene Forschung bleibt die Reihenfolge: zuerst das Poisson-Modell als Referenz, dann mit diesen Diagnosen zeigen, wo und wie stark es versagt.</p>
</div>`, T`
<h3>The fingerprints of the Poisson process</h3>
<ul>
  <li><strong>Counts:</strong> counts in disjoint windows are independent and Poisson distributed, so \(D = \operatorname{Var}/\text{mean} \approx 1\) – for <em>every</em> window length.</li>
  <li><strong>Gaps:</strong> i.i.d. exponential, so the coefficient of variation is \(\mathrm{CV} = \sigma/\mu = 1\) and successive gaps are uncorrelated.</li>
  <li><strong>Over time:</strong> the rate is constant; the counts fluctuate around the mean without a pattern.</li>
</ul>
<p>Genuine Poisson data deviate by chance as well. Rough ranges for “±2 standard deviations”: \(D \approx 1 \pm 2\sqrt{2/(n-1)}\) for \(n\) windows, \(\mathrm{CV} \approx 1 \pm 2/\sqrt{m}\) and autocorrelation \(\approx 0 \pm 2/\sqrt{m}\) for \(m\) gaps.</p>

<h3>Why fluctuating rates create overdispersion</h3>
<p>If the rate is constant within a window but random from window to window (\(\Lambda\)), the law of total variance gives, for a window of length \(w\),</p>
\[\operatorname{Var}(N) = E[\operatorname{Var}(N\mid\Lambda)] + \operatorname{Var}(E[N\mid\Lambda]) = E[\Lambda]\,w + \operatorname{Var}(\Lambda)\,w^2,\]
\[D = 1 + w\,\frac{\operatorname{Var}(\Lambda)}{E[\Lambda]} > 1.\]
<p>In this model the overdispersion grows with the window length. With intraday patterns and clustering, \(D\) also depends on the window length, but not necessarily in such a simple way: if every window covers a whole period of a fixed intraday pattern, all windows have the same expected count again – and the pattern disappears from \(D\). So check several window lengths and always look at the counts over time as well.</p>

<div class="definition">
  <div class="box-title">Diagnosis table</div>
  <ul>
    <li><strong>Clustered (Hawkes):</strong> \(D > 1\), \(\mathrm{CV} > 1\), autocorrelation \(> 0\); random spikes over time.</li>
    <li><strong>Time-varying rate:</strong> \(D > 1\) for windows much shorter than the pattern; a systematic wave over time; gaps slightly overdispersed.</li>
    <li><strong>Regular:</strong> \(D < 1\), \(\mathrm{CV} < 1\) – more regular than a homogeneous Poisson process, but random nonetheless.</li>
  </ul>
</div>
<p>Important: diagnostics can only <em>reject</em> the Poisson model, never prove it. If you check many statistics, even genuine Poisson data occasionally produce an outlier.</p>

<h3>Why order arrivals are rarely Poisson</h3>
<ol>
  <li><strong>Intraday patterns:</strong> high activity at the open and the close, a lull around midday – the rate is not constant.</li>
  <li><strong>Self-excitation:</strong> algorithms react to each other, large orders are split into many small ones, one order triggers others.</li>
  <li><strong>State dependence:</strong> the rate depends on the spread, queue size, volatility and recent price moves.</li>
  <li><strong>News and regime changes:</strong> events shift the rate abruptly.</li>
  <li><strong>Measurement microstructure:</strong> timestamp resolution, batch processing and latency create simultaneous or artificially regular arrivals.</li>
</ol>
<div class="bridge">
  <div class="box-title">Bridge to market making</div>
  <p>The extensions are direct descendants of the Poisson process: inhomogeneous Poisson processes with \(\lambda(t)\) for intraday patterns, Cox processes with a random rate, and Hawkes processes for self-excitation. They are standard tools for order-flow models. For your own research the order stays the same: first the Poisson model as the reference, then use these diagnostics to show where and how strongly it fails.</p>
</div>`)
    },

    calculate: {
      required: 3,
      generators: [dispersionFromCounts, coefficientOfVariation, mixtureDispersion, inhomogeneous, band]
    },

    apply: {
      build(rng) {
        const model = rng.pick(Object.keys(MODELS));
        const rate = 3;
        const horizon = 60;
        // Redraw until the sample shows its model's fingerprint, so the evidence decides the answer.
        let times;
        let d;
        for (let attempt = 0; attempt < 200; attempt += 1) {
          times = simulate(model, rng, rate, horizon);
          d = diagnostics(times, horizon, 1);
          if (showsFingerprint(model, d, horizon)) break;
        }
        const secs = times.map((t) => (t * 60).toFixed(1)).join(', ');
        const countsCsv = d.counts.join(', ');
        return {
          intro: L('<p><strong>Szenario.</strong> Ein Kollege hat eine Stunde Marktorder-Ankünfte aufgezeichnet und will sein Market-Making-Modell mit konstanter Poisson-Rate kalibrieren. Prüfe, ob das trägt. Unten findest du die Ankunftszeiten (Sekunden) und die Zählungen pro Minute. Rechne am besten in Python.</p>',
            '<p><strong>Scenario.</strong> A colleague has recorded one hour of market-order arrivals and wants to calibrate a market-making model with a constant Poisson rate. Check whether that holds up. Below are the arrival times (in seconds) and the counts per minute. Ideally, do the calculations in Python.</p>'),
          render(el) {
            drawDiagnostics(el, times, horizon, 1, { countsOnly: true });
            el.appendChild(h('div', { class: 'code-head' }, h('span', { class: 'muted small' }, L('Anzahl pro Minute (60 Werte)', 'Count per minute (60 values)')), SL.ui.copyButton(countsCsv, L('Zählungen kopieren', 'Copy counts'))));
            el.appendChild(h('div', { class: 'data-block' }, countsCsv));
            el.appendChild(h('div', { class: 'code-head' }, h('span', { class: 'muted small' }, L('Ankunftszeiten in Sekunden (' + times.length + ' Werte)', 'Arrival times in seconds (' + times.length + ' values)')), SL.ui.copyButton(secs, L('Zeiten kopieren', 'Copy times'))));
            el.appendChild(h('div', { class: 'data-block' }, secs));
          },
          tasks: [
            {
              prompt: L('<p>Wie viele Orders kommen im Mittel pro Minute?</p>', '<p>How many orders arrive per minute on average?</p>'),
              answer: d.mean,
              tol: { rel: 0.003, abs: 0.002 },
              percentHint: false,
              hints: [L('Mittelwert der 60 Minutenzählungen (oder Gesamtzahl / 60).', 'Mean of the 60 minute counts (or the total / 60).')],
              solution: T`\(\bar x = ${times.length}/60 \approx ${tex(d.mean, 4)}\).`
            },
            {
              prompt: L(T`<p>Berechne den Dispersionsindex \(D = s^2/\bar x\) der Minutenzählungen (Stichprobenvarianz mit \(n-1\)).</p>`,
                T`<p>Compute the index of dispersion \(D = s^2/\bar x\) of the minute counts (sample variance with \(n-1\)).</p>`),
              answer: d.D,
              tol: { rel: 0.02, abs: 0.01 },
              percentHint: false,
              hints: ['In Python: c.var(ddof=1) / c.mean().'],
              solution: L(T`\(s^2 \approx ${tex(S.variance(d.counts), 4)}\), \(D \approx ${tex(d.D, 3)}\). Poisson-Bereich bei 60 Fenstern: \(1 \pm 2\sqrt{2/59} = [${tex(1 - d.dBand, 2)};\ ${tex(1 + d.dBand, 2)}]\).`,
                T`\(s^2 \approx ${tex(S.variance(d.counts), 4)}\), \(D \approx ${tex(d.D, 3)}\). Poisson range for 60 windows: \(1 \pm 2\sqrt{2/59} = [${tex(1 - d.dBand, 2)},\ ${tex(1 + d.dBand, 2)}]\).`)
            },
            {
              prompt: L('<p>Berechne den Variationskoeffizienten der Abstände zwischen aufeinanderfolgenden Ankünften (ohne die Zeit bis zur ersten Ankunft; Standardabweichung mit n − 1).</p>',
                '<p>Compute the coefficient of variation of the gaps between successive arrivals (leaving out the time to the first arrival; standard deviation with n − 1).</p>'),
              answer: d.cv,
              tol: { rel: 0.02, abs: 0.01 },
              percentHint: false,
              hints: ['In Python: g = np.diff(t); g.std(ddof=1) / g.mean().'],
              solution: L(T`\(\mathrm{CV} \approx ${tex(d.cv, 3)}\). Poisson-Bereich bei ${d.gaps.length} Abständen: \(1 \pm ${tex(d.gBand, 2)}\). Die Autokorrelation aufeinanderfolgender Abstände beträgt übrigens \(${tex(d.rho, 2)}\).`,
                T`\(\mathrm{CV} \approx ${tex(d.cv, 3)}\). Poisson range for ${d.gaps.length} gaps: \(1 \pm ${tex(d.gBand, 2)}\). Incidentally, the autocorrelation of successive gaps is \(${tex(d.rho, 2)}\).`)
            },
            {
              type: 'choice',
              prompt: L('<p>Welches Modell passt am besten zu deinen Kennzahlen <em>und</em> zum Zeitverlauf der Zählungen?</p>',
                '<p>Which model best fits your statistics <em>and</em> the counts over time?</p>'),
              answer: model,
              options: [
                { value: 'poisson', label: L('Poisson mit konstanter Rate', 'Poisson with a constant rate'), why: L('Poisson hätte D ≈ 1 und CV ≈ 1 – passen deine Kennzahlen dazu?', 'Poisson would have D ≈ 1 and CV ≈ 1 – do your statistics match that?') },
                { value: 'hawkes', label: L('Gebündelt (selbsterregend)', 'Clustered (self-exciting)'), why: L('Gebündelte Daten zeigen D > 1, CV > 1 und unregelmäßige Spitzen ohne Muster – passt das?', 'Clustered data show D > 1, CV > 1 and irregular spikes without a pattern – does that match?') },
                { value: 'season', label: L('Zeitabhängige Rate (Tagesmuster)', 'Time-varying rate (intraday pattern)'), why: L('Eine zeitabhängige Rate zeigt eine systematische Welle in den Minutenzählungen – ist eine zu sehen?', 'A time-varying rate shows a systematic wave in the minute counts – can you see one?') },
                { value: 'regular', label: L('Regelmäßiger als Poisson', 'More regular than Poisson'), why: L('Regelmäßige Daten haben D < 1 und CV < 1 – passt das?', 'Regular data have D < 1 and CV < 1 – does that match?') }
              ],
              hints: [L('Vergleiche D und CV mit ihren Poisson-Bereichen. Bei D > 1: Siehst du eine Welle (Tagesmuster) oder zufällige Spitzen (Bündelung)?',
                'Compare D and CV with their Poisson ranges. If D > 1: do you see a wave (intraday pattern) or random spikes (clustering)?')],
              solution: L('Erzeugt wurden die Daten mit dem Modell <strong>', 'The data were generated with the model <strong>') + MODELS[model].label + '</strong>. D = ' + num(d.D, 2) + ', CV = ' + num(d.cv, 2) + L(', Autokorrelation = ', ', autocorrelation = ') + num(d.rho, 2) + '.'
            }
          ]
        };
      },
      lab: {
        title: L('Diagnose-Werkzeug für Ankunftsdaten', 'Diagnostic tool for arrival data'),
        text: L('<p>Eine kleine Funktion, die du später auf echte Order-Daten anwenden kannst: Dispersionsindex, Variationskoeffizient und Autokorrelation samt Poisson-Bereichen. Ein Hawkes-Simulator fehlt hier bewusst – als Erweiterung kannst du den Ogata-Algorithmus selbst implementieren. Ändere auch den Seed: Bei drei Kennzahlen mit ±2-Standardabweichungs-Bereichen fällt echtes Poisson gelegentlich knapp durch.</p>',
          '<p>A small function you can later apply to real order data: index of dispersion, coefficient of variation and autocorrelation, each with its Poisson range. A Hawkes simulator is deliberately left out – as an extension, implement Ogata’s algorithm yourself. Also change the seed: with three statistics and ±2-standard-deviation ranges, genuine Poisson data occasionally fail narrowly.</p>'),
        code: L(LAB_CODE_DE, LAB_CODE_EN)
      },
      reflection: {
        random: L('Die Ankunftszeitpunkte der Orders – und, falls das Modell nicht stimmt, möglicherweise auch die Rate selbst (Tagesmuster, Regime, Selbsterregung).',
          'The arrival times of the orders – and, if the model is wrong, possibly the rate itself (intraday patterns, regimes, self-excitation).'),
        info: L('Eine Stunde historischer Daten. Für die Kalibrierung zählt, ob diese Stunde für die Handelszeit repräsentativ ist, in der das Modell eingesetzt wird.',
          'One hour of historical data. For calibration it matters whether this hour is representative of the trading time in which the model will be used.'),
        assumptions: L('Konstante Rate, unabhängige Zuwächse und exponentielle Abstände. Die Diagnosen selbst setzen voraus, dass die Fensterlänge sinnvoll gewählt ist und genug Daten vorliegen.',
          'Constant rate, independent increments and exponential gaps. The diagnostics themselves assume a sensibly chosen window length and enough data.'),
        falsify: L('D deutlich über (oder unter) 1, CV deutlich ≠ 1, positive Autokorrelation der Abstände, eine sichtbare Welle oder Spitzen in den Zählungen – oder Diagnosen, die sich stark mit der Fensterlänge ändern. Inhaltliche Gründe: Tageszeitmuster, Selbsterregung, Zustandsabhängigkeit, News, Messartefakte.',
          'D clearly above (or below) 1, CV clearly ≠ 1, positive autocorrelation of the gaps, a visible wave or spikes in the counts – or diagnostics that change strongly with the window length. Substantive reasons: intraday patterns, self-excitation, state dependence, news, measurement artefacts.')
      }
    }
  });
})(window.SL = window.SL || {});
