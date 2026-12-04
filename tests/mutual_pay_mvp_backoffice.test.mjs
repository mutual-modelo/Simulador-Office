import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const mvpJs = fs.readFileSync(path.join(root, 'js/mutualPayMvpBackoffice.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/styles/simulador.css'), 'utf8');

test('Mutual Pay MVP Backoffice está montado en #view-mutual-pay preservando consola v1', () => {
  assert.match(indexHtml, /id="mpMvpBackofficeRoot"/, 'Falta contenedor #mpMvpBackofficeRoot');
  assert.match(indexHtml, /id="mpLegacyV1Shell"/, 'Falta contenedor #mpLegacyV1Shell');
  assert.match(indexHtml, /js\/mutualPayMvpBackoffice\.js/, 'Falta carga lazy de js/mutualPayMvpBackoffice.js');
  assert.match(indexHtml, /initMutualPayMvpBackoffice/, 'Falta inicialización de initMutualPayMvpBackoffice');
  assert.match(indexHtml, /rol === 'admin' \|\| rol === 'administrador' \|\| rol === 'analista'/, 'tieneAccesoMutualPay debe habilitar Admin y Analista');
});

test('Mutual Pay MVP Backoffice soporta alta individual, importación por lote, modo acceso y liquidaciones', () => {
  assert.match(mvpJs, /\/admin\/asociados\/importar-lote/, 'Falta endpoint de importación por lote');
  assert.match(mvpJs, /\/admin\/asociados\/plantilla/, 'Falta endpoint de descarga de plantilla CSV');
  assert.match(mvpJs, /PIN_WHATSAPP/, 'Falta opción de acceso PIN_WHATSAPP');
  assert.match(mvpJs, /RAPIDO/, 'Falta opción de acceso RAPIDO');
  assert.match(mvpJs, /google_sheet_url/, 'Falta soporte para enlace de Google Sheets');
  assert.match(mvpJs, /\/admin\/ventas\/manual/, 'Falta gestión manual de ventas');
  assert.match(mvpJs, /\/admin\/liquidaciones/, 'Falta módulo de liquidaciones');
  assert.match(mvpJs, /toggleModoAccesoAsociadoMpMvp/, 'Falta toggle rápido de modo de acceso');
});

test('Estilos de Mutual Pay MVP incluyen modo claro, modo oscuro y preservan recuadro blanco final', () => {
  assert.match(css, /\.mpmvp-hero/, 'Falta estilo .mpmvp-hero');
  assert.match(css, /\[data-theme="dark"\] \.mpmvp-card/, 'Falta soporte dark mode en .mpmvp-card');
  const idxMvp = css.lastIndexOf('.mpmvp-table td');
  const idxWhite = css.lastIndexOf('.firmas-signature-light-box');
  assert.ok(idxMvp > 0 && idxWhite > idxMvp, 'Los estilos .mpmvp-* deben estar antes del bloque final firmas-signature-light-box');
});
