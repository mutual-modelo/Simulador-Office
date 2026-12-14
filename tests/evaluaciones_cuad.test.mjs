import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const cuadJs = fs.readFileSync(path.join(ROOT, 'js', 'evaluacionesCuad.js'), 'utf8');
const mpMvpJs = fs.readFileSync(path.join(ROOT, 'js', 'mutualPayMvpBackoffice.js'), 'utf8');

const cssSim = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'simulador.css'), 'utf8');

test('Evaluaciones CUAD: integrada como pestaña dentro de Mutual Modelo APP (sin botón lateral separado)', () => {
  assert.doesNotMatch(indexHtml, /id="btnNavEvaluacionesCuad"/, 'No debe quedar botón lateral separado');
  assert.match(indexHtml, /js\/evaluacionesCuad\.js\?v=\d+/);
  assert.match(cuadJs, /_badgePlazosCuadHtml/);
  assert.match(cuadJs, /elegibilidad_plazos/);
  assert.match(indexHtml, /js\/mutualPayMvpBackoffice\.js\?v=\d+/);
  assert.match(indexHtml, /src\/styles\/simulador\.css\?v=\d+/);
  assert.match(mpMvpJs, /id:\s*'evaluaciones_cuad'[\s\S]*?Evaluaciones CUAD/);
  assert.match(mpMvpJs, /mountEvaluacionesCuadPanel/);
  assert.match(mpMvpJs, /abrirAltaCuadDesdeVentaMpMvp/);
  assert.match(mpMvpJs, /abrirAltaCuadDesdeAyudaMpMvp/);
  assert.match(cuadJs, /id="btnDescargarPlantillaXlsxCuad"/);
  assert.match(cuadJs, /id="btnDescargarPlantillaCuad"/);
  assert.match(cuadJs, /id="btnExportarXlsxCuad"/);
  assert.match(cuadJs, /id="inpCuadArchivoCsv"[^>]*accept="[^"]*\.xlsx/);
  assert.match(cuadJs, /id="inpCuadDniIndividual"/);
  assert.match(cuadJs, /id="tbodyEvaluacionesCuad"/);
  assert.match(cuadJs, /id="cuadEvaluacionesPaginacion"/);
  assert.match(cuadJs, /id="cuadLoteBgMeta"/);
  assert.match(cuadJs, /\/api\/cuad\/lotes/);
  assert.match(cuadJs, /\/api\/cuad\/lotes\/activo/);
  assert.match(cuadJs, /\/cancelar/);
  assert.match(cuadJs, /sincronizarLoteActivoCuad/);
  assert.match(cuadJs, /cambiarPaginaEvaluacionesCuad/);
  assert.match(cuadJs, /cambiarTamanoPaginaEvaluacionesCuad/);
  assert.match(cuadJs, /abrirModalAltaCuad/);
  assert.match(cuadJs, /abrirModalOrdenesCuad/);
  assert.match(cuadJs, /eliminarAsociadoEvaluadoCuad/);
  assert.match(cuadJs, /\/api\/cuad\/evaluaciones\/\$\{encodeURIComponent/);
  assert.match(cuadJs, /\/api\/cuad\/alta\/preparar/);
  assert.match(cuadJs, /\/api\/cuad\/alta\/registrar/);
  assert.match(cuadJs, /\/api\/cuad\/ordenes/);
  assert.match(cuadJs, /\/api\/cuad\/cuotas\/cancelar/);
  assert.match(cuadJs, /id="cuadAltaConfirmBox"/);
  assert.match(cuadJs, /id="cuadCancelConfirmBox"/);

  // Sin scroll horizontal en Mutual Modelo APP (ancho 100% + wrap en tablas)
  assert.match(cssSim, /\.workspace-inner-container:has\(#view-mutual-pay\.active\)\{max-width:100%\}/);
  assert.match(cssSim, /\.mpmvp-table-wrap\s*\{[\s\S]*?overflow-x:\s*hidden;/);
  assert.doesNotMatch(mpMvpJs, /flex-wrap:nowrap/);

  // Cuentas Corrientes unificada: Orden Madre + FIFO en una sola vista (sin botón separado)
  assert.doesNotMatch(mpMvpJs, /📅 Cuotas y Conciliación \(FIFO\)/);
  assert.match(mpMvpJs, /id="mpMvpCtacteOrdenMadreBox"\s+data-embebido="1"/);
  assert.match(mpMvpJs, /togglePanelConcCtacteMpMvp\(\)/);
});

test('Evaluaciones CUAD: parsearCsvAsociadosCuad, parsearFilasMatrizCuad, calcularAperturaCuotasUi y paginarEvaluacionesCuadUi', () => {
  const sandbox = { window: {}, globalThis: {}, console };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(cuadJs, sandbox);

  assert.equal(typeof sandbox.parsearCsvAsociadosCuad, 'function');
  assert.equal(typeof sandbox.parsearFilasMatrizCuad, 'function');
  assert.equal(typeof sandbox.calcularAperturaCuotasUi, 'function');
  assert.equal(typeof sandbox.paginarEvaluacionesCuadUi, 'function');
  assert.equal(typeof sandbox.cambiarPaginaEvaluacionesCuad, 'function');
  assert.equal(typeof sandbox.cambiarTamanoPaginaEvaluacionesCuad, 'function');
  assert.equal(typeof sandbox.sincronizarLoteActivoCuad, 'function');
  assert.equal(typeof sandbox.abrirModalAltaCuad, 'function');
  assert.equal(typeof sandbox.abrirModalOrdenesCuad, 'function');

  const csvSemicolon = '\uFEFFdni;apellido_nombre\r\n24.399.734;SOSA LIDIA GABRIELA\r\n24399734;DUPLICADO\r\n30111222;PEREZ JUAN\r\n';
  const parsed1 = JSON.parse(JSON.stringify(sandbox.parsearCsvAsociadosCuad(csvSemicolon)));
  assert.equal(parsed1.length, 2);
  assert.deepEqual(parsed1[0], { dni: '24399734', apellido_nombre: 'SOSA LIDIA GABRIELA' });
  assert.deepEqual(parsed1[1], { dni: '30111222', apellido_nombre: 'PEREZ JUAN' });

  const csvCommasNoHeader = '20123456,GOMEZ ANA\n25999888\n';
  const parsed2 = JSON.parse(JSON.stringify(sandbox.parsearCsvAsociadosCuad(csvCommasNoHeader)));
  assert.equal(parsed2.length, 2);
  assert.deepEqual(parsed2[0], { dni: '20123456', apellido_nombre: 'GOMEZ ANA' });
  assert.deepEqual(parsed2[1], { dni: '25999888', apellido_nombre: '' });

  const excelMatrix = [
    ['Apellido y Nombre', 'Documento'],
    ['SOSA LIDIA GABRIELA', 24399734],
    ['DUPLICADO', '24.399.734'],
    ['LOPEZ MARIA', 28444555]
  ];
  const parsedXlsx = JSON.parse(JSON.stringify(sandbox.parsearFilasMatrizCuad(excelMatrix)));
  assert.equal(parsedXlsx.length, 2);
  assert.deepEqual(parsedXlsx[0], { dni: '24399734', apellido_nombre: 'SOSA LIDIA GABRIELA' });
  assert.deepEqual(parsedXlsx[1], { dni: '28444555', apellido_nombre: 'LOPEZ MARIA' });

  const apertura = JSON.parse(JSON.stringify(sandbox.calcularAperturaCuotasUi(3, 15000, 30000, 0)));
  assert.equal(apertura.length, 3);
  assert.deepEqual(apertura[0], { cuota: 1, capital: 10000, gastos: 5000 });
  assert.deepEqual(apertura[2], { cuota: 3, capital: 10000, gastos: 5000 });

  const lista632 = Array.from({ length: 632 }, (_, i) => ({ dni: String(20000000 + i) }));
  const pag1 = JSON.parse(JSON.stringify(sandbox.paginarEvaluacionesCuadUi(lista632, 1, 25)));
  assert.equal(pag1.page, 1);
  assert.equal(pag1.pageSize, 25);
  assert.equal(pag1.total, 632);
  assert.equal(pag1.totalPages, 26);
  assert.equal(pag1.startIdx, 0);
  assert.equal(pag1.endIdx, 25);
  assert.equal(pag1.items.length, 25);
  assert.equal(pag1.items[0].dni, '20000000');

  const pagUlt = JSON.parse(JSON.stringify(sandbox.paginarEvaluacionesCuadUi(lista632, 99, 25)));
  assert.equal(pagUlt.page, 26);
  assert.equal(pagUlt.startIdx, 625);
  assert.equal(pagUlt.endIdx, 632);
  assert.equal(pagUlt.items.length, 7);

  const pagInvalidSize = JSON.parse(JSON.stringify(sandbox.paginarEvaluacionesCuadUi(lista632, 2, 999)));
  assert.equal(pagInvalidSize.pageSize, 25);
  assert.equal(pagInvalidSize.page, 2);
  assert.equal(pagInvalidSize.startIdx, 25);

  const pagVacia = JSON.parse(JSON.stringify(sandbox.paginarEvaluacionesCuadUi([], 3, 50)));
  assert.equal(pagVacia.page, 1);
  assert.equal(pagVacia.totalPages, 1);
  assert.equal(pagVacia.items.length, 0);
});
