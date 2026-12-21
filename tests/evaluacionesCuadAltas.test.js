import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const filePath = path.join(__dirname, '..', 'js', 'evaluacionesCuad.js');
const code = fs.readFileSync(filePath, 'utf8');

const sandbox = {
  window: {},
  document: {
    getElementById: () => null,
    querySelector: () => null,
    createElement: () => ({ style: {}, setAttribute: () => {}, appendChild: () => {}, click: () => {} }),
    body: { appendChild: () => {}, removeChild: () => {} },
    head: { appendChild: () => {} },
    addEventListener: () => {}
  },
  localStorage: {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {}
  },
  console,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} },
  Blob: function () {}
};
sandbox.globalThis = sandbox.window;
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

const api = sandbox.window;

// 1. parsearNumeroArCuad
assert.strictEqual(api.parsearNumeroArCuad('12.500,50'), 12500.5);
assert.strictEqual(api.parsearNumeroArCuad('$ 8.500'), 8500);
assert.strictEqual(api.parsearNumeroArCuad('10000.25'), 10000.25);
assert.strictEqual(api.parsearNumeroArCuad('6.000'), 6000);
assert.strictEqual(api.parsearNumeroArCuad('4500,75'), 4500.75);
assert.strictEqual(api.parsearNumeroArCuad(3200), 3200);

// 2. parsearPlanillaAltasMasivasCuad
const matriz = [
  ['DNI', 'Apellido y Nombre', 'Cuotas', 'Importe Cuota', 'Observacion', 'Permitir Parcial'],
  ['24.399.734', 'PEREZ JUAN', '3', '$ 10.000,00', 'Compra comercio', 'SI'],
  ['30111222', 'GOMEZ ANA', '1', '8.500,50', 'Cuota única', 'NO'],
  ['24399734', 'PEREZ JUAN DUP', '1', '5000', 'Segunda fila mismo DNI', 'SI'],
  ['123', 'DNI CORTO', '1', '1000', '', 'SI'],
  ['32999888', 'SIN MONTO', '2', '0', '', 'SI']
];

const res = api.parsearPlanillaAltasMasivasCuad(matriz);
assert.strictEqual(res.validas.length, 3, 'Debe aceptar 3 filas válidas');
assert.strictEqual(res.errores.length, 2, 'Debe detectar 2 filas con error');
assert.strictEqual(res.validas[0].dni, '24399734');
assert.strictEqual(res.validas[0].cuotas, 3);
assert.strictEqual(res.validas[0].importe_cuota, 10000);
assert.strictEqual(res.validas[0].monto_total, 30000);
assert.strictEqual(res.validas[0].permitir_parcial, true);
assert.strictEqual(res.validas[1].importe_cuota, 8500.5);
assert.strictEqual(res.validas[1].permitir_parcial, false);
assert.ok(res.validas[2].advertencia.includes('DNI repetido'));
assert.strictEqual(res.montoTotal, 43500.5);

// 3. construirResumenInformeCobranzaUi
const resumen = api.construirResumenInformeCobranzaUi([
  { estado_item: 'COBRADO_TOTAL', codigo_causa: 'COBRADO_TOTAL', monto_total_solicitado: 10000, monto_cobrado: 10000, saldo_pendiente_generado: 0 },
  { estado_item: 'COBRADO_PARCIAL', codigo_causa: 'COBRADO_PARCIAL', monto_total_solicitado: 30000, monto_cobrado: 18000, saldo_pendiente_generado: 12000 },
  { estado_item: 'NO_COBRADO', codigo_causa: 'SALDO_INSUFICIENTE', monto_total_solicitado: 8000, monto_cobrado: 0, saldo_pendiente_generado: 8000 }
]);
assert.strictEqual(resumen.total, 3);
assert.strictEqual(resumen.cobradosTotal, 1);
assert.strictEqual(resumen.cobradosParcial, 1);
assert.strictEqual(resumen.noCobrados, 1);
assert.strictEqual(resumen.montoObjetivo, 48000);
assert.strictEqual(resumen.montoCobrado, 28000);
assert.strictEqual(resumen.saldoPendiente, 20000);
assert.strictEqual(resumen.porCausa.SALDO_INSUFICIENTE, 1);

console.log('OK: evaluacionesCuadAltas.test.js (todas las aserciones pasaron)');
