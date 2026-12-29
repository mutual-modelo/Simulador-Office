/* ============================================================================
 * js/metamapHub.js
 * Pantalla Exclusiva «Centro MetaMap & KYC» — Fusión MetaMap v2 × Motor AMMER
 * ============================================================================ */
(function (global) {
  'use strict';

  const MERIT_LABELS = [
    ['dni_liveness', 'DNI + Liveness'],
    ['renaper_facematch', 'RENAPER Facematch (AR)'],
    ['afip_tax_check', 'AFIP Tax Check (AR)'],
    ['aml_watchlists', 'AML / Watchlists'],
    ['email_risk', 'Email Risk'],
    ['phone_risk', 'Phone Risk'],
    ['video_agreement', 'Video Agreement'],
    ['e_signature', 'E-Signature'],
    ['odc', 'On-Demand Config (ODC)'],
    ['custom_watchlist', 'Custom Watchlist'],
    ['cam_reverificacion', 'Re-verificación CAM'],
  ];

  const state = {
    tab: 'bandeja', // bandeja | standalone | flujos
    loading: false,
    credenciales: null,
    kpis: {},
    funnel: null,
    flujos: [],
    webhookLogs: [],
    verificaciones: [],
    checks: [],
    filtroEstado: 'TODOS',
    filtroSoloDiscrepancias: false,
    busqueda: '',
    inspector: null,
    inspectorLoading: false,
    mediaBlobUrls: [],
    oauthDiag: null,
    modalEnviarAbierto: false,
    modalImportarAbierto: false,
    prefillDni: '',
    ultimoLinkGenerado: '',
    flujoEdit: null,
    consultaDirectaRes: null,
    consultaDirectaLoading: false,
  };

  function _esc(v) {
    if (typeof global.sanitizeHTML === 'function') return global.sanitizeHTML(String(v ?? ''));
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function _toast(msg) {
    if (typeof global.showToast === 'function') global.showToast(msg);
    else console.log('[MetaMapHub]', msg);
  }

  function _apiBase() {
    if (typeof global.AMMER_AUDITOR_API_BASE === 'string' && global.AMMER_AUDITOR_API_BASE) {
      return global.AMMER_AUDITOR_API_BASE.replace(/\/+$/, '');
    }
    return 'https://ammer-auditor-api.onrender.com';
  }

  function _headers(hasBody = false) {
    const base = typeof global.getAuthHeaders === 'function' ? (global.getAuthHeaders() || {}) : {};
    const h = Object.assign({}, base);
    try {
      if (!h.Authorization && typeof global.getApiAuthToken === 'function') {
        const tk = global.getApiAuthToken();
        if (tk) h.Authorization = 'Bearer ' + tk;
      }
      const sess = typeof global.getSession === 'function' ? global.getSession() : null;
      if (sess && sess.email) h['X-User-Email'] = sess.email;
      if (sess && sess.rol) h['X-User-Rol'] = sess.rol;
    } catch (_) {}
    if (hasBody) h['Content-Type'] = 'application/json';
    return h;
  }

  async function _api(path, opts) {
    const hasBody = Boolean(opts && opts.body);
    const res = await fetch(_apiBase() + path, {
      ...(opts || {}),
      headers: { ..._headers(hasBody), ...((opts && opts.headers) || {}) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.detail || data.error || `Error HTTP ${res.status}`);
    }
    return data;
  }

  function _esAdmin() {
    const sess = typeof global.getSession === 'function' ? global.getSession() : null;
    return Boolean(sess && String(sess.rol || '').toLowerCase().includes('admin'));
  }

  function _fmtFecha(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (_) {
      return String(iso).slice(0, 16);
    }
  }

  function _badgeEstado(est) {
    const e = String(est || 'INICIADO').toUpperCase();
    if (e === 'VERIFICADO') return '<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:0.72rem;font-weight:800;background:#dcfce7;color:#166534;">Verificado</span>';
    if (e === 'EN_REVISION') return '<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:0.72rem;font-weight:800;background:#fef3c7;color:#92400e;">En Revisión</span>';
    if (e === 'RECHAZADO') return '<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:0.72rem;font-weight:800;background:#fee2e2;color:#991b1b;">Rechazado</span>';
    if (e === 'EXPIRADO' || e === 'CANCELADO') return '<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:0.72rem;font-weight:800;background:#e2e8f0;color:#475569;">' + _esc(e.replace(/_/g, ' ')) + '</span>';
    return '<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:0.72rem;font-weight:800;background:#dbeafe;color:#1e40af;">' + _esc(e.replace(/_/g, ' ')) + '</span>';
  }

  function _badgeScore(score, nivel) {
    if (score === null || score === undefined || score === '') {
      return '<span style="font-size:0.75rem;color:#64748b;">—</span>';
    }
    const sc = Math.round(Number(score));
    const niv = String(nivel || (sc >= 85 ? 'BAJO' : sc >= 65 ? 'MEDIO' : sc >= 40 ? 'ALTO' : 'CRITICO')).toUpperCase();
    const styles = {
      BAJO: 'background:#dcfce7;color:#166534;border:1px solid #86efac;',
      MEDIO: 'background:#fef3c7;color:#92400e;border:1px solid #fcd34d;',
      ALTO: 'background:#ffedd5;color:#9a3412;border:1px solid #fdba74;',
      CRITICO: 'background:#fee2e2;color:#991b1b;border:1px solid #fca5a5;',
    };
    return `<span class="tabular-nums" style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:0.74rem;font-weight:800;${styles[niv] || styles.MEDIO}">${sc}/100 · ${_esc(niv)}</span>`;
  }

  function _copiar(txt, label) {
    if (!txt) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => _toast(`${label || 'Texto'} copiado al portapapeles.`)).catch(() => _toast('No se pudo copiar automáticamente.'));
    } else {
      window.prompt(`Copiá ${label || 'el enlace'}:`, txt);
    }
  }

  function _limpiarMediaBlobs() {
    while (state.mediaBlobUrls.length) {
      try {
        URL.revokeObjectURL(state.mediaBlobUrls.pop());
      } catch (_) {}
    }
  }

  async function cargarTodo() {
    state.loading = true;
    render();
    try {
      const qs = new URLSearchParams();
      if (state.filtroEstado && state.filtroEstado !== 'TODOS') qs.set('estado', state.filtroEstado);
      if (state.filtroSoloDiscrepancias) qs.set('solo_discrepancias', 'true');
      if (state.busqueda.trim()) qs.set('q', state.busqueda.trim());

      const [resumen, band, chks] = await Promise.all([
        _api('/api/metamap-hub/resumen'),
        _api('/api/metamap-hub/verificaciones' + (qs.toString() ? `?${qs.toString()}` : '')),
        _api('/api/metamap-hub/checks').catch(() => ({ checks: [] })),
      ]);

      state.credenciales = resumen.credenciales || {};
      state.kpis = resumen.kpis || {};
      state.funnel = resumen.funnel || null;
      state.flujos = resumen.flujos || [];
      state.webhookLogs = resumen.webhook_logs || [];
      state.verificaciones = band.verificaciones || [];
      state.checks = chks.checks || [];
    } catch (err) {
      _toast('No se pudo cargar Legajo Digital Mutual Modelo: ' + (err.message || 'Error de red'));
    } finally {
      state.loading = false;
      render();
    }
  }

  async function probarOAuth() {
    state.oauthDiag = { loading: true };
    render();
    try {
      state.oauthDiag = await _api('/api/metamap-hub/diagnostico/oauth', { method: 'POST' });
      _toast(state.oauthDiag.ok ? `OAuth2 MetaMap activo (${state.oauthDiag.latency_ms} ms)` : `Error OAuth2: ${state.oauthDiag.error}`);
    } catch (err) {
      state.oauthDiag = { ok: false, error: err.message };
      _toast('Error probando OAuth MetaMap: ' + err.message);
    }
    render();
  }

  async function sincronizarPendientes() {
    try {
      _toast('Consultando verificaciones pendientes en MetaMap API...');
      const res = await _api('/api/metamap-hub/verificaciones/sincronizar-pendientes', { method: 'POST' });
      _toast(`Sincronización lista: ${res.actualizados} actualizadas (${res.errores} errores, ${res.omitidos_sin_vid} sin ID aún).`);
      await cargarTodo();
    } catch (err) {
      _toast('Error sincronizando: ' + err.message);
    }
  }

  async function abrirInspector(verifId) {
    _limpiarMediaBlobs();
    state.inspectorLoading = true;
    state.inspector = { id: verifId, loading: true };
    render();
    try {
      const det = await _api(`/api/metamap-hub/verificaciones/${encodeURIComponent(verifId)}`);
      state.inspector = det;
      state.inspectorLoading = false;
      render();
      // Cargar imágenes vía proxy autenticado
      if (Array.isArray(det.media) && det.media.length > 0) {
        cargarMediaInspector(det.media);
      }
    } catch (err) {
      state.inspectorLoading = false;
      state.inspector = null;
      _toast('No se pudo abrir el inspector: ' + err.message);
      render();
    }
  }

  const _mediaBlobCache = new Map();

  async function cargarMediaInspector(mediaList) {
    await Promise.all(
      (mediaList || []).map(async (m) => {
        const imgEl = document.getElementById(`mmHubMediaImg_${m.idx}`);
        if (!imgEl || !m.proxy_path) return;
        const cacheKey = String(m.proxy_path);
        if (_mediaBlobCache.has(cacheKey)) {
          imgEl.src = _mediaBlobCache.get(cacheKey);
          return;
        }
        try {
          const resp = await fetch(_apiBase() + m.proxy_path, { headers: _headers(false) });
          if (!resp.ok) {
            imgEl.alt = 'No disponible';
            return;
          }
          const blob = await resp.blob();
          const url = URL.createObjectURL(blob);
          _mediaBlobCache.set(cacheKey, url);
          imgEl.src = url;
        } catch (_) {
          imgEl.alt = 'Error cargando evidencia';
        }
      })
    );
  }

  function cerrarInspector() {
    _limpiarMediaBlobs();
    state.inspector = null;
    render();
  }

  async function sincronizarUno(verifId) {
    try {
      _toast('Consultando estado actualizado en MetaMap...');
      const res = await _api(`/api/metamap-hub/verificaciones/${encodeURIComponent(verifId)}/sincronizar`, { method: 'POST' });
      _toast(`Sincronizado: estado ${res.estado} · Score Híbrido ${res.score_hibrido}/100`);
      await cargarTodo();
      if (state.inspector && state.inspector.verificacion && state.inspector.verificacion.id === verifId) {
        await abrirInspector(verifId);
      }
    } catch (err) {
      _toast('Error al sincronizar: ' + err.message);
    }
  }

  async function tomarDecision(verifId, decision) {
    const obs = (document.getElementById('mmHubObsAnalista')?.value || '').trim();
    const syncMm = Boolean(document.getElementById('mmHubChkSyncMm')?.checked ?? true);
    const habApp = Boolean(document.getElementById('mmHubChkHabApp')?.checked ?? true);
    if (!confirm(`¿Confirmar decisión «${decision}» para esta verificación?${syncMm ? ' También se actualizará el estado en MetaMap Cloud.' : ''}`)) {
      return;
    }
    try {
      const res = await _api(`/api/metamap-hub/verificaciones/${encodeURIComponent(verifId)}/decision`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          observacion: obs,
          sincronizar_metamap: syncMm,
          habilitar_onboarding_app: habApp,
        }),
      });
      _toast(`Decisión ${decision} guardada${res.sincronizado_metamap ? ' y sincronizada con MetaMap Cloud' : ''}.`);
      await cargarTodo();
      await abrirInspector(verifId);
    } catch (err) {
      _toast('Error guardando decisión: ' + err.message);
    }
  }

  async function aplicarOcrAFicha(verifId) {
    if (!confirm('¿Volcar los datos leídos por MetaMap (fecha de nacimiento, domicilio, sexo, CUIL) a la Ficha del Asociado en AMMER?')) return;
    try {
      const res = await _api(`/api/metamap-hub/verificaciones/${encodeURIComponent(verifId)}/aplicar-ocr-ficha`, { method: 'POST' });
      _toast(res.mensaje || 'Ficha actualizada.');
      await abrirInspector(verifId);
    } catch (err) {
      _toast('Error actualizando ficha: ' + err.message);
    }
  }

  async function solicitarPdf(verifId) {
    try {
      const res = await _api(`/api/metamap-hub/verificaciones/${encodeURIComponent(verifId)}/solicitar-pdf`, { method: 'POST' });
      _toast(res.mensaje || 'PDF solicitado a MetaMap.');
    } catch (err) {
      _toast('Error solicitando PDF: ' + err.message);
    }
  }

  async function descargarExpedientePdf(verifId) {
    try {
      _toast('Generando Expediente Completo (PDF)...');
      const resp = await fetch(
        `${_apiBase()}/api/metamap-hub/verificaciones/${encodeURIComponent(verifId)}/expediente-completo.pdf`,
        { headers: _headers(false) }
      );
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.detail || `Error HTTP ${resp.status}`);
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const win = window.open(url, '_blank', 'noopener,noreferrer');
      if (!win) {
        const a = document.createElement('a');
        a.href = url;
        a.download = `Expediente_AMMER_${String(verifId).slice(0, 8)}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      setTimeout(() => {
        try { URL.revokeObjectURL(url); } catch (_) {}
      }, 60000);
      _toast('Expediente Completo listo.');
    } catch (err) {
      _toast('No se pudo generar el expediente PDF: ' + (err.message || 'Error'));
    }
  }

  async function validarFirmaInspector(verifId) {
    try {
      _toast('Ejecutando cotejo biométrico de firma (DNI frente vs trazo)...');
      const res = await _api(`/api/metamap-hub/verificaciones/${encodeURIComponent(verifId)}/validar-firma`, { method: 'POST' });
      const cf = res.cotejo_firma || {};
      const pct = cf.firma_match_pct != null ? `${cf.firma_match_pct}% (${cf.nivel_confianza || 'OK'})` : 'Completado';
      _toast(`Cotejo biométrico de firma finalizado: ${pct}`);
      await abrirInspector(verifId);
    } catch (err) {
      _toast('Error validando firma: ' + (err.message || 'Error'));
    }
  }

  async function ejecutarMetamapDesdeFirmaInspector(verifId) {
    try {
      _toast('Enviando capturas de Firmas AMMER a MetaMap Direct API...');
      const res = await _api(`/api/metamap-hub/verificaciones/${encodeURIComponent(verifId)}/ejecutar-metamap-desde-firma`, { method: 'POST' });
      if (res.verification_id) {
        _toast(`Verification ID generado en MetaMap: ${res.verification_id} (${res.estado || 'EN_PROCESO'})`);
      } else if (res.error) {
        _toast(`MetaMap respondió con aviso: ${res.error}`);
      } else {
        _toast(`Estado MetaMap actualizado: ${res.estado || 'EN_PROCESO'}`);
      }
      await cargarTodo();
      await abrirInspector(verifId);
    } catch (err) {
      _toast('Error ejecutando MetaMap API: ' + (err.message || 'Error'));
    }
  }

  function _fileToBase64Hub(file) {
    return new Promise((resolve, reject) => {
      if (!file) return resolve(null);
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => reject(new Error('No se pudo leer el archivo adjunto.'));
      reader.readAsDataURL(file);
    });
  }

  async function ejecutarConsultaDirectaForm(ev) {
    ev.preventDefault();
    const dni = (document.getElementById('mmCdDni')?.value || '').trim();
    const nombre = (document.getElementById('mmCdNombre')?.value || '').trim();
    const flowClave = (document.getElementById('mmCdFlow')?.value || '').trim();
    const usarPrevias = Boolean(document.getElementById('mmCdUsarPrevias')?.checked);
    const checkAml = Boolean(document.getElementById('mmCdAml')?.checked);

    const fFrente = document.getElementById('mmCdFileFrente')?.files?.[0] || null;
    const fDorso = document.getElementById('mmCdFileDorso')?.files?.[0] || null;
    const fSelfie = document.getElementById('mmCdFileSelfie')?.files?.[0] || null;

    state.consultaDirectaLoading = true;
    state.consultaDirectaRes = null;
    render();
    try {
      const [bFrente, bDorso, bSelfie] = await Promise.all([
        _fileToBase64Hub(fFrente),
        _fileToBase64Hub(fDorso),
        _fileToBase64Hub(fSelfie),
      ]);
      const res = await _api('/api/metamap-hub/consulta-directa', {
        method: 'POST',
        body: JSON.stringify({
          dni,
          nombre,
          flow_clave: flowClave,
          contexto: 'CONSULTA_INTERNA',
          dni_frente_base64: bFrente,
          dni_dorso_base64: bDorso,
          selfie_base64: bSelfie,
          usar_fotos_previas_ammer: usarPrevias,
          check_aml: checkAml,
          check_email: false,
          check_phone: false,
        }),
      });
      state.consultaDirectaRes = res;
      state.consultaDirectaLoading = false;
      _toast(res.verification_id
        ? `Consulta ejecutada · VID MetaMap: ${res.verification_id} (${res.estado})`
        : `Consulta interna ejecutada (${res.estado || 'OK'})`);
      await cargarTodo();
      render();
    } catch (err) {
      state.consultaDirectaLoading = false;
      state.consultaDirectaRes = { ok: false, error: err.message || 'Error ejecutando consulta directa' };
      _toast('Error en consulta directa: ' + (err.message || 'Error'));
      render();
    }
  }

  async function reenviarWhatsAppContextual(dni, nombre) {
    const dniClean = String(dni || '').replace(/\D/g, '');
    if (!dniClean) {
      _toast('No hay DNI válido para reenviar el enlace por WhatsApp.');
      return;
    }
    const saludo = nombre ? `Hola ${nombre.split(' ')[0]}!` : 'Hola!';
    if (!confirm(`¿Enviar un nuevo enlace de validación por WhatsApp al DNI ${dniClean} pidiendo retomar las fotos con buena iluminación?`)) {
      return;
    }
    try {
      _toast('Generando enlace y enviando por WhatsApp...');
      const res = await _api('/api/metamap-hub/verificaciones/enviar-link', {
        method: 'POST',
        body: JSON.stringify({
          dni: dniClean,
          contexto: 'ONBOARDING_APP',
          enviar_whatsapp: true,
          mensaje_personalizado: `${saludo} Desde *Asociación Mutual Modelo de Entre Ríos* necesitamos que repitas brevemente tu validación de identidad en un lugar bien iluminado y con tu DNI físico original en mano.`,
        }),
      });
      if (res.whatsapp && res.whatsapp.ok) {
        _toast('Enlace de reintento enviado por WhatsApp.');
      } else {
        _toast('Enlace generado. WhatsApp: ' + ((res.whatsapp && res.whatsapp.error) || 'copialo desde Enviar Verificación'));
        if (res.direct_link) _copiar(res.direct_link, 'Enlace de reintento');
      }
      await cargarTodo();
    } catch (err) {
      _toast('No se pudo reenviar por WhatsApp: ' + err.message);
    }
  }

  async function enviarLinkForm(ev) {
    if (ev) ev.preventDefault();
    const dni = (document.getElementById('mmSendDni')?.value || '').trim();
    const metodoEnvio = (document.getElementById('mmSendMetodo')?.value || 'DOMINIO_PROPIO_SDK').trim();
    const flowClave = (document.getElementById('mmSendFlow')?.value || '').trim();
    const contexto = (document.getElementById('mmSendCtx')?.value || 'ONBOARDING_APP').trim();
    const usarCam = Boolean(document.getElementById('mmSendCam')?.checked);
    const enviarWa = Boolean(document.getElementById('mmSendWa')?.checked);
    const telOv = (document.getElementById('mmSendTel')?.value || '').trim();
    if (!dni) {
      _toast('Ingresá el DNI del asociado.');
      return;
    }
    try {
      const res = await _api('/api/metamap-hub/verificaciones/enviar-link', {
        method: 'POST',
        body: JSON.stringify({
          dni,
          metodo_envio: metodoEnvio,
          flow_clave: flowClave,
          contexto,
          usar_cam_reverificacion: usarCam,
          enviar_whatsapp: enviarWa,
          telefono_override: telOv,
        }),
      });
      state.ultimoLinkGenerado = res.direct_link || '';
      const waInfo = enviarWa ? (res.whatsapp && res.whatsapp.ok ? ' y enviado por WhatsApp' : ' (link generado; WhatsApp: ' + ((res.whatsapp && res.whatsapp.error) || 'revisar') + ')') : '';
      _toast(`Enlace generado (${res.metodo_envio || metodoEnvio} · ${res.flujo.nombre})${waInfo}.`);
      await cargarTodo();
      render();
    } catch (err) {
      _toast('Error enviando enlace: ' + err.message);
    }
  }

  async function importarVerificationForm(ev) {
    if (ev) ev.preventDefault();
    const vid = (document.getElementById('mmImpVid')?.value || '').trim();
    const dni = (document.getElementById('mmImpDni')?.value || '').trim();
    const ctx = (document.getElementById('mmImpCtx')?.value || 'MANUAL').trim();
    if (!vid) {
      _toast('Ingresá el Verification ID de MetaMap.');
      return;
    }
    try {
      const res = await _api('/api/metamap-hub/verificaciones/importar', {
        method: 'POST',
        body: JSON.stringify({ verification_id: vid, dni, contexto: ctx }),
      });
      state.modalImportarAbierto = false;
      _toast(`Verificación importada para ${res.asociado.apellido_nombre} · Score ${res.score_hibrido.score_confianza}/100`);
      await cargarTodo();
    } catch (err) {
      _toast('Error importando: ' + err.message);
    }
  }

  async function ejecutarStandaloneForm(ev) {
    if (ev) ev.preventDefault();
    const tipo = (document.getElementById('mmStTipo')?.value || 'COMPLY_ADVANTAGE').trim();
    const entidadTipo = (document.getElementById('mmStEntidad')?.value || 'person').trim();
    const dni = (document.getElementById('mmStDni')?.value || '').trim();
    const nombre = (document.getElementById('mmStNombre')?.value || '').trim();
    const email = (document.getElementById('mmStEmail')?.value || '').trim();
    const tel = (document.getElementById('mmStTel')?.value || '').trim();
    const monitor = Boolean(document.getElementById('mmStMonitor')?.checked);
    try {
      _toast(`Ejecutando ${tipo} en MetaMap API...`);
      const res = await _api('/api/metamap-hub/checks/standalone', {
        method: 'POST',
        body: JSON.stringify({
          tipo_check: tipo,
          entidad_tipo: entidadTipo,
          dni,
          nombre,
          email,
          telefono: tel,
          monitoreo_continuo: monitor,
        }),
      });
      if (res.ok) {
        _toast(`${tipo} completado: ${res.check.resumen_texto}`);
      } else {
        _toast(res.error || 'MetaMap devolvió error (verificá si el merit está activo en tu plan)');
      }
      await cargarTodo();
    } catch (err) {
      _toast('Error ejecutando check: ' + err.message);
    }
  }

  async function sincronizarWatchlistForm(ev) {
    if (ev) ev.preventDefault();
    const wid = (document.getElementById('mmWlId')?.value || '').trim();
    const bloq = Boolean(document.getElementById('mmWlBloq')?.checked);
    const mor = Boolean(document.getElementById('mmWlMor')?.checked);
    const extras = (document.getElementById('mmWlExtras')?.value || '')
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!wid) {
      _toast('Indicá el Watchlist ID creado en MetaMap Dashboard.');
      return;
    }
    try {
      const res = await _api('/api/metamap-hub/watchlist/sincronizar', {
        method: 'POST',
        body: JSON.stringify({
          watchlist_id: wid,
          incluir_bloqueados: bloq,
          incluir_morosos: mor,
          dnis_adicionales: extras,
        }),
      });
      _toast(`Watchlist #${wid} sincronizada con ${res.cantidad_exportados} registros.`);
      await cargarTodo();
    } catch (err) {
      _toast('Error sincronizando watchlist: ' + err.message);
    }
  }

  async function guardarFlujoForm(ev) {
    if (ev) ev.preventDefault();
    const clave = (document.getElementById('mmFlClave')?.value || '').trim();
    const nombre = (document.getElementById('mmFlNombre')?.value || '').trim();
    const flowId = (document.getElementById('mmFlFlowId')?.value || '').trim();
    const segmento = (document.getElementById('mmFlSeg')?.value || 'GENERAL').trim();
    const modo = (document.getElementById('mmFlModo')?.value || 'WEB_SDK').trim();
    const desc = (document.getElementById('mmFlDesc')?.value || '').trim();
    const autoAp = Boolean(document.getElementById('mmFlAuto')?.checked);
    const defFlag = Boolean(document.getElementById('mmFlDef')?.checked);
    const merits = {};
    for (const [k] of MERIT_LABELS) {
      const el = document.getElementById(`mmFlMerit_${k}`);
      if (el) merits[k] = Boolean(el.checked);
    }
    if (!clave || !nombre || !flowId) {
      _toast('Completá Clave, Nombre y Flow ID.');
      return;
    }
    try {
      await _api('/api/metamap-hub/flujos', {
        method: 'POST',
        body: JSON.stringify({
          clave,
          nombre,
          flow_id: flowId,
          segmento,
          descripcion: desc,
          modo_lanzamiento: modo,
          auto_aprobar_verified: autoAp,
          es_defecto: defFlag,
          activo: true,
          merits_habilitados_json: merits,
        }),
      });
      state.flujoEdit = null;
      _toast(`Flujo «${nombre}» guardado.`);
      await cargarTodo();
    } catch (err) {
      _toast('Error guardando flujo: ' + err.message);
    }
  }

  function editarFlujo(clave) {
    const found = state.flujos.find((f) => f.clave === clave) || null;
    state.flujoEdit = found;
    render();
  }

  function _renderSemaforoStrip(semaforo, fastTrack) {
    const items = Array.isArray(semaforo) && semaforo.length > 0 ? semaforo : [];
    const tone = {
      OK: { bg: '#ecfdf5', border: '#a7f3d0', dot: '#059669', txt: '#065f46', label: 'OK' },
      ALERTA: { bg: '#fffbeb', border: '#fde68a', dot: '#d97706', txt: '#92400e', label: 'ALERTA' },
      CRITICO: { bg: '#fef2f2', border: '#fecaca', dot: '#dc2626', txt: '#991b1b', label: 'CRITICO' },
      PENDIENTE: { bg: '#f8fafc', border: '#cbd5e1', dot: '#64748b', txt: '#475569', label: 'PENDIENTE' },
    };
    const ft = fastTrack || {};
    const ftMotivos = Array.isArray(ft.motivos) ? ft.motivos : [];
    const ftBanner = ft.elegible
      ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 12px;border-radius:10px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:0.76rem;font-weight:700;">
           <span>Fast-Track elegible: cumple identidad, OCR limpio, AML sin hits y score mínimo (${ft.umbral_score ?? 85}+).</span>
           <span style="padding:2px 8px;border-radius:999px;background:#059669;color:#fff;font-size:0.68rem;font-weight:800;letter-spacing:0.03em;">AUTO-APROBABLE</span>
         </div>`
      : (ftMotivos.length > 0
          ? `<div style="padding:8px 12px;border-radius:10px;background:#fffbeb;border:1px solid #fde68a;color:#92400e;font-size:0.75rem;">
               <strong>Revisión manual sugerida:</strong> ${_esc(ftMotivos.join(' · '))}
             </div>`
          : '');

    return `
      <div style="display:grid;gap:10px;">
        ${items.length > 0 ? `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:10px;">
            ${items.map((it) => {
              const t = tone[String(it.estado || 'PENDIENTE').toUpperCase()] || tone.PENDIENTE;
              return `
                <div style="background:${t.bg};border:1px solid ${t.border};border-radius:12px;padding:10px 12px;display:grid;gap:4px;">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                    <span style="font-size:0.74rem;font-weight:800;color:#0f2744;display:inline-flex;align-items:center;gap:6px;">
                      <span style="width:8px;height:8px;border-radius:999px;background:${t.dot};display:inline-block;"></span>
                      ${_esc(it.titulo)}
                    </span>
                    <span style="font-family:'JetBrains Mono',monospace;font-size:0.66rem;font-weight:800;color:${t.txt};">${t.label}</span>
                  </div>
                  <div style="font-size:0.74rem;color:#334155;line-height:1.35;">${_esc(it.detalle || '—')}</div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
        ${ftBanner}
      </div>
    `;
  }

  function _renderFunnelStrip(funnel) {
    if (!funnel || !funnel.iniciadas) return '';
    const steps = [
      { label: 'Iniciadas', val: funnel.iniciadas ?? 0, pct: '100%', color: '#0f2744', bg: '#f1f5f9' },
      { label: 'En proceso / rev.', val: (funnel.en_proceso ?? 0) + (funnel.en_revision ?? 0), pct: `${funnel.en_revision ?? 0} rev.`, color: '#92400e', bg: '#fffbeb' },
      { label: 'Verificadas MetaMap', val: funnel.verificadas_metamap ?? 0, pct: `${funnel.tasa_verificacion_pct ?? 0}%`, color: '#135596', bg: '#e8f1fa' },
      { label: 'Firmadas AMMER', val: funnel.con_firma_ammer ?? 0, pct: `${funnel.tasa_firma_pct ?? 0}%`, color: '#065f46', bg: '#ecfdf5' },
      { label: 'Rechazadas / exp.', val: funnel.rechazadas_o_expiradas ?? 0, pct: 'reintentables', color: '#991b1b', bg: '#fef2f2' },
    ];
    return `
      <div style="background:#ffffff;border:1px solid #ddd8ce;border-radius:12px;padding:12px 14px;display:grid;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
          <strong style="font-size:0.8rem;color:#0f2744;letter-spacing:0.01em;">Embudo de Conversión · MetaMap × Firmas AMMER</strong>
          <span style="font-family:'JetBrains Mono',monospace;font-size:0.7rem;color:#64748b;">Conversión a firma completa: <strong style="color:#065f46;">${funnel.tasa_firma_pct ?? 0}%</strong></span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;">
          ${steps.map((s) => `
            <div style="background:${s.bg};border-radius:9px;padding:8px 10px;display:flex;justify-content:space-between;align-items:baseline;gap:6px;">
              <div>
                <div style="font-size:0.68rem;font-weight:700;color:#475569;text-transform:uppercase;">${s.label}</div>
                <div class="tabular-nums" style="font-family:'JetBrains Mono',monospace;font-size:1.05rem;font-weight:800;color:${s.color};">${s.val}</div>
              </div>
              <span class="tabular-nums" style="font-family:'JetBrains Mono',monospace;font-size:0.7rem;font-weight:700;color:${s.color};">${s.pct}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderInspectorModal() {
    if (!state.inspector) return '';
    if (state.inspectorLoading || state.inspector.loading) {
      return `
        <div style="position:fixed;inset:0;z-index:9990;background:rgba(15,39,68,0.58);display:flex;align-items:center;justify-content:center;padding:16px;">
          <div style="background:#fff;border-radius:18px;padding:28px;max-width:420px;width:100%;text-align:center;">
            <p style="font-weight:800;color:#0f2744;">Cargando Inspector 360° MetaMap × AMMER...</p>
          </div>
        </div>
      `;
    }
    const d = state.inspector;
    const v = d.verificacion || {};
    const a = d.asociado || {};
    const ocr = d.ocr || {};
    const sc = d.score_hibrido || {};
    const sen = d.senales || {};
    const disc = d.discrepancias || [];
    const steps = d.steps || [];
    const media = d.media || [];
    const fusion = d.ammer_fusion || {};
    const semaforo = d.semaforo || [];
    const fastTrack = d.fast_track || {};
    const dniTarget = v.dni || a.dni || '';
    const nombreTarget = a.apellido_nombre || ocr.fullName || 'Asociado';

    return `
      <div style="position:fixed;inset:0;z-index:9990;background:rgba(15,39,68,0.62);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto;" onclick="if(event.target===this) window.mmHubCerrarInspector()">
        <div style="background:#faf8f5;border-radius:20px;border:1px solid #ddd8ce;max-width:980px;width:100%;max-height:92vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 60px rgba(15,39,68,0.28);">
          <!-- Header -->
          <div style="background:#0f2744;color:#fff;padding:16px 20px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
            <div style="min-width:220px;flex:1;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong style="font-size:1.05rem;">Inspector 360° · ${_esc(nombreTarget)}</strong>
                ${_badgeEstado(v.estado)}
                ${_badgeScore(sc.score_confianza, sc.nivel_riesgo)}
              </div>
              <div style="font-size:0.78rem;color:#bfd7f2;margin-top:4px;" class="tabular-nums">
                DNI ${_esc(dniTarget || '—')} · Flujo: ${_esc(v.flow_nombre || v.flow_id || '—')} · VID: ${_esc(v.verification_id || 'Pendiente')}
              </div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-shrink:0;">
              ${v.dashboard_url ? `<a href="${_esc(v.dashboard_url)}" target="_blank" rel="noopener" style="height:32px;padding:0 12px;border-radius:8px;background:rgba(255,255,255,0.14);color:#fff;border:1px solid rgba(255,255,255,0.18);text-decoration:none;font-size:0.76rem;font-weight:700;display:inline-flex;align-items:center;white-space:nowrap;">MetaMap</a>` : ''}
              ${v.verification_id
                ? `<button type="button" onclick="window.mmHubSyncUno('${_esc(v.id)}')" style="height:32px;padding:0 12px;border-radius:8px;background:#135596;color:#fff;border:1px solid rgba(255,255,255,0.18);font-size:0.76rem;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;white-space:nowrap;">Re-consultar API</button>`
                : `<button type="button" disabled title="Primero vinculá el Verification ID de MetaMap" style="height:32px;padding:0 12px;border-radius:8px;background:rgba(255,255,255,0.10);color:#94a3b8;border:1px solid rgba(255,255,255,0.12);font-size:0.76rem;font-weight:700;cursor:not-allowed;display:inline-flex;align-items:center;white-space:nowrap;">Sin VID aún</button>`}
              <button type="button" onclick="window.mmHubCerrarInspector()" aria-label="Cerrar inspector" title="Cerrar" style="width:32px;height:32px;border-radius:8px;background:rgba(255,255,255,0.14);color:#fff;border:1px solid rgba(255,255,255,0.18);font-size:1.1rem;line-height:1;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">×</button>
            </div>
          </div>

          <!-- Body -->
          <div style="padding:18px 20px;overflow-y:auto;display:grid;gap:14px;">
            ${!v.verification_id ? `
              <div style="background:#fffbeb;border:1px solid #f59e0b;border-radius:14px;padding:13px 15px;display:grid;gap:8px;">
                <div style="font-size:0.83rem;font-weight:800;color:#92400e;">Verificación sin Verification ID (VID) todavía</div>
                ${(fusion.solicitud_vinculada && fusion.solicitud_vinculada.metamap_error) ? `
                  <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:7px 10px;font-size:0.74rem;color:#991b1b;">
                    <strong>Diagnóstico MetaMap API:</strong> ${_esc(fusion.solicitud_vinculada.metamap_error)}
                  </div>
                ` : ''}
                ${(fusion.solicitud_vinculada && fusion.solicitud_vinculada.tiene_capturas_locales) ? `
                  <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;background:#fff;border:1px solid #fde68a;border-radius:10px;padding:8px 10px;">
                    <span style="font-size:0.76rem;color:#0f2744;font-weight:700;">Hay fotos de DNI/Selfie capturadas en Firmas AMMER listas para enviar a MetaMap Direct API.</span>
                    <button type="button" onclick="window.mmHubEjecutarMetamapDesdeFirma('${_esc(v.id)}')" style="height:34px;padding:0 13px;border-radius:8px;border:none;background:#135596;color:#fff;font-weight:800;font-size:0.76rem;cursor:pointer;white-space:nowrap;">Enviar fotos a MetaMap API (Generar VID)</button>
                  </div>
                ` : ''}
                <div style="font-size:0.76rem;color:#78350f;line-height:1.45;">
                  Si el asociado completó la validación directamente en MetaMap y todavía no llegó el webhook, pegá el <strong>Verification ID</strong> desde <em>MetaMap Dashboard → Verifications</em> para sincronizar OCR, fotos, Merits y PDF:
                </div>
                <form onsubmit="window.mmHubVincularYSincronizar(event, '${_esc(v.id)}')" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                  <input id="mmHubVincularVidInput" type="text" required placeholder="Ej: 6791b4f2a8c3d1001e9f0123" style="flex:1;min-width:220px;height:36px;padding:0 10px;border-radius:9px;border:1px solid #d97706;background:#fff;font-size:0.8rem;" />
                  <button type="submit" style="height:36px;padding:0 14px;border-radius:9px;border:none;background:#0f2744;color:#fff;font-weight:800;font-size:0.78rem;cursor:pointer;display:inline-flex;align-items:center;">Vincular VID y Sincronizar 360°</button>
                </form>
              </div>
            ` : ''}

            <!-- 1. Vista Semáforo + Fast-Track -->
            ${_renderSemaforoStrip(semaforo, fastTrack)}

            <!-- 2. Acciones Rápidas del Operador en 1 Clic -->
            <div style="background:#fff;border:1px solid #cbd5e1;border-radius:14px;padding:14px;display:grid;gap:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
                <strong style="color:#0f2744;font-size:0.88rem;">Resolución rápida del analista</strong>
                <div style="display:flex;flex-wrap:wrap;gap:12px;font-size:0.75rem;color:#475569;">
                  <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;"><input type="checkbox" id="mmHubChkSyncMm" checked /> Sincronizar MetaMap Cloud</label>
                  <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;"><input type="checkbox" id="mmHubChkHabApp" checked /> Habilitar App al aprobar</label>
                </div>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                <button type="button" onclick="window.mmHubTomarDecision('${_esc(v.id)}', 'VERIFICADO')" style="height:36px;padding:0 14px;border-radius:9px;border:1px solid #135596;background:#135596;color:#fff;font-weight:700;font-size:0.8rem;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;">Aprobar</button>
                <button type="button" onclick="window.mmHubReenviarWaRapido('${_esc(dniTarget)}', '${_esc(nombreTarget)}')" style="height:36px;padding:0 14px;border-radius:9px;border:1px solid #bfd7f2;background:#f0f7ff;color:#135596;font-weight:700;font-size:0.8rem;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;">Pedir nueva foto (WA)</button>
                <button type="button" onclick="window.mmHubTomarDecision('${_esc(v.id)}', 'EN_REVISION')" style="height:36px;padding:0 14px;border-radius:9px;border:1px solid #fcd34d;background:#fffbeb;color:#92400e;font-weight:700;font-size:0.8rem;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;">Dejar en Revisión</button>
                <button type="button" onclick="window.mmHubTomarDecision('${_esc(v.id)}', 'RECHAZADO')" style="height:36px;padding:0 14px;border-radius:9px;border:1px solid #fecaca;background:#fef2f2;color:#991b1b;font-weight:700;font-size:0.8rem;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;">Rechazar</button>
                <button type="button" onclick="window.mmHubDescargarExpediente('${_esc(v.id)}')" style="height:36px;padding:0 14px;border-radius:9px;border:1px solid #059669;background:#ecfdf5;color:#065f46;font-weight:700;font-size:0.8rem;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;margin-left:auto;">Descargar Expediente PDF</button>
              </div>
              <textarea id="mmHubObsAnalista" rows="2" placeholder="Observación de auditoría interna (opcional)..." style="width:100%;padding:8px 10px;border-radius:9px;border:1px solid #ddd8ce;font-size:0.8rem;resize:vertical;">${_esc(v.observacion_analista || '')}</textarea>
            </div>

            <!-- 3. Detalle Técnico con Divulgación Progresiva (Acordeones) -->
            <details ${disc.length > 0 ? 'open' : ''} style="background:#fff;border:1px solid ${disc.length > 0 ? '#fecaca' : '#e5dfd3'};border-radius:14px;padding:12px 14px;">
              <summary style="cursor:pointer;font-weight:800;color:#0f2744;font-size:0.86rem;display:flex;justify-content:space-between;align-items:center;list-style:none;">
                <span>Cotejo OCR MetaMap ↔ Ficha AMMER ${disc.length > 0 ? `(${disc.length} discrepancia/s)` : '(Sin diferencias)'}</span>
                <span style="font-size:0.72rem;color:#64748b;font-weight:600;">Ver detalle</span>
              </summary>
              <div style="margin-top:10px;display:grid;gap:8px;">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
                  ${disc.length > 0
                    ? `<div style="flex:1;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:8px 10px;font-size:0.76rem;color:#991b1b;">
                         <strong>${disc.length} discrepancia(s) detectada(s):</strong>
                         ${disc.map((x) => `<div>• ${_esc(x.detalle)}</div>`).join('')}
                       </div>`
                    : '<div style="flex:1;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:6px 10px;font-size:0.75rem;color:#166534;font-weight:700;">Sin discrepancias entre OCR y Ficha AMMER</div>'}
                  <button type="button" onclick="window.mmHubAplicarOcr('${_esc(v.id)}')" style="padding:6px 10px;border-radius:8px;border:1px solid #0284c7;background:#e0f2fe;color:#0369a1;font-size:0.74rem;font-weight:800;cursor:pointer;">Aplicar OCR a Ficha</button>
                </div>
                <table style="width:100%;font-size:0.78rem;border-collapse:collapse;">
                  <thead>
                    <tr style="border-bottom:1px solid #e5dfd3;color:#64748b;text-align:left;">
                      <th style="padding:5px 4px;">Campo</th>
                      <th style="padding:5px 4px;">MetaMap OCR</th>
                      <th style="padding:5px 4px;">Ficha AMMER</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style="border-bottom:1px solid #f1ede5;">
                      <td style="padding:5px 4px;font-weight:700;">DNI</td>
                      <td style="padding:5px 4px;" class="tabular-nums">${_esc(ocr.documentNumber || ocr.dni || '—')}</td>
                      <td style="padding:5px 4px;" class="tabular-nums">${_esc(a.dni || v.dni || '—')}</td>
                    </tr>
                    <tr style="border-bottom:1px solid #f1ede5;">
                      <td style="padding:5px 4px;font-weight:700;">Nombre</td>
                      <td style="padding:5px 4px;">${_esc(ocr.fullName || '—')}</td>
                      <td style="padding:5px 4px;">${_esc(a.apellido_nombre || '—')}</td>
                    </tr>
                    <tr style="border-bottom:1px solid #f1ede5;">
                      <td style="padding:5px 4px;font-weight:700;">Nacimiento</td>
                      <td style="padding:5px 4px;" class="tabular-nums">${_esc(ocr.dateOfBirth || '—')}</td>
                      <td style="padding:5px 4px;" class="tabular-nums">${_esc(a.fecha_nacimiento || '—')}</td>
                    </tr>
                    <tr style="border-bottom:1px solid #f1ede5;">
                      <td style="padding:5px 4px;font-weight:700;">Domicilio</td>
                      <td style="padding:5px 4px;">${_esc(ocr.address || '—')}</td>
                      <td style="padding:5px 4px;">${_esc(a.domicilio || '—')}</td>
                    </tr>
                    <tr>
                      <td style="padding:5px 4px;font-weight:700;">Vto. DNI / Sexo</td>
                      <td style="padding:5px 4px;">${_esc(ocr.expirationDate || '—')} · ${_esc(ocr.sex || '—')}</td>
                      <td style="padding:5px 4px;">${_esc(a.sexo || '—')}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </details>

            <details open style="background:#fff;border:1px solid #e5dfd3;border-radius:14px;padding:12px 14px;">
              <summary style="cursor:pointer;font-weight:800;color:#0f2744;font-size:0.86rem;display:flex;justify-content:space-between;align-items:center;list-style:none;">
                <span>Evidencia Multimedia, Firma y PDF Oficial MetaMap (${media.length} archivo/s)</span>
                <span style="font-size:0.72rem;color:#64748b;font-weight:600;">Ver evidencia</span>
              </summary>
              <div style="margin-top:10px;display:grid;gap:8px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                  ${v.pdf_storage_path
                    ? `<span style="font-size:0.74rem;color:#166534;font-weight:700;">PDF archivado en Legajo: ${_esc(v.pdf_storage_path)}</span>`
                    : '<span style="font-size:0.74rem;color:#64748b;">PDF oficial MetaMap pendiente de archivado.</span>'}
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    ${(fusion.solicitud_vinculada && fusion.solicitud_vinculada.tiene_firma_imagen)
                      ? `<button type="button" onclick="window.mmHubValidarFirma('${_esc(v.id)}')" style="padding:5px 10px;border-radius:8px;border:1px solid #135596;background:#E8F1FA;color:#135596;font-size:0.72rem;font-weight:700;cursor:pointer;">${fusion.cotejo_firma ? 'Re-validar Firma' : 'Validar Firma (DNI vs Trazo)'}</button>`
                      : ''}
                    ${v.verification_id
                      ? `<button type="button" onclick="window.mmHubSolicitarPdf('${_esc(v.id)}')" style="padding:5px 10px;border-radius:8px;border:1px solid #0f2744;background:#0f2744;color:#fff;font-size:0.72rem;font-weight:700;cursor:pointer;">Archivar PDF MetaMap</button>`
                      : `<button type="button" disabled title="Disponible al vincular el Verification ID" style="padding:5px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#f1f5f9;color:#94a3b8;font-size:0.72rem;font-weight:700;cursor:not-allowed;">PDF (requiere VID)</button>`}
                  </div>
                </div>
                ${fusion.cotejo_firma ? `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 10px;border-radius:9px;font-size:0.75rem;background:${Number(fusion.cotejo_firma.firma_match_pct || 0) < 50 ? '#fef2f2;border:1px solid #fecaca;color:#991b1b' : '#f0fdf4;border:1px solid #bbf7d0;color:#166534'};">
                    <span><strong>Cotejo Biométrico de Firma (DNI vs Trazo):</strong> ${fusion.cotejo_firma.firma_match_pct != null ? `${_esc(fusion.cotejo_firma.firma_match_pct)}%` : 'Evaluado'} · ${_esc(fusion.cotejo_firma.nivel_confianza || 'OK')}</span>
                    <span style="font-size:0.7rem;opacity:0.88;">${_esc(fusion.cotejo_firma.observaciones || '')}</span>
                  </div>
                ` : ''}
                ${media.length === 0
                  ? '<p style="font-size:0.76rem;color:#64748b;margin:0;">Sin archivos multimedia indexados todavía. Tocá «Re-consultar API» cuando el asociado complete los pasos.</p>'
                  : `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(135px,1fr));gap:8px;">
                      ${media.map((m) => `
                        <div style="border:1px solid ${m.es_firma ? '#93c5fd' : '#e5dfd3'};border-radius:10px;overflow:hidden;background:${m.es_firma ? '#ffffff' : '#f8fafc'};">
                          <img id="mmHubMediaImg_${m.idx}" alt="${_esc(m.etiqueta)}" style="width:100%;height:96px;object-fit:${m.es_firma ? 'contain' : 'cover'};padding:${m.es_firma ? '6px' : '0'};box-sizing:border-box;display:block;background:${m.es_firma ? '#ffffff' : '#e2e8f0'};" />
                          <div style="padding:4px 6px;font-size:0.68rem;font-weight:700;color:#334155;text-align:center;border-top:1px solid #f1ede5;">${_esc(m.etiqueta)}</div>
                        </div>
                      `).join('')}
                    </div>`}
              </div>
            </details>

            <details style="background:#fff;border:1px solid #e5dfd3;border-radius:14px;padding:12px 14px;">
              <summary style="cursor:pointer;font-weight:800;color:#0f2744;font-size:0.86rem;display:flex;justify-content:space-between;align-items:center;list-style:none;">
                <span>Score Híbrido, Merits y Pasos Ejecutados (${steps.length} paso/s)</span>
                <span style="font-size:0.72rem;color:#64748b;font-weight:600;">Ver señales técnicas</span>
              </summary>
              <div style="margin-top:10px;display:grid;gap:10px;">
                <div style="display:flex;flex-wrap:wrap;gap:6px;">
                  ${(sc.factores || []).length === 0
                    ? '<span style="font-size:0.78rem;color:#64748b;">Aún sin señales suficientes; sincronizá desde MetaMap API al finalizar la verificación.</span>'
                    : (sc.factores || []).map((f) => {
                        const bg = f.estado === 'CRITICO' ? '#fee2e2;color:#991b1b' : (f.estado === 'ALERTA' ? '#fef3c7;color:#92400e' : '#dcfce7;color:#166534');
                        return `<span style="padding:4px 9px;border-radius:8px;font-size:0.74rem;font-weight:700;background:${bg};">[${_esc(f.fuente)}] ${_esc(f.detalle)} (${f.delta >= 0 ? '+' : ''}${f.delta})</span>`;
                      }).join('')}
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:6px;font-size:0.74rem;font-weight:700;">
                  <span style="padding:3px 8px;border-radius:8px;background:#f1f5f9;">Facematch: ${v.facematch_score != null ? _esc(v.facematch_score) + '%' : '—'}</span>
                  <span style="padding:3px 8px;border-radius:8px;background:${sen.liveness_ok === false ? '#fee2e2;color:#991b1b' : '#f1f5f9'};">Liveness: ${sen.liveness_ok === true ? 'OK' : (sen.liveness_ok === false ? 'FALLO' : '—')}</span>
                  <span style="padding:3px 8px;border-radius:8px;background:${sen.renaper_ok === true ? '#dcfce7;color:#166534' : '#f1f5f9'};">RENAPER: ${sen.renaper_ok === true ? 'OK' : (sen.renaper_ok === false ? 'OBS' : '—')}</span>
                  <span style="padding:3px 8px;border-radius:8px;background:${sen.alteracion_detectada ? '#fee2e2;color:#991b1b' : '#f1f5f9'};">Alteración DNI: ${sen.alteracion_detectada ? 'ALERTA' : 'OK'}</span>
                  <span style="padding:3px 8px;border-radius:8px;background:${sen.vpn_o_proxy ? '#fef3c7;color:#92400e' : '#f1f5f9'};">VPN/IP: ${sen.vpn_o_proxy ? 'VPN/Proxy' : (_esc(sen.ip_pais) || 'OK')}</span>
                </div>
                <div style="max-height:170px;overflow-y:auto;border-top:1px solid #f1ede5;padding-top:6px;font-size:0.75rem;">
                  ${steps.length === 0 ? '<span style="color:#64748b;">Sin pasos detallados aún.</span>' : steps.map((st) => `
                    <div style="display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px dashed #f1ede5;">
                      <span style="font-weight:700;color:#0f2744;">${_esc(st.id)}</span>
                      <span style="color:${st.error ? '#b91c1c' : '#15803d'};font-weight:700;">${st.error ? 'Error: ' + _esc(st.error) : 'OK'}</span>
                    </div>
                  `).join('')}
                </div>
              </div>
            </details>

            <details ${fusion.cajajper_alerta ? 'open' : ''} style="background:#fff;border:1px solid ${fusion.cajajper_alerta ? '#fcd34d' : '#e5dfd3'};border-radius:14px;padding:12px 14px;">
              <summary style="cursor:pointer;font-weight:800;color:#0f2744;font-size:0.86rem;display:flex;justify-content:space-between;align-items:center;list-style:none;">
                <span>Fusión AMMER: Firmas (${(fusion.firmas || []).length}), Boletín ER, CajaJPER y Checks AML (${(fusion.checks_standalone || []).length})</span>
                <span style="font-size:0.72rem;color:#64748b;font-weight:600;">Ver historial</span>
              </summary>
              <div style="margin-top:10px;font-size:0.76rem;display:grid;gap:8px;">
                ${(() => {
                  const bo = fusion.boletin_oficial_er || null;
                  const boRes = (bo && Array.isArray(bo.resultados)) ? bo.resultados : [];
                  const boCnt = bo ? Number(bo.total_resultados != null ? bo.total_resultados : boRes.length) : 0;
                  const boAlerta = Boolean(fusion.boletin_alerta || (bo && bo.tiene_alerta_critica));
                  const boConsultado = Boolean((bo && (bo.consultado || bo.mensaje || bo.total_resultados != null || bo.encontrado != null)) || fusion.boletin_alerta);
                  const boCob = (bo && bo.cobertura && typeof bo.cobertura === 'object') ? bo.cobertura : null;
                  const boBadge = boAlerta
                    ? `<span style="color:#b91c1c;font-weight:800;">⚠️ ${boCnt > 0 ? `${boCnt} mención(es) crítica(s)` : 'Con menciones críticas'} · Revisión manual</span>`
                    : (boCnt > 0
                      ? `<span style="color:#b45309;font-weight:700;">${boCnt} mención(es) informativa(s)</span>`
                      : (boConsultado
                        ? '<span style="color:#166534;font-weight:700;">Sin alertas (0 menciones)</span>'
                        : '<span style="color:#166534;font-weight:700;">Sin alertas</span>'));
                  const boEstadoTxt = boAlerta ? 'ALERTA_CRITICA' : (boCnt > 0 ? 'CON_MENCIONES' : 'SIN_MENCIONES');
                  const boNivelTxt = boAlerta ? 'ALTO' : (boCnt > 0 ? 'MEDIO' : 'BAJO');
                  const boCobTxt = (boCob && boCob.total_boletines)
                    ? `${boCob.total_boletines} ediciones${boCob.fecha_primera && boCob.fecha_ultima ? ` (${boCob.fecha_primera} al ${boCob.fecha_ultima})` : ''}`
                    : '';
                  return `
                    <div style="background:${boAlerta ? '#fef2f2' : '#f8fafc'};border:1px solid ${boAlerta ? '#fecaca' : '#e2e8f0'};border-radius:10px;padding:8px 10px;">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                        <div><strong>Boletín Oficial ER:</strong> ${boBadge}</div>
                        <a href="${_esc((bo && bo.url_oficial) || 'https://www.entrerios.gov.ar/boletin/')}" target="_blank" rel="noopener" style="font-size:0.7rem;color:#135596;font-weight:700;text-decoration:underline;">Portal Boletín ER ↗</a>
                      </div>
                      <details style="margin-top:6px;">
                        <summary style="cursor:pointer;font-size:0.72rem;font-weight:700;color:#135596;">Ver más detalle de la consulta Boletín Oficial ER</summary>
                        <div style="margin-top:6px;padding:7px 9px;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;display:grid;gap:4px;font-size:0.72rem;color:#334155;">
                          <div><strong>Estado análisis:</strong> ${_esc(boEstadoTxt)} · <strong>Nivel alerta:</strong> ${_esc(boNivelTxt)}${boCobTxt ? ` · <strong>Cobertura:</strong> ${_esc(boCobTxt)}` : ''}</div>
                          ${bo && bo.mensaje ? `<div><strong>Detalle:</strong> ${_esc(bo.mensaje)}</div>` : ''}
                          ${bo && bo.resumen_ia ? `<div><strong>Resumen IA:</strong> ${_esc(bo.resumen_ia)}</div>` : ''}
                          ${boRes.length > 0 ? `
                            <div style="margin-top:3px;display:grid;gap:4px;">
                              ${boRes.map((it) => {
                                const cat = it.categoria || 'Mención';
                                const fch = it.fecha || '';
                                const ed = it.numero_edicion || it.nro_edicion || it.edicion || it.boletin || '';
                                const txt = it.extracto || it.fragmento || it.resumen || it.texto || '';
                                const pdfUrl = it.url_pdf_pagina || it.url_pdf || '';
                                const esCrit = cat === 'Alerta Judicial / Patrimonial' || cat === 'Edicto Sucesorio';
                                return `<div style="padding:5px 7px;background:#faf8f5;border:1px solid #e5dfd3;border-radius:6px;">
                                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                                    <div><strong style="color:${esCrit ? '#b91c1c' : '#0f2744'};">${_esc(cat)}</strong>${ed ? ` · <span style="color:#475569;font-weight:700;">Ed. ${_esc(ed)}</span>` : ''}${fch ? ` · <span style="color:#64748b;">${_esc(fch)}</span>` : ''}</div>
                                    ${pdfUrl ? `<a href="${_esc(pdfUrl)}" target="_blank" rel="noopener" style="font-size:0.68rem;color:#135596;font-weight:700;text-decoration:underline;white-space:nowrap;">Abrir PDF oficial ↗</a>` : ''}
                                  </div>
                                  ${txt ? `<div style="color:#475569;margin-top:2px;">${_esc(String(txt).slice(0, 260))}</div>` : ''}
                                </div>`;
                              }).join('')}
                            </div>
                          ` : '<div style="color:#64748b;">Sin menciones registradas en el Boletín Oficial de Entre Ríos para este DNI.</div>'}
                        </div>
                      </details>
                    </div>`;
                })()}
                ${(() => {
                  const cj = fusion.cajajper || null;
                  const cjCnt = cj ? Number(cj.cantidad_expedientes || 0) : 0;
                  const cjAlerta = Boolean(fusion.cajajper_alerta || (cj && (cj.tiene_tramites_en_curso || cjCnt > 0)));
                  const cjExps = (cj && Array.isArray(cj.expedientes_resumen)) ? cj.expedientes_resumen : [];
                  const cjBadge = !cj || !cj.consultado
                    ? '<span style="color:#64748b;font-weight:600;">No consultado todavía</span>'
                    : (cjAlerta
                      ? `<span style="color:#b45309;font-weight:800;">⚠️ ${cjCnt || 1} expediente(s) en CajaJPER · Revisión manual</span>`
                      : '<span style="color:#166534;font-weight:700;">Limpio (0 expedientes)</span>');
                  return `
                    <div style="background:${cjAlerta ? '#fffbeb' : '#f8fafc'};border:1px solid ${cjAlerta ? '#fde68a' : '#e2e8f0'};border-radius:10px;padding:8px 10px;">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                        <div><strong>CajaJPER Entre Ríos:</strong> ${cjBadge}</div>
                        ${cj && cj.portal_url ? `<a href="${_esc(cj.portal_url)}" target="_blank" rel="noopener" style="font-size:0.7rem;color:#135596;font-weight:700;text-decoration:underline;">Portal CajaJPER ↗</a>` : ''}
                      </div>
                      ${cj && cj.consultado ? `
                        <details style="margin-top:6px;">
                          <summary style="cursor:pointer;font-size:0.72rem;font-weight:700;color:#135596;">Ver más detalle de la consulta CajaJPER</summary>
                          <div style="margin-top:6px;padding:7px 9px;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;display:grid;gap:4px;font-size:0.72rem;color:#334155;">
                            <div><strong>Estado portal:</strong> ${_esc(cj.estado_portal || (cj.ok ? 'OK' : 'Consultado'))} · <strong>Nivel alerta:</strong> ${_esc(cj.nivel_alerta || (cjAlerta ? 'ALERTA' : 'SIN_ALERTA'))}</div>
                            ${cj.mensaje ? `<div><strong>Detalle:</strong> ${_esc(cj.mensaje)}</div>` : ''}
                            ${cjExps.length > 0 ? `
                              <div style="margin-top:3px;display:grid;gap:4px;">
                                ${cjExps.map((ex) => {
                                  const nro = ex.numero || ex.expediente || ex.nro_expediente || ex.id || 'Expediente';
                                  const est = ex.estado || ex.situacion || ex.tramite || '';
                                  const desc = ex.caratula || ex.descripcion || ex.tipo || ex.organismo || '';
                                  const fch = ex.fecha || ex.fecha_inicio || ex.ultima_actuacion || '';
                                  return `<div style="padding:5px 7px;background:#faf8f5;border:1px solid #e5dfd3;border-radius:6px;">
                                    <strong style="color:#0f2744;">${_esc(nro)}</strong>${est ? ` · <span style="color:#b45309;font-weight:700;">${_esc(est)}</span>` : ''}${fch ? ` · <span style="color:#64748b;">${_esc(fch)}</span>` : ''}
                                    ${desc ? `<div style="color:#475569;margin-top:2px;">${_esc(desc)}</div>` : ''}
                                  </div>`;
                                }).join('')}
                              </div>
                            ` : '<div style="color:#64748b;">Sin expedientes activos registrados para este DNI.</div>'}
                          </div>
                        </details>
                      ` : ''}
                    </div>`;
                })()}
                <div><strong>Firmas AMMER registradas:</strong> ${(fusion.firmas || []).length} ${(fusion.firmas_score_propio != null) ? `(Score propio: ${Math.round(fusion.firmas_score_propio)}/100)` : ''}</div>
                ${(fusion.firmas || []).length > 0 ? `
                  <div style="display:grid;gap:5px;max-height:160px;overflow-y:auto;">
                    ${(fusion.firmas || []).map((f) => {
                      const cfTxt = (f.cotejo_firma && f.cotejo_firma.firma_match_pct != null) ? ` · Firma ${f.cotejo_firma.firma_match_pct}%` : '';
                      return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 9px;background:#faf8f5;border:1px solid #e5dfd3;border-radius:8px;">
                        <div>
                          <strong style="color:#0f2744;">${_esc(f.plantilla_nombre || f.tipo_tramite || 'Documento AMMER')}</strong>
                          <div style="font-size:0.7rem;color:#64748b;">${_fmtFecha(f.firmado_en || f.created_at)}${_esc(cfTxt)}${f.tiene_pdf_firmado ? ' · PDF firmado listo' : ''}</div>
                        </div>
                        <span style="padding:2px 7px;border-radius:6px;font-size:0.68rem;font-weight:800;background:${f.estado === 'FIRMADO' ? '#dcfce7;color:#166534' : '#f1f5f9;color:#475569'};">${_esc(f.estado)}</span>
                      </div>`;
                    }).join('')}
                  </div>
                ` : ''}
                <div><strong>Checks Standalone (AML/Riesgo):</strong> ${(fusion.checks_standalone || []).length}</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" onclick="window.mmHubCorrerAmlRapido('${_esc(dniTarget)}', '${_esc(nombreTarget)}')" style="padding:6px 11px;border-radius:8px;border:1px solid #C8DDF2;background:#E8F1FA;color:#135596;font-size:0.74rem;font-weight:700;cursor:pointer;">Correr AML / Consulta Directa</button>
                  <button type="button" onclick="window.mmHubIrAFirmasAmmer('${_esc(dniTarget)}', 'legajo_metamap_sdk')" style="padding:6px 11px;border-radius:8px;border:1px solid #0f2744;background:#fff;color:#0f2744;font-size:0.74rem;font-weight:700;cursor:pointer;">Enviar Nuevo Documento en Firmas AMMER</button>
                </div>
              </div>
            </details>
          </div>
        </div>
      </div>
    `;
  }

  function renderModalEnviar() {
    if (!state.modalEnviarAbierto) return '';
    return `
      <div style="position:fixed;inset:0;z-index:9990;background:rgba(15,39,68,0.58);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto;" onclick="if(event.target===this){window.mmHubToggleModalEnviar(false);}">
        <div style="background:#fff;border-radius:18px;max-width:560px;width:100%;max-height:92vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 50px rgba(15,39,68,0.25);box-sizing:border-box;">
          <div style="background:#0f2744;color:#fff;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <strong style="font-size:0.96rem;line-height:1.3;">Enviar Validación de Identidad</strong>
            <button type="button" onclick="window.mmHubToggleModalEnviar(false)" aria-label="Cerrar" style="width:32px;height:32px;border-radius:8px;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.18);color:#fff;font-size:1.1rem;line-height:1;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">×</button>
          </div>
          <form onsubmit="window.mmHubEnviarLinkSubmit(event)" style="padding:18px;display:grid;grid-template-columns:minmax(0,1fr);gap:12px;overflow-y:auto;box-sizing:border-box;">
            <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:12px;padding:11px 13px;display:grid;gap:7px;">
              <div style="font-size:0.8rem;font-weight:800;color:#0f2744;">¿Necesitás enviar PDFs, preguntas o un flujo completo de la Mutual?</div>
              <div style="font-size:0.74rem;color:#334155;line-height:1.4;">Usá <strong>Firmas AMMER + MetaMap</strong> (plantillas PDF, paquetes, campos del asociado, DDJJ UIF, TSA y validación RENAPER/AML sin duplicar).</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" onclick="window.mmHubIrAFirmasAmmer(document.getElementById('mmSendDni')?.value || '', 'legajo_metamap_sdk')" style="height:32px;padding:0 11px;border-radius:8px;border:none;background:#135596;color:#fff;font-weight:700;font-size:0.75rem;cursor:pointer;">Abrir en Firmas AMMER (SDK)</button>
                <button type="button" onclick="window.mmHubIrAFirmasAmmer(document.getElementById('mmSendDni')?.value || '', 'legajo_metamap')" style="height:32px;padding:0 11px;border-radius:8px;border:1px solid #135596;background:#fff;color:#135596;font-weight:700;font-size:0.75rem;cursor:pointer;">Abrir en Firmas AMMER (Headless)</button>
              </div>
            </div>
            <label style="display:grid;grid-template-columns:minmax(0,1fr);gap:4px;font-size:0.82rem;font-weight:700;min-width:0;">
              <span>DNI del Asociado</span>
              <input id="mmSendDni" type="text" required value="${_esc(state.prefillDni)}" placeholder="Ej: 35123382" style="width:100%;max-width:100%;box-sizing:border-box;height:38px;padding:0 11px;border:1px solid #cbd5e1;border-radius:10px;font-size:0.84rem;" />
            </label>
            <label style="display:grid;grid-template-columns:minmax(0,1fr);gap:4px;font-size:0.82rem;font-weight:700;min-width:0;">
              <span>Enlace Rápido de Identidad (sin plantilla PDF externa)</span>
              <select id="mmSendMetodo" style="width:100%;max-width:100%;box-sizing:border-box;height:38px;padding:0 10px;border:1px solid #cbd5e1;border-radius:10px;font-size:0.82rem;background:#fff;">
                <option value="FIRMAS_AMMER_SDK">Firmas AMMER + MetaMap SDK embebido (firmar.html · Garantiza VID + RENAPER)</option>
                <option value="FIRMAS_AMMER_HEADLESS">Firmas AMMER + MetaMap Headless API (firmar.html · 100% cámara AMMER)</option>
                <option value="DOMINIO_PROPIO_SDK">Solo Identidad · Dominio propio MetaMap SDK (validar.html)</option>
                <option value="DIRECT_LINK_METAMAP">Enlace directo MetaMap (signup.getmati.com)</option>
              </select>
            </label>
            <label style="display:grid;grid-template-columns:minmax(0,1fr);gap:4px;font-size:0.82rem;font-weight:700;min-width:0;">
              <span>Flujo MetaMap (Red Unisol)</span>
              <select id="mmSendFlow" style="width:100%;max-width:100%;box-sizing:border-box;height:38px;padding:0 10px;border:1px solid #cbd5e1;border-radius:10px;font-size:0.82rem;background:#fff;">
                <option value="">Automático según perfil (General / Municipales / Sidecreer)</option>
                ${state.flujos.map((f) => `<option value="${_esc(f.clave)}">${_esc(f.nombre)} (${_esc(f.flow_id.slice(0, 8))}…)</option>`).join('')}
              </select>
            </label>
            <label style="display:grid;grid-template-columns:minmax(0,1fr);gap:4px;font-size:0.82rem;font-weight:700;min-width:0;">
              <span>Contexto Operativo</span>
              <select id="mmSendCtx" style="width:100%;max-width:100%;box-sizing:border-box;height:38px;padding:0 10px;border:1px solid #cbd5e1;border-radius:10px;font-size:0.82rem;background:#fff;">
                <option value="ONBOARDING_APP">Onboarding App Mutual Modelo</option>
                <option value="EVALUACION_CUAD">Evaluación CUAD / Municipales</option>
                <option value="SIDECREER">Operación SIDECREER</option>
                <option value="AYUDA_ECONOMICA">Ayuda Económica</option>
                <option value="MANUAL">Validación Manual</option>
              </select>
            </label>
            <label style="display:flex;align-items:center;gap:8px;font-size:0.8rem;cursor:pointer;min-width:0;">
              <input id="mmSendCam" type="checkbox" style="flex-shrink:0;" />
              <span>Re-verificación biométrica rápida (CAM usando <code>identityId</code> previo)</span>
            </label>
            <label style="display:flex;align-items:center;gap:8px;font-size:0.8rem;cursor:pointer;min-width:0;">
              <input id="mmSendWa" type="checkbox" checked style="flex-shrink:0;" />
              <span>Enviar enlace automáticamente por WhatsApp AMMER</span>
            </label>
            <label style="display:grid;grid-template-columns:minmax(0,1fr);gap:4px;font-size:0.78rem;min-width:0;">
              <span>Teléfono alternativo (opcional; si queda vacío usa el de la ficha)</span>
              <input id="mmSendTel" type="text" placeholder="Cod. área + número (sin 0 ni 15)" style="width:100%;max-width:100%;box-sizing:border-box;height:38px;padding:0 11px;border:1px solid #cbd5e1;border-radius:10px;font-size:0.82rem;" />
            </label>
            ${state.ultimoLinkGenerado ? `
              <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:10px 12px;font-size:0.74rem;word-break:break-all;box-sizing:border-box;">
                <strong>Último enlace generado:</strong>
                <div style="margin-top:4px;">${_esc(state.ultimoLinkGenerado)}</div>
                <button type="button" onclick="window.mmHubCopiar('${_esc(state.ultimoLinkGenerado)}', 'Enlace')" style="margin-top:8px;height:30px;padding:0 10px;border-radius:7px;border:1px solid #16a34a;background:#fff;color:#166534;font-weight:700;cursor:pointer;font-size:0.74rem;">Copiar Link</button>
              </div>
            ` : ''}
            <div style="display:flex;justify-content:flex-end;gap:8px;padding-top:6px;flex-wrap:wrap;">
              <button type="button" onclick="window.mmHubToggleModalEnviar(false)" style="height:36px;padding:0 16px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;color:#334155;font-weight:700;font-size:0.82rem;cursor:pointer;">Cerrar</button>
              <button type="submit" style="height:36px;padding:0 18px;border-radius:9px;border:none;background:#135596;color:#fff;font-weight:700;font-size:0.82rem;cursor:pointer;">Generar / Enviar</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function renderModalImportar() {
    if (!state.modalImportarAbierto) return '';
    return `
      <div style="position:fixed;inset:0;z-index:9990;background:rgba(15,39,68,0.58);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto;" onclick="if(event.target===this){window.mmHubToggleModalImportar(false);}">
        <div style="background:#fff;border-radius:18px;max-width:500px;width:100%;max-height:92vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 50px rgba(15,39,68,0.25);box-sizing:border-box;">
          <div style="background:#0f2744;color:#fff;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <strong style="font-size:0.96rem;line-height:1.3;">Importar Verificación desde MetaMap Dashboard</strong>
            <button type="button" onclick="window.mmHubToggleModalImportar(false)" aria-label="Cerrar" style="width:32px;height:32px;border-radius:8px;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.18);color:#fff;font-size:1.1rem;line-height:1;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">×</button>
          </div>
          <form onsubmit="window.mmHubImportarSubmit(event)" style="padding:18px;display:grid;grid-template-columns:minmax(0,1fr);gap:12px;overflow-y:auto;box-sizing:border-box;">
            <p style="font-size:0.78rem;color:#475569;margin:0;line-height:1.45;">Pegá un <strong>Verification ID</strong> del panel de MetaMap para descargar el OCR, evidencia y calcular el Score Híbrido AMMER × MetaMap sin esperar webhook.</p>
            <label style="display:grid;grid-template-columns:minmax(0,1fr);gap:4px;font-size:0.82rem;font-weight:700;min-width:0;">
              <span>Verification ID de MetaMap</span>
              <input id="mmImpVid" type="text" required placeholder="Ej: 67910abc..." style="width:100%;max-width:100%;box-sizing:border-box;height:38px;padding:0 11px;border:1px solid #cbd5e1;border-radius:10px;font-size:0.82rem;" />
            </label>
            <label style="display:grid;grid-template-columns:minmax(0,1fr);gap:4px;font-size:0.82rem;font-weight:700;min-width:0;">
              <span>DNI del Asociado (opcional si ya viene en OCR/metadata)</span>
              <input id="mmImpDni" type="text" value="${_esc(state.prefillDni)}" placeholder="Ej: 35123382" style="width:100%;max-width:100%;box-sizing:border-box;height:38px;padding:0 11px;border:1px solid #cbd5e1;border-radius:10px;font-size:0.82rem;" />
            </label>
            <label style="display:grid;grid-template-columns:minmax(0,1fr);gap:4px;font-size:0.82rem;font-weight:700;min-width:0;">
              <span>Contexto</span>
              <select id="mmImpCtx" style="width:100%;max-width:100%;box-sizing:border-box;height:38px;padding:0 10px;border:1px solid #cbd5e1;border-radius:10px;font-size:0.82rem;background:#fff;">
                <option value="MANUAL">Importado Manual</option>
                <option value="ONBOARDING_APP">Onboarding App</option>
                <option value="EVALUACION_CUAD">Evaluación CUAD</option>
                <option value="SIDECREER">Operación SIDECREER</option>
              </select>
            </label>
            <div style="display:flex;justify-content:flex-end;gap:8px;padding-top:6px;">
              <button type="button" onclick="window.mmHubToggleModalImportar(false)" style="height:36px;padding:0 16px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;color:#334155;font-weight:700;font-size:0.82rem;cursor:pointer;">Cancelar</button>
              <button type="submit" style="height:36px;padding:0 18px;border-radius:9px;border:none;background:#0f2744;color:#fff;font-weight:700;font-size:0.82rem;cursor:pointer;">Importar ahora</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function render() {
    const root = document.getElementById('metamapHubRoot');
    if (!root) return;

    const creds = state.credenciales || {};
    const k = state.kpis || {};
    const flEdit = state.flujoEdit || {};

    root.innerHTML = `
      <div style="display:grid;gap:16px;padding-bottom:32px;">
        <!-- Cabecera institucional v6 -->
        <div class="mm-hub-hero-v6" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h2 style="margin:0;font-family:'Lora',Georgia,serif;font-size:1.25rem;font-weight:600;color:#0F2744;">Legajo Digital Mutual Modelo</h2>
              <span style="padding:2px 9px;border-radius:6px;font-family:'JetBrains Mono',monospace;font-size:0.7rem;font-weight:700;background:${creds.configurado_sdk ? '#ECFDF5' : '#FEF3C7'};color:${creds.configurado_sdk ? '#065F46' : '#B45309'};border:1px solid ${creds.configurado_sdk ? '#A7F3D0' : '#FDE68A'};">${creds.configurado_sdk ? 'SDK Activo' : 'Falta Client ID'}</span>
              <span style="padding:2px 9px;border-radius:6px;font-family:'JetBrains Mono',monospace;font-size:0.7rem;font-weight:700;background:#E8F1FA;color:#135596;border:1px solid #C8DDF2;">${creds.configurado_api ? 'API OAuth2 Lista' : 'Sin Client Secret'}</span>
              <span style="padding:2px 9px;border-radius:6px;font-family:'JetBrains Mono',monospace;font-size:0.7rem;font-weight:700;background:#FAF8F5;color:#475569;border:1px solid #DDD8CE;">${creds.configurado_webhook ? 'Webhook HMAC OK' : 'Polling Activo'}</span>
            </div>
            <p style="margin:4px 0 0;font-size:0.82rem;color:#64748B;">Gestión integral de validaciones MetaMap (Legajo Digital, Municipales y Sidecreer), Checks AML/Riesgo y Score Híbrido.</p>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button type="button" class="mm-hub-btn-primary" onclick="window.mmHubToggleModalEnviar(true)" style="padding:8px 14px;font-size:0.8rem;cursor:pointer;">Enviar Verificación / WA</button>
            <button type="button" class="v6-btn-normal" onclick="window.mmHubToggleModalImportar(true)" style="padding:8px 14px;font-size:0.8rem;cursor:pointer;">Importar ID</button>
            <button type="button" class="v6-btn-normal" onclick="window.mmHubSyncPendientes()" style="padding:8px 14px;font-size:0.8rem;cursor:pointer;">Sincronizar Pendientes</button>
          </div>
        </div>

        <!-- KPIs Ledger Unificado v6 -->
        <div class="mm-hub-kpi-ledger">
          <div class="mm-hub-kpi-cell">
            <div style="font-family:'JetBrains Mono',monospace;font-size:0.68rem;font-weight:700;color:#64748B;text-transform:uppercase;">Total Verificaciones</div>
            <div class="tabular-nums" style="font-family:'JetBrains Mono',monospace;font-size:1.45rem;font-weight:700;color:#0F2744;margin-top:3px;">${k.total ?? 0}</div>
          </div>
          <div class="mm-hub-kpi-cell">
            <div style="font-family:'JetBrains Mono',monospace;font-size:0.68rem;font-weight:700;color:#64748B;text-transform:uppercase;">Verificados</div>
            <div class="tabular-nums" style="font-family:'JetBrains Mono',monospace;font-size:1.45rem;font-weight:700;color:#0F2744;margin-top:3px;">${k.verificados ?? 0} <span style="font-size:0.76rem;font-weight:600;color:#065F46;">(${k.tasa_aprobacion_pct ?? 0}%)</span></div>
          </div>
          <div class="mm-hub-kpi-cell">
            <div style="font-family:'JetBrains Mono',monospace;font-size:0.68rem;font-weight:700;color:#64748B;text-transform:uppercase;">En Revisión</div>
            <div class="tabular-nums" style="font-family:'JetBrains Mono',monospace;font-size:1.45rem;font-weight:700;color:#0F2744;margin-top:3px;">${k.en_revision ?? 0}</div>
          </div>
          <div class="mm-hub-kpi-cell">
            <div style="font-family:'JetBrains Mono',monospace;font-size:0.68rem;font-weight:700;color:#64748B;text-transform:uppercase;">Discrepancias / AML</div>
            <div class="tabular-nums" style="font-family:'JetBrains Mono',monospace;font-size:1.45rem;font-weight:700;color:#0F2744;margin-top:3px;">${k.con_discrepancias ?? 0} / ${k.aml_hits ?? 0}</div>
          </div>
          <div class="mm-hub-kpi-cell">
            <div style="font-family:'JetBrains Mono',monospace;font-size:0.68rem;font-weight:700;color:#64748B;text-transform:uppercase;">Score Híbrido Prom.</div>
            <div class="tabular-nums" style="font-family:'JetBrains Mono',monospace;font-size:1.45rem;font-weight:700;color:#0F2744;margin-top:3px;">${k.score_hibrido_promedio != null ? k.score_hibrido_promedio + '/100' : '—'}</div>
          </div>
        </div>

        <!-- Embudo de Conversión MetaMap × Firmas AMMER -->
        ${_renderFunnelStrip(state.funnel)}

        <!-- Tabs Internas -->
        <div style="display:flex;flex-wrap:wrap;gap:6px;border-bottom:1px solid #E5DFD3;padding-bottom:10px;">
          <button type="button" onclick="window.mmHubSetTab('bandeja')" class="asoc360-tab ${state.tab === 'bandeja' ? 'active' : ''}">Bandeja de Verificaciones (${state.verificaciones.length})</button>
          <button type="button" onclick="window.mmHubSetTab('standalone')" class="asoc360-tab ${state.tab === 'standalone' ? 'active' : ''}">Checks AML / Riesgo y Watchlist (${state.checks.length})</button>
          <button type="button" onclick="window.mmHubSetTab('flujos')" class="asoc360-tab ${state.tab === 'flujos' ? 'active' : ''}">Flujos y Diagnóstico (${state.flujos.length})</button>
        </div>

        ${state.tab === 'bandeja' ? `
          <!-- Filtros de Bandeja -->
          <div style="background:#FFFFFF;border:1px solid #DDD8CE;border-radius:10px;padding:12px 14px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;">
            <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
              ${['TODOS', 'EN_REVISION', 'VERIFICADO', 'EN_PROCESO', 'INICIADO', 'RECHAZADO', 'EXPIRADO'].map((st) => `
                <button type="button" onclick="window.mmHubSetFiltro('${st}')" style="padding:5px 10px;border-radius:8px;font-size:0.74rem;font-weight:700;cursor:pointer;border:1px solid ${state.filtroEstado === st ? '#135596' : '#DDD8CE'};background:${state.filtroEstado === st ? '#E8F1FA' : '#FFFFFF'};color:${state.filtroEstado === st ? '#135596' : '#475569'};">${st.replace(/_/g, ' ')}</button>
              `).join('')}
              <label style="display:inline-flex;align-items:center;gap:5px;font-size:0.76rem;font-weight:700;color:#991B1B;margin-left:6px;cursor:pointer;">
                <input type="checkbox" ${state.filtroSoloDiscrepancias ? 'checked' : ''} onchange="window.mmHubToggleDiscrepancias(this.checked)" /> Solo con discrepancias
              </label>
            </div>
            <div style="display:flex;gap:6px;align-items:center;">
              <input id="mmHubSearchInput" type="search" value="${_esc(state.busqueda)}" placeholder="Buscar DNI, nombre o VID..." onkeydown="if(event.key==='Enter') window.mmHubBuscar()" style="padding:6px 10px;border-radius:10px;border:1px solid #DDD8CE;font-size:0.8rem;min-width:210px;" />
              <button type="button" class="mm-hub-btn-primary" onclick="window.mmHubBuscar()" style="padding:6px 14px;font-size:0.78rem;cursor:pointer;">Buscar</button>
            </div>
          </div>

          <!-- Tabla de Verificaciones -->
          <div style="background:#fff;border:1px solid #e5dfd3;border-radius:14px;overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.8rem;">
              <thead>
                <tr style="background:#faf8f5;border-bottom:1px solid #e5dfd3;text-align:left;color:#475569;font-size:0.74rem;">
                  <th style="padding:10px 12px;">Asociado / DNI</th>
                  <th style="padding:10px 12px;">Flujo / Contexto</th>
                  <th style="padding:10px 12px;">Estado</th>
                  <th style="padding:10px 12px;">Facematch</th>
                  <th style="padding:10px 12px;">Score Híbrido</th>
                  <th style="padding:10px 12px;">Actualizado</th>
                  <th style="padding:10px 12px;text-align:right;">Acciones</th>
                </tr>
              </thead>
              <tbody>
                ${state.loading ? '<tr><td colspan="7" style="padding:26px;text-align:center;color:#64748b;">Cargando verificaciones...</td></tr>'
                  : state.verificaciones.length === 0 ? '<tr><td colspan="7" style="padding:28px;text-align:center;color:#64748b;">No hay verificaciones para los filtros seleccionados. Usá <strong>«Enviar Verificación / WA»</strong> o <strong>«Importar ID»</strong>.</td></tr>'
                  : state.verificaciones.map((v) => `
                    <tr style="border-bottom:1px solid #f1ede5;">
                      <td style="padding:10px 12px;">
                        <div style="font-weight:800;color:#0f2744;">${_esc(v.apellido_nombre)}</div>
                        <div class="tabular-nums" style="font-size:0.73rem;color:#64748b;">DNI ${_esc(v.dni || '—')} ${v.verification_id ? `· VID ${_esc(v.verification_id.slice(0, 10))}…` : ''}</div>
                        ${v.discrepancias_count > 0 ? `<span style="display:inline-block;margin-top:3px;padding:1px 7px;border-radius:999px;font-size:0.68rem;font-weight:800;background:#fee2e2;color:#991b1b;">${v.discrepancias_count} discrepancia(s) OCR</span>` : ''}
                      </td>
                      <td style="padding:10px 12px;">
                        <div style="font-weight:700;color:#135596;">${_esc(v.flow_nombre)}</div>
                        <div style="font-size:0.72rem;color:#64748b;">${_esc(v.contexto)} · ${_esc(v.modo_lanzamiento)}</div>
                      </td>
                      <td style="padding:10px 12px;">${_badgeEstado(v.estado)}</td>
                      <td class="tabular-nums" style="padding:10px 12px;font-weight:800;color:#0f2744;">${v.facematch_score != null ? _esc(v.facematch_score) + '%' : '—'}</td>
                      <td style="padding:10px 12px;">${_badgeScore(v.score_hibrido, v.nivel_riesgo_hibrido)}</td>
                      <td class="tabular-nums" style="padding:10px 12px;font-size:0.74rem;color:#475569;">${_fmtFecha(v.updated_at)}</td>
                      <td style="padding:10px 12px;text-align:right;white-space:nowrap;">
                        <button type="button" onclick="window.mmHubAbrirInspector('${_esc(v.id)}')" style="padding:5px 10px;border-radius:8px;border:none;background:#0f2744;color:#fff;font-size:0.74rem;font-weight:800;cursor:pointer;">Inspeccionar 360°</button>
                        ${v.verification_id ? `<button type="button" onclick="window.mmHubSyncUno('${_esc(v.id)}')" title="Sincronizar con MetaMap API" style="padding:5px 8px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;font-size:0.74rem;cursor:pointer;margin-left:4px;">→</button>` : ''}
                      </td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        ` : ''}

        ${state.tab === 'standalone' ? `
          <!-- Consola de Consulta Interna Directa (Sin Link al Asociado) -->
          <form onsubmit="window.mmHubConsultaDirectaSubmit(event)" style="background:#fff;border:1px solid #C8DDF2;border-radius:16px;padding:16px;display:grid;gap:11px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
              <div>
                <strong style="color:#0f2744;font-size:0.98rem;">Consulta Interna Directa de Licencias MetaMap (Sin Link al Asociado)</strong>
                <p style="margin:3px 0 0;font-size:0.76rem;color:#475569;line-height:1.45;">
                  Aprovechá las licencias de MetaMap para gestiones internas (ventanilla, créditos, auditoría):<br/>
                  • <strong>Solo DNI / Nombre:</strong> corre <em>ComplyAdvantage AML/PEP/Sanciones</em> y <em>Boletín Oficial ER</em>.<br/>
                  • <strong>Adjuntando foto del DNI (o reutilizando fotos previas de Firmas AMMER):</strong> dispara además <em>RENAPER</em>, <em>AFIP (según flow)</em>, <em>Antifraude/Alteración DNI</em>, <em>OCR</em> y <em>FaceMatch/Duplicado</em> (si incluís selfie), guardando las fotos y generando su <strong>Inspector 360°</strong>.
                </p>
              </div>
              <span style="padding:3px 9px;border-radius:999px;background:#E8F1FA;color:#135596;font-size:0.7rem;font-weight:800;white-space:nowrap;">Sin fricción · 100% Interno</span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;">
              <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                <span>DNI (autocompleta Ficha AMMER)</span>
                <input id="mmCdDni" type="text" required value="${_esc(state.prefillDni)}" placeholder="Ej: 35123382" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;" />
              </label>
              <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                <span>Apellido y Nombre (opcional si está en Ficha)</span>
                <input id="mmCdNombre" type="text" placeholder="Ej: PEREZ JUAN" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;" />
              </label>
              <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                <span>Flujo MetaMap (RENAPER / AFIP)</span>
                <select id="mmCdFlow" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;background:#fff;">
                  <option value="">Automático según perfil</option>
                  ${state.flujos.map((f) => `<option value="${_esc(f.clave)}">${_esc(f.nombre)}</option>`).join('')}
                </select>
              </label>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;background:#faf8f5;border:1px dashed #cbd5e1;border-radius:10px;padding:10px;">
              <label style="display:grid;gap:3px;font-size:0.75rem;font-weight:700;color:#0f2744;">
                <span>Foto DNI Frente (activa RENAPER + Antifraude)</span>
                <input id="mmCdFileFrente" type="file" accept="image/*" style="font-size:0.72rem;" />
              </label>
              <label style="display:grid;gap:3px;font-size:0.75rem;font-weight:700;color:#0f2744;">
                <span>Foto DNI Dorso (opcional)</span>
                <input id="mmCdFileDorso" type="file" accept="image/*" style="font-size:0.72rem;" />
              </label>
              <label style="display:grid;gap:3px;font-size:0.75rem;font-weight:700;color:#0f2744;">
                <span>Foto Selfie (opcional · FaceMatch/Duplicado)</span>
                <input id="mmCdFileSelfie" type="file" accept="image/*" style="font-size:0.72rem;" />
              </label>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:14px;font-size:0.76rem;color:#334155;">
              <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-weight:700;color:#0f2744;"><input id="mmCdUsarPrevias" type="checkbox" checked /> Reutilizar fotos previas de Firmas AMMER si no adjunto nuevas</label>
              <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;"><input id="mmCdAml" type="checkbox" checked /> AML / PEP (ComplyAdvantage)</label>
            </div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <button type="submit" ${state.consultaDirectaLoading ? 'disabled' : ''} style="padding:9px 16px;border-radius:10px;border:none;background:#0f2744;color:#fff;font-weight:800;font-size:0.82rem;cursor:pointer;">${state.consultaDirectaLoading ? 'Consultando licencias MetaMap...' : 'Ejecutar Validación Interna Ahora'}</button>
              <span style="font-size:0.72rem;color:#64748b;">No envía WhatsApp ni link al asociado.</span>
            </div>
            ${state.consultaDirectaRes ? (() => {
              const r = state.consultaDirectaRes;
              const bol = r.boletin_er || {};
              const listas = Array.isArray(r.listas_validacion) ? r.listas_validacion : [];
              return `<div style="background:${r.error && !r.verification_id && !listas.length ? '#fef2f2;border:1px solid #fecaca' : '#f8fafc;border:1px solid #cbd5e1'};border-radius:12px;padding:12px;display:grid;gap:8px;font-size:0.76rem;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                  <div>
                    <strong style="color:#0f2744;">Resultado Consulta Interna · DNI ${_esc(r.dni || '—')} ${_esc(r.nombre || '')}</strong>
                    <div style="font-size:0.72rem;color:#475569;margin-top:2px;">Modo: <code>${_esc(r.modo_ejecutado || '—')}</code> · Fotos: <code>${_esc(r.origen_fotos || 'NINGUNA')}</code>${r.verification_id ? ` · VID: <code>${_esc(r.verification_id)}</code>` : ''}</div>
                  </div>
                  ${r.verificacion_id ? `<button type="button" onclick="window.mmHubAbrirInspector('${_esc(r.verificacion_id)}')" style="padding:6px 12px;border-radius:8px;border:none;background:#135596;color:#fff;font-weight:800;font-size:0.74rem;cursor:pointer;">Abrir en Inspector 360°</button>` : ''}
                </div>
                ${r.error ? `<div style="color:#991b1b;background:#fee2e2;padding:6px 9px;border-radius:8px;"><strong>Aviso API:</strong> ${_esc(r.error)}</div>` : ''}
                <div style="color:#334155;"><strong>Boletín Oficial ER:</strong> ${bol.tiene_alerta_critica ? '<span style="color:#b91c1c;font-weight:800;">ALERTA CRÍTICA</span>' : (bol.consultado ? '<span style="color:#166534;font-weight:700;">Sin alertas</span>' : 'No consultado')}</div>
                ${listas.length > 0 ? `
                  <div style="display:grid;gap:4px;max-height:190px;overflow-y:auto;">
                    ${listas.map((it) => {
                      const estL = String(it.estado || 'OK').toUpperCase();
                      const isAl = estL.includes('ALERTA') || estL.includes('OBSERVAD') || estL.includes('RECHAZ');
                      const isOk = estL.includes('LIMPIO') || estL.includes('APROBADO') || estL === 'OK';
                      return `<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 8px;background:#fff;border:1px solid #e5dfd3;border-radius:7px;">
                        <span><strong>${_esc(it.nombre || it.clave)}</strong>${it.detalle ? ` <span style="color:#64748b;">— ${_esc(it.detalle)}</span>` : ''}</span>
                        <span style="font-weight:800;color:${isAl ? '#991b1b' : (isOk ? '#166534' : '#64748b')};white-space:nowrap;">${_esc(estL)}</span>
                      </div>`;
                    }).join('')}
                  </div>
                ` : ''}
                ${r.nota_licencias ? `<div style="font-size:0.72rem;color:#475569;border-top:1px dashed #cbd5e1;padding-top:6px;">${_esc(r.nota_licencias)}</div>` : ''}
              </div>`;
            })() : ''}
          </form>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:16px;">
            <!-- Consola Standalone Checks -->
            <form onsubmit="window.mmHubEjecutarStandalone(event)" style="background:#fff;border:1px solid #e5dfd3;border-radius:16px;padding:16px;display:grid;gap:10px;">
              <strong style="color:#0f2744;font-size:0.95rem;">Ejecutar Check Standalone Individual (AML / Email / Teléfono)</strong>
              <p style="margin:0;font-size:0.76rem;color:#64748b;">Consultá listas globales AML/PEP (ComplyAdvantage +1.200 listas), Email Risk o Phone Risk directamente por API MetaMap.</p>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                  <span>Tipo de Check</span>
                  <select id="mmStTipo" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;">
                    <option value="COMPLY_ADVANTAGE">AML / PEP (ComplyAdvantage)</option>
                    <option value="EMAIL_RISK">Email Risk</option>
                    <option value="PHONE_RISK">Phone Risk</option>
                  </select>
                </label>
                <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                  <span>Entidad</span>
                  <select id="mmStEntidad" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;">
                    <option value="person">Persona (Asociado)</option>
                    <option value="company">Empresa (Comercio Adherido)</option>
                  </select>
                </label>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                  <span>DNI (opcional, autocompleta ficha)</span>
                  <input id="mmStDni" type="text" value="${_esc(state.prefillDni)}" placeholder="Ej: 35123382" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;" />
                </label>
                <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                  <span>Nombre / Razón Social</span>
                  <input id="mmStNombre" type="text" placeholder="Ingresá apellido y nombre" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;" />
                </label>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                  <span>Email (para Email Risk)</span>
                  <input id="mmStEmail" type="email" placeholder="socio@mail.com" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;" />
                </label>
                <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                  <span>Teléfono (para Phone Risk)</span>
                  <input id="mmStTel" type="text" placeholder="549 + área + número" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;" />
                </label>
              </div>
              <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.78rem;cursor:pointer;">
                <input id="mmStMonitor" type="checkbox" /> Activar monitoreo continuo AML (alerta por webhook si aparece en listas)
              </label>
              <button type="submit" style="padding:9px 14px;border-radius:10px;border:none;background:#135596;color:#fff;font-weight:800;font-size:0.82rem;cursor:pointer;">Ejecutar Check en MetaMap</button>
            </form>

            <!-- Custom Watchlist AMMER -> MetaMap -->
            <form onsubmit="window.mmHubSyncWatchlist(event)" style="background:#fff;border:1px solid #e5dfd3;border-radius:16px;padding:16px;display:grid;gap:10px;align-content:start;">
              <strong style="color:#0f2744;font-size:0.95rem;">Sincronizar Custom Watchlist Propia AMMER → MetaMap</strong>
              <p style="margin:0;font-size:0.76rem;color:#64748b;">Exporta en formato CSV oficial los DNI bloqueados/alertados de AMMER para que MetaMap marque automáticamente cualquier intento de fraude futuro.</p>
              <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                <span>Watchlist ID (MetaMap Dashboard)</span>
                <input id="mmWlId" type="text" placeholder="Ej: 10" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;" />
              </label>
              <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.78rem;cursor:pointer;"><input id="mmWlBloq" type="checkbox" checked /> Incluir asociados en estado <strong>BLOQUEADO</strong></label>
              <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.78rem;cursor:pointer;"><input id="mmWlMor" type="checkbox" /> Incluir asociados con deuda (<code>ADEUDA_CONSUMOS</code>)</label>
              <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                <span>DNIs adicionales (separados por coma o espacio)</span>
                <input id="mmWlExtras" type="text" placeholder="Ingresá DNIs separados por coma" style="padding:7px 9px;border:1px solid #DDD8CE;border-radius:9px;" />
              </label>
              <button type="submit" ${_esAdmin() ? '' : 'disabled'} style="padding:9px 14px;border-radius:10px;border:none;background:#0f2744;color:#fff;font-weight:800;font-size:0.82rem;cursor:pointer;${_esAdmin() ? '' : 'opacity:0.5;'}">Subir Watchlist CSV a MetaMap</button>
            </form>
          </div>

          <!-- Historial de Checks -->
          <div style="background:#fff;border:1px solid #e5dfd3;border-radius:14px;overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.78rem;">
              <thead>
                <tr style="background:#faf8f5;border-bottom:1px solid #e5dfd3;text-align:left;color:#475569;">
                  <th style="padding:9px 12px;">Fecha</th>
                  <th style="padding:9px 12px;">Tipo</th>
                  <th style="padding:9px 12px;">Objetivo / DNI</th>
                  <th style="padding:9px 12px;">Resultado</th>
                  <th style="padding:9px 12px;">Ejecutado por</th>
                </tr>
              </thead>
              <tbody>
                ${state.checks.length === 0 ? '<tr><td colspan="5" style="padding:20px;text-align:center;color:#64748b;">Todavía no hay checks standalone registrados.</td></tr>'
                  : state.checks.map((c) => `
                    <tr style="border-bottom:1px solid #f1ede5;">
                      <td class="tabular-nums" style="padding:8px 12px;">${_fmtFecha(c.created_at)}</td>
                      <td style="padding:8px 12px;font-weight:800;color:#0f2744;">${_esc(c.tipo_check)}</td>
                      <td style="padding:8px 12px;">${_esc(c.objetivo || c.entidad_nombre || '—')} ${c.dni ? `<span class="tabular-nums" style="color:#64748b;">(DNI ${_esc(c.dni)})</span>` : ''}</td>
                      <td style="padding:8px 12px;font-weight:700;color:${c.tiene_hits || c.estado === 'ERROR' ? '#b91c1c' : '#166534'};">${_esc(c.resumen_texto || c.estado)}</td>
                      <td style="padding:8px 12px;color:#475569;">${_esc(c.ejecutado_por || '—')}</td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        ` : ''}

        ${state.tab === 'flujos' ? `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(350px,1fr));gap:16px;">
            <!-- Diagnóstico OAuth y Webhooks -->
            <div style="background:#fff;border:1px solid #e5dfd3;border-radius:16px;padding:16px;display:grid;gap:10px;align-content:start;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="color:#0f2744;font-size:0.95rem;">Diagnóstico de Conexión MetaMap API</strong>
                <button type="button" onclick="window.mmHubProbarOAuth()" style="padding:6px 12px;border-radius:9px;border:none;background:#135596;color:#fff;font-weight:800;font-size:0.76rem;cursor:pointer;">Probar OAuth2</button>
              </div>
              <div style="font-size:0.78rem;display:grid;gap:5px;color:#334155;">
                <div><strong>API Base:</strong> <code>${_esc(creds.api_base || 'https://api.prod.metamap.com')}</code></div>
                <div><strong>Client ID:</strong> <code>${_esc(creds.client_id_preview || 'No configurado')}</code></div>
                <div><strong>Webhook URL:</strong> <code>${_esc(creds.webhook_url_sugerida || '')}</code> <button type="button" onclick="window.mmHubCopiar('${_esc(creds.webhook_url_sugerida || '')}', 'Webhook URL')" style="margin-left:4px;padding:2px 6px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-size:0.7rem;">Copiar</button></div>
                <div><strong>PDF Callback URL:</strong> <code>${_esc(creds.pdf_callback_url_sugerida || '')}</code></div>
              </div>
              ${state.oauthDiag ? `
                <div style="padding:9px 11px;border-radius:10px;font-size:0.78rem;font-weight:700;background:${state.oauthDiag.loading ? '#f1f5f9;color:#334155' : (state.oauthDiag.ok ? '#dcfce7;color:#166534' : '#fee2e2;color:#991b1b')};">
                  ${state.oauthDiag.loading ? 'Probando autenticación OAuth2...' : (state.oauthDiag.ok ? `${state.oauthDiag.mensaje} (${state.oauthDiag.latency_ms} ms)` : `Error: ${_esc(state.oauthDiag.error)}`)}
                </div>
              ` : ''}

              <strong style="color:#0f2744;font-size:0.84rem;margin-top:6px;">Últimos Webhooks Recibidos (${state.webhookLogs.length})</strong>
              <div style="max-height:190px;overflow-y:auto;border:1px solid #f1ede5;border-radius:10px;padding:6px 8px;font-size:0.74rem;">
                ${state.webhookLogs.length === 0 ? '<span style="color:#64748b;">Aún no se recibieron webhooks (podés usar «Sincronizar Pendientes» e «Importar ID» mientras Red Unisol activa el webhook).</span>'
                  : state.webhookLogs.map((w) => `
                    <div style="padding:4px 0;border-bottom:1px dashed #f1ede5;display:flex;justify-content:space-between;gap:8px;">
                      <span><strong>${_esc(w.event_name || 'evento')}</strong> · DNI ${_esc(w.dni || '—')} · ${_esc(w.resumen || w.status_raw || '')}</span>
                      <span class="tabular-nums" style="color:#64748b;">${_fmtFecha(w.created_at)}</span>
                    </div>
                  `).join('')}
              </div>
            </div>

            <!-- Editor de Flujo + Toggles de Merits -->
            <form onsubmit="window.mmHubGuardarFlujo(event)" style="background:#fff;border:1px solid #e5dfd3;border-radius:16px;padding:16px;display:grid;gap:10px;">
              <strong style="color:#0f2744;font-size:0.95rem;">${flEdit.clave ? `Editar Flujo: ${_esc(flEdit.nombre)}` : 'Agregar / Actualizar Flujo MetaMap'}</strong>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                  <span>Clave Interna</span>
                  <input id="mmFlClave" type="text" required value="${_esc(flEdit.clave || '')}" placeholder="LEGAJO_DIGITAL_AMMER" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;" />
                </label>
                <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                  <span>Nombre Visible</span>
                  <input id="mmFlNombre" type="text" required value="${_esc(flEdit.nombre || '')}" placeholder="Legajo Digital Ammer" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;" />
                </label>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                  <span>MetaMap Flow ID <span style="font-weight:500;color:#64748b;">(Panel MetaMap → Integrate)</span></span>
                  <input id="mmFlFlowId" type="text" required value="${_esc(flEdit.flow_id || '')}" placeholder="6453f810e71757001c75789f" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;" />
                </label>
                <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                  <span>Segmento Auto-Selección</span>
                  <select id="mmFlSeg" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;">
                    ${['GENERAL', 'MUNICIPALES', 'SIDECREER', 'REVERIFICACION_CAM', 'COMERCIO_KYB'].map((s) => `<option value="${s}" ${flEdit.segmento === s ? 'selected' : ''}>${s}</option>`).join('')}
                  </select>
                </label>
              </div>
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;padding:7px 10px;font-size:0.73rem;">
                <span style="font-weight:800;color:#475569;">Autocompletar Flow ID Red Unisol:</span>
                <button type="button" onclick="window.mmHubAplicarPresetFlowId('6453f810e71757001c75789f','LEGAJO_DIGITAL_AMMER','Legajo Digital Ammer','GENERAL')" style="padding:3px 9px;border-radius:999px;border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;font-weight:700;cursor:pointer;font-size:0.72rem;">General (AMMER)</button>
                <button type="button" onclick="window.mmHubAplicarPresetFlowId('673253e361b875001c2ddfa5','LEGAJO_MUNICIPALES','Legajo AMMER Municipales','MUNICIPALES')" style="padding:3px 9px;border-radius:999px;border:1px solid #fde68a;background:#fffbeb;color:#92400e;font-weight:700;cursor:pointer;font-size:0.72rem;">Municipales / CUAD</button>
                <button type="button" onclick="window.mmHubAplicarPresetFlowId('6790425a9a7359001ce54fc9','LEGAJO_SIDECREER','Legajo AMMER Sidecreer','SIDECREER')" style="padding:3px 9px;border-radius:999px;border:1px solid #bbf7d0;background:#f0fdf4;color:#166534;font-weight:700;cursor:pointer;font-size:0.72rem;">Sidecreer</button>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                  <span>Modo de Lanzamiento</span>
                  <select id="mmFlModo" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;">
                    <option value="WEB_SDK" ${flEdit.modo_lanzamiento === 'WEB_SDK' ? 'selected' : ''}>Web SDK Embebido</option>
                    <option value="DIRECT_LINK" ${flEdit.modo_lanzamiento === 'DIRECT_LINK' ? 'selected' : ''}>Direct Link (Pestaña / WhatsApp)</option>
                    <option value="HIBRIDO_AMMER" ${flEdit.modo_lanzamiento === 'HIBRIDO_AMMER' ? 'selected' : ''}>Híbrido (MetaMap + Firma AMMER TSA)</option>
                  </select>
                </label>
                <label style="display:grid;gap:3px;font-size:0.78rem;font-weight:700;">
                  <span>Descripción</span>
                  <input id="mmFlDesc" type="text" value="${_esc(flEdit.descripcion || '')}" style="padding:7px 9px;border:1px solid #cbd5e1;border-radius:9px;" />
                </label>
              </div>
              <div style="display:flex;gap:14px;font-size:0.78rem;">
                <label><input id="mmFlAuto" type="checkbox" ${flEdit.auto_aprobar_verified !== false ? 'checked' : ''} /> Auto-aprobar si Verified</label>
                <label><input id="mmFlDef" type="checkbox" ${flEdit.es_defecto ? 'checked' : ''} /> Flujo por defecto</label>
              </div>
              <div style="border-top:1px solid #f1ede5;padding-top:8px;">
                <div style="font-size:0.75rem;font-weight:800;color:#475569;margin-bottom:6px;">Merits habilitados en tu plan para este flujo:</div>
                <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:5px;font-size:0.74rem;">
                  ${MERIT_LABELS.map(([kM, lbl]) => {
                    const checked = Boolean((flEdit.merits_habilitados_json || {})[kM]);
                    return `<label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;"><input type="checkbox" id="mmFlMerit_${kM}" ${checked ? 'checked' : ''} /> ${_esc(lbl)}</label>`;
                  }).join('')}
                </div>
              </div>
              <button type="submit" ${_esAdmin() ? '' : 'disabled'} style="padding:9px 14px;border-radius:10px;border:none;background:#0f2744;color:#fff;font-weight:800;font-size:0.82rem;cursor:pointer;${_esAdmin() ? '' : 'opacity:0.5;'}">Guardar Flujo</button>
            </form>
          </div>

          <!-- Tabla de Flujos Activos -->
          <div style="background:#fff;border:1px solid #e5dfd3;border-radius:14px;overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.79rem;">
              <thead>
                <tr style="background:#faf8f5;border-bottom:1px solid #e5dfd3;text-align:left;color:#475569;">
                  <th style="padding:9px 12px;">Flujo</th>
                  <th style="padding:9px 12px;">Flow ID</th>
                  <th style="padding:9px 12px;">Segmento</th>
                  <th style="padding:9px 12px;">Modo</th>
                  <th style="padding:9px 12px;text-align:right;">Acción</th>
                </tr>
              </thead>
              <tbody>
                ${state.flujos.map((f) => `
                  <tr style="border-bottom:1px solid #f1ede5;">
                    <td style="padding:9px 12px;"><strong>${_esc(f.nombre)}</strong> ${f.es_defecto ? '<span style="padding:1px 6px;border-radius:999px;background:#dbeafe;color:#1e40af;font-size:0.68rem;font-weight:800;">Default</span>' : ''}<div style="font-size:0.72rem;color:#64748b;">${_esc(f.descripcion || '')}</div></td>
                    <td style="padding:9px 12px;"><code>${_esc(f.flow_id)}</code></td>
                    <td style="padding:9px 12px;font-weight:700;">${_esc(f.segmento)}</td>
                    <td style="padding:9px 12px;">${_esc(f.modo_lanzamiento)}</td>
                    <td style="padding:9px 12px;text-align:right;"><button type="button" onclick="window.mmHubEditarFlujo('${_esc(f.clave)}')" style="padding:4px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;font-weight:700;cursor:pointer;font-size:0.74rem;">Editar / Merits</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : ''}
      </div>
      ${renderInspectorModal()}
      ${renderModalEnviar()}
      ${renderModalImportar()}
    `;
  }

  function initMetamapHubBackoffice(opts) {
    if (opts && opts.dni) {
      state.prefillDni = String(opts.dni);
      state.busqueda = String(opts.dni);
    }
    if (opts && opts.tab) {
      state.tab = opts.tab;
    }
    cargarTodo();
  }

  function abrirCentroMetamapConDni(dni, tab = 'bandeja') {
    state.prefillDni = String(dni || '');
    state.busqueda = String(dni || '');
    state.tab = tab;
    if (typeof global.cambiarVistaPrincipal === 'function') {
      global.cambiarVistaPrincipal('metamap-hub');
    }
    setTimeout(() => cargarTodo(), 120);
  }

  // Exports globales para handlers inline y puentes desde Mutual Modelo APP / Ficha 360°
  global.initMetamapHubBackoffice = initMetamapHubBackoffice;
  global.abrirCentroMetamapConDni = abrirCentroMetamapConDni;
  global.mmHubSetTab = (t) => { state.tab = t; render(); };
  global.mmHubSetFiltro = (f) => { state.filtroEstado = f; cargarTodo(); };
  global.mmHubToggleDiscrepancias = (v) => { state.filtroSoloDiscrepancias = Boolean(v); cargarTodo(); };
  global.mmHubBuscar = () => {
    state.busqueda = (document.getElementById('mmHubSearchInput')?.value || '').trim();
    cargarTodo();
  };
  global.mmHubProbarOAuth = probarOAuth;
  global.mmHubSyncPendientes = sincronizarPendientes;
  global.mmHubSyncUno = sincronizarUno;
  global.mmHubVincularYSincronizar = async (ev, id) => {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    const inp = document.getElementById('mmHubVincularVidInput');
    const vid = String((inp && inp.value) || '').trim();
    if (!vid) {
      _toast('Pegá el Verification ID de MetaMap antes de vincular.');
      return;
    }
    try {
      const out = await _api(`/api/metamap-hub/verificaciones/${encodeURIComponent(id)}/sincronizar`, {
        method: 'POST',
        body: JSON.stringify({ verification_id: vid }),
      });
      _toast(`VID vinculado y sincronizado · Estado: ${out.estado} · Score ${out.score_hibrido ?? '—'}`);
      await cargarTodo();
      const targetId = (out.verificacion && out.verificacion.id) || id;
      await abrirInspector(targetId);
    } catch (err) {
      _toast('Error vinculando: ' + (err.message || 'No se pudo vincular el Verification ID'));
    }
  };
  global.mmHubAbrirInspector = abrirInspector;
  global.mmHubCerrarInspector = cerrarInspector;
  global.mmHubTomarDecision = tomarDecision;
  global.mmHubAplicarOcr = aplicarOcrAFicha;
  global.mmHubSolicitarPdf = solicitarPdf;
  global.mmHubDescargarExpediente = descargarExpedientePdf;
  global.mmHubValidarFirma = validarFirmaInspector;
  global.mmHubEjecutarMetamapDesdeFirma = ejecutarMetamapDesdeFirmaInspector;
  global.mmHubConsultaDirectaSubmit = ejecutarConsultaDirectaForm;
  global.mmHubIrAFirmasAmmer = async (dni, presetId) => {
    state.modalEnviarAbierto = false;
    cerrarInspector();
    if (typeof global.ensureLazyModuleReady === 'function') {
      await global.ensureLazyModuleReady('firmasAmmer').catch(() => {});
    }
    if (typeof global.abrirFirmasAmmerConDniYMetamap === 'function') {
      global.abrirFirmasAmmerConDniYMetamap(dni || '', presetId || 'legajo_metamap_sdk');
    } else if (typeof global.cambiarVistaPrincipal === 'function') {
      global.cambiarVistaPrincipal('firmas');
    }
  };
  global.mmHubReenviarWaRapido = reenviarWhatsAppContextual;
  global.mmHubToggleModalEnviar = (v) => { state.modalEnviarAbierto = Boolean(v); render(); };
  global.mmHubToggleModalImportar = (v) => { state.modalImportarAbierto = Boolean(v); render(); };
  global.mmHubEnviarLinkSubmit = enviarLinkForm;
  global.mmHubImportarSubmit = importarVerificationForm;
  global.mmHubEjecutarStandalone = ejecutarStandaloneForm;
  global.mmHubSyncWatchlist = sincronizarWatchlistForm;
  global.mmHubGuardarFlujo = guardarFlujoForm;
  global.mmHubEditarFlujo = editarFlujo;
  global.mmHubAplicarPresetFlowId = (flowId, claveSug, nombreSug, segSug) => {
    const fEl = document.getElementById('mmFlFlowId');
    const cEl = document.getElementById('mmFlClave');
    const nEl = document.getElementById('mmFlNombre');
    const sEl = document.getElementById('mmFlSeg');
    if (fEl) fEl.value = flowId || '';
    if (cEl && !String(cEl.value || '').trim() && claveSug) cEl.value = claveSug;
    if (nEl && !String(nEl.value || '').trim() && nombreSug) nEl.value = nombreSug;
    if (sEl && segSug) sEl.value = segSug;
    _toast(`Flow ID autocompletado (${nombreSug || flowId}).`);
  };
  global.mmHubCopiar = _copiar;
  global.mmHubCorrerAmlRapido = (dni, nombre) => {
    cerrarInspector();
    state.tab = 'standalone';
    state.prefillDni = dni || '';
    render();
    setTimeout(() => {
      const nEl = document.getElementById('mmStNombre');
      if (nEl && nombre) nEl.value = nombre;
    }, 50);
  };
})(window);
