import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

test('evaluacionesSidecreer.js parsea CSV de tarjetas y expone mountEvaluacionesSidecreerPanel', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'evaluacionesSidecreer.js'), 'utf-8');
  const sandbox = {
    window: {},
    document: { documentElement: { dataset: {} } },
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    URLSearchParams,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(src, sandbox);

  assert.equal(typeof sandbox.mountEvaluacionesSidecreerPanel, 'function');
  assert.equal(typeof sandbox.__SidecreerHubTestApi.parsearCsvTarjetas, 'function');

  const csv = [
    'numero_tarjeta;dni;apellido_nombre;vencimiento;suplente_salud',
    '5049 6200 1234 5671;30.111.222;PEREZ JUAN;12/28;SI',
    '5049620012345670;32444555;GOMEZ LAURA;03/27;NO',
    '12345;99999999;TARJETA INVALIDA;12/28;NO',
  ].join('\n');

  const parsed = sandbox.__SidecreerHubTestApi.parsearCsvTarjetas(csv);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].numero_tarjeta, '5049620012345671');
  assert.equal(parsed[0].dni, '30111222');
  assert.equal(parsed[0].suplente_salud, true);
  assert.equal(parsed[1].suplente_salud, false);
});

test('extension-ammer v4.1 manifest, helper y portal mock están completos y válidos', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'extension-ammer', 'manifest.json'), 'utf-8')
  );
  assert.ok(String(manifest.version).startsWith('4.'));
  assert.ok(manifest.host_permissions.includes('https://pagos.sidecreer.com.ar/*'));

  const scEntry = manifest.content_scripts.find(
    (c) => Array.isArray(c.js) && c.js.includes('sidecreer_pagos_helper.js')
  );
  assert.ok(scEntry, 'Debe registrar sidecreer_pagos_helper.js en content_scripts');
  assert.ok(scEntry.matches.includes('https://pagos.sidecreer.com.ar/*'));

  // Validar sintaxis JS de helper, bridge y background
  for (const rel of [
    'extension-ammer/sidecreer_pagos_helper.js',
    'extension-ammer/bridge_simulador.js',
    'extension-ammer/background.js',
    'js/evaluacionesSidecreer.js',
  ]) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf-8');
    assert.doesNotThrow(() => new vm.Script(code, { filename: rel }), `Sintaxis válida en ${rel}`);
  }

  // Verificar que el fixture HTML mock contiene las 4 pantallas clave del instructivo
  const mockHtml = fs.readFileSync(
    path.join(ROOT, 'tests', 'fixtures', 'sidecreer_portal_mock.html'),
    'utf-8'
  );
  assert.ok(mockHtml.includes('Enviar Link de Pago'));
  assert.ok(mockHtml.includes('Mis Operaciones'));
  assert.ok(mockHtml.includes('Links enviados'));
  assert.ok(mockHtml.includes('Plan 3'));
  assert.ok(mockHtml.includes('-1507'));

  // Verificar hotfix anti-bucle en sidecreer_pagos_helper.js
  const helperCode = fs.readFileSync(path.join(ROOT, 'extension-ammer', 'sidecreer_pagos_helper.js'), 'utf-8');
  assert.ok(helperCode.includes('_esMutacionPropia'), 'Debe filtrar mutaciones propias del MutationObserver');
  assert.ok(helperCode.includes('_ultimaFirmaBarra'), 'Debe evitar reconstruir la barra si no cambió');

  // Verificar paquete Agente Silencioso Multi-PC y archivos instaladores
  const agentZip = path.join(ROOT, 'downloads', 'ammer-sidecreer-agent.zip');
  assert.ok(fs.existsSync(agentZip), 'Debe existir downloads/ammer-sidecreer-agent.zip');
  assert.ok(fs.statSync(agentZip).size > 2000);
  const batPath = path.join(ROOT, 'sidecreer-sync-agent', 'INSTALAR_AGENTE.bat');
  const uninstPath = path.join(ROOT, 'sidecreer-sync-agent', 'DESINSTALAR_AGENTE.bat');
  const ps1Path = path.join(ROOT, 'sidecreer-sync-agent', 'instalar.ps1');
  const vbsPath = path.join(ROOT, 'sidecreer-sync-agent', 'EJECUTAR_OCULTO.vbs');
  assert.ok(fs.existsSync(batPath));
  assert.ok(fs.existsSync(ps1Path));
  assert.ok(fs.existsSync(vbsPath));

  // Garantizar ASCII puro + CRLF en .bat/.ps1 para evitar fallos de cmd.exe ("ho" no se reconoce)
  for (const p of [batPath, uninstPath, ps1Path]) {
    const raw = fs.readFileSync(p, 'utf-8');
    assert.ok(!/[^\x00-\x7F]/.test(raw), `${path.basename(p)} debe ser ASCII puro`);
    assert.ok(raw.includes('\r\n'), `${path.basename(p)} debe usar saltos de linea CRLF`);
    assert.ok(!/(?<!\r)\n/.test(raw), `${path.basename(p)} no debe tener LF sueltos`);
  }
  const ps1Src = fs.readFileSync(ps1Path, 'utf-8');
  assert.ok(ps1Src.includes('nodejs.org/dist/v'), 'instalar.ps1 debe auto-descargar Node.js portable si falta');
  assert.ok(ps1Src.includes('playwright-core install chromium'), 'instalar.ps1 debe tener fallback automatico de Chromium');
  const vbsSrc = fs.readFileSync(vbsPath, 'utf-8');
  assert.ok(vbsSrc.includes('\\node\\node.exe'), 'EJECUTAR_OCULTO.vbs debe priorizar Node.js portable');

  const hubSrc = fs.readFileSync(path.join(ROOT, 'js', 'evaluacionesSidecreer.js'), 'utf-8');
  assert.ok(hubSrc.includes('sidecreerHubAbrirModalAgente'));
  assert.ok(hubSrc.includes('downloads/ammer-sidecreer-agent.zip'));
  assert.ok(hubSrc.includes('sidecreerHubSetFiltroOps'));
  assert.ok(hubSrc.includes('sidecreerHubSetOpsPage'));
  assert.ok(hubSrc.includes('sidecreerHubExportarOpsCsv'));
});

test('Portal Sidecreer Pagos filtra por mes, búsqueda, resultado, cuotas y ordena correctamente', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'evaluacionesSidecreer.js'), 'utf-8');
  const sandbox = {
    window: {},
    document: { documentElement: { dataset: {} } },
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    URLSearchParams,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(src, sandbox);

  const api = sandbox.__SidecreerHubTestApi;
  assert.equal(api.parseFechaPortal('15/11/2026').ym, '2026-11');
  assert.equal(api.parseFechaPortal('2026-12-03').ym, '2026-12');

  const sampleOps = [
    { nro_transaccion: '101', fecha_operacion: '10/12/2026', importe: 50000, cuotas: 12, resultado: 'AUTORIZADO', asociado_nombre: 'PEREZ JUAN', es_prueba: false },
    { nro_transaccion: '102', fecha_operacion: '02/12/2026', importe: 120000, cuotas: 24, resultado: 'RECHAZADO', asociado_nombre: 'GOMEZ LAURA', es_prueba: false },
    { nro_transaccion: '103', fecha_operacion: '20/11/2026', importe: 80000, cuotas: 12, resultado: 'AUTORIZADO', asociado_nombre: 'LOPEZ CARLOS', es_prueba: false },
    { nro_transaccion: '999', fecha_operacion: '21/12/2026', importe: 1000, cuotas: 12, resultado: 'AUTORIZADO', asociado_nombre: 'TEST SANDBOX', es_prueba: true },
  ];

  api.setState({ operaciones: sampleOps, filtroOpsMes: '2026-12', filtroOpsSoloReales: true, ordenOps: 'importe_desc' });
  const r1 = api.filtrarYOrdenarOperaciones();
  assert.deepEqual(Array.from(r1.mesesDisponibles), ['2026-12', '2026-11']);
  assert.equal(r1.filtradas.length, 2);
  assert.equal(r1.filtradas[0].nro_transaccion, '102');
  assert.equal(r1.resumenFiltrado.autorizadas, 1);
  assert.equal(r1.resumenFiltrado.monto_autorizado, 50000);

  api.setState({ filtroOpsMes: '', filtroOpsQ: 'lopez', filtroOpsSoloReales: false });
  const r2 = api.filtrarYOrdenarOperaciones();
  assert.equal(r2.filtradas.length, 1);
  assert.equal(r2.filtradas[0].nro_transaccion, '103');
});
