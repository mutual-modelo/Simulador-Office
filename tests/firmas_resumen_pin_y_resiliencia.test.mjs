import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeMockEl(initial = {}) {
  const listeners = {};
  return Object.assign(
    {
      value: '',
      checked: false,
      disabled: false,
      textContent: '',
      innerHTML: '',
      dataset: {},
      style: {},
      options: [],
      classList: {
        add() {},
        remove() {},
        toggle() {},
        contains() { return false; },
      },
      addEventListener(ev, fn) {
        if (!listeners[ev]) listeners[ev] = [];
        listeners[ev].push(fn);
      },
      dispatchEvent(ev) {
        const type = typeof ev === 'string' ? ev : ev.type;
        (listeners[type] || []).forEach((fn) => fn(ev));
      },
      setAttribute() {},
      getAttribute() { return ''; },
      querySelectorAll() { return []; },
      appendChild() {},
      focus() {},
      scrollIntoView() {},
      getContext() { return null; },
    },
    initial
  );
}

test('firmar.html elimina recuadros de Monto Neto y Plan de Cuotas de la pantalla de validación del asociado', () => {
  const html = fs.readFileSync(path.join(ROOT, 'firmar.html'), 'utf8');
  assert.doesNotMatch(html, /<div class="meta-lbl">Monto Neto<\/div>/i, 'No debe renderizar el recuadro Monto Neto');
  assert.doesNotMatch(html, /<div class="meta-lbl">Plan de Cuotas<\/div>/i, 'No debe renderizar el recuadro Plan de Cuotas');
});

test('firmar.html obtiene Turnstile antes de cubrir con overlay, usa timeouts flexibles y reintentos idempotentes en Confirmar y Firmar', () => {
  const html = fs.readFileSync(path.join(ROOT, 'firmar.html'), 'utf8');

  // Turnstile flexible: espera generosa de API + reinyección de script + TTL de token + timeout amplio
  assert.match(html, /_tsTokenCreatedAt/, 'Debe controlar vencimiento del token Turnstile precalentado');
  assert.match(html, /recargarScriptTurnstile_|createElement\('script'\)/, 'Debe reintentar inyectar script de Turnstile ante DNS/red lenta');
  assert.match(html, /esperarTurnstileApi_\(\s*(?:1[2-9]|2\d|3\d)000/, 'esperarTurnstileApi_ debe esperar >= 12s en conexiones lentas');
  assert.match(html, /focusOnWait\s*\?\s*(?:2[5-9]|3\d)000/, 'obtenerTokenTurnstile_ debe esperar >= 25s cuando focusOnWait está activo');

  // En btnConfirmarFirmar, NO debe tapar la pantalla con mostrarProcesandoGlobal_ antes de enviarCierreTramitePublico (donde se solicita Turnstile visible)
  const mClick = html.match(/getElementById\('btnConfirmarFirmar'\)\.addEventListener\('click',\s*async[\s\S]*?\}\);/);
  assert.ok(mClick, 'Debe existir handler click de btnConfirmarFirmar');
  const idxOverlay = mClick[0].indexOf('mostrarProcesandoGlobal_(');
  const idxEnviar = mClick[0].indexOf('enviarCierreTramitePublico(');
  assert.ok(idxEnviar !== -1, 'Debe invocar enviarCierreTramitePublico');
  assert.ok(
    idxOverlay === -1 || idxOverlay > idxEnviar,
    'No debe abrir mostrarProcesandoGlobal_ antes de obtener Turnstile para no bloquear un desafío interactivo de Cloudflare'
  );

  // enviarCierreTramitePublico debe tener AbortController >= 90s y reintentos ante red / 5xx / Turnstile expirado
  const mEnviar = html.match(/async function enviarCierreTramitePublico\([\s\S]*?mostrarPantallaFirmado\(data\);[\s\S]*?\n      \}/);
  assert.ok(mEnviar, 'Debe existir enviarCierreTramitePublico');
  assert.match(mEnviar[0], /AbortController/, 'enviarCierreTramitePublico debe usar AbortController con timeout generoso');
  assert.match(mEnviar[0], /(?:90000|95000|100000|110000|120000)/, 'Timeout por intento en enviarCierreTramitePublico debe ser >= 90s');
  assert.match(mEnviar[0], /maxIntentos|for\s*\(\s*let\s+intento/, 'enviarCierreTramitePublico debe reintentar automáticamente ante red lenta o 5xx');
  assert.match(mEnviar[0], /resp\.text\(\)/, 'enviarCierreTramitePublico debe parsear respuesta con resp.text() seguro ante HTML 502/503/504');
});

test('Bandeja de Documentos y Evidencia muestra en segunda fila de Acciones y Descargas el PIN/Token 2FA enviado por Email o WhatsApp', async () => {
  const code = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('js/firmasAmmer.js?v=69'), 'index.html debe actualizar js/firmasAmmer.js?v=69');

  const elements = new Map([
    ['tbodyBandejaFirmas', makeMockEl()],
    ['tbodyFirmasEliminadas', makeMockEl()],
    ['badgeTabFirmasEliminadas', makeMockEl()],
  ]);
  const doc = {
    body: makeMockEl(),
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, makeMockEl());
      return elements.get(id);
    },
    querySelectorAll() { return []; },
    createElement() { return makeMockEl(); },
    addEventListener() {},
  };

  const solicitudesMock = [
    {
      id: 'sol-email-pin',
      estado: 'PENDIENTE',
      nombre_solicitante: 'FULVIA SANTANA',
      dni_solicitante: '12431761',
      expediente_id: 'PROV-98582',
      plantilla_nombre: 'CUOTA SOCIAL (FEDEM)',
      telefono_whatsapp: '3434123456',
      pin_otp_requerido: true,
      pin_otp_codigo: '749201',
      canal_pin: 'email',
      email_pin_enmascarado: 'fu***a@gmail.com',
      created_at: '2026-12-02T14:17:00Z',
    },
    {
      id: 'sol-wa-pin',
      estado: 'LEIDO',
      nombre_solicitante: 'CARLOS WA',
      dni_solicitante: '30111222',
      expediente_id: 'PROV-98583',
      plantilla_nombre: 'CUOTA SOCIAL (FEDEM)',
      telefono_whatsapp: '3434555666',
      pin_otp_requerido: true,
      pin_otp_codigo: '318640',
      canal_pin: 'whatsapp',
      created_at: '2026-12-02T14:20:00Z',
    },
  ];

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    AbortController,
    URL,
    Blob,
    JSON,
    Math,
    Date,
    Promise,
    Error,
    TypeError,
    encodeURIComponent,
    decodeURIComponent,
    document: doc,
    addEventListener() {},
    localStorage: { getItem() { return ''; }, setItem() {}, removeItem() {} },
    navigator: {},
    location: { origin: 'https://mutual-modelo.github.io', pathname: '/Simulador-Office/', href: 'https://mutual-modelo.github.io/Simulador-Office/' },
    AMMER_API_BASE: 'https://ammer-auditor-api.onrender.com',
    getSession: () => ({ rol: 'Analista', nombre: 'Analista' }),
    showToast() {},
    fetch: async () => ({
      ok: true,
      status: 200,
      async json() { return { ok: true, solicitudes: solicitudesMock }; },
    }),
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);

  await sandbox.cargarBandejaFirmas();
  const htmlBandeja = elements.get('tbodyBandejaFirmas').innerHTML;

  assert.match(htmlBandeja, /firmas-td-actions-pin-row/, 'Debe renderizar una segunda fila .firmas-td-actions-pin-row dentro de Acciones y Descargas');
  assert.match(htmlBandeja, /749201/, 'Debe mostrar el PIN/Token 2FA enviado por Email');
  assert.match(htmlBandeja, /Email/, 'Debe indicar canal Email junto al PIN/Token');
  assert.match(htmlBandeja, /318640/, 'Debe mostrar el PIN/Token 2FA enviado por WhatsApp');
  assert.match(htmlBandeja, /WhatsApp/, 'Debe indicar canal WhatsApp junto al PIN/Token');
});
