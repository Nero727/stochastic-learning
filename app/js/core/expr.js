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

  function tokenize(source) {
    const text = source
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

  function parse(tokens) {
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
        value = op === '+' ? value + rhs : value - rhs;
      }
      return value;
    }

    // Also accepts implicit products such as "2pi" or "3(1+2)".
    function term() {
      let value = unary();
      for (;;) {
        if (isOp('*') || isOp('/')) {
          const op = tokens[pos++].value;
          const rhs = unary();
          value = op === '*' ? value * rhs : value / rhs;
        } else if (peek() && (peek().type === 'id' || peek().type === 'num' || isOp('('))) {
          value *= unary();
        } else {
          return value;
        }
      }
    }

    function unary() {
      if (isOp('-')) {
        pos += 1;
        return -unary();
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
        return Math.pow(base, unary());
      }
      return base;
    }

    function postfix() {
      let value = primary();
      while (isOp('%')) {
        pos += 1;
        value /= 100;
      }
      return value;
    }

    function primary() {
      const tok = peek();
      if (!tok) throw new Error(L('Ausdruck endet unerwartet', 'Expression ends unexpectedly'));
      if (tok.type === 'num') {
        pos += 1;
        return tok.value;
      }
      if (tok.type === 'id') {
        pos += 1;
        if (Object.prototype.hasOwnProperty.call(FUNCTIONS, tok.value)) {
          // "ln(2)" as well as the shorthand "ln 2".
          if (!isOp('(')) return FUNCTIONS[tok.value](unary());
          pos += 1;
          const arg = expression();
          expect(')');
          return FUNCTIONS[tok.value](arg);
        }
        if (Object.prototype.hasOwnProperty.call(CONSTANTS, tok.value)) return CONSTANTS[tok.value];
        throw new Error(L('Unbekannter Name: ', 'Unknown name: ') + tok.value);
      }
      if (isOp('(')) {
        pos += 1;
        const value = expression();
        expect(')');
        return value;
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

  SL.expr = { evaluate };
})(window.SL = window.SL || {});
