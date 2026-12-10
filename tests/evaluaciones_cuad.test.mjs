import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const cuadJs = fs.readFileSync(path.join(ROOT, 'js', 'evaluacionesCuad.js'), 'utf8');

test('Evaluaciones CUAD: pestaña en sidebar, vista dedicada y carga lazy registradas en index.html', () => {
  assert.match(indexHtml, /id="btnNavEvaluacionesCuad"[^>]*data-view="view-evaluaciones-cuad"/);
  assert.match(indexHtml, /<section id="view-evaluaciones-cuad" class="app-view">/);
  assert.match(indexHtml, /id="btnDescargarPlantillaXlsxCuad"/);
  assert.match(indexHtml, /id="btnDescargarPlantillaCuad"/);
  assert.match(indexHtml, /id="btnExportarXlsxCuad"/);
  assert.match(indexHtml, /id="inpCuadArchivoCsv"[^>]*accept="[^"]*\.xlsx/);
  assert.match(indexHtml, /id="inpCuadDniIndividual"/);
  assert.match(indexHtml, /id="tbodyEvaluacionesCuad"/);
  assert.match(indexHtml, /evaluacionesCuad:\s*\{\s*src:\s*'js\/evaluacionesCuad\.js\?v=1'/);
});

test('Evaluaciones CUAD: parsearCsvAsociadosCuad y parsearFilasMatrizCuad soportan CSV y Excel (.xlsx)', () => {
  const sandbox = { window: {}, globalThis: {}, console };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(cuadJs, sandbox);

  assert.equal(typeof sandbox.parsearCsvAsociadosCuad, 'function');
  assert.equal(typeof sandbox.parsearFilasMatrizCuad, 'function');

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
});
