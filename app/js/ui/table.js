/*
 * The pages of a long list of tasks: from ContractMgr2's ui/table.js, its paginate() and pager(); the sorting of its
 * columns is domain/tasks/filters.js here. Pure: the page asked for is in the route's query ("page": a number or "all").
 */
// @relation(UI-0035, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./html.js') : root.TABS.html, node ? require('./router.js') : root.TABS.router,
    node ? require('../domain/days.js') : root.TABS.days);
  if (node) module.exports = api;
  else (root.TABS = root.TABS || {}).table = api;
})(typeof self !== 'undefined' ? self : globalThis, function (H, R, D) {
  'use strict';

  var html = H.html;
  var PAGE_SIZE = 50, MAX_ALL = 2000;

  // "all" shows every row up to maxAll; a page that is not a positive whole number is the first; past the last, the last.
  // @relation(UI-0035, scope=function)
  function paginate(rows, page, size, maxAll) {
    size = size || PAGE_SIZE;
    maxAll = maxAll || MAX_ALL;
    var count = rows.length, wanted = String(page === null || page === undefined ? '' : page);
    var pages = Math.max(1, Math.ceil(count / size));
    if (wanted.trim().toLowerCase() === 'all') return { rows: rows.slice(0, maxAll), page: null, pages: pages, count: count, all: true, capped: count > maxAll };
    var n = /^\p{Nd}+$/u.test(wanted) ? D.digits(wanted) : 0;
    if (!(n >= 1)) n = 1;
    if (n > pages) n = pages;
    return { rows: rows.slice((n - 1) * size, n * size), page: n, pages: pages, count: count, all: false, capped: false };
  }

  function pager(route, paged) {
    var at = function (page) { return R.withQuery(route, { page: page }, true); };
    if (paged.all) {
      return html`<nav class="pager" aria-label="Pages">
  <span>All ${paged.rows.length} shown${paged.capped ? ', the first ' + paged.rows.length + ' of ' + paged.count + ': narrow the filters to see the others' : ''}</span>
  <a href="${R.withQuery(route, {})}">Show in pages</a>
</nav>`;
    }
    if (paged.pages <= 1) return html``;
    return html`<nav class="pager" aria-label="Pages">
  ${paged.page > 1 ? html`<a href="${at(paged.page - 1)}">‹ Previous</a>` : ''}
  <span>Page ${paged.page} of ${paged.pages}</span>
  ${paged.page < paged.pages ? html`<a href="${at(paged.page + 1)}">Next ›</a>` : ''}
  <a href="${at('all')}">Show all ${paged.count}</a>
</nav>`;
  }

  return { PAGE_SIZE: PAGE_SIZE, MAX_ALL: MAX_ALL, paginate: paginate, pager: pager };
});
