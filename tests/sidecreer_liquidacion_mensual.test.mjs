import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function _cargarModulosSidecreer() {
  const liqSrc = fs.readFileSync(path.join(ROOT, 'js', 'sidecreerLiquidacionMensual.js'), 'utf-8');
  const hubSrc = fs.readFileSync(path.join(ROOT, 'js', 'evaluacionesSidecreer.js'), 'utf-8');

  const rootNode = { innerHTML: '' };
  const headNode = { appendChild: () => {} };
  const sandbox = {
    window: {},
    document: {
      documentElement: { dataset: {} },
      head: headNode,
      getElementById: (id) => (id === 'evalHubPanel_sidecreer' ? rootNode : null),
      createElement: () => ({ id: '', textContent: '' }),
    },
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    URLSearchParams,
    uiIcon: (name) => `<svg data-icon="${name}"></svg>`,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  vm.runInNewContext(liqSrc, sandbox, { filename: 'js/sidecreerLiquidacionMensual.js' });
  vm.runInNewContext(hubSrc, sandbox, { filename: 'js/evaluacionesSidecreer.js' });
  return { sandbox, rootNode, liqSrc, hubSrc };
}

test('Liquidación Mensual SIDECREER: sintaxis válida y carga en index.html', () => {
  const liqSrc = fs.readFileSync(path.join(ROOT, 'js', 'sidecreerLiquidacionMensual.js'), 'utf-8');
  const hubSrc = fs.readFileSync(path.join(ROOT, 'js', 'evaluacionesSidecreer.js'), 'utf-8');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');

  assert.doesNotThrow(() => new vm.Script(liqSrc, { filename: 'js/sidecreerLiquidacionMensual.js' }));
  assert.doesNotThrow(() => new vm.Script(hubSrc, { filename: 'js/evaluacionesSidecreer.js' }));
  assert.ok(html.includes('js/sidecreerLiquidacionMensual.js'), 'index.html debe registrar sidecreerLiquidacionMensual.js');
  assert.ok(hubSrc.includes("sidecreerHubSubtab('liquidacion_mensual')"), 'evaluacionesSidecreer.js debe incluir la pestaña Liquidación Mensual');
  assert.ok(hubSrc.includes('Liquidación Mensual'), 'El rótulo de la pestaña debe ser Liquidación Mensual');
});

test('Liquidación Mensual SIDECREER: extracción de nro, nombre _limpio.txt y renderizado ABM completo', () => {
  const { sandbox } = _cargarModulosSidecreer();
  const mod = sandbox.SidecreerLiquidacionMensual;
  assert.equal(typeof mod, 'object');
  assert.equal(mod.extraerNroLiquidacionDesdeNombre('LiquidacionSidecreerNro 1783291.txt'), '1783291');
  assert.equal(
    mod.generarNombreLimpioPreview('LiquidacionSidecreerNro 1783291.txt'),
    'LiquidacionSidecreerNro 1783291_limpio.txt'
  );

  const sampleLiq = {
    id: 'liq-test-1',
    nro_liquidacion: '1783291',
    periodo: '2026-12',
    estado: 'PROCESADA',
    archivo_original_nombre: 'LiquidacionSidecreerNro 1783291.txt',
    archivo_limpio_nombre: 'LiquidacionSidecreerNro 1783291_limpio.txt',
    encoding_detectado: 'latin-1',
    total_lineas_originales: 105,
    pies_eliminados_total: 3,
    pares_eliminados_total: 4,
    ad_huerfanos_total: 0,
    ap_finales_total: 94,
    total_neto_original: 1250000.5,
    total_registro_tipo_2: 1250000.5,
    importe_total_final: 1250000.5,
    diferencia_cuadre: 0,
    cuadre_ok: true,
    validaciones_ok: true,
    creado_por: 'analista@ammer.com.ar',
    creado_en: '2026-12-30T15:00:00Z',
    resumen_compacto: { cuadre_estado: 'OK' },
    resumen_json: {
      pies_por_tipo: { '2': 1, '3': 1, '4': 1 },
      validaciones: {
        longitud_130_y_crlf: { ok: true, lineas_verificadas: 94 },
        sin_pies_ni_ad_emparejados: { ok: true, pares_emparejados_eliminados: 4, ad_huerfanos_en_salida: 0 },
        cuadre_importes: { ok: true, estado: 'OK', detalle: 'Cuadre exacto OK.' },
      },
      pares_eliminados: [
        {
          linea_ad: 12,
          linea_ap: 4,
          cupon: '00000000123456',
          nro_cuota: '03',
          cant_cuotas_ad: '06',
          cant_cuotas_ap: '12',
          fecha_orig_ad: '20261210',
          fecha_orig_ap: '20261001',
          importe: 18500.0,
          tarjeta_enmascarada: '5049 **** **** 5671',
        },
      ],
      ad_huerfanos: [],
      pies_detalle: [{ linea: 103, tipo: '2', contenido: '2' + '0'.repeat(129) }],
      resumen_texto: 'Resumen de prueba OK',
    },
    historial_cambios_json: [{ en: '2026-12-30T15:00:00Z', usuario: 'analista', accion: 'ALTA_PROCESAMIENTO', detalle: 'OK' }],
  };

  mod.__testApi.setState({
    liquidaciones: [sampleLiq],
    periodosDisponibles: ['2026-12'],
    resumenKpis: {
      total: 1,
      total_historico: 1,
      importe_neto_acumulado: 1250000.5,
      cuadre_ok: 1,
      con_observaciones: 0,
      enviadas_o_acreditadas: 0,
      pares_eliminados_acumulados: 4,
      ad_huerfanos_acumulados: 0,
    },
    ultimaProcesada: sampleLiq,
    modalDetalle: sampleLiq,
    modalDetalleTab: 'pares',
    modalEditar: sampleLiq,
    modalEliminar: sampleLiq,
    eliminarConfirmado: false,
  });

  const html = mod.renderSubtabHtml();
  // KPIs superiores removidos a pedido del usuario
  const kpiMatches = html.match(/class="sc-liq-kpi"/g) || [];
  assert.equal(kpiMatches.length, 0, 'No deben mostrarse los KPIs superiores');
  // Sin acordeón técnico y con estados simplificados
  assert.ok(!html.includes('Especificación técnica de limpieza y validaciones aplicadas'));
  assert.ok(html.includes('Borrador'));
  assert.ok(html.includes('Aprobado'));
  assert.ok(html.includes('Descartado'));
  // Validaciones obligatorias, historial y acciones ABM
  assert.ok(html.includes('1. Formato 130 caracteres + CRLF'));
  assert.ok(html.includes('2. Sin pies (2/3/4) ni AD - emparejados'));
  assert.ok(html.includes('3. Cuadre exacto de importes'));
  assert.ok(html.includes('LiquidacionSidecreerNro 1783291_limpio.txt'));
  assert.ok(html.includes('00000000123456'), 'Modal detalle debe mostrar pares eliminados');
  assert.ok(html.includes('Reprocesar archivo TXT'), 'Modal editar debe incluir reprocesamiento');
  // Confirmación en 2 pasos en modal baja (botón deshabilitado mientras eliminarConfirmado = false)
  assert.ok(html.includes('Confirmar Baja de Liquidación'));
  assert.ok(html.includes('id="scLiqDelConfirmCheck"'));
  assert.ok(html.includes('disabled') && html.includes('Eliminar Definitivamente'));
});
