import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const fichasJs = fs.readFileSync(path.join(ROOT, 'js', 'fichasAsociados.js'), 'utf8');
const auditoria20Js = fs.readFileSync(path.join(ROOT, 'js', 'auditoria20.js'), 'utf8');
const firmasAmmerJs = fs.readFileSync(path.join(ROOT, 'js', 'firmasAmmer.js'), 'utf8');

test('Fase 2: Sidebar unificado en único botón "Fichas y Validaciones" y topbar de 3 sub-tabs', () => {
  assert.match(indexHtml, /id="btnNavFichaAsociado"[^>]*data-view="view-ficha-asociado"[^>]*>[\s\S]*?Fichas y Validaciones/);
  assert.doesNotMatch(indexHtml, /id="btnNavAuditoriaIA"/, 'No debe existir botón separado #btnNavAuditoriaIA en el sidebar');
  assert.doesNotMatch(indexHtml, /id="btnNavFirmasAmmer"/, 'No debe existir botón separado #btnNavFirmasAmmer en el sidebar');

  assert.match(indexHtml, /id="fichasValidacionesTopBar"/);
  assert.match(indexHtml, /id="btnFvSubTab_asociados"/);
  assert.match(indexHtml, /id="btnFvSubTab_auditoria"/);
  assert.match(indexHtml, /id="btnFvSubTab_firmas"/);
  assert.match(indexHtml, /function\s+cambiarSubVistaFichasValidaciones\s*\(/);
});

test('Fase 2: Buscador autocompletado con sugerencias sin listado lateral fijo en #view-ficha-asociado', () => {
  assert.doesNotMatch(indexHtml, /class="padron-split-grid"/, 'No debe renderizar columna lateral fija de asociados');
  assert.doesNotMatch(indexHtml, /id="padronFichasListaContainer"/, 'No debe existir #padronFichasListaContainer');
  assert.doesNotMatch(indexHtml, /id="padronResultadosCountBadge"/, 'No debe existir badge de listado fijo lateral');

  assert.match(indexHtml, /id="padronAutocompleteWrap"/);
  assert.match(indexHtml, /id="inputBuscarFichaPadron"[^>]*oninput="buscarSugerenciasPadron\(this\.value\)"/);
  assert.match(indexHtml, /id="btnLimpiarBusquedaPadron"[^>]*onclick="limpiarBusquedaPadron\(\)"/);
  assert.match(indexHtml, /id="padronSugerenciasDropdown"[^>]*role="listbox"/);
  assert.match(indexHtml, /id="fichaAsociadoDetalleContainer"/);

  for (const fn of [
    'initVistaFichasAsociados',
    'buscarSugerenciasPadron',
    'abrirSugerenciasPadron',
    'cerrarSugerenciasPadron',
    'limpiarBusquedaPadron',
    'seleccionarAsociadoDesdeSugerencia'
  ]) {
    assert.match(fichasJs, new RegExp(`function\\s+${fn}\\s*\\(`), `Falta función ${fn} en js/fichasAsociados.js`);
    assert.match(fichasJs, new RegExp(`global\\.${fn}\\s*=\\s*${fn}`), `Falta export global.${fn} en js/fichasAsociados.js`);
  }

  assert.match(fichasJs, /cerrarSugerenciasPadron\(\);\s*\n\s*cargarFichaDetalleAsociado\(dniClean\);/, 'Al seleccionar sugerencia debe cerrar el dropdown y cargar el detalle');
});

test('Fase 2: Control de roles estricto (Comercializador bloqueado, Analista simplificado, Admin completo)', () => {
  assert.match(indexHtml, /function\s+tieneAccesoPadronFichas[\s\S]*?rol === 'analista' \|\| rol === 'admin' \|\| rol === 'administrador'/);
  assert.match(indexHtml, /!tieneAccesoPadronFichas\(sess\)[\s\S]*?viewId = 'view-simulador'/);
  assert.match(indexHtml, /const\s+mobileTabAud\s*=\s*document\.getElementById\('mobileTabAuditoria'\)[\s\S]*?puedeVerPadronFichas\s*\?\s*'flex'\s*:\s*'none'/);
  assert.match(indexHtml, /if\s*\(puedeVerFichas\)\s*\{[\s\S]*?Ir a Fichas y Validaciones[\s\S]*?Auditoría IA[\s\S]*?Firmas AMMER/);

  // Analista simplificado vs Admin completo
  assert.match(fichasJs, /const mostrarJsonTecnico = _esAdminActual\(\);/);
  assert.match(auditoria20Js, /function _renderBloqueForenseAudit20[\s\S]*?esAdminAuditoria/);
  assert.match(firmasAmmerJs, /const esAdminFirmas = esRolAdminFirmas\(\);[\s\S]*?esAdminFirmas && ev\.detalle_json/);
  assert.match(firmasAmmerJs, /const esAdminBit = esRolAdminFirmas\(\);[\s\S]*?esAdminBit && ev\.detalle_json/);
});

test('Bandeja y Plantillas de Firmas: Analista usa diseño simplificado y Admin conserva control completo', () => {
  assert.match(indexHtml, /id="firmasBreadcrumb"/);
  assert.match(indexHtml, /id="firmasHeroBanner"/);
  assert.match(indexHtml, /id="lblTabFirmaBandeja"/);
  assert.match(indexHtml, /id="btnExportarBandejaFirmasCsv"/);
  assert.match(indexHtml, /id="btnCertificadoPadesFirmas"/);
  assert.match(indexHtml, /id="thBandejaFirmaAcciones"/);

  assert.match(firmasAmmerJs, /setVis\('firmasBreadcrumb', !soloAnalista\)/);
  assert.match(firmasAmmerJs, /setVis\('firmasHeroBanner', !soloAnalista\)/);
  assert.match(firmasAmmerJs, /setVis\('btnExportarBandejaFirmasCsv', !soloAnalista/);
  assert.match(firmasAmmerJs, /setVis\('btnCertificadoPadesFirmas', !soloAnalista/);
  assert.match(firmasAmmerJs, /setVis\('btnRepararPdfsFirmasBandeja', esAdmin/);
  assert.match(firmasAmmerJs, /btnRepararPdfs\.style\.display = esAdmin \? 'inline-flex' : 'none'/);
  assert.match(firmasAmmerJs, /function renderMetricasFirmas[\s\S]*?if \(esRolSoloAnalistaFirmas\(\)\)/);
  assert.match(firmasAmmerJs, /regenerarPdfBtn = \(\(est === 'FIRMADO' \|\| est === 'PARCIAL'\) && esRolAdminFirmas\(\)\)/);
});
