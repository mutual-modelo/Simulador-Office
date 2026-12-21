/**
 * AMMER — Agente Silencioso Multi-PC para Sidecreer Pagos (v1.0.0)
 *
 * Corre oculto en segundo plano en una o varias PCs de la oficina (IP Argentina).
 * - Envía heartbeat y consulta cola de trabajos cada 10 s (HTTPS saliente, sin abrir puertos).
 * - El servidor garantiza exclusión mutua (lease 120 s): solo 1 PC opera a la vez.
 * - Si esta PC se apaga, otra PC encendida toma las sincronizaciones automáticamente.
 * - Usa el Google Chrome ya instalado en Windows en modo headless invisible (`channel: 'chrome'`).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = '1.2.0';
const POLL_MS = 10000;
const PORTAL_URL = 'https://pagos.sidecreer.com.ar/ords/r/inth1150/sidecreerpagos/login';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CONFIG_PATH = process.env.AMMER_AGENT_CONFIG || path.join(__dirname, 'config.json');
const LOG_PATH = path.join(__dirname, 'agent.log');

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

async function extraerTablasEnFrames(page, tipoObjetivo) {
  const frames = page.frames();
  for (const frame of frames) {
    try {
      const res = await frame.evaluate((tipo) => {
        const norm = (s) =>
          String(s || '')
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ');
        for (const tbl of Array.from(document.querySelectorAll('table'))) {
          const ths = Array.from(tbl.querySelectorAll('thead th, tr:first-child th'));
          const headers = ths.map((th) => String(th.textContent || '').trim());
          if (!headers.length) continue;
          const joined = norm(headers.join(' | '));
          const esOps = joined.includes('transaccion') && joined.includes('resultado');
          const esLinks = joined.includes('referencia') && (joined.includes('fecha de venc') || joined.includes('e-mail'));
          if ((tipo === 'operaciones' && !esOps) || (tipo === 'links' && !esLinks)) continue;

          const rows = [];
          for (const tr of Array.from(tbl.querySelectorAll('tbody tr'))) {
            const tds = Array.from(tr.querySelectorAll('td'));
            if (!tds.length) continue;
            const obj = {};
            headers.forEach((h, i) => {
              const td = tds[i];
              if (!td) return;
              const a = td.querySelector('a[href]');
              obj[h] = /link/i.test(h) && a ? a.href : String(td.textContent || '').trim();
            });
            if (Object.values(obj).some((v) => v !== '')) rows.push(obj);
          }
          if (rows.length) return rows;
        }
        return [];
      }, tipoObjetivo);
      if (Array.isArray(res) && res.length) return res;
    } catch (_) {}
  }
  return [];
}

async function sincronizarPortalReal(cfg, tipoJob) {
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
    const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: 'es-AR' });
    const page = await context.newPage();
    page.setDefaultTimeout(25000);

    await page.goto(PORTAL_URL, { waitUntil: 'networkidle' });

    const bodyText = await page.textContent('body').catch(() => '');
    if (/zona no autorizada/i.test(bodyText || '')) {
      throw new Error('Sidecreer Pagos respondió Zona no autorizada desde esta conexión.');
    }

    // Login Oracle APEX
    const userInp = page.locator('input[type="text"], input[name*="USERNAME"], input[id*="USERNAME"]').first();
    const passInp = page.locator('input[type="password"]').first();
    await userInp.fill(cfg.sidecreer_user);
    await passInp.fill(cfg.sidecreer_password);
    await page.locator('button[type="submit"], button:has-text("Ingresar"), button:has-text("Iniciar"), button:has-text("Acceder")').first().click();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    const postLoginTxt = (await page.textContent('body').catch(() => '')) || '';
    if (/credenciales|incorrect|inv[aá]lid|bloquead/i.test(postLoginTxt) && /login/i.test(page.url())) {
      const err = new Error('Sidecreer Pagos rechazó usuario o clave (revisar config.json).');
      err.esAuth = true;
      throw err;
    }

const NEXT_BTN_SELECTOR = [
  'button[title*="Siguiente"]',
  'a[title*="Siguiente"]',
  'button[aria-label*="Siguiente"]',
  'a[aria-label*="Siguiente"]',
  'button[title*="Next"]',
  'a[title*="Next"]',
  'button[aria-label*="Next"]',
  'a[aria-label*="Next"]',
  'li.a-IRR-pagination-item--next button',
  'li.a-IRR-pagination-item--next a',
  '.a-GV-pageButton--next',
  'a.t-Report-paginationLink--next',
  'button:has-text(">")',
].join(', ');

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

async function extraerTodasLasPaginas(page, tipoObjetivo, maxPaginas, deadlineMs) {
  await intentarMaximizarFilasPorPagina(page);
  const acum = [];
  const vistas = new Set();
  let ultimaFirma = '';

  for (let pag = 0; pag < maxPaginas; pag++) {
    if (Date.now() > deadlineMs) {
      log(`Límite de tiempo preventivo alcanzado en ${tipoObjetivo} (pág ${pag + 1}, ${acum.length} filas).`);
      break;
    }
    const filas = await extraerTablasEnFrames(page, tipoObjetivo);
    const firmaActual = filas.length ? JSON.stringify(filas[0]) + '|' + filas.length : '';
    let nuevas = 0;
    for (const f of filas) {
      const k = JSON.stringify(f);
      if (!vistas.has(k)) {
        vistas.add(k);
        acum.push(f);
        nuevas += 1;
      }
    }
    if (!nuevas && pag > 0) break;
    ultimaFirma = firmaActual;

    let avanzo = false;
    for (const fr of page.frames()) {
      const nextBtn = fr.locator(NEXT_BTN_SELECTOR).first();
      if ((await nextBtn.count()) && (await nextBtn.isVisible().catch(() => false)) && (await nextBtn.isEnabled().catch(() => false))) {
        const disabledAttr = await nextBtn.getAttribute('disabled').catch(() => null);
        const ariaDisabled = await nextBtn.getAttribute('aria-disabled').catch(() => null);
        if (disabledAttr !== null || ariaDisabled === 'true') continue;

        await nextBtn.click().catch(() => {});
        // Esperar dinámicamente hasta 4 s a que cambie la primera fila de la tabla
        for (let w = 0; w < 10; w++) {
          await page.waitForTimeout(400);
          const check = await extraerTablasEnFrames(page, tipoObjetivo);
          const firmaNueva = check.length ? JSON.stringify(check[0]) + '|' + check.length : '';
          if (firmaNueva && firmaNueva !== ultimaFirma) break;
        }
        avanzo = true;
        break;
      }
    }
    if (!avanzo) break;
  }
  return acum;
}

    let operaciones = [];
    let links = [];
    const deadlineMs = Date.now() + 100000;

    // 1) Mis Operaciones (todas las páginas disponibles, hasta 150)
    if (tipoJob === 'SYNC_TODO' || tipoJob === 'AUTO_SYNC' || tipoJob === 'SYNC_OPERACIONES') {
      const btnOps = page.locator('text=Mis Operaciones').first();
      if (await btnOps.count()) {
        await btnOps.click();
        await page.waitForTimeout(2200);
        operaciones = await extraerTodasLasPaginas(page, 'operaciones', 150, deadlineMs);
        // Cerrar modal APEX si está abierto
        const btnCerrar = page.locator('button:has-text("Cerrar"), button.ui-dialog-titlebar-close').first();
        if (await btnCerrar.count()) {
          await btnCerrar.click().catch(() => {});
          await page.waitForTimeout(700);
        }
      }
    }

    // 2) Links Enviados (todas las páginas disponibles, hasta 50)
    if (tipoJob === 'SYNC_TODO' || tipoJob === 'AUTO_SYNC' || tipoJob === 'SYNC_LINKS') {
      const btnLinks = page.locator('text=Links enviados').first();
      if (await btnLinks.count()) {
        await btnLinks.click();
        await page.waitForTimeout(2200);
        links = await extraerTodasLasPaginas(page, 'links', 50, deadlineMs);
      }
    }

    return {
      operaciones,
      links,
      mensaje: `Sincronización headless OK (${operaciones.length} ops, ${links.length} links) desde ${os.hostname()}`,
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

async function ejecutarJob(cfg, job) {
  log(`Tomado job ${job.id} (${job.tipo} · prueba=${Boolean(job.es_prueba)})`);
  try {
    if (job.tipo === 'PING_TEST') {
      await apiPost(cfg, `/api/sidecreer/agent/jobs/${job.id}/completar`, {
        operaciones: [],
        links: [],
        mensaje: `Pong OK desde ${os.hostname()} (v${VERSION})`,
      });
      log(`Job PING_TEST ${job.id} completado.`);
      return;
    }

    const res = job.es_prueba ? datosSandboxPrueba() : await sincronizarPortalReal(cfg, job.tipo);
    await apiPost(cfg, `/api/sidecreer/agent/jobs/${job.id}/completar`, res);
    log(`Job ${job.id} completado: ${res.mensaje}`);
  } catch (err) {
    log(`Error en job ${job.id}: ${err.message}`);
    await apiPost(cfg, `/api/sidecreer/agent/jobs/${job.id}/fallar`, {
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

main().catch((err) => {
  log(`Error fatal: ${err.message}`);
  process.exit(1);
});
