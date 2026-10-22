/* Seeded random numbers and arrival-process simulators. */
(function (SL) {
  'use strict';

  // Mulberry32: small, fast and good enough for teaching simulations.
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function newSeed() {
    return Math.floor(Math.random() * 4294967296) >>> 0;
  }

  function createRng(seed) {
    const s = seed === undefined ? newSeed() : seed >>> 0;
    const uniform = mulberry32(s);
    let spareNormal = null;

    function knuthPoisson(mean) {
      const limit = Math.exp(-mean);
      let k = 0;
      let p = uniform();
      while (p > limit) {
        k += 1;
        p *= uniform();
      }
      return k;
    }

    const rng = {
      seed: s,
      uniform,
      between(a, b) { return a + (b - a) * uniform(); },
      int(lo, hi) { return lo + Math.floor(uniform() * (hi - lo + 1)); },
      pick(list) { return list[Math.floor(uniform() * list.length)]; },
      bernoulli(p) { return uniform() < p; },
      // 1 - U lies in (0, 1], so the logarithm is always finite.
      exponential(rate) { return -Math.log(1 - uniform()) / rate; },
      normal() {
        if (spareNormal !== null) {
          const z = spareNormal;
          spareNormal = null;
          return z;
        }
        const u = 1 - uniform();
        const v = uniform();
        const r = Math.sqrt(-2 * Math.log(u));
        spareNormal = r * Math.sin(2 * Math.PI * v);
        return r * Math.cos(2 * Math.PI * v);
      },
      // Marsaglia–Tsang; shape < 1 uses the standard boost.
      gamma(shape, rate) {
        if (shape < 1) {
          return rng.gamma(shape + 1, rate) * Math.pow(1 - uniform(), 1 / shape);
        }
        const d = shape - 1 / 3;
        const c = 1 / Math.sqrt(9 * d);
        for (;;) {
          const x = rng.normal();
          let v = 1 + c * x;
          if (v <= 0) continue;
          v = v * v * v;
          const u = 1 - uniform();
          if (Math.log(u) < 0.5 * x * x + d - d * v + d * Math.log(v)) {
            return (d * v) / rate;
          }
        }
      },
      // Sums of independent Poisson variables are Poisson, so large means
      // are split into chunks that Knuth's method handles accurately.
      poisson(mean) {
        let total = 0;
        let rest = mean;
        while (rest > 30) {
          total += knuthPoisson(30);
          rest -= 30;
        }
        return rest > 0 ? total + knuthPoisson(rest) : total;
      },
      shuffle(list) {
        const out = list.slice();
        for (let i = out.length - 1; i > 0; i -= 1) {
          const j = Math.floor(uniform() * (i + 1));
          const tmp = out[i];
          out[i] = out[j];
          out[j] = tmp;
        }
        return out;
      }
    };
    return rng;
  }

  // Homogeneous Poisson process built from i.i.d. exponential gaps.
  function poissonArrivals(rng, rate, horizon) {
    const times = [];
    let t = rng.exponential(rate);
    while (t < horizon) {
      times.push(t);
      t += rng.exponential(rate);
    }
    return times;
  }

  // Lewis–Shedler thinning for a time-varying rate bounded by rateMax.
  function inhomogeneousArrivals(rng, rateAt, rateMax, horizon) {
    const times = [];
    let t = 0;
    for (;;) {
      t += rng.exponential(rateMax);
      if (t >= horizon) return times;
      if (rng.uniform() * rateMax <= rateAt(t)) times.push(t);
    }
  }

  // Self-exciting (Hawkes) process with intensity
  // mu + sum_i branching * decay * exp(-decay * (t - t_i)), simulated by Ogata thinning.
  // Its long-run rate is mu / (1 - branching).
  function hawkesArrivals(rng, mu, branching, decay, horizon) {
    const times = [];
    let t = 0;
    let excitation = 0;
    for (;;) {
      const bound = mu + excitation;
      const wait = rng.exponential(bound);
      t += wait;
      if (t >= horizon) return times;
      excitation *= Math.exp(-decay * wait);
      if (rng.uniform() * bound <= mu + excitation) {
        times.push(t);
        excitation += branching * decay;
      }
    }
  }

  // Renewal process with Gamma(shape) gaps of mean 1 / rate; shape > 1 is more regular than Poisson.
  function gammaRenewalArrivals(rng, rate, shape, horizon) {
    const times = [];
    let t = rng.gamma(shape, shape * rate);
    while (t < horizon) {
      times.push(t);
      t += rng.gamma(shape, shape * rate);
    }
    return times;
  }

  SL.random = {
    createRng,
    newSeed,
    poissonArrivals,
    inhomogeneousArrivals,
    hawkesArrivals,
    gammaRenewalArrivals
  };
})(window.SL = window.SL || {});
