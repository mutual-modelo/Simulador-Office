import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const cuadJs = fs.readFileSync(path.join(ROOT, 'js', 'evaluacionesCuad.js'), 'utf8');
const mpMvpJs = fs.readFileSync(path.join(ROOT, 'js', 'mutualPayMvpBackoffice.js'), 'utf8');

test('Evaluaciones CUAD: integrada como pestaña dentro de Mutual Modelo APP (sin botón lateral separado)', () => {
  assert.doesNotMatch(indexHtml, /id="btnNavEvaluacionesCuad"/, 'No debe quedar botón lateral separado');
  assert.match(indexHtml, /js\/evaluacionesCuad\.js\?v=2/);
  assert.match(mpMvpJs, /id:\s*'evaluaciones_cuad'[\s\S]*?Evaluaciones CUAD/);
  assert.match(mpMvpJs, /mountEvaluacionesCuadPanel/);
  assert.match(cuadJs, /id="btnDescargarPlantillaXlsxCuad"/);
  assert.match(cuadJs, /id="btnDescargarPlantillaCuad"/);
  assert.match(cuadJs, /id="btnExportarXlsxCuad"/);
  assert.match(cuadJs, /id="inpCuadArchivoCsv"[^>]*accept="[^"]*\.xlsx/);
  assert.match(cuadJs, /id="inpCuadDniIndividual"/);
  assert.match(cuadJs, /id="tbodyEvaluacionesCuad"/);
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
