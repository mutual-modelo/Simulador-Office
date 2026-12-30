// ============================================================================
// MÓDULO FRONTEND: HUB «EVALUACIONES SIDECREER» (AMMER — Mutual Modelo)
// 3 Subpestañas:
//   1) Evaluaciones & Lotes (Consulta individual, CSV, Padrón AMMER, Tabla Viva)
//   2) Portal Sidecreer Pagos (Conciliación Mis Operaciones, Links Enviados, CSV)
//   3) Asistente Link de Pago (Pre-llenado seguro vía extension-ammer v4.1)
// Incluye Modo Pruebas (SANDBOX) aislado y limpieza en 1 clic.
// ============================================================================
(function (global) {
  'use strict';

  const SIDECREER_PORTAL_URL = 'https://pagos.sidecreer.com.ar/ords/r/inth1150/sidecreerpagos/login';
  const LOTE_POLL_MS = 2000;

  const state = {
    containerId: 'mpMvpPanel_evaluaciones_sidecreer',
    subtab: 'evaluaciones', // evaluaciones | portal | link_pago
    portalTab: 'operaciones', // operaciones | links
    modoPruebas: false,
    whatsappConfigurado: false,
    extDetectada: false,
    extVersion: '',
    // Evaluaciones & lotes
    evaluaciones: [],
    resumenEval: { evaluadas: 0, con_disponible: 0, sin_disponible: 0, por_vencer: 0, suma_disponible_cuotas: 0 },
    modoPersistencia: 'memoria',
    filtroQ: '',
    filtroEstado: '',
    filtroSoloDisp: false,
    filtroPorVencer: false,
    colaCsv: [],
    archivoCsvNombre: '',
    loteActivo: null,
    lotePollTimer: null,
    cargandoEval: false,
    // Portal Sidecreer Pagos
    operaciones: [],
    resumenOps: { total: 0, autorizadas: 0, rechazadas: 0, duplicados_sospechosos: 0, monto_autorizado: 0 },
    links: [],
    filtroOpsSoloAlertas: false,
    filtroOpsQ: '',
    filtroOpsMes: '',
    filtroOpsDesde: '',
    filtroOpsHasta: '',
    filtroOpsResultado: '',
    filtroOpsCuotas: '',
    filtroOpsSoloReales: false,
    filtroOpsSoloSinVincular: false,
    ordenOps: 'fecha_desc',
    opsPage: 1,
    opsPageSize: 25,
    filtroLinksQ: '',
    filtroLinksMes: '',
    linksPage: 1,
    linksPageSize: 25,
    // Agente Silencioso Multi-PC
    agentes: [],
    resumenAgentes: { total: 0, activos: 0, online: 0, auth_circuit_breaker: false },
    jobsRecientes: [],
    jobEnCurso: null,
    jobPollTimer: null,
    modalAgenteAbierto: false,
    nuevoAgenteCreado: null,
    // Generador Automático de Link de Pago
    linkPreparado: null,
    linkJobActivo: null,
    linkJobPollTimer: null,
    linkSinAgenteAviso: null,
    // Modal Vincular Asociado -> Ficha 360°
    modalVincular: null,
  };

  function _apiBase() {
    if (typeof global.RENDER_API_URL === 'string' && global.RENDER_API_URL) {
      return global.RENDER_API_URL.replace(/\/+$/, '');
    }
    if (global.CONFIG && typeof global.CONFIG.RENDER_API_URL === 'string' && global.CONFIG.RENDER_API_URL) {
      return global.CONFIG.RENDER_API_URL.replace(/\/+$/, '');
    }
    return 'https://ammer-auditor-api.onrender.com';
  }

  function _esc(v) {
    if (typeof global.sanitizeHTML === 'function') return global.sanitizeHTML(String(v == null ? '' : v));
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function _toast(msg) {
    if (typeof global.showToast === 'function') global.showToast(msg);
    else console.info('[SIDECREER]', msg);
  }

  function _pesos(val) {
    if (val === null || val === undefined || val === '') return '—';
    const n = Number(val);
    if (!Number.isFinite(n)) return '—';
    return '$ ' + n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function _fechaAr(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    try {
      return d.toLocaleString('es-AR', {
        timeZone: 'America/Argentina/Buenos_Aires',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
    } catch (_) {
      return d.toISOString().slice(0, 16).replace('T', ' ');
    }
  }

  function _authHeaders(extra) {
    const base = typeof global.getAuthHeaders === 'function' ? (global.getAuthHeaders() || {}) : {};
    const h = Object.assign({}, base, extra || {});
    if (!h.Authorization) {
      const tok =
        (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('ammer_session_token')) ||
        (typeof localStorage !== 'undefined' &&
          (localStorage.getItem('ammer_session_token') || localStorage.getItem('AMMER_SESSION_TOKEN'))) ||
        '';
      if (tok) h.Authorization = 'Bearer ' + tok;
    }
    return h;
  }

  async function _apiFetch(path, opts) {
    const url = _apiBase() + path;
    const isForm = opts && opts.body instanceof FormData;
    const headers = _authHeaders(isForm ? {} : { 'Content-Type': 'application/json' });
    const req = Object.assign({ method: 'GET' }, opts || {}, { headers });
    const fn = typeof global.fetchConTimeout === 'function' ? global.fetchConTimeout : global.fetch;
    const resp = fn === global.fetch ? await fn(url, req) : await fn(url, req, 45000);
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error((data && (data.detail || data.mensaje || data.error)) || 'HTTP ' + resp.status);
    }
    return data;
  }

  function _detectarExtension() {
    try {
      const ver = document.documentElement && document.documentElement.dataset && document.documentElement.dataset.ammerSplitExt;
      state.extDetectada = Boolean(ver);
      state.extVersion = ver || '';
    } catch (_) {
      state.extDetectada = false;
      state.extVersion = '';
    }
  }

  function _badgeEstadoEval(est) {
    const e = String(est || 'PENDIENTE').toUpperCase();
    if (e === 'CON_DISPONIBLE') return '<span class="mpmvp-badge mpmvp-badge--ok">Con Disponible</span>';
    if (e === 'SIN_DISPONIBLE') return '<span class="mpmvp-badge mpmvp-badge--warn">Sin Margen</span>';
    if (e === 'PLASTICO_VENCIDO') return '<span class="mpmvp-badge mpmvp-badge--err">Plástico Vencido</span>';
    if (e === 'BLOQUEADA_QUIEBRA') return '<span class="mpmvp-badge mpmvp-badge--err">Quiebra (No otorgar)</span>';
    if (e === 'INHABILITADA') return '<span class="mpmvp-badge mpmvp-badge--err">Inhabilitada</span>';
    if (e === 'ERROR') return '<span class="mpmvp-badge mpmvp-badge--err">Error consulta</span>';
    return '<span class="mpmvp-badge">' + _esc(e) + '</span>';
  }

  function _parsearCsvTarjetas(texto) {
    const lineas = String(texto || '')
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lineas.length) return [];
    const sep = lineas[0].split(';').length >= lineas[0].split(',').length ? ';' : ',';
    const splitRow = (line) => line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));

    const primera = splitRow(lineas[0]).map((h) => h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
    const tieneHeader = primera.some((h) => /tarjeta|dni|nombre|venc/.test(h));
    const startIdx = tieneHeader ? 1 : 0;

    const idxTarjeta = tieneHeader ? primera.findIndex((h) => /tarjeta|pan/.test(h)) : 0;
    const idxDni = tieneHeader ? primera.findIndex((h) => /dni|doc/.test(h)) : 1;
    const idxNombre = tieneHeader ? primera.findIndex((h) => /nombre|apell|titular/.test(h)) : 2;
    const idxVenc = tieneHeader ? primera.findIndex((h) => /venc/.test(h)) : 3;
    const idxSup = tieneHeader ? primera.findIndex((h) => /suplente|salud/.test(h)) : -1;

    const items = [];
    for (let i = startIdx; i < lineas.length; i++) {
      const cols = splitRow(lineas[i]);
      const tarjetaRaw = cols[idxTarjeta >= 0 ? idxTarjeta : 0] || '';
      const digits = tarjetaRaw.replace(/\D/g, '');
      if (digits.length < 12 || digits.length > 16) continue;
      items.push({
        numero_tarjeta: digits,
        dni: idxDni >= 0 ? (cols[idxDni] || '').replace(/\D/g, '') : '',
        apellido_nombre: idxNombre >= 0 ? cols[idxNombre] || '' : '',
        vencimiento: idxVenc >= 0 ? cols[idxVenc] || '' : '',
        suplente_salud: idxSup >= 0 ? /^(si|1|true|x)$/i.test(cols[idxSup] || '') : false,
      });
    }
    return items;
  }

  function _rootEl() {
    return typeof state.containerId === 'string' ? document.getElementById(state.containerId) : state.containerId;
  }

  function _detenerPollingLote() {
    if (state.lotePollTimer) {
      clearInterval(state.lotePollTimer);
      state.lotePollTimer = null;
    }
  }

  function _iniciarPollingLote() {
    _detenerPollingLote();
    state.lotePollTimer = setInterval(async () => {
      try {
        const res = await _apiFetch('/api/sidecreer/lotes/activo');
        const activo = res && res.lote ? res.lote : null;
        if (activo) {
          state.loteActivo = activo;
          await cargarEvaluaciones(true);
        } else {
          _detenerPollingLote();
          if (state.loteActivo && state.loteActivo.id) {
            const fin = await _apiFetch('/api/sidecreer/lotes/' + encodeURIComponent(state.loteActivo.id)).catch(() => null);
            if (fin && fin.lote) state.loteActivo = fin.lote;
          }
          await cargarEvaluaciones(false);
        }
        render();
      } catch (_) {
        _detenerPollingLote();
      }
    }, LOTE_POLL_MS);
  }

  async function cargarConfig() {
    try {
      const cfg = await _apiFetch('/api/sidecreer/config');
      state.modoPruebas = false;
      state.whatsappConfigurado = Boolean(cfg.whatsapp_worker_configurado);
    } catch (_) {
      state.modoPruebas = false;
    }
  }

  async function cargarEvaluaciones(silencioso) {
    if (!silencioso) state.cargandoEval = true;
    try {
      const params = new URLSearchParams();
      params.set('incluir_pruebas', 'true');
      if (state.filtroEstado) params.set('estado', state.filtroEstado);
      if (state.filtroSoloDisp) params.set('solo_con_disponible', 'true');
      if (state.filtroPorVencer) params.set('solo_por_vencer', 'true');
      if (state.filtroQ) params.set('q', state.filtroQ);
      const data = await _apiFetch('/api/sidecreer/evaluaciones?' + params.toString());
      state.evaluaciones = Array.isArray(data.evaluaciones) ? data.evaluaciones : [];
      state.resumenEval = data.resumen || state.resumenEval;
      state.modoPersistencia = data.modo_persistencia || 'memoria';
    } catch (err) {
      if (!silencioso) _toast('⚠️ No se pudieron cargar evaluaciones Sidecreer: ' + err.message);
    } finally {
      state.cargandoEval = false;
    }
  }

  async function cargarPortalData() {
    try {
      const [ops, lnks] = await Promise.all([
        _apiFetch('/api/sidecreer/portal/operaciones?incluir_pruebas=true'),
        _apiFetch('/api/sidecreer/portal/links?incluir_pruebas=true'),
      ]);
      state.operaciones = Array.isArray(ops.operaciones) ? ops.operaciones : [];
      state.resumenOps = ops.resumen || state.resumenOps;
      state.links = Array.isArray(lnks.links) ? lnks.links : [];
    } catch (err) {
      _toast('⚠️ Error cargando datos de Sidecreer Pagos: ' + err.message);
    }
  }

  function _emailUsuarioActual() {
    try {
      const raw = sessionStorage.getItem('session') || localStorage.getItem('session') || '{}';
      const s = JSON.parse(raw);
      return (s && (s.email || s.correo || '')) || '';
    } catch (_) {
      return '';
    }
  }

  function _asegurarEstilos() {
    if (typeof document === 'undefined' || document.getElementById('sc-hub-styles')) return;
    const st = document.createElement('style');
    st.id = 'sc-hub-styles';
    st.textContent = `
      .sc-hub-card { background: var(--bg-surface, #ffffff); border: 1px solid var(--border-color, #cbd5e1); border-radius: 12px; padding: 16px; }
      .sc-hub-kpi { background: var(--bg-surface, #ffffff); border: 1px solid var(--border-color, #cbd5e1); border-radius: 12px; padding: 14px 16px; }
      .sc-hub-label { display: block; font-size: 0.76rem; font-weight: 700; color: var(--text-main, #0f2744); margin-bottom: 5px; }
      .sc-hub-input, .sc-hub-select {
        width: 100%; box-sizing: border-box; min-height: 38px; padding: 0.45rem 0.72rem;
        border-radius: 9px; border: 1px solid var(--border-color, #cbd5e1);
        background: var(--bg-surface, #ffffff); color: var(--text-main, #0f172a);
        font-family: inherit; font-size: 0.84rem; transition: border-color .15s ease, box-shadow .15s ease;
      }
      .sc-hub-input:focus, .sc-hub-select:focus {
        outline: none; border-color: #135596; box-shadow: 0 0 0 3px rgba(19, 85, 150, 0.14);
      }
      .sc-hub-input::placeholder { color: #94a3b8; }
      .sc-hub-check {
        display: inline-flex; align-items: center; gap: 6px; font-size: 0.79rem;
        font-weight: 600; color: var(--text-main, #334155); cursor: pointer; user-select: none;
      }
      .sc-hub-check input[type="checkbox"] {
        width: 16px; height: 16px; accent-color: #135596; cursor: pointer; margin: 0;
      }
      .sc-hub-file-drop {
        display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
        width: 100%; box-sizing: border-box; padding: 9px 12px; border-radius: 10px;
        border: 1px dashed #94a3b8; background: var(--bg-subtle, #f8fafc);
        color: var(--text-main, #334155); font-size: 0.8rem; cursor: pointer;
        transition: border-color .15s ease, background .15s ease;
      }
      .sc-hub-file-drop:hover { border-color: #135596; background: #eff6ff; }
      .sc-hub-tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; border-bottom: 1px solid var(--border-color, #cbd5e1); padding-bottom: 10px; }
      [data-theme="dark"] .sc-hub-file-drop { background: rgba(255,255,255,0.03); border-color: #475569; }
      [data-theme="dark"] .sc-hub-file-drop:hover { background: rgba(59,130,246,0.12); border-color: #60a5fa; }
    `;
    document.head.appendChild(st);
  }

  async function cargarAgentes() {
    try {
      const data = await _apiFetch('/api/sidecreer/agentes');
      state.agentes = Array.isArray(data.agentes) ? data.agentes : [];
      state.resumenAgentes = data.resumen || state.resumenAgentes;
      state.jobsRecientes = Array.isArray(data.jobs_recientes) ? data.jobs_recientes : [];
    } catch (_) {}
  }

  function _detenerPollingJob() {
    if (state.jobPollTimer) {
      clearInterval(state.jobPollTimer);
      state.jobPollTimer = null;
    }
  }

  function _iniciarPollingJob(jobId) {
    _detenerPollingJob();
    let ticks = 0;
    state.jobPollTimer = setInterval(async () => {
      ticks += 1;
      try {
        const res = await _apiFetch('/api/sidecreer/portal/jobs/' + encodeURIComponent(jobId));
        const job = res && res.job ? res.job : null;
        if (job) state.jobEnCurso = job;
        if (!job || ['COMPLETADO', 'ERROR', 'ERROR_AUTH'].includes(job.estado) || ticks > 150) {
          _detenerPollingJob();
          await Promise.all([cargarPortalData(), cargarAgentes()]);
          if (job && job.estado === 'COMPLETADO') {
            _toast('✅ ' + ((job.resultado_json && job.resultado_json.mensaje) || 'Sincronización en segundo plano completada.'));
          } else if (job && (job.estado === 'ERROR' || job.estado === 'ERROR_AUTH')) {
            _toast('⚠️ ' + (job.error_mensaje || 'Error en el Agente Silencioso.'));
          }
        }
        render();
      } catch (_) {
        _detenerPollingJob();
      }
    }, 2000);
  }

  function render() {
    const root = _rootEl();
    if (!root) return;
    _asegurarEstilos();
    _detectarExtension();

    const bannerSandbox = '';

    const agOn = Number(state.resumenAgentes.online || 0);
    const badgeAg = agOn > 0
      ? `<span class="mpmvp-badge mpmvp-badge--ok tabular-nums" style="margin-left:4px;">${agOn} en línea</span>`
      : `<span class="mpmvp-badge mpmvp-badge--warn" style="margin-left:4px;">Sin PCs</span>`;

    const obsLiq =
      global.SidecreerLiquidacionMensual && typeof global.SidecreerLiquidacionMensual.obtenerCantidadObservadas === 'function'
        ? global.SidecreerLiquidacionMensual.obtenerCantidadObservadas()
        : 0;

    const tabsHtml = `
      <div class="sc-hub-tabs" style="justify-content:space-between;align-items:center;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="mp-btn ${state.subtab === 'evaluaciones' ? 'mp-btn-primary' : ''}" onclick="window.sidecreerHubSubtab('evaluaciones')">Evaluaciones & Lotes
          </button>
          <button type="button" class="mp-btn ${state.subtab === 'portal' ? 'mp-btn-primary' : ''}" onclick="window.sidecreerHubSubtab('portal')">Portal Sidecreer Pagos ${state.resumenOps.duplicados_sospechosos > 0 ? '<span class="mpmvp-badge mpmvp-badge--err" style="margin-left:4px;">' + state.resumenOps.duplicados_sospechosos + '</span>' : ''}
          </button>
          <button type="button" class="mp-btn ${state.subtab === 'link_pago' ? 'mp-btn-primary' : ''}" onclick="window.sidecreerHubSubtab('link_pago')">Asistente Link de Pago
          </button>
          <button type="button" class="mp-btn ${state.subtab === 'liquidacion_mensual' ? 'mp-btn-primary' : ''}" onclick="window.sidecreerHubSubtab('liquidacion_mensual')">Liquidación Mensual ${obsLiq > 0 ? '<span class="mpmvp-badge mpmvp-badge--warn" style="margin-left:4px;">' + obsLiq + '</span>' : ''}
          </button>
        </div>
        <button type="button" class="mp-btn" onclick="window.sidecreerHubAbrirModalAgente()" title="Instalar o administrar PCs con el Agente Silencioso de sincronización en segundo plano">Agente Silencioso ${badgeAg}
        </button>
      </div>
    `;

    let bodyHtml = '';
    if (state.subtab === 'evaluaciones') bodyHtml = _renderSubtabEvaluaciones();
    else if (state.subtab === 'portal') bodyHtml = _renderSubtabPortal();
    else if (state.subtab === 'liquidacion_mensual') {
      if (global.SidecreerLiquidacionMensual && typeof global.SidecreerLiquidacionMensual.renderSubtabHtml === 'function') {
        bodyHtml = global.SidecreerLiquidacionMensual.renderSubtabHtml();
      } else {
        bodyHtml = '<div class="sc-hub-card"><p style="margin:0;color:#475569;">Cargando módulo Liquidación Mensual...</p></div>';
      }
    } else bodyHtml = _renderSubtabLinkPago();

    const modalHtml =
      (state.modalAgenteAbierto ? _renderModalAgenteSilencioso() : '') +
      (state.modalVincular ? _renderModalVincularAsociado() : '');
    root.innerHTML = `<div style="max-width:1280px;">${bannerSandbox}${tabsHtml}${bodyHtml}${modalHtml}</div>`;
  }

  function _renderSubtabEvaluaciones() {
    const r = state.resumenEval;
    const kpis = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:16px;">
        <div class="mp-card" style="padding:14px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;">Tarjetas Evaluadas</div>
          <div class="tabular-nums" style="font-size:24px;font-weight:800;color:#0f2744;margin-top:4px;">${r.evaluadas}</div>
          <div style="font-size:12px;color:#475569;">${r.con_disponible} con disponible · ${r.sin_disponible} sin margen</div>
        </div>
        <div class="mp-card" style="padding:14px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;">Disponible Cuotas Acumulado</div>
          <div class="tabular-nums" style="font-size:24px;font-weight:800;color:#065f46;margin-top:4px;">${_pesos(r.suma_disponible_cuotas)}</div>
          <div style="font-size:12px;color:#475569;">Apertura de saldos Sidecreer: día 21</div>
        </div>
        <div class="mp-card" style="padding:14px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;">Alertas de Plástico</div>
          <div class="tabular-nums" style="font-size:24px;font-weight:800;color:${r.por_vencer > 0 ? '#b45309' : '#0f2744'};margin-top:4px;">${r.por_vencer}</div>
          <div style="font-size:12px;color:#475569;">Vencidos o por vencer (&lt; 60 días)</div>
        </div>
      </div>
    `;

    const tallyBar = (r.con_disponible > 0 || Number(state.resumenOps.duplicados_sospechosos || 0) > 0)
      ? `<div class="ev-tally-bar" role="status">
           <div class="ev-tally-bar-text">
             <span aria-hidden="true"></span>
             <span>
               ${Number(state.resumenOps.duplicados_sospechosos || 0) > 0
                 ? `<strong>${state.resumenOps.duplicados_sospechosos} alerta(s) de duplicado</strong> detectadas en Portal Sidecreer Pagos.`
                 : `<strong>${r.con_disponible} tarjeta(s) con disponible</strong> lista(s) para avanzar a simulación o solicitud.`}
             </span>
           </div>
           <div class="ev-tally-bar-actions">
             ${Number(state.resumenOps.duplicados_sospechosos || 0) > 0
               ? `<button type="button" class="mp-btn mp-btn-primary" style="font-size:12px;padding:6px 12px;" onclick="window.sidecreerHubSubtab('portal')">Revisar Portal Pagos</button>`
               : `<button type="button" class="mp-btn mp-btn-primary" style="font-size:12px;padding:6px 12px;" onclick="if(typeof cambiarPestana==='function') cambiarPestana('view-simulador')">Ir al Simulador</button>`}
           </div>
         </div>`
      : '';

    const loteBanner = state.loteActivo
      ? `<div style="padding:12px 14px;border-radius:10px;border:1px solid #C8DDF2;background:#E8F1FA;margin-bottom:14px;">
           <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
             <div>
               <strong>Lote ${ _esc(state.loteActivo.estado) } (${_esc(state.loteActivo.modo_ejecucion)})</strong> ·
               <span class="tabular-nums">${state.loteActivo.procesados}/${state.loteActivo.total} (${state.loteActivo.porcentaje}%)</span> —
               ${_esc(state.loteActivo.mensaje || '')}
             </div>
             ${['PENDIENTE', 'PROCESANDO'].includes(state.loteActivo.estado)
               ? `<button type="button" class="mp-btn v6-btn-normal" style="font-size:12px;" onclick="window.sidecreerHubCancelarLote('${_esc(state.loteActivo.id)}')">Cancelar lote</button>`
               : ''}
           </div>
           <div style="height:8px;background:#dbeafe;border-radius:999px;overflow:hidden;margin-top:8px;">
             <div style="height:100%;width:${state.loteActivo.porcentaje}%;background:#135596;transition:width .25s;"></div>
           </div>
         </div>`
      : '';

    const formIndiv = `
      ${tallyBar}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px;margin-bottom:16px;">
        <div style="padding:16px;border-radius:10px;border:1px solid #DDD8CE;background:#FFFFFF;">
          <h4 style="margin:0 0 10px;font-family:'Lora',Georgia,serif;font-size:15px;color:#0F2744;">Consulta Individual</h4>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div>
              <label for="scEvalTarjeta" style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">N° Tarjeta Sidecreer</label>
              <input id="scEvalTarjeta" type="text" inputmode="numeric" placeholder="0000 0000 0000 0000" class="sc-hub-input tabular-nums" style="width:100%;" />
            </div>
            <div>
              <label for="scEvalDni" style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">DNI (autocompleta desde Ficha)</label>
              <input id="scEvalDni" type="text" inputmode="numeric" placeholder="Ingresá DNI sin puntos" class="sc-hub-input tabular-nums" style="width:100%;" />
            </div>
            <div>
              <label for="scEvalNombre" style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">Titular (opcional)</label>
              <input id="scEvalNombre" type="text" placeholder="Apellido y Nombre" class="sc-hub-input" style="width:100%;" />
            </div>
            <div>
              <label for="scEvalVenc" style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">Vencimiento (MM/AA)</label>
              <input id="scEvalVenc" type="text" placeholder="MM/AA" class="sc-hub-input tabular-nums" style="width:100%;" />
            </div>
          </div>
          <div style="display:flex;gap:14px;flex-wrap:wrap;margin:12px 0;">
            <label class="sc-hub-check"><input id="scEvalSuplente" type="checkbox" /> Suplente de Salud (máx. 18 c.)</label>
            <label class="sc-hub-check"><input id="scEvalQuiebra" type="checkbox" /> Registra Quiebra</label>
          </div>
          <button type="button" class="mp-btn mp-btn-primary" style="width:100%;min-height:40px;justify-content:center;" onclick="window.sidecreerHubEvaluarIndividual()">
            ${state.modoPruebas ? 'Evaluar en Sandbox' : 'Consultar Disponible Sidecreer'}
          </button>
        </div>

        <div style="padding:16px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;">
          <h4 style="margin:0 0 10px;font-size:15px;color:#0f2744;">Evaluación Masiva por Lote</h4>
          <p style="margin:0 0 10px;font-size:12px;color:#475569;">
            Subí un CSV con tarjetas Sidecreer o evaluá directamente los asociados que ya tienen tarjeta cargada en su ficha AMMER.
          </p>
          <div style="margin-bottom:10px;">
            <label class="sc-hub-file-drop" for="scLoteCsvInput">
              <span>${state.archivoCsvNombre ? _esc(state.archivoCsvNombre) : 'Seleccionar archivo CSV de tarjetas...'}</span>
              <span class="mp-btn" style="pointer-events:none;font-size:11px;padding:4px 10px;">Elegir CSV</span>
              <input id="scLoteCsvInput" type="file" accept=".csv,.txt" onchange="window.sidecreerHubLeerCsv(this)" style="display:none;" />
            </label>
          </div>
          ${state.colaCsv.length ? `<div style="font-size:12px;color:#065f46;font-weight:700;margin-bottom:8px;">✅ ${_esc(state.archivoCsvNombre)}: ${state.colaCsv.length} tarjetas válidas listas.</div>` : ''}
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="mp-btn mp-btn-primary" style="min-height:38px;" onclick="window.sidecreerHubLanzarLoteCsv()" ${state.colaCsv.length ? '' : 'disabled'}>
              🚀 Ejecutar Lote CSV (${state.colaCsv.length})
            </button>
            <button type="button" class="mp-btn" style="min-height:38px;" onclick="window.sidecreerHubLanzarLotePadron()">Evaluar Padrón AMMER
            </button>
            <button type="button" class="mp-btn" style="min-height:38px;" onclick="window.sidecreerHubDescargarPlantilla()">Plantilla CSV
            </button>
          </div>
          <details class="ui-accordion" style="margin-top:10px;">
            <summary style="font-size:12px;cursor:pointer;font-weight:700;color:#475569;">Opciones avanzadas de lote (cadencia y caché)</summary>
            <div class="ui-accordion-body" style="padding-top:8px;display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div>
                <label for="scLoteDelayMs" style="display:block;font-size:11px;font-weight:700;">Pausa entre tarjetas (ms)</label>
                <input id="scLoteDelayMs" type="number" class="sc-hub-input tabular-nums" value="${state.modoPruebas ? 40 : 4500}" min="0" max="30000" style="width:100%;" />
              </div>
              <div>
                <label for="scLoteOmitirH" style="display:block;font-size:11px;font-weight:700;">Omitir consultadas hace (&lt; hs)</label>
                <input id="scLoteOmitirH" type="number" class="sc-hub-input tabular-nums" value="24" min="0" max="720" style="width:100%;" />
              </div>
            </div>
          </details>
        </div>
      </div>
    `;

    const filas = state.evaluaciones
      .map((ev) => {
        const cuotaSug = Number(ev.cuota_objetivo_sugerida || 0);
        const badgesExtra = [
          ev.es_prueba ? '<span class="mpmvp-badge mpmvp-badge--warn">PRUEBA</span>' : '',
          ev.suplente_salud ? '<span class="mpmvp-badge">Máx 18c</span>' : '',
          ev.alerta_vencimiento ? '<span class="mpmvp-badge mpmvp-badge--warn">' + _esc(ev.alerta_vencimiento) + '</span>' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return `
          <tr>
            <td class="tabular-nums"><strong>${_esc(ev.tarjeta_enmascarada)}</strong><div style="font-size:11px;color:#64748b;">DNI: ${_esc(ev.dni || '—')}</div></td>
            <td>${_esc(ev.apellido_nombre || 'Sin titular')}<div style="margin-top:2px;">${badgesExtra}</div></td>
            <td>${_badgeEstadoEval(ev.estado)}</td>
            <td class="tabular-nums" style="font-weight:800;color:#065f46;">${_pesos(ev.saldo_cuotas)}</td>
            <td class="tabular-nums">${_pesos(ev.saldo_contado)}</td>
            <td style="font-size:12px;color:#475569;">${_fechaAr(ev.ultima_consulta_en)}</td>
            <td>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${cuotaSug > 0
                  ? `<button type="button" class="mp-btn mp-btn-primary" style="font-size:11px;padding:5px 8px;" onclick="window.sidecreerHubSimularCuota(${cuotaSug}, ${ev.max_cuotas_permitidas || 48})">Simular</button>`
                  : ''}
                <button type="button" class="mp-btn" style="font-size:11px;padding:5px 8px;" onclick="window.sidecreerHubIrLinkPago('${_esc(ev.dni || '')}', '${_esc(ev.apellido_nombre || '')}', ${cuotaSug}, ${ev.suplente_salud ? 'true' : 'false'}, ${ev.alerta_quiebra ? 'true' : 'false'})">Link</button>
                <button type="button" class="mp-btn" aria-label="Eliminar evaluación" style="font-size:11px;padding:5px 8px;" onclick="window.sidecreerHubEliminarEval('${_esc(ev.tarjeta_clave)}')">Eliminar</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    const tabla = `
      <div style="padding:16px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;">
            <input type="search" placeholder="Buscar DNI, titular o últimos 4..." value="${_esc(state.filtroQ)}" oninput="window.sidecreerHubFiltrar('q', this.value)" class="sc-hub-input" style="width:240px;" />
            <label class="sc-hub-check"><input type="checkbox" ${state.filtroSoloDisp ? 'checked' : ''} onchange="window.sidecreerHubFiltrar('disp', this.checked)" /> Solo con disponible</label>
            <label class="sc-hub-check"><input type="checkbox" ${state.filtroPorVencer ? 'checked' : ''} onchange="window.sidecreerHubFiltrar('venc', this.checked)" /> Por vencer</label>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="mp-btn" style="font-size:12px;" onclick="window.sidecreerHubRefrescar()">Actualizar</button>
            <button type="button" class="mp-btn" style="font-size:12px;" onclick="window.sidecreerHubExportarCsv()">Exportar CSV</button>
          </div>
        </div>
        ${state.evaluaciones.length
          ? `<div style="overflow-x:auto;"><table class="mpmvp-table" style="width:100%;border-collapse:collapse;font-size:13px;">
               <thead><tr><th>Tarjeta / DNI</th><th>Titular</th><th>Estado</th><th>Disp. Cuotas</th><th>Contado</th><th>Última Consulta</th><th>Acciones</th></tr></thead>
               <tbody>${filas}</tbody>
             </table></div>`
          : `<div class="mpmvp-empty" style="padding:24px;text-align:center;color:#64748b;">
               Todavía no hay tarjetas Sidecreer evaluadas. Probá una consulta individual en modo Sandbox o cargá la plantilla CSV para iniciar un lote de prueba.
             </div>`}
      </div>
    `;

    return kpis + loteBanner + formIndiv + tabla;
  }

  const _MESES_ES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
  ];

  function _parseFechaPortal(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;
    // DD/MM/YYYY o DD-MM-YYYY (opcional hora)
    let m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (m) {
      const dd = m[1].padStart(2, '0');
      const mm = m[2].padStart(2, '0');
      const yyyy = m[3];
      const iso = `${yyyy}-${mm}-${dd}`;
      return { iso, ym: `${yyyy}-${mm}`, ts: Date.parse(iso + 'T12:00:00Z') || 0 };
    }
    // YYYY-MM-DD
    m = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (m) {
      const yyyy = m[1];
      const mm = m[2].padStart(2, '0');
      const dd = m[3].padStart(2, '0');
      const iso = `${yyyy}-${mm}-${dd}`;
      return { iso, ym: `${yyyy}-${mm}`, ts: Date.parse(iso + 'T12:00:00Z') || 0 };
    }
    const ts = Date.parse(s);
    if (!Number.isNaN(ts)) {
      const d = new Date(ts);
      const yyyy = String(d.getUTCFullYear());
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(d.getUTCDate()).padStart(2, '0');
      return { iso: `${yyyy}-${mm}-${dd}`, ym: `${yyyy}-${mm}`, ts };
    }
    return null;
  }

  function _nombreMes(ym) {
    const m = String(ym || '').match(/^(\d{4})-(\d{2})$/);
    if (!m) return ym || '';
    const idx = parseInt(m[2], 10) - 1;
    return (_MESES_ES[idx] || m[2]) + ' ' + m[1];
  }

  function _normBusq(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function _coincideBusquedaNumerica(qNorm, valores, tarjetaEnmascarada) {
    if (/[a-z]/.test(qNorm)) return false;
    const qDigits = qNorm.replace(/\D+/g, '');
    if (qDigits.length < 3) return false;
    for (const v of valores) {
      const d = String(v == null ? '' : v).replace(/\D+/g, '');
      if (d && d.includes(qDigits)) return true;
    }
    if (qDigits.length >= 12 && qDigits.length <= 16 && tarjetaEnmascarada) {
      const maskDigits = String(tarjetaEnmascarada).replace(/\D+/g, '');
      if (
        maskDigits.length >= 8 &&
        maskDigits.startsWith(qDigits.slice(0, 4)) &&
        maskDigits.endsWith(qDigits.slice(-4))
      ) {
        return true;
      }
    }
    return false;
  }

  function _filtrarYOrdenarOperaciones(opsInput) {
    const ops = Array.isArray(opsInput) ? opsInput : state.operaciones;
    const mesesSet = new Set();
    const cuotasSet = new Set();
    for (const op of ops) {
      const f = _parseFechaPortal(op.fecha_operacion || op.sincronizado_en);
      if (f && f.ym) mesesSet.add(f.ym);
      if (op.cuotas !== null && op.cuotas !== undefined && String(op.cuotas).trim() !== '') {
        cuotasSet.add(String(op.cuotas).trim());
      }
    }
    const mesesDisponibles = Array.from(mesesSet).sort((a, b) => b.localeCompare(a));
    const cuotasDisponibles = Array.from(cuotasSet).sort((a, b) => Number(a) - Number(b));

    const q = _normBusq(state.filtroOpsQ).trim();
    const mes = String(state.filtroOpsMes || '').trim();
    const desde = String(state.filtroOpsDesde || '').trim();
    const hasta = String(state.filtroOpsHasta || '').trim();
    const resFil = String(state.filtroOpsResultado || '').trim().toUpperCase();
    const cuotasFil = String(state.filtroOpsCuotas || '').trim();

    const filtradas = ops.filter((op) => {
      if (state.filtroOpsSoloReales && op.es_prueba) return false;
      if (state.filtroOpsSoloSinVincular && op.asociado_dni) return false;
      if (state.filtroOpsSoloAlertas && !(op.es_duplicado_sospechoso || op.resultado === 'RECHAZADO')) return false;
      if (resFil === 'DUPLICADOS' && !op.es_duplicado_sospechoso) return false;
      if ((resFil === 'AUTORIZADO' || resFil === 'RECHAZADO') && String(op.resultado || '').toUpperCase() !== resFil) return false;
      if (cuotasFil && String(op.cuotas || '').trim() !== cuotasFil) return false;

      if (mes || desde || hasta) {
        const fp = _parseFechaPortal(op.fecha_operacion || op.sincronizado_en);
        if (!fp) return false;
        if (mes && fp.ym !== mes) return false;
        if (desde && fp.iso < desde) return false;
        if (hasta && fp.iso > hasta) return false;
      }

      if (q) {
        const hay = _normBusq(
          [
            op.nro_transaccion,
            op.nro_autorizacion,
            op.numero_tarjeta,
            op.tarjeta_completa,
            op.tarjeta_enmascarada,
            op.ultimos_4,
            op.comercio_asociado,
            op.asociado_nombre,
            op.asociado_dni,
            op.origen_pago,
            op.codigo_plan,
            op.cuotas,
            op.fecha_operacion,
            op.resultado,
            op.importe,
            op.alerta_motivo,
            op.fuente,
            op.sincronizado_por,
          ].join(' ')
        );
        const matchNum =
          !hay.includes(q) &&
          _coincideBusquedaNumerica(
            q,
            [
              op.numero_tarjeta,
              op.tarjeta_completa,
              op.tarjeta_enmascarada,
              op.ultimos_4,
              op.asociado_dni,
              op.nro_transaccion,
              op.nro_autorizacion,
              op.importe,
            ],
            op.tarjeta_enmascarada
          );
        if (!hay.includes(q) && !matchNum) return false;
      }
      return true;
    });

    const orden = state.ordenOps || 'fecha_desc';
    filtradas.sort((a, b) => {
      if (orden === 'importe_desc') return Number(b.importe || 0) - Number(a.importe || 0);
      if (orden === 'importe_asc') return Number(a.importe || 0) - Number(b.importe || 0);
      const fa = _parseFechaPortal(a.fecha_operacion || a.sincronizado_en);
      const fb = _parseFechaPortal(b.fecha_operacion || b.sincronizado_en);
      const ta = fa ? fa.ts : 0;
      const tb = fb ? fb.ts : 0;
      if (ta !== tb) return orden === 'fecha_asc' ? ta - tb : tb - ta;
      return String(b.nro_transaccion || '').localeCompare(String(a.nro_transaccion || ''), undefined, { numeric: true });
    });

    let autorizadas = 0;
    let rechazadas = 0;
    let duplicados_sospechosos = 0;
    let monto_autorizado = 0;
    for (const op of filtradas) {
      if (op.resultado === 'AUTORIZADO') {
        autorizadas += 1;
        monto_autorizado += Number(op.importe || 0);
      } else if (op.resultado === 'RECHAZADO') {
        rechazadas += 1;
      }
      if (op.es_duplicado_sospechoso) duplicados_sospechosos += 1;
    }

    return {
      filtradas,
      mesesDisponibles,
      cuotasDisponibles,
      resumenFiltrado: {
        total: filtradas.length,
        autorizadas,
        rechazadas,
        duplicados_sospechosos,
        monto_autorizado: Math.round(monto_autorizado * 100) / 100,
      },
    };
  }

  function _filtrarYOrdenarLinks(linksInput) {
    const links = Array.isArray(linksInput) ? linksInput : state.links;
    const mesesSet = new Set();
    for (const l of links) {
      const f = _parseFechaPortal(l.fecha_emision || l.sincronizado_en);
      if (f && f.ym) mesesSet.add(f.ym);
    }
    const mesesDisponibles = Array.from(mesesSet).sort((a, b) => b.localeCompare(a));
    const q = _normBusq(state.filtroLinksQ).trim();
    const mes = String(state.filtroLinksMes || '').trim();

    const filtradas = links.filter((l) => {
      if (state.filtroOpsSoloReales && l.es_prueba) return false;
      if (mes) {
        const f = _parseFechaPortal(l.fecha_emision || l.sincronizado_en);
        if (!f || f.ym !== mes) return false;
      }
      if (q) {
        const hay = _normBusq(
          [
            l.nro_referencia,
            l.producto,
            l.asociado_nombre,
            l.asociado_dni,
            l.email_destino,
            l.cod_area,
            l.telefono,
            l.importe,
            l.fecha_emision,
            l.fecha_vencimiento,
            l.operacion_tx,
            l.operacion_tarjeta,
          ].join(' ')
        );
        const matchNum =
          !hay.includes(q) &&
          _coincideBusquedaNumerica(
            q,
            [l.asociado_dni, l.operacion_tarjeta, l.operacion_tx, l.telefono, l.importe],
            l.operacion_tarjeta
          );
        if (!hay.includes(q) && !matchNum) return false;
      }
      return true;
    });

    filtradas.sort((a, b) => {
      const fa = _parseFechaPortal(a.fecha_emision || a.sincronizado_en);
      const fb = _parseFechaPortal(b.fecha_emision || b.sincronizado_en);
      return (fb ? fb.ts : 0) - (fa ? fa.ts : 0);
    });

    return { filtradas, mesesDisponibles };
  }

  function _renderPaginacionPortal(tipo, page, pageSize, total) {
    if (!total) return '';
    const size = Number(pageSize) || 25;
    const totalPages = size >= 999999 ? 1 : Math.max(1, Math.ceil(total / size));
    const cur = Math.min(Math.max(1, Number(page) || 1), totalPages);
    const from = (cur - 1) * (size >= 999999 ? total : size) + 1;
    const to = size >= 999999 ? total : Math.min(total, cur * size);
    const fnPage = tipo === 'links' ? 'sidecreerHubSetLinksPage' : 'sidecreerHubSetOpsPage';
    const fnSize = tipo === 'links' ? 'sidecreerHubSetLinksPageSize' : 'sidecreerHubSetOpsPageSize';
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid #e2e8f0;font-size:12px;color:#475569;">
        <div class="tabular-nums">Mostrando <strong>${from}–${to}</strong> de <strong>${total}</strong> registros</div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <label style="display:inline-flex;align-items:center;gap:4px;">
            Por página:
            <select class="sc-hub-input" style="min-height:30px;padding:2px 6px;font-size:12px;width:auto;" onchange="window.${fnSize}(this.value)">
              ${[25, 50, 100, 250, 999999].map((n) => `<option value="${n}" ${size === n ? 'selected' : ''}>${n >= 999999 ? 'Todas' : n}</option>`).join('')}
            </select>
          </label>
          <button type="button" class="mp-btn" style="min-height:30px;padding:4px 8px;font-size:12px;" ${cur <= 1 ? 'disabled' : ''} onclick="window.${fnPage}(1)">←</button>
          <button type="button" class="mp-btn" style="min-height:30px;padding:4px 8px;font-size:12px;" ${cur <= 1 ? 'disabled' : ''} onclick="window.${fnPage}(${cur - 1})">◀ Anterior</button>
          <span class="tabular-nums" style="padding:0 6px;font-weight:700;color:#0f2744;">Pág. ${cur} / ${totalPages}</span>
          <button type="button" class="mp-btn" style="min-height:30px;padding:4px 8px;font-size:12px;" ${cur >= totalPages ? 'disabled' : ''} onclick="window.${fnPage}(${cur + 1})">Siguiente ▶</button>
          <button type="button" class="mp-btn" style="min-height:30px;padding:4px 8px;font-size:12px;" ${cur >= totalPages ? 'disabled' : ''} onclick="window.${fnPage}(${totalPages})"></button>
        </div>
      </div>
    `;
  }

  function _renderSubtabPortal() {
    const { filtradas: opsFiltradas, mesesDisponibles, cuotasDisponibles, resumenFiltrado: r } = _filtrarYOrdenarOperaciones();
    const { filtradas: linksFiltrados, mesesDisponibles: mesesLinks } = _filtrarYOrdenarLinks();
    const hayFiltroOps = Boolean(
      state.filtroOpsQ ||
      state.filtroOpsMes ||
      state.filtroOpsDesde ||
      state.filtroOpsHasta ||
      state.filtroOpsResultado ||
      state.filtroOpsCuotas ||
      state.filtroOpsSoloAlertas ||
      state.filtroOpsSoloReales ||
      state.filtroOpsSoloSinVincular
    );

    const agOn = Number(state.resumenAgentes.online || 0);
    const agBadge = agOn > 0
      ? `<span class="mpmvp-badge mpmvp-badge--ok tabular-nums">🟢 ${agOn} ${agOn === 1 ? 'PC en línea' : 'PCs en línea'} (Agente Silencioso)</span>`
      : `<span class="mpmvp-badge mpmvp-badge--warn">Ningún Agente Silencioso conectado — instalalo en 1 o más PCs de oficina</span>`;

    const vinculadasCount = state.operaciones.filter((op) => Boolean(op.asociado_dni)).length;
    const sinVincularCount = Math.max(0, state.operaciones.length - vinculadasCount);

    const ultimoJob = state.jobEnCurso || (state.jobsRecientes && state.jobsRecientes[0]) || null;
    const jobActivoHtml = state.jobEnCurso && ['PENDIENTE', 'PROCESANDO'].includes(state.jobEnCurso.estado)
      ? `<div style="margin-top:10px;padding:9px 12px;border-radius:9px;background:#eff6ff;border:1px solid #93c5fd;font-size:12px;color:#0f2744;">
           <strong>Sincronizando en segundo plano</strong> (${_esc(state.jobEnCurso.estado)}${state.jobEnCurso.agente_nombre ? ' · ejecutando en ' + _esc(state.jobEnCurso.agente_nombre) : ' · aguardando una PC encendida'})...
         </div>`
      : (state.resumenAgentes.auth_circuit_breaker
          ? `<div style="margin-top:10px;padding:9px 12px;border-radius:9px;background:#fef2f2;border:1px solid #f87171;font-size:12px;color:#991b1b;">
               <strong>Auto-sync pausado por seguridad:</strong> el último intento reportó error de usuario/clave en Sidecreer Pagos. Revisá las credenciales del agente antes de reintentar.
             </div>`
          : (ultimoJob && (ultimoJob.estado === 'ERROR' || ultimoJob.estado === 'ERROR_AUTH')
              ? `<div style="margin-top:10px;padding:9px 12px;border-radius:9px;background:#fef2f2;border:1px solid #fca5a5;font-size:12px;color:#991b1b;">
                   <strong>Última sincronización con error</strong> (${_esc(ultimoJob.agente_nombre || 'Agente')} · ${_fechaAr(ultimoJob.finalizado_en || ultimoJob.creado_en)}): ${_esc(ultimoJob.error_mensaje || 'Error desconocido')}
                 </div>`
              : (ultimoJob && ultimoJob.estado === 'COMPLETADO' && ultimoJob.resultado_json && ultimoJob.resultado_json.mensaje
                  ? `<div style="margin-top:10px;padding:8px 12px;border-radius:9px;background:#f0fdf4;border:1px solid #86efac;font-size:12px;color:#166534;">
                       ✅ <strong>Última sincronización</strong> (${_fechaAr(ultimoJob.finalizado_en || ultimoJob.creado_en)}): ${_esc(ultimoJob.resultado_json.mensaje)}
                     </div>`
                  : '')));

    const topBar = `
      <div class="sc-hub-card" style="margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <h4 style="margin:0 0 6px;font-size:15px;color:#0f2744;">Sincronización y Seguimiento Completo · pagos.sidecreer.com.ar</h4>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">${agBadge}</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button type="button" class="mp-btn mp-btn-primary" title="Sincroniza Mis Operaciones y Links Enviados desde 01/01/2025 hasta hoy" onclick="window.sidecreerHubSincronizarEnFondo('SYNC_TODO', false)">Sincronizar Portal Real (Fondo)</button>
            <button type="button" class="mp-btn" onclick="window.sidecreerHubAbrirModalAgente()">Agente Silencioso</button>
            <label class="mp-btn" style="cursor:pointer;">Importar CSV
              <input type="file" accept=".csv,.txt" style="display:none;" onchange="window.sidecreerHubImportarMovimientos(this)" />
            </label>
          </div>
        </div>
        ${jobActivoHtml}
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:10px;margin-top:14px;">
          <div style="padding:10px 12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
            <div style="font-size:11px;font-weight:700;color:#64748b;">MOVIMIENTOS ${hayFiltroOps ? '(FILTRADOS)' : '(TOTAL)'}</div>
            <div class="tabular-nums" style="font-size:20px;font-weight:800;color:#0f2744;">${r.total}${hayFiltroOps ? ` <span style="font-size:12px;font-weight:600;color:#64748b;">de ${state.operaciones.length}</span>` : ''}</div>
          </div>
          <div style="padding:10px 12px;border-radius:10px;background:#f0fdf4;border:1px solid #bbf7d0;">
            <div style="font-size:11px;font-weight:700;color:#166534;">AUTORIZADAS</div>
            <div class="tabular-nums" style="font-size:18px;font-weight:800;color:#065f46;">${r.autorizadas} · ${_pesos(r.monto_autorizado)}</div>
          </div>
          <div style="padding:10px 12px;border-radius:10px;background:#fef2f2;border:1px solid #fecaca;">
            <div style="font-size:11px;font-weight:700;color:#991b1b;">RECHAZADAS / DUPLICADOS</div>
            <div class="tabular-nums" style="font-size:18px;font-weight:800;color:${(r.rechazadas + r.duplicados_sospechosos) > 0 ? '#b91c1c' : '#0f2744'};">${r.rechazadas} rech. · ${r.duplicados_sospechosos} dup.</div>
          </div>
          <div style="padding:10px 12px;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;">
            <div style="font-size:11px;font-weight:700;color:#1e40af;">VINCULACIÓN FICHA 360°</div>
            <div class="tabular-nums" style="font-size:18px;font-weight:800;color:#0f2744;">${vinculadasCount} vinc. <span style="font-size:12px;font-weight:600;color:${sinVincularCount > 0 ? '#b45309' : '#065f46'};">(${sinVincularCount} pendientes)</span></div>
          </div>
        </div>
      </div>
    `;

    const switcher = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="mp-btn ${state.portalTab === 'operaciones' ? 'mp-btn-primary' : ''}" onclick="window.sidecreerHubPortalTab('operaciones')">Mis Operaciones (${opsFiltradas.length}${opsFiltradas.length !== state.operaciones.length ? '/' + state.operaciones.length : ''})</button>
          <button type="button" class="mp-btn ${state.portalTab === 'links' ? 'mp-btn-primary' : ''}" onclick="window.sidecreerHubPortalTab('links')">Links Enviados (${linksFiltrados.length}${linksFiltrados.length !== state.links.length ? '/' + state.links.length : ''})</button>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          ${state.portalTab === 'operaciones' && opsFiltradas.length ? `<button type="button" class="mp-btn" style="font-size:12px;" onclick="window.sidecreerHubExportarOpsCsv()">Exportar CSV</button>` : ''}
          <button type="button" class="mp-btn" style="font-size:12px;" onclick="window.sidecreerHubRefrescarPortal()">Refrescar</button>
        </div>
      </div>
    `;

    if (state.portalTab === 'links') {
      const lSize = Number(state.linksPageSize) || 25;
      const lTotalPages = lSize >= 999999 ? 1 : Math.max(1, Math.ceil(linksFiltrados.length / lSize));
      const lPage = Math.min(Math.max(1, Number(state.linksPage) || 1), lTotalPages);
      const lSlice = lSize >= 999999 ? linksFiltrados : linksFiltrados.slice((lPage - 1) * lSize, lPage * lSize);

      const filtrosLinksHtml = `
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px;padding:10px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
          <input id="scFiltroLinksQ" type="search" class="sc-hub-input" style="flex:1;min-width:200px;min-height:34px;font-size:12.5px;" placeholder="🔍 Buscar por referencia, producto, asociado, DNI, email, importe..." value="${_esc(state.filtroLinksQ)}" oninput="window.sidecreerHubSetFiltroLinks('filtroLinksQ', this.value)" />
          <select class="sc-hub-input" style="width:auto;min-width:160px;min-height:34px;font-size:12.5px;" onchange="window.sidecreerHubSetFiltroLinks('filtroLinksMes', this.value)">
            <option value="">Todos los meses</option>
            ${mesesLinks.map((ym) => `<option value="${_esc(ym)}" ${state.filtroLinksMes === ym ? 'selected' : ''}>${_esc(_nombreMes(ym))}</option>`).join('')}
          </select>
          <label style="font-size:12px;display:inline-flex;align-items:center;gap:4px;">
            <input type="checkbox" ${state.filtroOpsSoloReales ? 'checked' : ''} onchange="window.sidecreerHubSetFiltroOps('filtroOpsSoloReales', this.checked)" /> Solo reales
          </label>
          ${(state.filtroLinksQ || state.filtroLinksMes || state.filtroOpsSoloReales) ? `<button type="button" class="mp-btn" style="min-height:34px;font-size:12px;" onclick="window.sidecreerHubLimpiarFiltrosPortal()">Limpiar</button>` : ''}
        </div>
      `;

      const lRows = lSlice
        .map((l) => {
          const est = String(l.estado_conciliado || 'PENDIENTE_PAGO').toUpperCase();
          const estBadge =
            est === 'AUTORIZADO'
              ? `<span class="mpmvp-badge mpmvp-badge--ok">✅ Cobrado${l.operacion_tx ? ' · Tx #' + _esc(l.operacion_tx) : ''}</span>`
              : est === 'RECHAZADO'
              ? `<span class="mpmvp-badge mpmvp-badge--err">Rechazado${l.operacion_tx ? ' · Tx #' + _esc(l.operacion_tx) : ''}</span>`
              : est === 'VENCIDO'
              ? `<span class="mpmvp-badge">Vencido</span>`
              : `<span class="mpmvp-badge mpmvp-badge--warn">Pendiente de pago</span>`;
          const telCompleto = [l.cod_area, l.telefono].filter(Boolean).join(' ');
          const asocHtml = l.asociado_dni
            ? `<div style="font-weight:700;color:#0f2744;">${_esc(l.asociado_nombre || ('DNI ' + l.asociado_dni))}</div>
               <div class="tabular-nums" style="font-size:11px;color:#475569;">DNI ${_esc(l.asociado_dni)}</div>
               <div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap;">
                 <button type="button" class="mp-btn" style="font-size:11px;padding:2px 7px;" onclick="window.sidecreerHubAbrirFicha360('${_esc(l.asociado_dni)}')">🔎 Ficha 360°</button>
                 <button type="button" class="mp-btn" style="font-size:11px;padding:2px 6px;" onclick="window.sidecreerHubAbrirVincular('link','${_esc(l.link_clave)}','','${_esc(l.importe)}',${l.es_prueba ? 'true' : 'false'})">Cambiar</button>
               </div>`
            : `<span style="font-size:11.5px;color:#b45309;font-weight:600;">Sin vincular</span>
               <div style="margin-top:4px;"><button type="button" class="mp-btn" style="font-size:11px;padding:3px 8px;" onclick="window.sidecreerHubAbrirVincular('link','${_esc(l.link_clave)}','','${_esc(l.importe)}',${l.es_prueba ? 'true' : 'false'})">🔗 Vincular asociado</button></div>`;
          const prodStr = String(l.producto || '').trim();
          const cuotasStr = l.cantidad_cuotas ? String(l.cantidad_cuotas) : '';
          const prodEtiqueta = !prodStr
            ? (cuotasStr ? `${cuotasStr} cuotas` : '—')
            : (cuotasStr && prodStr === cuotasStr)
            ? `${cuotasStr} cuotas`
            : (cuotasStr && !new RegExp(`\\b${cuotasStr}\\b`).test(prodStr))
            ? `${prodStr} · ${cuotasStr} cuotas`
            : prodStr;
          const accionesUrl = l.link_url
            ? `<div style="display:flex;gap:4px;flex-wrap:nowrap;align-items:center;">
                 <a href="${_esc(l.link_url)}" target="_blank" rel="noopener noreferrer" class="mp-btn" style="font-size:11px;padding:4px 9px;text-decoration:none;white-space:nowrap;">Link</a>
                 <button type="button" class="mp-btn" style="font-size:11px;padding:4px 9px;white-space:nowrap;" onclick="navigator.clipboard && navigator.clipboard.writeText('${_esc(l.link_url)}'); window.showToast && window.showToast('📋 Link copiado')">Copiar</button>
                 <button type="button" class="mp-btn mp-btn-primary" style="font-size:11px;padding:4px 9px;white-space:nowrap;" onclick="window.sidecreerHubAbrirEnviarLink('${_esc(l.link_url)}','${_esc(l.asociado_nombre || '')}','${_esc(l.importe || '')}','${_esc(l.cantidad_cuotas || '')}','${_esc(l.email_destino || '')}')">Enviar</button>
               </div>`
            : '<span style="font-size:11.5px;color:#64748b;">Enviado por mail (sin URL pública)</span>';

          return `
            <tr>
              <td>
                <div style="font-weight:700;color:#0f2744;">${_esc(l.nro_referencia || '—')}</div>
                <div style="font-size:11.5px;color:#475569;">${_esc(prodEtiqueta)}</div>
                ${l.es_prueba ? '<span class="mpmvp-badge mpmvp-badge--warn" style="margin-top:3px;">PRUEBA</span>' : ''}
              </td>
              <td class="tabular-nums">
                <strong>${_pesos(l.importe)}</strong>
                ${l.cuota_mensual ? `<div style="font-size:11px;color:#64748b;">Cuota: ${_pesos(l.cuota_mensual)}</div>` : ''}
                <div style="font-size:11px;color:#64748b;margin-top:2px;">Emisión: ${_esc(l.fecha_emision || '—')}</div>
                <div style="font-size:11px;color:#64748b;">Vence: ${_esc(l.fecha_vencimiento || '—')}</div>
              </td>
              <td>
                <div style="font-size:12px;color:#0f2744;word-break:break-word;">${_esc(l.email_destino || '—')}</div>
                ${telCompleto ? `<div class="tabular-nums" style="font-size:11px;color:#475569;">Tel: ${_esc(telCompleto)}</div>` : ''}
                <div style="font-size:10.5px;color:#64748b;margin-top:3px;">Mail: ${_esc(l.mail_enviado || '—')} · SMS: ${_esc(l.sms_enviado || '—')} · ${_esc(l.fuente || 'PORTAL')}</div>
              </td>
              <td>${asocHtml}</td>
              <td>${estBadge}${l.operacion_tarjeta ? `<div class="tabular-nums" style="font-size:11px;color:#64748b;margin-top:3px;">Tarjeta: ${_esc(l.operacion_tarjeta)}</div>` : ''}</td>
              <td>${accionesUrl}</td>
            </tr>`;
        })
        .join('');
      return (
        topBar +
        `<div style="padding:16px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;">${switcher}${filtrosLinksHtml}${
          lSlice.length
            ? `<div style="overflow-x:auto;"><table class="mpmvp-table" style="width:100%;font-size:12.5px;"><thead><tr><th>Referencia / Producto</th><th>Importe y Vigencia</th><th>Destino / Canal</th><th>Asociado (Ficha 360°)</th><th>Estado Conciliado</th><th>Link & Acciones</th></tr></thead><tbody>${lRows}</tbody></table></div>${_renderPaginacionPortal('links', lPage, lSize, linksFiltrados.length)}`
            : `<div class="mpmvp-empty" style="padding:20px;text-align:center;color:#64748b;">${state.links.length ? 'No hay Links Enviados que coincidan con los filtros seleccionados.' : 'Aún no hay Links Enviados sincronizados. Tocá <strong>Sincronizar Portal Real (Fondo)</strong> para traerlos automáticamente.'}</div>`
        }</div>`
      );
    }

    const oSize = Number(state.opsPageSize) || 25;
    const oTotalPages = oSize >= 999999 ? 1 : Math.max(1, Math.ceil(opsFiltradas.length / oSize));
    const oPage = Math.min(Math.max(1, Number(state.opsPage) || 1), oTotalPages);
    const oSlice = oSize >= 999999 ? opsFiltradas : opsFiltradas.slice((oPage - 1) * oSize, oPage * oSize);

    const filtrosOpsHtml = `
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;padding:10px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;align-items:center;">
          <input id="scFiltroOpsQ" type="search" class="sc-hub-input" style="grid-column:span 2;min-height:34px;font-size:12.5px;" placeholder="🔍 Buscar Tx, autorización, tarjeta, asociado, DNI, importe..." value="${_esc(state.filtroOpsQ)}" oninput="window.sidecreerHubSetFiltroOps('filtroOpsQ', this.value)" />
          <select class="sc-hub-input" style="min-height:34px;font-size:12.5px;" onchange="window.sidecreerHubSetFiltroOps('filtroOpsMes', this.value)">
            <option value="">Todos los meses</option>
            ${mesesDisponibles.map((ym) => `<option value="${_esc(ym)}" ${state.filtroOpsMes === ym ? 'selected' : ''}>${_esc(_nombreMes(ym))}</option>`).join('')}
          </select>
          <select class="sc-hub-input" style="min-height:34px;font-size:12.5px;" onchange="window.sidecreerHubSetFiltroOps('filtroOpsResultado', this.value)">
            <option value="">Todos los resultados</option>
            <option value="AUTORIZADO" ${state.filtroOpsResultado === 'AUTORIZADO' ? 'selected' : ''}>✅ Autorizados</option>
            <option value="RECHAZADO" ${state.filtroOpsResultado === 'RECHAZADO' ? 'selected' : ''}>Rechazados</option>
            <option value="DUPLICADOS" ${state.filtroOpsResultado === 'DUPLICADOS' ? 'selected' : ''}>Posibles dobles cobros</option>
          </select>
          <select class="sc-hub-input" style="min-height:34px;font-size:12.5px;" onchange="window.sidecreerHubSetFiltroOps('filtroOpsCuotas', this.value)">
            <option value="">Todas las cuotas</option>
            ${cuotasDisponibles.map((c) => `<option value="${_esc(c)}" ${state.filtroOpsCuotas === c ? 'selected' : ''}>${_esc(c)} cuotas</option>`).join('')}
          </select>
          <select class="sc-hub-input" style="min-height:34px;font-size:12.5px;" onchange="window.sidecreerHubSetFiltroOps('ordenOps', this.value)">
            <option value="fecha_desc" ${state.ordenOps === 'fecha_desc' ? 'selected' : ''}>Más recientes primero</option>
            <option value="fecha_asc" ${state.ordenOps === 'fecha_asc' ? 'selected' : ''}>Más antiguos primero</option>
            <option value="importe_desc" ${state.ordenOps === 'importe_desc' ? 'selected' : ''}>Mayor importe</option>
            <option value="importe_asc" ${state.ordenOps === 'importe_asc' ? 'selected' : ''}>Menor importe</option>
          </select>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;font-size:12px;color:#475569;">
          <label style="display:inline-flex;align-items:center;gap:4px;">
            Desde: <input type="date" class="sc-hub-input" style="min-height:30px;padding:2px 6px;font-size:12px;width:auto;" value="${_esc(state.filtroOpsDesde)}" onchange="window.sidecreerHubSetFiltroOps('filtroOpsDesde', this.value)" />
          </label>
          <label style="display:inline-flex;align-items:center;gap:4px;">
            Hasta: <input type="date" class="sc-hub-input" style="min-height:30px;padding:2px 6px;font-size:12px;width:auto;" value="${_esc(state.filtroOpsHasta)}" onchange="window.sidecreerHubSetFiltroOps('filtroOpsHasta', this.value)" />
          </label>
          <label style="display:inline-flex;align-items:center;gap:4px;">
            <input type="checkbox" ${state.filtroOpsSoloAlertas ? 'checked' : ''} onchange="window.sidecreerHubSetFiltroOps('filtroOpsSoloAlertas', this.checked)" /> Solo rechazos y duplicados
          </label>
          <label style="display:inline-flex;align-items:center;gap:4px;">
            <input type="checkbox" ${state.filtroOpsSoloSinVincular ? 'checked' : ''} onchange="window.sidecreerHubSetFiltroOps('filtroOpsSoloSinVincular', this.checked)" /> Solo sin vincular (${sinVincularCount})
          </label>
          <label style="display:inline-flex;align-items:center;gap:4px;">
            <input type="checkbox" ${state.filtroOpsSoloReales ? 'checked' : ''} onchange="window.sidecreerHubSetFiltroOps('filtroOpsSoloReales', this.checked)" /> Ocultar registros PRUEBA
          </label>
          ${hayFiltroOps ? `<button type="button" class="mp-btn" style="min-height:30px;padding:4px 10px;font-size:12px;margin-left:auto;" onclick="window.sidecreerHubLimpiarFiltrosPortal()">Limpiar filtros</button>` : ''}
        </div>
      </div>
    `;

    const opRows = oSlice
      .map((op) => {
        const resBadge =
          op.resultado === 'AUTORIZADO'
            ? '<span class="mpmvp-badge mpmvp-badge--ok">Autorizado</span>'
            : op.resultado === 'RECHAZADO'
            ? '<span class="mpmvp-badge mpmvp-badge--err">Rechazado</span>'
            : '<span class="mpmvp-badge">' + _esc(op.resultado) + '</span>';
        const alerta = op.es_duplicado_sospechoso
          ? '<div style="margin-top:3px;"><span class="mpmvp-badge mpmvp-badge--warn">Posible doble cobro</span></div>'
          : op.alerta_motivo
          ? '<div style="font-size:11px;color:#b91c1c;margin-top:3px;">' + _esc(op.alerta_motivo) + '</div>'
          : '';
        const asocCell = op.asociado_dni
          ? `<div style="font-weight:700;color:#0f2744;">${_esc(op.asociado_nombre || ('DNI ' + op.asociado_dni))}</div>
             <div class="tabular-nums" style="font-size:11.5px;color:#475569;">DNI ${_esc(op.asociado_dni)}</div>
             <div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap;">
               <button type="button" class="mp-btn" style="font-size:11px;padding:2px 7px;" onclick="window.sidecreerHubAbrirFicha360('${_esc(op.asociado_dni)}')">🔎 Ficha 360°</button>
               <button type="button" class="mp-btn" style="font-size:11px;padding:2px 6px;" onclick="window.sidecreerHubAbrirVincular('operacion','${_esc(op.nro_transaccion)}','${_esc(op.tarjeta_enmascarada || '')}','${_esc(op.importe)}',${op.es_prueba ? 'true' : 'false'})">Cambiar</button>
             </div>`
          : `<div style="font-size:11.5px;color:#b45309;font-weight:600;">Sin vincular en ficha</div>
             <div style="margin-top:4px;">
               <button type="button" class="mp-btn" style="font-size:11px;padding:3px 8px;" onclick="window.sidecreerHubAbrirVincular('operacion','${_esc(op.nro_transaccion)}','${_esc(op.tarjeta_enmascarada || '')}','${_esc(op.importe)}',${op.es_prueba ? 'true' : 'false'})">🔗 Vincular asociado</button>
             </div>`;
        return `
          <tr>
            <td class="tabular-nums">
              <div style="font-weight:700;color:#0f2744;">${_esc(op.fecha_operacion || '—')}</div>
              <div style="font-size:11.5px;color:#475569;">Tx #${_esc(op.nro_transaccion)} · Aut: ${_esc(op.nro_autorizacion || '—')}</div>
              <div style="font-size:10.5px;color:#64748b;">Sync: ${_fechaAr(op.sincronizado_en)}</div>
            </td>
            <td class="tabular-nums">
              <div style="font-weight:800;font-size:13.5px;color:#0f2744;">${_pesos(op.importe)}</div>
              <div style="font-size:11.5px;color:#475569;">Plan ${_esc(op.codigo_plan || '—')} · ${_esc(op.cuotas || '—')} cuotas</div>
              <div style="font-size:11px;color:#64748b;">${_esc(op.origen_pago || 'Link de pago')}</div>
            </td>
            <td class="tabular-nums">
              <div style="font-weight:700;color:#0f2744;">${_esc(op.numero_tarjeta || op.tarjeta_completa || op.tarjeta_enmascarada || '—')}</div>
              <div style="font-size:11px;color:#475569;">${op.comercio_asociado ? 'Comercio: ' + _esc(op.comercio_asociado) : 'Comercio: Mutual Modelo'}</div>
              <div style="font-size:10.5px;color:#64748b;">Fuente: ${_esc(op.fuente || 'PORTAL')}${op.sincronizado_por ? ' · ' + _esc(op.sincronizado_por) : ''}</div>
            </td>
            <td>${asocCell}</td>
            <td>${resBadge} ${op.es_prueba ? '<span class="mpmvp-badge mpmvp-badge--warn">PRUEBA</span>' : ''}${alerta}</td>
          </tr>
        `;
      })
      .join('');

    return (
      topBar +
      `<div style="padding:16px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;">${switcher}${filtrosOpsHtml}${
        oSlice.length
          ? `<div class="mpmvp-table-wrap" style="overflow-x:auto;"><table class="mpmvp-table" style="width:100%;font-size:12.5px;"><thead><tr><th>Fecha / Transacción</th><th>Importe / Plan / Origen</th><th>Tarjeta / Comercio / Fuente</th><th>Asociado (Ficha 360°)</th><th>Resultado & Alertas</th></tr></thead><tbody>${opRows}</tbody></table></div>${_renderPaginacionPortal('operaciones', oPage, oSize, opsFiltradas.length)}`
          : `<div class="mpmvp-empty" style="padding:20px;text-align:center;color:#64748b;">${state.operaciones.length ? 'No hay operaciones que coincidan con los filtros actuales.' : 'Sin operaciones sincronizadas. Tocá <strong>Sincronizar Portal Real (Fondo)</strong> o importá el CSV de <strong>Archivo de Movimientos</strong>.'}</div>`
      }</div>`
    );
  }

  function _renderSubtabLinkPago() {
    const prep = state.linkPreparado;
    const jobL = state.linkJobActivo;
    const avisoSinAg = state.linkSinAgenteAviso;
    const emailDef = _emailUsuarioActual();
    const agOn = Number(state.resumenAgentes.online || 0);

    let estadoAutoHtml = '';
    if (avisoSinAg) {
      estadoAutoHtml = `
        <div style="margin-top:14px;padding:14px;border-radius:12px;border:1px solid #f59e0b;background:#fffbeb;">
          <h5 style="margin:0 0 6px;font-size:14px;color:#92400e;">⚠️ Ninguna PC con Agente Silencioso está EN LÍNEA</h5>
          <p style="margin:0 0 10px;font-size:12.5px;color:#78350f;">
            Podés <strong>posponer el envío</strong> (dejarlo en cola para que se cree automáticamente apenas se encienda la PC de oficina) o <strong>usar el flujo manual asistido</strong> ahora mismo.
          </p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="mp-btn mp-btn-primary" onclick="window.sidecreerHubElegirSinAgente('posponer')">⏳ Posponer en cola automática</button>
            <button type="button" class="mp-btn" onclick="window.sidecreerHubElegirSinAgente('manual')">🛠️ Usar flujo manual asistido</button>
          </div>
        </div>
      `;
    } else if (jobL) {
      const est = String(jobL.estado || 'PENDIENTE').toUpperCase();
      const resJson = jobL.resultado_json || {};
      const lg = resJson.link_generado || null;
      const params = jobL.parametros_json || {};
      if (est === 'PENDIENTE' || est === 'PROCESANDO') {
        estadoAutoHtml = `
          <div style="margin-top:14px;padding:14px;border-radius:12px;border:1px solid #93c5fd;background:#eff6ff;">
            <div style="font-weight:800;font-size:14px;color:#0f2744;margin-bottom:4px;">
              ${est === 'PENDIENTE' ? '⏳ En cola automática (aguardando PC agente...)' : '🤖 Creando Link de Pago en pagos.sidecreer.com.ar...'}
            </div>
            <div style="font-size:12px;color:#334155;">
              ${jobL.agente_nombre ? 'Ejecutando en <strong>' + _esc(jobL.agente_nombre) + '</strong> · ' : ''}Importe: <strong class="tabular-nums">${_pesos(params.importe_numero)}</strong> · ${_esc(params.cantidad_cuotas || params.nombre_producto || '')} cuotas${params.apellido_nombre ? ' · ' + _esc(params.apellido_nombre) : ''}
            </div>
          </div>
        `;
      } else if (est === 'COMPLETADO') {
        const url = (lg && lg.link_url) || '';
        estadoAutoHtml = `
          <div style="margin-top:14px;padding:14px;border-radius:12px;border:1px solid #34d399;background:#ecfdf5;">
            <h5 style="margin:0 0 8px;font-size:15px;color:#065f46;">✅ Link de Pago generado automáticamente</h5>
            <div style="font-size:12.5px;color:#064e3b;margin-bottom:8px;">${_esc(resJson.mensaje || 'Link generado correctamente en Sidecreer Pagos.')}</div>
            ${url
              ? `<div style="padding:10px;border-radius:8px;background:#fff;border:1px solid #a7f3d0;margin-bottom:10px;word-break:break-all;font-size:13px;">
                   <a href="${_esc(url)}" target="_blank" rel="noopener noreferrer" style="color:#0f2744;font-weight:700;">${_esc(url)}</a>
                 </div>`
              : `<div style="font-size:12px;color:#065f46;margin-bottom:10px;">El link fue enviado al correo comercial <strong>${_esc(params.email_comercial || '')}</strong> y quedó registrado en <strong>Links Enviados</strong>.</div>`}
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${url ? `<button type="button" class="mp-btn mp-btn-primary" onclick="navigator.clipboard && navigator.clipboard.writeText('${_esc(url)}'); window.showToast && window.showToast('📋 Link de Pago copiado')">📋 Copiar Link (1 clic)</button>` : ''}
              ${url ? `<button type="button" class="mp-btn" style="background:#16a34a;color:#fff;border-color:#15803d;" onclick="window.sidecreerHubEnviarLinkWhatsapp('${_esc(url)}','${_esc(params.apellido_nombre || '')}','${_esc(params.importe_numero || '')}','${_esc(params.cantidad_cuotas || '')}')">💬 Enviar por WhatsApp (1 clic)</button>` : ''}
              <button type="button" class="mp-btn" onclick="window.sidecreerHubPortalTab('links'); window.sidecreerHubSubtab('portal');">Ver en Links Enviados</button>
            </div>
            <p style="margin:8px 0 0;font-size:11px;color:#065f46;">
              Recordatorio del Instructivo: en el checkout elegir siempre <strong>Plan 3</strong> y presionar <strong>un solo clic</strong> en Pagar. El sistema revisará automáticamente <em>Mis Operaciones</em> para actualizar el cobro.
            </p>
          </div>
        `;
      } else {
        estadoAutoHtml = `
          <div style="margin-top:14px;padding:14px;border-radius:12px;border:1px solid #f87171;background:#fef2f2;">
            <h5 style="margin:0 0 6px;font-size:14px;color:#991b1b;">❌ No se pudo generar el Link automáticamente</h5>
            <div style="font-size:12.5px;color:#7f1d1d;margin-bottom:10px;">${_esc(jobL.error_mensaje || 'Error ejecutando el job en el agente.')}</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="mp-btn mp-btn-primary" onclick="window.sidecreerHubGenerarLinkAuto(true)">Reintentar en segundo plano</button>
              <button type="button" class="mp-btn" onclick="window.sidecreerHubPrepararLink()">🛠️ Usar flujo manual asistido</button>
            </div>
          </div>
        `;
      }
    }

    const previewHtml = prep
      ? `<div style="margin-top:14px;padding:14px;border-radius:12px;border:1px solid ${prep.bloqueante ? '#f87171' : '#93c5fd'};background:${prep.bloqueante ? '#fef2f2' : '#f0f9ff'};">
           <h5 style="margin:0 0 8px;font-size:14px;color:#0f2744;">${prep.bloqueante ? '⛔ Operación Bloqueada por Reglas del Convenio' : '🛠️ Flujo Manual Asistido · Paquete Listo'}</h5>
           ${(prep.alertas || []).length ? `<ul style="margin:0 0 10px;padding-left:18px;font-size:12px;color:#b45309;">${prep.alertas.map((a) => '<li>' + _esc(a) + '</li>').join('')}</ul>` : ''}
           <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;font-size:12px;background:#fff;padding:10px;border-radius:8px;border:1px solid #e2e8f0;">
             <div><strong>Referencia:</strong> ${_esc(prep.campos_portal.referencia)}</div>
             <div><strong>Código:</strong> ${_esc(prep.campos_portal.codigo_producto)}</div>
             <div><strong>Nombre (Cuotas):</strong> <span class="tabular-nums">${_esc(prep.campos_portal.nombre_producto)}</span></div>
             <div><strong>Importe ($):</strong> <span class="tabular-nums">${_esc(prep.campos_portal.importe_formateado)}</span></div>
             <div><strong>Vigencia (24 hs):</strong> <span class="tabular-nums">${_esc(prep.campos_portal.fecha_vigencia)}</span></div>
             <div><strong>Email Comercial:</strong> ${_esc(prep.campos_portal.email_comercial)}</div>
           </div>
           <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
             ${!prep.bloqueante
               ? `<button type="button" class="mp-btn mp-btn-primary" onclick="window.sidecreerHubEnviarPrellenadoExt()">Abrir y Pre-llenar en Sidecreer Pagos (sin auto-enviar)</button>`
               : ''}
             <button type="button" class="mp-btn" onclick="window.sidecreerHubCopiarResumenLink()">Copiar campos al portapapeles</button>
           </div>
         </div>`
      : '';

    return `
      <div style="padding:16px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;max-width:820px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
          <div>
            <h4 style="margin:0 0 4px;font-size:15px;color:#0f2744;">Generador Automático de Link de Pago (Convenio Sidecreer)</h4>
            <p style="margin:0;font-size:12px;color:#475569;">
              Cargá los datos acá: el Agente Silencioso crea el link en <code>pagos.sidecreer.com.ar</code> en segundo plano y te devuelve el enlace listo para copiar o enviar por WhatsApp en 1 clic.
            </p>
          </div>
          <div>${agOn > 0 ? `<span class="mpmvp-badge mpmvp-badge--ok">🟢 ${agOn} PC agente en línea</span>` : `<span class="mpmvp-badge mpmvp-badge--warn">⚠️ Sin PC agente en línea</span>`}</div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">
          <div>
            <label for="scLinkCuota" style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">Valor de Cuota ($)</label>
            <input id="scLinkCuota" type="number" step="0.01" placeholder="15267.50" class="sc-hub-input tabular-nums" style="width:100%;" />
          </div>
          <div>
            <label for="scLinkCuotas" style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">Cantidad de Cuotas</label>
            <select id="scLinkCuotas" class="sc-hub-input tabular-nums" style="width:100%;">
              <option value="6">6 cuotas</option>
              <option value="12" selected>12 cuotas</option>
              <option value="18">18 cuotas</option>
              <option value="24">24 cuotas</option>
              <option value="36">36 cuotas</option>
              <option value="48">48 cuotas</option>
            </select>
          </div>
          <div>
            <label for="scLinkEmail" style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">Email del COMERCIAL (no del asociado)</label>
            <input id="scLinkEmail" type="email" value="${_esc(emailDef)}" placeholder="comercial@ammer.com.ar" class="sc-hub-input" style="width:100%;" />
          </div>
          <div>
            <label for="scLinkDisp" style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">Disponible cuotas (opcional)</label>
            <input id="scLinkDisp" type="number" step="0.01" placeholder="Ej: 45000" class="sc-hub-input tabular-nums" style="width:100%;" />
          </div>
          <div>
            <label for="scLinkDni" style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">DNI Asociado (para Ficha 360°)</label>
            <input id="scLinkDni" type="text" placeholder="Ej: 30111222" class="sc-hub-input tabular-nums" style="width:100%;" />
          </div>
          <div>
            <label for="scLinkNombre" style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">Apellido y Nombre Asociado</label>
            <input id="scLinkNombre" type="text" placeholder="Ej: PEREZ JUAN CARLOS" class="sc-hub-input" style="width:100%;" />
          </div>
        </div>
        <div style="display:flex;gap:14px;flex-wrap:wrap;margin:10px 0;font-size:12px;">
          <label><input id="scLinkSuplente" type="checkbox" /> Suplente de Salud (máx. 18 cuotas)</label>
          <label><input id="scLinkQuiebra" type="checkbox" /> Registra Quiebra</label>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <button type="button" class="mp-btn mp-btn-primary" style="min-height:38px;" onclick="window.sidecreerHubGenerarLinkAuto(false)">
            ⚡ Generar Link de Pago automáticamente
          </button>
          <button type="button" class="mp-btn" style="min-height:38px;" onclick="window.sidecreerHubPrepararLink()">
            🛠️ Modo manual asistido (extensión / copiar)
          </button>
        </div>
        ${estadoAutoHtml}
        ${previewHtml}
      </div>
    `;
  }

  function _renderModalVincularAsociado() {
    const m = state.modalVincular;
    if (!m) return '';
    return `
      <div role="dialog" aria-modal="true" aria-label="Vincular Asociado a Ficha 360°" style="position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px;" onclick="if(event.target===this) window.sidecreerHubCerrarVincular()">
        <div class="sc-hub-card" style="width:100%;max-width:480px;box-shadow:0 20px 50px rgba(15,23,42,.3);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <h3 style="margin:0;font-size:16px;color:#0f2744;">🔗 Vincular a Ficha 360° del Asociado</h3>
            <button type="button" class="mp-btn" aria-label="Cerrar" onclick="window.sidecreerHubCerrarVincular()">×</button>
          </div>
          <div style="padding:10px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0;font-size:12px;color:#334155;margin-bottom:12px;">
            <div><strong>${m.tipo === 'operacion' ? 'Operación Tx #' : 'Link '}${_esc(m.clave)}</strong> · ${_pesos(m.importe)}</div>
            ${m.tarjeta ? `<div class="tabular-nums">Tarjeta: <strong>${_esc(m.tarjeta)}</strong></div>` : ''}
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div>
              <label for="scVincDni" style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">DNI del Asociado *</label>
              <input id="scVincDni" type="text" placeholder="Ej: 30111222" class="sc-hub-input tabular-nums" style="width:100%;" />
            </div>
            <div>
              <label for="scVincNombre" style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">Apellido y Nombre (opcional si ya existe en padrón)</label>
              <input id="scVincNombre" type="text" placeholder="Ej: PEREZ JUAN CARLOS" class="sc-hub-input" style="width:100%;" />
            </div>
            ${m.tipo === 'operacion'
              ? `<label style="font-size:12px;display:inline-flex;align-items:center;gap:6px;">
                   <input id="scVincRecordar" type="checkbox" checked />
                   Recordar esta tarjeta para vincular automáticamente operaciones pasadas y futuras
                 </label>`
              : ''}
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
            <button type="button" class="mp-btn" onclick="window.sidecreerHubCerrarVincular()">Cancelar</button>
            <button type="button" class="mp-btn mp-btn-primary" onclick="window.sidecreerHubConfirmarVincular()">Guardar vínculo</button>
          </div>
        </div>
      </div>
    `;
  }

  function _renderModalAgenteSilencioso() {
    const agRows = state.agentes
      .map((a) => {
        const bEstado =
          a.estado === 'ONLINE'
            ? '<span class="mpmvp-badge mpmvp-badge--ok">EN LÍNEA</span>'
            : a.estado === 'REVOCADO'
            ? '<span class="mpmvp-badge mpmvp-badge--err">Revocado</span>'
            : '<span class="mpmvp-badge mpmvp-badge--warn">OFFLINE</span>';
        return `
          <tr>
            <td><strong>${_esc(a.nombre_pc)}</strong><div style="font-size:11px;color:#64748b;">${_esc(a.hostname || 'Aguardando primera conexión')} ${a.version_agente ? '· v' + _esc(a.version_agente) : ''}</div></td>
            <td>${bEstado}</td>
            <td style="font-size:12px;">${_fechaAr(a.ultimo_heartbeat_en)}</td>
            <td style="font-size:12px;">${_fechaAr(a.ultima_sync_ok_en)}${a.ultimo_error ? '<div style="color:#b91c1c;font-size:11px;">' + _esc(a.ultimo_error) + '</div>' : ''}</td>
            <td>${a.activo ? `<button type="button" class="mp-btn" style="font-size:11px;padding:4px 8px;" onclick="window.sidecreerHubRevocarAgente('${_esc(a.id)}')">Revocar</button>` : '—'}</td>
          </tr>
        `;
      })
      .join('');

    const recienCreado = state.nuevoAgenteCreado
      ? `<div style="margin-top:10px;padding:10px 12px;border-radius:10px;background:#ecfdf5;border:1px solid #34d399;font-size:12px;color:#065f46;">
           ✅ <strong>Token generado para ${_esc(state.nuevoAgenteCreado.nombre_pc)}</strong> y descargado como <code>agente_config.json</code>.
           Ahora descargá el <code>.zip</code>, descomprimilo y hacé doble clic en <code>INSTALAR_AGENTE.bat</code> (detecta <code>agente_config.json</code> automáticamente desde Descargas).
         </div>`
      : '';

    return `
      <div role="dialog" aria-modal="true" aria-label="Agente Silencioso Sidecreer" style="position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px;" onclick="if(event.target===this) window.sidecreerHubCerrarModalAgente()">
        <div class="sc-hub-card" style="width:100%;max-width:780px;max-height:90vh;overflow-y:auto;box-shadow:0 20px 50px rgba(15,23,42,.3);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px;">
            <div>
              <h3 style="margin:0;font-size:17px;color:#0f2744;">Agente Silencioso Sidecreer</h3>
              <p style="margin:4px 0 0;font-size:12px;color:#475569;">Podés instalarlo en 2, 3 o más PCs de oficina con Google Chrome. Solo 1 PC sincroniza a la vez; si se apaga, otra toma el relevo automáticamente.</p>
            </div>
            <button type="button" class="mp-btn" aria-label="Cerrar" onclick="window.sidecreerHubCerrarModalAgente()">×</button>
          </div>

          <div style="padding:12px 14px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;margin-bottom:14px;">
            <div style="font-size:13px;font-weight:800;color:#0f2744;margin-bottom:8px;">Instalar en una nueva computadora (3 pasos)</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;">
              <div style="flex:1;min-width:210px;">
                <label class="sc-hub-label" for="scNuevoAgenteNombre">1. Nombre de la PC (ej. PC-ADMIN-01, PC-CAJA-02)</label>
                <input id="scNuevoAgenteNombre" type="text" class="sc-hub-input" placeholder="PC-OFICINA-1" />
              </div>
              <button type="button" class="mp-btn mp-btn-primary" style="min-height:38px;" onclick="window.sidecreerHubCrearAgente()">Generar y Bajar Config</button>
              <a href="downloads/ammer-sidecreer-agent.zip?v=11" download="ammer-sidecreer-agent.zip" class="mp-btn" style="min-height:38px;text-decoration:none;">2. Bajar Instalador (.zip v1.8.1)</a>
            </div>
            <div style="font-size:11.5px;color:#475569;margin-top:8px;">
              <strong>3.</strong> Descomprimí el <code>.zip</code> en la PC Windows y hacé doble clic en <code>INSTALAR_AGENTE.bat</code>. Instala automáticamente todo lo necesario (incluyendo Node.js si falta, sin permisos de administrador), te pide usuario/clave de Sidecreer Pagos una sola vez y queda corriendo oculto al iniciar Windows.
            </div>
            ${state.agentes.some((a) => a.online && a.version_agente && String(a.version_agente) < '1.8.1')
              ? `<div style="margin-top:10px;padding:9px 12px;border-radius:9px;background:#fffbeb;border:1px solid #f59e0b;font-size:12px;color:#92400e;">
                   ⚠️ <strong>Actualización disponible (v1.8.1):</strong> tenés al menos una PC conectada con una versión anterior del agente. Descargá el nuevo <code>.zip v1.8.1</code> y ejecutá <code>INSTALAR_AGENTE.bat</code> para incluir el 100% de las operaciones del día actual y todos los Links Enviados (conserva tu configuración actual).
                 </div>`
              : ''}
            ${recienCreado}
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <strong style="font-size:13px;color:#0f2744;">💻 PCs registradas (${state.resumenAgentes.online} en línea de ${state.resumenAgentes.activos} activas)</strong>
            <div style="display:flex;gap:8px;">
              <button type="button" class="mp-btn" style="font-size:12px;" onclick="window.sidecreerHubPingAgente()">Probar Conexión (Ping)</button>
              <button type="button" class="mp-btn" style="font-size:12px;" onclick="window.sidecreerHubRefrescarAgentes()">Actualizar</button>
            </div>
          </div>

          ${state.agentes.length
            ? `<div class="mpmvp-table-wrap"><table class="mpmvp-table" style="width:100%;font-size:12.5px;"><thead><tr><th>Computadora</th><th>Estado</th><th>Último Pulso</th><th>Última Sync OK</th><th>Acción</th></tr></thead><tbody>${agRows}</tbody></table></div>`
            : `<div class="mpmvp-empty" style="padding:18px;text-align:center;color:#64748b;">Todavía no registraste ninguna computadora. Creá tu primera PC arriba para descargar <code>agente_config.json</code>.</div>`}
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // ACCIONES EXPUESTAS EN WINDOW
  // ==========================================================================
  global.mountEvaluacionesSidecreerPanel = async function (containerOrId) {
    state.containerId = containerOrId || 'mpMvpPanel_evaluaciones_sidecreer';
    if (global.SidecreerLiquidacionMensual && typeof global.SidecreerLiquidacionMensual.init === 'function') {
      global.SidecreerLiquidacionMensual.init(render);
    }
    await cargarConfig();
    const tareas = [cargarEvaluaciones(false), cargarPortalData(), cargarAgentes()];
    if (global.SidecreerLiquidacionMensual && typeof global.SidecreerLiquidacionMensual.cargarHistorial === 'function') {
      tareas.push(global.SidecreerLiquidacionMensual.cargarHistorial(true));
    }
    await Promise.all(tareas);
    const act = await _apiFetch('/api/sidecreer/lotes/activo').catch(() => null);
    if (act && act.lote) {
      state.loteActivo = act.lote;
      _iniciarPollingLote();
    }
    render();
  };

  global.sidecreerHubAbrirModalAgente = async function () {
    state.modalAgenteAbierto = true;
    await cargarAgentes();
    render();
  };

  global.sidecreerHubCerrarModalAgente = function () {
    state.modalAgenteAbierto = false;
    state.nuevoAgenteCreado = null;
    render();
  };

  global.sidecreerHubRefrescarAgentes = async function () {
    await cargarAgentes();
    render();
  };

  global.sidecreerHubCrearAgente = async function () {
    const inp = document.getElementById('scNuevoAgenteNombre');
    const nombrePc = ((inp && inp.value) || '').trim();
    if (nombrePc.length < 2) {
      _toast('⚠️ Ingresá un nombre para la PC (ej. PC-ADMIN-01).');
      return;
    }
    try {
      const res = await _apiFetch('/api/sidecreer/agentes/crear', {
        method: 'POST',
        body: JSON.stringify({ nombre_pc: nombrePc }),
      });
      const cfgObj = {
        nombre_pc: nombrePc,
        api_base: _apiBase(),
        agent_token: res.agent_token,
        auto_sync: true,
      };
      const blob = new Blob([JSON.stringify(cfgObj, null, 2)], { type: 'application/json;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'agente_config.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      state.nuevoAgenteCreado = { nombre_pc: nombrePc };
      await cargarAgentes();
      _toast('✅ agente_config.json descargado para ' + nombrePc);
      render();
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  };

  global.sidecreerHubRevocarAgente = async function (agenteId) {
    try {
      await _apiFetch('/api/sidecreer/agentes/' + encodeURIComponent(agenteId), { method: 'DELETE' });
      await cargarAgentes();
      _toast('🔒 Agente revocado. Esa PC ya no podrá sincronizar.');
      render();
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  };

  global.sidecreerHubSincronizarEnFondo = async function (tipo, forzarPrueba) {
    try {
      const esPrueba = forzarPrueba === true;
      const res = await _apiFetch('/api/sidecreer/portal/jobs', {
        method: 'POST',
        body: JSON.stringify({
          tipo: tipo || 'SYNC_TODO',
          es_prueba: esPrueba,
          fecha_desde: '01/01/2025',
        }),
      });
      state.jobEnCurso = res.job;
      _iniciarPollingJob(res.job.id);
      if (Number(res.agentes_online || 0) === 0) {
        _toast('⏳ Solicitud encolada. Instalá o encendé al menos 1 PC con el Agente Silencioso para procesarla.');
      } else {
        _toast('🔄 Sincronización real enviada a tu Agente Silencioso en segundo plano...');
      }
      render();
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  };

  global.sidecreerHubPingAgente = async function () {
    await global.sidecreerHubSincronizarEnFondo('PING_TEST', false);
  };

  global.sidecreerHubSubtab = async function (tab) {
    state.subtab = tab;
    if (tab === 'portal') await cargarPortalData();
    if (tab === 'liquidacion_mensual' && global.SidecreerLiquidacionMensual) {
      if (typeof global.SidecreerLiquidacionMensual.init === 'function') {
        global.SidecreerLiquidacionMensual.init(render);
      }
      if (typeof global.SidecreerLiquidacionMensual.cargarHistorial === 'function') {
        await global.SidecreerLiquidacionMensual.cargarHistorial(false);
      }
    }
    render();
  };

  global.sidecreerHubPortalTab = function (t) {
    state.portalTab = t;
    render();
  };

  global.sidecreerHubToggleModo = function (esPruebas) {
    state.modoPruebas = Boolean(esPruebas);
    _toast(state.modoPruebas ? '🧪 Modo Pruebas (Sandbox) activado.' : '🟢 Modo Operativo Real activado.');
    render();
  };

  global.sidecreerHubEvaluarIndividual = async function () {
    const tarjeta = (document.getElementById('scEvalTarjeta') || {}).value || '';
    const dni = (document.getElementById('scEvalDni') || {}).value || '';
    const nombre = (document.getElementById('scEvalNombre') || {}).value || '';
    const venc = (document.getElementById('scEvalVenc') || {}).value || '';
    const suplente = Boolean((document.getElementById('scEvalSuplente') || {}).checked);
    const quiebra = Boolean((document.getElementById('scEvalQuiebra') || {}).checked);
    try {
      const res = await _apiFetch('/api/sidecreer/evaluar-individual', {
        method: 'POST',
        body: JSON.stringify({
          numero_tarjeta: tarjeta || null,
          dni: dni || null,
          apellido_nombre: nombre || null,
          vencimiento: venc || null,
          suplente_salud: suplente,
          alerta_quiebra: quiebra,
          modo: state.modoPruebas ? 'SANDBOX' : 'REAL',
        }),
      });
      _toast(res.ok ? '✅ Evaluación Sidecreer registrada.' : '⚠️ Evaluación registrada con observación.');
      await cargarEvaluaciones(false);
      render();
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  };

  global.sidecreerHubLeerCsv = function (input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.archivoCsvNombre = file.name;
      state.colaCsv = _parsearCsvTarjetas(reader.result || '');
      _toast(state.colaCsv.length ? `📄 ${state.colaCsv.length} tarjetas listas para evaluar.` : '⚠️ No se detectaron tarjetas válidas (12-16 dígitos).');
      render();
    };
    reader.readAsText(file, 'utf-8');
  };

  global.sidecreerHubLanzarLoteCsv = async function () {
    if (!state.colaCsv.length) return;
    const delayMs = Number((document.getElementById('scLoteDelayMs') || {}).value || (state.modoPruebas ? 40 : 4500));
    const omitirH = Number((document.getElementById('scLoteOmitirH') || {}).value || 0);
    try {
      const res = await _apiFetch('/api/sidecreer/lotes', {
        method: 'POST',
        body: JSON.stringify({
          origen: 'CSV',
          archivo_nombre: state.archivoCsvNombre || 'lote_sidecreer.csv',
          modo_ejecucion: state.modoPruebas ? 'SANDBOX' : 'REAL',
          delay_ms: delayMs,
          omitir_recientes_horas: omitirH,
          items: state.colaCsv,
        }),
      });
      state.loteActivo = res.lote;
      state.colaCsv = [];
      _iniciarPollingLote();
      _toast('🚀 Lote Sidecreer iniciado en segundo plano.');
      render();
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  };

  global.sidecreerHubLanzarLotePadron = async function () {
    const delayMs = Number((document.getElementById('scLoteDelayMs') || {}).value || (state.modoPruebas ? 40 : 4500));
    const omitirH = Number((document.getElementById('scLoteOmitirH') || {}).value || 24);
    try {
      const res = await _apiFetch('/api/sidecreer/lotes', {
        method: 'POST',
        body: JSON.stringify({
          origen: 'PADRON_ASOCIADOS',
          archivo_nombre: 'Padron_Sidecreer_AMMER',
          modo_ejecucion: state.modoPruebas ? 'SANDBOX' : 'REAL',
          delay_ms: delayMs,
          omitir_recientes_horas: omitirH,
          items: [],
        }),
      });
      state.loteActivo = res.lote;
      _iniciarPollingLote();
      _toast('👥 Evaluando padrón Sidecreer de AMMER...');
      render();
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  };

  global.sidecreerHubCancelarLote = async function (loteId) {
    try {
      const res = await _apiFetch('/api/sidecreer/lotes/' + encodeURIComponent(loteId) + '/cancelar', { method: 'POST' });
      state.loteActivo = res.lote;
      _detenerPollingLote();
      _toast('⏹️ Cancelación de lote solicitada.');
      render();
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  };

  global.sidecreerHubDescargarPlantilla = function () {
    const csv = [
      'numero_tarjeta;dni;apellido_nombre;vencimiento;suplente_salud',
      '5049620012345671;30111222;PEREZ JUAN CARLOS;12/28;NO',
      '5049620012345670;32444555;GOMEZ LAURA MARIA;03/27;SI',
      '5049620012345678;28999111;LOPEZ ROBERTO;01/26;NO',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'PLANTILLA_EVALUACIONES_SIDECREER.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  };

  global.sidecreerHubExportarCsv = function () {
    const cols = ['tarjeta_enmascarada', 'dni', 'apellido_nombre', 'estado', 'saldo_cuotas', 'saldo_contado', 'cuota_objetivo_sugerida', 'vencimiento', 'ultima_consulta_en'];
    const lines = [cols.join(';')];
    for (const ev of state.evaluaciones) {
      lines.push(cols.map((c) => '"' + String(ev[c] == null ? '' : ev[c]).replace(/"/g, '""') + '"').join(';'));
    }
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'EVALUACIONES_SIDECREER_AMMER.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  };

  global.sidecreerHubFiltrar = async function (campo, val) {
    if (campo === 'q') state.filtroQ = val;
    if (campo === 'disp') state.filtroSoloDisp = Boolean(val);
    if (campo === 'venc') state.filtroPorVencer = Boolean(val);
    await cargarEvaluaciones(true);
    render();
  };

  global.sidecreerHubRefrescar = async function () {
    await cargarEvaluaciones(false);
    render();
  };

  global.sidecreerHubEliminarEval = async function (clave) {
    try {
      await _apiFetch('/api/sidecreer/evaluaciones/' + encodeURIComponent(clave), { method: 'DELETE' });
      await cargarEvaluaciones(true);
      render();
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  };

  global.sidecreerHubSimularCuota = function (cuotaSug, maxCuotas) {
    try {
      if (typeof global.cambiarPestana === 'function') global.cambiarPestana('view-simulador');
      if (typeof global.setModo === 'function') global.setModo('cuota');
      if (typeof global.setQuickAmount === 'function') global.setQuickAmount(Math.floor(Number(cuotaSug || 0)));
      _toast(`⚡ Cuota Objetivo cargada con $ ${Math.floor(Number(cuotaSug || 0)).toLocaleString('es-AR')} (máx. ${maxCuotas} cuotas).`);
    } catch (_) {}
  };

  global.sidecreerHubIrLinkPago = function (dni, nombre, cuotaSug, suplente, quiebra) {
    state.subtab = 'link_pago';
    render();
    setTimeout(() => {
      const setVal = (id, v) => { const el = document.getElementById(id); if (el && v != null && v !== '') el.value = String(v); };
      setVal('scLinkDni', dni);
      setVal('scLinkNombre', nombre);
      if (cuotaSug > 0) {
        setVal('scLinkCuota', cuotaSug);
        setVal('scLinkDisp', cuotaSug);
      }
      const cSup = document.getElementById('scLinkSuplente');
      if (cSup) cSup.checked = Boolean(suplente);
      const cQ = document.getElementById('scLinkQuiebra');
      if (cQ) cQ.checked = Boolean(quiebra);
    }, 30);
  };

  global.sidecreerHubAbrirPortalSplit = function () {
    if (state.extDetectada) {
      global.postMessage(
        { type: 'AMMER_OPEN_SPLIT_URL', url: SIDECREER_PORTAL_URL, payload: { origen: 'evaluaciones_sidecreer' } },
        global.location.origin
      );
      _toast('📑 Abriendo Sidecreer Pagos en Vista Dividida...');
    } else {
      global.open(SIDECREER_PORTAL_URL, '_blank', 'noopener,noreferrer');
    }
  };

  global.sidecreerHubImportarMovimientos = async function (input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('archivo', file);
    try {
      const res = await _apiFetch('/api/sidecreer/portal/importar-archivo?es_prueba=' + (state.modoPruebas ? 'true' : 'false'), {
        method: 'POST',
        body: fd,
      });
      _toast(`✅ Movimientos importados: ${res.total} ops (${res.duplicados_sospechosos} posibles duplicados, ${res.rechazadas} rechazadas).`);
      await cargarPortalData();
      render();
    } catch (err) {
      _toast('⚠️ ' + err.message);
    } finally {
      input.value = '';
    }
  };

  function _renderPreservandoFoco(inputId) {
    let selStart = null;
    let selEnd = null;
    const prev = inputId && typeof document !== 'undefined' ? document.getElementById(inputId) : null;
    if (prev && typeof prev.selectionStart === 'number') {
      selStart = prev.selectionStart;
      selEnd = prev.selectionEnd;
    }
    render();
    if (inputId && typeof document !== 'undefined') {
      const next = document.getElementById(inputId);
      if (next) {
        next.focus();
        if (selStart !== null && typeof next.setSelectionRange === 'function') {
          try { next.setSelectionRange(selStart, selEnd); } catch (_) {}
        }
      }
    }
  }

  global.sidecreerHubToggleAlertasOps = function (solo) {
    state.filtroOpsSoloAlertas = Boolean(solo);
    state.opsPage = 1;
    render();
  };

  global.sidecreerHubSetFiltroOps = function (campo, valor) {
    if (
      campo === 'filtroOpsSoloAlertas' ||
      campo === 'filtroOpsSoloReales' ||
      campo === 'filtroOpsSoloSinVincular'
    ) {
      state[campo] = Boolean(valor);
    } else {
      state[campo] = String(valor == null ? '' : valor);
    }
    state.opsPage = 1;
    if (campo === 'filtroOpsQ') _renderPreservandoFoco('scFiltroOpsQ');
    else render();
  };

  global.sidecreerHubSetFiltroLinks = function (campo, valor) {
    state[campo] = String(valor == null ? '' : valor);
    state.linksPage = 1;
    if (campo === 'filtroLinksQ') _renderPreservandoFoco('scFiltroLinksQ');
    else render();
  };

  global.sidecreerHubSetOpsPage = function (p) {
    state.opsPage = Math.max(1, Number(p) || 1);
    render();
  };

  global.sidecreerHubSetOpsPageSize = function (sz) {
    state.opsPageSize = Math.max(1, Number(sz) || 25);
    state.opsPage = 1;
    render();
  };

  global.sidecreerHubSetLinksPage = function (p) {
    state.linksPage = Math.max(1, Number(p) || 1);
    render();
  };

  global.sidecreerHubSetLinksPageSize = function (sz) {
    state.linksPageSize = Math.max(1, Number(sz) || 25);
    state.linksPage = 1;
    render();
  };

  global.sidecreerHubLimpiarFiltrosPortal = function () {
    state.filtroOpsQ = '';
    state.filtroOpsMes = '';
    state.filtroOpsDesde = '';
    state.filtroOpsHasta = '';
    state.filtroOpsResultado = '';
    state.filtroOpsCuotas = '';
    state.filtroOpsSoloAlertas = false;
    state.filtroOpsSoloReales = false;
    state.filtroOpsSoloSinVincular = false;
    state.ordenOps = 'fecha_desc';
    state.opsPage = 1;
    state.filtroLinksQ = '';
    state.filtroLinksMes = '';
    state.linksPage = 1;
    render();
  };

  global.sidecreerHubExportarOpsCsv = function () {
    const { filtradas } = _filtrarYOrdenarOperaciones();
    if (!filtradas.length) {
      _toast('No hay movimientos para exportar con los filtros actuales.');
      return;
    }
    const headers = [
      'Fecha', 'Nro Transaccion', 'Nro Autorizacion', 'Importe', 'Plan', 'Cuotas',
      'Tarjeta', 'Asociado', 'DNI', 'Origen', 'Comercio', 'Resultado', 'Posible Doble Cobro', 'Es Prueba',
    ];
    const escCsv = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const lines = [headers.join(';')];
    for (const op of filtradas) {
      lines.push(
        [
          op.fecha_operacion || '',
          op.nro_transaccion || '',
          op.nro_autorizacion || '',
          op.importe != null ? String(op.importe).replace('.', ',') : '',
          op.codigo_plan || '',
          op.cuotas || '',
          op.tarjeta_enmascarada || '',
          op.asociado_nombre || '',
          op.asociado_dni || '',
          op.origen_pago || '',
          op.comercio_asociado || '',
          op.resultado || '',
          op.es_duplicado_sospechoso ? 'SI' : 'NO',
          op.es_prueba ? 'SI' : 'NO',
        ]
          .map(escCsv)
          .join(';')
      );
    }
    const sufijo = state.filtroOpsMes || new Date().toISOString().slice(0, 10);
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sidecreer_operaciones_${sufijo}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    _toast(`📊 Exportados ${filtradas.length} movimientos a CSV.`);
  };

  global.sidecreerHubRefrescarPortal = async function () {
    await cargarPortalData();
    render();
  };

  function _leerFormLinkPago() {
    const cuota = Number((document.getElementById('scLinkCuota') || {}).value || 0);
    const cuotas = Number((document.getElementById('scLinkCuotas') || {}).value || 12);
    const email = ((document.getElementById('scLinkEmail') || {}).value || '').trim();
    const dispRaw = (document.getElementById('scLinkDisp') || {}).value;
    const dni = ((document.getElementById('scLinkDni') || {}).value || '').trim();
    const nombre = ((document.getElementById('scLinkNombre') || {}).value || '').trim();
    const suplente = Boolean((document.getElementById('scLinkSuplente') || {}).checked);
    const quiebra = Boolean((document.getElementById('scLinkQuiebra') || {}).checked);
    return {
      cuota_mensual: cuota,
      cantidad_cuotas: cuotas,
      email_comercial: email,
      disponible_cuotas: dispRaw !== '' ? Number(dispRaw) : null,
      dni: dni || null,
      apellido_nombre: nombre || null,
      suplente_salud: suplente,
      alerta_quiebra: quiebra,
      es_prueba: Boolean(state.modoPruebas),
    };
  }

  function _detenerPollingLinkJob() {
    if (state.linkJobPollTimer) {
      clearInterval(state.linkJobPollTimer);
      state.linkJobPollTimer = null;
    }
  }

  function _iniciarPollingLinkJob(jobId) {
    _detenerPollingLinkJob();
    state.linkJobPollTimer = setInterval(async () => {
      try {
        const res = await _apiFetch('/api/sidecreer/portal/jobs/' + encodeURIComponent(jobId));
        if (res && res.job) {
          state.linkJobActivo = res.job;
          if (!['PENDIENTE', 'PROCESANDO'].includes(res.job.estado)) {
            _detenerPollingLinkJob();
            await cargarPortalData();
            if (res.job.estado === 'COMPLETADO') {
              _toast('✅ Link de Pago generado automáticamente y listo para enviar.');
            } else {
              _toast('⚠️ ' + (res.job.error_mensaje || 'Error generando Link de Pago.'));
            }
          }
          render();
        }
      } catch (_) {}
    }, 2500);
  }

  global.sidecreerHubGenerarLinkAuto = async function (forzarSinAgente) {
    const payload = _leerFormLinkPago();
    state.linkPreparado = null;
    state.linkSinAgenteAviso = null;
    const agOn = Number(state.resumenAgentes.online || 0);
    if (!forzarSinAgente && agOn === 0) {
      state.linkSinAgenteAviso = payload;
      render();
      return;
    }
    try {
      const res = await _apiFetch('/api/sidecreer/link-pago/generar', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      state.linkJobActivo = res.job || null;
      if (res.idempotente_reutilizado) {
        _toast('ℹ️ Ya existía una solicitud idéntica reciente; mostrando su estado.');
      } else {
        _toast('⚡ Solicitud enviada al Agente Silencioso. Generando link en segundo plano...');
      }
      if (state.linkJobActivo && ['PENDIENTE', 'PROCESANDO'].includes(state.linkJobActivo.estado)) {
        _iniciarPollingLinkJob(state.linkJobActivo.id);
      }
      render();
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  };

  global.sidecreerHubElegirSinAgente = async function (decision) {
    const saved = state.linkSinAgenteAviso;
    state.linkSinAgenteAviso = null;
    if (decision === 'manual') {
      await global.sidecreerHubPrepararLink();
      return;
    }
    if (!saved) return;
    try {
      const res = await _apiFetch('/api/sidecreer/link-pago/generar', {
        method: 'POST',
        body: JSON.stringify(saved),
      });
      state.linkJobActivo = res.job || null;
      _toast('⏳ Link pospuesto en cola automática: se generará apenas se encienda una PC agente.');
      if (state.linkJobActivo && ['PENDIENTE', 'PROCESANDO'].includes(state.linkJobActivo.estado)) {
        _iniciarPollingLinkJob(state.linkJobActivo.id);
      }
      render();
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  };

  global.sidecreerHubEnviarLinkWhatsapp = function (url, nombre, importe, cuotas) {
    if (!url) return;
    const saludo = nombre ? `Hola ${nombre}` : 'Hola';
    const detalle = importe
      ? ` por ${_pesos(importe)}${cuotas ? ' en ' + cuotas + ' cuotas (Plan 3)' : ''}`
      : '';
    const msg = `${saludo}, te compartimos el Link de Pago de tu Ayuda Económica Mutual Modelo (Convenio Sidecreer)${detalle}:\n\n${url}\n\nRecordá seleccionar siempre *Plan 3* y presionar una sola vez en Pagar.`;
    global.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener,noreferrer');
  };

  global.sidecreerHubEnviarLinkEmail = function (url, nombre, importe, cuotas, emailDestino) {
    if (!url) return;
    const saludo = nombre ? `Hola ${nombre}` : 'Hola';
    const detalle = importe
      ? ` por ${_pesos(importe)}${cuotas ? ' en ' + cuotas + ' cuotas (Plan 3)' : ''}`
      : '';
    const asunto = `Link de Pago Ayuda Económica · Mutual Modelo (Sidecreer)`;
    const cuerpo = `${saludo},\n\nTe compartimos el Link de Pago de tu Ayuda Económica Mutual Modelo (Convenio Sidecreer)${detalle}:\n\n${url}\n\nRecordá seleccionar siempre Plan 3 y presionar una sola vez en Pagar.\n\nMutual Modelo`;
    const mailto = `mailto:${encodeURIComponent(emailDestino || '')}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
    global.open(mailto, '_blank', 'noopener,noreferrer');
  };

  global.sidecreerHubAbrirEnviarLink = function (url, nombre, importe, cuotas, emailDestino) {
    if (!url) return;
    const elegirWa = typeof global.confirm === 'function'
      ? global.confirm('¿Enviar el Link de Pago por WhatsApp?\n\nAceptar = WhatsApp\nCancelar = Email')
      : true;
    if (elegirWa) {
      global.sidecreerHubEnviarLinkWhatsapp(url, nombre, importe, cuotas);
    } else {
      global.sidecreerHubEnviarLinkEmail(url, nombre, importe, cuotas, emailDestino);
    }
  };

  global.sidecreerHubAbrirVincular = function (tipo, clave, tarjeta, importe, esPrueba) {
    state.modalVincular = {
      tipo: tipo === 'link' ? 'link' : 'operacion',
      clave: String(clave || ''),
      tarjeta: String(tarjeta || ''),
      importe: Number(importe || 0),
      es_prueba: Boolean(esPrueba),
    };
    render();
    setTimeout(() => {
      const el = document.getElementById('scVincDni');
      if (el) el.focus();
    }, 30);
  };

  global.sidecreerHubCerrarVincular = function () {
    state.modalVincular = null;
    render();
  };

  global.sidecreerHubConfirmarVincular = async function () {
    const m = state.modalVincular;
    if (!m) return;
    const dni = ((document.getElementById('scVincDni') || {}).value || '').replace(/\D+/g, '');
    const nombre = ((document.getElementById('scVincNombre') || {}).value || '').trim();
    const recordar = Boolean((document.getElementById('scVincRecordar') || { checked: true }).checked);
    if (dni.length < 6) {
      _toast('⚠️ Ingresá un DNI válido (mínimo 6 dígitos).');
      return;
    }
    try {
      const path =
        m.tipo === 'link'
          ? '/api/sidecreer/portal/links/' + encodeURIComponent(m.clave) + '/vincular'
          : '/api/sidecreer/portal/operaciones/' + encodeURIComponent(m.clave) + '/vincular';
      const res = await _apiFetch(path, {
        method: 'PATCH',
        body: JSON.stringify({
          dni,
          apellido_nombre: nombre || null,
          es_prueba: m.es_prueba,
          recordar_tarjeta: recordar,
        }),
      });
      state.modalVincular = null;
      await cargarPortalData();
      const extra =
        res && res.operaciones_actualizadas > 1
          ? ` (${res.operaciones_actualizadas} operaciones de esta tarjeta vinculadas)`
          : '';
      _toast(`✅ Vinculado a ${(res && res.asociado_nombre) || ('DNI ' + dni)}${extra}.`);
      render();
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  };

  global.sidecreerHubAbrirFicha360 = function (dni) {
    const d = String(dni || '').replace(/\D+/g, '');
    if (!d) return;
    if (global.asociadoHub360 && typeof global.asociadoHub360.abrir === 'function') {
      global.asociadoHub360.abrir(d);
    } else if (typeof global.cambiarVistaPrincipal === 'function') {
      global.cambiarVistaPrincipal('ficha-asociado');
    }
  };

  global.sidecreerHubPrepararLink = async function () {
    const payload = _leerFormLinkPago();
    state.linkSinAgenteAviso = null;
    try {
      state.linkPreparado = await _apiFetch('/api/sidecreer/link-pago/preparar', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      render();
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  };

  global.sidecreerHubEnviarPrellenadoExt = function () {
    if (!state.linkPreparado || !state.linkPreparado.campos_portal) return;
    if (state.extDetectada) {
      global.postMessage(
        {
          type: 'AMMER_SIDECREER_PREFILL_LINK',
          url: SIDECREER_PORTAL_URL,
          campos: state.linkPreparado.campos_portal,
        },
        global.location.origin
      );
      _toast('🚀 Paquete enviado a la Extensión AMMER para pre-llenar Sidecreer Pagos (revisión manual obligatoria).');
    } else {
      global.sidecreerHubCopiarResumenLink();
      global.open(SIDECREER_PORTAL_URL, '_blank', 'noopener,noreferrer');
    }
  };

  global.sidecreerHubCopiarResumenLink = function () {
    if (!state.linkPreparado || !state.linkPreparado.campos_portal) return;
    const c = state.linkPreparado.campos_portal;
    const txt = [
      `Referencia: ${c.referencia}`,
      `Código: ${c.codigo_producto}`,
      `Nombre (Cuotas): ${c.nombre_producto}`,
      `Importe ($): ${c.importe_formateado}`,
      `Vigencia: ${c.fecha_vigencia}`,
      `Email Comercial: ${c.email_comercial}`,
      `Plan en Checkout: ${c.plan_checkout_obligatorio}`,
    ].join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).catch(() => {});
    }
    _toast('📋 Campos de Link de Pago copiados al portapapeles.');
  };

  global.sidecreerHubLimpiarSandbox = async function () {
    try {
      await _apiFetch('/api/sidecreer/sandbox/limpiar', { method: 'DELETE' });
      state.loteActivo = null;
      _detenerPollingLote();
      await Promise.all([cargarEvaluaciones(true), cargarPortalData()]);
      _toast('🗑️ Datos de prueba Sandbox eliminados.');
      render();
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  };

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('message', async (ev) => {
      if (!ev || ev.source !== global || !ev.data || ev.data.type !== 'AMMER_SIDECREER_SYNCED') return;
      await cargarPortalData();
      _toast('✅ Datos de Sidecreer Pagos sincronizados automáticamente desde tu navegador.');
      if (state.subtab === 'portal') render();
    });
  }

  // Exportación para pruebas unitarias en Node
  global.__SidecreerHubTestApi = {
    parsearCsvTarjetas: _parsearCsvTarjetas,
    parseFechaPortal: _parseFechaPortal,
    filtrarYOrdenarOperaciones: _filtrarYOrdenarOperaciones,
    filtrarYOrdenarLinks: _filtrarYOrdenarLinks,
    setState: (patch) => Object.assign(state, patch || {}),
  };
})(typeof window !== 'undefined' ? window : globalThis);
