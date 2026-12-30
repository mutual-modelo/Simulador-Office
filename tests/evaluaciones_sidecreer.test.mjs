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

  // Verificar arquitectura ultra-liviana v4.2 en sidecreer_pagos_helper.js (CERO MutationObserver)
  const helperCode = fs.readFileSync(path.join(ROOT, 'extension-ammer', 'sidecreer_pagos_helper.js'), 'utf-8');
  assert.ok(!helperCode.includes('new MutationObserver'), 'sidecreer_pagos_helper.js v4.2 NO debe usar MutationObserver');
  assert.ok(helperCode.includes('extraerFilasDeInteractiveGrid'), 'Debe soportar Oracle APEX Interactive Grid (.a-GV)');
  assert.ok(helperCode.includes('__ammerGuardDelegated'), 'Debe usar delegación pasiva O(1) para el guard de checkout');
  const extZip42 = path.join(ROOT, 'downloads', 'ammer-extension-v4.2.0.zip');
  assert.ok(fs.existsSync(extZip42), 'Debe existir downloads/ammer-extension-v4.2.0.zip');
  assert.ok(fs.statSync(extZip42).size > 20000);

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

test('Agente v1.8.1 y Helper v4.2 extraen Oracle APEX Interactive Grid (.a-GV con .a-GV-w-frozen vacío + .a-GV-w-scroll)', async () => {
  process.env.AMMER_AGENT_NO_AUTOSTART = '1';
  const {
    extraerTablaSidecreerEnDocumento,
    VERSION,
    DEFAULT_FECHA_DESDE_AR,
    resolverFechaHastaDinamica,
    formatearFechaHoyAr,
    esTextoRateLimitSidecreer,
    sumarDiasFechaAr,
  } = await import('../sidecreer-sync-agent/agent.mjs');
  assert.equal(VERSION, '1.8.1');
  assert.equal(DEFAULT_FECHA_DESDE_AR, '01/01/2025');
  assert.equal(esTextoRateLimitSidecreer('Demasiadas peticiones en poco tiempo. Espere.'), true);
  assert.equal(esTextoRateLimitSidecreer('Medios de Pago Online'), false);
  assert.equal(sumarDiasFechaAr('29/12/2026', 1), '30/12/2026');
  assert.equal(sumarDiasFechaAr('31/12/2026', 1), '01/01/2027');

  const refDate = new Date('2026-12-29T15:00:00Z');
  assert.equal(formatearFechaHoyAr(refDate), '29/12/2026');
  assert.equal(resolverFechaHastaDinamica('', false, refDate), '29/12/2026');
  assert.equal(resolverFechaHastaDinamica('15/12/2026', false, refDate), '29/12/2026');
  assert.equal(resolverFechaHastaDinamica('15/12/2026', true, refDate), '15/12/2026');

  const mkCell = (text) => ({
    textContent: text,
    querySelector: () => null,
    getAttribute: () => null,
  });
  const mkRow = (cells, id) => {
    const tds = cells.map(mkCell);
    return {
      getAttribute: (k) => (k === 'data-id' ? id : null),
      querySelector: (sel) => (sel === 'td' ? tds[0] || null : null),
      querySelectorAll: (sel) => (sel === 'td' ? tds : []),
    };
  };

  const headers = [
    'Fecha ↓≡',
    'Importe',
    'Origen de pago',
    'Código Plan',
    'Cuotas',
    'Tarjeta',
    'N° Transacción',
    'N° de Autorización',
    'Com. Asociado',
    'Resultado',
  ];
  const emptyTable = {
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  const scrollHdrTable = {
    querySelector: () => null,
    querySelectorAll: (sel) => (sel === 'thead th' ? headers.map(mkCell) : []),
  };
  const scrollRows = [
    mkRow(['21/12/2026', '$497832', 'Link de pago', '3', '24', '5049624098411118', '57527', '6147522', '', 'Autorizado'], 'r1'),
    mkRow(['21/12/2026', '$146610', 'Link de pago', '3', '6', '5049623279629126', '57525', '6147518', '', 'Autorizado'], 'r2'),
  ];
  const scrollBdyTable = {
    querySelector: () => null,
    querySelectorAll: (sel) => {
      if (sel === 'tbody tr') return scrollRows;
      if (sel === 'tbody tr td') return scrollRows.flatMap((r) => r.querySelectorAll('td'));
      return [];
    },
  };
  const gvEl = {
    closest: () => null,
    textContent: '1 - 5 de 362',
    querySelector: (sel) => {
      if (sel === '.a-GV-hdr .a-GV-w-frozen table') return emptyTable;
      if (sel === '.a-GV-hdr .a-GV-w-scroll table') return scrollHdrTable;
      if (sel === '.a-GV-bdy .a-GV-w-frozen table') return emptyTable;
      if (sel === '.a-GV-bdy .a-GV-w-scroll table') return scrollBdyTable;
      if (sel === '.a-GV-pageRange') return { textContent: '1 - 5 de 362' };
      return null;
    },
    querySelectorAll: (sel) => {
      if (sel === '.a-GV-hdr table') return [emptyTable, scrollHdrTable];
      if (sel === '.a-GV-bdy table') return [emptyTable, scrollBdyTable];
      return [];
    },
  };
  const fakeDoc = {
    defaultView: null,
    textContent: '1 - 5 de 362',
    querySelector: (sel) => (sel === '.a-GV-pageRange' ? { textContent: '1 - 5 de 362' } : null),
    querySelectorAll: (sel) => (sel === '.a-GV' ? [gvEl] : []),
  };

  // 1) Probar extractor del Agente Silencioso (agent.mjs)
  const resAgent = extraerTablaSidecreerEnDocumento('operaciones', fakeDoc);
  assert.equal(resAgent.source, 'apex-ig-dom');
  assert.equal(resAgent.rangeText, '1 - 5 de 362');
  assert.equal(resAgent.rows.length, 2);
  assert.equal(resAgent.rows[0].Fecha, '21/12/2026');
  assert.equal(resAgent.rows[0].Importe, '$497832');
  assert.equal(resAgent.rows[0]['N° Transacción'], '57527');
  assert.equal(resAgent.rows[0].Resultado, 'Autorizado');

  // 2) Probar extractor del Helper de Extensión (sidecreer_pagos_helper.js)
  const helperSrc = fs.readFileSync(path.join(ROOT, 'extension-ammer', 'sidecreer_pagos_helper.js'), 'utf-8');
  const helperBox = { window: {}, console, setTimeout, clearTimeout };
  helperBox.window = helperBox;
  vm.runInNewContext(helperSrc, helperBox);
  const resHelper = helperBox.__AmmerSidecreerHelper.detectarTablasSidecreer(fakeDoc);
  assert.ok(resHelper.operaciones, 'Helper v4.2 debe detectar Mis Operaciones en .a-GV');
  assert.equal(resHelper.operaciones.rows.length, 2);
  assert.equal(resHelper.operaciones.rows[1]['N° Transacción'], '57525');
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

  // Búsqueda por número de tarjeta completo, parcial, con espacios/guiones y fallback enmascarado
  const opsTarjetas = [
    {
      nro_transaccion: '58613',
      nro_autorizacion: '6148907',
      fecha_operacion: '29/12/2026',
      importe: 3335874,
      cuotas: 24,
      resultado: 'AUTORIZADO',
      numero_tarjeta: '5049621348025144',
      tarjeta_enmascarada: '5049 **** **** 5144',
      ultimos_4: '5144',
      es_prueba: false,
    },
    {
      nro_transaccion: '58607',
      nro_autorizacion: '6148894',
      fecha_operacion: '29/12/2026',
      importe: 7728000,
      cuotas: 24,
      resultado: 'AUTORIZADO',
      numero_tarjeta: '5049623686020109',
      tarjeta_enmascarada: '5049 **** **** 0109',
      ultimos_4: '0109',
      es_prueba: false,
    },
    {
      nro_transaccion: '58500',
      nro_autorizacion: '6140001',
      fecha_operacion: '28/12/2026',
      importe: 100000,
      cuotas: 12,
      resultado: 'AUTORIZADO',
      numero_tarjeta: null,
      tarjeta_enmascarada: '5049 **** **** 7158',
      ultimos_4: '7158',
      es_prueba: false,
    },
  ];

  api.setState({ operaciones: opsTarjetas, filtroOpsQ: '5049621348025144' });
  assert.deepEqual(
    api.filtrarYOrdenarOperaciones().filtradas.map((o) => o.nro_transaccion),
    ['58613']
  );

  api.setState({ filtroOpsQ: '5049 6213 4802 5144' });
  assert.deepEqual(
    api.filtrarYOrdenarOperaciones().filtradas.map((o) => o.nro_transaccion),
    ['58613']
  );

  api.setState({ filtroOpsQ: '5049-6236-8602-0109' });
  assert.deepEqual(
    api.filtrarYOrdenarOperaciones().filtradas.map((o) => o.nro_transaccion),
    ['58607']
  );

  api.setState({ filtroOpsQ: '5049621201317158' });
  assert.deepEqual(
    api.filtrarYOrdenarOperaciones().filtradas.map((o) => o.nro_transaccion),
    ['58500']
  );

  api.setState({ filtroOpsQ: '0109' });
  assert.deepEqual(
    api.filtrarYOrdenarOperaciones().filtradas.map((o) => o.nro_transaccion),
    ['58607']
  );

  // Links Enviados también filtra por asociado, DNI y tarjeta de operación conciliada
  api.setState({
    links: [
      {
        nro_referencia: 'AYUDA ECONÓMICA',
        producto: '24',
        asociado_nombre: 'PEREZ JUAN',
        asociado_dni: '30111222',
        operacion_tarjeta: '5049 **** **** 5144',
        fecha_emision: '29/12/2026',
        es_prueba: false,
      },
    ],
    filtroLinksQ: '30.111.222',
    filtroLinksMes: '',
  });
  assert.equal(api.filtrarYOrdenarLinks().filtradas.length, 1);

  api.setState({ filtroLinksQ: '5049621348025144' });
  assert.equal(api.filtrarYOrdenarLinks().filtradas.length, 1);
});

test('Agente v1.5 ejecuta CREAR_LINK_PAGO en Sandbox y UI expone generador automático + Ficha 360°', async () => {
  process.env.AMMER_AGENT_NO_AUTOSTART = '1';
  const { ejecutarJob } = await import('../sidecreer-sync-agent/agent.mjs');
  const calls = [];
  const fakeApiPost = async (_cfg, route, body) => {
    calls.push({ route, body });
    return { ok: true };
  };
  await ejecutarJob(
    { api_base: 'https://test.local', agent_token: 'ag_test' },
    {
      id: 'job-link-1',
      tipo: 'CREAR_LINK_PAGO',
      es_prueba: true,
      parametros_json: {
        referencia: 'AYUDA ECONÓMICA',
        codigo_producto: 'SIDECREER',
        nombre_producto: '12',
        importe_numero: 183210,
        fecha_vigencia: '24/12/2026',
        email_comercial: 'comercial@ammer.com.ar',
        dni: '30111222',
        apellido_nombre: 'PEREZ JUAN',
      },
    },
    fakeApiPost
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].route, '/api/sidecreer/agent/jobs/job-link-1/completar');
  assert.ok(calls[0].body.link_generado);
  assert.match(calls[0].body.link_generado.link_url, /^https:\/\/pagos\.sidecreer\.com\.ar\/sandbox-link\//);
  assert.equal(calls[0].body.link_generado.asociado_dni, '30111222');

  const hubSrc = fs.readFileSync(new URL('../js/evaluacionesSidecreer.js', import.meta.url), 'utf8');
  assert.ok(hubSrc.includes('sidecreerHubGenerarLinkAuto'));
  assert.ok(hubSrc.includes('sidecreerHubElegirSinAgente'));
  assert.ok(hubSrc.includes('sidecreerHubAbrirVincular'));
  assert.ok(hubSrc.includes('sidecreerHubAbrirFicha360'));

  const f360Src = fs.readFileSync(new URL('../js/asociadoHub360.js', import.meta.url), 'utf8');
  assert.ok(f360Src.includes('renderHistorialSidecreerEn'));
  assert.ok(f360Src.includes('/api/sidecreer/asociado/'));

  const fichasSrc = fs.readFileSync(new URL('../js/fichasAsociados.js', import.meta.url), 'utf8');
  assert.ok(fichasSrc.includes('Historial SIDECREER'));
  assert.ok(fichasSrc.includes('Evaluaciones y Ecosistema'));
});

