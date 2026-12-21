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

test('index.html: Canal Híbrido (wa_link_email_pin) seleccionado por defecto en #selFirmaCanalPin y cache bust v=68', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const mVer = html.match(/js\/firmasAmmer\.js\?v=(\d+)/);
  assert.ok(mVer && Number(mVer[1]) >= 73, 'Debe actualizar js/firmasAmmer.js con cache-bust >= v=73');

  const mSel = html.match(/<select[^>]*id="selFirmaCanalPin"[^>]*>([\s\S]*?)<\/select>/);
  assert.ok(mSel, 'Debe existir #selFirmaCanalPin');
  assert.match(mSel[1], /<option\s+value="wa_link_email_pin"\s+selected[^>]*>[^<]*Canal H[íi]brido/i, 'Canal Híbrido debe estar seleccionado por defecto');
  assert.doesNotMatch(mSel[1], /<option\s+value="manual"\s+selected/i, 'manual no debe estar selected por defecto');

  const mEmailInp = html.match(/<input[^>]*id="inpFirmaEmailPin"[^>]*>/);
  assert.ok(mEmailInp, 'Debe existir #inpFirmaEmailPin');
  assert.ok(!mEmailInp[0].includes('display:none'), '#inpFirmaEmailPin debe iniciar visible para Canal Híbrido');
});

test('Rol Analista puede ver pestaña Eliminados/Cancelados y botón Cancelar/Eliminar/Desestimar en Bandeja y Ficha', async () => {
  const code = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
  const elements = new Map([
    ['btnTabFirma_generar', makeMockEl()],
    ['btnTabFirma_bandeja', makeMockEl()],
    ['btnTabFirma_eliminados', makeMockEl()],
    ['btnTabFirma_editor', makeMockEl()],
    ['btnTabFirma_regenerar', makeMockEl()],
    ['panelFirmas_generar', makeMockEl()],
    ['panelFirmas_bandeja', makeMockEl()],
    ['panelFirmas_eliminados', makeMockEl()],
    ['panelFirmas_editor', makeMockEl()],
    ['panelFirmas_regenerar', makeMockEl()],
    ['tbodyBandejaFirmas', makeMockEl()],
    ['tbodyFirmasEliminadas', makeMockEl()],
    ['badgeTabFirmasEliminadas', makeMockEl()],
    ['modalFichaSolicitudFirmaBody', makeMockEl()],
    ['modalFichaSolicitudFirmaOverlay', makeMockEl()],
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

  const solActiva = {
    id: 'sol-101',
    estado: 'PENDIENTE',
    nombre_solicitante: 'Carlos Prueba',
    dni_solicitante: '30123456',
    plantilla_nombre: 'CUOTA SOCIAL',
    telefono_whatsapp: '3434111222',
    created_at: '2026-12-01T15:00:00Z',
  };
  const solEliminada = {
    id: 'sol-102',
    estado: 'CANCELADO',
    nombre_solicitante: 'Ana Cancelada',
    dni_solicitante: '28111222',
    plantilla_nombre: 'CUOTA SOCIAL',
    baja_registro: { accion: 'CANCELADO', motivo: 'Error carga', eliminado_por_nombre: 'Juan Analista' },
    created_at: '2026-12-01T14:00:00Z',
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
    getSession: () => ({ rol: 'Analista', nombre: 'Juan Analista' }),
    showToast() {},
    fetch: async (url) => {
      if (String(url).includes('/api/firmas/solicitudes')) {
        return {
          ok: true,
          status: 200,
          async json() { return { ok: true, solicitudes: [solActiva, solEliminada] }; },
        };
      }
      return { ok: true, status: 200, async json() { return { ok: true, plantillas: [] }; } };
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);

  await sandbox.initFirmasAmmerView();
  assert.equal(elements.get('btnTabFirma_eliminados').style.display, 'inline-flex', 'Analista debe ver el botón de pestaña Eliminados/Cancelados');
  assert.equal(elements.get('btnTabFirma_editor').style.display, 'none', 'Editor debe seguir restringido a Admin');
  assert.equal(elements.get('btnTabFirma_regenerar').style.display, 'none', 'Regenerar debe seguir restringido a Admin');
  assert.notEqual(elements.get('firmasModalidadAccordion').style.display, 'none', 'Analista debe ver el desplegable Modalidad del Trámite y Validaciones de Seguridad');
  assert.notEqual(elements.get('firmaModalidadSeguridadBox').style.display, 'none', 'Analista debe ver el contenido de Modalidad del Trámite y Validaciones de Seguridad');

  sandbox.cambiarTabFirmas('eliminados');
  assert.equal(elements.get('panelFirmas_eliminados').style.display, 'block', 'Analista debe poder abrir la bandeja Eliminados/Cancelados');

  await sandbox.cargarBandejaFirmas();
  assert.match(
    elements.get('tbodyBandejaFirmas').innerHTML,
    /abrirModalBajaSolicitudFirma\('sol-101'\)/,
    'Analista debe ver el botón Cancelar/Eliminar/Desestimar en la Bandeja de Documentos y Evidencia'
  );
  assert.match(
    elements.get('tbodyFirmasEliminadas').innerHTML,
    /Ana Cancelada/,
    'Analista debe ver las fichas eliminadas/canceladas en la pestaña Eliminados/Cancelados'
  );
});

test('Generar Firma: modificar WhatsApp y Email cuando está vinculado a un expediente envía a los datos nuevos por esa vez sin alterar el expediente', async () => {
  const code = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
  const expedienteOriginal = {
    id: 'EXP-555',
    id_definitivo: '555',
    solicitante: {
      nombre: 'MARIA ORIGINAL',
      dni: '32444555',
      celular: '3434111111',
      email: 'original@gmail.com',
    },
    prestamo: { monto: 100000, cuotas: 12 },
  };

  let capturedPostBody = null;
  const elements = new Map([
    ['selFirmaPlantilla', makeMockEl({ value: 'tpl-1' })],
    ['selFirmaExpediente', makeMockEl({ value: 'EXP-555' })],
    ['selFirmaCanalPin', makeMockEl({ value: 'wa_link_email_pin' })],
    ['selFirmaEmailProvider', makeMockEl({ value: 'smtp' })],
    ['inpFirmaTelefonoWa', makeMockEl({ value: '' })],
    ['inpFirmaEmailPin', makeMockEl({ value: '' })],
    ['chkGenReqPdf', makeMockEl({ checked: true })],
    ['chkGenReqFirma', makeMockEl({ checked: true })],
    ['chkGenReqPinEmail', makeMockEl({ checked: true })],
    ['firmaCamposGenerarContainer', makeMockEl()],
    ['firmaMultifirmantesContainer', makeMockEl()],
    ['firmaValidacionesResumen', makeMockEl()],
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

  const plantillaDemo = {
    id: 'tpl-1',
    nombre: 'CUOTA SOCIAL',
    categoria: 'AUTORIZACION',
    paginas: 1,
    campos_json: [],
    validaciones_json: { firma_olografa: true, declaracion_uif: true, requiere_pin_email: true, requiere_pin_otp: true },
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
    getSession: () => ({ rol: 'Administrador', nombre: 'Admin' }),
    getStoredSolicitudes: () => [expedienteOriginal],
    showToast() {},
    fetch: async (url, opts) => {
      if (String(url).endsWith('/api/firmas/plantillas')) {
        return { ok: true, status: 200, async json() { return { ok: true, plantillas: [plantillaDemo] }; } };
      }
      if (String(url).endsWith('/api/firmas/solicitudes') && opts && opts.method === 'POST') {
        capturedPostBody = JSON.parse(opts.body);
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              ok: true,
              solicitud_id: 'sol-new-1',
              url_firma: 'https://mutual-modelo.github.io/Simulador-Office/firmar.html?t=abc',
              pin_otp: '654321',
              canal_pin: 'email',
              email_enmascarado: 'nu***o@gmail.com',
              enlaces_firmantes: [{
                solicitud_id: 'sol-new-1',
                etiqueta: 'Titular / Asociado',
                nombre: 'MARIA ORIGINAL',
                telefono: capturedPostBody.telefono_whatsapp,
                email: capturedPostBody.email_solicitante,
                canal_pin: 'email',
                url_firma: 'https://mutual-modelo.github.io/Simulador-Office/firmar.html?t=abc',
                pin_otp: '654321',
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

  await sandbox.initFirmasAmmerView();
  // Al vincular el expediente, los inputs deben autocompletarse con los datos del expediente
  assert.equal(elements.get('inpFirmaTelefonoWa').value, '3434111111');
  assert.equal(elements.get('inpFirmaEmailPin').value, 'original@gmail.com');
  assert.equal(elements.get('selFirmaCanalPin').value, 'wa_link_email_pin', 'Debe conservar Canal Híbrido por defecto');

  // El operador modifica WhatsApp y Email solo para este envío
  elements.get('inpFirmaTelefonoWa').value = '3434999888';
  elements.get('inpFirmaTelefonoWa').dispatchEvent({ type: 'input' });
  elements.get('inpFirmaEmailPin').value = 'nuevo.contacto@gmail.com';
  elements.get('inpFirmaEmailPin').dispatchEvent({ type: 'input' });

  // Un re-render (por ejemplo tocar un checkbox) NO debe pisar los datos editados
  sandbox.onToggleValidacionGenerador();
  assert.equal(elements.get('inpFirmaTelefonoWa').value, '3434999888', 'Re-render no debe pisar WhatsApp editado');
  assert.equal(elements.get('inpFirmaEmailPin').value, 'nuevo.contacto@gmail.com', 'Re-render no debe pisar Email editado');

  // Al generar el enlace, debe enviar a los datos nuevos
  await sandbox.generarEnlaceFirmaMovil();
  assert.ok(capturedPostBody, 'Debe ejecutar POST /api/firmas/solicitudes');
  assert.equal(capturedPostBody.telefono_whatsapp, '3434999888', 'telefono_whatsapp debe usar el número modificado');
  assert.equal(capturedPostBody.email_solicitante, 'nuevo.contacto@gmail.com', 'email_solicitante debe usar el email modificado');
  assert.equal(capturedPostBody.firmantes[0].telefono, '3434999888', 'firmantes[0].telefono debe usar el número modificado');
  assert.equal(capturedPostBody.firmantes[0].email, 'nuevo.contacto@gmail.com', 'firmantes[0].email debe usar el email modificado');
  assert.equal(capturedPostBody.enviar_whatsapp_auto, true, 'Canal Híbrido debe enviar link por WhatsApp');
  assert.equal(capturedPostBody.enviar_email_auto, true, 'Canal Híbrido debe enviar token por Email');

  // Y el expediente original NO debe quedar mutado
  assert.equal(expedienteOriginal.solicitante.celular, '3434111111');
  assert.equal(expedienteOriginal.solicitante.email, 'original@gmail.com');
});
