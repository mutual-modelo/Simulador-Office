import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const fichaExpJs = fs.readFileSync(path.join(ROOT, 'js', 'fichaExpediente.js'), 'utf8');
const cssText = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'simulador.css'), 'utf8');

function crearElementoMock(id = '') {
  return {
    id,
    style: {},
    disabled: false,
    textContent: '',
    innerHTML: '',
    value: '',
    className: '',
    classList: {
      contains: () => false,
      add: () => {},
      remove: () => {},
    },
    addEventListener: () => {},
  };
}

function crearFichaSandbox({ callApiImpl, solicitudesIniciales } = {}) {
  const elements = new Map();
  const ensureEl = (id) => {
    if (!elements.has(id)) elements.set(id, crearElementoMock(id));
    return elements.get(id);
  };
  ['btnCerrarFichaSimple', 'btnCancelarCambiosFicha', 'btnGuardarCambiosYCerrarFicha', 'fichaFooterUploadStatus', 'fichaLegajoQueueStatusBanner', 'lblArchivoComplementarioEstado']
    .forEach(ensureEl);

  let solicitudes = solicitudesIniciales || [{
    id: 'SOL-100',
    id_provisorio: 'SOL-100',
    adjuntos: [],
    observaciones: [],
    requerimientosDocumentales: [],
    solicitante: { nombre: 'Ana Perez', dni: '30111222' },
  }];
  const toasts = [];
  let savedCount = 0;

  const sandbox = {
    window: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    document: {
      getElementById: (id) => ensureEl(id),
      querySelectorAll: () => [],
    },
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Promise,
    Date,
    Intl,
    RENDER_API_URL: 'https://example.invalid',
    sanitizeHTML: (v) => String(v ?? ''),
    getSession: () => ({ rol: 'Comercializador', nombre: 'Comercializador Test', es_titular_organizacion: true }),
    obtenerNombreOperadorActivo: () => 'Comercializador Test',
    getStoredSolicitudes: () => solicitudes,
    saveStoredSolicitudes: (arr) => {
      solicitudes = arr;
      savedCount += 1;
    },
    validarArchivoAdjunto: () => ({ valido: true }),
    fileToBase64: async (f) => ({ base64: 'JVBERi0xLjQ=', dataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=', tipoMime: f?.type || 'application/pdf' }),
    obtenerPrefijoOficialExpediente: (s) => s.id || 'SOL-100',
    normalizarNombreArchivoDrive: (pref, tipo) => `${pref}_${tipo}.PDF`,
    obtenerFechaHora24hs: () => '01/12/2026 12:00',
    normalizarListaArchivos: (s) => Array.isArray(s.adjuntos) ? s.adjuntos : [],
    sincronizarAdjuntosSolicitudLocal: (s, resApi, localItem, opts) => {
      if (!Array.isArray(s.adjuntos)) s.adjuntos = [];
      const merged = { ...localItem, ...(resApi?.data?.archivoSubido || {}) };
      if (opts && opts.reemplazaIndice !== undefined) {
        s.adjuntos[opts.reemplazaIndice] = merged;
      } else {
        s.adjuntos.push(merged);
      }
      return s.adjuntos;
    },
    verificarSalidaEstadoObservado: () => {},
    ejecutarAuditoriaAutomaticaExpediente: () => {},
    actualizarCentroNotificaciones: () => {},
    renderModuloComercializador: () => {},
    renderModuloMutualPropias: () => {},
    renderModuloMutual: () => {},
    actualizarContadorBoveda: () => {},
    mostrarCargando: () => {},
    ocultarCargando: () => {},
    cerrarModal: () => {},
    confirm: () => true,
    showToast: (msg) => toasts.push(msg),
    obtenerIdSolicitudActiva: () => 'SOL-100',
    callApi: callApiImpl || (async () => ({ ok: false, error: 'No mock' })),
  };
  sandbox.window = sandbox;
  vm.runInNewContext(fichaExpJs, sandbox);
  return {
    sandbox,
    elements,
    toasts,
    getSolicitudes: () => solicitudes,
    getSavedCount: () => savedCount,
  };
}

test('Ficha expediente footer reorganizado y eliminación del botón dentro del formulario', () => {
  assert.match(indexHtml, /id="footerCicloVidaFicha"/);
  assert.match(indexHtml, /id="fichaFooterUploadStatus"/);
  assert.match(indexHtml, /id="btnCerrarFichaSimple"[^>]*>Cerrar Ficha</);
  assert.match(indexHtml, /id="btnCancelarCambiosFicha"[^>]*>Cancelar Cambios</);
  assert.match(indexHtml, /id="btnGuardarCambiosYCerrarFicha"[^>]*>💾 Guardar Cambios y Cerrar</);
  assert.match(indexHtml, /cerrarFichaExpedienteConVerificacion\(\)/);

  // Botón interno antiguo eliminado de #formEditSolicitante
  assert.doesNotMatch(fichaExpJs, /💾 Guardar Cambios del Solicitante/);

  // CSS reloj animado y banner cola
  assert.match(cssText, /\.fv-clock-spin/);
  assert.match(cssText, /\.fv-queue-banner/);
  assert.match(cssText, /\.fv-queue-progress-fill/);

  // Cargas individuales y unificadas pasan por confirmación estricta / cola secuencial
  assert.match(fichaExpJs, /function encolarSubidaDocumentoLegajo/);
  assert.match(fichaExpJs, /function _verificarConfirmacionDriveUpload/);
  assert.match(indexHtml, /driveConfirmado/);
});

test('_verificarConfirmacionDriveUpload rechaza respuestas sin fileId/urlDrive o con errorSubida', () => {
  const { sandbox } = crearFichaSandbox();
  assert.equal(sandbox._verificarConfirmacionDriveUpload({ ok: false, error: 'Timeout' }).ok, false);
  assert.equal(sandbox._verificarConfirmacionDriveUpload({ ok: true, data: {} }).ok, false);
  assert.equal(
    sandbox._verificarConfirmacionDriveUpload({
      ok: true,
      data: { archivoSubido: { nombre: 'doc.pdf', errorSubida: 'Quota exceeded' } },
    }).ok,
    false
  );
  assert.equal(
    sandbox._verificarConfirmacionDriveUpload({
      ok: true,
      data: { archivoSubido: { nombre: 'doc.pdf' } },
    }).ok,
    false
  );
  const valid = sandbox._verificarConfirmacionDriveUpload({
    ok: true,
    data: { archivoSubido: { nombre: 'doc.pdf', fileId: 'drv_123', urlDrive: 'https://drive.google.com/file/d/drv_123' } },
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.archivoSubido.fileId, 'drv_123');
});

test('encolarSubidaDocumentoLegajo evita guardado fantasma si Drive no confirma fileId y guarda cuando confirma', async () => {
  // Caso 1: Fallo persistente sin fileId -> NO guarda adjunto local fantasma
  const ctxFail = crearFichaSandbox({
    callApiImpl: async () => ({ ok: true, data: { archivoSubido: { nombre: 'SOL-100_DNI.PDF' } } }),
  });
  const resFail = await ctxFail.sandbox.encolarSubidaDocumentoLegajo('SOL-100', [
    { file: { name: 'dni.pdf', size: 1024, type: 'application/pdf' }, tipo: 'DNI FRENTE' },
  ]);
  assert.equal(resFail.ok, false);
  assert.equal(resFail.completed, 0);
  assert.equal(resFail.failed, 1);
  assert.equal(ctxFail.getSolicitudes()[0].adjuntos.length, 0);
  assert.equal(ctxFail.getSavedCount(), 0);

  // Caso 2: Reintenta transitorio y confirma en Drive -> guarda adjunto con fileId
  let intentos = 0;
  const ctxOk = crearFichaSandbox({
    callApiImpl: async () => {
      intentos += 1;
      if (intentos === 1) {
        return { ok: false, error: 'LockService timeout' };
      }
      return {
        ok: true,
        data: {
          archivoSubido: {
            nombre: 'SOL-100_DNI_FRENTE.PDF',
            fileId: 'drv_ok_999',
            urlDrive: 'https://drive.google.com/file/d/drv_ok_999/view',
          },
        },
      };
    },
  });
  const resOk = await ctxOk.sandbox.encolarSubidaDocumentoLegajo('SOL-100', [
    { file: { name: 'dni.pdf', size: 1024, type: 'application/pdf' }, tipo: 'DNI FRENTE' },
  ]);
  assert.equal(resOk.ok, true);
  assert.equal(resOk.completed, 1);
  assert.equal(resOk.failed, 0);
  assert.equal(intentos, 2);
  assert.equal(ctxOk.getSolicitudes()[0].adjuntos.length, 1);
  assert.equal(ctxOk.getSolicitudes()[0].adjuntos[0].fileId, 'drv_ok_999');
  assert.equal(ctxOk.getSavedCount(), 1);
});

test('sincronizarFooterAccionesFicha alterna Cerrar Ficha vs Cancelar Cambios + Guardar Cambios y Cerrar', () => {
  const { sandbox, elements } = crearFichaSandbox();
  const btnCerrar = elements.get('btnCerrarFichaSimple');
  const btnCancelar = elements.get('btnCancelarCambiosFicha');
  const btnGuardar = elements.get('btnGuardarCambiosYCerrarFicha');

  sandbox.marcarFichaExpedienteModificada(false);
  assert.equal(btnCerrar.style.display, 'inline-flex');
  assert.equal(btnCancelar.style.display, 'none');
  assert.equal(btnGuardar.style.display, 'none');

  sandbox.marcarFichaExpedienteModificada(true);
  assert.equal(btnCerrar.style.display, 'none');
  assert.equal(btnCancelar.style.display, 'inline-flex');
  assert.equal(btnGuardar.style.display, 'inline-flex');

  sandbox.marcarFichaExpedienteModificada(false);
  assert.equal(btnCerrar.style.display, 'inline-flex');
  assert.equal(btnCancelar.style.display, 'none');
  assert.equal(btnGuardar.style.display, 'none');
});
