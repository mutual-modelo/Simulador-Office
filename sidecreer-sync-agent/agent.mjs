/**
 * AMMER — Agente Silencioso Sidecreer Pagos (v1.8.1)
 *
 * Corre oculto en segundo plano en una o varias PCs de la oficina (IP Argentina).
 * - Envía heartbeat y consulta cola de trabajos cada 10 s (HTTPS saliente, sin abrir puertos).
 * - El servidor garantiza exclusión mutua (lease 300 s con renovación en vivo): solo 1 PC opera a la vez.
 * - Si esta PC se apaga, otra PC encendida toma las sincronizaciones automáticamente.
 * - Soporta Oracle APEX Universal Theme completo:
 *   * Interactive Grid (.a-GV con .a-GV-w-frozen + .a-GV-w-scroll y/o modelo JS APEX)
 *   * Sticky Header (.t-fht-wrapper)
 *   * Interactive Report / Classic Report (<table>)
 *   * Paginación completa 1..N + model.fetchAll()/scroll, APEX Date Picker inclusivo (hoy+1) y anti rate-limit.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const VERSION = '1.8.1';
export const DEFAULT_FECHA_DESDE_AR = '01/01/2025';
const POLL_MS = 10000;
const PORTAL_URL = 'https://pagos.sidecreer.com.ar/ords/r/inth1150/sidecreerpagos/login';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CONFIG_PATH = process.env.AMMER_AGENT_CONFIG || path.join(__dirname, 'config.json');
const LOG_PATH = path.join(__dirname, 'agent.log');
const DEBUG_SHOT_PATH = path.join(__dirname, 'last_debug.png');

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  try {
    if (fs.existsSync(LOG_PATH) && fs.statSync(LOG_PATH).size > 2 * 1024 * 1024) {
      fs.writeFileSync(LOG_PATH, '');
    }
    fs.appendFileSync(LOG_PATH, line, 'utf8');
  } catch (_) {}
  if (process.stdout.isTTY) process.stdout.write(line);
}

function cargarConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    throw new Error(`No se encontró ${CONFIG_PATH}. Ejecutá INSTALAR_AGENTE.bat primero.`);
  }
  const cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  if (!cfg.api_base || !cfg.agent_token) {
    throw new Error('config.json incompleto: requiere api_base y agent_token.');
  }
  cfg.api_base = String(cfg.api_base).replace(/\/+$/, '');
  return cfg;
}

async function apiPost(cfg, route, body) {
  const resp = await fetch(`${cfg.api_base}${route}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Sidecreer-Agent-Token': cfg.agent_token,
    },
    body: JSON.stringify(body || {}),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(data.detail || `HTTP ${resp.status}`);
    err.status = resp.status;
    throw err;
  }
  return data;
}

/**
 * Función pura ejecutada dentro del navegador (frame.evaluate) y también exportable
 * para pruebas unitarias en Node sobre DOM real / simulado de Oracle APEX.
 */
export function extraerTablaSidecreerEnDocumento(tipo, docOverride) {
  const doc = docOverride || document;
  const norm = (s) =>
    String(s || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ');

  const coincideTipo = (headers) => {
    const joined = norm((headers || []).join(' | '));
    if (!joined) return false;
    if (tipo === 'operaciones') {
      if (joined.includes('transaccion') && joined.includes('resultado')) return true;
      if (
        (joined.includes('transaccion') || joined.includes('autorizacion') || joined.includes('tarjeta')) &&
        (joined.includes('importe') || joined.includes('resultado'))
      ) {
        return true;
      }
      return false;
    }
    if (tipo === 'links') {
      if (joined.includes('referencia') && (joined.includes('fecha de venc') || joined.includes('e-mail') || joined.includes('email'))) return true;
      if (joined.includes('link') && (joined.includes('referencia') || joined.includes('producto') || joined.includes('venc'))) return true;
      return false;
    }
    return false;
  };

  const leerHeadersTabla = (tbl) => {
    if (!tbl) return [];
    let ths = Array.from(tbl.querySelectorAll('thead th'));
    if (!ths.length) {
      const firstRow = tbl.querySelector('tr');
      if (firstRow) ths = Array.from(firstRow.querySelectorAll('th'));
    }
    return ths.map((th) => String(th.textContent || '').replace(/[↓↑≡▲▼]/g, '').replace(/\s+/g, ' ').trim());
  };

  const leerValorCelda = (td, key) => {
    if (!td) return '';
    const a = td.querySelector('a[href]');
    const btnUrl = td.querySelector('[data-link-url]');
    if (/link/i.test(String(key || '')) && (a || btnUrl)) {
      const rawHref = a && a.href ? String(a.href).trim() : '';
      const rawData = btnUrl && btnUrl.getAttribute('data-link-url') ? String(btnUrl.getAttribute('data-link-url')).trim() : '';
      if (/^https?:\/\//i.test(rawHref)) return rawHref;
      if (/^https?:\/\//i.test(rawData)) return rawData;
      const txt = String(td.textContent || '').replace(/\s+/g, ' ').trim();
      return /^https?:\/\//i.test(txt) ? txt : '';
    }
    return String(td.textContent || '').replace(/\s+/g, ' ').trim();
  };

  const extraerDePar = (hdrTable, bodyTable) => {
    if (!hdrTable || !bodyTable) return [];
    const headers = leerHeadersTabla(hdrTable);
    if (!headers.length || headers.every((h) => !h) || !coincideTipo(headers)) return [];

    const bodyRows = Array.from(bodyTable.querySelectorAll('tbody tr'));
    const rows = [];
    for (const tr of bodyRows) {
      if (tr.querySelector('th') && !tr.querySelector('td')) continue;
      const tds = Array.from(tr.querySelectorAll('td'));
      if (!tds.length) continue;
      const obj = {};
      headers.forEach((h, i) => {
        const key = h || `col_${i + 1}`;
        obj[key] = leerValorCelda(tds[i], key);
      });
      if (Object.values(obj).some((v) => String(v || '').trim() !== '')) rows.push(obj);
    }
    return rows;
  };

  const leerRangoPaginacion = (rootEl) => {
    const scope = rootEl || doc;
    const sels = [
      '.a-GV-pageRange',
      '.a-IRR-pagination-label',
      '.t-Report-paginationText',
      '.a-GV-status',
    ];
    for (const s of sels) {
      const el = scope.querySelector(s);
      if (el) {
        const t = String(el.textContent || '').replace(/\s+/g, ' ').trim();
        if (t) return t;
      }
    }
    const bodyTxt = String((scope.textContent || '')).replace(/\s+/g, ' ');
    const m = bodyTxt.match(/\b\d+\s*[-–]\s*\d+\s+(?:de|of)\s+\d+\b/i);
    return m ? m[0] : '';
  };

  // 1) Oracle APEX Interactive Grid (.a-GV): fusiona .a-GV-w-frozen + .a-GV-w-scroll
  //    (Evita el bug clásico donde querySelector('.a-GV-hdr table') agarra el frozen vacío)
  for (const gv of Array.from(doc.querySelectorAll('.a-GV'))) {
    const frozenHdrTbl = gv.querySelector('.a-GV-hdr .a-GV-w-frozen table');
    const scrollHdrTbl = gv.querySelector('.a-GV-hdr .a-GV-w-scroll table');
    const frozenBdyTbl = gv.querySelector('.a-GV-bdy .a-GV-w-frozen table');
    const scrollBdyTbl = gv.querySelector('.a-GV-bdy .a-GV-w-scroll table');

    const frozenHeaders = leerHeadersTabla(frozenHdrTbl);
    const scrollHeaders = leerHeadersTabla(scrollHdrTbl);
    const mergedHeaders = [...frozenHeaders, ...scrollHeaders];

    if (mergedHeaders.some(Boolean) && coincideTipo(mergedHeaders)) {
      const frozenTrs = frozenBdyTbl
        ? Array.from(frozenBdyTbl.querySelectorAll('tbody tr')).filter((tr) => tr.querySelector('td'))
        : [];
      const scrollTrs = scrollBdyTbl
        ? Array.from(scrollBdyTbl.querySelectorAll('tbody tr')).filter((tr) => tr.querySelector('td'))
        : [];

      const frozenById = new Map();
      frozenTrs.forEach((tr) => {
        const rid = tr.getAttribute('data-id');
        if (rid) frozenById.set(rid, tr);
      });

      const totalTrs = Math.max(scrollTrs.length, frozenTrs.length);
      const rows = [];
      for (let idx = 0; idx < totalTrs; idx++) {
        const sTr = scrollTrs[idx] || null;
        const rid = sTr ? sTr.getAttribute('data-id') : null;
        const fTr = (rid && frozenById.get(rid)) || frozenTrs[idx] || null;
        const fTds = fTr ? Array.from(fTr.querySelectorAll('td')) : [];
        const sTds = sTr ? Array.from(sTr.querySelectorAll('td')) : [];

        const obj = {};
        frozenHeaders.forEach((h, i) => {
          const key = h || `fcol_${i + 1}`;
          obj[key] = leerValorCelda(fTds[i], key);
        });
        scrollHeaders.forEach((h, i) => {
          const key = h || `col_${i + 1}`;
          obj[key] = leerValorCelda(sTds[i], key);
        });
        if (Object.values(obj).some((v) => String(v || '').trim() !== '')) rows.push(obj);
      }
      if (rows.length) {
        return { rows, rangeText: leerRangoPaginacion(gv.closest('.a-IG') || gv), source: 'apex-ig-dom' };
      }
    }

    // Fallback dentro de .a-GV: primer header no-vacío + primer body no-vacío
    const hdrTables = Array.from(gv.querySelectorAll('.a-GV-hdr table')).filter((t) => leerHeadersTabla(t).some(Boolean));
    const bdyTables = Array.from(gv.querySelectorAll('.a-GV-bdy table')).filter((t) => t.querySelectorAll('tbody tr td').length > 0);
    for (const hTbl of hdrTables) {
      for (const bTbl of bdyTables) {
        const rows = extraerDePar(hTbl, bTbl);
        if (rows.length) {
          return { rows, rangeText: leerRangoPaginacion(gv.closest('.a-IG') || gv), source: 'apex-ig-fallback' };
        }
      }
    }
  }

  // 2) Oracle APEX Interactive Grid JS Model (cuando existe window.apex.region)
  try {
    const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
    if (win && win.apex && typeof win.apex.region === 'function') {
      for (const igEl of Array.from(doc.querySelectorAll('.a-IG[id], [id$="_ig"]'))) {
        try {
          const rid = igEl.id.replace(/_ig$/, '');
          const reg = win.apex.region(rid) || win.apex.region(igEl.id);
          const widget = reg && typeof reg.widget === 'function' ? reg.widget() : null;
          const gridView = widget && typeof widget.interactiveGrid === 'function' ? widget.interactiveGrid('getViews', 'grid') : null;
          const model = gridView && gridView.model;
          const cols = gridView && gridView.getColumns ? gridView.getColumns() : [];
          if (!model || !Array.isArray(cols) || !cols.length) continue;
          const visCols = cols.filter((c) => c && c.heading && !c.hidden);
          const headers = visCols.map((c) => String(c.heading || '').replace(/<[^>]+>/g, '').trim());
          if (!coincideTipo(headers)) continue;
          const rows = [];
          model.forEach((rec) => {
            const obj = {};
            visCols.forEach((c, idx) => {
              const rawVal = model.getValue(rec, c.property || c.name);
              const val = rawVal && typeof rawVal === 'object' ? (rawVal.d ?? rawVal.v ?? '') : rawVal;
              obj[headers[idx]] = String(val == null ? '' : val).trim();
            });
            if (Object.values(obj).some((v) => String(v || '').trim() !== '')) rows.push(obj);
          });
          if (rows.length) {
            return { rows, rangeText: leerRangoPaginacion(igEl), source: 'apex-ig-model' };
          }
        } catch (_) {}
      }
    }
  } catch (_) {}

  // 3) Tablas divididas Oracle APEX Sticky Header (.t-fht-wrapper)
  for (const wrap of Array.from(doc.querySelectorAll('.t-fht-wrapper'))) {
    const hdr = wrap.querySelector('.t-fht-thead table');
    const bdy = wrap.querySelector('.t-fht-tbody table');
    const rows = extraerDePar(hdr, bdy);
    if (rows.length) {
      return { rows, rangeText: leerRangoPaginacion(wrap.parentElement || doc), source: 'apex-fht' };
    }
  }

  // 4) Tablas estándar (APEX IRR sin sticky header y Classic Reports)
  for (const tbl of Array.from(doc.querySelectorAll('table'))) {
    const rows = extraerDePar(tbl, tbl);
    if (rows.length) {
      return { rows, rangeText: leerRangoPaginacion(tbl.parentElement || doc), source: 'table' };
    }
  }

  return { rows: [], rangeText: '', source: '' };
}

async function extraerTablasEnFrames(page, tipoObjetivo) {
  const frames = page.frames();
  for (const frame of frames) {
    try {
      const res = await frame.evaluate(extraerTablaSidecreerEnDocumento, tipoObjetivo);
      if (res && Array.isArray(res.rows) && res.rows.length) {
        return {
          frame,
          rows: res.rows,
          rangeText: res.rangeText || '',
          source: res.source || '',
        };
      }
    } catch (_) {}
  }
  return { frame: null, rows: [], rangeText: '', source: '' };
}

async function diagnosticarPagina(page) {
  const info = {
    url: page.url(),
    title: await page.title().catch(() => ''),
    frames: page.frames().length,
    tables: [],
    menus: [],
    grids: 0,
  };
  for (const fr of page.frames()) {
    try {
      const fInfo = await fr.evaluate(() => {
        const grids = document.querySelectorAll('.a-GV, .a-IG').length;
        const hdrs = Array.from(document.querySelectorAll('table'))
          .map((t) => Array.from(t.querySelectorAll('th')).map((th) => String(th.textContent || '').trim()).filter(Boolean).slice(0, 10))
          .filter((arr) => arr.length > 0);
        const clicks = Array.from(document.querySelectorAll('a, button, .t-Card-title, .a-TreeView-label'))
          .map((el) => String(el.textContent || '').trim().replace(/\s+/g, ' '))
          .filter((t) => t.length >= 3 && t.length <= 45)
          .slice(0, 15);
        return { grids, hdrs, clicks };
      });
      info.grids += fInfo.grids || 0;
      if (fInfo.hdrs.length) info.tables.push(...fInfo.hdrs.slice(0, 4));
      if (fInfo.clicks.length) info.menus.push(...fInfo.clicks.slice(0, 8));
    } catch (_) {}
  }
  info.menus = Array.from(new Set(info.menus)).slice(0, 12);
  return info;
}

async function intentarMaximizarFilasPorPagina(page) {
  for (const fr of page.frames()) {
    try {
      const changed = await fr.evaluate(() => {
        const selects = Array.from(document.querySelectorAll('select[id*="row"], select[name*="row"], select.a-IRR-selectList'));
        for (const sel of selects) {
          const opts = Array.from(sel.options || []);
          let bestVal = null;
          let bestNum = 0;
          for (const o of opts) {
            const txt = String(o.textContent || o.value || '').trim().toLowerCase();
            if (txt === 'all' || txt === 'todos' || txt === 'todas') {
              bestVal = o.value;
              bestNum = 999999;
              break;
            }
            const n = parseInt(txt.replace(/\D/g, ''), 10);
            if (Number.isFinite(n) && n > bestNum) {
              bestNum = n;
              bestVal = o.value;
            }
          }
          if (bestVal && sel.value !== bestVal && bestNum >= 50) {
            sel.value = bestVal;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
          }
        }
        return false;
      });
      if (changed) {
        await page.waitForTimeout(1800);
        return true;
      }
    } catch (_) {}
  }
  return false;
}

async function esperarSpinnerApex(page, frame, timeoutMs = 8000) {
  const scope = frame || page;
  const fin = Date.now() + timeoutMs;
  while (Date.now() < fin) {
    const cargando = await scope
      .evaluate(() => {
        const sels = ['.u-Processing', '.a-GV-loading', '.apex-page-loading', '.a-IRR-loading'];
        for (const s of sels) {
          for (const el of Array.from(document.querySelectorAll(s))) {
            const st = window.getComputedStyle(el);
            if (st && st.display !== 'none' && st.visibility !== 'hidden' && st.opacity !== '0') {
              const r = el.getBoundingClientRect();
              if (r.width > 0 || r.height > 0) return true;
            }
          }
        }
        return false;
      })
      .catch(() => false);
    if (!cargando) return;
    await page.waitForTimeout(200);
  }
}

async function pulsarBotonFiltrarSiExiste(page, targetFrame = null) {
  const frames = targetFrame
    ? [targetFrame, ...page.frames().filter((f) => f !== targetFrame)]
    : page.frames();

  // 1) Prioridad estricta: botón "Filtrar" (no confundir con "Buscar" del toolbar del Interactive Grid)
  const filtrarSel =
    'button:visible:has-text("Filtrar"), input[type="button"][value*="Filtrar" i]:visible, input[type="submit"][value*="Filtrar" i]:visible, a.t-Button:visible:has-text("Filtrar")';
  for (const fr of frames) {
    try {
      const btn = fr.locator(filtrarSel).first();
      if (await btn.count().catch(() => 0)) {
        await btn.click({ timeout: 5000 }).catch(() => {});
        log('Click automático en botón «Filtrar» dentro del modal APEX.');
        await page.waitForTimeout(600);
        await esperarSpinnerApex(page, fr, 8000);
        return true;
      }
    } catch (_) {}
  }

  // 2) Fallback: botón "Buscar" solo si no existía "Filtrar" en ningún frame
  const buscarSel =
    'button:visible:has-text("Buscar"), input[type="button"][value*="Buscar" i]:visible, input[type="submit"][value*="Buscar" i]:visible';
  for (const fr of frames) {
    try {
      const btn = fr.locator(buscarSel).first();
      if (await btn.count().catch(() => 0)) {
        await btn.click({ timeout: 5000 }).catch(() => {});
        log('Click automático en botón fallback «Buscar» dentro del modal APEX.');
        await page.waitForTimeout(600);
        await esperarSpinnerApex(page, fr, 8000);
        return true;
      }
    } catch (_) {}
  }
  return false;
}

export function formatearFechaHoyAr(ahora = new Date()) {
  try {
    const fmt = new Intl.DateTimeFormat('es-AR', {
      timeZone: 'America/Argentina/Buenos_Aires',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const parts = fmt.formatToParts(ahora);
    const dd = parts.find((p) => p.type === 'day')?.value || '01';
    const mm = parts.find((p) => p.type === 'month')?.value || '01';
    const yyyy = parts.find((p) => p.type === 'year')?.value || String(ahora.getFullYear());
    return `${dd}/${mm}/${yyyy}`;
  } catch (_) {
    const ar = new Date(ahora.getTime() - 3 * 3600 * 1000);
    return `${String(ar.getUTCDate()).padStart(2, '0')}/${String(ar.getUTCMonth() + 1).padStart(2, '0')}/${ar.getUTCFullYear()}`;
  }
}

export function fechaArAIso(fechaAr) {
  const m = String(fechaAr || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return String(fechaAr || '').trim();
  return `${m[3]}-${m[2]}-${m[1]}`;
}

/**
 * Garantiza que fecha_hasta nunca quede congelada en una fecha pasada salvo
 * que el job solicite explícitamente `forzar_fecha_hasta: true`.
 */
export function resolverFechaHastaDinamica(fechaHastaParam, forzar = false, ahora = new Date()) {
  const hoyAr = formatearFechaHoyAr(ahora);
  const raw = String(fechaHastaParam || '').trim();
  if (!raw) return hoyAr;
  if (forzar) return raw;
  const isoRaw = fechaArAIso(raw);
  const isoHoy = fechaArAIso(hoyAr);
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoRaw) && isoRaw < isoHoy) {
    return hoyAr;
  }
  return raw;
}

/**
 * Suma `dias` a una fecha en formato DD/MM/YYYY y devuelve DD/MM/YYYY.
 * Se usa con +1 día en filtros Oracle APEX donde `TO_DATE(:HASTA, 'DD/MM/YYYY')`
 * trunca a las 00:00:00 y excluye las operaciones/links creados durante el día actual.
 */
export function sumarDiasFechaAr(fechaAr, dias = 1) {
  const m = String(fechaAr || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return String(fechaAr || '').trim();
  const d = new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]) + Number(dias || 0)));
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = String(d.getUTCFullYear());
  return `${dd}/${mm}/${yyyy}`;
}

async function aplicarRangoFechasApex(page, fechaDesdeAr, fechaHastaAr, etiqueta = '', tipoTabla = '') {
  const fDesde = String(fechaDesdeAr || DEFAULT_FECHA_DESDE_AR).trim() || DEFAULT_FECHA_DESDE_AR;
  const fHastaBase = String(fechaHastaAr || formatearFechaHoyAr()).trim() || formatearFechaHoyAr();
  const fHasta = sumarDiasFechaAr(fHastaBase, 1);
  const fDesdeIso = fechaArAIso(fDesde);
  const fHastaIso = fechaArAIso(fHasta);

  const antes = tipoTabla ? await extraerTablasEnFrames(page, tipoTabla) : { rows: [], rangeText: '' };
  const firmaAntes = antes.rows.length
    ? `${antes.rangeText}|${JSON.stringify(antes.rows[0])}|${antes.rows.length}`
    : '';

  let modificados = 0;
  let matchedFrame = null;
  for (const fr of page.frames()) {
    try {
      const resFrame = await fr.evaluate(({ fDesde, fHasta, fDesdeIso, fHastaIso }) => {
        const visibles = Array.from(document.querySelectorAll('input')).filter((el) => {
          const t = String(el.type || 'text').toLowerCase();
          if (!['text', 'date', 'search', ''].includes(t)) return false;
          if (el.disabled || el.readOnly) return false;
          const st = window.getComputedStyle(el);
          if (!st || st.display === 'none' || st.visibility === 'hidden') return false;
          const r = el.getBoundingClientRect();
          return r.width > 20 && r.height > 10;
        });

        const textoDe = (el) => {
          const id = el.id || '';
          const baseId = id.replace(/_input$/i, '');
          const picker = el.closest('a-date-picker, .apex-item-datepicker-jet');
          const pickerId = (picker && picker.id) || '';
          const lbl =
            (id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) ||
            (baseId && document.querySelector(`label[for="${CSS.escape(baseId)}"]`)) ||
            (pickerId && document.querySelector(`label[for="${CSS.escape(pickerId)}"]`)) ||
            null;
          const fieldWrap = el.closest('.t-Form-fieldContainer, .apex-item-wrapper, .t-Form-inputContainer, td');
          const wrapLbl = fieldWrap ? fieldWrap.querySelector('label, .t-Form-label') : null;
          return `${id} ${baseId} ${pickerId} ${el.name || ''} ${el.placeholder || ''} ${el.getAttribute('aria-label') || ''} ${lbl?.textContent || ''} ${wrapLbl?.textContent || ''}`.toLowerCase();
        };

        const esFecha = (el) => {
          const t = String(el.type || '').toLowerCase();
          if (t === 'date') return true;
          if (el.closest('a-date-picker, .apex-item-datepicker-jet, .apex-item-group--date-picker')) return true;
          const cls = String(el.className || '').toLowerCase();
          if (cls.includes('date') || cls.includes('calendar') || cls.includes('hasdatepicker')) return true;
          const fieldWrap = el.closest('.t-Form-fieldContainer, .apex-item-wrapper, td');
          if (fieldWrap && fieldWrap.querySelector('button.a-Button--calendar, .ui-datepicker-trigger, button[aria-label*="calendar" i], button[title*="fecha" i]')) {
            return true;
          }
          const val = String(el.value || '').trim();
          if (/^\d{2}[/-]\d{2}[/-]\d{4}$/.test(val) || /^\d{4}-\d{2}-\d{2}$/.test(val)) return true;
          const meta = textoDe(el);
          return /fecha|desde|hasta|from|to|f_des|f_has|vigencia/.test(meta);
        };

        const candidatos = visibles.filter(esFecha);
        let inpDesde = candidatos.find((el) => /desde|inicio|from|f_des|fecha_d/.test(textoDe(el))) || null;
        let inpHasta = candidatos.find((el) => el !== inpDesde && /hasta|fin|to|f_has|fecha_h/.test(textoDe(el))) || null;
        if (!inpDesde && !inpHasta && candidatos.length >= 2) {
          inpDesde = candidatos[0];
          inpHasta = candidatos[1];
        }

        const setInput = (el, valAr, valIso) => {
          if (!el) return { ok: false, id: '', val: '' };
          const targetVal = String(el.type || '').toLowerCase() === 'date' ? valIso : valAr;
          const picker = el.closest('a-date-picker, .apex-item-datepicker-jet');
          const baseId = (picker && picker.id) || (el.id ? el.id.replace(/_input$/i, '') : '');
          let setViaApex = false;
          try {
            if (window.apex && window.apex.item) {
              const tryIds = Array.from(new Set([baseId, el.id].filter(Boolean)));
              for (const aid of tryIds) {
                const it = window.apex.item(aid);
                if (it && it.node && typeof it.setValue === 'function') {
                  it.setValue(targetVal);
                  setViaApex = true;
                  break;
                }
              }
            }
          } catch (_) {}

          const curVal = String(el.value || '').trim();
          if (!setViaApex || (curVal !== targetVal && curVal !== valIso && curVal !== valAr)) {
            const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
            if (setter) setter.call(el, targetVal);
            else el.value = targetVal;
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            el.dispatchEvent(new Event('blur', { bubbles: true }));
          }
          return { ok: true, id: el.id || el.name || '', val: String(el.value || '').trim() };
        };

        const rDesde = setInput(inpDesde, fDesde, fDesdeIso);
        const rHasta = setInput(inpHasta, fHasta, fHastaIso);
        const cnt = (rDesde.ok ? 1 : 0) + (rHasta.ok ? 1 : 0);
        return {
          cnt,
          desdeId: rDesde.id,
          hastaId: rHasta.id,
          desdeVal: rDesde.val,
          hastaVal: rHasta.val,
        };
      }, { fDesde, fHasta, fDesdeIso, fHastaIso });

      if (resFrame && resFrame.cnt > 0) {
        modificados += resFrame.cnt;
        matchedFrame = fr;
        // Respaldo Playwright si algún widget APEX rechazó la asignación por DOM
        const asegurarValor = async (id, esperado) => {
          if (!id) return;
          const loc = fr.locator(`[id="${id}"]`).first();
          if (!(await loc.count().catch(() => 0))) return;
          const actual = String((await loc.inputValue().catch(() => '')) || '').trim();
          if (actual !== esperado && actual !== fechaArAIso(esperado)) {
            await loc.click({ timeout: 3000 }).catch(() => {});
            await loc.fill(esperado).catch(() => {});
            await loc.press('Tab').catch(() => {});
          }
        };
        if (resFrame.desdeId && resFrame.desdeVal !== fDesde && resFrame.desdeVal !== fDesdeIso) {
          await asegurarValor(resFrame.desdeId, fDesde);
        }
        if (resFrame.hastaId && resFrame.hastaVal !== fHasta && resFrame.hastaVal !== fHastaIso) {
          await asegurarValor(resFrame.hastaId, fHasta);
        }
        log(`Rango fechas APEX (${etiqueta || 'tabla'}) aplicado: ${fDesde} -> ${fHasta} [campos: ${resFrame.desdeId || '-'}, ${resFrame.hastaId || '-'}]`);
        break;
      }
    } catch (_) {}
  }

  if (modificados > 0) {
    await page.waitForTimeout(350);
    const clickOk = await pulsarBotonFiltrarSiExiste(page, matchedFrame);
    if (clickOk) {
      await page.waitForLoadState('networkidle', { timeout: 9000 }).catch(() => {});
      await esperarSpinnerApex(page, matchedFrame, 8000);
      if (tipoTabla && firmaAntes) {
        for (let w = 0; w < 16; w++) {
          await page.waitForTimeout(300);
          const desp = await extraerTablasEnFrames(page, tipoTabla);
          const firmaDesp = desp.rows.length
            ? `${desp.rangeText}|${JSON.stringify(desp.rows[0])}|${desp.rows.length}`
            : '';
          if (firmaDesp && firmaDesp !== firmaAntes) break;
        }
      } else {
        await page.waitForTimeout(800);
      }
      if (matchedFrame) {
        const hayErrorFecha = await matchedFrame
          .evaluate(() => {
            const errs = Array.from(document.querySelectorAll('.t-Form-error, .a-Notification--error, #APEX_ERROR_MESSAGE'));
            return errs.some((el) => {
              const st = window.getComputedStyle(el);
              return st && st.display !== 'none' && st.visibility !== 'hidden' && String(el.textContent || '').trim().length > 0;
            });
          })
          .catch(() => false);
        if (hayErrorFecha) {
          log(`Aviso APEX al filtrar con Fecha Hasta ${fHasta}: reintentando con Fecha Hasta vacía para incluir el día actual.`);
          await matchedFrame
            .evaluate(() => {
              const visibles = Array.from(document.querySelectorAll('input')).filter((el) => !el.disabled && !el.readOnly);
              const inpHasta = visibles.find((el) => /hasta|f_has|fhas|fecha_h/i.test(`${el.id} ${el.name}`));
              if (inpHasta) {
                if (window.apex && window.apex.item && inpHasta.id) {
                  try { window.apex.item(inpHasta.id.replace(/_input$/i, '')).setValue(''); } catch (_) {}
                }
                inpHasta.value = '';
                inpHasta.dispatchEvent(new Event('change', { bubbles: true }));
              }
            })
            .catch(() => {});
          await pulsarBotonFiltrarSiExiste(page, matchedFrame);
          await page.waitForLoadState('networkidle', { timeout: 9000 }).catch(() => {});
          await esperarSpinnerApex(page, matchedFrame, 8000);
        }
      }
    }
  }
  return { modificados, fechaDesde: fDesde, fechaHasta: fHasta, frame: matchedFrame };
}

async function esperarTablaEnFrames(page, tipoObjetivo, timeoutMs = 12000) {
  const fin = Date.now() + timeoutMs;
  while (Date.now() < fin) {
    const res = await extraerTablasEnFrames(page, tipoObjetivo);
    if (res.rows.length) return res;
    await page.waitForTimeout(450);
  }
  return { frame: null, rows: [], rangeText: '', source: '' };
}

export function esTextoRateLimitSidecreer(texto) {
  return /demasiadas\s+peticiones|too\s+many\s+requests|en\s+poco\s+tiempo\.\s*espere/i.test(String(texto || ''));
}

async function verificarRateLimitSidecreer(page, permitirReintento = true) {
  const leerBody = async () => {
    try {
      return await page.evaluate(() => String((document.body && document.body.innerText) || '').trim());
    } catch (_) {
      return '';
    }
  };
  let txt = await leerBody();
  if (!esTextoRateLimitSidecreer(txt)) return false;

  log('Rate-limit detectado en Sidecreer Pagos: "Demasiadas peticiones en poco tiempo. Espere."');
  if (permitirReintento) {
    log('Esperando 20 s antes de recargar una vez para superar el límite temporal...');
    await page.waitForTimeout(20000);
    await page.reload({ waitUntil: 'networkidle', timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(1500);
    txt = await leerBody();
    if (!esTextoRateLimitSidecreer(txt)) {
      log('Recarga tras pausa de rate-limit exitosa.');
      return false;
    }
  }
  await page.screenshot({ path: DEBUG_SHOT_PATH, fullPage: true }).catch(() => {});
  throw new Error(
    'Sidecreer Pagos limitó temporalmente las peticiones ("Demasiadas peticiones en poco tiempo. Espere."). Reintentá en 2 minutos.'
  );
}

async function clickearMenuPorTexto(page, regexTextos, timeoutMs = 10000, verificarAperturaFn = null) {
  const intentarClickItem = async (item) => {
    try {
      await item.click({ timeout: 3500 });
      return true;
    } catch (_) {}
    try {
      await item.click({ force: true, timeout: 2500 });
      return true;
    } catch (_) {}
    try {
      await item.evaluate((el) => {
        if (typeof el.click === 'function') el.click();
      });
      return true;
    } catch (_) {
      return false;
    }
  };

  const intentarEnFrames = async () => {
    for (const fr of page.frames()) {
      for (const rx of regexTextos) {
        const candidates = [
          fr.locator('a, button, .a-TreeView-label, .t-Card-wrap, .t-Card, [role="treeitem"], [role="menuitem"], [role="button"]').filter({ hasText: rx }),
          fr.getByText(rx),
        ];
        for (const loc of candidates) {
          const count = await loc.count().catch(() => 0);
          for (let i = 0; i < Math.min(count, 8); i++) {
            const item = loc.nth(i);
            if (!(await item.isVisible().catch(() => false))) continue;
            const okClick = await intentarClickItem(item);
            if (!okClick) continue;
            if (!verificarAperturaFn) return true;
            for (let w = 0; w < 6; w++) {
              await page.waitForTimeout(300);
              if (await verificarAperturaFn().catch(() => false)) return true;
            }
          }
        }
      }
    }
    return false;
  };

  const fin = Date.now() + timeoutMs;
  let intentoNav = false;
  while (Date.now() < fin) {
    if (await intentarEnFrames()) return true;
    if (!intentoNav) {
      intentoNav = true;
      const navBtn = page.locator('#t_Button_navControl, button.t-Button--headerTree, button[aria-label*="Menu" i], button[title*="Menu" i]').first();
      if ((await navBtn.count().catch(() => 0)) && (await navBtn.isVisible().catch(() => false))) {
        await navBtn.click({ timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(900);
        if (await intentarEnFrames()) return true;
      }
    }
    await page.waitForTimeout(450);
  }
  return false;
}

async function esperarHomeRenderizado(page, timeoutMs = 15000) {
  await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {});
  await page.waitForLoadState('load', { timeout: 10000 }).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  const fin = Date.now() + timeoutMs;
  while (Date.now() < fin) {
    const estado = await page
      .evaluate(() => {
        const txt = (document.body && document.body.innerText ? document.body.innerText : '').trim();
        const clicks = document.querySelectorAll('a, button, .t-Card, .a-TreeView-label').length;
        return { txt, clicks };
      })
      .catch(() => ({ txt: '', clicks: 0 }));
    if (esTextoRateLimitSidecreer(estado.txt)) return false;
    if (estado.txt.length > 30 && estado.clicks > 0) return true;
    await page.waitForTimeout(500);
  }
  return false;
}

/**
 * Avanza exactamente UNA página hacia adelante en Oracle APEX (Interactive Grid, IRR o Classic Report).
 * Nunca presiona '>|' (última página).
 */
async function clickSiguientePaginaEnFrame(frame) {
  if (!frame) return false;
  try {
    return await frame.evaluate(() => {
      const estaHabilitado = (el) => {
        if (!el) return false;
        const st = window.getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden' || st.pointerEvents === 'none') return false;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return false;
        if (el.disabled || el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return false;
        if (el.classList && (el.classList.contains('is-disabled') || el.classList.contains('disabled'))) return false;
        return true;
      };

      // 1) Selectores explícitos de "página siguiente" (case-insensitive)
      const explicitSels = [
        '.a-GV-pagination button.js-pg-next',
        'button.a-GV-pageButton--next',
        'button[data-action="page-next"]',
        'li.a-IRR-pagination-item--next button',
        'li.a-IRR-pagination-item--next a',
        'a.t-Report-paginationLink--next',
        'button[title*="siguiente" i]',
        'a[title*="siguiente" i]',
        'button[aria-label*="siguiente" i]',
        'a[aria-label*="siguiente" i]',
        'button[title*="next" i]',
        'a[title*="next" i]',
        'button[aria-label*="next" i]',
        'a[aria-label*="next" i]',
      ];
      for (const sel of explicitSels) {
        const els = Array.from(document.querySelectorAll(sel));
        for (const el of els) {
          const title = String(el.getAttribute('title') || el.getAttribute('aria-label') || '').toLowerCase();
          if (title.includes('ultim') || title.includes('últim') || title.includes('last')) continue;
          if (estaHabilitado(el)) {
            el.click();
            return true;
          }
        }
      }

      // 2) Botón con texto exacto '>' o '›' (excluyendo '>|' y '>>')
      const allBtns = Array.from(document.querySelectorAll('button, a'));
      for (const el of allBtns) {
        const txt = String(el.textContent || '').replace(/\s+/g, '').trim();
        if ((txt === '>' || txt === '›') && estaHabilitado(el)) {
          el.click();
          return true;
        }
      }

      // 3) Paginación numérica APEX IG: buscar página activa y clickear número N+1
      const pagWraps = Array.from(document.querySelectorAll('.a-GV-pagination, .a-IRR-pagination, .t-Report-pagination'));
      for (const wrap of pagWraps) {
        const activeBtn = wrap.querySelector('[aria-current="page"], .is-active, .is-selected, .a-GV-pageButton--current');
        if (!activeBtn) continue;
        const curNum = parseInt(String(activeBtn.textContent || '').trim(), 10);
        if (!Number.isFinite(curNum)) continue;
        const nextNumStr = String(curNum + 1);
        const candidates = Array.from(wrap.querySelectorAll('button, a'));
        const nextNumBtn = candidates.find((b) => String(b.textContent || '').trim() === nextNumStr && estaHabilitado(b));
        if (nextNumBtn) {
          nextNumBtn.click();
          return true;
        }
      }

      // 4) APEX Interactive Grid con "Cargar más filas" o scroll virtual (ej. Links Enviados "Total 450")
      const loadMoreSels = [
        '.a-GV-loadMore button',
        'button.a-GV-loadMoreButton',
        'button[data-action="load-more"]',
      ];
      for (const sel of loadMoreSels) {
        const el = document.querySelector(sel);
        if (el && estaHabilitado(el)) {
          el.click();
          return true;
        }
      }
      for (const el of allBtns) {
        const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
        if (/cargar\s+m[aá]s|load\s+more/.test(txt) && estaHabilitado(el)) {
          el.click();
          return true;
        }
      }
      const scrollContainers = Array.from(
        document.querySelectorAll('.a-GV-bdy .a-GV-w-scroll, .a-GV-bdy, .a-IG-body, .t-Body-main, .t-Body-content')
      );
      for (const sc of scrollContainers) {
        if (!sc || sc.scrollHeight <= sc.clientHeight + 20) continue;
        const antesTop = sc.scrollTop;
        const maxTop = sc.scrollHeight - sc.clientHeight;
        if (antesTop + 10 < maxTop) {
          sc.scrollTop = Math.min(maxTop, antesTop + Math.max(sc.clientHeight, 700));
          sc.dispatchEvent(new Event('scroll', { bubbles: true }));
          return true;
        }
      }
      // Último recurso para scroll virtual: llevar al viewport la última fila visible + scroll de ventana
      const trs = Array.from(document.querySelectorAll('.a-GV-bdy tbody tr, table tbody tr')).filter((tr) => tr.querySelector('td'));
      if (trs.length >= 10) {
        const lastTr = trs[trs.length - 1];
        const prevWinY = window.scrollY || document.documentElement.scrollTop || 0;
        const maxWinY = Math.max(0, (document.documentElement.scrollHeight || 0) - window.innerHeight);
        try {
          lastTr.scrollIntoView({ block: 'end' });
        } catch (_) {}
        if (prevWinY + 10 < maxWinY) {
          window.scrollBy(0, Math.max(window.innerHeight, 700));
          return true;
        }
      }

      return false;
    });
  } catch (_) {
    return false;
  }
}

/**
 * Para Interactive Grids de Oracle APEX con paginación por scroll ("Total 450"),
 * solicita al modelo JS nativo de APEX (`model.fetchAll`) cargar todos los registros
 * y los devuelve ya normalizados (descartando URLs `javascript:`).
 */
async function intentarCargarTodoModeloApex(frame, tipoObjetivo, timeoutMs = 25000) {
  if (!frame) return [];
  try {
    return await frame.evaluate(
      ({ tipo, maxMs }) =>
        new Promise((resolve) => {
          const norm = (s) =>
            String(s || '')
              .trim()
              .toLowerCase()
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .replace(/\s+/g, ' ');
          const coincideTipo = (headers) => {
            const joined = norm((headers || []).join(' | '));
            if (!joined) return false;
            if (tipo === 'links') {
              return (
                (joined.includes('referencia') && (joined.includes('fecha de venc') || joined.includes('e-mail') || joined.includes('email'))) ||
                (joined.includes('link') && (joined.includes('referencia') || joined.includes('producto') || joined.includes('venc')))
              );
            }
            return (
              (joined.includes('transaccion') && joined.includes('resultado')) ||
              ((joined.includes('transaccion') || joined.includes('autorizacion') || joined.includes('tarjeta')) &&
                (joined.includes('importe') || joined.includes('resultado')))
            );
          };

          if (!window.apex || typeof window.apex.region !== 'function') {
            resolve([]);
            return;
          }

          let targetModel = null;
          let targetCols = [];
          let targetHeaders = [];
          for (const igEl of Array.from(document.querySelectorAll('.a-IG[id], [id$="_ig"]'))) {
            try {
              const rid = igEl.id.replace(/_ig$/, '');
              const reg = window.apex.region(rid) || window.apex.region(igEl.id);
              const widget = reg && typeof reg.widget === 'function' ? reg.widget() : null;
              const gridView = widget && typeof widget.interactiveGrid === 'function' ? widget.interactiveGrid('getViews', 'grid') : null;
              const model = gridView && gridView.model;
              const cols = gridView && gridView.getColumns ? gridView.getColumns() : [];
              if (!model || !Array.isArray(cols) || !cols.length) continue;
              const visCols = cols.filter((c) => c && c.heading && !c.hidden);
              const headers = visCols.map((c) => String(c.heading || '').replace(/<[^>]+>/g, '').trim());
              if (!coincideTipo(headers)) continue;
              targetModel = model;
              targetCols = visCols;
              targetHeaders = headers;
              break;
            } catch (_) {}
          }

          if (!targetModel) {
            resolve([]);
            return;
          }

          const extraerDelModelo = () => {
            const rows = [];
            try {
              targetModel.forEach((rec) => {
                const obj = {};
                targetCols.forEach((c, idx) => {
                  const key = targetHeaders[idx];
                  const rawVal = targetModel.getValue(rec, c.property || c.name);
                  let val = rawVal && typeof rawVal === 'object' ? (rawVal.d ?? rawVal.v ?? '') : rawVal;
                  let str = String(val == null ? '' : val).trim();
                  if (/link/i.test(key)) {
                    const mHref = str.match(/href\s*=\s*["'](https?:\/\/[^"']+)["']/i);
                    if (mHref) str = mHref[1];
                    else if (!/^https?:\/\//i.test(str)) str = '';
                  } else if (/<[^>]+>/.test(str)) {
                    str = str.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
                  }
                  obj[key] = str;
                });
                if (Object.values(obj).some((v) => String(v || '').trim() !== '')) rows.push(obj);
              });
            } catch (_) {}
            return rows;
          };

          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            resolve(extraerDelModelo());
          };
          const timer = setTimeout(finish, maxMs);
          if (typeof targetModel.fetchAll === 'function') {
            try {
              targetModel.fetchAll((status) => {
                if (status && status.done) {
                  clearTimeout(timer);
                  finish();
                }
              });
            } catch (_) {
              clearTimeout(timer);
              finish();
            }
          } else {
            clearTimeout(timer);
            finish();
          }
        }),
      { tipo: tipoObjetivo, maxMs: timeoutMs }
    );
  } catch (_) {
    return [];
  }
}

async function extraerTodasLasPaginas(page, tipoObjetivo, maxPaginas, deadlineMs, cfg) {
  await intentarMaximizarFilasPorPagina(page);
  const acum = [];
  const vistas = new Set();
  let ultimaFirmaFilas = '';
  let ultimoRango = '';
  let paginasLeidas = 0;
  let paginasSinNuevas = 0;
  let lastHeartbeatAt = Date.now();

  const firmaDeFilas = (rows) => {
    if (!rows || !rows.length) return '';
    return `${rows.length}|${JSON.stringify(rows[0])}|${JSON.stringify(rows[rows.length - 1])}`;
  };

  for (let pag = 0; pag < maxPaginas; pag++) {
    if (Date.now() > deadlineMs) {
      log(`Límite de tiempo preventivo alcanzado en ${tipoObjetivo} (pág ${pag + 1}, ${acum.length} filas).`);
      break;
    }

    // Renovar heartbeat y lease cada 45 s durante paginaciones largas (ej. 80 páginas)
    if (cfg && Date.now() - lastHeartbeatAt >= 45000) {
      lastHeartbeatAt = Date.now();
      apiPost(cfg, '/api/sidecreer/agent/poll', {
        hostname: os.hostname(),
        version_agente: VERSION,
        habilitar_auto_sync: false,
      }).catch(() => {});
    }

    const res = await extraerTablasEnFrames(page, tipoObjetivo);
    const filas = res.rows;
    if (res.rangeText) ultimoRango = res.rangeText;
    const firmaActualFilas = firmaDeFilas(filas);

    let nuevas = 0;
    for (const f of filas) {
      const k = JSON.stringify(f);
      if (!vistas.has(k)) {
        vistas.add(k);
        acum.push(f);
        nuevas += 1;
      }
    }
    if (filas.length) paginasLeidas += 1;
    if (pag === 0 && filas.length) {
      log(`${tipoObjetivo}: pág 1 detectada vía ${res.source || 'dom'} (${filas.length} filas · rango="${res.rangeText || '-'}")`);
    }

    const mFin = String(res.rangeText || '').match(/(\d+)\s*[-–]\s*(\d+)\s+(?:de|of)\s+(\d+)/i);
    const mTotal = String(res.rangeText || '').match(/\btotal\s+(\d+)\b/i);

    // Si es un Interactive Grid con scroll virtual ("Total 450") y pág 1 solo trajo un bloque parcial,
    // intentar cargar el total vía API nativa `model.fetchAll()` de Oracle APEX antes de caer al scroll.
    if (pag === 0 && mTotal && acum.length < Number(mTotal[1]) && res.frame) {
      const modelRows = await intentarCargarTodoModeloApex(res.frame, tipoObjetivo, 25000);
      if (Array.isArray(modelRows) && modelRows.length > acum.length) {
        // Reemplazar las filas parciales del DOM con el conjunto completo del modelo JS APEX
        // para no sumar las 35 filas iniciales del DOM + las 447 del modelo (evita 482 en lugar de 447).
        acum.length = 0;
        vistas.clear();
        for (const mf of modelRows) {
          const mk = JSON.stringify(mf);
          if (!vistas.has(mk)) {
            vistas.add(mk);
            acum.push(mf);
          }
        }
        log(`${tipoObjetivo}: carga completa vía apex-ig-model-fetchall (${acum.length} filas de Total ${mTotal[1]})`);
        if (acum.length >= Number(mTotal[1])) {
          break;
        }
      }
    }

    const faltanSegunRango = Boolean(
      (mFin && Number(mFin[2]) < Number(mFin[3])) ||
      (mTotal && acum.length < Number(mTotal[1]))
    );

    if (nuevas === 0 && pag > 0) {
      paginasSinNuevas += 1;
      const limiteSinNuevas = faltanSegunRango ? 3 : 2;
      if (paginasSinNuevas >= limiteSinNuevas) {
        log(`${tipoObjetivo}: paginación detenida tras ${paginasSinNuevas} págs sin novedades (rango="${res.rangeText || '-'}").`);
        break;
      }
    } else {
      paginasSinNuevas = 0;
    }
    ultimaFirmaFilas = firmaActualFilas;

    // Verificar si ya alcanzamos el final según rango "396 - 399 de 399" o "Total 450"
    if (mFin && Number(mFin[2]) >= Number(mFin[3])) {
      break;
    }
    if (mTotal && acum.length >= Number(mTotal[1])) {
      break;
    }

    const framesOrdenados = res.frame
      ? [res.frame, ...page.frames().filter((f) => f !== res.frame)]
      : page.frames();

    let avanzo = false;
    for (const fr of framesOrdenados) {
      // Pausa amable anti rate-limit antes de solicitar la siguiente página a Sidecreer
      await page.waitForTimeout(450);
      const clicked = await clickSiguientePaginaEnFrame(fr);
      if (!clicked) continue;

      await esperarSpinnerApex(page, fr, 6000);

      // Esperar cambio efectivo de filas visibles (máx 7 s, chequeo cada 250 ms)
      let cambioDetectado = false;
      for (let w = 0; w < 28; w++) {
        await page.waitForTimeout(250);
        const check = await extraerTablasEnFrames(page, tipoObjetivo);
        const firmaNuevaFilas = firmaDeFilas(check.rows);
        if (firmaNuevaFilas && firmaNuevaFilas !== ultimaFirmaFilas) {
          cambioDetectado = true;
          break;
        }
      }
      if (cambioDetectado) {
        avanzo = true;
        break;
      }
    }
    if (!avanzo) break;
  }

  return { rows: acum, paginasLeidas, ultimoRango };
}

async function hacerLoginApex(page, cfg) {
  await page.waitForSelector('input[type="password"]', { state: 'visible', timeout: 20000 }).catch(() => {});
  const passInp = page.locator('input[type="password"]:visible').first();
  if (!(await passInp.count())) {
    return;
  }

  const formScope = passInp.locator('xpath=ancestor::form[1]');
  const hasForm = (await formScope.count().catch(() => 0)) > 0;
  const scope = hasForm ? formScope : page;

  const userSelectors = [
    'input[id*="USERNAME" i]:visible',
    'input[name*="USERNAME" i]:visible',
    'input[id*="USUARIO" i]:visible',
    'input[placeholder*="usuario" i]:visible',
    'input[type="text"]:visible',
    'input[type="email"]:visible',
    'input:not([type]):visible',
  ];
  let userInp = null;
  for (const sel of userSelectors) {
    const loc = scope.locator(sel).first();
    if (await loc.count().catch(() => 0)) {
      userInp = loc;
      break;
    }
  }
  if (!userInp) {
    throw new Error('No se encontró el campo de usuario visible en el login de Sidecreer Pagos.');
  }

  const userMeta = await userInp.evaluate((el) => el.id || el.name || el.placeholder || 'text').catch(() => 'text');
  const passMeta = await passInp.evaluate((el) => el.id || el.name || 'password').catch(() => 'password');
  await userInp.click().catch(() => {});
  await userInp.fill('');
  await userInp.fill(cfg.sidecreer_user);
  await passInp.click().catch(() => {});
  await passInp.fill('');
  await passInp.fill(cfg.sidecreer_password);
  log(`Login APEX: campos completados (user=${userMeta}, pass=${passMeta})`);

  const loginBtnSelectors = [
    '.t-Login-buttons button:visible',
    'button:visible:has-text("Ingresar")',
    'button:visible:has-text("Iniciar")',
    'button:visible:has-text("Acceder")',
    'button:visible:has-text("Entrar")',
    'button:visible:has-text("Aceptar")',
    'button:visible:has-text("Login")',
    'button:visible:has-text("Sign In")',
    'button.t-Button--hot:visible',
    'button[type="submit"]:visible',
    'input[type="submit"]:visible',
    'a.t-Button--hot:visible',
  ];
  let clickedLabel = '';
  for (const sel of loginBtnSelectors) {
    const btn = scope.locator(sel).first();
    if (await btn.count().catch(() => 0)) {
      clickedLabel = ((await btn.textContent().catch(() => '')) || sel).trim();
      await btn.click().catch(() => {});
      break;
    }
  }
  if (!clickedLabel) {
    clickedLabel = 'Enter';
    await passInp.press('Enter').catch(() => {});
  }
  log(`Login APEX: enviado con "${clickedLabel}"`);

  let salio = false;
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(500);
    if ((await page.locator('input[type="password"]:visible').count().catch(() => 0)) === 0) {
      salio = true;
      break;
    }
  }
  if (!salio && clickedLabel !== 'Enter') {
    await passInp.press('Enter').catch(() => {});
    for (let i = 0; i < 14; i++) {
      await page.waitForTimeout(500);
      if ((await page.locator('input[type="password"]:visible').count().catch(() => 0)) === 0) {
        salio = true;
        break;
      }
    }
  }

  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1000);

  const sigueEnLogin = (await page.locator('input[type="password"]:visible').count().catch(() => 0)) > 0;
  if (sigueEnLogin) {
    await page.screenshot({ path: DEBUG_SHOT_PATH, fullPage: true }).catch(() => {});
    const alertTxt = await page
      .evaluate(() => {
        const sels = [
          '.a-Notification--error',
          '.t-Alert--danger',
          '.u-Notification--error',
          '#APEX_ERROR_MESSAGE',
          '.t-Form-error',
          '[role="alert"]',
        ];
        const parts = [];
        for (const s of sels) {
          for (const el of Array.from(document.querySelectorAll(s))) {
            const t = String(el.textContent || '').replace(/\s+/g, ' ').trim();
            if (t) parts.push(t);
          }
        }
        return Array.from(new Set(parts)).join(' | ').slice(0, 260);
      })
      .catch(() => '');

    const esErrorCred =
      Boolean(alertTxt) &&
      /incorrect|inv[aá]lid|bloquead|err[oó]ne|no\s+v[aá]lid|authentication\s+failed|credenciales\s+inv/i.test(alertTxt);

    const err = new Error(
      alertTxt
        ? `Sidecreer Pagos respondió en login: "${alertTxt}" (btn=${clickedLabel})`
        : `No se pudo salir del login de Sidecreer Pagos (URL=${page.url()}, user=${userMeta}, btn=${clickedLabel}). Ver last_debug.png.`
    );
    if (esErrorCred) err.esAuth = true;
    throw err;
  }
}

async function sincronizarPortalReal(cfg, tipoJob, jobParams = {}) {
  if (!cfg.sidecreer_user || !cfg.sidecreer_password) {
    const err = new Error('Faltan usuario/clave de Sidecreer Pagos en config.json local.');
    err.esAuth = true;
    throw err;
  }

  const fechaDesde = String((jobParams && jobParams.fecha_desde) || cfg.fecha_desde || DEFAULT_FECHA_DESDE_AR).trim() || DEFAULT_FECHA_DESDE_AR;
  const fechaHasta = resolverFechaHastaDinamica(
    jobParams && jobParams.fecha_hasta,
    Boolean(jobParams && jobParams.forzar_fecha_hasta)
  );
  log(`Rango objetivo de sincronización Sidecreer: ${fechaDesde} -> ${fechaHasta}`);

  const { chromium } = await import('playwright-core');
  let browser = null;
  try {
    try {
      browser = await chromium.launch({ channel: 'chrome', headless: true });
    } catch (_) {
      try {
        browser = await chromium.launch({ channel: 'msedge', headless: true });
      } catch (__) {
        browser = await chromium.launch({ headless: true });
      }
    }
    const context = await browser.newContext({
      ignoreHTTPSErrors: true,
      locale: 'es-AR',
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(25000);

    await page.goto(PORTAL_URL, { waitUntil: 'networkidle' });

    const bodyText = await page.textContent('body').catch(() => '');
    if (/zona no autorizada/i.test(bodyText || '')) {
      throw new Error('Sidecreer Pagos respondió Zona no autorizada desde esta conexión.');
    }
    await verificarRateLimitSidecreer(page, true);

    await hacerLoginApex(page, cfg);
    const homeOk = await esperarHomeRenderizado(page, 15000);
    await verificarRateLimitSidecreer(page, true);
    if (!homeOk) {
      await esperarHomeRenderizado(page, 10000);
      await verificarRateLimitSidecreer(page, false);
    }
    const homeUrl = page.url();
    log(`Login OK y Home renderizado -> ${homeUrl}`);

    let operaciones = [];
    let opsPags = 0;
    let links = [];
    const deadlineMs = Date.now() + 240000;

    // 1) Mis Operaciones (Oracle APEX Interactive Grid en modal iframe, hasta 250 páginas)
    if (tipoJob === 'SYNC_TODO' || tipoJob === 'AUTO_SYNC' || tipoJob === 'SYNC_OPERACIONES') {
      let yaVisible = await extraerTablasEnFrames(page, 'operaciones');
      if (!yaVisible.rows.length) {
        const abrioModalOps = async () => {
          if (page.frames().length > 1) return true;
          if ((await page.locator('.ui-dialog:visible').count().catch(() => 0)) > 0) return true;
          const t = await extraerTablasEnFrames(page, 'operaciones');
          return t.rows.length > 0;
        };
        const abrio = await clickearMenuPorTexto(page, [/mis\s+operaciones/i, /^operaciones$/i], 14000, abrioModalOps);
        log(`Click Mis Operaciones: ${abrio ? 'OK' : 'NO ENCONTRADO'} (frames=${page.frames().length}) -> ${page.url()}`);
        if (abrio) {
          await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
          await page.waitForTimeout(1000);
        }
      }
      await verificarRateLimitSidecreer(page, false);
      const rangoOps = await aplicarRangoFechasApex(page, fechaDesde, fechaHasta, 'Mis Operaciones', 'operaciones');
      yaVisible = await esperarTablaEnFrames(page, 'operaciones', 10000);
      if (!yaVisible.rows.length && rangoOps.modificados === 0) {
        const filtroClick = await pulsarBotonFiltrarSiExiste(page, rangoOps.frame || null);
        if (filtroClick) {
          await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
          yaVisible = await esperarTablaEnFrames(page, 'operaciones', 12000);
        }
      }
      const resOps = await extraerTodasLasPaginas(page, 'operaciones', 250, deadlineMs, cfg);
      operaciones = resOps.rows;
      opsPags = resOps.paginasLeidas;
      log(`Mis Operaciones extraídas: ${operaciones.length} (${opsPags} págs · rango="${resOps.ultimoRango || '-'}")`);
      if (operaciones.length === 0) {
        const diagOps = await diagnosticarPagina(page);
        log(`DIAGNÓSTICO 0 OPS: ${JSON.stringify(diagOps)}`);
        await page.screenshot({ path: DEBUG_SHOT_PATH, fullPage: true }).catch(() => {});
      }

      // Cerrar modal APEX si está abierto (tanto en top frame como dentro del iframe)
      for (const fr of page.frames()) {
        const btnCerrar = fr.locator('button.ui-dialog-titlebar-close:visible, button:visible:has-text("Cerrar")').first();
        if (await btnCerrar.count().catch(() => 0)) {
          await btnCerrar.click({ timeout: 3000 }).catch(() => {});
          await page.waitForTimeout(700);
          break;
        }
      }
    }

    // 2) Links Enviados (todas las páginas disponibles, hasta 80)
    if (tipoJob === 'SYNC_TODO' || tipoJob === 'AUTO_SYNC' || tipoJob === 'SYNC_LINKS') {
      let yaVisible = await extraerTablasEnFrames(page, 'links');
      if (!yaVisible.rows.length) {
        let abrio = await clickearMenuPorTexto(page, [/links?\s+enviados?/i, /ver\s+links?/i], 6000);
        if (!abrio && page.url() !== homeUrl) {
          await page.goto(homeUrl, { waitUntil: 'networkidle' }).catch(() => {});
          await esperarHomeRenderizado(page, 10000);
          abrio = await clickearMenuPorTexto(page, [/links?\s+enviados?/i, /ver\s+links?/i], 6000);
        }
        // Respaldo directo a la ruta conocida de Sidecreer Pagos conservando el session token
        if (!abrio) {
          const mSess = String(homeUrl || page.url()).match(/^(https?:\/\/[^/]+\/ords\/r\/[^/]+\/sidecreerpagos)\/[^?]*(\?session=\d+)/i);
          if (mSess) {
            const directLinksUrl = `${mSess[1]}/links-enviados${mSess[2]}`;
            log(`Fallback navegación directa a Links Enviados -> ${directLinksUrl}`);
            await page.goto(directLinksUrl, { waitUntil: 'networkidle' }).catch(() => {});
            abrio = true;
          }
        }
        log(`Click Links Enviados: ${abrio ? 'OK' : 'NO ENCONTRADO'} -> ${page.url()}`);
        if (abrio) {
          await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
          await page.waitForTimeout(900);
        }
      }
      await verificarRateLimitSidecreer(page, false);
      await aplicarRangoFechasApex(page, fechaDesde, fechaHasta, 'Links Enviados', 'links');
      await esperarTablaEnFrames(page, 'links', 14000);
      const resLinks = await extraerTodasLasPaginas(page, 'links', 80, deadlineMs, cfg);
      links = resLinks.rows;
      log(`Links Enviados extraídos: ${links.length} (${resLinks.paginasLeidas} págs)`);
    }

    if (operaciones.length === 0 && links.length === 0) {
      await verificarRateLimitSidecreer(page, false);
      await page.screenshot({ path: DEBUG_SHOT_PATH, fullPage: true }).catch(() => {});
      const diag = await diagnosticarPagina(page);
      log(`DIAGNÓSTICO 0 FILAS: ${JSON.stringify(diag)}`);
      return {
        operaciones,
        links,
        mensaje: `0 ops y 0 links en ${os.hostname()} (${fechaDesde}..${fechaHasta} · URL: ${diag.url} · grids: ${diag.grids}). Ver agent.log / last_debug.png.`,
      };
    }

    const sufOps = opsPags > 1 ? ` en ${opsPags} págs` : '';
    return {
      operaciones,
      links,
      mensaje: `Sincronización headless OK (${operaciones.length} ops${sufOps}, ${links.length} links · rango ${fechaDesde} → ${fechaHasta}) desde ${os.hostname()} (v${VERSION})`,
    };
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

function datosSandboxPrueba() {
  return {
    operaciones: [
      {
        Fecha: '10/06/2025',
        Importe: '$846000',
        'Origen de pago': 'Link de pago',
        'Código Plan': '3',
        Cuotas: '12',
        Tarjeta: '5049620061443153',
        'N° Transacción': '13604',
        'N° de Autorización': '6104990',
        'Com. Asociado': '',
        Resultado: 'Autorizado',
      },
      {
        Fecha: '21/05/2025',
        Importe: '$854400',
        'Origen de pago': 'Link de pago',
        'Código Plan': '3',
        Cuotas: '24',
        Tarjeta: '5049621201177198',
        'N° Transacción': '11573',
        'N° de Autorización': '-1507',
        'Com. Asociado': '',
        Resultado: 'Rechazado',
      },
    ],
    links: [
      {
        'Nro. de referencia': 'AYUDA ECONOMICA',
        Producto: 'SIDECREER 12 CUOTAS',
        Importe: '$183,210.00',
        Fecha: '21/12/2026',
        'Fecha de Venc': '22/12/2026',
        'SMS?': 'NO',
        'MAIL?': 'SI',
        'E-mail': 'comercial@ammer.com.ar',
        Link: 'https://pagos.sidecreer.com.ar/sandbox-link',
      },
    ],
    mensaje: `[SANDBOX] Sincronización de prueba ejecutada por ${os.hostname()}`,
  };
}

export function datosSandboxLinkPago(params = {}) {
  const ref = String(params.referencia || 'AYUDA ECONÓMICA').trim();
  const cod = String(params.codigo_producto || 'SIDECREER').trim();
  const cuotas = String(params.nombre_producto || params.cantidad_cuotas || '12').trim();
  const imp = Number(params.importe_numero || 0) || 183210;
  const vig = String(params.fecha_vigencia || '24/12/2026').trim();
  const email = String(params.email_comercial || 'comercial@ammer.com.ar').trim();
  const token = Math.random().toString(36).slice(2, 10);
  const url = `https://pagos.sidecreer.com.ar/sandbox-link/${token}`;
  const hoy = new Date();
  const fechaEmision = `${String(hoy.getDate()).padStart(2, '0')}/${String(hoy.getMonth() + 1).padStart(2, '0')}/${hoy.getFullYear()}`;
  const linkObj = {
    nro_referencia: ref,
    producto: `${cod} ${cuotas} CUOTAS`,
    importe: imp,
    fecha_emision: fechaEmision,
    fecha_vencimiento: vig,
    mail_enviado: 'SI',
    email_destino: email,
    link_url: url,
    asociado_dni: params.dni || null,
    asociado_nombre: params.apellido_nombre || null,
  };
  return {
    operaciones: [],
    links: [],
    link_generado: linkObj,
    mensaje: `[SANDBOX] Link de pago generado automáticamente por ${os.hostname()}`,
  };
}

async function _aceptarNotificacionesApex(page, maxPasos = 4) {
  for (let i = 0; i < maxPasos; i++) {
    let clicked = false;
    for (const fr of page.frames()) {
      const btn = fr
        .locator(
          '.ui-dialog:visible button:has-text("Aceptar"), .ui-dialog:visible button:has-text("Sí"), .ui-dialog:visible button:has-text("OK"), .ui-dialog:visible button:has-text("Confirmar"), .ui-dialog:visible button:has-text("Continuar"), .t-Alert button.t-Button--closeAlert'
        )
        .first();
      if (await btn.count().catch(() => 0)) {
        await btn.click().catch(() => {});
        clicked = true;
        await page.waitForTimeout(700);
        break;
      }
    }
    if (!clicked) break;
  }
}

async function crearLinkPagoEnPortal(cfg, params = {}) {
  if (!cfg.sidecreer_user || !cfg.sidecreer_password) {
    const err = new Error('Faltan usuario/clave de Sidecreer Pagos en config.json local.');
    err.esAuth = true;
    throw err;
  }

  const { chromium } = await import('playwright-core');
  let browser = null;
  try {
    try {
      browser = await chromium.launch({ channel: 'chrome', headless: true });
    } catch (_) {
      try {
        browser = await chromium.launch({ channel: 'msedge', headless: true });
      } catch (__) {
        browser = await chromium.launch({ headless: true });
      }
    }
    const context = await browser.newContext({
      ignoreHTTPSErrors: true,
      locale: 'es-AR',
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(25000);
    page.on('dialog', (d) => d.accept().catch(() => {}));

    await page.goto(PORTAL_URL, { waitUntil: 'networkidle' });
    const bodyText = await page.textContent('body').catch(() => '');
    if (/zona no autorizada/i.test(bodyText || '')) {
      throw new Error('Sidecreer Pagos respondió Zona no autorizada desde esta conexión.');
    }

    await hacerLoginApex(page, cfg);
    await esperarHomeRenderizado(page, 15000);
    const homeUrl = page.url();
    await _aceptarNotificacionesApex(page, 3);

    const abrio = await clickearMenuPorTexto(
      page,
      [/enviar\s+link\s+de\s+pago/i, /nuevo\s+link/i, /link\s+de\s+pago/i],
      9000
    );
    if (!abrio) {
      await page.screenshot({ path: DEBUG_SHOT_PATH, fullPage: true }).catch(() => {});
      throw new Error('No se encontró la opción "ENVIAR LINK DE PAGO" en el menú de Sidecreer Pagos.');
    }
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1000);
    await _aceptarNotificacionesApex(page, 2);

    // Completar los 6 campos del Instructivo dentro del frame del formulario
    const campos = {
      referencia: String(params.referencia || 'AYUDA ECONÓMICA').trim(),
      codigo_producto: String(params.codigo_producto || 'SIDECREER').trim(),
      nombre_producto: String(params.nombre_producto || params.cantidad_cuotas || '12').trim(),
      importe_formateado: String(params.importe_formateado || params.importe_numero || '').trim(),
      fecha_vigencia: String(params.fecha_vigencia || '').trim(),
      email_comercial: String(params.email_comercial || '').trim(),
    };

    let formFrame = null;
    let llenados = 0;
    for (const fr of page.frames()) {
      const resFill = await fr
        .evaluate((c) => {
          const norm = (s) =>
            String(s || '')
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .toLowerCase();
          const inputs = Array.from(document.querySelectorAll('input:not([type="hidden"]), textarea')).filter(
            (el) => el.offsetParent !== null && !el.disabled && !el.readOnly
          );
          if (inputs.length < 3) return { count: 0, matched: [] };

          const getLabel = (el) => {
            const parts = [el.id, el.name, el.placeholder, el.getAttribute('aria-label')];
            if (el.id) {
              const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
              if (lbl) parts.push(lbl.textContent);
            }
            const wrap = el.closest('.t-Form-fieldContainer, .apex-item-wrapper, tr, .row');
            if (wrap) {
              const l = wrap.querySelector('label, .t-Form-label');
              if (l) parts.push(l.textContent);
            }
            return norm(parts.join(' '));
          };

          const setVal = (el, val) => {
            el.focus();
            const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
            if (proto && proto.set && el.tagName === 'INPUT') proto.set.call(el, val);
            else el.value = val;
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            el.dispatchEvent(new Event('blur', { bubbles: true }));
          };

          const reglas = [
            { key: 'referencia', val: c.referencia, rx: /referencia/ },
            { key: 'codigo_producto', val: c.codigo_producto, rx: /codigo.*(producto|servicio)|cod.*prod/ },
            { key: 'nombre_producto', val: c.nombre_producto, rx: /nombre.*(producto|servicio)|descripcion.*prod/ },
            { key: 'importe_formateado', val: c.importe_formateado, rx: /importe|monto/ },
            { key: 'fecha_vigencia', val: c.fecha_vigencia, rx: /vigencia|vencimiento|fecha/ },
            { key: 'email_comercial', val: c.email_comercial, rx: /mail|correo/ },
          ];
          const usados = new Set();
          const matched = [];
          for (const r of reglas) {
            if (!r.val) continue;
            const target = inputs.find((el) => !usados.has(el) && r.rx.test(getLabel(el)));
            if (target) {
              setVal(target, r.val);
              usados.add(target);
              matched.push(r.key);
            }
          }
          // Asegurar checkbox de envío por mail si existe
          const chkMail = Array.from(document.querySelectorAll('input[type="checkbox"]')).find((el) =>
            /mail|correo/i.test(getLabel(el))
          );
          if (chkMail && !chkMail.checked) chkMail.click();
          return { count: matched.length, matched };
        }, campos)
        .catch(() => ({ count: 0, matched: [] }));

      if (resFill.count >= 3) {
        formFrame = fr;
        llenados = resFill.count;
        log(`Formulario Link de Pago completado (${resFill.count}/6): ${resFill.matched.join(', ')}`);
        break;
      }
    }

    if (!formFrame || llenados < 3) {
      await page.screenshot({ path: DEBUG_SHOT_PATH, fullPage: true }).catch(() => {});
      throw new Error(`No se pudieron identificar los campos del formulario "Enviar Link de Pago" (coincidencias: ${llenados}).`);
    }

    // Enviar formulario (un solo clic)
    const btnEnviar = formFrame
      .locator(
        'button:visible:has-text("Enviar"), button:visible:has-text("Generar"), button:visible:has-text("Crear"), button:visible:has-text("Aceptar"), input[type="submit"]:visible'
      )
      .first();
    if (!(await btnEnviar.count().catch(() => 0))) {
      await page.screenshot({ path: DEBUG_SHOT_PATH, fullPage: true }).catch(() => {});
      throw new Error('No se encontró el botón de envío en el modal "Enviar Link de Pago".');
    }
    await btnEnviar.click();
    await page.waitForTimeout(1800);
    await _aceptarNotificacionesApex(page, 4);
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});

    // 1) Intentar leer URL directamente desde la página/modal de confirmación
    let linkUrl = null;
    for (const fr of page.frames()) {
      const foundUrl = await fr
        .evaluate(() => {
          const a = Array.from(document.querySelectorAll('a[href]')).find((el) =>
            /pagos\.sidecreer|sidecreer.*link|checkout|pay/i.test(el.href)
          );
          if (a && a.href) return a.href;
          const m = (document.body.innerText || '').match(/https?:\/\/[^\s"'<>]+sidecreer[^\s"'<>]*/i);
          return m ? m[0] : null;
        })
        .catch(() => null);
      if (foundUrl) {
        linkUrl = foundUrl;
        break;
      }
    }

    // 2) Ir a "Links Enviados" para capturar la fila real recién generada y sincronizar la tabla
    let links = [];
    if (page.url() !== homeUrl) {
      await page.goto(homeUrl, { waitUntil: 'networkidle' }).catch(() => {});
      await esperarHomeRenderizado(page, 10000);
    }
    const abrioLinks = await clickearMenuPorTexto(page, [/links?\s+enviados?/i, /ver\s+links?/i], 6000);
    if (abrioLinks) {
      await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
      await esperarTablaEnFrames(page, 'links', 12000);
      const resLinks = await extraerTodasLasPaginas(page, 'links', 5, Date.now() + 45000, cfg);
      links = resLinks.rows || [];
    }

    // Buscar el link recién creado en la tabla (por email comercial o importe)
    let filaMatch = null;
    if (links.length) {
      const emailLow = campos.email_comercial.toLowerCase();
      filaMatch =
        links.find((r) => {
          const str = JSON.stringify(r).toLowerCase();
          return str.includes(emailLow) && (str.includes(campos.referencia.toLowerCase()) || str.includes('sidecreer'));
        }) || links[0];
      if (!linkUrl && filaMatch) {
        const valLink = Object.entries(filaMatch).find(([k, v]) => /link|url/i.test(k) && /^https?:\/\//i.test(String(v || '')));
        if (valLink) linkUrl = String(valLink[1]).trim();
      }
    }

    const hoy = new Date();
    const fechaEmision = `${String(hoy.getDate()).padStart(2, '0')}/${String(hoy.getMonth() + 1).padStart(2, '0')}/${hoy.getFullYear()}`;
    return {
      operaciones: [],
      links,
      link_generado: {
        nro_referencia: campos.referencia,
        producto: `${campos.codigo_producto} ${campos.nombre_producto} CUOTAS`,
        importe: Number(params.importe_numero || 0),
        fecha_emision: fechaEmision,
        fecha_vencimiento: campos.fecha_vigencia,
        mail_enviado: 'SI',
        email_destino: campos.email_comercial,
        link_url: linkUrl,
        asociado_dni: params.dni || null,
        asociado_nombre: params.apellido_nombre || null,
      },
      mensaje: linkUrl
        ? `Link de Pago generado en Sidecreer por ${os.hostname()} (${linkUrl})`
        : `Link enviado al correo comercial ${campos.email_comercial} desde ${os.hostname()} (URL pendiente en Links Enviados)`,
    };
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

export async function ejecutarJob(cfg, job, apiPostFn = apiPost) {
  log(`Tomado job ${job.id} (${job.tipo} · prueba=${Boolean(job.es_prueba)})`);
  try {
    if (job.tipo === 'PING_TEST') {
      await apiPostFn(cfg, `/api/sidecreer/agent/jobs/${job.id}/completar`, {
        operaciones: [],
        links: [],
        mensaje: `Pong OK desde ${os.hostname()} (v${VERSION})`,
      });
      log(`Job PING_TEST ${job.id} completado.`);
      return;
    }

    if (job.tipo === 'CREAR_LINK_PAGO') {
      const params = job.parametros_json || {};
      const res = job.es_prueba
        ? datosSandboxLinkPago(params)
        : await crearLinkPagoEnPortal(cfg, params);
      await apiPostFn(cfg, `/api/sidecreer/agent/jobs/${job.id}/completar`, res);
      log(`Job CREAR_LINK_PAGO ${job.id} completado: ${res.mensaje}`);
      return;
    }

    const res = job.es_prueba ? datosSandboxPrueba() : await sincronizarPortalReal(cfg, job.tipo, job.parametros_json || {});
    await apiPostFn(cfg, `/api/sidecreer/agent/jobs/${job.id}/completar`, res);
    log(`Job ${job.id} completado: ${res.mensaje}`);
  } catch (err) {
    log(`Error en job ${job.id}: ${err.message}`);
    await apiPostFn(cfg, `/api/sidecreer/agent/jobs/${job.id}/fallar`, {
      error_mensaje: String(err.message || 'Error desconocido en agente'),
      es_error_auth: Boolean(err.esAuth),
    }).catch((e) => log(`No se pudo reportar fallo: ${e.message}`));
  }
}

async function main() {
  const cfg = cargarConfig();
  log(`AMMER Agente Silencioso Sidecreer v${VERSION} iniciado en ${os.hostname()} -> ${cfg.api_base}`);

  while (true) {
    try {
      const poll = await apiPost(cfg, '/api/sidecreer/agent/poll', {
        hostname: os.hostname(),
        version_agente: VERSION,
        habilitar_auto_sync: cfg.auto_sync !== false,
      });
      if (poll && poll.job) {
        await ejecutarJob(cfg, poll.job);
      }
    } catch (err) {
      if (err.status === 401) {
        log('Token revocado o inválido (HTTP 401). Deteniendo agente hasta reinstalación.');
        process.exit(1);
      }
      log(`Error en ciclo poll: ${err.message}`);
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

const isEntrypoint =
  process.env.AMMER_AGENT_NO_AUTOSTART !== '1' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  main().catch((err) => {
    log(`Error fatal: ${err.message}`);
    process.exit(1);
  });
}
