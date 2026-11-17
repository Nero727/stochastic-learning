/* Extension points for feature files: pages (routes), training tools and extra nodes on the level path. */
(function (SL) {
  'use strict';

  // Page kinds the app serves itself (route() in app.js); a feature cannot take one of them.
  const BUILT_IN = ['bereich', 'kurs', 'l', 'wiederholen', 'uebung', 'test', 'wozu', 'lektion', 'modul', 'check', 'training'];
  const NAME = /^[a-z][a-z0-9-]*$/;

  const routes = {};
  const tools = [];
  const levelExtras = [];

  // Features register while the scripts load and are looked up when a page is drawn, so the order
  // in which feature files load never matters.

  /*
   * A page at #/<kind>/<id>/<sub>.
   * def: { render(el, id, sub, rest), title?, nav?, player? }
   * - render draws into the emptied <main>; id and sub are the next two parts of the address (or undefined),
   *   rest holds every part after the kind. Return false for an address that does not exist (the home page
   *   is shown instead), or a function that the router calls once when the page is left (stop timers,
   *   remove listeners on document or window).
   * - title: text for the browser tab, or (id, sub) → text.
   * - nav: which link of the top navigation is marked: 'training' (default), 'home', or 'kurs' or an area id (both mark
   *   "Kurs", the link to the four areas); or (id, sub) → one of these.
   * - player: true or (id, sub) → bool for the card player's layout (no footer, room for a fixed bar at the bottom).
   */
  SL.registerRoute = function (kind, def) {
    if (typeof kind !== 'string' || !NAME.test(kind)) throw new Error('registerRoute: "' + kind + '" is not a valid page kind (lower-case letters, digits, hyphen)');
    if (BUILT_IN.includes(kind)) throw new Error('registerRoute: "' + kind + '" is a page of the app itself');
    if (SL.routeFor(kind)) throw new Error('registerRoute: "' + kind + '" is already registered');
    if (!def || typeof def.render !== 'function') throw new Error('registerRoute: "' + kind + '" needs a render function');
    routes[kind] = def;
  };

  // The registered page of a kind, or null (also for the app's own pages).
  SL.routeFor = (kind) => (Object.prototype.hasOwnProperty.call(routes, kind) ? routes[kind] : null);

  /*
   * A card in the "Training" section of the home page and on the hub page #/training.
   * def: { id, order, title, blurb, href, mark?, status?() }
   * - order: position among the tools (ascending; ties by id).
   * - title, blurb: plain text; the blurb is one sentence.
   * - href: the tool's page, e.g. '#/mix'.
   * - mark: one to three characters for the coloured tile (default: the first letter of the title).
   * - status(): called each time the card is drawn; a short text such as "3 Level fällig" or null.
   */
  SL.registerTool = function (def) {
    if (!def || typeof def.id !== 'string' || !NAME.test(def.id)) throw new Error('registerTool: a tool needs an id (lower-case letters, digits, hyphen)');
    if (tools.some((t) => t.id === def.id)) throw new Error('registerTool: "' + def.id + '" is already registered');
    for (const key of ['title', 'blurb', 'href']) {
      if (typeof def[key] !== 'string' || !def[key]) throw new Error('registerTool: "' + def.id + '" needs ' + key);
    }
    tools.push(def);
  };

  // All tools in display order.
  SL.tools = function () {
    return tools.slice().sort((a, b) => (a.order || 0) - (b.order || 0) || (a.id < b.id ? -1 : 1));
  };

  // A failing feature must not take a shared page down with it: the error is logged and the part left out.
  function guarded(what, fn) {
    try {
      return fn();
    } catch (err) {
      if (typeof console !== 'undefined') console.error(what + ' failed', err);
      return null;
    }
  }

  SL.toolStatus = function (tool) {
    if (typeof tool.status !== 'function') return '';
    const text = guarded('Status of tool "' + tool.id + '"', () => tool.status());
    return text === null || text === undefined || text === false ? '' : String(text);
  };

  /*
   * Extra nodes on the level path of the area page, in the group "Vertiefen (freiwillig)" after "Level-Test".
   * fn(level) → null, a node or a list of nodes: { href, icon, title, meta, state?, order? }
   * - icon: one character for the dot; title may contain TeX; meta is the small line below it.
   * - state: 'extra' (default, dashed dot), 'open', 'done' or 'locked'.
   * - order: position among the extra nodes (ascending, default 100).
   * It is asked for every level that has content each time the area page is drawn.
   */
  SL.registerLevelExtra = function (fn) {
    if (typeof fn !== 'function') throw new Error('registerLevelExtra: needs a function level → node');
    levelExtras.push(fn);
  };

  const STATES = ['extra', 'open', 'done', 'locked'];

  // The extra nodes of a level, ready for the path: state as a class name, sorted by order.
  SL.levelExtras = function (level) {
    const out = [];
    levelExtras.forEach((fn, k) => {
      const result = guarded('Level extra for ' + level.id, () => fn(level));
      [].concat(result === null || result === undefined || result === false ? [] : result).forEach((n) => {
        if (!n || !n.href || !n.title) return;
        const state = String(n.state || 'extra').replace(/^is-/, '');
        out.push({
          href: n.href,
          icon: n.icon === undefined || n.icon === null ? '+' : String(n.icon),
          title: n.title,
          meta: n.meta || '',
          state: 'is-' + (STATES.includes(state) ? state : 'extra'),
          order: Number.isFinite(n.order) ? n.order : 100,
          seq: k
        });
      });
    });
    return out.sort((a, b) => a.order - b.order || a.seq - b.seq);
  };
})(window.SL = window.SL || {});
