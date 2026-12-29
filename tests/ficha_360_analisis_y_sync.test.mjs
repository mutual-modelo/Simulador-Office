import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fichasPath = path.resolve(__dirname, '../js/fichasAsociados.js');
const src = fs.readFileSync(fichasPath, 'utf8');

test('Ficha 360° incluye pilares LISTAS_UIF y RENAPER y centro de análisis en segundo plano', () => {
  assert.match(src, /pilaresCore\s*=\s*\['DNI',\s*'SERVICIO',\s*'RECIBO',\s*'CAJAJPER',\s*'BOLETIN_ER',\s*'LISTAS_UIF',\s*'RENAPER'\]/);
  assert.ok(src.includes('id="ficha360BgChecksWrap"'));
  assert.ok(src.includes('id="ficha360BgChecksGrid"'));
  assert.ok(src.includes('/api/asociados/${encodeURIComponent(dniClean)}/analisis-360'));
  assert.ok(src.includes('ejecutarAnalisis360Background(dniClean, { forzar: false })'));
});

test('Ficha 360° incluye evaluaciones in-place de CUAD y FEDEM sin salir de la pantalla', () => {
  assert.ok(src.includes('id="fvInPlaceCuadResult"'));
  assert.ok(src.includes('id="fvInPlaceFedemResult"'));
  assert.match(src, /consultarEvaluacionInPlace360\(\\?'cuad\\?'/);
  assert.match(src, /consultarEvaluacionInPlace360\(\\?'fedem\\?'/);
  assert.ok(src.includes('/api/cuad/consultar-disponible'));
  assert.ok(src.includes('/api/fedem-gya/consultar-asociado'));
});

test('Ficha 360° incluye modal comparador (diff) accesible para sincronizar desde FEDEM / CUAD', () => {
  assert.ok(src.includes('id="btnFvAccionSyncExternos"'));
  assert.ok(src.includes('abrirModalSincronizarExternos360'));
  assert.ok(src.includes('/api/asociados/${encodeURIComponent(dni)}/enriquecer-preview'));
  assert.ok(src.includes("modal.setAttribute('role', 'dialog')"));
  assert.ok(src.includes("modal.setAttribute('aria-modal', 'true')"));
  assert.ok(src.includes('global.abrirModalSincronizarExternos360 = abrirModalSincronizarExternos360'));
  assert.ok(src.includes('global.ejecutarAnalisis360Background = ejecutarAnalisis360Background'));
});
