import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const mvpJs = fs.readFileSync(path.join(root, 'js/mutualPayMvpBackoffice.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/styles/simulador.css'), 'utf8');

test('Mutual Pay MVP Backoffice está montado en #view-mutual-pay sin consola v1 muerta', () => {
  assert.match(indexHtml, /id="mpMvpBackofficeRoot"/, 'Falta contenedor #mpMvpBackofficeRoot');
  assert.doesNotMatch(indexHtml, /id="mpLegacyV1Shell"/, 'No debería quedar el contenedor legacy #mpLegacyV1Shell');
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
  const idxNew = css.lastIndexOf('.mpmvp-proc-overlay');
  const idxWhite = css.lastIndexOf('.firmas-signature-light-box');
  assert.ok(idxMvp > 0 && idxWhite > idxMvp, 'Los estilos .mpmvp-* deben estar antes del bloque final firmas-signature-light-box');
  assert.ok(idxNew > 0 && idxWhite > idxNew, 'Los estilos .mpmvp-proc-overlay deben estar antes de firmas-signature-light-box');
});

test('Backoffice UX/UI v2: motor de estados de botones, ventanita Procesando, skeletons y navegación por dominios', () => {
  const ecoJs = fs.readFileSync(path.join(root, 'js/mutualPayMvpEcosistema.js'), 'utf8');

  assert.match(mvpJs, /function mpMvpRunAction\(/, 'Falta helper centralizado mpMvpRunAction');
  assert.match(mvpJs, /function setBtnBusyMpMvp\(/, 'Falta manejador de estado busy en botones');
  assert.match(mvpJs, /function mostrarVentanaProcesandoMpMvp\(/, 'Falta ventanita modal de procesamiento');
  assert.match(mvpJs, /id = 'mpMvpProcOverlay'/, 'Falta contenedor modal #mpMvpProcOverlay');
  assert.match(mvpJs, /renderSkeletonPanelHtml/, 'Faltan skeletons de carga por panel');
  assert.match(mvpJs, /function renderPanelInicio\(/, 'Falta pantalla guiada Resumen Operativo (inicio)');
  assert.match(mvpJs, /function renderPanelConfiguracion\(/, 'Falta pantalla unificada Configuración Admin');
  assert.match(mvpJs, /function toggleRowMenuMpMvp\(/, 'Falta menú desplegable ⋮ por fila');
  assert.match(mvpJs, /mpmvp-adv-filters/, 'Faltan filtros avanzados progresivos en acordeón');
  assert.match(mvpJs, /mpmvp-sidebar/, 'Falta navegación lateral organizada por dominios');
  assert.match(ecoJs, /setBtnBusyMpMvp/, 'Ecosistema debe compartir estados de botón busy');
  assert.match(ecoJs, /mpMvpMostrarProcesando/, 'Ecosistema debe usar ventanita de procesamiento en envíos masivos');
  assert.match(css, /\.mpmvp-spinner/, 'Falta spinner CSS para botones y modales');
  assert.match(css, /\.mpmvp-topbar-progress/, 'Falta barra de progreso superior');
  assert.match(css, /\[data-theme="dark"\] \.mpmvp-sidebar/, 'Falta soporte Dark Mode para el menú lateral');
  assert.match(indexHtml, /mpmvp-skeleton-wrap/, 'Falta skeleton inicial en #mpMvpBackofficeRoot');
});

