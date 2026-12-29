import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const fedemJs = fs.readFileSync(path.join(ROOT, 'js', 'evaluacionesFedem.js'), 'utf8');
const mpMvpJs = fs.readFileSync(path.join(ROOT, 'js', 'mutualPayMvpBackoffice.js'), 'utf8');
const auditRecJs = fs.readFileSync(path.join(ROOT, 'js', 'auditoriaRecibos.js'), 'utf8');

test('Evaluaciones FEDEM: integrada como pestaña dentro de Mutual Modelo APP para Admin + Analista', () => {
  assert.match(indexHtml, /evaluacionesFedem:\s*\{\s*src:\s*'js\/evaluacionesFedem\.js\?v=\d+'/);
  assert.match(indexHtml, /js\/mutualPayMvpBackoffice\.js\?v=\d+/);
  assert.match(indexHtml, /js\/evaluacionesFedem\.js\?v=\d+/);
  assert.match(indexHtml, /js\/auditoriaRecibos\.js\?v=\d+/);
  assert.match(mpMvpJs, /evaluaciones_fedem:\s*\{[\s\S]*?Evaluaciones FEDEM/);
  assert.match(mpMvpJs, /mountEvaluacionesFedemPanel/);
  assert.match(mpMvpJs, /abrirEvaluacionesFedemMpMvp/);
  assert.match(mpMvpJs, /evaluaciones_fedem/);
  // Pre-procesamiento automático IAFAS (marca de agua + 0,00 -> 0,01)
  assert.match(fedemJs, /docSanearIafas:\s*true/);
  assert.match(fedemJs, /id="chkFedemSanearIafas"/);
  assert.match(fedemJs, /sanearIafasAuto:\s*usarSanearIafas/);
  assert.match(fedemJs, /id="fedemSaneamientoIafasBanner"/);
  assert.match(fedemJs, /verPdfSaneadoFedem/);
  assert.match(fedemJs, /descargarPdfSaneadoFedem/);
});

test('Evaluaciones FEDEM: 5 sub-pestañas, Ficha 360° (6 pestañas), endpoints /api/fedem-gya, puente Auditoría IA y confirmaciones de 2 pasos', () => {
  // 5 sub-pestañas del hub
  assert.match(fedemJs, /id:\s*'asociados'/);
  assert.match(fedemJs, /id:\s*'documentos'/);
  assert.match(fedemJs, /id:\s*'ayudas'/);
  assert.match(fedemJs, /id:\s*'refinanciaciones'/);
  assert.match(fedemJs, /id:\s*'lanzador'/);

  // 6 pestañas internas de Ficha 360° FEDEM
  assert.match(fedemJs, /id:\s*'datos'/);
  assert.match(fedemJs, /id:\s*'contactos'/);
  assert.match(fedemJs, /id:\s*'crm'/);
  assert.match(fedemJs, /id:\s*'prestamos'/);
  assert.match(fedemJs, /id:\s*'ctacte'/);
  assert.match(fedemJs, /id:\s*'documentos'/);
  assert.match(fedemJs, /id="btnFedemSincronizarLocal"/);
  assert.match(fedemJs, /id="btnFedemToggleAltaAsoc"/);

  // Endpoints backend FEDEM GyA (incluyendo reprocesar y Ficha 360°)
  assert.match(fedemJs, /\/api\/fedem-gya/);
  assert.match(fedemJs, /\/consultar-asociado/);
  assert.match(fedemJs, /\/consultar-lote/);
  assert.match(fedemJs, /\/ficha-360/);
  assert.match(fedemJs, /\/modificar/);
  assert.match(fedemJs, /\/asociados\/crear/);
  assert.match(fedemJs, /\/contactos/);
  assert.match(fedemJs, /\/crm\/calificaciones\//);
  assert.match(fedemJs, /\/crm`/);
  assert.match(fedemJs, /\/cuotas`/);
  assert.match(fedemJs, /\/cambiar-estado`/);
  assert.match(fedemJs, /\/documentos\/subir`/);
  assert.match(fedemJs, /\/descargar`/);
  assert.match(fedemJs, /\/sincronizar-local`/);
  assert.match(fedemJs, /\/documentos\/catalogo/);
  assert.match(fedemJs, /\/documentos\/listar/);
  assert.match(fedemJs, /\/documentos\/analizar/);
  assert.match(fedemJs, /\/documentos\/reprocesar/);
  assert.match(fedemJs, /\/documentos\/procesar/);
  assert.match(fedemJs, /\/ayudas\/lineas/);
  assert.match(fedemJs, /\/ayudas\/validar/);
  assert.match(fedemJs, /\/ayudas\/crear/);
  assert.match(fedemJs, /\/lanzador\/catalogo/);
  assert.match(fedemJs, /\/lanzador\/ejecutar/);

  // Soporte automático Auditoría IA -> FEDEM IA (análisis dual, comparador y auto-completado; sin botón obsoleto "Traer último recibo")
  assert.match(auditRecJs, /window\._ultimoReciboAuditoriaIA\s*=/);
  assert.match(auditRecJs, /id="btnEnviarReciboAuditoriaAFedem"/);
  assert.match(auditRecJs, /function enviarReciboAuditoriaAFedem/);
  assert.doesNotMatch(fedemJs, /id="btnFedemTraerAuditoriaIa"/);
  assert.match(fedemJs, /id="chkFedemDualAuditoria"/);
  assert.match(fedemJs, /id="fedemComparadorAuditoriaBox"/);
  assert.match(fedemJs, /id="btnFedemAutoCompletarAuditoria"/);
  assert.doesNotMatch(fedemJs, /Cotizar en FEDEM con Cuota AMMER/i);
  assert.doesNotMatch(auditRecJs, /Cotizar en FEDEM con Cuota AMMER/i);

  // Confirmaciones obligatorias de 2 pasos en todas las acciones de escritura (incluye Ficha 360°)
  assert.match(fedemJs, /id="fedemAltaAsocConfirmBox"/);
  assert.match(fedemJs, /id="fedemModAsocConfirmBox"/);
  assert.match(fedemJs, /id="fedemContactoConfirmBox"/);
  assert.match(fedemJs, /id="fedemCrmConfirmBox"/);
  assert.match(fedemJs, /id="fedemEstadoConvConfirmBox"/);
  assert.match(fedemJs, /id="fedemDocAsocConfirmBox"/);
  assert.match(fedemJs, /id="fedemDocAnalizarConfirm"/);
  assert.match(fedemJs, /id="fedemDocReprocesarConfirm"/);
  assert.match(fedemJs, /id="fedemDocProcesarConfirm"/);
  assert.match(fedemJs, /id="fedemAyudaConfirmBox"/);
  assert.match(fedemJs, /id="fedemLanzConfirmBox"/);
});

test('Evaluaciones FEDEM: calcularAyudaFedemUi cubre los 3 modos de cálculo francés y rango de cuotas', () => {
  const sandbox = { window: {}, globalThis: {}, console };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fedemJs, sandbox);

  assert.equal(typeof sandbox.mountEvaluacionesFedemPanel, 'function');
  assert.equal(typeof sandbox.calcularAyudaFedemUi, 'function');

  const linea = {
    tasaNominalAnual: 120,
    porcentajeGastos: 10,
    porcentajeSeguroVida: 4,
    cantidadMinimaCuotas: 6,
    cantidadMaximaCuotas: 24,
  };

  // Modo 1: capital
  const rCap = sandbox.calcularAyudaFedemUi(linea, 12, 100000, 'capital', 15);
  assert.equal(rCap.fueraRango, false);
  assert.equal(rCap.capital, 100000);
  assert.equal(rCap.neto_entregado, 90000);
  assert.equal(rCap.gastos_otorgamiento, 10000);
  assert.equal(rCap.seguro_vida_cuota, 400);
  assert.equal(rCap.cronograma.length, 12);
  assert.equal(rCap.cronograma[11].saldo_capital, 0);

  // Modo 2: neto_a_entregar
  const rNeto = sandbox.calcularAyudaFedemUi(linea, 12, 90000, 'neto_a_entregar', 15);
  assert.equal(rNeto.fueraRango, false);
  assert.equal(rNeto.neto_entregado, 90000);
  assert.equal(rNeto.capital, 100000);
  assert.equal(rNeto.valor_cuota, rCap.valor_cuota);

  // Modo 3: valor_cuota (inverso consistente)
  const rCuota = sandbox.calcularAyudaFedemUi(linea, 12, rCap.valor_cuota, 'valor_cuota', 15);
  assert.equal(rCuota.fueraRango, false);
  assert.ok(Math.abs(rCuota.capital - 100000) < 1, `Capital esperado ~100000, obtenido ${rCuota.capital}`);

  // Fuera de rango de cuotas
  const rFuera = sandbox.calcularAyudaFedemUi(linea, 3, 100000, 'capital', 15);
  assert.equal(rFuera.fueraRango, true);
  assert.equal(rFuera.minCuotas, 6);
  assert.equal(rFuera.maxCuotas, 24);
});

test('Evaluaciones FEDEM: puente Auditoría IA (sugerencia de tipo, comparador y auto-completado 1-a-1 de códigos)', () => {
  const sandbox = { window: {}, globalThis: {}, console };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fedemJs, sandbox);

  const tipos = [
    { codigo: '31000', descripcion: 'Ultimo recibo SUELDO - Formato 2025' },
    { codigo: '31005', descripcion: 'Recibo JUBILACION Caja Provincial' },
    { codigo: '31010', descripcion: 'Recibo MUNICIPALIDAD Parana' },
  ];

  assert.equal(
    sandbox.sugerirTipoDocFedemDesdeAuditoria(tipos, { organismo: 'Caja de Jubilaciones ER', regimen: 'PASIVO' }),
    '31005'
  );
  assert.equal(
    sandbox.sugerirTipoDocFedemDesdeAuditoria(tipos, { organismo: 'Municipalidad de Paraná', regimen: 'ACTIVO' }),
    '31010'
  );
  assert.equal(
    sandbox.sugerirTipoDocFedemDesdeAuditoria(tipos, { organismo: 'Cons. Prov. Niño Adolesc.', regimen: 'ACTIVO' }),
    '31000'
  );

  const docFedem = {
    id_transaccion: 100863,
    cabecera: {
      numero_dni: '42241553',
      total_haberes: '1.824.417,29',
      total_descuentos: '1.468.182,43',
      liquido: '356.234,86',
      periodo_de_pago: '11/2026',
    },
    renglones: [
      { codigo: '', campo: 'nombre', renglon: 'PEREZ CAROLINA', dato3: 'cabecera', permite_editar: 0, marca: 0 },
      { codigo: '502', campo: 'APORTE JUB. PERSONAL', renglon: '-259506.27', dato3: 'descuento_item', permite_editar: 1, marca: 0 },
      { codigo: '', campo: '(MODIFIQUE)', renglon: '-27316.45', dato3: 'descuento_item', permite_editar: 1, marca: 1 },
      { codigo: '', campo: '(MODIFIQUE)', renglon: '-27316.45', dato3: 'descuento_item', permite_editar: 1, marca: 1 },
      { codigo: '', campo: '(MODIFIQUE)', renglon: '112488.00', dato3: 'haber_item', permite_editar: 1, marca: 1 },
    ],
  };

  const snapAmmer = {
    dni: '42241553',
    bruto: 1824417.29,
    descuentos: 1468182.43,
    liquido: 356234.86,
    periodo: '11/2026',
    embargoDetectado: false,
    embargoMonto: 0,
    conceptos: [
      { codigo: '001', descripcion: 'SUELDO BASICO', haberes: 112488.0, descuentos: 0, clasificacion: 'COMPUTABLE' },
      { codigo: '502', descripcion: 'APORTE JUBILATORIO', haberes: 0, descuentos: 259506.27, clasificacion: 'SUBTOTAL_1' },
      { codigo: '742', descripcion: 'MUTUAL MODELO CUOTA 1', haberes: 0, descuentos: 27316.45, clasificacion: 'AFECTADO' },
      { codigo: '743', descripcion: 'MUTUAL MODELO CUOTA 2', haberes: 0, descuentos: 27316.45, clasificacion: 'AFECTADO' },
      { codigo: '815', descripcion: 'SIDECREER TARJETA', haberes: 0, descuentos: 54000.0, clasificacion: 'AFECTADO' },
    ],
  };

  const cmp = sandbox.compararAuditoriaConFedemUi(docFedem, snapAmmer);
  assert.equal(cmp.dniCoincide, true);
  assert.equal(cmp.pendientesFedem, 3);
  assert.equal(cmp.filas[0].estado, 'OK');
  assert.equal(cmp.filas[1].estado, 'OK');
  assert.equal(cmp.filas[2].estado, 'OK');

  const auto = sandbox.autocompletarRenglonesDesdeAuditoriaUi(docFedem.renglones, snapAmmer.conceptos);
  assert.equal(auto.coincidencias.length, 3);
  assert.equal(auto.pendientesSinMatch, 0);
  // Verifica matching 1-a-1 incluso con importes duplicados (-27316.45 x2)
  assert.equal(auto.renglonesActualizados[2].codigo, '742');
  assert.equal(auto.renglonesActualizados[2].marca, 0);
  assert.equal(auto.renglonesActualizados[3].codigo, '743');
  assert.equal(auto.renglonesActualizados[3].marca, 0);
  assert.equal(auto.renglonesActualizados[4].codigo, '001');
  assert.equal(auto.renglonesActualizados[4].campo, 'SUELDO BASICO');
  // Concepto AMMER faltante que FEDEM no trajo en sus renglones
  assert.equal(auto.conceptosAmmerFaltantes.length, 1);
  assert.equal(auto.conceptosAmmerFaltantes[0].codigo, '815');
  assert.equal(auto.conceptosAmmerFaltantes[0].monto, -54000);

  // Análisis dual sincronizado (FEDEM IA + Auditoría IA en paralelo)
  assert.match(fedemJs, /id="chkFedemDualAuditoria" checked/);
  assert.match(fedemJs, /\/api\/auditar-recibo/);
  const snapNorm = sandbox.normalizarSnapshotAuditoriaDesdeApi({
    auditoria: {
      resumenDecision: { titular: 'PEREZ MARIA', dni: '25.684.014', organismo: 'CGE Entre Ríos', sueldoBrutoTotal: 1500000, totalDescuentos: 500000, sueldoLiquido: 1000000 },
      detalleCompletoRecibo: {
        periodo: '11/2026',
        conceptos: [
          { codigo: '001', descripcion: 'BASICO', haberes: 1500000, descuentos: 0 },
          { codigo: '742', descripcion: 'MUTUAL MODELO', haberes: 0, descuentos: 500000 },
        ],
      },
    },
  }, { nombre: 'recibo.pdf', mimeType: 'application/pdf', dataUrl: 'data:application/pdf;base64,JVBERi0=' });
  assert.equal(snapNorm.dni, '25684014');
  assert.equal(snapNorm.bruto, 1500000);
  assert.equal(snapNorm.descuentos, 500000);
  assert.equal(snapNorm.liquido, 1000000);
  assert.equal(snapNorm.conceptos.length, 2);
  assert.equal(snapNorm.conceptos[1].codigo, '742');

  // Visor online de reportes del Lanzador (PDF + Excel/CSV/HTML + descarga opcional)
  assert.match(fedemJs, /id="fedemLanzadorPreviewPanel"/);
  assert.match(fedemJs, /id="iframeFedemLanzPdf"/);
  assert.match(fedemJs, /id="btnFedemLanzDescargarPreview"/);
  assert.match(fedemJs, /id="inpFedemLanzPreviewFiltro"/);
  assert.match(fedemJs, /<details id="fedemDocsListaAccordion" class="ui-accordion"[^>]*>/);
  assert.doesNotMatch(fedemJs, /<details id="fedemDocsListaAccordion"[^>]*\bopen\b/);
  const filasCsv = sandbox.parsearTablaCsvLanzadorFedem('\uFEFFDNI;Apellido;Monto\n25684014;"PEREZ, MARIA";152672.25\n');
  assert.equal(filasCsv.length, 2);
  assert.deepEqual(Array.from(filasCsv[0]), ['DNI', 'Apellido', 'Monto']);
  assert.deepEqual(Array.from(filasCsv[1]), ['25684014', 'PEREZ, MARIA', '152672.25']);
});

test('Evaluaciones FEDEM: tarjeta visual de Disponible y Ofertas parsea cuotas, montos argentinos y topes máximos', () => {
  assert.match(fedemJs, /id="fedemResumenDisponibleCard"/);
  assert.match(fedemJs, /id="btnFedemCopiarOfertasWa"/);
  assert.match(fedemJs, /llevarOfertaFedemAlCalculador/);

  const sandbox = { window: {}, globalThis: {}, console };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fedemJs, sandbox);

  assert.equal(typeof sandbox.extraerResumenDisponibleFedemUi, 'function');
  assert.equal(typeof sandbox.copiarOfertasFedemWhatsApp, 'function');
  assert.equal(typeof sandbox.llevarOfertaFedemAlCalculador, 'function');

  const renglones = [
    { dato3: 'Validacion', codigo: '', campo: '', renglon: 'DISPONIBLE para Cuota con gastos = 20431.09' },
    { dato3: 'Validacion', codigo: '', campo: 'Oferta en 12', renglon: '$133.544 en 12 cuotas fijas de $20.388' },
    { dato3: 'Validacion', codigo: '', campo: 'Oferta en 18', renglon: '$163.314 en 18 cuotas fijas de $20.345' },
    { dato3: 'Validacion', codigo: '', campo: 'Oferta en 24', renglon: '$182.149 en 24 cuotas fijas de $20.323' },
    { dato3: 'Validacion', codigo: '', campo: 'Oferta en 36', renglon: '$201.807 en 36 cuotas fijas de $20.295' },
    { dato3: 'Validacion', codigo: '', campo: 'Oferta en 48', renglon: '$210.029 en 48 cuotas fijas de $20.283' },
    { dato3: 'Validacion', codigo: '', campo: 'Monto MAX en 12', renglon: '$266.784' },
    { dato3: 'Validacion', codigo: '', campo: 'Monto MAX en 18', renglon: '$266.784' },
    { dato3: 'Validacion', codigo: '', campo: 'Monto MAX en 24', renglon: '$266.784' },
    { dato3: 'Validacion', codigo: '', campo: 'Monto MAX en 36', renglon: '$266.784' },
    { dato3: 'Validacion', codigo: '', campo: 'Monto MAX en 48', renglon: '$266.784' },
  ];

  const res = sandbox.extraerResumenDisponibleFedemUi(renglones);
  assert.equal(res.tieneDatos, true);
  assert.equal(res.tieneDisponible, true);
  assert.equal(res.disponibleCuota, 20431.09);
  assert.equal(res.ofertas.length, 5);
  assert.equal(res.ofertas[0].cuotas, 12);
  assert.equal(res.ofertas[0].montoOferta, 133544);
  assert.equal(res.ofertas[0].valorCuota, 20388);
  assert.equal(res.ofertas[0].montoMax, 266784);
  assert.equal(res.mejorOferta.cuotas, 48);
  assert.equal(res.mejorOferta.montoOferta, 210029);
  assert.equal(res.mejorOferta.valorCuota, 20283);
  assert.equal(res.montoMaxGlobal, 266784);

  // Caso sin disponible (valor 0 o negativo)
  const sinDisp = sandbox.extraerResumenDisponibleFedemUi([
    { dato3: 'Validacion', codigo: '', campo: 'DISPONIBLE para Cuota con gastos', renglon: '0.00' },
  ]);
  assert.equal(sinDisp.tieneDatos, true);
  assert.equal(sinDisp.tieneDisponible, false);
  assert.equal(sinDisp.disponibleCuota, 0);

  // Auto-reproceso FEDEM cuando hay ítems (MODIFIQUE) corregidos mediante Auditoría IA + leyenda visible
  assert.match(fedemJs, /id="fedemAutoReprocesoBanner"/);
  assert.match(fedemJs, /id="badgeFedemAutoReprocesado"/);
  assert.match(fedemJs, /Documento reprocesado automáticamente en FEDEM/);
  assert.match(fedemJs, /mediante <strong>"Auditoría IA"<\/strong>/);
  assert.equal(typeof sandbox.debeAutoreprocesarDocFedemUi, 'function');
  assert.equal(
    sandbox.debeAutoreprocesarDocFedemUi({ pendientesIniciales: 3, autoCompletados: 2, puedeReprocesar: true, codigoOriginal: '31000' }),
    true
  );
  assert.equal(
    sandbox.debeAutoreprocesarDocFedemUi({ pendientesIniciales: 0, autoCompletados: 0, puedeReprocesar: true, codigoOriginal: '31000' }),
    false
  );
  assert.equal(
    sandbox.debeAutoreprocesarDocFedemUi({ pendientesIniciales: 2, autoCompletados: 0, puedeReprocesar: true, codigoOriginal: '31000' }),
    false
  );
  assert.equal(
    sandbox.debeAutoreprocesarDocFedemUi({ pendientesIniciales: 2, autoCompletados: 2, puedeReprocesar: true, codigoOriginal: '' }),
    false
  );

  // Favoritos fijados arriba en Lanzador de Consultas FEDEM
  assert.match(fedemJs, /id="fedemLanzadorFavoritosBar"/);
  assert.match(fedemJs, /id="btnFedemLanzSoloFavs"/);
  assert.match(fedemJs, /ammer_fedem_lanzador_favs_v1/);
  assert.equal(typeof sandbox.toggleFavoritoLanzadorFedem, 'function');
  assert.equal(typeof sandbox.toggleSoloFavoritosLanzadorFedem, 'function');
  assert.equal(typeof sandbox.ordenarConsultasLanzadorConFavoritosUi, 'function');

  const consultasMock = [
    { codigo_consulta: '101', descripcion: 'Padrón General' },
    { codigo_consulta: '205', descripcion: 'Saldos de Convenios' },
    { codigo_consulta: '310', descripcion: 'Listado Vikingo' },
    { codigo_consulta: '412', descripcion: 'Cuotas Impagas' },
  ];
  const ordenadas = Array.from(sandbox.ordenarConsultasLanzadorConFavoritosUi(consultasMock, ['412', '205']));
  assert.deepEqual(
    ordenadas.map((c) => c.codigo_consulta),
    ['412', '205', '101', '310']
  );

  // Leyendas cuando no es asociado de Mutual Modelo y detección de otras mutuales en FEDEM
  assert.match(fedemJs, /id="fedemNoEncontradoCard"/);
  assert.match(fedemJs, /id="fedemOtrasMutualesBox"/);
  assert.match(fedemJs, /No aparece como asociado de/);
  assert.match(fedemJs, /Es asociado de otra\(s\) mutual\(es\) en FEDEM/);

  // Observaciones de cada consulta en Lanzador FEDEM
  assert.match(fedemJs, /id="fedemLanzObservacionesBox"/);
  assert.match(fedemJs, /Observaciones de la consulta/);

  // Auto-reparación de cabecera total_haberes = 0 e ítems en 0 (caso real IAFAS)
  assert.match(fedemJs, /id="fedemAutoReprocesoBackendBanner"/);
  const autoCab = sandbox.autocompletarRenglonesDesdeAuditoriaUi(
    [
      { dato3: 'cabecera', codigo: '', campo: 'total_haberes', renglon: '0', permite_editar: 1, marca: 1 },
      { dato3: 'haber_item', codigo: '1', campo: 'SUELDO BASICO', renglon: '3.335.355,61', permite_editar: 1, marca: 0 },
      { dato3: 'haber_item', codigo: '6', campo: 'ADICIONAL DTO. 7459/04', renglon: '0', permite_editar: 1, marca: 1 },
      { dato3: 'descuento_item', codigo: '502', campo: 'APORTE JUBILATORIO', renglon: '-2.375.132,61', permite_editar: 1, marca: 0 },
    ],
    [],
    null
  );
  assert.equal(autoCab.renglonesActualizados.length, 3);
  assert.equal(autoCab.renglonesActualizados.some((r) => r.codigo === '6'), false);
  assert.equal(autoCab.renglonesActualizados[0].renglon, '3.335.355,61');
  assert.equal(autoCab.coincidencias.length, 2);
});

test('Evaluaciones FEDEM: extraerAlertasFedemUi y flujo con carteles/avisos no bloqueantes en las 4 sub-pestañas (100% simulado)', async () => {
  // Verificación estática de contenedores de alertas/avisos en las 4 sub-pestañas
  assert.match(fedemJs, /fedemAsociadoAlertasBox/);
  assert.match(fedemJs, /fedemFicha360UltimoAvisoBox/);
  assert.match(fedemJs, /fedemDocAlertasBanner/);
  assert.match(fedemJs, /id="fedemDocProcesarResultado"/);
  assert.match(fedemJs, /fedemLanzAlertasBox/);

  // Mini DOM aislado en memoria + fetch simulado (CERO llamadas reales de red)
  const elements = new Map();
  function makeEl(id, extra = {}) {
    const el = {
      id,
      innerHTML: '',
      textContent: '',
      value: '',
      checked: false,
      disabled: false,
      style: {},
      options: [],
      selectedOptions: [],
      getAttribute: () => '',
      querySelector: () => null,
      querySelectorAll: () => [],
      scrollIntoView: () => {},
      ...extra,
    };
    elements.set(id, el);
    return el;
  }

  const toasts = [];
  const fetchCalls = [];
  const mockRoutes = new Map();

  const sandbox = {
    window: {},
    globalThis: {},
    console,
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} },
    Blob: class MockBlob { constructor(parts, opts) { this.parts = parts; this.type = opts && opts.type; } },
    RENDER_API_URL: 'https://mock-api.local',
    showToast: (m) => toasts.push(String(m)),
    document: {
      getElementById: (id) => elements.get(id) || null,
      querySelectorAll: () => [],
      createElement: () => ({ style: {}, click() {}, remove() {} }),
      body: { appendChild() {}, removeChild() {} },
    },
    fetch: async (url, opts) => {
      const pathOnly = String(url).replace(/^https:\/\/mock-api\.local/, '');
      fetchCalls.push({ url: pathOnly, method: (opts && opts.method) || 'GET', body: opts && opts.body });
      const handler = mockRoutes.get(pathOnly);
      if (!handler) throw new Error(`Ruta no simulada en test: ${pathOnly}`);
      const payload = typeof handler === 'function' ? handler(opts) : handler;
      return {
        ok: true,
        status: 200,
        json: async () => payload,
        text: async () => JSON.stringify(payload),
      };
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fedemJs, sandbox);

  // 1) Normalización y deduplicación de alertas/notificaciones/bloqueos
  const alertasNorm = Array.from(sandbox.extraerAlertasFedemUi({
    ok: true,
    es_warning: true,
    mensaje: 'Atención: revisar CBU antes de transferir',
    bloqueos: [{ Mensaje: 'Tiene cuota en revisión' }],
    notificaciones: [{ titulo: 'Notificación FEDEM', descripcion: 'Recibo próximo a vencer' }],
    alertas: [{ nivel: 'warning', mensaje: 'Atención: revisar CBU antes de transferir' }],
  }));
  assert.equal(alertasNorm.length, 3);
  assert.ok(alertasNorm.some((a) => a.mensaje.includes('revisar CBU')));
  assert.ok(alertasNorm.some((a) => a.mensaje.includes('cuota en revisión')));
  assert.ok(alertasNorm.some((a) => a.mensaje.includes('próximo a vencer')));

  // 2) Sub-tab 1: consulta asociado con bloqueos + notificaciones + alertas
  makeEl('inpFedemBuscarDni', { value: '25684014' });
  makeEl('btnFedemBuscarAsoc');
  const cardAsoc = makeEl('fedemAsociadoResultado');
  makeEl('fedemFicha360Box');
  mockRoutes.set('/api/fedem-gya/asociados/9915199667/ficha-360', {
    ok: true,
    datos_principales: { codigoCliente: '9915199667', documento: '25684014', nombre: 'MARIA', apellido: 'PEREZ' },
    contactos: { telefonos_mails: [], domicilios: [] },
    crm: [],
    convenios: [],
    cuenta_corriente: {},
    comprobantes_adeudados: [],
    comprobantes_emitidos: [],
    documentos: [],
    notificaciones: [{ titulo: 'Aviso organismo', descripcion: 'Legajo en control' }],
    alertas: [{ nivel: 'info', titulo: 'Aviso organismo', mensaje: 'Legajo en control', bloqueante: false }],
    catalogos: { crm_acciones: [], estados_convenio: [], tipos_documento: [] },
  });
  mockRoutes.set('/api/fedem-gya/consultar-asociado', {
    encontrado: true,
    estado: 'ACTIVO',
    documento: '25684014',
    codigo_cliente: '9915199667',
    apellido_nombre: 'PEREZ MARIA',
    mutual_nombre: 'MUTUAL MODELO',
    emails: ['maria@test.com'],
    telefonos: ['3434000111'],
    bloqueos: ['Aviso de CBU pendiente'],
    notificaciones: [{ titulo: 'Aviso organismo', descripcion: 'Legajo en control' }],
    alertas: [
      { nivel: 'warning', titulo: 'Aviso', mensaje: 'Aviso de CBU pendiente', bloqueante: false },
      { nivel: 'info', titulo: 'Aviso organismo', mensaje: 'Legajo en control', bloqueante: false },
    ],
    convenios: [],
  });
  await sandbox.buscarAsociadoFedem();
  assert.match(cardAsoc.innerHTML, /id="fedemAsociadoAlertasBox"/);
  assert.match(cardAsoc.innerHTML, /Aviso de CBU pendiente/);
  assert.match(cardAsoc.innerHTML, /Legajo en control/);

  // 3) Sub-tab 2: ver resultado documento con alertas FEDEM + filas Validacion
  const boxDet = makeEl('fedemDocDetalleBox');
  mockRoutes.set('/api/fedem-gya/documentos/2001/resultado?codigo_script=31000', {
    ok: true,
    id_transaccion: 2001,
    codigo_original: '31000',
    codigo_reproceso: '72',
    puede_reprocesar: true,
    cabecera: { numero_dni: '25684014', nombre: 'PEREZ MARIA' },
    alertas: [{ nivel: 'warning', titulo: 'FEDEM IA', mensaje: 'Aviso: recibo de período anterior', bloqueante: false }],
    renglones: [
      { dato3: 'Validacion', campo: 'DISPONIBLE para Cuota', renglon: '35000.00' },
      { dato3: 'Validacion', campo: 'Aviso 1', renglon: 'Verificar código 502' },
    ],
  });
  await sandbox.verResultadoDocFedem(2001, '31000', '25684014');
  assert.match(boxDet.innerHTML, /id="fedemDocAlertasBanner"/);
  assert.match(boxDet.innerHTML, /período anterior/);
  assert.match(boxDet.innerHTML, /Verificar código 502/);

  // 4) Sub-tab 3: validar convenio con es_warning=true muestra cartel ámbar y permite continuar al paso 2
  makeEl('fedemPanel_ayudas');
  mockRoutes.set('/api/fedem-gya/ayudas/lineas', {
    lineas: [{
      codigoLinea: '257033',
      descripcion: 'Línea Test 12 ctas',
      tasaNominalAnual: 60,
      porcentajeGastos: 10,
      porcentajeSeguroVida: 2,
      cantidadMinimaCuotas: 6,
      cantidadMaximaCuotas: 24,
    }],
  });
  await sandbox.cargarLineasAyudaFedem();
  makeEl('selFedemLineaAyuda', { value: '257033' });
  makeEl('selFedemModoCalc', { value: 'neto_a_entregar' });
  makeEl('inpFedemMontoCalc', { value: '500000' });
  makeEl('inpFedemCuotasCalc', { value: '12' });
  makeEl('inpFedemAyudaDni', { value: '25684014' });
  makeEl('inpFedemAyudaCupo', { value: '0' });
  makeEl('fedemAyudaResultadoBox');
  const fbAyuda = makeEl('fedemAyudaFeedback');
  const confAyuda = makeEl('fedemAyudaConfirmBox');
  makeEl('btnFedemValidarConv');
  sandbox.recalcularAyudaFedem();

  mockRoutes.set('/api/fedem-gya/ayudas/validar', {
    ok: true,
    es_warning: true,
    mensaje: 'Atención: posee un convenio vigente',
    alertas: [{ nivel: 'warning', mensaje: 'Atención: posee un convenio vigente', bloqueante: false }],
  });
  await sandbox.validarConvenioFedem();
  assert.equal(fbAyuda.style.background, '#fffbeb');
  assert.match(fbAyuda.innerHTML, /Aviso normal de FEDEM/);
  assert.match(fbAyuda.innerHTML, /posee un convenio vigente/);

  await sandbox.pasoConfirmarCrearConvenioFedem();
  assert.equal(confAyuda.style.display, 'block');
  assert.match(confAyuda.innerHTML, /Avisos.*de FEDEM/);
  assert.match(confAyuda.innerHTML, /posee un convenio vigente/);

  // 5) Sub-tab 4: Lanzador devolviendo aviso en texto plano + fallback base64 inválido sin crashear
  makeEl('fedemPanel_lanzador');
  makeEl('tbodyFedemLanzador');
  makeEl('fedemLanzadorDetalle');
  makeEl('fedemLanzadorPreviewPanel');
  makeEl('fedemLanzadorFavoritosBar');
  mockRoutes.set('/api/fedem-gya/lanzador/catalogo?formulario=LANZADOR_MUTUAL', {
    temas: [{ codigo: '8', tema: 'Reportes' }],
    consultas: [{ codigo_consulta: 'C1', codigo_tema: '8', descripcion: 'Consulta Aviso', formato_exportacion: 'XLS', es_escritura: false, variables: [] }],
  });
  await sandbox.cargarCatalogoLanzadorFedem();
  sandbox.seleccionarConsultaLanzadorFedem('C1');
  const lanzOut = makeEl('fedemLanzResultado');
  makeEl('btnFedemEjecutarLanz');
  mockRoutes.set('/api/fedem-gya/lanzador/ejecutar', {
    ok: true,
    es_warning: true,
    tipo_resultado: 'mensaje',
    mensaje: 'ADVERTENCIA: No hay movimientos en el período elegido',
    alertas: [{ nivel: 'warning', mensaje: 'ADVERTENCIA: No hay movimientos en el período elegido', bloqueante: false }],
  });
  await sandbox.ejecutarConsultaLanzadorFedem(false);
  assert.match(lanzOut.innerHTML, /Aviso normal de FEDEM/);
  assert.match(lanzOut.innerHTML, /id="fedemLanzAlertasBox"/);
  assert.ok(fetchCalls.every((c) => c.url.startsWith('/api/fedem-gya/')), 'Solo se llamaron rutas simuladas');
});

test('Evaluaciones FEDEM v560: cartel obligatorio NotificacionesDelDocumento, filtro de falsos positivos IA y badges Ficha 360°', async () => {
  const elements = new Map();
  const makeEl = (id, extra = {}) => {
    const el = Object.assign({
      id,
      value: '',
      checked: false,
      disabled: false,
      innerHTML: '',
      textContent: '',
      style: {},
      options: [],
      selectedIndex: 0,
      selectedOptions: [],
      setAttribute() {},
      getAttribute() { return ''; },
    }, extra);
    elements.set(id, el);
    return el;
  };

  const mockRoutes = new Map();
  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Number,
    String,
    Array,
    Object,
    Map,
    Set,
    Promise,
    setTimeout,
    clearTimeout,
    RENDER_API_URL: 'https://test.local',
    showToast() {},
    document: {
      getElementById: (id) => elements.get(id) || null,
      querySelectorAll: () => [],
    },
    fetch: async (url) => {
      const key = String(url).replace(/^https:\/\/test\.local/, '');
      const data = mockRoutes.has(key) ? mockRoutes.get(key) : {};
      return { ok: true, status: 200, json: async () => data };
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fedemJs, sandbox);

  // 1) Filtro de falsos positivos en extraerResumenDisponibleFedemUi (Referencia, Calculos numéricos y Validacion IA = Todo OK)
  const resumen = sandbox.extraerResumenDisponibleFedemUi([
    { dato3: 'Validacion', campo: 'Referencia', renglon: 'AFECTADO' },
    { dato3: 'Validacion', campo: 'Referencia', renglon: 'NO_COMPUTABLE' },
    { dato3: 'Validacion', campo: 'Validacion IA', renglon: 'Todo OK' },
    { dato3: 'Validacion', campo: 'Calculos', renglon: 'Subtotal1= 1266524.32' },
    { dato3: 'Validacion', campo: 'Calculos', renglon: 'Afectado= -633203.22' },
    { dato3: 'Validacion', campo: 'Calculos', renglon: 'DISPONIBLE para Cuota con gastos = 145066.68' },
    { dato3: 'Validacion', campo: 'Oferta en 12', renglon: '$948.203 en 12 cuotas fijas de $144.764' },
  ]);
  assert.equal(resumen.disponibleCuota, 145066.68);
  assert.equal(resumen.alertasValidacion.length, 0, 'No debe generar alertas falsas por Referencia/Calculos/Todo OK');

  // 2) Flujo v560 pasoConfirmarAnalizarDocFedem: consulta /documentos/notificaciones y exige checkbox "Leí las notificaciones"
  makeEl('inpFedemDocDni', { value: '25684014' });
  makeEl('selFedemDocTipo', {
    value: '31000',
    selectedOptions: [{ textContent: 'Ultimo recibo SUELDO - Formato 2025' }],
  });
  makeEl('chkFedemDocRefi', { checked: false });
  const confBox = makeEl('fedemDocAnalizarConfirm');
  // Precargar archivo vía puente Auditoría IA
  sandbox._ultimoReciboAuditoriaIA = {
    dni: '25684014',
    titular: 'PEREZ JUAN',
    conceptos: [],
    archivo: { nombre: 'recibo.pdf', mimeType: 'application/pdf', dataUrl: 'data:application/pdf;base64,JVBERi0=' },
  };
  sandbox.importarDesdeAuditoriaIaFedem();
  mockRoutes.set('/api/fedem-gya/documentos/notificaciones', {
    ok: true,
    requiere_confirmacion: true,
    notificaciones: [
      'AVISO - Ya tiene 2 mutuales asociadas.',
      'El DNI tiene 3 préstamo(s) vigente(s).',
    ],
  });
  await sandbox.pasoConfirmarAnalizarDocFedem();
  assert.match(confBox.innerHTML, /id="fedemNotifDocPreviasBox"/);
  assert.match(confBox.innerHTML, /Ya tiene 2 mutuales asociadas/);
  assert.match(confBox.innerHTML, /3 préstamo\(s\) vigente\(s\)/);
  assert.match(confBox.innerHTML, /id="chkFedemNotifDocLeidas"/);
  assert.match(confBox.innerHTML, /id="btnFedemConfirmAnalizar" disabled/);

  // Simular botón en DOM y tilde "Leí las notificaciones"
  const btnConf = makeEl('btnFedemConfirmAnalizar', { disabled: true, style: {} });
  sandbox.toggleNotifDocLeidasFedem(true);
  assert.equal(btnConf.disabled, false);
  sandbox.toggleNotifDocLeidasFedem(false);
  assert.equal(btnConf.disabled, true);

  // 3) Ficha 360° muestra badges v560 (elegibilidad crédito, mutuales activas y certificados refinanciación)
  const f360Wrap = makeEl('fedemFicha360Container');
  mockRoutes.set('/api/fedem-gya/asociados/9915194487/ficha-360', {
    ok: true,
    codigo_cliente: '9915194487',
    datos_principales: { apellido: 'PEREZ', nombre: 'JUAN', documento: '25684014', activo: true },
    contactos: { domicilios: [], telefonos_mails: [] },
    crm: [],
    prestamos: [],
    documentos: [],
    validacion_solicitud_credito: { puede_solicitar: true, mensaje: '' },
    mutuales_activas: ['15230', '15324'],
    certificados_refinanciacion: [{ IdCertificado: 688 }],
    alertas: [{ nivel: 'info', mensaje: 'ASOCIADO CON REGIMEN ESPECIAL', bloqueante: false }],
    catalogos: { crm_acciones: [], estados_convenio: [], tipos_documento: [] },
  });
  await sandbox.cargarFicha360Fedem('9915194487');
  assert.match(f360Wrap.innerHTML, /id="badgeFedemValCredOk"/);
  assert.match(f360Wrap.innerHTML, /id="badgeFedemMutualesActivas"/);
  assert.match(f360Wrap.innerHTML, /2 mutuales activas/);
  assert.match(f360Wrap.innerHTML, /id="badgeFedemCertsRefi"/);
  assert.match(f360Wrap.innerHTML, /id="fedemFicha360NotificacionesBox"/);
});

function _mkJsonResp(payload, ok = true, status = 200) {
  return {
    ok,
    status,
    json: async () => payload,
    text: async () => JSON.stringify(payload),
    headers: { get: () => 'application/json' },
  };
}

test('Evaluaciones FEDEM: diagnóstico /salud, banners de error con Reintentar e infoAdicional en Documentos IA (100% simulado)', async () => {
  const domMap = new Map();
  const makeEl = (id, init = {}) => {
    const el = Object.assign({
      id,
      value: '',
      checked: false,
      disabled: false,
      innerHTML: '',
      textContent: '',
      style: {},
      options: [],
      selectedOptions: [],
      setAttribute() {},
      getAttribute() { return ''; },
      querySelector() { return null; },
    }, init);
    domMap.set(id, el);
    return el;
  };
  const calls = [];
  const routeHandlers = new Map();
  const sandbox = {
    RENDER_API_URL: 'https://api.test',
    mostrarToast() {},
    document: {
      getElementById: (id) => domMap.get(id) || null,
      querySelectorAll: () => [],
      createElement: () => ({ style: {}, click() {}, remove() {} }),
      body: { appendChild() {} },
    },
    fetch: async (url, opts = {}) => {
      const pathOnly = String(url).replace('https://api.test', '');
      const body = opts.body ? JSON.parse(opts.body) : null;
      calls.push({ path: pathOnly, method: opts.method || 'GET', body });
      const handler = routeHandlers.get(pathOnly);
      if (typeof handler === 'function') return handler(body);
      return _mkJsonResp({ ok: true });
    },
    URLSearchParams,
    Date, Math, Number, String, Array, Object, Map, Set, JSON, RegExp, parseInt, parseFloat, isNaN, encodeURIComponent,
    setTimeout, clearTimeout,
  };
  sandbox.window = sandbox;
  vm.runInNewContext(fedemJs, sandbox);

  // 1) Probar Conexión FEDEM (/salud) -> OK y Error
  const saludBar = makeEl('fedemSaludConexionBar');
  const btnSalud = makeEl('btnFedemProbarConexion');
  routeHandlers.set('/api/fedem-gya/salud', () =>
    _mkJsonResp({ ok: true, version_detectada: 'v560', sucursal: '15230', codigo_caja: '52', latencia_ms: 88 })
  );
  await sandbox.probarConexionFedem();
  assert.match(saludBar.innerHTML, /fedemSaludBadgeOk/);
  assert.match(saludBar.innerHTML, /V560/);
  assert.match(saludBar.innerHTML, /Caja #52/);
  assert.equal(btnSalud.disabled, false);

  routeHandlers.set('/api/fedem-gya/salud', () =>
    _mkJsonResp({ detail: 'Credenciales vencidas en FEDEM' }, false, 502)
  );
  await sandbox.probarConexionFedem();
  assert.match(saludBar.innerHTML, /fedemSaludBadgeErr/);
  assert.match(saludBar.innerHTML, /Credenciales vencidas/);

  // 2) Cartel de error persistente con Reintentar si falla carga inicial de Documentos IA
  const panDocs = makeEl('fedemPanel_documentos');
  routeHandlers.set('/api/fedem-gya/documentos/catalogo?es_refinanciacion=false', () =>
    _mkJsonResp({ detail: 'Timeout contra FEDEM IA' }, false, 502)
  );
  await sandbox.cargarCatalogoYDocsFedem();
  assert.match(panDocs.innerHTML, /id="fedemDocsErrorBanner"/);
  assert.match(panDocs.innerHTML, /Reintentar/);
  assert.match(panDocs.innerHTML, /Error cargando tipos desde FEDEM/);

  // 3) infoAdicional se envía a /documentos/notificaciones y no aparece texto fijo "(v560)"
  makeEl('inpFedemDocDni', { value: '25684014' });
  makeEl('selFedemDocTipo', { value: '31000', selectedOptions: [{ textContent: 'Recibo Sueldo 2025' }] });
  makeEl('chkFedemDocRefi', { checked: false });
  makeEl('inpFedemDocInfoAdicional', { value: 'Recibo periodo 12/2026' });
  const confBox = makeEl('fedemDocAnalizarConfirm');
  sandbox._ultimoReciboAuditoriaIA = {
    dni: '25684014',
    conceptos: [],
    archivo: { nombre: 'recibo.pdf', mimeType: 'application/pdf', dataUrl: 'data:application/pdf;base64,JVBERi0=' },
  };
  sandbox.importarDesdeAuditoriaIaFedem();
  routeHandlers.set('/api/fedem-gya/documentos/notificaciones', () =>
    _mkJsonResp({ ok: true, notificaciones: [] })
  );
  await sandbox.pasoConfirmarAnalizarDocFedem();
  const notifCall = calls.find((c) => c.path === '/api/fedem-gya/documentos/notificaciones');
  assert.ok(notifCall, 'Debe llamar a /documentos/notificaciones');
  assert.equal(notifCall.body.infoAdicional, 'Recibo periodo 12/2026');
  assert.match(confBox.innerHTML, /Recibo periodo 12\/2026/);
  assert.doesNotMatch(fedemJs, /notificaciones previas en FEDEM \(v560\)/);
});

test('Evaluaciones FEDEM: Ayuda Económica pre-valida en Paso 2 (bloqueo, warning con tilde, OK) y TNA 0%', async () => {
  const domMap = new Map();
  const makeEl = (id, init = {}) => {
    const el = Object.assign({
      id,
      value: '',
      checked: false,
      disabled: false,
      innerHTML: '',
      textContent: '',
      style: {},
      setAttribute() {},
      querySelector() { return null; },
    }, init);
    domMap.set(id, el);
    return el;
  };
  let validarRespuesta = { ok: false, mensaje: 'Afiliado posee análisis legal activo', alertas: [{ nivel: 'error', mensaje: 'Análisis legal activo', bloqueante: true }] };
  let crearCalls = 0;

  const sandbox = {
    RENDER_API_URL: 'https://api.test',
    mostrarToast() {},
    document: {
      getElementById: (id) => domMap.get(id) || null,
      querySelectorAll: () => [],
    },
    fetch: async (url) => {
      const p = String(url).replace('https://api.test', '');
      if (p.startsWith('/api/fedem-gya/ayudas/lineas')) {
        return _mkJsonResp({
          ok: true,
          lineas: [
            { codigoLinea: '1138', descripcion: 'Proveeduria', tasaNominalAnual: 0, porcentajeGastos: 0, porcentajeSeguroVida: 0, cantidadMinimaCuotas: 1, cantidadMaximaCuotas: 3 },
          ],
        });
      }
      if (p === '/api/fedem-gya/ayudas/validar') {
        return _mkJsonResp(validarRespuesta);
      }
      if (p === '/api/fedem-gya/ayudas/crear') {
        crearCalls += 1;
        return _mkJsonResp({ ok: true, mensaje: 'Convenio creado' });
      }
      return _mkJsonResp({ ok: true });
    },
    URLSearchParams,
    Date, Math, Number, String, Array, Object, Map, Set, JSON, RegExp, parseInt, parseFloat, isNaN, encodeURIComponent,
    setTimeout, clearTimeout,
  };
  sandbox.window = sandbox;
  vm.runInNewContext(fedemJs, sandbox);

  // TNA 0% (Proveeduria 3 cuotas) no debe generar intereses negativos
  const calcCero = sandbox.calcularAyudaFedemUi(
    { codigoLinea: '1138', tasaNominalAnual: 0, porcentajeGastos: 0, porcentajeSeguroVida: 0, cantidadMinimaCuotas: 1, cantidadMaximaCuotas: 3 },
    3,
    10000,
    'capital'
  );
  assert.equal(calcCero.intereses_financiacion, 0);
  assert.equal(calcCero.cronograma.every((c) => c.interes === 0), true);

  makeEl('fedemPanel_ayudas');
  await sandbox.cargarLineasAyudaFedem();
  makeEl('selFedemLineaAyuda', { value: '1138' });
  makeEl('selFedemModoCalc', { value: 'capital' });
  makeEl('inpFedemMontoCalc', { value: '10000' });
  makeEl('inpFedemCuotasCalc', { value: '3' });
  makeEl('inpFedemAyudaDni', { value: '25684014' });
  makeEl('inpFedemAyudaCupo', { value: '50000' });
  makeEl('fedemAyudaResultadoBox');
  makeEl('fedemAyudaFeedback');
  const confirmBox = makeEl('fedemAyudaConfirmBox');
  sandbox.recalcularAyudaFedem();

  // Caso A: rechazo bloqueante -> deshabilita botón e impide crear
  await sandbox.pasoConfirmarCrearConvenioFedem();
  assert.match(confirmBox.innerHTML, /id="fedemAyudaBloqueoBox"/);
  assert.match(confirmBox.innerHTML, /id="btnFedemConfirmAltaConv" disabled/);
  await sandbox.confirmarCrearConvenioFedem();
  assert.equal(crearCalls, 0, 'No debe llamar a /ayudas/crear cuando la validación es bloqueante');

  // Caso B: warning no bloqueante -> exige tilde "Leí los avisos de FEDEM"
  makeEl('inpFedemMontoCalc', { value: '12000' });
  sandbox.recalcularAyudaFedem();
  validarRespuesta = { ok: true, es_warning: true, mensaje: 'Cuota cercana al límite', alertas: [{ nivel: 'warning', mensaje: 'Cuota cercana al límite', bloqueante: false }] };
  await sandbox.pasoConfirmarCrearConvenioFedem();
  assert.match(confirmBox.innerHTML, /id="fedemAyudaWarningsBox"/);
  assert.match(confirmBox.innerHTML, /id="chkFedemAyudaAvisosLeidos"/);
  assert.match(confirmBox.innerHTML, /id="btnFedemConfirmAltaConv" disabled/);
  const btnAlta = makeEl('btnFedemConfirmAltaConv', { disabled: true, style: {} });
  sandbox.toggleAyudaAvisosLeidosFedem(true);
  assert.equal(btnAlta.disabled, false);

  // Caso C: confirmación habilitada graba convenio
  await sandbox.confirmarCrearConvenioFedem();
  assert.equal(crearCalls, 1);
});

test('Evaluaciones FEDEM: 5ta sub-pestaña Refinanciaciones (consulta DNI, composición y doble confirmación simulada)', async () => {
  const domMap = new Map();
  const makeEl = (id, init = {}) => {
    const el = Object.assign({
      id,
      value: '',
      checked: false,
      disabled: false,
      innerHTML: '',
      textContent: '',
      style: {},
      setAttribute() {},
      querySelector() { return null; },
    }, init);
    domMap.set(id, el);
    return el;
  };
  const postEjecutar = [];
  const sandbox = {
    RENDER_API_URL: 'https://api.test',
    mostrarToast() {},
    document: {
      getElementById: (id) => domMap.get(id) || null,
      querySelectorAll: () => [],
    },
    fetch: async (url, opts = {}) => {
      const p = String(url).replace('https://api.test', '');
      if (p === '/api/fedem-gya/refinanciaciones/acciones') {
        return _mkJsonResp({
          ok: true,
          acciones_prestamos: [{ Codigo: 'REFIGENCER', Descripcion: 'Generar Certificacion (BERSA)' }],
          acciones_certificados: [{ Codigo: 'REFIANULAR', Descripcion: 'Anular certificado' }],
        });
      }
      if (p === '/api/fedem-gya/refinanciaciones/consultar/25684014') {
        return _mkJsonResp({
          ok: true,
          encontrado: true,
          dni: '25684014',
          persona: { NombreCompleto: 'PEREZ JUAN' },
          prestamos: [{ IdPrestamo: 9001, Mutual: 'MUTUAL MODELO', Linea: 'Ayuda 12', Saldo: 120000 }],
          certificados: [{ IdCertificado: 700, Estado: 'EMITIDO', Fecha: '2026-12-20', Importe: 120000 }],
          certificado_inicial_id: 700,
          composicion_inicial: [{ IdPrestamo: 9001, Mutual: 'MUTUAL MODELO', Importe: 120000 }],
        });
      }
      if (p === '/api/fedem-gya/refinanciaciones/ejecutar') {
        postEjecutar.push(JSON.parse(opts.body));
        return _mkJsonResp({ ok: true, mensaje: 'Certificado generado correctamente' });
      }
      return _mkJsonResp({ ok: true });
    },
    URLSearchParams,
    Date, Math, Number, String, Array, Object, Map, Set, JSON, RegExp, parseInt, parseFloat, isNaN, encodeURIComponent,
    setTimeout, clearTimeout,
  };
  sandbox.window = sandbox;
  vm.runInNewContext(fedemJs, sandbox);

  const panRefi = makeEl('fedemPanel_refinanciaciones');
  await sandbox.cargarAccionesRefinanciacionFedem();
  await sandbox.buscarRefinanciacionFedem('25684014');
  assert.match(panRefi.innerHTML, /PEREZ JUAN/);
  assert.match(panRefi.innerHTML, /#9001/);

  // Seleccionar préstamo y abrir Paso 2 (no debe ejecutar POST todavía)
  sandbox.toggleSelPrestamoRefiFedem('9001', true);
  sandbox.pasoConfirmarAccionRefiFedem('PRESTAMOS');
  assert.match(panRefi.innerHTML, /id="fedemRefiConfirmBox"/);
  assert.equal(postEjecutar.length, 0);

  // Confirmar Paso 2 -> envía POST con confirmar: true
  await sandbox.confirmarAccionRefiFedem();
  assert.equal(postEjecutar.length, 1);
  assert.equal(postEjecutar[0].codigoScript, 'REFIGENCER');
  assert.deepEqual(postEjecutar[0].idsPrestamos, [9001]);
  assert.equal(postEjecutar[0].confirmar, true);

  // Cambiar a subvista Certificados y validar composición visible
  sandbox.cambiarVistaRefinanciacionFedem('certificados');
  assert.match(panRefi.innerHTML, /#700/);
  assert.match(panRefi.innerHTML, /Composición del Certificado #700/);
});

test('Evaluaciones FEDEM: filtra tipos DNI del selector de Recibos, preselecciona Recibo y detecta análisis erróneo de DNI', async () => {
  const els = new Map();
  const makeEl = (id) => {
    const el = { id, innerHTML: '', value: '', textContent: '', style: {}, disabled: false, checked: false };
    els.set(id, el);
    return el;
  };
  const sandbox = {
    window: {},
    console,
    document: {
      getElementById: (id) => els.get(id) || null,
      querySelectorAll: () => [],
    },
    fetch: async (url) => {
      const p = String(url);
      if (p.includes('/api/fedem-gya/documentos/catalogo')) {
        return _mkJsonResp({
          ok: true,
          tipos_documento: [
            { codigo: '56', descripcion: 'DNI Frente y Dorso (Alta Afiliado)', idProcesador: 'proc-dni' },
            { codigo: '140', descripcion: 'Recibo de Sueldo 2025 Provincia', idProcesador: 'proc-recibo' },
            { codigo: '145', descripcion: 'Recibo Jubilados Caja', idProcesador: 'proc-jubil' },
          ],
          tipos_operacion: [{ codigo: '58', descripcion: 'Alta de afiliado con DNI' }],
          alertas: [],
        });
      }
      if (p.includes('/api/fedem-gya/documentos/listar')) {
        return _mkJsonResp({ ok: true, items: [], total: 0 });
      }
      if (p.includes('/api/fedem-gya/documentos/103791')) {
        return _mkJsonResp({
          ok: true,
          id_transaccion: 103791,
          cabecera: {},
          renglones: [
            { dato3: 'documento', codigo: '', campo: 'numero_documento', renglon: '30782469', permite_editar: 1, marca: 1 },
            { dato3: 'documento', codigo: '', campo: 'nombre', renglon: 'LUCAS SEBASTIAN', permite_editar: 1, marca: 1 },
            { dato3: 'documento', codigo: '', campo: 'apellido', renglon: 'ROLON', permite_editar: 1, marca: 1 },
            { dato3: 'validacion', codigo: '', campo: 'Validación Fecha Nacimiento', renglon: 'No se encontró fecha_nacimiento', permite_editar: 0, marca: 0 },
            { dato3: 'validacion', codigo: '', campo: 'Validación General', renglon: 'Advertencia: No se encontró fecha de nacimiento', permite_editar: 0, marca: 0 },
          ],
          alertas: [],
        });
      }
      return _mkJsonResp({ ok: true });
    },
    URLSearchParams,
    Date, Math, Number, String, Array, Object, Map, Set, JSON, RegExp, parseInt, parseFloat, isNaN, encodeURIComponent,
    setTimeout, clearTimeout,
  };
  sandbox.window = sandbox;
  vm.runInNewContext(fedemJs, sandbox);

  // 1) Helpers unitarios de clasificación DNI vs Recibo
  assert.equal(sandbox.esTipoDocIdentidadFedemUi({ codigo: '56', descripcion: 'DNI Frente y Dorso' }), true);
  assert.equal(sandbox.esTipoDocIdentidadFedemUi({ codigo: '57', descripcion: 'Alta de Afiliado con DNI' }), true);
  assert.equal(sandbox.esTipoDocIdentidadFedemUi({ codigo: '140', descripcion: 'Recibo de Sueldo 2025 Provincia' }), false);

  const filtrados = sandbox.filtrarTiposReciboFedemUi([
    { codigo: '56', descripcion: 'DNI Frente y Dorso' },
    { codigo: '140', descripcion: 'Recibo de Sueldo 2025 Provincia' },
  ]);
  assert.equal(filtrados.length, 1);
  assert.equal(filtrados[0].codigo, '140');

  // 2) Al cargar el catálogo directo (sin Auditoría previa), excluye DNI, preselecciona Recibo y no renderiza botón obsoleto
  const panDocs = makeEl('fedemPanel_documentos');
  await sandbox.cargarCatalogoYDocsFedem();
  assert.doesNotMatch(panDocs.innerHTML, /DNI Frente y Dorso/);
  assert.match(panDocs.innerHTML, /<option value="140"[^>]*selected/);
  assert.doesNotMatch(panDocs.innerHTML, /btnFedemTraerAuditoriaIa/);
  assert.doesNotMatch(panDocs.innerHTML, /Traer último recibo de Auditoría IA/);

  // 3) Detección defensiva si una transacción histórica vino del procesador de DNI
  const boxDet = makeEl('fedemDocDetalleBox');
  await sandbox.verResultadoDocFedem(103791, '56', '30782469');
  assert.match(boxDet.innerHTML, /id="fedemDocProcesadorDniBanner"/);
  assert.match(boxDet.innerHTML, /id="badgeFedemProcesadorDni"/);
  assert.doesNotMatch(boxDet.innerHTML, /3 ítem\(s\) sin código \(MODIFIQUE\)/);
});





