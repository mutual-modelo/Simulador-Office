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
  assert.ok(html.includes('js/firmasAmmer.js?v=65'), 'Debe actualizar ?v=65 en index.html');

  const js = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
  assert.ok(js.includes('AbortController'), 'apiFetchJson debe usar AbortController para timeout');
  assert.ok(js.includes('Error de conexión o DNS'), 'apiFetchJson debe traducir errores TypeError/red a mensaje legible en español');
  assert.ok(js.includes('btnGuardarPlantillaEditor'), 'guardarPlantillaDesdeEditor debe bloquear #btnGuardarPlantillaEditor durante el guardado');
  assert.ok(js.includes("setEstadoEditorPdf('❌ Error guardando plantilla:"), 'guardarPlantillaDesdeEditor debe mostrar error visible en lblEditorEstadoPdf');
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
