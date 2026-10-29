/* Safe evaluator for answers typed by the learner, e.g. "1 - exp(-1,5)" or "4,3 %". */
(function (SL) {
  'use strict';

  const FUNCTIONS = {
    exp: Math.exp,
    ln: Math.log,
    log: Math.log,
    lg: Math.log10,
    sqrt: Math.sqrt,
    wurzel: Math.sqrt,
    abs: Math.abs
  };

  const CONSTANTS = { e: Math.E, pi: Math.PI };

  const L = (de, en) => (SL.L ? SL.L(de, en) : de);

  // Removes unambiguous thousands separators: "13 983 816", "3.628.800", "3,628,800",
  // "1.234,5" and "1,234.5". A single group such as "1.000" stays a decimal number.
  function ungroup(text) {
    return text
      .replace(/(^|[^\d.,])(\d{1,3}(?:[ \u00a0\u2009\u202f']\d{3})+)(?!\d)/g, (m, pre, num) => pre + num.replace(/[^\d]/g, ''))
      .replace(/(^|[^\d.,])(\d{1,3}([.,])\d{3}(?:\3\d{3})+)(?!\d)/g, (m, pre, num, sep) => pre + num.split(sep).join(''))
      .replace(/(^|[^\d.,])(\d{1,3})\.(\d{3}),(\d)/g, '$1$2$3,$4')
      .replace(/(^|[^\d.,])(\d{1,3}),(\d{3})\.(\d)/g, '$1$2$3.$4');
  }

  function tokenize(source) {
    const text = ungroup(source)
      .replace(/[−–]/g, '-')
      .replace(/[·×]/g, '*')
      .replace(/÷/g, '/')
      .replace(/π/g, 'pi')
      .replace(/√/g, 'sqrt')
      .replace(/\*\*/g, '^')
      .replace(/,/g, '.')
      .toLowerCase();
    const tokens = [];
    let i = 0;
    while (i < text.length) {
      const ch = text[i];
      if (/\s/.test(ch)) {
        i += 1;
        continue;
      }
      const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/.exec(text.slice(i));
      if (num) {
        tokens.push({ type: 'num', value: parseFloat(num[0]) });
        i += num[0].length;
        continue;
      }
      const word = /^[a-z]+/.exec(text.slice(i));
      if (word) {
        tokens.push({ type: 'id', value: word[0] });
        i += word[0].length;
        continue;
      }
      if ('+-*/^()%'.includes(ch)) {
        tokens.push({ type: 'op', value: ch });
        i += 1;
        continue;
      }
      throw new Error(L('Unbekanntes Zeichen: ', 'Unknown character: ') + ch);
    }
    return tokens;
  }

  // The grammar below builds its result through one of these: NUMBERS computes the value,
  // TEX writes the input as a formula for the preview ("5*3^5" → 5 \cdot 3^{5}).
  const NUMBERS = {
    num: (v) => v,
    add: (a, b) => a + b,
    sub: (a, b) => a - b,
    mul: (a, b) => a * b,
    juxt: (a, b) => a * b,
    div: (a, b) => a / b,
    neg: (a) => -a,
    pow: (a, b) => Math.pow(a, b),
    pct: (a) => a / 100,
    fn: (name, a) => FUNCTIONS[name](a),
    con: (name) => CONSTANTS[name],
    group: (a) => a
  };

  // TeX nodes: { s: TeX string, inner: TeX without the outer brackets of a group }.
  const tex = (s, inner) => ({ s, inner: inner === undefined ? s : inner });
  const bare = (a) => a.inner;
  const TEX = {
    num: (v) => tex(SL.fmt ? SL.fmt.tex(v, 10) : String(v)),
    add: (a, b) => tex(a.s + ' + ' + b.s),
    sub: (a, b) => tex(a.s + ' - ' + b.s),
    mul: (a, b) => tex(a.s + ' \\cdot ' + b.s),
    juxt: (a, b) => tex(a.s + '\\,' + b.s),
    div: (a, b) => tex('\\frac{' + bare(a) + '}{' + bare(b) + '}'),
    neg: (a) => tex('-' + a.s),
    pow: (a, b) => tex('{' + a.s + '}^{' + bare(b) + '}'),
    pct: (a) => tex(a.s + '\\,\\%'),
    fn: (name, a) => {
      if (name === 'sqrt' || name === 'wurzel') return tex('\\sqrt{' + bare(a) + '}');
      if (name === 'exp') return tex('e^{' + bare(a) + '}');
      if (name === 'abs') return tex('\\left|' + bare(a) + '\\right|');
      return tex('\\' + (name === 'lg' ? 'lg' : name === 'log' ? 'log' : 'ln') + '\\left(' + bare(a) + '\\right)');
    },
    con: (name) => tex(name === 'pi' ? '\\pi' : 'e'),
    group: (a) => tex('\\left(' + a.s + '\\right)', a.s)
  };

  function parse(tokens, algebra) {
    const M = algebra || NUMBERS;
    let pos = 0;
    const peek = () => tokens[pos];
    const isOp = (v) => peek() && peek().type === 'op' && peek().value === v;
    const expect = (v) => {
      if (!isOp(v)) throw new Error(L('Erwartet: ', 'Expected: ') + v);
      pos += 1;
    };

    function expression() {
      let value = term();
      while (isOp('+') || isOp('-')) {
        const op = tokens[pos++].value;
        const rhs = term();
        value = op === '+' ? M.add(value, rhs) : M.sub(value, rhs);
      }
      return value;
    }

    // Also accepts implicit products such as "2pi" or "3(1+2)", but not "2 3",
    // which is more likely a mistyped number than a product.
    function term() {
      let value = unary();
      for (;;) {
        if (isOp('*') || isOp('/')) {
          const op = tokens[pos++].value;
          const rhs = unary();
          value = op === '*' ? M.mul(value, rhs) : M.div(value, rhs);
        } else if (peek() && (peek().type === 'id' || isOp('('))) {
          value = M.juxt(value, unary());
        } else {
          return value;
        }
      }
    }

    function unary() {
      if (isOp('-')) {
        pos += 1;
        return M.neg(unary());
      }
      if (isOp('+')) {
        pos += 1;
        return unary();
      }
      return power();
    }

    function power() {
      const base = postfix();
      if (isOp('^')) {
        pos += 1;
        return M.pow(base, unary());
      }
      return base;
    }

    function postfix() {
      let value = primary();
      while (isOp('%')) {
        pos += 1;
        value = M.pct(value);
      }
      return value;
    }

    function primary() {
      const tok = peek();
      if (!tok) throw new Error(L('Ausdruck endet unerwartet', 'Expression ends unexpectedly'));
      if (tok.type === 'num') {
        pos += 1;
        return M.num(tok.value);
      }
      if (tok.type === 'id') {
        pos += 1;
        if (Object.prototype.hasOwnProperty.call(FUNCTIONS, tok.value)) {
          // "ln(2)" as well as the shorthand "ln 2".
          if (!isOp('(')) return M.fn(tok.value, unary());
          pos += 1;
          const arg = expression();
          expect(')');
          return M.fn(tok.value, M.group(arg));
        }
        if (Object.prototype.hasOwnProperty.call(CONSTANTS, tok.value)) return M.con(tok.value);
        throw new Error(L('Unbekannter Name: ', 'Unknown name: ') + tok.value);
      }
      if (isOp('(')) {
        pos += 1;
        const value = expression();
        expect(')');
        return M.group(value);
      }
      throw new Error(L('Unerwartetes Zeichen: ', 'Unexpected character: ') + tok.value);
    }

    const result = expression();
    if (pos < tokens.length) throw new Error(L('Unerwartetes Zeichen: ', 'Unexpected character: ') + tokens[pos].value);
    return result;
  }

  // Returns { ok: true, value } or { ok: false, error }.
  function evaluate(source) {
    if (typeof source !== 'string' || !source.trim()) return { ok: false, error: L('Bitte eine Zahl eingeben.', 'Please enter a number.') };
    try {
      const value = parse(tokenize(source));
      if (!Number.isFinite(value)) return { ok: false, error: L('Das Ergebnis ist keine endliche Zahl.', 'The result is not a finite number.') };
      return { ok: true, value };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  // The input as a TeX formula for the preview, or null while it is incomplete.
  function toTex(source) {
    if (typeof source !== 'string' || !source.trim()) return null;
    try {
      return parse(tokenize(source), TEX).s;
    } catch (err) {
      return null;
    }
  }

  SL.expr = { evaluate, toTex };
})(window.SL = window.SL || {});
