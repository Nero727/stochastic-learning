/* Descriptive statistics, distributions and interval estimates. */
(function (SL) {
  'use strict';

  function sum(xs) {
    let s = 0;
    for (let i = 0; i < xs.length; i += 1) s += xs[i];
    return s;
  }

  function mean(xs) {
    return xs.length ? sum(xs) / xs.length : NaN;
  }

  // Sample variance with the n - 1 denominator.
  function variance(xs) {
    if (xs.length < 2) return NaN;
    const m = mean(xs);
    let s = 0;
    for (let i = 0; i < xs.length; i += 1) s += (xs[i] - m) * (xs[i] - m);
    return s / (xs.length - 1);
  }

  function sd(xs) {
    return Math.sqrt(variance(xs));
  }

  function median(xs) {
    if (!xs.length) return NaN;
    const s = xs.slice().sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  function correlation(xs, ys) {
    const mx = mean(xs);
    const my = mean(ys);
    let sxy = 0;
    let sxx = 0;
    let syy = 0;
    for (let i = 0; i < xs.length; i += 1) {
      sxy += (xs[i] - mx) * (ys[i] - my);
      sxx += (xs[i] - mx) * (xs[i] - mx);
      syy += (ys[i] - my) * (ys[i] - my);
    }
    return sxy / Math.sqrt(sxx * syy);
  }

  function autocorrelation(xs, lag) {
    const l = lag || 1;
    return correlation(xs.slice(0, xs.length - l), xs.slice(l));
  }

  // Lanczos approximation, accurate to about 15 digits for x > 0.
  const LANCZOS = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
  ];

  function logGamma(x) {
    if (x < 0.5) {
      return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
    }
    const z = x - 1;
    let a = LANCZOS[0];
    const t = z + 7.5;
    for (let i = 1; i < 9; i += 1) a += LANCZOS[i] / (z + i);
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
  }

  const LOG_FACTORIALS = [0];
  for (let k = 1; k <= 200; k += 1) LOG_FACTORIALS[k] = LOG_FACTORIALS[k - 1] + Math.log(k);

  function logFactorial(k) {
    return k <= 200 ? LOG_FACTORIALS[k] : logGamma(k + 1);
  }

  function factorial(k) {
    return Math.round(Math.exp(logFactorial(k)));
  }

  function poissonPmf(k, m) {
    if (k < 0 || !Number.isInteger(k)) return 0;
    if (m === 0) return k === 0 ? 1 : 0;
    return Math.exp(-m + k * Math.log(m) - logFactorial(k));
  }

  function poissonCdf(k, m) {
    let s = 0;
    for (let i = 0; i <= k; i += 1) s += poissonPmf(i, m);
    return Math.min(1, s);
  }

  function binomialPmf(k, n, p) {
    if (k < 0 || k > n) return 0;
    if (p === 0) return k === 0 ? 1 : 0;
    if (p === 1) return k === n ? 1 : 0;
    const logChoose = logFactorial(n) - logFactorial(k) - logFactorial(n - k);
    return Math.exp(logChoose + k * Math.log(p) + (n - k) * Math.log(1 - p));
  }

  function expPdf(t, rate) {
    return t < 0 ? 0 : rate * Math.exp(-rate * t);
  }

  function expCdf(t, rate) {
    return t < 0 ? 0 : 1 - Math.exp(-rate * t);
  }

  // P(S_n <= t) for the n-th arrival time: at least n arrivals by time t.
  function erlangCdf(n, rate, t) {
    return 1 - poissonCdf(n - 1, rate * t);
  }

  // Acklam's rational approximation to the standard normal quantile.
  function normalQuantile(p) {
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
    const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    const lo = 0.02425;
    if (p < lo) {
      const q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (p > 1 - lo) return -normalQuantile(1 - p);
    const q = p - 0.5;
    const r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }

  // Quantile of Gamma(n, 1) for integer n, using P(Gamma(n,1) <= x) = P(Poisson(x) >= n).
  function erlangQuantile(p, n) {
    let lo = 0;
    let hi = n + 20 * Math.sqrt(n) + 50;
    for (let i = 0; i < 100; i += 1) {
      const mid = (lo + hi) / 2;
      if (erlangCdf(n, 1, mid) < p) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  // Confidence interval for a Poisson rate from `count` events in `horizon` time units.
  // method 'normal': estimate ± z·sqrt(count)/horizon; 'exact': Garwood interval.
  function poissonRateCI(count, horizon, level, method) {
    const alpha = 1 - level;
    if (method === 'exact') {
      const lo = count === 0 ? 0 : erlangQuantile(alpha / 2, count) / horizon;
      const hi = erlangQuantile(1 - alpha / 2, count + 1) / horizon;
      return { lo, hi };
    }
    const z = normalQuantile(1 - alpha / 2);
    const est = count / horizon;
    const half = z * Math.sqrt(count) / horizon;
    return { lo: Math.max(0, est - half), hi: est + half };
  }

  // Equal-width histogram; values outside [lo, hi) are counted separately.
  function histogram(values, lo, hi, bins) {
    const width = (hi - lo) / bins;
    const counts = new Array(bins).fill(0);
    let outside = 0;
    for (let i = 0; i < values.length; i += 1) {
      const b = Math.floor((values[i] - lo) / width);
      if (b >= 0 && b < bins) counts[b] += 1;
      else outside += 1;
    }
    const edges = [];
    for (let i = 0; i <= bins; i += 1) edges.push(lo + i * width);
    return { edges, counts, width, total: values.length, outside };
  }

  // Frequencies of the integers 0..maxK; larger values are pooled into `overflow`.
  function tally(values, maxK) {
    const counts = new Array(maxK + 1).fill(0);
    let overflow = 0;
    for (let i = 0; i < values.length; i += 1) {
      if (values[i] <= maxK) counts[values[i]] += 1;
      else overflow += 1;
    }
    return { counts, overflow };
  }

  // Number of arrivals in consecutive windows [i·width, (i+1)·width).
  function countsPerWindow(times, horizon, width) {
    const n = Math.floor(horizon / width + 1e-9);
    const counts = new Array(n).fill(0);
    for (let i = 0; i < times.length; i += 1) {
      const w = Math.floor(times[i] / width);
      if (w < n) counts[w] += 1;
    }
    return counts;
  }

  function gaps(times) {
    const out = [];
    for (let i = 1; i < times.length; i += 1) out.push(times[i] - times[i - 1]);
    return out;
  }

  function dispersionIndex(counts) {
    return variance(counts) / mean(counts);
  }

  SL.stats = {
    sum,
    mean,
    variance,
    sd,
    median,
    correlation,
    autocorrelation,
    logGamma,
    logFactorial,
    factorial,
    poissonPmf,
    poissonCdf,
    binomialPmf,
    expPdf,
    expCdf,
    erlangCdf,
    normalQuantile,
    erlangQuantile,
    poissonRateCI,
    histogram,
    tally,
    countsPerWindow,
    gaps,
    dispersionIndex
  };
})(window.SL = window.SL || {});
