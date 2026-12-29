/*
 * The routes of the page: one table, read from the address's hash so that it works on file://.
 *
 *   parse(hash)                {name, params, query, path, url}: query is a Map name -> [values]; url is path + "?" +
 *                              query (what return-to-core.js remembers)
 *   href(name, params, query)  "#/tasks/n1?sort=due": params escaped, a missing one an Error
 *   withQuery(route, changes)  the hash of the same route with some query values set ([] or null removes one)
 *
 * An unknown path, a malformed escape, or an id that is not one, gives the route 'notfound'. A trailing "/" is
 * accepted.
 */
// @relation(UI-0014, scope=file)
// @relation(UI-0019, scope=file)
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else (root.TABS = root.TABS || {}).router = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  // [name, path, milestone of its page]. Order matters: a fixed segment ("new") comes before ":id".
  var ROUTES = [
    ['today', '/', 'M4'],
    ['upcoming', '/upcoming', 'M4'],
    ['overdue', '/overdue', 'M4'],
    ['done', '/done', 'M4'],
    ['tasks:list', '/tasks', 'M4'],
    ['tasks:create', '/tasks/new', 'M4'],
    ['tasks:detail', '/tasks/:id', 'M4'],
    ['tasks:edit', '/tasks/:id/edit', 'M4'],
    ['tasks:journal', '/tasks/:id/journal/:entry', 'M11'],
    ['board', '/board', 'M5'],
    ['calendar', '/calendar', 'M5'],
    ['lists:list', '/lists', 'M4'],
    ['lists:create', '/lists/new', 'M4'],
    ['lists:edit', '/lists/:id/edit', 'M4'],
    ['people:list', '/people', 'M4'],
    ['people:create', '/people/new', 'M4'],
    ['people:edit', '/people/:id/edit', 'M4'],
    ['titles:list', '/titles', 'M4'],
    ['titles:create', '/titles/new', 'M4'],
    ['titles:edit', '/titles/:id/edit', 'M4'],
    ['alerts', '/alerts', 'M6'],
    ['settings', '/settings', 'M4'],
    ['problems', '/problems', 'M4']
  ].map(function (r) { return { name: r[0], path: r[1], milestone: r[2], parts: r[1].split('/').filter(Boolean) }; });

  var BY_NAME = Object.create(null);
  ROUTES.forEach(function (r) { BY_NAME[r.name] = r; });

  // An id of a record (STO-0012): what a parameter of a route must be.
  var ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

  // The query string as a form sends it ("+" is a space; a malformed escape is kept as written).
  function decode(s) {
    s = s.replace(/\+/g, ' ');
    try { return decodeURIComponent(s); } catch (e) { return s; }
  }
  function encode(s) {
    s = String(s).replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '\uFFFD');
    return encodeURIComponent(s).replace(/[!'()*]/g, function (c) { return '%' + c.charCodeAt(0).toString(16).toUpperCase(); }).replace(/%20/g, '+');
  }
  function readQuery(text) {
    var q = new Map();
    String(text || '').split('&').forEach(function (piece) {
      if (!piece) return;
      var at = piece.indexOf('='), name = decode(at < 0 ? piece : piece.slice(0, at)), value = at < 0 ? '' : decode(piece.slice(at + 1));
      if (!q.has(name)) q.set(name, []);
      q.get(name).push(value);
    });
    return q;
  }
  function writeQuery(q) {
    var out = [];
    q.forEach(function (values, name) { values.forEach(function (v) { out.push(encode(name) + '=' + encode(v)); }); });
    return out.join('&');
  }
  // The first value of `name` in a query Map, or '' (a form's field read with a default of '').
  function get(q, name) { var v = q && q.get(name); return v && v.length ? v[v.length - 1] : ''; }

  function notFound(path, query) { return { name: 'notfound', params: {}, query: query, path: path, url: path + (query.size ? '?' + writeQuery(query) : '') }; }

  // @relation(UI-0014, scope=function)
  function parse(hash) {
    var text = String(hash === null || hash === undefined ? '' : hash).replace(/^#/, '');
    var at = text.indexOf('?'), path = at < 0 ? text : text.slice(0, at), query = readQuery(at < 0 ? '' : text.slice(at + 1));
    if (path === '') path = '/';
    if (path.charAt(0) !== '/') return notFound('/' + path, query);
    var parts;
    try { parts = path.split('/').filter(Boolean).map(decodeURIComponent); } catch (e) { return notFound(path, query); }
    var clean = '/' + parts.map(encodeURIComponent).join('/');
    for (var i = 0; i < ROUTES.length; i++) {
      var r = ROUTES[i];
      if (r.parts.length !== parts.length) continue;
      var params = {}, ok = true;
      for (var k = 0; k < parts.length && ok; k++) {
        if (r.parts[k].charAt(0) === ':') {
          if (ID.test(parts[k])) params[r.parts[k].slice(1)] = parts[k]; else ok = false;
        } else if (r.parts[k] !== parts[k]) ok = false;
      }
      if (ok) {
        var q = writeQuery(query);
        return { name: r.name, params: params, query: query, path: clean, url: clean + (q ? '?' + q : '') };
      }
    }
    return notFound(clean, query);
  }

  // `query`: a Map or a plain object name -> value or [values]; empty values are left out.
  function toMap(query) {
    if (query instanceof Map) return query;
    var q = new Map();
    Object.keys(query || {}).forEach(function (k) {
      var v = query[k], list = Array.isArray(v) ? v : [v];
      list = list.filter(function (x) { return x !== null && x !== undefined && x !== ''; }).map(String);
      if (list.length) q.set(k, list);
    });
    return q;
  }

  function href(name, params, query) {
    var r = BY_NAME[name];
    if (!r) throw new Error('No route ' + name);
    var path = '/' + r.parts.map(function (p) {
      if (p.charAt(0) !== ':') return p;
      var v = params && Object.prototype.hasOwnProperty.call(params, p.slice(1)) ? params[p.slice(1)] : undefined;
      if (v === undefined || v === null || v === '') throw new Error('Route ' + name + ' needs ' + p.slice(1));
      return encodeURIComponent(String(v));
    }).join('/');
    var q = writeQuery(toMap(query));
    return '#' + path + (q ? '?' + q : '');
  }

  // The same route with query values changed: {name: value | [values] | null}. "page" is dropped unless set, as the
  // original's sort and filter links drop it.
  function withQuery(route, changes, keepPage) {
    var q = new Map(route.query);
    if (!keepPage) q.delete('page');
    Object.keys(changes || {}).forEach(function (k) {
      var v = changes[k], list = v === null || v === undefined ? [] : (Array.isArray(v) ? v : [v]).map(String).filter(function (x) { return x !== ''; });
      if (list.length) q.set(k, list); else q.delete(k);
    });
    var text = writeQuery(q);
    return '#' + route.path + (text ? '?' + text : '');
  }

  function routeOf(name) { return BY_NAME[name] || null; }

  return { ROUTES: ROUTES, parse: parse, href: href, withQuery: withQuery, readQuery: readQuery, writeQuery: writeQuery,
    get: get, routeOf: routeOf, ID: ID };
});
