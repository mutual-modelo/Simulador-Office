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
      innerHTML: '',
      textContent: '',
      disabled: false,
      style: {},
      files: [],
      classList: { add() {}, remove() {}, toggle() {} },
      addEventListener() {},
    },
    initial
  );
}

test('auditoria20.js versionado en index.html y manejo de blob preview + error CORS/red en ejecutarValidacionDniAudit20', async () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /js\/auditoria20\.js\?v=\d+/, 'Debe referenciar auditoria20.js con ?v=<n> en index.html');

  const code = fs.readFileSync(path.join(ROOT, 'js/auditoria20.js'), 'utf8');
  const previewCalls = [];
  const elements = new Map([
    ['resultadoDniAudit20', makeMockEl()],
    ['btnValidarDniAudit20', makeMockEl()],
    ['inputDniEsperadoAudit20', makeMockEl({ value: '30123456' })],
    ['dniArchivoSeleccionadoPill', makeMockEl()],
  ]);

  const fakeFile = {
    name: 'dni_frente_dorso.jpg',
    type: 'image/jpeg',
    size: 120000,
  };

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    JSON,
    Math,
    Date,
    Promise,
    Error,
    TypeError,
    document: {
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, makeMockEl());
        return elements.get(id);
      },
      querySelectorAll() { return []; },
    },
    RENDER_API_URL: 'https://ammer-auditor-api.onrender.com',
    sanitizeHTML: (v) => String(v ?? ''),
    showToast() {},
    archivoABase64Puro: async () => 'JVBERi0xLjQ=',
    renderPreviewDocumentoSplitIA(containerId, file) {
      previewCalls.push({ containerId, file });
    },
    fetchConTimeout: async () => {
      throw new TypeError('Failed to fetch');
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);

  await sandbox.manejarArchivoDniAudit20(fakeFile);

  assert.equal(
    previewCalls.filter((c) => c.containerId === 'dniPreviewSplitBox').length,
    1,
    'manejarArchivoDniAudit20 no debe regenerar/revocar dos veces el blob URL de vista previa'
  );
  const resHtml = elements.get('resultadoDniAudit20').innerHTML;
  assert.match(resHtml, /No se pudo conectar|CORS|Render|archivo muy pesado/i, 'Debe traducir TypeError Failed to fetch / CORS a mensaje claro');
  assert.equal(elements.get('btnValidarDniAudit20').disabled, false, 'Debe rehabilitar el botón tras error');
});

test('ejecutarValidacionDniAudit20 conserva el dictamen previo si falla la re-validación al adjuntar dorso', async () => {
  const code = fs.readFileSync(path.join(ROOT, 'js/auditoria20.js'), 'utf8');
  const elements = new Map([
    ['resultadoDniAudit20', makeMockEl({ innerHTML: '<div id="dictamenValidoPrevio">DICTAMEN_APROBADO_38447382</div>' })],
    ['btnValidarDniAudit20', makeMockEl()],
    ['inputDniEsperadoAudit20', makeMockEl({ value: '38447382' })],
  ]);

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    JSON,
    Math,
    Date,
    Promise,
    Error,
    TypeError,
    document: {
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, makeMockEl());
        return elements.get(id);
      },
      querySelectorAll() { return []; },
    },
    RENDER_API_URL: 'https://ammer-auditor-api.onrender.com',
    sanitizeHTML: (v) => String(v ?? ''),
    showToast() {},
    archivoABase64Puro: async () => 'JVBERi0xLjQ=',
    renderPreviewDocumentoSplitIA() {},
    fetchConTimeout: async () => ({
      ok: false,
      status: 400,
      async json() {
        return { detail: 'Router(vision): HTTP 504 Free-LLM Router timeout' };
      },
    }),
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);

  sandbox._auditoria20Files.dni = { name: 'frente.png', type: 'image/png', size: 1000 };
  sandbox._auditoria20Files.dniDorso = { name: 'dorso.png', type: 'image/png', size: 1000 };
  sandbox._auditoria20Estado.dni = {
    es_valido: true,
    dictamen_final: 'APROBADO',
    datos_extraidos: { dni: '38447382', apellido: 'FUSSONI' },
    validacion_determinista: { dni_extraido: '38447382' },
  };

  await sandbox.ejecutarValidacionDniAudit20();

  const htmlFinal = elements.get('resultadoDniAudit20').innerHTML;
  assert.match(htmlFinal, /DICTAMEN_APROBADO_38447382/, 'Debe conservar el dictamen válido anterior en pantalla');
  assert.match(htmlFinal, /Se conserva el último dictamen válido/, 'Debe informar que falló la actualización y conservar el dictamen');
});

