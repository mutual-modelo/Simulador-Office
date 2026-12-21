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
  const mVer = indexHtml.match(/js\/firmasAmmer\.js\?v=(\d+)/);
  assert.ok(mVer && Number(mVer[1]) >= 73, 'index.html debe referenciar js/firmasAmmer.js con cache-bust >= v=73');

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
      pin_otp_verificado: true,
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
    {
      id: 'sol-sin-codigo',
      estado: 'PENDIENTE',
      nombre_solicitante: 'SIN CODIGO',
      dni_solicitante: '30999888',
      expediente_id: 'PROV-98584',
      plantilla_nombre: 'CUOTA SOCIAL (FEDEM)',
      telefono_whatsapp: '3434555777',
      pin_otp_requerido: true,
      pin_otp_verificado: false,
      canal_pin: 'email',
      created_at: '2026-12-02T14:22:00Z',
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
  assert.doesNotMatch(htmlBandeja, /Verificado/, 'La segunda fila del PIN no debe mostrar estado Verificado');
  assert.doesNotMatch(htmlBandeja, /PIN 2FA \(Email\): Enviado/, 'No debe mostrar estado Enviado sin número de PIN');
});


test('generarEnlaceFirmaMovil bloquea doble clic, deshabilita #btnGenerarFirmaPrincipal y evita duplicar solicitudes', async () => {
  const code = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
  const btnGen = makeMockEl({ disabled: false });
  const lblBtn = makeMockEl({ textContent: 'Generar Enlace de Firma' });
  const elements = new Map([
    ['btnGenerarFirmaPrincipal', btnGen],
    ['lblBtnGenerarFirmaPrincipal', lblBtn],
    ['selFirmaPlantilla', makeMockEl({ value: '' })],
    ['selFirmaCanalPin', makeMockEl({ value: 'manual' })],
    ['selFirmaEmailProvider', makeMockEl({ value: 'smtp' })],
    ['inpFirmaTelefonoWa', makeMockEl({ value: '3434111222' })],
    ['inpFirmaEmailPin', makeMockEl({ value: 'socio@gmail.com' })],
    ['chkGenReqPdf', makeMockEl({ checked: false })],
    ['chkGenReqFirma', makeMockEl({ checked: true })],
    ['firmaEnlaceGeneradoBox', makeMockEl()],
    ['firmaEnlacesListaContainer', makeMockEl()],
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

  let postCount = 0;
  let disabledDurantePost = false;
  let resolverPost = null;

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
    fetch: (url, opts) => {
      if (String(url).endsWith('/api/firmas/solicitudes') && opts && opts.method === 'POST') {
        postCount += 1;
        disabledDurantePost = btnGen.disabled === true;
        return new Promise((resolve) => {
          resolverPost = () => resolve({
            ok: true,
            status: 200,
            async json() {
              return {
                ok: true,
                solicitud_id: 'sol-unica-1',
                url_firma: 'https://mutual-modelo.github.io/Simulador-Office/firmar.html?t=unico',
                enlaces_firmantes: [{
                  solicitud_id: 'sol-unica-1',
                  etiqueta: 'Titular',
                  nombre: 'Asociado',
                  url_firma: 'https://mutual-modelo.github.io/Simulador-Office/firmar.html?t=unico',
                  orden: 1,
                }],
              };
            },
          });
        });
      }
      return Promise.resolve({ ok: true, status: 200, async json() { return { ok: true }; } });
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);

  // Simular doble clic simultáneo
  const p1 = sandbox.generarEnlaceFirmaMovil();
  const p2 = sandbox.generarEnlaceFirmaMovil();
  assert.equal(postCount, 1, 'Doble clic simultáneo solo debe disparar 1 POST /api/firmas/solicitudes');
  assert.equal(disabledDurantePost, true, '#btnGenerarFirmaPrincipal debe estar deshabilitado mientras se genera');

  resolverPost();
  await Promise.all([p1, p2]);
  assert.equal(btnGen.disabled, false, '#btnGenerarFirmaPrincipal debe volver a habilitarse al finalizar');
  assert.equal(lblBtn.textContent, 'Generar Enlace de Firma', 'Debe restaurar el texto original del botón');
});


test('generarEnlaceFirmaMovil activa requiere_pin_otp y requiere_pin_email al usar Canal Hibrido aunque los checkboxes de PIN no estén tildados', async () => {
  const code = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
  let capturedBody = null;
  const elements = new Map([
    ['btnGenerarFirmaPrincipal', makeMockEl({ disabled: false })],
    ['lblBtnGenerarFirmaPrincipal', makeMockEl({ textContent: 'Generar Enlace de Firma' })],
    ['selFirmaCanalPin', makeMockEl({ value: 'wa_link_email_pin' })],
    ['selFirmaEmailProvider', makeMockEl({ value: 'smtp' })],
    ['inpFirmaTelefonoWa', makeMockEl({ value: '3434111222' })],
    ['inpFirmaEmailPin', makeMockEl({ value: 'nafussoni@gmail.com' })],
    ['chkGenReqPdf', makeMockEl({ checked: false })],
    ['chkGenReqFirma', makeMockEl({ checked: true })],
    ['chkGenReqPin', makeMockEl({ checked: false })],
    ['chkGenReqPinEmail', makeMockEl({ checked: false })],
    ['firmaEnlaceGeneradoBox', makeMockEl()],
    ['firmaEnlacesListaContainer', makeMockEl()],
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
    fetch: async (url, opts) => {
      if (String(url).endsWith('/api/firmas/solicitudes') && opts && opts.method === 'POST') {
        capturedBody = JSON.parse(opts.body);
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              ok: true,
              solicitud_id: 'sol-hibrido-1',
              url_firma: 'https://mutual-modelo.github.io/Simulador-Office/firmar.html?t=hib',
              pin_otp: '551199',
              enlaces_firmantes: [{
                solicitud_id: 'sol-hibrido-1',
                etiqueta: 'Titular',
                nombre: 'Nicolas',
                url_firma: 'https://mutual-modelo.github.io/Simulador-Office/firmar.html?t=hib',
                pin_otp: '551199',
                canal_pin: 'email',
                orden: 1,
              }],
            };
          },
        };
      }
      return { ok: true, status: 200, async json() { return { ok: true }; } };
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);

  await sandbox.generarEnlaceFirmaMovil();
  assert.ok(capturedBody, 'Debe enviar POST /api/firmas/solicitudes');
  assert.equal(capturedBody.validaciones.requiere_pin_otp, true, 'Canal Híbrido debe activar requiere_pin_otp');
  assert.equal(capturedBody.validaciones.requiere_pin_email, true, 'Canal Híbrido debe activar requiere_pin_email');
  assert.equal(capturedBody.enviar_email_auto, true, 'Canal Híbrido debe activar enviar_email_auto');
});


test('aplicarPresetValidacionFirmas("pdf_std") marca siempre #chkGenReqPinEmail (Confirmar con PIN por Email)', () => {
  const code = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
  const chkPinEmail = makeMockEl({ checked: false });
  const elements = new Map([
    ['chkGenReqPdf', makeMockEl({ checked: false })],
    ['chkGenReqUif', makeMockEl({ checked: false })],
    ['chkGenReqDni', makeMockEl({ checked: false })],
    ['chkGenReqSelfie', makeMockEl({ checked: false })],
    ['chkGenReqVoz', makeMockEl({ checked: false })],
    ['chkGenReqFirma', makeMockEl({ checked: false })],
    ['chkGenReqGps', makeMockEl({ checked: false })],
    ['chkGenReqPin', makeMockEl({ checked: false })],
    ['chkGenReqPinEmail', chkPinEmail],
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
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    document: doc,
    addEventListener() {},
    localStorage: { getItem() { return ''; }, setItem() {}, removeItem() {} },
    navigator: {},
    location: { origin: 'https://mutual-modelo.github.io', pathname: '/Simulador-Office/', href: 'https://mutual-modelo.github.io/Simulador-Office/' },
    AMMER_API_BASE: 'https://ammer-auditor-api.onrender.com',
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);

  sandbox.aplicarPresetValidacionFirmas('pdf_std');
  assert.equal(chkPinEmail.checked, true, 'Preset pdf_std debe marcar #chkGenReqPinEmail');
});

test('generarEnlaceFirmaMovil envía X-Idempotency-Key, reintenta automáticamente ante HTTP 500 y reutiliza la misma clave en reintento manual', async () => {
  const code = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
  const elements = new Map([
    ['btnGenerarFirmaPrincipal', makeMockEl({ disabled: false })],
    ['lblBtnGenerarFirmaPrincipal', makeMockEl({ textContent: 'Generar Enlace (24h)' })],
    ['chkGenReqPdf', makeMockEl({ checked: false })],
    ['chkGenReqDni', makeMockEl({ checked: true })],
    ['chkGenReqSelfie', makeMockEl({ checked: false })],
    ['chkGenReqVoz', makeMockEl({ checked: false })],
    ['chkGenReqUif', makeMockEl({ checked: false })],
    ['chkGenReqFirma', makeMockEl({ checked: false })],
    ['chkGenReqGps', makeMockEl({ checked: false })],
    ['chkGenReqPin', makeMockEl({ checked: false })],
    ['chkGenReqPinEmail', makeMockEl({ checked: false })],
    ['selFirmaCanalPin', makeMockEl({ value: 'manual' })],
    ['inpFirmaTelefonoWa', makeMockEl({ value: '3434001122' })],
    ['inpFirmaEmailPin', makeMockEl({ value: 'test@ammer.org.ar' })],
    ['selFirmaEmailProvider', makeMockEl({ value: 'smtp' })],
    ['selFirmaExpediente', makeMockEl({ value: '' })],
    ['chkOrdenSecuencialFirma', makeMockEl({ checked: false })],
    ['inpFirmaTituloSinPdf', makeMockEl({ value: 'Validación DNI' })],
    ['firmaEnlaceGeneradoBox', makeMockEl()],
    ['lblFirmaHashOriginal', makeMockEl()],
    ['firmaEnlacesListaContainer', makeMockEl()],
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

  const calls = [];
  let mode = 'flaky_once';
  const sandbox = {
    console,
    URL,
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout() {},
    document: doc,
    addEventListener() {},
    localStorage: { getItem() { return ''; }, setItem() {}, removeItem() {} },
    navigator: {},
    location: { origin: 'https://mutual-modelo.github.io', pathname: '/Simulador-Office/', href: 'https://mutual-modelo.github.io/Simulador-Office/' },
    AMMER_API_BASE: 'https://ammer-auditor-api.onrender.com',
    getSession() { return { rol: 'admin', usuario: 'admin' }; },
    mostrarToast() {},
    fetch: async (url, opts) => {
      if (String(url).endsWith('/api/firmas/solicitudes') && opts && opts.method === 'POST') {
        const parsed = JSON.parse(opts.body);
        calls.push({ headerKey: opts.headers['X-Idempotency-Key'], bodyKey: parsed.idempotency_key });
        if (mode === 'flaky_once' && calls.length === 1) {
          return { ok: false, status: 500, async json() { return { ok: false, detail: 'Error interno del servidor.' }; } };
        }
        if (mode === 'always_500') {
          return { ok: false, status: 500, async json() { return { ok: false, detail: 'Error interno del servidor.' }; } };
        }
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              ok: true,
              solicitud_id: 'sol-idem-1',
              url_firma: 'https://mutual-modelo.github.io/Simulador-Office/firmar.html?t=abc',
              enlaces_firmantes: [{ solicitud_id: 'sol-idem-1', etiqueta: 'Titular', nombre: 'Test', url_firma: 'https://mutual-modelo.github.io/Simulador-Office/firmar.html?t=abc', orden: 1 }],
            };
          },
        };
      }
      return { ok: true, status: 200, async json() { return { ok: true }; } };
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);

  // Caso 1: primer intento 500 -> reintenta automáticamente con la misma X-Idempotency-Key y completa en 1 clic
  await sandbox.generarEnlaceFirmaMovil();
  assert.equal(calls.length, 2, 'Debe reintentar automáticamente 1 vez ante HTTP 500');
  assert.ok(calls[0].headerKey && calls[0].headerKey.startsWith('fsol_'), 'Debe generar X-Idempotency-Key');
  assert.equal(calls[0].headerKey, calls[0].bodyKey, 'Header y body deben llevar la misma clave');
  assert.equal(calls[1].headerKey, calls[0].headerKey, 'El reinteto automático debe reutilizar la misma clave');

  // Caso 2: si fallan ambos intentos y el operador presiona una 2da vez, reutiliza la misma clave para evitar duplicados
  calls.length = 0;
  mode = 'always_500';
  await sandbox.generarEnlaceFirmaMovil();
  assert.equal(calls.length, 2);
  const failedKey = calls[0].headerKey;

  mode = 'ok';
  await sandbox.generarEnlaceFirmaMovil();
  assert.equal(calls.length, 3);
  assert.equal(calls[2].headerKey, failedKey, 'Un 2do clic tras error 500 debe reutilizar la misma X-Idempotency-Key');

  // Caso 3: tras éxito, un nuevo envío genera una clave distinta
  await sandbox.generarEnlaceFirmaMovil();
  assert.equal(calls.length, 4);
  assert.notEqual(calls[3].headerKey, failedKey, 'Una nueva solicitud tras éxito debe usar una clave nueva');
});

