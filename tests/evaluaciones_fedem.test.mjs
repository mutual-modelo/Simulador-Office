import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const fedemJs = fs.readFileSync(path.join(ROOT, 'js', 'evaluacionesFedem.js'), 'utf8');
const mpMvpJs = fs.readFileSync(path.join(ROOT, 'js', 'mutualPayMvpBackoffice.js'), 'utf8');

test('Evaluaciones FEDEM: integrada como pestaña dentro de Mutual Modelo APP para Admin + Analista', () => {
  assert.match(indexHtml, /evaluacionesFedem:\s*\{\s*src:\s*'js\/evaluacionesFedem\.js\?v=1'/);
  assert.match(indexHtml, /js\/mutualPayMvpBackoffice\.js\?v=42/);
  assert.match(indexHtml, /js\/evaluacionesFedem\.js\?v=1/);
  assert.match(mpMvpJs, /id:\s*'evaluaciones_fedem'[\s\S]*?Evaluaciones FEDEM/);
  assert.match(mpMvpJs, /mountEvaluacionesFedemPanel/);
  assert.match(mpMvpJs, /'evaluaciones_cuad',\s*'evaluaciones_fedem',\s*'notificaciones'/);
  assert.match(mpMvpJs, /'evaluaciones_cuad',\s*'evaluaciones_fedem'\]/);
});

test('Evaluaciones FEDEM: 4 sub-pestañas, endpoints /api/fedem-gya y confirmaciones de 2 pasos presentes', () => {
  // 4 sub-pestañas del hub
  assert.match(fedemJs, /id:\s*'asociados'/);
  assert.match(fedemJs, /id:\s*'documentos'/);
  assert.match(fedemJs, /id:\s*'ayudas'/);
  assert.match(fedemJs, /id:\s*'lanzador'/);

  // Endpoints backend FEDEM GyA
  assert.match(fedemJs, /\/api\/fedem-gya/);
  assert.match(fedemJs, /\/consultar-asociado/);
  assert.match(fedemJs, /\/consultar-lote/);
  assert.match(fedemJs, /\/documentos\/catalogo/);
  assert.match(fedemJs, /\/documentos\/listar/);
  assert.match(fedemJs, /\/documentos\/analizar/);
  assert.match(fedemJs, /\/documentos\/procesar/);
  assert.match(fedemJs, /\/ayudas\/lineas/);
  assert.match(fedemJs, /\/ayudas\/validar/);
  assert.match(fedemJs, /\/ayudas\/crear/);
  assert.match(fedemJs, /\/lanzador\/catalogo/);
  assert.match(fedemJs, /\/lanzador\/ejecutar/);

  // Confirmaciones obligatorias de 2 pasos en acciones de escritura
  assert.match(fedemJs, /id="fedemDocAnalizarConfirm"/);
  assert.match(fedemJs, /id="fedemDocProcesarConfirm"/);
  assert.match(fedemJs, /id="fedemAyudaConfirmBox"/);
  assert.match(fedemJs, /id="fedemLanzConfirmBox"/);
});

test('Evaluaciones FEDEM: calcularAyudaFedemUi cubre los 3 modos de cálculo francés y rango de cuotas', () => {
  const sandbox = { window: {}, globalThis: {}, console };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fedemJs, sandbox);

  assert.equal(typeof sandbox.mountEvaluacionesFedemPanel, 'function');
  assert.equal(typeof sandbox.calcularAyudaFedemUi, 'function');

  const linea = {
    tasaNominalAnual: 120,
    porcentajeGastos: 10,
    porcentajeSeguroVida: 4,
    cantidadMinimaCuotas: 6,
    cantidadMaximaCuotas: 24,
  };

  // Modo 1: capital
  const rCap = sandbox.calcularAyudaFedemUi(linea, 12, 100000, 'capital', 15);
  assert.equal(rCap.fueraRango, false);
  assert.equal(rCap.capital, 100000);
  assert.equal(rCap.neto_entregado, 90000);
  assert.equal(rCap.gastos_otorgamiento, 10000);
  assert.equal(rCap.seguro_vida_cuota, 400);
  assert.equal(rCap.cronograma.length, 12);
  assert.equal(rCap.cronograma[11].saldo_capital, 0);

  // Modo 2: neto_a_entregar
  const rNeto = sandbox.calcularAyudaFedemUi(linea, 12, 90000, 'neto_a_entregar', 15);
  assert.equal(rNeto.fueraRango, false);
  assert.equal(rNeto.neto_entregado, 90000);
  assert.equal(rNeto.capital, 100000);
  assert.equal(rNeto.valor_cuota, rCap.valor_cuota);

  // Modo 3: valor_cuota (inverso consistente)
  const rCuota = sandbox.calcularAyudaFedemUi(linea, 12, rCap.valor_cuota, 'valor_cuota', 15);
  assert.equal(rCuota.fueraRango, false);
  assert.ok(Math.abs(rCuota.capital - 100000) < 1, `Capital esperado ~100000, obtenido ${rCuota.capital}`);

  // Fuera de rango de cuotas
  const rFuera = sandbox.calcularAyudaFedemUi(linea, 3, 100000, 'capital', 15);
  assert.equal(rFuera.fueraRango, true);
  assert.equal(rFuera.minCuotas, 6);
  assert.equal(rFuera.maxCuotas, 24);
});
