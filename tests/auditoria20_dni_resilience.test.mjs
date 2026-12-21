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
  const waitHtml = elements.get('resultadoDniAudit20').innerHTML;
  assert.match(waitHtml, /Esperando el otro lado para análisis conjunto/i, 'Con 1 sola imagen debe esperar el 2do lado en lugar de emitir un dictamen parcial');

  await sandbox.ejecutarValidacionDniAudit20();
  const resHtml = elements.get('resultadoDniAudit20').innerHTML;
  assert.match(resHtml, /No se pudo conectar|CORS|Render|archivo muy pesado/i, 'Debe traducir TypeError Failed to fetch / CORS a mensaje claro');
  assert.equal(elements.get('btnValidarDniAudit20').disabled, false, 'Debe rehabilitar el botón tras error');
});

test('manejarArchivoDniDorsoAudit20 analiza ambas caras en conjunto y ordena botones Frente y Dorso en el visor izquierdo', async () => {
  const code = fs.readFileSync(path.join(ROOT, 'js/auditoria20.js'), 'utf8');
  const previewCalls = [];
  const fetchCalls = [];
  const elements = new Map([
    ['resultadoDniAudit20', makeMockEl()],
    ['btnValidarDniAudit20', makeMockEl()],
    ['inputDniEsperadoAudit20', makeMockEl({ value: '71171457' })],
  ]);

  const dorsoImg = { name: 'dorso_subido_primero.jpg', type: 'image/jpeg', size: 112000 };
  const frenteImg = { name: 'frente_subido_segundo.jpg', type: 'image/jpeg', size: 119000 };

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
    renderPreviewDocumentoSplitIA(containerId, itemsOrFile, activeIdx) {
      previewCalls.push({ containerId, itemsOrFile, activeIdx });
    },
    fetchConTimeout: async (url, opts = {}) => {
      fetchCalls.push({ url, body: opts.body ? JSON.parse(opts.body) : {} });
      if (url.includes('/api/dni/clasificar-lados')) {
        return {
          ok: true,
          status: 200,
          async json() {
            return { ok: true, modo: 'frente_y_dorso', swap_aplicado: true, imagen_1: 'dorso', imagen_2: 'frente' };
          },
        };
      }
      if (url.includes('/api/validar-dni')) {
        const reqBody = opts.body ? JSON.parse(opts.body) : {};
        const vinoInvertido = reqBody.fileName === 'dorso_subido_primero.jpg';
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              ok: true,
              es_valido: true,
              dictamen_final: 'APROBADO',
              motivos: ['OK'],
              datos_extraidos: { apellido: 'FUSSONI GOMEZ', nombres: 'FRANCINA NINA', dni: '71171457', sexo: 'F' },
              validacion_determinista: { dni_extraido: '71171457', mrz: { mrz_presente: true, checks: { compuesto_global: true } } },
              lados_detectados: {
                modo: 'frente_y_dorso',
                swap_aplicado: vinoInvertido && !reqBody.forzarOrdenLados,
                imagen_1: vinoInvertido ? 'dorso' : 'frente',
                imagen_2: vinoInvertido ? 'frente' : 'dorso',
              },
            };
          },
        };
      }
      return { ok: true, status: 200, async json() { return { ok: true, validacion_ejemplar_manual: { valido: true } }; } };
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);

  // 1ra foto (dorso) -> no llama a /api/validar-dni aún
  await sandbox.manejarArchivoDniAudit20(dorsoImg);
  assert.equal(fetchCalls.filter((c) => c.url.includes('/api/validar-dni')).length, 0);

  // 2da foto (frente) -> clasifica rápido primero, envía Frente real a /api/validar-dni y deja Frente primero
  await sandbox.manejarArchivoDniDorsoAudit20(frenteImg);
  const valCalls = fetchCalls.filter((c) => c.url.includes('/api/validar-dni'));
  assert.equal(valCalls.length, 1);
  assert.equal(valCalls[0].body.fileName, 'frente_subido_segundo.jpg');
  assert.equal(sandbox._auditoria20Files.dni.name, 'frente_subido_segundo.jpg');
  assert.equal(sandbox._auditoria20Files.dniDorso.name, 'dorso_subido_primero.jpg');

  const lastPreview = previewCalls.filter((c) => c.containerId === 'dniPreviewSplitBox').pop();
  assert.equal(lastPreview.activeIdx, 0);
  assert.equal(lastPreview.itemsOrFile[0].label, '🪪 Frente');
  assert.equal(lastPreview.itemsOrFile[1].label, '🪪 Dorso');
  assert.equal(lastPreview.itemsOrFile[0].file.name, 'frente_subido_segundo.jpg');

  // Swap manual con intercambiarFrenteDorsoAudit20 -> envía forzarOrdenLados=true y conserva el orden elegido
  await sandbox.intercambiarFrenteDorsoAudit20();
  const valCalls2 = fetchCalls.filter((c) => c.url.includes('/api/validar-dni'));
  assert.equal(valCalls2.length, 2);
  assert.equal(valCalls2[1].body.forzarOrdenLados, true);
  assert.equal(sandbox._auditoria20Files.dni.name, 'dorso_subido_primero.jpg');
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

test('Auditoría 2.0 y Firmas AMMER soportan modo Original y Mejorada para Foto Aislada del DNI', async () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /js\/auditoria20\.js\?v=20/, 'index.html debe referenciar auditoria20.js?v=20');
  const mFirmasVer = html.match(/js\/firmasAmmer\.js\?v=(\d+)/);
  assert.ok(mFirmasVer && Number(mFirmasVer[1]) >= 77, 'index.html debe referenciar firmasAmmer.js con cache-bust >= v=77');

  const auditCode = fs.readFileSync(path.join(ROOT, 'js/auditoria20.js'), 'utf8');
  const firmasCode = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
  assert.match(auditCode, /recorte_foto_dni_mejorada_b64/);
  assert.match(auditCode, /alternarModoFotoDniAudit20/);
  assert.match(firmasCode, /recorte_foto_dni_mejorada_b64/);
  assert.match(firmasCode, /alternarModoFotoDniFirmas/);

  const elements = new Map([['resultadoDniAudit20', makeMockEl()]]);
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
    fetchConTimeout: async (url) => {
      if (url.includes('/api/validar-dni')) {
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              ok: true,
              es_valido: true,
              dictamen_final: 'APROBADO',
              motivos: ['OK'],
              datos_extraidos: { apellido: 'GOMEZ', nombres: 'DARIO', dni: '25033591', sexo: 'M' },
              validacion_determinista: { dni_extraido: '25033591', mrz: { mrz_presente: false } },
              recorte_foto_dni_b64: 'T1JJRw==',
              recorte_foto_dni_mejorada_b64: 'TUVKT1JBREE=',
              recorte_firma_dni_b64: 'RklSTUE=',
              capturas_recortes: { foto_meta: { detectada: true, condicion_luz: 'oscura' } },
            };
          },
        };
      }
      return { ok: true, status: 200, async json() { return { ok: true, validacion_ejemplar_manual: { valido: true } }; } };
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(auditCode, sandbox);

  sandbox._auditoria20Files.dni = { name: 'frente.jpg', type: 'image/jpeg', size: 1000 };
  sandbox._auditoria20Files.dniDorso = { name: 'dorso.jpg', type: 'image/jpeg', size: 1000 };
  await sandbox.ejecutarValidacionDniAudit20();

  const outHtml = elements.get('resultadoDniAudit20').innerHTML;
  assert.match(outHtml, /data-audit20-foto-mode="original"/);
  assert.match(outHtml, /data-audit20-foto-mode="mejorada"/);
  assert.match(outHtml, /Oscura/);
  assert.match(outHtml, /T1JJRw==/);
  assert.match(outHtml, /TUVKT1JBREE=/);
});

