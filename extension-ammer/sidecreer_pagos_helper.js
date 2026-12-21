/* ============================================================================
   AMMER Extensión v4.1 — Helper Seguro para Sidecreer Pagos (Oracle APEX)
   Inyectado en: https://pagos.sidecreer.com.ar/* y portal mock local de pruebas.
   Funciones:
   1. Extracción SOLO LECTURA de tablas «Mis Operaciones» y «Links Enviados»
      hacia POST /api/sidecreer/portal/ingestar (vía background.js).
   2. Pre-llenado asistido del modal «Enviar Link de Pago» (NUNCA presiona Enviar).
   3. Guard de Checkout: alerta si no se eligió «Plan 3» y bloquea doble clic
      accidental en el botón «Pagar» por 10 segundos.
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

  function extraerFilasDeTabla(tableEl) {
    if (!tableEl) return { headers: [], rows: [] };
    const ths = Array.from(tableEl.querySelectorAll('thead th, tr:first-child th'));
    const headers = ths.map((th) => String(th.textContent || '').trim());
    if (!headers.length) return { headers: [], rows: [] };

    const bodyRows = Array.from(tableEl.querySelectorAll('tbody tr'));
    const rows = [];
    for (const tr of bodyRows) {
      const tds = Array.from(tr.querySelectorAll('td'));
      if (!tds.length) continue;
      const obj = {};
      headers.forEach((h, i) => {
        const td = tds[i];
        if (!td) return;
        const a = td.querySelector('a[href]');
        const btnUrl = td.querySelector('[data-link-url]');
        if (/link/i.test(h) && (a || btnUrl)) {
          obj[h] = (a && a.href) || (btnUrl && btnUrl.getAttribute('data-link-url')) || String(td.textContent || '').trim();
        } else {
          obj[h] = String(td.textContent || '').trim();
        }
      });
      if (Object.values(obj).some((v) => String(v || '').trim() !== '')) {
        rows.push(obj);
      }
    }
    return { headers, rows };
  }

  function detectarTablasSidecreer(doc) {
    const d = doc || document;
    const tables = Array.from(d.querySelectorAll('table'));
    const halladas = { operaciones: null, links: null };
    for (const tbl of tables) {
      const { headers, rows } = extraerFilasDeTabla(tbl);
      const joined = normTxt(headers.join(' | '));
      if (!halladas.operaciones && joined.includes('transaccion') && joined.includes('resultado')) {
        halladas.operaciones = { table: tbl, headers, rows };
      } else if (!halladas.links && joined.includes('referencia') && (joined.includes('fecha de venc') || joined.includes('e-mail'))) {
        halladas.links = { table: tbl, headers, rows };
      }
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

  function activarGuardCheckout(doc) {
    const d = doc || document;
    const selPlan = _buscarInputPorLabel(d, /plan\s+de\s+cuotas/);
    if (selPlan && selPlan.tagName === 'SELECT' && !selPlan.dataset.ammerPlanGuard) {
      selPlan.dataset.ammerPlanGuard = '1';
      const validarPlan = () => {
        const txtSel = normTxt((selPlan.options[selPlan.selectedIndex] || {}).textContent || selPlan.value);
        if (txtSel && !txtSel.includes('plan 3')) {
          selPlan.style.outline = '3px solid #dc2626';
          _mostrarAvisoFlotante('⚠️ Atención Instructivo AMMER: en Sidecreer Pagos debés elegir SIEMPRE «Plan 3».', 'warn');
        } else if (txtSel.includes('plan 3')) {
          selPlan.style.outline = '2px solid #16a34a';
        }
      };
      selPlan.addEventListener('change', validarPlan);
    }

    const botones = Array.from(d.querySelectorAll('button, input[type="submit"], a.t-Button'));
    for (const btn of botones) {
      const lbl = normTxt(btn.textContent || btn.value);
      if (lbl !== 'pagar' || btn.dataset.ammerDoubleClickGuard) continue;
      btn.dataset.ammerDoubleClickGuard = '1';
      btn.addEventListener(
        'click',
        (ev) => {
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
  }

  function _mostrarAvisoFlotante(texto, nivel) {
    if (typeof document === 'undefined' || !document.body) return;
    let el = document.getElementById('ammer-sidecreer-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ammer-sidecreer-toast';
      el.style.cssText =
        'position:fixed;bottom:70px;right:18px;z-index:2147483646;max-width:340px;padding:10px 14px;border-radius:10px;font:600 12px/1.4 system-ui,sans-serif;box-shadow:0 6px 20px rgba(15,39,68,.22);';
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

  let _ultimaFirmaBarra = '';

  function _inyectarBarraFlotante() {
    if (typeof document === 'undefined' || !document.body) return;
    const halladas = detectarTablasSidecreer(document);
    activarGuardCheckout(document);

    const opsN = halladas.operaciones ? halladas.operaciones.rows.length : 0;
    const lnkN = halladas.links ? halladas.links.rows.length : 0;
    const firma = `${opsN}|${lnkN}`;
    if (firma === _ultimaFirmaBarra) return;
    _ultimaFirmaBarra = firma;

    const hayAlgo = opsN > 0 || lnkN > 0;
    let bar = document.getElementById('ammer-sidecreer-floating-bar');
    if (!hayAlgo) {
      if (bar) bar.style.display = 'none';
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'ammer-sidecreer-floating-bar';
      bar.style.cssText =
        'position:fixed;bottom:16px;right:18px;z-index:2147483645;display:flex;gap:8px;align-items:center;padding:8px 12px;border-radius:12px;background:#0f2744;color:#fff;font:700 12px/1.2 system-ui,sans-serif;box-shadow:0 8px 24px rgba(15,39,68,.28);';
      document.body.appendChild(bar);
    }
    bar.style.display = 'flex';
    bar.innerHTML = '';

    const badge = document.createElement('span');
    badge.textContent = esEntornoMockLocal() ? '🧪 AMMER Sandbox' : '💳 AMMER Solo Lectura';
    bar.appendChild(badge);

    if (opsN > 0) {
      const bOps = document.createElement('button');
      bOps.type = 'button';
      bOps.textContent = `📥 Sincronizar Operaciones (${opsN})`;
      bOps.style.cssText = 'background:#135596;color:#fff;border:0;border-radius:8px;padding:6px 10px;font-weight:700;cursor:pointer;';
      bOps.onclick = () => {
        const cur = detectarTablasSidecreer(document).operaciones;
        if (cur) _sincronizarTablaConApi('operaciones', cur.rows);
      };
      bar.appendChild(bOps);
    }
    if (lnkN > 0) {
      const bLnk = document.createElement('button');
      bLnk.type = 'button';
      bLnk.textContent = `🔗 Sincronizar Links (${lnkN})`;
      bLnk.style.cssText = 'background:#0d9488;color:#fff;border:0;border-radius:8px;padding:6px 10px;font-weight:700;cursor:pointer;';
      bLnk.onclick = () => {
        const cur = detectarTablasSidecreer(document).links;
        if (cur) _sincronizarTablaConApi('links', cur.rows);
      };
      bar.appendChild(bLnk);
    }
  }

  function _intentarPrefillPendiente() {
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

  let _ultimoHashAutoSync = '';

  function _autoSincronizarSiHayDatos() {
    const halladas = detectarTablasSidecreer(document);
    if (halladas.operaciones && halladas.operaciones.rows.length) {
      const fp = 'ops:' + halladas.operaciones.rows.length + ':' + JSON.stringify(halladas.operaciones.rows[0]);
      if (fp !== _ultimoHashAutoSync) {
        _ultimoHashAutoSync = fp;
        _sincronizarTablaConApi('operaciones', halladas.operaciones.rows);
      }
    } else if (halladas.links && halladas.links.rows.length) {
      const fp = 'lnk:' + halladas.links.rows.length + ':' + JSON.stringify(halladas.links.rows[0]);
      if (fp !== _ultimoHashAutoSync) {
        _ultimoHashAutoSync = fp;
        _sincronizarTablaConApi('links', halladas.links.rows);
      }
    }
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

  function _esMutacionPropia(mut) {
    const t = mut && mut.target;
    if (!t || typeof t.closest !== 'function') return false;
    return Boolean(t.closest('#ammer-sidecreer-floating-bar, #ammer-sidecreer-toast'));
  }

  if (typeof document !== 'undefined') {
    let _obsTimer = null;
    const ejecutarEscaneo = () => {
      _inyectarBarraFlotante();
      _intentarPrefillPendiente();
      _autoSincronizarSiHayDatos();
    };
    const programarEscaneo = () => {
      if (_obsTimer) clearTimeout(_obsTimer);
      _obsTimer = setTimeout(ejecutarEscaneo, 350);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', programarEscaneo, { once: true });
    } else {
      programarEscaneo();
    }
    const obs = new MutationObserver((mutations) => {
      if (mutations.every(_esMutacionPropia)) return;
      programarEscaneo();
    });
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
  }

  // Exportación para pruebas unitarias en Node
  root.__AmmerSidecreerHelper = {
    detectarTablasSidecreer,
    aplicarPrellenadoLink,
    activarGuardCheckout,
  };
})(typeof window !== 'undefined' ? window : globalThis);
