import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeMockEl(initial = {}) {
  return Object.assign(
    {
      value: '',
      checked: false,
      disabled: false,
      textContent: '',
      innerHTML: '',
      style: {},
      classList: {
        add() {},
        remove() {},
        toggle() {},
        contains() { return false; },
      },
      addEventListener() {},
      setAttribute() {},
      querySelectorAll() { return []; },
      getContext() { return null; },
    },
    initial
  );
}

function loadFirmasAmmerSandbox(fetchImpl) {
  const code = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
  const notifications = [];
  const elements = new Map([
    ['inpEditPlantillaNombre', makeMockEl({ value: 'Autorización Demo' })],
    ['selEditPlantillaCategoria', makeMockEl({ value: 'GENERAL' })],
    ['inpEditPlantillaDesc', makeMockEl({ value: 'Desc' })],
    ['btnGuardarPlantillaEditor', makeMockEl({ textContent: '💾 Guardar Plantilla' })],
    ['lblEditorEstadoPdf', makeMockEl()],
    ['bannerModoEdicionPlantilla', makeMockEl()],
    ['selEditarPlantillaExistente', makeMockEl()],
    ['lblEditorPaginaActual', makeMockEl()],
    ['listaCamposPlantilla', makeMockEl()],
    ['panelPropsCampoEditor', makeMockEl()],
    ['btnDeshacerCampoEditor', makeMockEl()],
    ['chkValRequierePinOtp', makeMockEl()],
    ['chkValRequierePinEmail', makeMockEl()],
    ['chkGenReqPdf', makeMockEl({ checked: true })],
    ['chkGenReqPin', makeMockEl()],
    ['chkGenReqPinEmail', makeMockEl()],
    ['selFirmaCanalPin', makeMockEl({ value: 'manual' })],
    ['selFirmaPlantilla', makeMockEl()],
    ['firmaValidacionesResumen', makeMockEl()],
  ]);

  const doc = {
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
    localStorage: {
      getItem() { return ''; },
      setItem() {},
      removeItem() {},
    },
    navigator: {},
    location: { origin: 'https://mutual-modelo.github.io', pathname: '/Simulador-Office/' },
    AMMER_API_BASE: 'https://ammer-auditor-api.onrender.com',
    showToast(msg, type) {
      notifications.push({ msg, type });
    },
    fetch: fetchImpl,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return { sandbox, elements, notifications };
}

test('Resiliencia de guardado de plantilla: index.html actualiza cache bust y firmasAmmer.js incluye timeout/lock/estado', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /js\/firmasAmmer\.js\?v=\d+/, 'Debe referenciar firmasAmmer.js con ?v=<n> en index.html');

  const js = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
  assert.ok(js.includes('AbortController'), 'apiFetchJson debe usar AbortController para timeout');
  assert.ok(js.includes('Error de conexión o DNS'), 'apiFetchJson debe traducir errores TypeError/red a mensaje legible en español');
  assert.ok(js.includes('btnGuardarPlantillaEditor'), 'guardarPlantillaDesdeEditor debe bloquear #btnGuardarPlantillaEditor durante el guardado');
  assert.ok(js.includes("setEstadoEditorPdf('❌ Error guardando plantilla:"), 'guardarPlantillaDesdeEditor debe mostrar error visible en lblEditorEstadoPdf');
  assert.ok(js.includes('MRZ ICAO 9303'), 'Debe mostrar los checks MRZ ICAO 9303 en ficha de Firmas AMMER');
  assert.ok(js.includes('recorte_foto_dni_b64'), 'Debe mostrar Foto Aislada del DNI en Firmas AMMER');
  assert.ok(js.includes('Frente/Dorso auto-ordenados'), 'Debe indicar cuando Frente/Dorso fueron auto-ordenados');
});

test('guardarPlantillaDesdeEditor bloquea botón al guardar, traduce ERR_NAME_NOT_RESOLVED/Failed to fetch y restaura botón en finally', async () => {
  let mode = 'load';
  let sawDisabledWhileSaving = false;
  let sawLoadingLabel = false;

  const { sandbox, elements, notifications } = loadFirmasAmmerSandbox(async (_url, opts) => {
    if (mode === 'load') {
      return {
        ok: true,
        status: 200,
        async json() {
          return {
            plantilla: {
              id: 'tpl_1',
              nombre: 'Solicitud Ayuda',
              categoria: 'GENERAL',
              descripcion: 'Demo',
              archivo_nombre: 'ayuda.pdf',
              paginas: 1,
              campos_json: [],
              validaciones_json: {},
            },
            pdfBase64: '',
          };
        },
      };
    }
    const btn = elements.get('btnGuardarPlantillaEditor');
    sawDisabledWhileSaving = btn.disabled === true;
    sawLoadingLabel = /Guardando|Actualizando/.test(String(btn.textContent || ''));
    assert.ok(opts && opts.signal, 'apiFetchJson debe enviar AbortSignal a fetch');
    throw new TypeError('Failed to fetch');
  });

  await sandbox.cargarPlantillaEnEditor('tpl_1');
  mode = 'save_error';
  await sandbox.guardarPlantillaDesdeEditor();

  const btn = elements.get('btnGuardarPlantillaEditor');
  const estado = elements.get('lblEditorEstadoPdf');
  assert.equal(sawDisabledWhileSaving, true, 'El botón Guardar debe deshabilitarse durante la petición');
  assert.equal(sawLoadingLabel, true, 'El botón Guardar debe mostrar estado de guardado en curso');
  assert.equal(btn.disabled, false, 'El botón Guardar debe rehabilitarse en finally tras error');
  assert.equal(btn.textContent, '💾 Actualizar Plantilla', 'Debe restaurar el texto de actualización tras error');
  assert.match(estado.textContent, /Error guardando plantilla:.*Error de conexión o DNS.*ammer-auditor-api\.onrender\.com/);
  assert.equal(estado.style.display, 'block');
  assert.ok(
    notifications.some((n) => n.type === 'error' && n.msg.includes('Error de conexión o DNS')),
    'Debe notificar el error traducido en lugar de "Failed to fetch" crudo'
  );
});

test('guardarPlantillaDesdeEditor traduce AbortError de timeout a mensaje claro sin dejar bloqueado el botón', async () => {
  let mode = 'load';
  const { sandbox, elements } = loadFirmasAmmerSandbox((_url, opts) => {
    if (mode === 'load') {
      return Promise.resolve({
        ok: true,
        status: 200,
        async json() {
          return {
            plantilla: { id: 'tpl_2', nombre: 'Ayuda 2', categoria: 'GENERAL', campos_json: [] },
            pdfBase64: '',
          };
        },
      });
    }
    return new Promise((_resolve, reject) => {
      if (opts && opts.signal) {
        const abortErr = new Error('The operation was aborted');
        abortErr.name = 'AbortError';
        reject(abortErr);
      }
    });
  });

  await sandbox.cargarPlantillaEnEditor('tpl_2');
  mode = 'abort';
  await sandbox.guardarPlantillaDesdeEditor();

  const btn = elements.get('btnGuardarPlantillaEditor');
  const estado = elements.get('lblEditorEstadoPdf');
  assert.equal(btn.disabled, false);
  assert.match(estado.textContent, /Tiempo de espera agotado/);
});

test('Editor y Generador guardan, recargan y sincronizan chkValRequierePinEmail y chkValRequierePinOtp sin perder estado', async () => {
  let savedPlantilla = {
    id: 'tpl_cuota',
    nombre: 'CUOTA SOCIAL (Municipalidad Paraná)',
    categoria: 'AUTORIZACION',
    descripcion: '',
    archivo_nombre: 'cuota.pdf',
    paginas: 3,
    campos_json: [],
    validaciones_json: {
      firma_olografa: true,
      declaracion_uif: true,
      tapar_resaltados: false,
      requiere_sello_png: false,
      gps_obligatorio: true,
      dni_frente_dorso: false,
      selfie_liveness: false,
      selfie_voz_consentimiento: false,
      requiere_pin_whatsapp: false,
      requiere_pin_email: false,
      requiere_pin_otp: false,
    },
  };
  let lastSavedPayload = null;

  const { sandbox, elements } = loadFirmasAmmerSandbox(async (url, opts) => {
    if (String(url).endsWith('/api/firmas/plantillas/tpl_cuota/pdf')) {
      return {
        ok: true,
        status: 200,
        async json() {
          return { ok: true, plantilla: savedPlantilla, pdfBase64: '' };
        },
      };
    }
    if (String(url).endsWith('/api/firmas/plantillas/tpl_cuota') && opts && opts.method === 'PUT') {
      lastSavedPayload = JSON.parse(opts.body);
      savedPlantilla = Object.assign({}, savedPlantilla, {
        nombre: lastSavedPayload.nombre,
        validaciones_json: lastSavedPayload.validaciones,
      });
      return {
        ok: true,
        status: 200,
        async json() {
          return { ok: true, plantilla: savedPlantilla };
        },
      };
    }
    if (String(url).endsWith('/api/firmas/plantillas')) {
      return {
        ok: true,
        status: 200,
        async json() {
          return { ok: true, plantillas: [savedPlantilla] };
        },
      };
    }
    throw new Error('Unexpected URL: ' + url);
  });

  // 1) Cargar plantilla inicial
  await sandbox.cargarPlantillaEnEditor('tpl_cuota');
  assert.equal(elements.get('chkValRequierePinEmail').checked, false);
  assert.equal(elements.get('chkValRequierePinOtp').checked, false);

  // 2) Marcar "Confirmar con PIN por Email (Domicilio Electrónico)" y guardar
  elements.get('chkValRequierePinEmail').checked = true;
  await sandbox.guardarPlantillaDesdeEditor();

  assert.ok(lastSavedPayload && lastSavedPayload.validaciones, 'Debe enviar validaciones en PUT');
  assert.equal(lastSavedPayload.validaciones.requiere_pin_email, true, 'Debe guardar requiere_pin_email=true');
  assert.equal(lastSavedPayload.validaciones.requiere_pin_whatsapp, false, 'Debe guardar requiere_pin_whatsapp=false');
  assert.equal(lastSavedPayload.validaciones.requiere_pin_otp, true, 'Debe activar requiere_pin_otp=true en backend');

  // 3) Verificar sincronización inmediata en Generador (checkboxes, canal y pills)
  assert.equal(elements.get('chkGenReqPinEmail').checked, true, 'Generador debe marcar chkGenReqPinEmail');
  assert.equal(elements.get('chkGenReqPin').checked, false, 'Generador no debe marcar WhatsApp si solo se eligió Email');
  assert.equal(elements.get('selFirmaCanalPin').value, 'email', 'Canal PIN 2FA debe sincronizarse a email');
  assert.match(elements.get('firmaValidacionesResumen').innerHTML, /PIN Email/);

  // 4) Recargar plantilla en el editor (simulando F5 / volver a abrir) y confirmar que sigue marcado
  elements.get('chkValRequierePinEmail').checked = false;
  await sandbox.cargarPlantillaEnEditor('tpl_cuota');
  assert.equal(elements.get('chkValRequierePinEmail').checked, true, 'Al recargar plantilla debe mantener chkValRequierePinEmail marcado');
  assert.equal(elements.get('chkValRequierePinOtp').checked, false, 'Al recargar plantilla debe mantener chkValRequierePinOtp desmarcado');

  // 5) Marcar ambos (WhatsApp + Email), guardar, recargar y verificar que ambos permanecen marcados
  elements.get('chkValRequierePinOtp').checked = true;
  await sandbox.guardarPlantillaDesdeEditor();
  elements.get('chkValRequierePinOtp').checked = false;
  elements.get('chkValRequierePinEmail').checked = false;
  await sandbox.cargarPlantillaEnEditor('tpl_cuota');
  assert.equal(elements.get('chkValRequierePinOtp').checked, true, 'Debe conservar chkValRequierePinOtp al recargar');
  assert.equal(elements.get('chkValRequierePinEmail').checked, true, 'Debe conservar chkValRequierePinEmail al recargar');
  assert.equal(elements.get('chkGenReqPin').checked, true);
  assert.equal(elements.get('chkGenReqPinEmail').checked, true);
  assert.equal(elements.get('selFirmaCanalPin').value, 'wa_link_email_pin');
  assert.match(elements.get('firmaValidacionesResumen').innerHTML, /PIN WhatsApp \+ Email/);
});

test('index.html ubica el cuadro de confirmación #firmaEnlaceGeneradoBox debajo del encabezado de Generación y Envío', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const idxHeader = html.indexOf('id="lblGenerarHeroTitle"');
  const idxResultBox = html.indexOf('id="firmaEnlaceGeneradoBox"');
  const idxModalidad = html.indexOf('id="firmasModalidadAccordion"');
  assert.ok(idxHeader !== -1 && idxResultBox !== -1 && idxModalidad !== -1, 'Deben existir los contenedores del generador');
  assert.ok(idxResultBox > idxHeader, '#firmaEnlaceGeneradoBox debe aparecer debajo del encabezado #lblGenerarHeroTitle');
  assert.ok(idxResultBox < idxModalidad, '#firmaEnlaceGeneradoBox debe aparecer arriba de #firmasModalidadAccordion y de los pasos de formulario');
});

test('Personalizar validaciones de seguridad es visible para analistas y aparece contraído por defecto', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const m = html.match(/<details id="firmasPersonalizarValidacionesAccordion"[^>]*>/);
  assert.ok(m, 'Debe existir #firmasPersonalizarValidacionesAccordion en index.html');
  assert.ok(!/\bopen\b/i.test(m[0]), 'El acordeón debe aparecer contraído por defecto (sin atributo open)');
  const idxModEnd = html.indexOf('</details>', html.indexOf('id="firmasModalidadAccordion"'));
  const idxPers = html.indexOf('id="firmasPersonalizarValidacionesAccordion"');
  assert.ok(idxPers > idxModEnd, '#firmasPersonalizarValidacionesAccordion debe estar fuera de #firmasModalidadAccordion para ser visible al rol analista');

  const firmasJs = fs.readFileSync(path.join(ROOT, 'js', 'firmasAmmer.js'), 'utf8');
  assert.ok(firmasJs.includes("setVis('firmasPersonalizarValidacionesAccordion', true);"), 'Debe habilitarse para rol analista y admin');
  assert.ok(firmasJs.includes('accPers.open = false;'), 'Debe inicializarse contraído por defecto');
});

test('Validación con PDF oculta botón de descarga final, no permite reenvío a otro correo y envía por el canal del PIN/token (WhatsApp o Email)', () => {
  const firmarHtml = fs.readFileSync(path.join(ROOT, 'firmar.html'), 'utf8');
  assert.ok(firmarHtml.includes('id="boxEnvioEmailCopiaPdf"'), 'Debe incluir bloque informativo de envío');
  assert.ok(!firmarHtml.includes('id="inpEmailCopiaFirmada"'), 'NO debe permitir ingresar otro correo en la pantalla pública');
  assert.ok(!firmarHtml.includes('btnEnviarCopiaEmailManual'), 'NO debe incluir botón de reenvío a otro correo');
  assert.ok(!firmarHtml.includes('/enviar-copia-email'), 'NO debe exponer reenvío público a correo arbitrario');
  assert.ok(firmarHtml.includes("if (btnDown) btnDown.style.display = 'none';"), 'Debe ocultar el botón de descarga PDF en validaciones con PDF');
  assert.ok(firmarHtml.includes("canalEnvio === 'email'") && firmarHtml.includes("canalEnvio === 'ambos'"), 'Debe informar canal según origen del PIN/token (WhatsApp, Email o ambos)');

  const codeGs = fs.readFileSync(path.join(ROOT, 'Code.gs'), 'utf8');
  assert.ok(codeGs.includes("case 'enviarCopiaPdfFirmadoEmail':"), 'Code.gs debe rutear enviarCopiaPdfFirmadoEmail');
  assert.ok(codeGs.includes('function enviarCopiaPdfFirmadoEmailBackend_'), 'Code.gs debe implementar enviarCopiaPdfFirmadoEmailBackend_');
  assert.ok(codeGs.includes("Utilities.newBlob(pdfBytes, 'application/pdf', nombreArchivo)"), 'Debe adjuntar el PDF firmado vía MailApp');
});

test('Editor de plantillas PDF soporta vista previa con texto de ejemplo, tamaño de fuente, alineación y estilo por campo', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('id="chkEditorVistaEjemplo"'), 'Toolbar debe incluir toggle Probar con ejemplo');
  assert.ok(indexHtml.includes('toggleVistaEjemploEditor(this.checked)'));

  const firmasJs = fs.readFileSync(path.join(ROOT, 'js', 'firmasAmmer.js'), 'utf8');
  assert.ok(firmasJs.includes('function obtenerTextoEjemploCampo_('), 'Debe generar textos de ejemplo realistas');
  assert.ok(firmasJs.includes('function aplicarPreviewTextoEnCajaEditor_('), 'Debe renderizar vista previa en vivo dentro de cada caja');
  assert.ok(firmasJs.includes('id="editCampoTextoEjemplo"'), 'Inspector debe incluir input de texto de ejemplo');
  assert.ok(firmasJs.includes("actualizarEstiloTextoCampoEditor('text_align','center')"), 'Inspector debe incluir alineación horizontal');
  assert.ok(firmasJs.includes("actualizarEstiloTextoCampoEditor('valign','top')"), 'Inspector debe incluir alineación vertical');
  assert.ok(firmasJs.includes("global.toggleVistaEjemploEditor = toggleVistaEjemploEditor;"));
});


