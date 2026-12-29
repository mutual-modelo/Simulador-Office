/* ============================================================================
   AMMER Extensión v4.2 — Helper Ultra-Liviano para Sidecreer Pagos (Oracle APEX)
   Inyectado en: https://pagos.sidecreer.com.ar/* y portal mock local de pruebas.

   Principios anti-cuelgue (v4.2):
   - CERO MutationObserver sobre document.body (evita bucles con APEX / jQuery UI).
   - CERO auto-sincronización ni barras flotantes invasivas en los iframes.
   - Delegación O(1) en document para Guard de Checkout (Plan 3 + anti doble clic).
   - Pre-llenado puntual ÚNICAMENTE si hay un paquete pendiente reciente en storage.
   - Extracción bajo demanda (SIDECREER_PULL_NOW) compatible con Oracle APEX
     Interactive Grid (.a-GV-w-frozen + .a-GV-w-scroll), Sticky Header (.t-fht)
     y tablas estándar.
   ============================================================================ */
(function (root) {
  'use strict';

  const PREFILL_TTL_MS = 5 * 60 * 1000;
  const DOUBLE_CLICK_LOCK_MS = 10000;

  function normTxt(s) {
    return String(s || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ');
  }

  function esEntornoMockLocal() {
    try {
      const h = (root.location && root.location.hostname) || '';
      return h === 'localhost' || h === '127.0.0.1' || String(root.location.href || '').includes('sidecreer_portal_mock');
    } catch (_) {
      return false;
    }
  }

  function _headersDeTabla(tableEl) {
    if (!tableEl) return [];
    let ths = Array.from(tableEl.querySelectorAll('thead th'));
    if (!ths.length) {
      const firstRow = tableEl.querySelector('tr');
      if (firstRow) ths = Array.from(firstRow.querySelectorAll('th'));
    }
    return ths.map((th) => String(th.textContent || '').trim());
  }

  function _leerValorCelda(td, header) {
    if (!td) return '';
    const a = td.querySelector('a[href]');
    const btnUrl = td.querySelector('[data-link-url]');
    if (/link/i.test(String(header || '')) && (a || btnUrl)) {
      const rawHref = a && a.href ? String(a.href).trim() : '';
      const rawData = btnUrl && btnUrl.getAttribute('data-link-url') ? String(btnUrl.getAttribute('data-link-url')).trim() : '';
      if (/^https?:\/\//i.test(rawHref)) return rawHref;
      if (/^https?:\/\//i.test(rawData)) return rawData;
      const txt = String(td.textContent || '').trim();
      return /^https?:\/\//i.test(txt) ? txt : '';
    }
    return String(td.textContent || '').trim();
  }

  function extraerFilasDePar(hdrTable, bodyTable) {
    if (!hdrTable || !bodyTable) return { headers: [], rows: [] };
    const headers = _headersDeTabla(hdrTable);
    if (!headers.length || headers.every((h) => !h)) return { headers: [], rows: [] };

    const bodyRows = Array.from(bodyTable.querySelectorAll('tbody tr'));
    const rows = [];
    for (const tr of bodyRows) {
      if (tr.querySelector('th') && !tr.querySelector('td')) continue;
      const tds = Array.from(tr.querySelectorAll('td'));
      if (!tds.length) continue;
      const obj = {};
      headers.forEach((h, i) => {
        const key = h || `col_${i + 1}`;
        obj[key] = _leerValorCelda(tds[i], key);
      });
      if (Object.values(obj).some((v) => String(v || '').trim() !== '')) {
        rows.push(obj);
      }
    }
    return { headers, rows };
  }

  function extraerFilasDeInteractiveGrid(gvEl) {
    if (!gvEl) return { headers: [], rows: [] };
    const frozenHdrTbl = gvEl.querySelector('.a-GV-hdr .a-GV-w-frozen table');
    const scrollHdrTbl = gvEl.querySelector('.a-GV-hdr .a-GV-w-scroll table');
    const frozenBdyTbl = gvEl.querySelector('.a-GV-bdy .a-GV-w-frozen table');
    const scrollBdyTbl = gvEl.querySelector('.a-GV-bdy .a-GV-w-scroll table');

    const frozenHeaders = _headersDeTabla(frozenHdrTbl);
    const scrollHeaders = _headersDeTabla(scrollHdrTbl);
    const headers = [...frozenHeaders, ...scrollHeaders];
    if (!headers.length || headers.every((h) => !h)) {
      const hdrTables = Array.from(gvEl.querySelectorAll('.a-GV-hdr table')).filter((t) => _headersDeTabla(t).some(Boolean));
      const bdyTables = Array.from(gvEl.querySelectorAll('.a-GV-bdy table')).filter((t) => t.querySelectorAll('tbody tr td').length > 0);
      if (hdrTables.length && bdyTables.length) {
        return extraerFilasDePar(hdrTables[0], bdyTables[0]);
      }
      return { headers: [], rows: [] };
    }

    const scrollTrs = scrollBdyTbl
      ? Array.from(scrollBdyTbl.querySelectorAll('tbody tr')).filter((tr) => tr.querySelector('td'))
      : [];
    const frozenTrs = frozenBdyTbl
      ? Array.from(frozenBdyTbl.querySelectorAll('tbody tr')).filter((tr) => tr.querySelector('td'))
      : [];
    const totalTrs = Math.max(scrollTrs.length, frozenTrs.length);
    const rows = [];

    for (let idx = 0; idx < totalTrs; idx++) {
      const obj = {};
      const fTr = frozenTrs[idx];
      const sTr = scrollTrs[idx];
      const fTds = fTr ? Array.from(fTr.querySelectorAll('td')) : [];
      const sTds = sTr ? Array.from(sTr.querySelectorAll('td')) : [];

      frozenHeaders.forEach((h, i) => {
        const key = h || `fcol_${i + 1}`;
        obj[key] = _leerValorCelda(fTds[i], key);
      });
      scrollHeaders.forEach((h, i) => {
        const key = h || `col_${i + 1}`;
        obj[key] = _leerValorCelda(sTds[i], key);
      });
      if (Object.values(obj).some((v) => String(v || '').trim() !== '')) {
        rows.push(obj);
      }
    }
    return { headers, rows };
  }

  function _clasificarHeaders(headers) {
    const joined = normTxt((headers || []).join(' | '));
    if (!joined) return null;
    if (
      (joined.includes('transaccion') && joined.includes('resultado')) ||
      ((joined.includes('transaccion') || joined.includes('autorizacion') || joined.includes('tarjeta')) &&
        (joined.includes('importe') || joined.includes('resultado')))
    ) {
      return 'operaciones';
    }
    if (
      (joined.includes('referencia') && (joined.includes('fecha de venc') || joined.includes('e-mail') || joined.includes('email'))) ||
      (joined.includes('link') && (joined.includes('referencia') || joined.includes('producto') || joined.includes('venc')))
    ) {
      return 'links';
    }
    return null;
  }

  function detectarTablasSidecreer(doc) {
    const d = doc || document;
    const halladas = { operaciones: null, links: null };

    const registrar = (el, parsed) => {
      if (!parsed || !parsed.headers.length) return;
      const tipo = _clasificarHeaders(parsed.headers);
      if (tipo === 'operaciones' && (!halladas.operaciones || parsed.rows.length > halladas.operaciones.rows.length)) {
        halladas.operaciones = { table: el, headers: parsed.headers, rows: parsed.rows };
      } else if (tipo === 'links' && (!halladas.links || parsed.rows.length > halladas.links.rows.length)) {
        halladas.links = { table: el, headers: parsed.headers, rows: parsed.rows };
      }
    };

    // 1) Oracle APEX Interactive Grid (.a-GV con .a-GV-w-frozen + .a-GV-w-scroll)
    for (const gv of Array.from(d.querySelectorAll('.a-GV'))) {
      registrar(gv, extraerFilasDeInteractiveGrid(gv));
    }
    // 2) Oracle APEX Sticky Header (.t-fht-wrapper)
    for (const wrap of Array.from(d.querySelectorAll('.t-fht-wrapper'))) {
      registrar(wrap, extraerFilasDePar(wrap.querySelector('.t-fht-thead table'), wrap.querySelector('.t-fht-tbody table')));
    }
    // 3) Tablas estándar
    for (const tbl of Array.from(d.querySelectorAll('table'))) {
      registrar(tbl, extraerFilasDePar(tbl, tbl));
    }

    return halladas;
  }

  function _setInputNative(el, valor) {
    if (!el || valor === undefined || valor === null) return false;
    el.focus();
    el.value = String(valor);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.style.outline = '2px solid #135596';
    return true;
  }

  function _buscarInputPorLabel(doc, regex) {
    const labels = Array.from(doc.querySelectorAll('label'));
    for (const lb of labels) {
      if (!regex.test(normTxt(lb.textContent))) continue;
      const forId = lb.getAttribute('for');
      if (forId) {
        const target = doc.getElementById(forId);
        if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT')) return target;
      }
      const inside = lb.querySelector('input, select');
      if (inside) return inside;
      const parent = lb.closest('div, td, .t-Form-fieldContainer');
      if (parent) {
        const sib = parent.querySelector('input:not([type="hidden"]):not([type="checkbox"]), select');
        if (sib) return sib;
      }
    }
    return null;
  }

  function aplicarPrellenadoLink(campos, doc) {
    const d = doc || document;
    if (!campos || typeof campos !== 'object') return 0;
    const mapa = [
      [/referencia\s+producto/, campos.referencia],
      [/codigo\s+producto/, campos.codigo_producto],
      [/nombre\s+producto/, campos.nombre_producto],
      [/importe/, campos.importe_formateado],
      [/fecha\s+vigencia/, campos.fecha_vigencia],
      [/correo\s+electronico/, campos.email_comercial],
    ];
    let completados = 0;
    for (const [rx, val] of mapa) {
      const inp = _buscarInputPorLabel(d, rx);
      if (inp && _setInputNative(inp, val)) completados += 1;
    }
    return completados;
  }

  function _mostrarAvisoFlotante(texto, nivel) {
    if (typeof document === 'undefined' || !document.body) return;
    let el = document.getElementById('ammer-sidecreer-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ammer-sidecreer-toast';
      el.style.cssText =
        'position:fixed;bottom:18px;right:18px;z-index:2147483646;max-width:340px;padding:10px 14px;border-radius:10px;font:600 12px/1.4 system-ui,sans-serif;box-shadow:0 6px 20px rgba(15,39,68,.22);pointer-events:none;';
      document.body.appendChild(el);
    }
    el.style.background = nivel === 'err' ? '#fef2f2' : nivel === 'warn' ? '#fef3c7' : '#ecfdf5';
    el.style.color = nivel === 'err' ? '#991b1b' : nivel === 'warn' ? '#78350f' : '#065f46';
    el.style.border = '1px solid ' + (nivel === 'err' ? '#f87171' : nivel === 'warn' ? '#f59e0b' : '#34d399');
    el.textContent = texto;
    el.style.display = 'block';
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.display = 'none'; }, 5500);
  }

  function _esSelectPlanCuotas(sel) {
    if (!sel || sel.tagName !== 'SELECT') return false;
    const id = sel.id;
    if (id && sel.ownerDocument) {
      const lb = sel.ownerDocument.querySelector(`label[for="${CSS.escape ? CSS.escape(id) : id}"]`);
      if (lb && /plan\s+de\s+cuotas/.test(normTxt(lb.textContent))) return true;
    }
    const parent = sel.closest && sel.closest('div, td, .t-Form-fieldContainer');
    const lbNear = parent ? parent.querySelector('label') : null;
    if (lbNear && /plan\s+de\s+cuotas/.test(normTxt(lbNear.textContent))) return true;
    return Array.from(sel.options || []).some((o) => normTxt(o.textContent).includes('plan 3'));
  }

  function activarGuardCheckout(doc) {
    const d = doc || document;
    if (!d || d.__ammerGuardDelegated) return;
    d.__ammerGuardDelegated = true;

    // Delegación O(1) para alerta de Plan 3 (sin recorrer el DOM periódicamente)
    d.addEventListener(
      'change',
      (ev) => {
        const sel = ev && ev.target;
        if (!sel || sel.tagName !== 'SELECT' || !_esSelectPlanCuotas(sel)) return;
        const txtSel = normTxt((sel.options[sel.selectedIndex] || {}).textContent || sel.value);
        if (txtSel && !txtSel.includes('plan 3')) {
          sel.style.outline = '3px solid #dc2626';
          _mostrarAvisoFlotante('⚠️ Atención Instructivo AMMER: en Sidecreer Pagos debés elegir SIEMPRE «Plan 3».', 'warn');
        } else if (txtSel.includes('plan 3')) {
          sel.style.outline = '2px solid #16a34a';
        }
      },
      true
    );

    // Delegación O(1) para bloqueo anti doble-clic en botón «Pagar»
    d.addEventListener(
      'click',
      (ev) => {
        const target = ev && ev.target;
        const btn = target && target.closest ? target.closest('button, input[type="submit"], a.t-Button') : null;
        if (!btn) return;
        const lbl = normTxt(btn.textContent || btn.value);
        if (lbl !== 'pagar') return;
        if (btn.dataset.ammerLockedUntil && Date.now() < Number(btn.dataset.ammerLockedUntil)) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          _mostrarAvisoFlotante('🛑 Segundo clic bloqueado por AMMER para evitar cobro duplicado.', 'err');
          return false;
        }
        btn.dataset.ammerLockedUntil = String(Date.now() + DOUBLE_CLICK_LOCK_MS);
        btn.style.opacity = '0.65';
        setTimeout(() => {
          delete btn.dataset.ammerLockedUntil;
          btn.style.opacity = '';
        }, DOUBLE_CLICK_LOCK_MS);
      },
      true
    );
  }

  function _sincronizarTablaConApi(tipo, rows) {
    if (!rows || !rows.length) {
      _mostrarAvisoFlotante('No hay filas visibles en la tabla para sincronizar.', 'warn');
      return;
    }
    if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
      _mostrarAvisoFlotante('Extensión AMMER no disponible en este contexto.', 'err');
      return;
    }
    const esPrueba = esEntornoMockLocal();
    chrome.runtime.sendMessage(
      {
        accion: 'SIDECREER_INGESTAR_PORTAL',
        tipo,
        filas: rows,
        fuente: esPrueba ? 'PORTAL_MOCK_LOCAL' : 'EXTENSION_CHROME',
        es_prueba: esPrueba,
      },
      (resp) => {
        if (resp && resp.ok) {
          const extra =
            tipo === 'operaciones'
              ? ` (${resp.duplicados_sospechosos || 0} posibles duplicados, ${resp.rechazadas || 0} rechazadas)`
              : '';
          _mostrarAvisoFlotante(`✅ ${rows.length} ${tipo} sincronizadas con AMMER${extra}.`, 'ok');
        } else {
          _mostrarAvisoFlotante('⚠️ ' + ((resp && resp.error) || 'No se pudo sincronizar con AMMER.'), 'err');
        }
      }
    );
  }

  function _intentarPrefillPendienteUnaVez() {
    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
    chrome.storage.local.get({ ammerSidecreerPendingPrefill: null }, (res) => {
      const p = res && res.ammerSidecreerPendingPrefill;
      if (!p || !p.campos || Date.now() - Number(p.ts || 0) > PREFILL_TTL_MS) return;
      const n = aplicarPrellenadoLink(p.campos, document);
      if (n >= 3) {
        chrome.storage.local.remove('ammerSidecreerPendingPrefill');
        _mostrarAvisoFlotante(`✅ ${n} campos pre-llenados por AMMER. Revisá y presioná Enviar manualmente.`, 'ok');
      }
    });
  }

  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg && msg.accion === 'SIDECREER_PULL_NOW') {
        const halladas = detectarTablasSidecreer(document);
        if (halladas.operaciones && halladas.operaciones.rows.length) {
          _sincronizarTablaConApi('operaciones', halladas.operaciones.rows);
          sendResponse({ ok: true, tipo: 'operaciones', count: halladas.operaciones.rows.length });
          return true;
        }
        if (halladas.links && halladas.links.rows.length) {
          _sincronizarTablaConApi('links', halladas.links.rows);
          sendResponse({ ok: true, tipo: 'links', count: halladas.links.rows.length });
          return true;
        }
        sendResponse({ ok: false, count: 0 });
        return true;
      }
    });
  }

  if (typeof document !== 'undefined') {
    const inicializarPasivo = () => {
      activarGuardCheckout(document);
      _intentarPrefillPendienteUnaVez();
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', inicializarPasivo, { once: true });
    } else {
      inicializarPasivo();
    }
  }

  // Exportación para pruebas unitarias en Node
  root.__AmmerSidecreerHelper = {
    detectarTablasSidecreer,
    extraerFilasDePar,
    extraerFilasDeInteractiveGrid,
    aplicarPrellenadoLink,
    activarGuardCheckout,
  };
})(typeof window !== 'undefined' ? window : globalThis);
