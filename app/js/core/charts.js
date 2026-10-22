/* Minimal SVG charts; colours come from CSS classes so both themes work. */
(function (SL) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  let clipCounter = 0;

  function s(tag, attrs, text) {
    const el = document.createElementNS(NS, tag);
    for (const key of Object.keys(attrs || {})) {
      if (attrs[key] !== undefined && attrs[key] !== null) el.setAttribute(key, attrs[key]);
    }
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function niceStep(span, count) {
    const raw = span / Math.max(1, count);
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    const factor = norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10;
    return factor * mag;
  }

  function tickValues(lo, hi, count, integer) {
    let step = niceStep(hi - lo, count);
    if (integer) step = Math.max(1, Math.round(step));
    const out = [];
    const start = Math.ceil(lo / step - 1e-9) * step;
    for (let v = start; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    return { values: out, step };
  }

  function tickLabel(v, step) {
    const digits = Math.max(0, Math.min(6, -Math.floor(Math.log10(step) + 1e-9)));
    return SL.fmt.num(v, digits);
  }

  /*
   * opts: { x: [lo, hi], y: [lo, hi], width, height, xLabel, yLabel, xTicks, yTicks,
   *         integerX, xFormat, yFormat, grid, axes, title }
   */
  function Chart(container, opts) {
    // Draw at the container's real width so labels keep their size on phones.
    const measured = container.clientWidth;
    const width = opts.width || (measured > 0 ? Math.round(measured) : 640);
    const height = opts.height || 240;
    const m = Object.assign({
      top: 12,
      right: 14,
      bottom: opts.xLabel ? 44 : 26,
      left: opts.yLabel ? 62 : 46
    }, opts.margin);
    const [x0, x1] = opts.x;
    const [y0, y1] = opts.y;
    const plotW = width - m.left - m.right;
    const plotH = height - m.top - m.bottom;
    const px = (v) => m.left + ((v - x0) / (x1 - x0)) * plotW;
    const py = (v) => m.top + plotH - ((v - y0) / (y1 - y0)) * plotH;

    const svg = s('svg', {
      viewBox: `0 0 ${width} ${height}`,
      class: 'chart',
      role: 'img',
      'aria-label': opts.title || ''
    });
    const clipId = 'clip' + (clipCounter += 1);
    const defs = s('defs');
    const clip = s('clipPath', { id: clipId });
    clip.appendChild(s('rect', { x: m.left, y: m.top - 2, width: plotW, height: plotH + 2 }));
    defs.appendChild(clip);
    svg.appendChild(defs);

    const axes = s('g', { class: 'axes' });
    svg.appendChild(axes);
    const plot = s('g', { 'clip-path': `url(#${clipId})` });
    svg.appendChild(plot);
    const overlay = s('g');
    svg.appendChild(overlay);

    if (opts.axes !== false) {
      const xt = opts.xTicks
        ? { values: opts.xTicks, step: opts.xTicks.length > 1 ? opts.xTicks[1] - opts.xTicks[0] : 1 }
        : tickValues(x0, x1, Math.max(2, Math.round(plotW / 80)), opts.integerX);
      const yt = opts.yTicks
        ? { values: opts.yTicks, step: opts.yTicks.length > 1 ? opts.yTicks[1] - opts.yTicks[0] : 1 }
        : tickValues(y0, y1, Math.max(2, Math.round(plotH / 45)), false);
      const xf = opts.xFormat || ((v) => tickLabel(v, xt.step));
      const yf = opts.yFormat || ((v) => tickLabel(v, yt.step));

      if (opts.yAxis !== false) {
        for (const v of yt.values) {
          if (v < y0 || v > y1) continue;
          if (opts.grid !== false) axes.appendChild(s('line', { class: 'grid', x1: m.left, x2: m.left + plotW, y1: py(v), y2: py(v) }));
          axes.appendChild(s('text', { class: 'tick', x: m.left - 6, y: py(v), 'text-anchor': 'end', 'dominant-baseline': 'middle' }, yf(v)));
        }
      }
      for (const v of xt.values) {
        if (v < x0 || v > x1) continue;
        axes.appendChild(s('line', { class: 'tick-mark', x1: px(v), x2: px(v), y1: m.top + plotH, y2: m.top + plotH + 4 }));
        axes.appendChild(s('text', { class: 'tick', x: px(v), y: m.top + plotH + 16, 'text-anchor': 'middle' }, xf(v)));
      }
      axes.appendChild(s('line', { class: 'axis', x1: m.left, x2: m.left + plotW, y1: m.top + plotH, y2: m.top + plotH }));
      if (opts.xLabel) {
        axes.appendChild(s('text', { class: 'axis-label', x: m.left + plotW / 2, y: height - 6, 'text-anchor': 'middle' }, opts.xLabel));
      }
      if (opts.yLabel) {
        const ty = m.top + plotH / 2;
        axes.appendChild(s('text', { class: 'axis-label', x: 14, y: ty, 'text-anchor': 'middle', transform: `rotate(-90 14 ${ty})` }, opts.yLabel));
      }
    }

    container.appendChild(svg);

    const api = {
      svg,
      px,
      py,
      // Discrete bars centred on x; width in data units.
      bars(items, o) {
        const w = ((o && o.width) || 0.8) * (plotW / (x1 - x0));
        for (const it of items) {
          const top = py(Math.max(y0, it.y));
          plot.appendChild(s('rect', {
            class: 'bar ' + ((o && o.cls) || 'c-emp'),
            x: px(it.x) - w / 2,
            y: top,
            width: w,
            height: Math.max(0, py(y0) - top)
          }));
        }
        return api;
      },
      // Histogram from bin edges and bar heights.
      hist(edges, heights, o) {
        for (let i = 0; i < heights.length; i += 1) {
          const left = px(edges[i]);
          const right = px(edges[i + 1]);
          const top = py(Math.max(y0, heights[i]));
          plot.appendChild(s('rect', {
            class: 'bar ' + ((o && o.cls) || 'c-emp'),
            x: left + 0.5,
            y: top,
            width: Math.max(0, right - left - 1),
            height: Math.max(0, py(y0) - top)
          }));
        }
        return api;
      },
      line(points, o) {
        if (!points.length) return api;
        const d = points.map((p, i) => (i ? 'L' : 'M') + px(p[0]).toFixed(2) + ' ' + py(p[1]).toFixed(2)).join('');
        plot.appendChild(s('path', { class: 'line ' + ((o && o.cls) || 'c-theory'), d }));
        return api;
      },
      // Right-continuous step function through points [[t, value], ...] up to `until`.
      step(points, o) {
        if (!points.length) return api;
        let d = 'M' + px(points[0][0]) + ' ' + py(points[0][1]);
        for (let i = 1; i < points.length; i += 1) {
          d += 'H' + px(points[i][0]) + 'V' + py(points[i][1]);
        }
        if (o && o.until !== undefined) d += 'H' + px(o.until);
        plot.appendChild(s('path', { class: 'line ' + ((o && o.cls) || 'c-emp'), d }));
        return api;
      },
      dots(points, o) {
        const r = (o && o.r) || 3.5;
        for (const p of points) {
          plot.appendChild(s('circle', { class: 'dot ' + ((o && o.cls) || 'c-theory'), cx: px(p[0]), cy: py(p[1]), r }));
        }
        return api;
      },
      // Vertical marks at the given x positions between data heights lo and hi (timelines).
      marks(xs, o) {
        const lo = o && o.lo !== undefined ? o.lo : y0;
        const hi = o && o.hi !== undefined ? o.hi : y1;
        const d = xs.map((x) => `M${px(x).toFixed(2)} ${py(lo).toFixed(2)}V${py(hi).toFixed(2)}`).join('');
        if (d) plot.appendChild(s('path', { class: 'mark ' + ((o && o.cls) || 'c-emp'), d }));
        return api;
      },
      segments(items) {
        for (const it of items) {
          plot.appendChild(s('line', { class: 'segment ' + (it.cls || 'c-emp'), x1: px(it.x1), x2: px(it.x2), y1: py(it.y), y2: py(it.y) }));
        }
        return api;
      },
      vline(x, o) {
        overlay.appendChild(s('line', { class: 'rule ' + ((o && o.cls) || 'c-theory'), x1: px(x), x2: px(x), y1: m.top, y2: m.top + plotH }));
        if (o && o.label) {
          overlay.appendChild(s('text', { class: 'rule-label', x: px(x) + 4, y: m.top + 10 }, o.label));
        }
        return api;
      },
      hline(y, o) {
        overlay.appendChild(s('line', { class: 'rule ' + ((o && o.cls) || 'c-theory'), x1: m.left, x2: m.left + plotW, y1: py(y), y2: py(y) }));
        if (o && o.label) {
          overlay.appendChild(s('text', { class: 'rule-label', x: m.left + plotW - 4, y: py(y) - 5, 'text-anchor': 'end' }, o.label));
        }
        return api;
      },
      text(x, y, str, o) {
        overlay.appendChild(s('text', {
          class: (o && o.cls) || 'chart-note',
          x: px(x),
          y: py(y),
          'text-anchor': (o && o.anchor) || 'start',
          'dominant-baseline': 'middle'
        }, str));
        return api;
      }
    };
    return api;
  }

  // Several arrival streams as rows of tick marks on a shared time axis.
  // rows: [{ times, cls, label }]
  function timeline(container, rows, horizon, opts) {
    const o = opts || {};
    const rowH = o.rowHeight || 30;
    const chart = Chart(container, {
      x: [0, horizon],
      y: [0, rows.length],
      height: rows.length * rowH + (o.xLabel ? 50 : 32),
      xLabel: o.xLabel,
      margin: { left: o.labelWidth || 92, top: 6 },
      yAxis: false,
      grid: false,
      title: o.title
    });
    rows.forEach((row, i) => {
      const base = rows.length - i - 1;
      chart.marks(row.times, { cls: row.cls || 'c-emp', lo: base + 0.18, hi: base + 0.82 });
      chart.svg.appendChild(s('text', {
        class: 'row-label',
        x: (o.labelWidth || 92) - 8,
        y: chart.py(base + 0.5),
        'text-anchor': 'end',
        'dominant-baseline': 'middle'
      }, row.label || ''));
    });
    return chart;
  }

  SL.Chart = Chart;
  SL.timeline = timeline;
})(window.SL = window.SL || {});
