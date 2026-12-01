import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');

function runRenaperHelperWithBodyText(bodyText, pendingRenaper = {}) {
  const code = fs.readFileSync(path.join(ROOT, 'extension-ammer/renaper_helper.js'), 'utf8');
  const sentMessages = [];
  const timeouts = [];
  let mutationCb = null;

  const createStubEl = () => ({
    id: '',
    style: {},
    innerHTML: '',
    textContent: '',
    addEventListener() {},
    querySelector() {
      return { textContent: '' };
    },
    parentNode: { replaceChild() {} },
  });

  const bodyEl = {
    innerText: bodyText,
    appendChild() {},
  };

  const sandbox = {
    window: { location: { hostname: 'tramites.renaper.gob.ar' } },
    document: {
      body: bodyEl,
      getElementById() { return null; },
      createElement() { return createStubEl(); },
      querySelector() { return null; },
      querySelectorAll() { return []; },
    },
    chrome: {
      storage: {
        local: {
          get(_key, cb) {
            cb({
              ammerPendingRenaper: {
                dni: '36555189',
                nombre: 'ANDRES MAXIMILIANO NARVAEZ',
                sexo: 'Masculino',
                fecha_nacimiento: '14/09/1991',
                ts: Date.now(),
                ...pendingRenaper,
              },
            });
          },
        },
      },
      runtime: {
        sendMessage(msg) {
          sentMessages.push(msg);
        },
      },
    },
    MutationObserver: class {
      constructor(cb) {
        mutationCb = cb;
      }
      observe() {}
    },
    setTimeout(fn) {
      timeouts.push(fn);
      return timeouts.length;
    },
    sessionStorage: {
      getItem() { return null; },
      setItem() {},
      removeItem() {},
    },
    HTMLSelectElement: function () {},
    HTMLTextAreaElement: function () {},
    HTMLInputElement: function () {},
    Event: function () {},
    CSS: { escape: (x) => String(x) },
  };

  vm.runInNewContext(code, sandbox);
  if (typeof mutationCb === 'function') mutationCb();
  for (const fn of timeouts) {
    try { fn(); } catch (_e) {}
  }

  return sentMessages.filter((m) => m && m.action === 'RENAPER_RESULT_CAPTURED').map((m) => m.payload);
}

test('extension-ammer/renaper_helper extrae ejemplar y fecha de emisión con formato "el DD/MM/AAAA"', () => {
  const payloads = runRenaperHelperWithBodyText(
    'El ejemplar vigente para el documento ingresado es: A, con fecha de emisión el 18/02/2014'
  );
  assert.ok(payloads.length >= 1, 'Debe emitir RENAPER_RESULT_CAPTURED');
  const last = payloads[payloads.length - 1];
  assert.equal(last.ejemplar_renaper, 'A');
  assert.equal(last.fecha_emision_renaper, '18/02/2014');
  assert.equal(last.valido, true);
});

test('extension-ammer/renaper_helper normaliza fechas con guiones o un dígito y variantes de texto', () => {
  const payloads = runRenaperHelperWithBodyText(
    'El ejemplar vigente para el documento ingresado es: B, con fecha de emisión el día 9-2-2019',
    { ejemplar: 'A' }
  );
  assert.ok(payloads.length >= 1);
  const last = payloads[payloads.length - 1];
  assert.equal(last.ejemplar_renaper, 'B');
  assert.equal(last.fecha_emision_renaper, '09/02/2019');
  assert.equal(last.valido, false);
});

test('extension-ammer/bridge_simulador maneja Extension context invalidated sin lanzar error y responde fallback', () => {
  const code = fs.readFileSync(path.join(ROOT, 'extension-ammer/bridge_simulador.js'), 'utf8');
  const posted = [];
  const listeners = {};
  const dataset = {};
  const clearedIntervals = [];
  let runtimeValid = true;

  const sandbox = {
    document: {
      documentElement: { dataset },
      readyState: 'complete',
      addEventListener() {},
    },
    window: {
      location: { origin: 'https://mutual-modelo.github.io' },
      addEventListener(type, fn) { listeners[type] = fn; },
      postMessage(data, origin) { posted.push({ data, origin }); },
      dispatchEvent() {},
    },
    CustomEvent: function (name, init) { return { name, ...init }; },
    sessionStorage: { getItem() { return null; } },
    localStorage: { getItem() { return null; } },
    setInterval() { return 42; },
    clearInterval(id) { clearedIntervals.push(id); },
    chrome: {
      runtime: {
        get id() { return runtimeValid ? 'ext-id-1' : undefined; },
        lastError: null,
        sendMessage() {
          throw new Error('Extension context invalidated.');
        },
        onMessage: { addListener() {} },
      },
    },
  };
  sandbox.window.window = sandbox.window;

  vm.runInNewContext(code, sandbox);
  assert.ok(dataset.ammerSplitExt, 'Debe marcar ammerSplitExt inicialmente');

  // Simular que la extensión fue recargada / invalidada después de cargar la pestaña
  runtimeValid = false;
  assert.doesNotThrow(() => {
    listeners.message({
      source: sandbox.window,
      data: { type: 'AMMER_OPEN_RENAPER_SPLIT', payload: { dni: '36555189' }, requestId: 'req_1' },
    });
    listeners.message({
      source: sandbox.window,
      data: { type: 'AMMER_CLOSE_RENAPER_SPLIT', tabId: 99 },
    });
  });

  assert.equal(dataset.ammerSplitExt, undefined, 'Debe limpiar dataset.ammerSplitExt al invalidarse');
  assert.ok(clearedIntervals.includes(42), 'Debe detener el intervalo de sincronización al invalidarse');
  const openedReply = posted.find((p) => p.data && p.data.type === 'AMMER_RENAPER_OPENED' && p.data.requestId === 'req_1');
  assert.ok(openedReply, 'Debe responder AMMER_RENAPER_OPENED para activar el fallback');
  assert.equal(openedReply.data.ok, false);
  assert.equal(openedReply.data.invalidated, true);
});

test('js/firmasAmmer.js activa fallback popup si la extensión está invalidada o no responde AMMER_RENAPER_OPENED', () => {
  const firmasJs = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
  assert.match(firmasJs, /openAckTimer|pendingRequestId/, 'firmasAmmer debe controlar timeout de confirmación de apertura RENAPER');
  assert.match(firmasJs, /delete\s+document\.documentElement\.dataset\.ammerSplitExt/, 'firmasAmmer debe limpiar ammerSplitExt si la extensión falló o expiró');
});

