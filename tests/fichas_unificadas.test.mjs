import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const fichasJs = fs.readFileSync(path.join(ROOT, 'js', 'fichasAsociados.js'), 'utf8');
const crmJs = fs.readFileSync(path.join(ROOT, 'js', 'crmComercializador.js'), 'utf8');
const fichaExpJs = fs.readFileSync(path.join(ROOT, 'js', 'fichaExpediente.js'), 'utf8');
const cssText = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'simulador.css'), 'utf8');

function cargarFichasSandbox() {
  const sandbox = {
    window: {},
    sanitizeHTML: (s) => String(s ?? ''),
    Intl,
    Date,
    console,
    RENDER_API_URL: 'https://example.invalid',
  };
  sandbox.window = sandbox;
  vm.runInNewContext(fichasJs, sandbox);
  return sandbox;
}

test('Fase 3: Helpers de fecha DD/MM/AAAA, hora Argentina y cálculo de edad (16/01/1995 -> 31 años)', () => {
  const fns = cargarFichasSandbox();
  assert.equal(fns.formatearFechaAR('1995-01-16'), '16/01/1995');
  assert.equal(fns.formatearFechaAR('16/01/1995'), '16/01/1995');
  assert.equal(fns.formatearFechaAR('2026-12-01T15:30:00Z'), '01/12/2026');
  assert.equal(fns.formatearFechaHoraAR('2026-12-01T15:30:00Z'), '01/12/2026 12:30');

  const refDate = new Date('2026-12-01T15:00:00Z');
  assert.equal(fns.calcularEdadAR('1995-01-16', refDate), 31);
  assert.equal(fns.formatearFechaConEdadAR('1995-01-16', refDate), '16/01/1995 (31 años)');
  assert.equal(fns.formatearFechaConEdadAR('2025-05-10', refDate), '10/05/2025 (1 año)');
  assert.equal(fns.formatearFechaConEdadAR('', refDate), '—');
});

test('Fase 3: Modales integrales, Grupo Familiar, Tarjeta Sidecreer y Período del Recibo presentes', () => {
  assert.match(indexHtml, /id="modalEditarAsociadoUnificado"/);
  assert.match(indexHtml, /id="editAsocGrupoFamiliarList"/);
  assert.match(indexHtml, /id="editAsocReciboPeriodo"/);
  assert.match(indexHtml, /id="editAsocSidecreerNumero"/);
  assert.match(indexHtml, /id="editAsocSidecreerVencimiento"/);
  assert.match(indexHtml, /id="editAsocSidecreerCvv"/);
  assert.match(indexHtml, /id="editAsocSidecreerTitular"/);

  assert.match(fichasJs, /Período del recibo analizado:/);
  assert.match(fichasJs, /Datos de Tarjeta Sidecreer/);
  assert.match(fichasJs, /Grupo Familiar/);
  assert.match(fichasJs, /actualizarEdadFamiliarRow/);
  assert.match(fichasJs, /actualizarEdadEditAsoc/);
  assert.match(fichasJs, /PATCH/);
});

test('Fase 3: Carga de documentación histórica, vinculación de validaciones y prefill de Solicitud Nueva', () => {
  assert.match(indexHtml, /id="modalSubirDocumentoAsociado"/);
  assert.match(indexHtml, /value="libre"/);
  assert.match(indexHtml, /value="existente"/);
  assert.match(indexHtml, /value="nuevo"/);
  assert.match(indexHtml, /id="modalVincularValidacionExpediente"/);

  assert.match(fichasJs, /\/api\/asociados\/\$\{encodeURIComponent\(dniClean\)\}\/documentos/);
  assert.match(fichasJs, /\/api\/firmas\/solicitudes\/\$\{encodeURIComponent\(fid\)\}\/vincular-expediente/);
  assert.match(fichasJs, /abrirModalAltaSolicitudConAsociado/);

  assert.match(crmJs, /function abrirModalAltaSolicitudConAsociado/);
  assert.match(crmJs, /window\.abrirModalAltaSolicitudConAsociado = abrirModalAltaSolicitudConAsociado/);

  assert.match(fichaExpJs, /\/api\/solicitudes\/\$\{encodeURIComponent\(targetId\)\}/);
  assert.match(indexHtml, /window\.convertirFilaSupabaseASolicitudCRM = convertirFilaSupabaseASolicitudCRM/);

  assert.match(cssText, /\.fv-summary-card/);
  assert.match(cssText, /\.fv-kpi-row/);
  assert.match(cssText, /\.fv-sidecreer-card/);
});

test('Sincronización Expedientes -> Asociado: recupera datos bancarios, Sidecreer y laborales vacíos sin pisar existentes', () => {
  const fns = cargarFichasSandbox();
  const baseAsoc = {
    dni: '30111222',
    apellido_nombres: 'SOCIO TEST',
    email: 'correo.nuevo@entrerios.gob.ar',
    banco: '',
    tipo_cuenta: null,
    nro_cuenta: '',
    cbu: '',
    alias: '',
    tarjeta_sidecreer_numero: '',
  };
  const expPrevio = {
    id: 'SOL-101',
    fecha: '2026-11-28T10:00:00Z',
    solicitante: {
      dni: '30111222',
      email: 'correo.viejo@gmail.com',
      banco: 'BANCO ENTRE RIOS',
      tipoCuenta: 'Cuenta Corriente',
      nroCuenta: '024004054515',
      cbu: '3860024905000040545155',
      alias: 'NIDO.TOMATE.BOINA',
      tarjetaSidecreerNumero: '5049620725841123',
      tarjetaSidecreerVencimiento: '08/30',
      tarjetaSidecreerCvv: '426',
    },
  };

  const res = fns._fusionarAsociadoConExpedientes(baseAsoc, '30111222', [expPrevio]);
  assert.equal(res.asociado.banco, 'BANCO ENTRE RIOS');
  assert.equal(res.asociado.tipo_cuenta, 'Cuenta Corriente');
  assert.equal(res.asociado.nro_cuenta, '024004054515');
  assert.equal(res.asociado.cbu, '3860024905000040545155');
  assert.equal(res.asociado.alias, 'NIDO.TOMATE.BOINA');
  assert.equal(res.asociado.tarjeta_sidecreer_numero, '5049620725841123');
  assert.equal(res.asociado.tarjeta_sidecreer_vencimiento, '08/30');
  assert.equal(res.asociado.tarjeta_sidecreer_cvv, '426');
  assert.equal(res.asociado.email, 'correo.nuevo@entrerios.gob.ar');
  assert.ok(res.camposRecuperados.includes('banco'));
  assert.ok(res.camposRecuperados.includes('tarjeta_sidecreer_numero'));

  assert.match(indexHtml, /id="btnSincronizarPadronDesdeExpedientes"/);
  assert.match(fichasJs, /global\.sincronizarAsociadosDesdeExpedientes = sincronizarAsociadosDesdeExpedientes/);
  assert.match(crmJs, /tarjeta_sidecreer_numero:/);
});
