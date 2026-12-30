// ============================================================================
// MÓDULO FRONTEND: LIQUIDACIÓN MENSUAL SIDECREER (AMMER — Mutual Modelo)
// Pestaña «Liquidación Mensual» dentro de Asociados / Evaluaciones y Carteras / SIDECREER
// Funcionalidades:
//   - Alta y procesamiento Python de TXT ancho fijo 130 caracteres (CRLF)
//   - Previsualización en seco (control previo y alerta de archivo duplicado)
//   - Validaciones obligatorias visibles (130 + CRLF, sin pies/AD- emparejados, cuadre)
//   - Descarga binaria exacta del archivo `_limpio.txt`, original y CSV de pares
//   - Historial persistente + ABM completo (Consulta, Detalle, Edición, Reprocesar, Baja 2 pasos)
// ============================================================================
(function (global) {
  'use strict';

  const ESTADOS_GESTION = [
    { value: 'PROCESADA', label: 'Procesada' },
    { value: 'EN_REVISION', label: 'En revisión' },
    { value: 'ENVIADA', label: 'Enviada' },
    { value: 'ACREDITADA', label: 'Acreditada' },
    { value: 'OBSERVADA', label: 'Observada' },
    { value: 'ANULADA', label: 'Anulada' },
  ];

  const liqState = {
    cargando: false,
    procesando: false,
    previsualizando: false,
    cargadoUnaVez: false,
    modoPersistencia: 'memoria',
    liquidaciones: [],
    periodosDisponibles: [],
    resumenKpis: {
      total: 0,
      total_historico: 0,
      importe_neto_acumulado: 0,
      cuadre_ok: 0,
      con_observaciones: 0,
      enviadas_o_acreditadas: 0,
      pares_eliminados_acumulados: 0,
      ad_huerfanos_acumulados: 0,
    },
    // Filtros del historial
    filtroQ: '',
    filtroPeriodo: '',
    filtroEstado: '',
    filtroCuadre: '',
    page: 1,
    pageSize: 15,
    // Formulario de nueva liquidación
    archivoSeleccionado: null,
    formNro: '',
    formPeriodo: _periodoActual(),
    formFecha: '',
    formEstado: '',
    formObservaciones: '',
    dragActivo: false,
    previsualizacion: null,
    ultimaProcesada: null,
    errorProceso: '',
    // Modales ABM
    modalDetalle: null,
    modalDetalleTab: 'resumen', // resumen | pares | huerfanos | pies
    modalEditar: null,
    archivoReproceso: null,
    reprocesando: false,
    modalEliminar: null,
    eliminarConfirmado: false,
    eliminando: false,
  };

  let _onRenderRequest = null;

  function _periodoActual() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }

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

  function _ico(name, size) {
    if (typeof global.uiIcon === 'function') {
      return global.uiIcon(name, { size: size || 15 });
    }
    return '';
  }

  function _toast(msg) {
    if (typeof global.showToast === 'function') global.showToast(msg);
    else console.info('[SIDECREER-LIQ]', msg);
  }

  function _pesos(val) {
    if (val === null || val === undefined || val === '') return '—';
    const n = Number(val);
    if (!Number.isFinite(n)) return '—';
    return '$ ' + n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function _entero(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return '0';
    return n.toLocaleString('es-AR');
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
    const resp = fn === global.fetch ? await fn(url, req) : await fn(url, req, 60000);
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error((data && (data.detail || data.mensaje || data.error)) || 'HTTP ' + resp.status);
    }
    return data;
  }

  function _notificarRender() {
    if (typeof _onRenderRequest === 'function') _onRenderRequest();
  }

  function extraerNroLiquidacionDesdeNombre(nombre) {
    const base = String(nombre || '').replace(/\\/g, '/').split('/').pop().trim();
    const m1 = base.match(/(?:nro|n°|num|numero)[.\s_-]*(\d+)/i);
    if (m1) return m1[1];
    const m2 = base.match(/(\d{4,})/);
    return m2 ? m2[1] : '';
  }

  function generarNombreLimpioPreview(nombre) {
    const base = String(nombre || '').replace(/\\/g, '/').split('/').pop().trim();
    if (!base) return 'LiquidacionSidecreer_limpio.txt';
    const stem = base.toLowerCase().endsWith('.txt') ? base.slice(0, -4) : base;
    return stem.toLowerCase().endsWith('_limpio') ? stem + '.txt' : stem + '_limpio.txt';
  }

  function _badgeEstadoGestion(estado) {
    const e = String(estado || 'PROCESADA').toUpperCase();
    if (e === 'ACREDITADA') return '<span class="mpmvp-badge mpmvp-badge--ok">Acreditada</span>';
    if (e === 'ENVIADA') return '<span class="mpmvp-badge mpmvp-badge--ok">Enviada</span>';
    if (e === 'PROCESADA') return '<span class="mpmvp-badge" style="background:#e8f1fa;color:#0f2744;border:1px solid #bfd7f2;">Procesada</span>';
    if (e === 'EN_REVISION') return '<span class="mpmvp-badge mpmvp-badge--warn">En revisión</span>';
    if (e === 'OBSERVADA') return '<span class="mpmvp-badge mpmvp-badge--warn">Observada</span>';
    if (e === 'ANULADA') return '<span class="mpmvp-badge mpmvp-badge--err">Anulada</span>';
    return '<span class="mpmvp-badge">' + _esc(e) + '</span>';
  }

  function _badgeCuadre(cuadreOk, estadoCuadre, huerfanos) {
    const est = String(estadoCuadre || (cuadreOk ? 'OK' : 'OBSERVADO')).toUpperCase();
    if (cuadreOk && est === 'OK') {
      return '<span class="mpmvp-badge mpmvp-badge--ok">Cuadre OK</span>';
    }
    if (Number(huerfanos || 0) > 0) {
      return `<span class="mpmvp-badge mpmvp-badge--warn tabular-nums">Observado (${Number(huerfanos)} AD- sin pareja)</span>`;
    }
    return '<span class="mpmvp-badge mpmvp-badge--err">Diferencia</span>';
  }

  function _asegurarEstilosLiq() {
    if (typeof document === 'undefined' || document.getElementById('sc-liq-styles')) return;
    const st = document.createElement('style');
    st.id = 'sc-liq-styles';
    st.textContent = `
      .sc-liq-mono { font-family: var(--font-mono, 'JetBrains Mono', monospace); font-variant-numeric: tabular-nums; }
      .sc-liq-grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 16px; }
      .sc-liq-kpi { background: var(--bg-surface, #ffffff); border: 1px solid var(--border-color, #cbd5e1); border-radius: 12px; padding: 14px 16px; }
      .sc-liq-kpi-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--text-muted, #475569); }
      .sc-liq-kpi-val { font-size: 22px; font-weight: 800; color: var(--color-primary, #0f2744); margin-top: 4px; }
      .sc-liq-kpi-sub { font-size: 12px; color: var(--text-muted, #475569); margin-top: 2px; }
      .sc-liq-dropzone {
        display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
        width: 100%; box-sizing: border-box; padding: 14px 16px; border-radius: 10px;
        border: 1.5px dashed #94a3b8; background: var(--bg-subtle, #f8fafc); cursor: pointer;
        transition: border-color .15s ease, background .15s ease;
      }
      .sc-liq-dropzone:hover, .sc-liq-dropzone--drag { border-color: #135596; background: #e8f1fa; }
      .sc-liq-val-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 8px; margin: 12px 0; }
      .sc-liq-val-item {
        display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; border-radius: 9px;
        border: 1px solid #cbd5e1; font-size: 12px; line-height: 1.4;
      }
      .sc-liq-val-item--ok { background: #ecfdf5; border-color: #a7f3d0; color: #065f46; }
      .sc-liq-val-item--err { background: #fef2f2; border-color: #fecaca; color: #991b1b; }
      .sc-liq-summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px; margin-top: 10px; }
      .sc-liq-stat { padding: 10px 12px; border-radius: 9px; background: var(--bg-subtle, #f8fafc); border: 1px solid var(--border-color, #e2e8f0); }
      .sc-liq-stat-lbl { font-size: 11px; font-weight: 700; color: var(--text-muted, #475569); }
      .sc-liq-stat-val { font-size: 16px; font-weight: 800; color: var(--color-primary, #0f2744); margin-top: 2px; }
      .sc-liq-modal-backdrop {
        position: fixed; inset: 0; z-index: 9999; background: rgba(15, 23, 42, 0.56);
        display: flex; align-items: center; justify-content: center; padding: 16px;
      }
      .sc-liq-modal {
        background: var(--bg-surface, #ffffff); color: var(--text-main, #0f172a);
        border: 1px solid var(--border-color, #cbd5e1); border-radius: 14px;
        width: 100%; max-height: 88vh; overflow-y: auto; padding: 18px 20px;
        box-shadow: 0 20px 45px rgba(15, 39, 68, 0.22);
      }
      .sc-liq-pre {
        margin: 0; padding: 12px; border-radius: 9px; background: #0f172a; color: #e2e8f0;
        font-family: var(--font-mono, 'JetBrains Mono', monospace); font-size: 11.5px;
        overflow-x: auto; line-height: 1.5; white-space: pre;
      }
      .sc-liq-actions-cell { display: flex; gap: 6px; flex-wrap: nowrap; align-items: center; }
      .sc-liq-btn-inline { display: inline-flex; align-items: center; gap: 5px; }
      [data-theme="dark"] .sc-liq-dropzone { background: rgba(255,255,255,0.03); border-color: #475569; }
      [data-theme="dark"] .sc-liq-dropzone:hover, [data-theme="dark"] .sc-liq-dropzone--drag { background: rgba(59,130,246,0.14); border-color: #60a5fa; }
      [data-theme="dark"] .sc-liq-stat { background: rgba(255,255,255,0.03); border-color: #334155; }
    `;
    document.head.appendChild(st);
  }

  async function cargarHistorial(silencioso) {
    if (!silencioso) liqState.cargando = true;
    try {
      const params = new URLSearchParams();
      if (liqState.filtroQ) params.set('q', liqState.filtroQ);
      if (liqState.filtroPeriodo) params.set('periodo', liqState.filtroPeriodo);
      if (liqState.filtroEstado) params.set('estado', liqState.filtroEstado);
      if (liqState.filtroCuadre) params.set('cuadre', liqState.filtroCuadre);
      const qs = params.toString();
      const data = await _apiFetch('/api/sidecreer/liquidaciones' + (qs ? '?' + qs : ''));
      liqState.liquidaciones = Array.isArray(data.liquidaciones) ? data.liquidaciones : [];
      liqState.periodosDisponibles = Array.isArray(data.periodos_disponibles) ? data.periodos_disponibles : [];
      liqState.resumenKpis = data.resumen_kpis || liqState.resumenKpis;
      liqState.modoPersistencia = data.modo_persistencia || 'memoria';
      liqState.cargadoUnaVez = true;
    } catch (err) {
      if (!silencioso) _toast('No se pudo cargar el historial de Liquidación Mensual: ' + err.message);
    } finally {
      liqState.cargando = false;
    }
  }

  function _renderValidacionesChecklist(validaciones) {
    const v = validaciones || {};
    const v1 = v.longitud_130_y_crlf || {};
    const v2 = v.sin_pies_ni_ad_emparejados || {};
    const v3 = v.cuadre_importes || {};

    const item = (ok, titulo, detalle) => `
      <div class="sc-liq-val-item ${ok ? 'sc-liq-val-item--ok' : 'sc-liq-val-item--err'}">
        <span style="flex-shrink:0;margin-top:1px;">${_ico(ok ? 'check' : 'alert', 15)}</span>
        <div>
          <div style="font-weight:700;">${_esc(titulo)}</div>
          <div style="opacity:.9;margin-top:2px;">${_esc(detalle)}</div>
        </div>
      </div>
    `;

    return `
      <div class="sc-liq-val-list">
        ${item(
          Boolean(v1.ok),
          '1. Formato 130 caracteres + CRLF',
          v1.ok
            ? `${_entero(v1.lineas_verificadas)} líneas verificadas · 130 chars exactos · CRLF sin línea en blanco final.`
            : ((v1.errores && v1.errores.join(' ')) || 'Error de longitud o saltos de línea.')
        )}
        ${item(
          Boolean(v2.ok),
          '2. Sin pies (2/3/4) ni AD - emparejados',
          v2.ok
            ? `0 registros pie en salida · ${_entero(v2.pares_emparejados_eliminados)} pares eliminados · ${_entero(v2.ad_huerfanos_en_salida)} AD - huérfanos.`
            : `Pies en salida: ${v2.pies_en_salida || 0} · AD - en salida: ${v2.ad_huerfanos_en_salida || 0}.`
        )}
        ${item(
          Boolean(v3.ok),
          '3. Cuadre exacto de importes',
          v3.detalle || (v3.ok ? 'Cuadre exacto OK.' : 'Se detectó diferencia en el cuadre.')
        )}
      </div>
    `;
  }

  function _renderResumenControlCard(datos, opciones) {
    const esPreview = Boolean(opciones && opciones.esPreview);
    const liqId = opciones && opciones.liqId ? String(opciones.liqId) : '';
    const m = esPreview
      ? (datos.metricas || {})
      : {
          total_lineas_originales: datos.total_lineas_originales,
          pies_eliminados_total: datos.pies_eliminados_total,
          pies_por_tipo: (datos.resumen_json && datos.resumen_json.pies_por_tipo) || {},
          pares_eliminados_total: datos.pares_eliminados_total,
          ad_huerfanos_total: datos.ad_huerfanos_total,
          ap_finales_total: datos.ap_finales_total,
          total_neto_original: datos.total_neto_original,
          total_registro_tipo_2: datos.total_registro_tipo_2,
          importe_total_final: datos.importe_total_final,
          diferencia_cuadre: datos.diferencia_cuadre,
          cuadre_ok: datos.cuadre_ok,
          cuadre_estado:
            (datos.resumen_json &&
              datos.resumen_json.validaciones &&
              datos.resumen_json.validaciones.cuadre_importes &&
              datos.resumen_json.validaciones.cuadre_importes.estado) ||
            (datos.cuadre_ok ? 'OK' : 'OBSERVADO'),
        };
    const resObj = esPreview ? (datos.resumen || {}) : (datos.resumen_json || {});
    const pies = m.pies_por_tipo || resObj.pies_por_tipo || {};
    const huerfanos = Array.isArray(resObj.ad_huerfanos) ? resObj.ad_huerfanos : [];
    const dup = esPreview ? datos.duplicado_existente : null;

    const bannerDup = dup
      ? `<div role="alert" style="margin-bottom:12px;padding:10px 12px;border-radius:9px;background:#fffbeb;border:1px solid #f59e0b;color:#92400e;font-size:12.5px;">
           <strong>Archivo ya procesado previamente:</strong> coincide por huella SHA-256 con la liquidación
           <span class="sc-liq-mono">Nro. ${_esc(dup.nro_liquidacion)}</span> (período ${_esc(dup.periodo)}, estado ${_esc(dup.estado)}).
           Podés cancelar o continuar si necesitás registrar una nueva versión.
         </div>`
      : '';

    const bannerHuerfanos = huerfanos.length > 0
      ? `<div role="alert" style="margin-top:10px;padding:10px 12px;border-radius:9px;background:#fffbeb;border:1px solid #f59e0b;color:#92400e;font-size:12.5px;">
           <strong>Atención — ${_entero(huerfanos.length)} registro(s) AD - sin pareja AP +:</strong>
           no se forzó el cruce. Revisalos en el detalle antes de remitir la liquidación.
         </div>`
      : '';

    return `
      <div class="sc-hub-card" style="margin-top:14px;border-color:${m.cuadre_ok ? '#a7f3d0' : '#f59e0b'};">
        ${bannerDup}
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h5 style="margin:0;font-size:14px;color:#0f2744;">
                ${esPreview ? 'Previsualización de Control (sin guardar)' : 'Liquidación Procesada y Guardada'}
              </h5>
              ${_badgeCuadre(m.cuadre_ok, m.cuadre_estado, m.ad_huerfanos_total)}
            </div>
            <div style="font-size:12px;color:#475569;margin-top:4px;">
              Salida: <span class="sc-liq-mono" style="font-weight:700;color:#0f2744;">${_esc(datos.archivo_limpio_nombre)}</span>
              · Encoding: <span class="sc-liq-mono">${_esc(datos.encoding_detectado || 'latin-1')}</span>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${!esPreview && liqId
              ? `<button type="button" class="mp-btn mp-btn-primary sc-liq-btn-inline" onclick="window.sidecreerLiqDescargar('${_esc(liqId)}','limpio')">
                   ${_ico('download', 14)} Descargar _limpio.txt
                 </button>
                 <button type="button" class="mp-btn sc-liq-btn-inline" onclick="window.sidecreerLiqAbrirDetalle('${_esc(liqId)}')">
                   ${_ico('eye', 14)} Ver Detalle y Pares
                 </button>`
              : ''}
            <button type="button" class="mp-btn sc-liq-btn-inline" onclick="window.sidecreerLiqCopiarResumenTexto(${esPreview ? "'preview'" : "'ultima'"})">
              ${_ico('clipboard', 14)} Copiar Resumen
            </button>
          </div>
        </div>

        ${_renderValidacionesChecklist(resObj.validaciones)}

        <div class="sc-liq-summary-grid">
          <div class="sc-liq-stat">
            <div class="sc-liq-stat-lbl">Líneas Originales</div>
            <div class="sc-liq-stat-val sc-liq-mono">${_entero(m.total_lineas_originales)}</div>
          </div>
          <div class="sc-liq-stat">
            <div class="sc-liq-stat-lbl">Pies Eliminados (2/3/4)</div>
            <div class="sc-liq-stat-val sc-liq-mono">${_entero(m.pies_eliminados_total)}</div>
            <div style="font-size:11px;color:#64748b;">T2: ${pies['2'] || 0} · T3: ${pies['3'] || 0} · T4: ${pies['4'] || 0}</div>
          </div>
          <div class="sc-liq-stat">
            <div class="sc-liq-stat-lbl">Pares AD- / AP+ Eliminados</div>
            <div class="sc-liq-stat-val sc-liq-mono">${_entero(m.pares_eliminados_total)}</div>
            <div style="font-size:11px;color:${Number(m.ad_huerfanos_total || 0) > 0 ? '#b45309' : '#64748b'};">
              ${_entero(Number(m.pares_eliminados_total || 0) * 2)} líneas · Huérfanos AD-: ${_entero(m.ad_huerfanos_total)}
            </div>
          </div>
          <div class="sc-liq-stat">
            <div class="sc-liq-stat-lbl">Registros AP+ Finales</div>
            <div class="sc-liq-stat-val sc-liq-mono">${_entero(m.ap_finales_total)}</div>
          </div>
          <div class="sc-liq-stat">
            <div class="sc-liq-stat-lbl">Importe Total Final</div>
            <div class="sc-liq-stat-val sc-liq-mono" style="color:#065f46;">${_pesos(m.importe_total_final)}</div>
            <div style="font-size:11px;color:#64748b;">Neto orig.: ${_pesos(m.total_neto_original)}</div>
          </div>
          <div class="sc-liq-stat">
            <div class="sc-liq-stat-lbl">Diferencia de Cuadre</div>
            <div class="sc-liq-stat-val sc-liq-mono" style="color:${Number(m.diferencia_cuadre || 0) === 0 ? '#065f46' : '#991b1b'};">
              ${_pesos(m.diferencia_cuadre)}
            </div>
            <div style="font-size:11px;color:#64748b;">
              ${m.total_registro_tipo_2 != null ? 'Reg. tipo 2: ' + _pesos(m.total_registro_tipo_2) : 'Control vs. neto algebraico'}
            </div>
          </div>
        </div>
        ${bannerHuerfanos}
      </div>
    `;
  }

  function _renderKpis() {
    const k = liqState.resumenKpis || {};
    return `
      <div class="sc-liq-grid-3">
        <div class="sc-liq-kpi">
          <div class="sc-liq-kpi-label">Liquidaciones en Historial</div>
          <div class="sc-liq-kpi-val sc-liq-mono">${_entero(k.total)}</div>
          <div class="sc-liq-kpi-sub">${_entero(k.enviadas_o_acreditadas)} enviada(s) / acreditada(s) · ${_entero(k.total_historico)} totales</div>
        </div>
        <div class="sc-liq-kpi">
          <div class="sc-liq-kpi-label">Importe Neto Limpio Acumulado</div>
          <div class="sc-liq-kpi-val sc-liq-mono" style="color:#065f46;">${_pesos(k.importe_neto_acumulado)}</div>
          <div class="sc-liq-kpi-sub">${_entero(k.pares_eliminados_acumulados)} pares AD- / AP+ depurados</div>
        </div>
        <div class="sc-liq-kpi">
          <div class="sc-liq-kpi-label">Control de Cuadre</div>
          <div class="sc-liq-kpi-val sc-liq-mono" style="color:${Number(k.con_observaciones || 0) > 0 ? '#b45309' : '#0f2744'};">
            ${_entero(k.cuadre_ok)} OK${Number(k.con_observaciones || 0) > 0 ? ` · ${_entero(k.con_observaciones)} obs.` : ''}
          </div>
          <div class="sc-liq-kpi-sub">${_entero(k.ad_huerfanos_acumulados)} AD- huérfanos en historial filtrado</div>
        </div>
      </div>
    `;
  }

  function _renderPanelNuevaLiquidacion() {
    const f = liqState.archivoSeleccionado;
    const nombreLimpioPrev = f ? generarNombreLimpioPreview(f.name) : '';
    const busy = liqState.procesando || liqState.previsualizando;

    return `
      <div class="sc-hub-card" style="margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
          <div>
            <h4 style="margin:0 0 4px;font-size:15px;color:#0f2744;">Procesar Nueva Liquidación Mensual SIDECREER</h4>
            <p style="margin:0;font-size:12.5px;color:#475569;">
              Subí el archivo TXT de ancho fijo (130 caracteres, CRLF). El servidor Python depura los pies <span class="sc-liq-mono">2/3/4</span>,
              empareja anulaciones <span class="sc-liq-mono">AD -</span> con <span class="sc-liq-mono">AP +</span> 1 a 1, valida el cuadre exacto y archiva el historial.
            </p>
          </div>
        </div>

        <label
          for="scLiqArchivoInput"
          class="sc-liq-dropzone ${liqState.dragActivo ? 'sc-liq-dropzone--drag' : ''}"
          ondragover="event.preventDefault(); window.sidecreerLiqSetDrag(true)"
          ondragleave="window.sidecreerLiqSetDrag(false)"
          ondrop="event.preventDefault(); window.sidecreerLiqOnDrop(event)"
        >
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="color:#135596;">${_ico('upload', 18)}</span>
            <div>
              <div style="font-weight:700;color:#0f2744;font-size:13px;">
                ${f ? _esc(f.name) : 'Seleccionar o arrastrar archivo TXT de Liquidación Sidecreer'}
              </div>
              <div style="font-size:11.5px;color:#475569;margin-top:2px;">
                ${f
                  ? `${_entero(f.size)} bytes · Salida esperada: <span class="sc-liq-mono">${_esc(nombreLimpioPrev)}</span>`
                  : 'Ejemplo: LiquidacionSidecreerNro <N>.txt · Ancho fijo 130 caracteres · CRLF'}
              </div>
            </div>
          </div>
          <span class="mp-btn" style="pointer-events:none;">${f ? 'Cambiar archivo' : 'Examinar .txt'}</span>
          <input
            id="scLiqArchivoInput"
            type="file"
            accept=".txt,text/plain"
            style="display:none;"
            onchange="window.sidecreerLiqOnFileChange(this)"
          />
        </label>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;margin-top:12px;">
          <div>
            <label class="sc-hub-label" for="scLiqNro">Nro. Liquidación</label>
            <input
              id="scLiqNro"
              type="text"
              class="sc-hub-input sc-liq-mono"
              value="${_esc(liqState.formNro)}"
              placeholder="Auto desde nombre del archivo"
              oninput="window.sidecreerLiqSetForm('formNro', this.value)"
            />
          </div>
          <div>
            <label class="sc-hub-label" for="scLiqPeriodo">Período (YYYY-MM)</label>
            <input
              id="scLiqPeriodo"
              type="month"
              class="sc-hub-input sc-liq-mono"
              value="${_esc(liqState.formPeriodo)}"
              onchange="window.sidecreerLiqSetForm('formPeriodo', this.value)"
            />
          </div>
          <div>
            <label class="sc-hub-label" for="scLiqFecha">Fecha Liquidación (opc.)</label>
            <input
              id="scLiqFecha"
              type="date"
              class="sc-hub-input sc-liq-mono"
              value="${_esc(liqState.formFecha)}"
              onchange="window.sidecreerLiqSetForm('formFecha', this.value)"
            />
          </div>
          <div>
            <label class="sc-hub-label" for="scLiqEstadoInicial">Estado Inicial</label>
            <select
              id="scLiqEstadoInicial"
              class="sc-hub-select"
              onchange="window.sidecreerLiqSetForm('formEstado', this.value)"
            >
              <option value="" ${liqState.formEstado === '' ? 'selected' : ''}>Automático según cuadre</option>
              ${ESTADOS_GESTION.map((e) => `<option value="${e.value}" ${liqState.formEstado === e.value ? 'selected' : ''}>${e.label}</option>`).join('')}
            </select>
          </div>
        </div>

        <div style="margin-top:10px;">
          <label class="sc-hub-label" for="scLiqObs">Observaciones de Gestión (opcional)</label>
          <input
            id="scLiqObs"
            type="text"
            class="sc-hub-input"
            value="${_esc(liqState.formObservaciones)}"
            placeholder="Nota interna para tesorería o control contable..."
            oninput="window.sidecreerLiqSetForm('formObservaciones', this.value)"
          />
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:14px;">
          <button
            type="button"
            class="mp-btn mp-btn-primary sc-liq-btn-inline"
            ${!f || busy ? 'disabled' : ''}
            onclick="window.sidecreerLiqProcesarYGuardar()"
          >
            ${_ico('check', 14)} ${liqState.procesando ? 'Procesando en Python...' : 'Procesar y Guardar Liquidación'}
          </button>
          <button
            type="button"
            class="mp-btn sc-liq-btn-inline"
            ${!f || busy ? 'disabled' : ''}
            onclick="window.sidecreerLiqPrevisualizar()"
          >
            ${_ico('search', 14)} ${liqState.previsualizando ? 'Validando...' : 'Previsualizar Control'}
          </button>
          ${f || liqState.previsualizacion || liqState.ultimaProcesada || liqState.errorProceso
            ? `<button type="button" class="mp-btn" onclick="window.sidecreerLiqLimpiarFormulario()">Limpiar</button>`
            : ''}
        </div>

        ${liqState.errorProceso
          ? `<div role="alert" style="margin-top:12px;padding:10px 12px;border-radius:9px;background:#fef2f2;border:1px solid #fca5a5;color:#991b1b;font-size:12.5px;">
               <strong>Error de validación:</strong> ${_esc(liqState.errorProceso)}
             </div>`
          : ''}

        ${liqState.previsualizacion ? _renderResumenControlCard(liqState.previsualizacion, { esPreview: true }) : ''}
        ${liqState.ultimaProcesada ? _renderResumenControlCard(liqState.ultimaProcesada, { esPreview: false, liqId: liqState.ultimaProcesada.id }) : ''}

        <details class="ui-accordion" style="margin-top:14px;">
          <summary style="cursor:pointer;font-size:12.5px;font-weight:700;color:#0f2744;padding:6px 0;">
            Especificación técnica de limpieza y validaciones aplicadas (130 chars / CRLF)
          </summary>
          <div style="font-size:12px;color:#475569;padding:8px 0 4px;line-height:1.55;">
            <ul style="margin:0;padding-left:18px;">
              <li><strong>Pies eliminados:</strong> registros con pos. 1 (<span class="sc-liq-mono">[0]</span>) igual a <span class="sc-liq-mono">2</span>, <span class="sc-liq-mono">3</span> o <span class="sc-liq-mono">4</span> (se toma tipo <span class="sc-liq-mono">2</span> para control).</li>
              <li><strong>Cruce 1 a 1 (<span class="sc-liq-mono">AD -</span> ↔ <span class="sc-liq-mono">AP +</span>, pos. 82 <span class="sc-liq-mono">[81]</span>):</strong> clave compuesta por Cupón <span class="sc-liq-mono">[50:64]</span>, Nro. cuota <span class="sc-liq-mono">[66:68]</span>, Importe <span class="sc-liq-mono">[68:81]</span> y Tarjeta <span class="sc-liq-mono">[88:107]</span>.</li>
              <li><strong>Excluidos de la clave:</strong> <span class="sc-liq-mono">cant_cuotas [64:66]</span> y <span class="sc-liq-mono">fecha_orig [31:39]</span>.</li>
              <li><strong>Salida estricta:</strong> orden original preservado, 130 caracteres exactos por línea sin recortar relleno, saltos <span class="sc-liq-mono">CRLF (\r\n)</span>, sin línea en blanco final y sufijo <span class="sc-liq-mono">_limpio.txt</span>.</li>
            </ul>
          </div>
        </details>
      </div>
    `;
  }

  function _renderPaginacionHistorial(total) {
    if (!total) return '';
    const size = Number(liqState.pageSize) || 15;
    const totalPages = size >= 999999 ? 1 : Math.max(1, Math.ceil(total / size));
    const cur = Math.min(Math.max(1, Number(liqState.page) || 1), totalPages);
    const from = (cur - 1) * (size >= 999999 ? total : size) + 1;
    const to = size >= 999999 ? total : Math.min(total, cur * size);

    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid #e2e8f0;font-size:12px;color:#475569;">
        <div class="sc-liq-mono">Mostrando <strong>${from}–${to}</strong> de <strong>${total}</strong> liquidaciones</div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <label for="scLiqPageSize" style="display:inline-flex;align-items:center;gap:4px;">
            Por página:
            <select id="scLiqPageSize" class="sc-hub-select" style="min-height:30px;padding:2px 6px;font-size:12px;width:auto;" onchange="window.sidecreerLiqSetPageSize(this.value)">
              ${[15, 25, 50, 999999].map((n) => `<option value="${n}" ${size === n ? 'selected' : ''}>${n >= 999999 ? 'Todas' : n}</option>`).join('')}
            </select>
          </label>
          <button type="button" class="mp-btn" style="min-height:30px;padding:4px 8px;font-size:12px;" ${cur <= 1 ? 'disabled' : ''} onclick="window.sidecreerLiqSetPage(${cur - 1})">Anterior</button>
          <span class="sc-liq-mono" style="padding:0 6px;font-weight:700;color:#0f2744;">Pág. ${cur} / ${totalPages}</span>
          <button type="button" class="mp-btn" style="min-height:30px;padding:4px 8px;font-size:12px;" ${cur >= totalPages ? 'disabled' : ''} onclick="window.sidecreerLiqSetPage(${cur + 1})">Siguiente</button>
        </div>
      </div>
    `;
  }

  function _renderHistorialAbm() {
    const lista = liqState.liquidaciones || [];
    const size = Number(liqState.pageSize) || 15;
    const totalPages = size >= 999999 ? 1 : Math.max(1, Math.ceil(lista.length / size));
    const cur = Math.min(Math.max(1, Number(liqState.page) || 1), totalPages);
    const slice = size >= 999999 ? lista : lista.slice((cur - 1) * size, cur * size);

    const hayFiltros = Boolean(liqState.filtroQ || liqState.filtroPeriodo || liqState.filtroEstado || liqState.filtroCuadre);

    const rowsHtml = slice.length
      ? slice
          .map((item) => {
            const rc = item.resumen_compacto || {};
            const huerf = Number(item.ad_huerfanos_total || 0);
            return `
              <tr>
                <td>
                  <div class="sc-liq-mono" style="font-weight:800;color:#0f2744;">${_esc(item.periodo || '—')}</div>
                  <div class="sc-liq-mono" style="font-size:11.5px;color:#475569;">Nro. ${_esc(item.nro_liquidacion || '—')}</div>
                </td>
                <td>
                  <div class="sc-liq-mono" style="font-size:12px;font-weight:700;color:#0f2744;">${_esc(item.archivo_limpio_nombre)}</div>
                  <div style="font-size:11px;color:#64748b;">Orig.: ${_esc(item.archivo_original_nombre)}</div>
                  ${item.observaciones ? `<div style="font-size:11px;color:#475569;margin-top:2px;">${_esc(item.observaciones)}</div>` : ''}
                </td>
                <td class="sc-liq-mono" style="font-size:12px;white-space:nowrap;">
                  <div><strong>${_entero(item.ap_finales_total)}</strong> AP+ finales</div>
                  <div style="font-size:11px;color:#64748b;">
                    Orig: ${_entero(item.total_lineas_originales)} · Pies: ${_entero(item.pies_eliminados_total)} · Pares: ${_entero(item.pares_eliminados_total)}
                  </div>
                </td>
                <td class="sc-liq-mono" style="font-weight:800;color:#065f46;white-space:nowrap;">
                  ${_pesos(item.importe_total_final)}
                  <div style="font-size:11px;font-weight:500;color:#64748b;">Neto: ${_pesos(item.total_neto_original)}</div>
                </td>
                <td>${_badgeCuadre(item.cuadre_ok, rc.cuadre_estado, huerf)}</td>
                <td>${_badgeEstadoGestion(item.estado)}</td>
                <td style="font-size:11.5px;color:#475569;white-space:nowrap;">
                  <div>${_fechaAr(item.creado_en)}</div>
                  <div>${_esc(item.creado_por || 'operador')}</div>
                </td>
                <td>
                  <div class="sc-liq-actions-cell">
                    <button
                      type="button"
                      class="mp-btn mp-btn-primary sc-liq-btn-inline"
                      style="min-height:32px;padding:4px 10px;font-size:12px;"
                      title="Descargar archivo _limpio.txt (130 caracteres, CRLF)"
                      onclick="window.sidecreerLiqDescargar('${_esc(item.id)}','limpio')"
                    >
                      ${_ico('download', 13)} Limpio
                    </button>
                    <button
                      type="button"
                      class="mp-btn sc-liq-btn-inline"
                      style="min-height:32px;padding:4px 8px;font-size:12px;"
                      title="Ver resumen de control, validaciones y pares eliminados"
                      aria-label="Ver detalle de liquidación ${_esc(item.nro_liquidacion)}"
                      onclick="window.sidecreerLiqAbrirDetalle('${_esc(item.id)}')"
                    >
                      ${_ico('eye', 13)}
                    </button>
                    <button
                      type="button"
                      class="mp-btn sc-liq-btn-inline"
                      style="min-height:32px;padding:4px 8px;font-size:12px;"
                      title="Editar estado, período, observaciones o reprocesar"
                      aria-label="Editar liquidación ${_esc(item.nro_liquidacion)}"
                      onclick="window.sidecreerLiqAbrirEditar('${_esc(item.id)}')"
                    >
                      ${_ico('edit', 13)}
                    </button>
                    <button
                      type="button"
                      class="mp-btn"
                      style="min-height:32px;padding:4px 8px;font-size:12px;color:#991b1b;border-color:#fecaca;"
                      title="Eliminar liquidación del historial"
                      aria-label="Eliminar liquidación ${_esc(item.nro_liquidacion)}"
                      onclick="window.sidecreerLiqAbrirEliminar('${_esc(item.id)}')"
                    >
                      Baja
                    </button>
                  </div>
                </td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="8" style="text-align:center;padding:24px;color:#64748b;font-size:13px;">
           ${liqState.cargando
             ? 'Cargando historial de liquidaciones...'
             : (hayFiltros
                 ? 'No hay liquidaciones que coincidan con los filtros seleccionados.'
                 : 'Todavía no hay liquidaciones mensuales guardadas. Subí un archivo TXT arriba para registrar la primera.')}
         </td></tr>`;

    return `
      <div class="sc-hub-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <div>
            <h4 style="margin:0;font-size:15px;color:#0f2744;">Historial y ABM de Liquidaciones Mensuales</h4>
            <div style="font-size:12px;color:#64748b;margin-top:2px;">
              Persistencia: <span class="sc-liq-mono">${_esc(liqState.modoPersistencia)}</span> · Descargá archivos limpios u originales en cualquier momento.
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${hayFiltros ? `<button type="button" class="mp-btn" onclick="window.sidecreerLiqLimpiarFiltros()">Limpiar filtros</button>` : ''}
            <button type="button" class="mp-btn sc-liq-btn-inline" onclick="window.sidecreerLiqRefrescar()">
              ${_ico('refresh', 14)} Actualizar
            </button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-bottom:12px;">
          <div>
            <label class="sc-hub-label" for="scLiqFiltroQ">Buscar</label>
            <input
              id="scLiqFiltroQ"
              type="search"
              class="sc-hub-input"
              value="${_esc(liqState.filtroQ)}"
              placeholder="Nro., archivo, nota u operador..."
              oninput="window.sidecreerLiqSetFiltro('filtroQ', this.value)"
            />
          </div>
          <div>
            <label class="sc-hub-label" for="scLiqFiltroPeriodo">Período</label>
            <select
              id="scLiqFiltroPeriodo"
              class="sc-hub-select"
              onchange="window.sidecreerLiqSetFiltro('filtroPeriodo', this.value)"
            >
              <option value="">Todos los períodos</option>
              ${(liqState.periodosDisponibles || []).map((p) => `<option value="${_esc(p)}" ${liqState.filtroPeriodo === p ? 'selected' : ''}>${_esc(p)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="sc-hub-label" for="scLiqFiltroEstado">Estado de Gestión</label>
            <select
              id="scLiqFiltroEstado"
              class="sc-hub-select"
              onchange="window.sidecreerLiqSetFiltro('filtroEstado', this.value)"
            >
              <option value="">Todos los estados</option>
              ${ESTADOS_GESTION.map((e) => `<option value="${e.value}" ${liqState.filtroEstado === e.value ? 'selected' : ''}>${e.label}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="sc-hub-label" for="scLiqFiltroCuadre">Control de Cuadre</label>
            <select
              id="scLiqFiltroCuadre"
              class="sc-hub-select"
              onchange="window.sidecreerLiqSetFiltro('filtroCuadre', this.value)"
            >
              <option value="" ${liqState.filtroCuadre === '' ? 'selected' : ''}>Todos</option>
              <option value="OK" ${liqState.filtroCuadre === 'OK' ? 'selected' : ''}>Cuadre OK</option>
              <option value="OBSERVADO" ${liqState.filtroCuadre === 'OBSERVADO' ? 'selected' : ''}>Observadas / Con diferencia</option>
            </select>
          </div>
        </div>

        <div style="overflow-x:auto;">
          <table class="mpmvp-table" style="width:100%;border-collapse:collapse;">
            <thead>
              <tr>
                <th>Período / Nro.</th>
                <th>Archivo</th>
                <th>Registros</th>
                <th>Importe Final</th>
                <th>Cuadre</th>
                <th>Estado</th>
                <th>Procesado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        ${_renderPaginacionHistorial(lista.length)}
      </div>
    `;
  }

  function _renderModalDetalle() {
    const liq = liqState.modalDetalle;
    if (!liq) return '';
    const res = liq.resumen_json || {};
    const pares = Array.isArray(res.pares_eliminados) ? res.pares_eliminados : [];
    const huerfanos = Array.isArray(res.ad_huerfanos) ? res.ad_huerfanos : [];
    const pies = Array.isArray(res.pies_detalle) ? res.pies_detalle : [];
    const hist = Array.isArray(liq.historial_cambios_json) ? liq.historial_cambios_json : [];
    const tab = liqState.modalDetalleTab || 'resumen';

    let tabBody = '';
    if (tab === 'resumen') {
      tabBody = `
        ${_renderValidacionesChecklist(res.validaciones)}
        <div class="sc-liq-summary-grid" style="margin-bottom:12px;">
          <div class="sc-liq-stat">
            <div class="sc-liq-stat-lbl">Líneas Originales</div>
            <div class="sc-liq-stat-val sc-liq-mono">${_entero(liq.total_lineas_originales)}</div>
          </div>
          <div class="sc-liq-stat">
            <div class="sc-liq-stat-lbl">Pies Eliminados</div>
            <div class="sc-liq-stat-val sc-liq-mono">${_entero(liq.pies_eliminados_total)}</div>
          </div>
          <div class="sc-liq-stat">
            <div class="sc-liq-stat-lbl">Pares AD-/AP+</div>
            <div class="sc-liq-stat-val sc-liq-mono">${_entero(liq.pares_eliminados_total)}</div>
          </div>
          <div class="sc-liq-stat">
            <div class="sc-liq-stat-lbl">AP+ Finales</div>
            <div class="sc-liq-stat-val sc-liq-mono">${_entero(liq.ap_finales_total)}</div>
          </div>
          <div class="sc-liq-stat">
            <div class="sc-liq-stat-lbl">Importe Final</div>
            <div class="sc-liq-stat-val sc-liq-mono" style="color:#065f46;">${_pesos(liq.importe_total_final)}</div>
          </div>
          <div class="sc-liq-stat">
            <div class="sc-liq-stat-lbl">Total Neto Orig.</div>
            <div class="sc-liq-stat-val sc-liq-mono">${_pesos(liq.total_neto_original)}</div>
          </div>
        </div>
        <div style="font-size:12px;color:#475569;margin-bottom:8px;">
          <strong>Resumen textual de control:</strong>
        </div>
        <pre class="sc-liq-pre">${_esc(res.resumen_texto || '')}</pre>
      `;
    } else if (tab === 'pares') {
      tabBody = pares.length
        ? `<div style="overflow-x:auto;max-height:360px;">
             <table class="mpmvp-table" style="width:100%;">
               <thead>
                 <tr>
                   <th>Línea AD -</th>
                   <th>Línea AP +</th>
                   <th>Cupón</th>
                   <th>Cuota</th>
                   <th>Cant. C. (AD/AP)</th>
                   <th>Fecha Orig. (AD/AP)</th>
                   <th>Tarjeta</th>
                   <th>Importe</th>
                 </tr>
               </thead>
               <tbody>
                 ${pares
                   .map(
                     (p) => `
                   <tr>
                     <td class="sc-liq-mono">${_entero(p.linea_ad)}</td>
                     <td class="sc-liq-mono">${_entero(p.linea_ap)}</td>
                     <td class="sc-liq-mono">${_esc(p.cupon)}</td>
                     <td class="sc-liq-mono">${_esc(p.nro_cuota)}</td>
                     <td class="sc-liq-mono">${_esc(p.cant_cuotas_ad)} / ${_esc(p.cant_cuotas_ap)}</td>
                     <td class="sc-liq-mono">${_esc(p.fecha_orig_ad)} / ${_esc(p.fecha_orig_ap)}</td>
                     <td class="sc-liq-mono">${_esc(p.tarjeta_enmascarada)}</td>
                     <td class="sc-liq-mono" style="font-weight:700;">${_pesos(p.importe)}</td>
                   </tr>
                 `
                   )
                   .join('')}
               </tbody>
             </table>
           </div>`
        : '<div style="padding:18px;text-align:center;color:#64748b;font-size:13px;">No hubo pares AD - / AP + eliminados en esta liquidación.</div>';
    } else if (tab === 'huerfanos') {
      tabBody = huerfanos.length
        ? `<div style="margin-bottom:8px;font-size:12.5px;color:#92400e;">
             Estos movimientos <strong>AD -</strong> no tuvieron un registro <strong>AP +</strong> coincidente en la clave compuesta y no fueron cruzados automáticamente:
           </div>
           <div style="overflow-x:auto;max-height:360px;">
             <table class="mpmvp-table" style="width:100%;">
               <thead>
                 <tr>
                   <th>Línea</th>
                   <th>Cupón</th>
                   <th>Cuota</th>
                   <th>Cant. C.</th>
                   <th>Fecha Orig.</th>
                   <th>Tarjeta</th>
                   <th>Importe</th>
                 </tr>
               </thead>
               <tbody>
                 ${huerfanos
                   .map(
                     (h) => `
                   <tr>
                     <td class="sc-liq-mono">${_entero(h.linea)}</td>
                     <td class="sc-liq-mono">${_esc(h.cupon)}</td>
                     <td class="sc-liq-mono">${_esc(h.nro_cuota)}</td>
                     <td class="sc-liq-mono">${_esc(h.cant_cuotas)}</td>
                     <td class="sc-liq-mono">${_esc(h.fecha_orig)}</td>
                     <td class="sc-liq-mono">${_esc(h.tarjeta_enmascarada)}</td>
                     <td class="sc-liq-mono" style="font-weight:700;color:#991b1b;">-${_pesos(h.importe)}</td>
                   </tr>
                 `
                   )
                   .join('')}
               </tbody>
             </table>
           </div>`
        : '<div style="padding:18px;text-align:center;color:#065f46;font-size:13px;">Sin registros AD - huérfanos. Todos los descuentos encontraron su par AP + exacto.</div>';
    } else {
      tabBody = `
        <div style="margin-bottom:14px;">
          <h5 style="margin:0 0 6px;font-size:13px;color:#0f2744;">Registros de Pie Eliminados (Tipos 2, 3 y 4)</h5>
          ${pies.length
            ? `<pre class="sc-liq-pre">${_esc(pies.map((p) => `[L${p.linea} · Tipo ${p.tipo}] ${p.contenido}`).join('\n'))}</pre>`
            : '<div style="font-size:12.5px;color:#64748b;">No se registraron líneas pie 2, 3 o 4.</div>'}
        </div>
        <div>
          <h5 style="margin:0 0 6px;font-size:13px;color:#0f2744;">Auditoría de Cambios ABM</h5>
          ${hist.length
            ? `<ul style="margin:0;padding-left:18px;font-size:12px;color:#475569;line-height:1.6;">
                 ${hist.map((h) => `<li><strong>${_esc(h.accion)}</strong> (${_fechaAr(h.en)} · ${_esc(h.usuario)}): ${_esc(h.detalle)}</li>`).join('')}
               </ul>`
            : '<div style="font-size:12.5px;color:#64748b;">Sin eventos registrados.</div>'}
        </div>
      `;
    }

    return `
      <div class="sc-liq-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="scLiqDetTitle" onclick="if(event.target===this) window.sidecreerLiqCerrarModales()">
        <div class="sc-liq-modal" style="max-width:960px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:12px;">
            <div>
              <h3 id="scLiqDetTitle" style="margin:0 0 4px;font-size:17px;color:#0f2744;">
                Liquidación Nro. ${_esc(liq.nro_liquidacion)} · Período ${_esc(liq.periodo)}
              </h3>
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12px;color:#475569;">
                ${_badgeEstadoGestion(liq.estado)}
                ${_badgeCuadre(liq.cuadre_ok, liq.resumen_compacto && liq.resumen_compacto.cuadre_estado, liq.ad_huerfanos_total)}
                <span class="sc-liq-mono">${_esc(liq.archivo_limpio_nombre)}</span>
              </div>
            </div>
            <button type="button" class="mp-btn" aria-label="Cerrar detalle" onclick="window.sidecreerLiqCerrarModales()">×</button>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid #e2e8f0;">
            <button type="button" class="mp-btn mp-btn-primary sc-liq-btn-inline" onclick="window.sidecreerLiqDescargar('${_esc(liq.id)}','limpio')">
              ${_ico('download', 14)} Descargar _limpio.txt
            </button>
            <button type="button" class="mp-btn sc-liq-btn-inline" onclick="window.sidecreerLiqDescargar('${_esc(liq.id)}','original')">
              ${_ico('file', 14)} Descargar Original
            </button>
            <button type="button" class="mp-btn sc-liq-btn-inline" onclick="window.sidecreerLiqDescargarCsvPares('${_esc(liq.id)}')">
              ${_ico('clipboard', 14)} Exportar Pares CSV
            </button>
            <button type="button" class="mp-btn sc-liq-btn-inline" onclick="window.sidecreerLiqCopiarResumenTexto('detalle')">
              ${_ico('clipboard', 14)} Copiar Resumen
            </button>
          </div>

          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
            <button type="button" class="mp-btn ${tab === 'resumen' ? 'mp-btn-primary' : ''}" onclick="window.sidecreerLiqSetDetalleTab('resumen')">Resumen y Validaciones</button>
            <button type="button" class="mp-btn ${tab === 'pares' ? 'mp-btn-primary' : ''}" onclick="window.sidecreerLiqSetDetalleTab('pares')">Pares Eliminados (${_entero(pares.length)})</button>
            <button type="button" class="mp-btn ${tab === 'huerfanos' ? 'mp-btn-primary' : ''}" onclick="window.sidecreerLiqSetDetalleTab('huerfanos')">AD - Huérfanos (${_entero(huerfanos.length)})</button>
            <button type="button" class="mp-btn ${tab === 'pies' ? 'mp-btn-primary' : ''}" onclick="window.sidecreerLiqSetDetalleTab('pies')">Pies y Auditoría</button>
          </div>

          ${tabBody}
        </div>
      </div>
    `;
  }

  function _renderModalEditar() {
    const liq = liqState.modalEditar;
    if (!liq) return '';
    return `
      <div class="sc-liq-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="scLiqEditTitle" onclick="if(event.target===this) window.sidecreerLiqCerrarModales()">
        <div class="sc-liq-modal" style="max-width:580px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <h3 id="scLiqEditTitle" style="margin:0;font-size:16px;color:#0f2744;">
              Editar Liquidación Nro. ${_esc(liq.nro_liquidacion)}
            </h3>
            <button type="button" class="mp-btn" aria-label="Cerrar edición" onclick="window.sidecreerLiqCerrarModales()">×</button>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div>
              <label class="sc-hub-label" for="scLiqEditNro">Nro. Liquidación</label>
              <input id="scLiqEditNro" type="text" class="sc-hub-input sc-liq-mono" value="${_esc(liq.nro_liquidacion || '')}" />
            </div>
            <div>
              <label class="sc-hub-label" for="scLiqEditPeriodo">Período (YYYY-MM)</label>
              <input id="scLiqEditPeriodo" type="month" class="sc-hub-input sc-liq-mono" value="${_esc(liq.periodo || '')}" />
            </div>
            <div>
              <label class="sc-hub-label" for="scLiqEditFecha">Fecha Liquidación</label>
              <input id="scLiqEditFecha" type="date" class="sc-hub-input sc-liq-mono" value="${_esc(liq.fecha_liquidacion || '')}" />
            </div>
            <div>
              <label class="sc-hub-label" for="scLiqEditEstado">Estado de Gestión</label>
              <select id="scLiqEditEstado" class="sc-hub-select">
                ${ESTADOS_GESTION.map((e) => `<option value="${e.value}" ${liq.estado === e.value ? 'selected' : ''}>${e.label}</option>`).join('')}
              </select>
            </div>
          </div>

          <div style="margin-top:10px;">
            <label class="sc-hub-label" for="scLiqEditObs">Observaciones</label>
            <textarea id="scLiqEditObs" rows="3" class="sc-hub-input" style="min-height:74px;resize:vertical;">${_esc(liq.observaciones || '')}</textarea>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
            <button type="button" class="mp-btn" onclick="window.sidecreerLiqCerrarModales()">Cancelar</button>
            <button type="button" class="mp-btn mp-btn-primary sc-liq-btn-inline" onclick="window.sidecreerLiqGuardarEdicion()">
              ${_ico('save', 14)} Guardar Cambios
            </button>
          </div>

          <details class="ui-accordion" style="margin-top:16px;padding-top:12px;border-top:1px solid #e2e8f0;">
            <summary style="cursor:pointer;font-size:12.5px;font-weight:700;color:#0f2744;">
              Reprocesar archivo TXT (re-ejecutar reglas o subir versión corregida)
            </summary>
            <div style="margin-top:10px;">
              <label class="sc-hub-label" for="scLiqReprocFile">Archivo TXT de reemplazo (opcional — si queda vacío, reprocesa el original archivado)</label>
              <input id="scLiqReprocFile" type="file" accept=".txt,text/plain" class="sc-hub-input" onchange="window.sidecreerLiqOnReprocFile(this)" />
              <div style="margin-top:10px;">
                <button
                  type="button"
                  class="mp-btn sc-liq-btn-inline"
                  ${liqState.reprocesando ? 'disabled' : ''}
                  onclick="window.sidecreerLiqEjecutarReproceso('${_esc(liq.id)}')"
                >
                  ${_ico('refresh', 14)} ${liqState.reprocesando ? 'Reprocesando...' : 'Ejecutar Reprocesamiento'}
                </button>
              </div>
            </div>
          </details>
        </div>
      </div>
    `;
  }

  function _renderModalEliminar() {
    const liq = liqState.modalEliminar;
    if (!liq) return '';
    return `
      <div class="sc-liq-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="scLiqDelTitle" onclick="if(event.target===this) window.sidecreerLiqCerrarModales()">
        <div class="sc-liq-modal" style="max-width:480px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <h3 id="scLiqDelTitle" style="margin:0;font-size:16px;color:#991b1b;">Confirmar Baja de Liquidación</h3>
            <button type="button" class="mp-btn" aria-label="Cerrar confirmación" onclick="window.sidecreerLiqCerrarModales()">×</button>
          </div>
          <p style="font-size:13px;color:#334155;margin:0 0 10px;line-height:1.5;">
            Esta acción eliminará permanentemente el registro del historial y sus archivos TXT (original y limpio) de almacenamiento:
          </p>
          <div style="padding:10px 12px;border-radius:9px;background:#fef2f2;border:1px solid #fecaca;font-size:12.5px;color:#7f1d1d;margin-bottom:12px;">
            <div><strong>Liquidación:</strong> <span class="sc-liq-mono">Nro. ${_esc(liq.nro_liquidacion)} · Período ${_esc(liq.periodo)}</span></div>
            <div><strong>Archivo:</strong> <span class="sc-liq-mono">${_esc(liq.archivo_limpio_nombre)}</span></div>
            <div><strong>Importe Final:</strong> <span class="sc-liq-mono">${_pesos(liq.importe_total_final)}</span></div>
          </div>
          <label class="sc-hub-check" style="margin-bottom:14px;">
            <input
              id="scLiqDelConfirmCheck"
              type="checkbox"
              ${liqState.eliminarConfirmado ? 'checked' : ''}
              onchange="window.sidecreerLiqToggleConfirmEliminar(this.checked)"
            />
            <span>Confirmo que deseo eliminar definitivamente esta liquidación.</span>
          </label>
          <div style="display:flex;justify-content:flex-end;gap:8px;">
            <button type="button" class="mp-btn" onclick="window.sidecreerLiqCerrarModales()">Cancelar</button>
            <button
              type="button"
              class="mp-btn"
              style="background:#991b1b;color:#ffffff;border-color:#991b1b;opacity:${liqState.eliminarConfirmado && !liqState.eliminando ? '1' : '0.45'};"
              ${!liqState.eliminarConfirmado || liqState.eliminando ? 'disabled' : ''}
              onclick="window.sidecreerLiqConfirmarEliminar()"
            >
              ${liqState.eliminando ? 'Eliminando...' : 'Eliminar Definitivamente'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderSubtabHtml() {
    _asegurarEstilosLiq();
    return (
      _renderKpis() +
      _renderPanelNuevaLiquidacion() +
      _renderHistorialAbm() +
      _renderModalDetalle() +
      _renderModalEditar() +
      _renderModalEliminar()
    );
  }

  function _aplicarArchivoSeleccionado(file) {
    if (!file) return;
    liqState.archivoSeleccionado = file;
    liqState.previsualizacion = null;
    liqState.ultimaProcesada = null;
    liqState.errorProceso = '';
    const sugerido = extraerNroLiquidacionDesdeNombre(file.name);
    if (sugerido) liqState.formNro = sugerido;
    if (!liqState.formPeriodo) liqState.formPeriodo = _periodoActual();
    _notificarRender();
  }

  async function _descargarBinarioAutenticado(path, fallbackFilename) {
    const url = _apiBase() + path;
    const resp = await fetch(url, { method: 'GET', headers: _authHeaders() });
    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      throw new Error((errData && (errData.detail || errData.error)) || 'HTTP ' + resp.status);
    }
    const cd = resp.headers.get('Content-Disposition') || '';
    let filename = fallbackFilename || 'LiquidacionSidecreer_limpio.txt';
    const mStar = cd.match(/filename\*=UTF-8''([^;]+)/i);
    const mStd = cd.match(/filename="([^"]+)"/i);
    if (mStar && mStar[1]) {
      try {
        filename = decodeURIComponent(mStar[1]);
      } catch (_) {}
    } else if (mStd && mStd[1]) {
      filename = mStd[1];
    }
    const blob = await resp.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2500);
    return filename;
  }

  // ==========================================================================
  // ACCIONES GLOBALES EXPUESTAS EN WINDOW
  // ==========================================================================
  global.sidecreerLiqOnFileChange = function (input) {
    const file = input && input.files && input.files[0];
    if (file) _aplicarArchivoSeleccionado(file);
  };

  global.sidecreerLiqSetDrag = function (active) {
    if (liqState.dragActivo === Boolean(active)) return;
    liqState.dragActivo = Boolean(active);
    _notificarRender();
  };

  global.sidecreerLiqOnDrop = function (ev) {
    liqState.dragActivo = false;
    const file = ev && ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
    if (file) _aplicarArchivoSeleccionado(file);
    else _notificarRender();
  };

  global.sidecreerLiqSetForm = function (campo, val) {
    liqState[campo] = String(val == null ? '' : val);
  };

  global.sidecreerLiqLimpiarFormulario = function () {
    liqState.archivoSeleccionado = null;
    liqState.formNro = '';
    liqState.formPeriodo = _periodoActual();
    liqState.formFecha = '';
    liqState.formEstado = '';
    liqState.formObservaciones = '';
    liqState.previsualizacion = null;
    liqState.ultimaProcesada = null;
    liqState.errorProceso = '';
    _notificarRender();
  };

  global.sidecreerLiqPrevisualizar = async function () {
    if (!liqState.archivoSeleccionado) {
      _toast('Seleccioná primero un archivo TXT de liquidación Sidecreer.');
      return;
    }
    liqState.previsualizando = true;
    liqState.errorProceso = '';
    liqState.previsualizacion = null;
    _notificarRender();
    try {
      const fd = new FormData();
      fd.append('archivo', liqState.archivoSeleccionado);
      const res = await _apiFetch('/api/sidecreer/liquidaciones/previsualizar', {
        method: 'POST',
        body: fd,
      });
      liqState.previsualizacion = res;
      if (!liqState.formNro && res.nro_liquidacion_sugerido) {
        liqState.formNro = res.nro_liquidacion_sugerido;
      }
      _toast('Control ejecutado. Revisá el resumen antes de guardar.');
    } catch (err) {
      liqState.errorProceso = err.message;
      _toast('Error en validación: ' + err.message);
    } finally {
      liqState.previsualizando = false;
      _notificarRender();
    }
  };

  global.sidecreerLiqProcesarYGuardar = async function () {
    if (!liqState.archivoSeleccionado) {
      _toast('Seleccioná primero un archivo TXT de liquidación Sidecreer.');
      return;
    }
    liqState.procesando = true;
    liqState.errorProceso = '';
    _notificarRender();
    try {
      const fd = new FormData();
      fd.append('archivo', liqState.archivoSeleccionado);
      if (liqState.formNro.trim()) fd.append('nro_liquidacion', liqState.formNro.trim());
      if (liqState.formPeriodo.trim()) fd.append('periodo', liqState.formPeriodo.trim());
      if (liqState.formFecha.trim()) fd.append('fecha_liquidacion', liqState.formFecha.trim());
      if (liqState.formEstado.trim()) fd.append('estado', liqState.formEstado.trim());
      if (liqState.formObservaciones.trim()) fd.append('observaciones', liqState.formObservaciones.trim());

      const res = await _apiFetch('/api/sidecreer/liquidaciones', {
        method: 'POST',
        body: fd,
      });
      liqState.ultimaProcesada = res.liquidacion || null;
      liqState.previsualizacion = null;
      liqState.archivoSeleccionado = null;
      liqState.formObservaciones = '';
      await cargarHistorial(true);
      _toast('Liquidación mensual procesada y archivada correctamente.');
    } catch (err) {
      liqState.errorProceso = err.message;
      _toast('Error al procesar liquidación: ' + err.message);
    } finally {
      liqState.procesando = false;
      _notificarRender();
    }
  };

  global.sidecreerLiqDescargar = async function (liqId, tipo) {
    try {
      const tipoNorm = tipo === 'original' ? 'original' : 'limpio';
      const item = (liqState.liquidaciones || []).find((x) => x.id === liqId) || liqState.modalDetalle || liqState.ultimaProcesada;
      const fallback = item
        ? (tipoNorm === 'original' ? item.archivo_original_nombre : item.archivo_limpio_nombre)
        : 'LiquidacionSidecreer_limpio.txt';
      const fname = await _descargarBinarioAutenticado(
        `/api/sidecreer/liquidaciones/${encodeURIComponent(liqId)}/descargar?tipo=${tipoNorm}`,
        fallback
      );
      _toast(`Archivo descargado: ${fname}`);
    } catch (err) {
      _toast('No se pudo descargar el archivo: ' + err.message);
    }
  };

  global.sidecreerLiqDescargarCsvPares = async function (liqId) {
    try {
      const fname = await _descargarBinarioAutenticado(
        `/api/sidecreer/liquidaciones/${encodeURIComponent(liqId)}/reporte-pares.csv`,
        'LiquidacionSidecreer_control_pares.csv'
      );
      _toast(`Reporte CSV descargado: ${fname}`);
    } catch (err) {
      _toast('No se pudo descargar el reporte de pares: ' + err.message);
    }
  };

  global.sidecreerLiqCopiarResumenTexto = function (origen) {
    let texto = '';
    if (origen === 'preview' && liqState.previsualizacion && liqState.previsualizacion.resumen) {
      texto = liqState.previsualizacion.resumen.resumen_texto || '';
    } else if (origen === 'ultima' && liqState.ultimaProcesada && liqState.ultimaProcesada.resumen_json) {
      texto = liqState.ultimaProcesada.resumen_json.resumen_texto || '';
    } else if (origen === 'detalle' && liqState.modalDetalle && liqState.modalDetalle.resumen_json) {
      texto = liqState.modalDetalle.resumen_json.resumen_texto || '';
    }
    if (!texto) {
      _toast('No hay resumen de control disponible para copiar.');
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).catch(() => {});
    }
    _toast('Resumen de control copiado al portapapeles.');
  };

  global.sidecreerLiqSetFiltro = async function (campo, valor) {
    liqState[campo] = String(valor == null ? '' : valor);
    liqState.page = 1;
    await cargarHistorial(true);
    _notificarRender();
    if (campo === 'filtroQ' && typeof document !== 'undefined') {
      const el = document.getElementById('scLiqFiltroQ');
      if (el) {
        el.focus();
        try {
          el.setSelectionRange(el.value.length, el.value.length);
        } catch (_) {}
      }
    }
  };

  global.sidecreerLiqLimpiarFiltros = async function () {
    liqState.filtroQ = '';
    liqState.filtroPeriodo = '';
    liqState.filtroEstado = '';
    liqState.filtroCuadre = '';
    liqState.page = 1;
    await cargarHistorial(true);
    _notificarRender();
  };

  global.sidecreerLiqRefrescar = async function () {
    await cargarHistorial(false);
    _notificarRender();
  };

  global.sidecreerLiqSetPage = function (p) {
    liqState.page = Math.max(1, Number(p) || 1);
    _notificarRender();
  };

  global.sidecreerLiqSetPageSize = function (sz) {
    liqState.pageSize = Math.max(1, Number(sz) || 15);
    liqState.page = 1;
    _notificarRender();
  };

  global.sidecreerLiqAbrirDetalle = async function (liqId) {
    try {
      const res = await _apiFetch('/api/sidecreer/liquidaciones/' + encodeURIComponent(liqId));
      liqState.modalDetalle = res.liquidacion || null;
      liqState.modalDetalleTab = 'resumen';
      _notificarRender();
    } catch (err) {
      _toast('No se pudo abrir el detalle: ' + err.message);
    }
  };

  global.sidecreerLiqSetDetalleTab = function (tab) {
    liqState.modalDetalleTab = tab || 'resumen';
    _notificarRender();
  };

  global.sidecreerLiqAbrirEditar = function (liqId) {
    const item = (liqState.liquidaciones || []).find((x) => x.id === liqId) || liqState.modalDetalle;
    if (!item) return;
    liqState.modalEditar = Object.assign({}, item);
    liqState.archivoReproceso = null;
    _notificarRender();
  };

  global.sidecreerLiqGuardarEdicion = async function () {
    const liq = liqState.modalEditar;
    if (!liq) return;
    const payload = {
      nro_liquidacion: ((document.getElementById('scLiqEditNro') || {}).value || '').trim(),
      periodo: ((document.getElementById('scLiqEditPeriodo') || {}).value || '').trim(),
      fecha_liquidacion: ((document.getElementById('scLiqEditFecha') || {}).value || '').trim(),
      estado: ((document.getElementById('scLiqEditEstado') || {}).value || '').trim(),
      observaciones: ((document.getElementById('scLiqEditObs') || {}).value || '').trim(),
    };
    try {
      await _apiFetch('/api/sidecreer/liquidaciones/' + encodeURIComponent(liq.id), {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      liqState.modalEditar = null;
      await cargarHistorial(true);
      _toast('Liquidación actualizada correctamente.');
      _notificarRender();
    } catch (err) {
      _toast('Error guardando cambios: ' + err.message);
    }
  };

  global.sidecreerLiqOnReprocFile = function (input) {
    liqState.archivoReproceso = (input && input.files && input.files[0]) || null;
  };

  global.sidecreerLiqEjecutarReproceso = async function (liqId) {
    liqState.reprocesando = true;
    _notificarRender();
    try {
      const fd = new FormData();
      if (liqState.archivoReproceso) {
        fd.append('archivo', liqState.archivoReproceso);
      }
      const res = await _apiFetch('/api/sidecreer/liquidaciones/' + encodeURIComponent(liqId) + '/reprocesar', {
        method: 'POST',
        body: fd,
      });
      liqState.modalEditar = null;
      liqState.archivoReproceso = null;
      liqState.ultimaProcesada = res.liquidacion || null;
      await cargarHistorial(true);
      _toast('Liquidación reprocesada y validada correctamente.');
    } catch (err) {
      _toast('Error al reprocesar: ' + err.message);
    } finally {
      liqState.reprocesando = false;
      _notificarRender();
    }
  };

  global.sidecreerLiqAbrirEliminar = function (liqId) {
    const item = (liqState.liquidaciones || []).find((x) => x.id === liqId) || liqState.modalDetalle;
    if (!item) return;
    liqState.modalEliminar = Object.assign({}, item);
    liqState.eliminarConfirmado = false;
    _notificarRender();
  };

  global.sidecreerLiqToggleConfirmEliminar = function (checked) {
    liqState.eliminarConfirmado = Boolean(checked);
    _notificarRender();
  };

  global.sidecreerLiqConfirmarEliminar = async function () {
    const liq = liqState.modalEliminar;
    if (!liq || !liqState.eliminarConfirmado) return;
    liqState.eliminando = true;
    _notificarRender();
    try {
      await _apiFetch('/api/sidecreer/liquidaciones/' + encodeURIComponent(liq.id), {
        method: 'DELETE',
      });
      if (liqState.ultimaProcesada && liqState.ultimaProcesada.id === liq.id) {
        liqState.ultimaProcesada = null;
      }
      if (liqState.modalDetalle && liqState.modalDetalle.id === liq.id) {
        liqState.modalDetalle = null;
      }
      liqState.modalEliminar = null;
      liqState.eliminarConfirmado = false;
      await cargarHistorial(true);
      _toast('Liquidación eliminada del historial.');
    } catch (err) {
      _toast('No se pudo eliminar: ' + err.message);
    } finally {
      liqState.eliminando = false;
      _notificarRender();
    }
  };

  global.sidecreerLiqCerrarModales = function () {
    liqState.modalDetalle = null;
    liqState.modalEditar = null;
    liqState.modalEliminar = null;
    liqState.eliminarConfirmado = false;
    liqState.archivoReproceso = null;
    _notificarRender();
  };

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('keydown', (ev) => {
      if (ev && ev.key === 'Escape' && (liqState.modalDetalle || liqState.modalEditar || liqState.modalEliminar)) {
        global.sidecreerLiqCerrarModales();
      }
    });
  }

  global.SidecreerLiquidacionMensual = {
    init(onRenderCb) {
      _onRenderRequest = typeof onRenderCb === 'function' ? onRenderCb : _onRenderRequest;
    },
    cargarHistorial,
    renderSubtabHtml,
    obtenerCantidadObservadas() {
      return Number((liqState.resumenKpis && liqState.resumenKpis.con_observaciones) || 0);
    },
    extraerNroLiquidacionDesdeNombre,
    generarNombreLimpioPreview,
    __testApi: {
      state: liqState,
      setState: (patch) => Object.assign(liqState, patch || {}),
      renderSubtabHtml,
      extraerNroLiquidacionDesdeNombre,
      generarNombreLimpioPreview,
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
