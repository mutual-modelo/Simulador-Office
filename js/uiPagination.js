/* ==========================================================================
   js/uiPagination.js — Componente Universal de Paginación v6
   Reutilizable en listas, tablas y bandejas del Backoffice Mutual Modelo.
   ========================================================================== */
(function (global) {
  'use strict';

  function clampPage(page, totalPages) {
    const p = Number(page) || 1;
    const max = Math.max(1, Number(totalPages) || 1);
    return Math.min(Math.max(1, Math.floor(p)), max);
  }

  /**
   * Corta un array según página y tamaño.
   * @param {Array} items
   * @param {number} page (1-indexed)
   * @param {number} pageSize
   */
  function slice(items, page, pageSize) {
    const arr = Array.isArray(items) ? items : [];
    const size = Math.max(1, Number(pageSize) || 25);
    const total = arr.length;
    const totalPages = Math.max(1, Math.ceil(total / size));
    const currentPage = clampPage(page, totalPages);
    const startIdx = (currentPage - 1) * size;
    const endIdx = Math.min(total, startIdx + size);
    return {
      items: arr.slice(startIdx, endIdx),
      page: currentPage,
      pageSize: size,
      total,
      totalPages,
      start: total === 0 ? 0 : startIdx + 1,
      end: endIdx,
    };
  }

  /**
   * Genera HTML accesible y uniforme para la barra de paginación.
   * @param {object} opts
   * @param {number} opts.total
   * @param {number} opts.page
   * @param {number} opts.pageSize
   * @param {string} opts.onPageFn - Expresión JS global, ej: "window._cuadGoPage"
   * @param {string} [opts.onSizeFn] - Expresión JS global, ej: "window._cuadSetPageSize"
   * @param {number[]} [opts.sizes] - Tamaños permitidos, ej: [10, 25, 50]
   * @param {string} [opts.itemLabel] - Ej: "registros", "chats", "asociados"
   * @param {boolean} [opts.compact]
   */
  function renderHtml(opts) {
    const o = opts || {};
    const total = Math.max(0, Number(o.total) || 0);
    const size = Math.max(1, Number(o.pageSize) || 25);
    const totalPages = Math.max(1, Math.ceil(total / size));
    const page = clampPage(o.page, totalPages);
    const start = total === 0 ? 0 : (page - 1) * size + 1;
    const end = Math.min(total, page * size);
    const sizes = Array.isArray(o.sizes) && o.sizes.length ? o.sizes : [10, 25, 50];
    const label = String(o.itemLabel || 'registros');
    const onPageFn = String(o.onPageFn || '');
    const onSizeFn = String(o.onSizeFn || '');
    const compactCls = o.compact ? ' mm-pag-bar--compact' : '';

    if (total === 0) {
      return '';
    }

    const sizeSelectorHtml = onSizeFn
      ? '<label class="mm-pag-size-wrap">' +
          '<span>Mostrar</span>' +
          '<select class="mm-pag-select" aria-label="Elementos por página" onchange="' + onSizeFn + '(Number(this.value))">' +
            sizes.map(function (s) {
              return '<option value="' + s + '"' + (s === size ? ' selected' : '') + '>' + s + '</option>';
            }).join('') +
          '</select>' +
        '</label>'
      : '';

    const pageButtons = [];
    if (!o.compact && totalPages > 1) {
      const windowPages = new Set([1, totalPages, page - 1, page, page + 1]);
      const sorted = Array.from(windowPages)
        .filter(function (p) { return p >= 1 && p <= totalPages; })
        .sort(function (a, b) { return a - b; });
      let prev = 0;
      sorted.forEach(function (p) {
        if (prev && p - prev > 1) {
          pageButtons.push('<span class="mm-pag-ellipsis" aria-hidden="true">…</span>');
        }
        pageButtons.push(
          '<button type="button" class="mm-pag-btn' + (p === page ? ' is-current' : '') + '" ' +
          (p === page ? 'aria-current="page" ' : '') +
          'onclick="' + onPageFn + '(' + p + ')">' + p + '</button>'
        );
        prev = p;
      });
    } else if (totalPages > 1) {
      pageButtons.push('<span class="mm-pag-counter">' + page + ' / ' + totalPages + '</span>');
    }

    return (
      '<nav class="mm-pag-bar' + compactCls + '" aria-label="Paginación de ' + label + '">' +
        '<div class="mm-pag-info">' +
          'Mostrando <strong class="tabular-nums">' + start + '–' + end + '</strong> de <strong class="tabular-nums">' + total.toLocaleString('es-AR') + '</strong> ' + label +
        '</div>' +
        '<div class="mm-pag-controls">' +
          sizeSelectorHtml +
          (totalPages > 1
            ? '<div class="mm-pag-nav">' +
                '<button type="button" class="mm-pag-btn" ' + (page <= 1 ? 'disabled ' : '') + 'onclick="' + onPageFn + '(' + (page - 1) + ')" aria-label="Página anterior">Anterior</button>' +
                pageButtons.join('') +
                '<button type="button" class="mm-pag-btn" ' + (page >= totalPages ? 'disabled ' : '') + 'onclick="' + onPageFn + '(' + (page + 1) + ')" aria-label="Página siguiente">Siguiente</button>' +
              '</div>'
            : '') +
        '</div>' +
      '</nav>'
    );
  }

  /**
   * Paginador DOM genérico para listas o tablas ya renderizadas (fallback ligero).
   */
  function paginateContainer(containerEl, itemSelector, pagerEl, stateKey, defaultSize, itemLabel) {
    if (!containerEl || !pagerEl) return;
    const allItems = Array.from(containerEl.querySelectorAll(itemSelector));
    const total = allItems.length;
    if (total <= (defaultSize || 25)) {
      allItems.forEach(function (el) { el.style.display = ''; });
      pagerEl.innerHTML = '';
      pagerEl.style.display = 'none';
      return;
    }
    global.__mmPagState = global.__mmPagState || {};
    const st = global.__mmPagState[stateKey] || { page: 1, size: defaultSize || 25 };
    global.__mmPagState[stateKey] = st;

    const totalPages = Math.max(1, Math.ceil(total / st.size));
    st.page = clampPage(st.page, totalPages);
    const startIdx = (st.page - 1) * st.size;
    const endIdx = startIdx + st.size;

    allItems.forEach(function (el, idx) {
      el.style.display = (idx >= startIdx && idx < endIdx) ? '' : 'none';
    });

    const fnPage = '__mmPagGo_' + stateKey;
    const fnSize = '__mmPagSize_' + stateKey;
    global[fnPage] = function (p) {
      st.page = clampPage(p, Math.max(1, Math.ceil(total / st.size)));
      paginateContainer(containerEl, itemSelector, pagerEl, stateKey, st.size, itemLabel);
    };
    global[fnSize] = function (sz) {
      st.size = Math.max(1, Number(sz) || 25);
      st.page = 1;
      paginateContainer(containerEl, itemSelector, pagerEl, stateKey, st.size, itemLabel);
    };

    pagerEl.style.display = 'block';
    pagerEl.innerHTML = renderHtml({
      total: total,
      page: st.page,
      pageSize: st.size,
      onPageFn: 'window.' + fnPage,
      onSizeFn: 'window.' + fnSize,
      sizes: [10, 20, 25, 50],
      itemLabel: itemLabel || 'registros',
    });
  }

  global.uiPagination = {
    slice: slice,
    renderHtml: renderHtml,
    paginateContainer: paginateContainer,
  };
})(window);
