import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const hubJs = fs.readFileSync(path.join(root, 'js/asociadoHub360.js'), 'utf8');
const fichasJs = fs.readFileSync(path.join(root, 'js/fichasAsociados.js'), 'utf8');

test('index.html incluye botón Sincronizar FEDEM / CUAD, filtros por fuente, barra de progreso y modal accesible', () => {
  assert.match(html, /id="btnSincronizarPadronExterno360"/);
  assert.match(html, /id="selectFiltroFuentePadron"/);
  assert.match(html, /id="selectFiltroPrestamosFedemPadron"/);
  assert.match(html, /id="padronSyncMasivoProgressWrap"/);
  assert.match(html, /id="modalSyncPadronExterno360"[^>]*role="dialog"[^>]*aria-modal="true"/);
});

test('asociadoHub360.js consulta /api/asociados/directorio con paginación y pills FEDEM/CUAD', () => {
  assert.match(hubJs, /\/api\/asociados\/directorio\?/);
  assert.match(hubJs, /Padrón Total \(Base 360°\)/);
  assert.match(hubJs, /Sincronizados FEDEM \/ CUAD/);
  assert.match(hubJs, /Disp\. CUAD/);
});

test('fichasAsociados.js expone sincronización masiva en segundo plano, exportación Excel y auto-enriquecimiento al abrir ficha', () => {
  assert.match(html, /id="btnExportarPadronExcel360"/);
  assert.match(fichasJs, /\/api\/asociados\/directorio\/exportar-excel/);
  assert.match(fichasJs, /global\.exportarPadronAsociadosExcel360 = exportarPadronAsociadosExcel360/);
  assert.match(fichasJs, /\/api\/asociados\/sincronizar-padron-masivo/);
  assert.match(fichasJs, /\/api\/asociados\/sincronizar-padron-masivo\/estado/);
  assert.match(fichasJs, /\/api\/asociados\/sincronizar-padron-masivo\/detener/);
  assert.match(fichasJs, /_autoEnriquecerFichaFaltantesBackground/);
  assert.match(fichasJs, /global\.abrirModalSyncPadronExterno360 = abrirModalSyncPadronExterno360/);
  assert.match(fichasJs, /global\.iniciarSincronizacionPadronMasivo360 = iniciarSincronizacionPadronMasivo360/);
});

test('Navegación de retorno: barra global Pantalla anterior / Pantalla principal e Índice general de Asociados', () => {
  assert.match(html, /id="mmGlobalNavBackBar"/);
  assert.match(html, /id="btnMmVolverAnterior"/);
  assert.match(html, /id="btnMmIrInicio"/);
  assert.match(html, /id="btnMmVolverIndiceAsociados"/);
  assert.match(html, /id="btnVolverIndiceAsociados360"/);
  assert.match(html, /function volverPantallaAnterior\(\)/);
  assert.match(html, /function irPantallaPrincipal\(\)/);
  assert.match(hubJs, /function tieneFichaAbierta\(\)/);
  assert.match(hubJs, /global\._fichaPadronDniActivo = ''/);
  assert.match(hubJs, /detail\.innerHTML = '<div class="padron-empty-detail" style="display:none;"><\/div>'/);
  assert.match(fichasJs, /Volver al índice general/);
});

