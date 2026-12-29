// ============================================================================
// MÓDULO BACKOFFICE MUTUAL PAY MVP (Admin & Analista)
// Gestión operativa simple y viable:
// 1) Asociados y Cupos (individual + importación por lote CSV/XLSX/Sheets + modo acceso Rápido/PIN WA)
// 2) Comercios Adheridos (CUIT, clave, CBU/Alias, comisión)
// 3) Monitor y Gestión Manual de Ventas (PDF oficial, factura comercio, autorizar, anular, reenviar WA)
// 4) Liquidaciones a Comercios (generación por período, descarga PDF/CSV, marcar pagada)
// ============================================================================
(function (global) {
  'use strict';

  const state = {
    initialized: false,
    subtab: 'inicio',
    hasLoadedOnce: false,
    loadedTabs: {},
    lastSyncLabel: '',
    syncProgressText: '',
    advFiltersAsocOpen: false,
    advFiltersVentasOpen: false,
    resumen: null,
    asociados: [],
    comercios: [],
    promociones: [],
    promocionesKpis: null,
    formPromoAbierto: false,
    editingPromo: null,
    pendingPromoBannerFile: null,
    pendingPromoBannerPreviewUrl: '',
    promoBannerUploading: false,
    promoTycModal: null,
    filtroPromo: { q: '', estado: 'TODAS' },
    bannersServicios: null,
    bannersServiciosSubtab: 'home_cards',
    bannersServiciosLoading: false,
    bannersServiciosSaving: false,
    bannersServiciosUploadingKey: '',
    ventas: [],
    liquidaciones: [],
    loading: false,
    editingAsociado: null,
    formAsociadoAbierto: false,
    importPanelAbierto: false,
    importPreview: null,
    importLastSource: null,
    editingComercio: null,
    formComercioAbierto: false,
    formVentaManualAbierto: false,
    editingFedemVenta: null,
    filtroVentas: {
      comercio_id: '',
      mes: '',
      estado: 'TODAS',
      estado_fedem: 'TODOS',
      sin_factura: false,
      q: '',
    },
    filtroAsoc: {
      q: '',
      estado: '',
      modo: '',
      sector: '',
      condicion: '',
    },
    filtroCom: '',
    solicitudesAumento: [],
    solicitudesPendientes: 0,
    solicitudActiva: null,
    filtroSolicitudes: 'TODAS',
    notificaciones: [],
    pushEstado: null,
    pushSuscriptos: [],
    pushSubtab: 'crear', // crear | campanas | suscriptos | campanita
    filtroPushSub: { q: '', plataforma: 'TODAS', solo_activos: true },
    pushCampanaDetalle: null,
    pushDraft: null,
    pushPreview: null,
    pushPreviewLoading: false,
    ctacteCuotas: [],
    ctacteKpis: null,
    ctacteConciliaciones: [],
    ctacteCiclos: [],
    ctacteProximoCierre: null,
    ctactePanelCiclosAbierto: false,
    ctactePanelConcAbierto: false,
    ctacteConcPreview: null,
    ctacteLastSource: null,
    filtroCtacte: {
      periodo_vencimiento: '',
      estado: 'TODAS',
      q: '',
    },
    onboardingPanelAbierto: false,
    onboardingConfig: null,
    onboardingPlantillas: [],
    onboardingMetamapCreds: null,
    pendientesCargadasCount: 0,
    pendientesAprobadasCount: 0,
    filtroLiqEstado: 'TODAS',
    filtroLiqQ: '',
    liqDetalle: null,
    liqDetalleLoading: false,
    liqPagoActiva: null,
    formLiqManualAbierto: false,
    modoOperacionQr: 'AMBOS',
    configOperacionQrMeta: null,
    panelOperacionQrAbierto: false,
    guardandoOperacionQr: false,
    // Módulo Líneas de Ayuda Económica
    lineas: [],
    lineasMigracionPendiente: false,
    lineasSubtab: 'catalogo', // catalogo | lote | asociado
    formLineaAbierto: false,
    editingLinea: null,
    lineaCamposDraft: [],
    lineaLoteModo: 'FILTROS', // FILTROS | DNIS
    lineaLotePreview: null,
    lineaLoteLoading: false,
    lineaAsocBusq: '',
    lineaAsocDetalle: null,
    lineaAsocLoading: false,
    solicitudesSubtab: 'aumento', // aumento | lineas | ayudas | legales
    solicitudesLinea: [],
    solicitudesLineaPendientes: 0,
    solicitudLineaActiva: null,
    filtroSolLinea: { estado: 'TODAS', linea_id: '' },
    solicitudesAyuda: [],
    solicitudesAyudaPendientes: 0,
    solicitudAyudaActiva: null,
    filtroSolAyuda: { estado: 'TODAS', tipo_origen: 'TODOS' },
    gestionesLegales: [],
    gestionesLegalesKpis: null,
    gestionesLegalesPendientes: 0,
    gestionLegalActiva: null,
    filtroLegales: { tipo: 'TODOS', estado: 'TODOS', q: '' },
  };

  function getApiBase() {
    if (typeof RENDER_API_URL === 'string' && RENDER_API_URL.startsWith('http')) {
      return RENDER_API_URL.replace(/\/+$/, '');
    }
    return 'https://ammer-auditor-api.onrender.com';
  }

  function esc(v) {
    const raw = String(v == null ? '' : v);
    if (typeof sanitizeHTML === 'function') {
      return String(sanitizeHTML(raw)).replace(/'/g, '&#39;');
    }
    return raw
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtArs(val) {
    const num = Number(val || 0);
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number.isFinite(num) ? num : 0);
  }

  function fmtFechaAr(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return esc(iso);
    try {
      const f = new Intl.DateTimeFormat('es-AR', {
        timeZone: 'America/Argentina/Buenos_Aires',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(d);
      return `${f} hs`;
    } catch (_) {
      return d.toLocaleString('es-AR');
    }
  }

  function fmtFechaCortaAr(iso) {
    if (!iso) return '—';
    const s = String(iso).trim();
    if (/^\d{2}\/\d{2}\/\d{4}/.test(s)) return s.slice(0, 10);
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m && s.length === 10) return `${m[3]}/${m[2]}/${m[1]}`;
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) {
      try {
        return new Intl.DateTimeFormat('es-AR', {
          timeZone: 'America/Argentina/Buenos_Aires',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        }).format(d);
      } catch (_) {}
    }
    return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
  }

  function fechaHoyArIso() {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Argentina/Buenos_Aires',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(new Date());
      const y = parts.find((p) => p.type === 'year')?.value;
      const mo = parts.find((p) => p.type === 'month')?.value;
      const da = parts.find((p) => p.type === 'day')?.value;
      if (y && mo && da) return `${y}-${mo}-${da}`;
    } catch (_) {}
    return new Date().toISOString().slice(0, 10);
  }

  function toast(msg) {
    if (typeof showToast === 'function') showToast(msg);
  }

  function getHeaders(extra) {
    const base = (typeof getAuthHeaders === 'function' ? getAuthHeaders() : {}) || {};
    return Object.assign({}, base, extra || {});
  }

  function getRolMvp() {
    if (typeof getSession !== 'function') return 'admin';
    const s = getSession();
    return String((s && (s.rol || s.role)) || '').trim().toLowerCase();
  }

  function esAdminMvp() {
    const rol = getRolMvp();
    return rol === 'admin' || rol === 'administrador';
  }

  function esAnalistaMvp() {
    const rol = getRolMvp();
    return rol === 'analista' || rol.includes('analista') || rol.includes('asesor mutual');
  }

  function tienePermisoMvp() {
    return esAdminMvp() || esAnalistaMvp();
  }

  function tabsPermitidosMvp() {
    if (esAdminMvp()) {
      return [
        'inicio',
        'solicitudes',
        'ventas',
        'reservas',
        'asociados',
        'lineas',
        'comercios',
        'promociones',
        'ctacte',
        'liquidaciones',
        'notificaciones',
        'configuracion',
      ];
    }
    return [
      'inicio',
      'solicitudes',
      'ventas',
      'reservas',
      'asociados',
      'lineas',
      'comercios',
    ];
  }

  // ==========================================================================
  // MOTOR DE ESTADOS DE BOTONES, CARGAS Y VENTANITA "PROCESANDO..."
  // ==========================================================================
  let _lastClickedBtn = null;
  let _lastClickedBtnTs = 0;
  let _activeActionLocks = new Set();
  let _topbarBusyCount = 0;
  let _globalUiListenersBound = false;

  function _bindGlobalUiListeners() {
    if (_globalUiListenersBound || typeof document === 'undefined') return;
    _globalUiListenersBound = true;

    document.addEventListener('click', (ev) => {
      const target = ev.target;
      const root = document.getElementById('mpMvpBackofficeRoot');
      if (root && target && root.contains(target)) {
        const btn = target.closest('button');
        if (btn && !btn.classList.contains('mpmvp-row-menu-btn')) {
          _lastClickedBtn = btn;
          _lastClickedBtnTs = Date.now();
        }
      }
      if (!target || !target.closest('.mpmvp-row-menu')) {
        cerrarRowMenusMpMvp();
      }
    }, true);

    document.addEventListener('submit', (ev) => {
      const form = ev.target;
      const root = document.getElementById('mpMvpBackofficeRoot');
      if (root && form && root.contains(form)) {
        const subBtn = ev.submitter || form.querySelector('button[type="submit"], button:not([type])');
        if (subBtn) {
          _lastClickedBtn = subBtn;
          _lastClickedBtnTs = Date.now();
        }
      }
    }, true);

    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        cerrarRowMenusMpMvp();
        if (state.promoTycModal && typeof cerrarLetraChicaPromoMpMvp === 'function') {
          cerrarLetraChicaPromoMpMvp();
        }
        if (state.pushCampanaDetalle && typeof cerrarDetalleCampanaPushMpMvp === 'function') {
          cerrarDetalleCampanaPushMpMvp();
        }
      }
    });
  }

  function _resolveTriggerBtn(explicitBtn, ev) {
    if (explicitBtn && explicitBtn.nodeType === 1) return explicitBtn;
    if (ev && ev.submitter && ev.submitter.nodeType === 1) return ev.submitter;
    if (ev && ev.currentTarget && ev.currentTarget.tagName === 'FORM') {
      const sb = ev.currentTarget.querySelector('button[type="submit"], button:not([type])');
      if (sb) return sb;
    }
    if (ev && ev.target && ev.target.closest) {
      const bt = ev.target.closest('button');
      if (bt) return bt;
    }
    if (_lastClickedBtn && document.contains(_lastClickedBtn) && (Date.now() - _lastClickedBtnTs) < 2500) {
      return _lastClickedBtn;
    }
    return null;
  }

  function setBtnBusyMpMvp(btn, busy, busyLabel = 'Procesando...') {
    if (!btn || btn.nodeType !== 1) return;
    if (busy) {
      if (!btn.dataset.mpmvpOrigHtml) {
        btn.dataset.mpmvpOrigHtml = btn.innerHTML;
      }
      btn.dataset.mpmvpPrevDisabled = btn.disabled ? '1' : '0';
      btn.disabled = true;
      btn.classList.remove('is-done');
      btn.classList.add('is-busy');
      btn.setAttribute('aria-busy', 'true');
      btn.innerHTML = `<span class="mpmvp-spinner" aria-hidden="true"></span><span>${esc(busyLabel)}</span>`;
    } else {
      btn.classList.remove('is-busy');
      btn.removeAttribute('aria-busy');
      btn.disabled = btn.dataset.mpmvpPrevDisabled === '1';
      if (btn.dataset.mpmvpOrigHtml != null) {
        btn.innerHTML = btn.dataset.mpmvpOrigHtml;
        delete btn.dataset.mpmvpOrigHtml;
      }
      delete btn.dataset.mpmvpPrevDisabled;
    }
  }

  function flashBtnDoneMpMvp(btn, doneLabel = '✓ Listo') {
    if (!btn || !document.contains(btn)) return;
    const prevHtml = btn.innerHTML;
    btn.classList.add('is-done');
    btn.innerHTML = `<span>${esc(doneLabel)}</span>`;
    setTimeout(() => {
      if (!document.contains(btn)) return;
      btn.classList.remove('is-done');
      btn.innerHTML = prevHtml;
    }, 900);
  }

  function _ensureProcOverlay() {
    if (typeof document === 'undefined') return null;
    let ov = document.getElementById('mpMvpProcOverlay');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'mpMvpProcOverlay';
    ov.className = 'mpmvp-proc-overlay';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-live', 'polite');
    ov.setAttribute('aria-hidden', 'true');
    ov.innerHTML = `
      <div class="mpmvp-proc-card">
        <div class="mpmvp-proc-head">
          <span class="mpmvp-spinner mpmvp-spinner--lg" aria-hidden="true"></span>
          <div style="min-width:0;flex:1;">
            <h4 id="mpMvpProcTitle" class="mpmvp-proc-title">Procesando...</h4>
            <p id="mpMvpProcSub" class="mpmvp-proc-sub">Aguardá un instante mientras completamos la operación.</p>
          </div>
        </div>
        <div id="mpMvpProcBarWrap" class="mpmvp-proc-bar is-indeterminate">
          <span id="mpMvpProcBarFill" style="width:45%;"></span>
        </div>
        <div class="mpmvp-proc-hint">
          <span id="mpMvpProcStep">Conectando con el servidor central...</span>
          <span id="mpMvpProcPct" class="tabular-nums"></span>
        </div>
      </div>
    `;
    document.body.appendChild(ov);
    return ov;
  }

  function mostrarVentanaProcesandoMpMvp(title, subtitle, pct = null) {
    const ov = _ensureProcOverlay();
    if (!ov) return;
    const t = document.getElementById('mpMvpProcTitle');
    const s = document.getElementById('mpMvpProcSub');
    const step = document.getElementById('mpMvpProcStep');
    const pctEl = document.getElementById('mpMvpProcPct');
    const barWrap = document.getElementById('mpMvpProcBarWrap');
    const barFill = document.getElementById('mpMvpProcBarFill');
    if (t) t.textContent = title || 'Procesando operación...';
    if (s) s.textContent = subtitle || 'Aguardá unos segundos mientras impactamos los cambios.';
    if (step) step.textContent = 'No cierres ni recargues esta pantalla';
    if (barWrap && barFill) {
      if (typeof pct === 'number' && Number.isFinite(pct)) {
        const clamped = Math.max(0, Math.min(100, Math.round(pct)));
        barWrap.classList.remove('is-indeterminate');
        barFill.style.width = `${clamped}%`;
        if (pctEl) pctEl.textContent = `${clamped}%`;
      } else {
        barWrap.classList.add('is-indeterminate');
        barFill.style.width = '45%';
        if (pctEl) pctEl.textContent = '';
      }
    }
    ov.classList.add('is-open');
    ov.setAttribute('aria-hidden', 'false');
  }

  function actualizarVentanaProcesandoMpMvp(subtitle, pct = null) {
    const s = document.getElementById('mpMvpProcSub');
    const pctEl = document.getElementById('mpMvpProcPct');
    const barWrap = document.getElementById('mpMvpProcBarWrap');
    const barFill = document.getElementById('mpMvpProcBarFill');
    if (s && subtitle != null) s.textContent = String(subtitle);
    if (barWrap && barFill && typeof pct === 'number' && Number.isFinite(pct)) {
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      barWrap.classList.remove('is-indeterminate');
      barFill.style.width = `${clamped}%`;
      if (pctEl) pctEl.textContent = `${clamped}%`;
    }
  }

  function ocultarVentanaProcesandoMpMvp() {
    const ov = document.getElementById('mpMvpProcOverlay');
    if (!ov) return;
    ov.classList.remove('is-open');
    ov.setAttribute('aria-hidden', 'true');
  }

  function setTopbarLoadingMpMvp(active, text) {
    _topbarBusyCount = Math.max(0, _topbarBusyCount + (active ? 1 : -1));
    const bar = document.getElementById('mpMvpTopProgress');
    if (bar) {
      bar.classList.toggle('is-active', _topbarBusyCount > 0 || state.loading);
    }
    const pill = document.getElementById('mpMvpSyncPill');
    if (pill) {
      if (_topbarBusyCount > 0 || state.loading) {
        pill.classList.add('is-syncing');
        pill.innerHTML = `<span class="mpmvp-spinner" aria-hidden="true"></span><span>${esc(text || state.syncProgressText || 'Sincronizando...')}</span>`;
      } else {
        pill.classList.remove('is-syncing');
        pill.innerHTML = state.lastSyncLabel
          ? `<span>✓ ${esc(state.lastSyncLabel)}</span>`
          : '<span>✓ Listo</span>';
      }
    }
  }

  async function mpMvpRunAction(opts, fn) {
    const cfg = typeof opts === 'string' ? { busyLabel: opts } : (opts || {});
    const lockKey = cfg.key || '';
    if (lockKey && _activeActionLocks.has(lockKey)) return;
    const btn = _resolveTriggerBtn(cfg.btn, cfg.ev);
    if (btn && btn.classList.contains('is-busy')) return;
    if (lockKey) _activeActionLocks.add(lockKey);

    setBtnBusyMpMvp(btn, true, cfg.busyLabel || 'Procesando...');
    setTopbarLoadingMpMvp(true, cfg.topbarText || cfg.busyLabel || 'Procesando...');
    const useModal = Boolean(cfg.modalTitle);
    if (useModal) {
      mostrarVentanaProcesandoMpMvp(cfg.modalTitle, cfg.modalSub || 'Aguardá un instante...', cfg.pct ?? null);
    }
    let ok = false;
    try {
      const res = await fn();
      ok = true;
      return res;
    } finally {
      if (useModal) ocultarVentanaProcesandoMpMvp();
      setTopbarLoadingMpMvp(false);
      setBtnBusyMpMvp(btn, false);
      if (ok && cfg.doneLabel && btn && document.contains(btn)) {
        flashBtnDoneMpMvp(btn, cfg.doneLabel);
      }
      if (lockKey) _activeActionLocks.delete(lockKey);
    }
  }

  function renderSkeletonPanelHtml(kind = 'table', title = 'Cargando sección...') {
    if (kind === 'inicio') {
      return `
        <div class="mpmvp-skeleton-wrap" aria-busy="true" aria-label="${esc(title)}">
          <div class="mpmvp-skeleton-kpi-grid">
            <div class="mpmvp-skeleton mpmvp-skeleton-card"></div>
            <div class="mpmvp-skeleton mpmvp-skeleton-card"></div>
            <div class="mpmvp-skeleton mpmvp-skeleton-card"></div>
          </div>
          <div class="mpmvp-skeleton mpmvp-skeleton-row"></div>
          <div class="mpmvp-skeleton mpmvp-skeleton-row"></div>
        </div>
      `;
    }
    return `
      <div class="mpmvp-skeleton-wrap" aria-busy="true" aria-label="${esc(title)}">
        <div style="display:flex;justify-content:space-between;gap:12px;">
          <div class="mpmvp-skeleton" style="height:36px;width:45%;"></div>
          <div class="mpmvp-skeleton" style="height:36px;width:160px;"></div>
        </div>
        <div class="mpmvp-skeleton mpmvp-skeleton-row"></div>
        <div class="mpmvp-skeleton mpmvp-skeleton-row"></div>
        <div class="mpmvp-skeleton mpmvp-skeleton-row"></div>
        <div class="mpmvp-skeleton mpmvp-skeleton-row"></div>
      </div>
    `;
  }

  function renderEmptyStateHtml({ icon = '📭', title = 'Sin registros', desc = '', ctaLabel = '', ctaOnclick = '' }) {
    return `
      <div class="mpmvp-empty-state">
        <span class="mpmvp-empty-state-icon" aria-hidden="true">${icon}</span>
        <strong>${esc(title)}</strong>
        ${desc ? `<p>${desc}</p>` : ''}
        ${ctaLabel && ctaOnclick ? `<button type="button" class="mp-btn mp-btn-primary" style="margin-top:4px;" onclick="${ctaOnclick}">${esc(ctaLabel)}</button>` : ''}
      </div>
    `;
  }

  function cerrarRowMenusMpMvp() {
    document.querySelectorAll('#mpMvpBackofficeRoot .mpmvp-row-menu.is-open').forEach((m) => {
      m.classList.remove('is-open');
      const b = m.querySelector('.mpmvp-row-menu-btn');
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  }

  function toggleRowMenuMpMvp(btn, ev) {
    if (ev) ev.stopPropagation();
    const wrap = btn && btn.closest('.mpmvp-row-menu');
    if (!wrap) return;
    const wasOpen = wrap.classList.contains('is-open');
    cerrarRowMenusMpMvp();
    if (!wasOpen) {
      wrap.classList.add('is-open');
      btn.setAttribute('aria-expanded', 'true');
      const pop = wrap.querySelector('.mpmvp-row-menu-pop');
      if (pop && btn.getBoundingClientRect) {
        const rect = btn.getBoundingClientRect();
        pop.style.position = 'fixed';
        pop.style.right = 'auto';
        const popW = Math.max(185, pop.offsetWidth || 195);
        const popH = pop.offsetHeight || 160;
        const left = Math.max(12, Math.min(window.innerWidth - popW - 12, rect.right - popW));
        const spaceBelow = window.innerHeight - rect.bottom;
        const top = spaceBelow >= popH + 10 ? rect.bottom + 4 : Math.max(12, rect.top - popH - 4);
        pop.style.left = `${left}px`;
        pop.style.top = `${top}px`;
      }
    }
  }

  async function apiMvp(path, opts = {}) {
    const url = `${getApiBase()}/api/mp-mvp${path}`;
    const isFormData = typeof FormData !== 'undefined' && opts.body instanceof FormData;
    const method = String(opts.method || 'GET').toUpperCase();
    const headers = getHeaders(opts.headers || {});
    if (opts.body && !isFormData && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const reqOpts = Object.assign({}, opts, { headers });
    const esIdempotente = method === 'GET' || method === 'HEAD';
    const maxAttempts = esIdempotente ? 2 : 1;
    let lastErr = null;

    const esMutacion = !esIdempotente;
    let autoBtn = null;
    if (esMutacion && !opts.skipAutoBusy) {
      const cand = _resolveTriggerBtn(null, null);
      if (cand && !cand.classList.contains('is-busy') && !cand.disabled) {
        autoBtn = cand;
        const lbl = method === 'DELETE' ? 'Eliminando...' : (isFormData ? 'Subiendo...' : 'Procesando...');
        setBtnBusyMpMvp(autoBtn, true, lbl);
      }
      setTopbarLoadingMpMvp(true, method === 'DELETE' ? 'Eliminando...' : 'Procesando...');
    }

    try {
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        try {
          const resp = typeof fetchConTimeout === 'function'
            ? await fetchConTimeout(url, reqOpts, 45000)
            : await fetch(url, reqOpts);

          if (opts.rawResponse) {
            if (!resp.ok) {
              let msg = `Error HTTP ${resp.status}`;
              try {
                const j = await resp.json();
                msg = j.detail || j.error || msg;
              } catch (_) {}
              if (esIdempotente && resp.status >= 500 && attempt + 1 < maxAttempts) {
                await new Promise((r) => setTimeout(r, 350));
                continue;
              }
              const httpErr = new Error(msg);
              httpErr.status = resp.status;
              if (resp.status >= 400 && resp.status < 500) httpErr.noRetry = true;
              throw httpErr;
            }
            return resp;
          }

          const data = await resp.json().catch(() => ({}));
          if (!resp.ok) {
            const msg = data.detail || data.error || `Error HTTP ${resp.status}`;
            if (esIdempotente && resp.status >= 500 && attempt + 1 < maxAttempts) {
              await new Promise((r) => setTimeout(r, 350));
              continue;
            }
            const httpErr = new Error(msg);
            httpErr.status = resp.status;
            if (resp.status >= 400 && resp.status < 500) httpErr.noRetry = true;
            throw httpErr;
          }
          return data;
        } catch (err) {
          lastErr = err;
          if (!err?.noRetry && attempt + 1 < maxAttempts && esIdempotente) {
            await new Promise((r) => setTimeout(r, 500 + Math.floor(Math.random() * 250)));
            continue;
          }
          throw lastErr;
        }
      }
      throw lastErr || new Error('Error de red en Mutual Pay MVP');
    } finally {
      if (esMutacion && !opts.skipAutoBusy) {
        setTopbarLoadingMpMvp(false);
        if (autoBtn) setBtnBusyMpMvp(autoBtn, false);
      }
    }
  }

  async function descargarConAuth(path, filenameFallback, openInTab = false) {
    return mpMvpRunAction(
      {
        busyLabel: openInTab ? 'Abriendo...' : 'Descargando...',
        modalTitle: openInTab ? 'Preparando documento...' : 'Generando archivo para descarga...',
        modalSub: filenameFallback ? `Archivo: ${filenameFallback}` : 'Aguardá un instante mientras generamos el comprobante.',
      },
      async () => {
        try {
          const resp = await apiMvp(path, { method: 'GET', rawResponse: true });
          const blob = await resp.blob();
          const urlObj = URL.createObjectURL(blob);
          if (openInTab) {
            window.open(urlObj, '_blank', 'noopener,noreferrer');
          } else {
            const a = document.createElement('a');
            a.href = urlObj;
            a.download = filenameFallback || 'documento';
            document.body.appendChild(a);
            a.click();
            a.remove();
          }
          setTimeout(() => URL.revokeObjectURL(urlObj), 60000);
        } catch (err) {
          toast(`⚠️ No se pudo abrir/descargar el archivo: ${err.message}`);
        }
      }
    );
  }

  function setBanner(msg, tone = 'info') {
    const el = document.getElementById('mpMvpBanner');
    if (!el) return;
    if (!msg) {
      el.style.display = 'none';
      el.innerHTML = '';
      return;
    }
    el.className = `mpmvp-banner mpmvp-banner--${tone}`;
    el.style.display = 'block';
    el.innerHTML = msg;
  }

  // ==========================================================================
  // DEFINICIÓN DE DOMINIOS Y ENCABEZADOS GUIADOS (ADMIN & ANALISTA)
  // ==========================================================================
  const SECTION_META = {
    inicio: {
      icon: '🏠',
      title: 'Resumen Operativo',
      adminSub: 'Vista ejecutiva con los indicadores clave, pendientes urgentes y accesos directos de toda la operatoria.',
      analystSub: 'Tu tablero diario de atención: revisá solicitudes pendientes, ventas QR y gestiones prioritarias.',
    },
    solicitudes: {
      icon: '📥',
      title: 'Bandeja de Pendientes y Gestiones',
      adminSub: 'Resolvé aumentos de disponible, adhesiones a líneas, ayudas económicas y notas/revocaciones con SLA legal.',
      analystSub: 'Analizá y tramitá pedidos de disponibles, líneas, ayudas económicas y notas legales ingresadas por asociados.',
    },
    ventas: {
      icon: '💳',
      title: 'Ventas y Órdenes de Compra',
      adminSub: 'Flujo operativo: verificá ticket del comercio → cargá estado FEDEM-Vikingo / Alta CUAD → incorporá a Liquidaciones.',
      analystSub: 'Controlá ventas QR, verificá tickets, cargá estado FEDEM-Vikingo y gestioná altas en CUAD.',
    },
    reservas: {
      icon: '📅',
      title: 'Reservas y Turnos',
      adminSub: 'Administrá la agenda de servicios, salones de eventos, recursos, profesionales y recordatorios automáticos.',
      analystSub: 'Consultá y gestioná la agenda diaria de turnos y reservas confirmadas o pendientes.',
    },
    asociados: {
      icon: '👥',
      title: 'Padrón de Asociados y Cupos',
      adminSub: 'Alta individual o por lote, límites 1 Pago / Cuotas, modo de acceso (Rápido / PIN WA) y validación de identidad.',
      analystSub: 'Consultá el padrón, editá datos y cupos habilitados y gestioná la modalidad de acceso a la app.',
    },
    lineas: {
      icon: '🏦',
      title: 'Líneas de Ayuda Económica',
      adminSub: 'Configurá el catálogo de líneas, habilitá cupos masivos por segmento y revisá la matriz por asociado.',
      analystSub: 'Consultá el catálogo de líneas vigentes y el estado de habilitación por asociado.',
    },
    comercios: {
      icon: '🏪',
      title: 'Comercios Adheridos',
      adminSub: 'Alta de comercios, credenciales QR, logos en CDN R2, CBU/Alias para transferencias y comisiones.',
      analystSub: 'Consultá el directorio de comercios adheridos, estado de habilitación y datos de contacto.',
    },
    promociones: {
      icon: '🏷️',
      title: 'Promociones y Beneficios',
      adminSub: 'Creá campañas con cuotas sin interés o descuentos, banners WebP y términos automáticos visibles en la PWA.',
      analystSub: 'Beneficios activos.',
    },
    evaluaciones_cuad: {
      icon: '📊',
      title: 'Evaluaciones CUAD',
      adminSub: 'Consultas de disponible, altas pre-llenadas desde ventas/ayudas y seguimiento de lotes CUAD.',
      analystSub: 'Consultas de disponible y altas operativas integradas con el sistema CUAD.',
    },
    evaluaciones_fedem: {
      icon: '🏛️',
      title: 'Evaluaciones FEDEM',
      adminSub: 'Auditoría documental, validaciones y seguimiento de operaciones FEDEM.',
      analystSub: 'Auditoría documental y seguimiento operativo de gestiones FEDEM.',
    },
    evaluaciones_sidecreer: {
      icon: '💳',
      title: 'Evaluaciones SIDECREER',
      adminSub: 'Consultas y lotes de disponible Sidecreer, conciliación de Sidecreer Pagos (vía extensión) y asistente de Link de Pago.',
      analystSub: 'Evaluaciones de disponible, lotes y conciliación segura con Sidecreer Pagos.',
    },
    ctacte: {
      icon: '📒',
      title: 'Cuentas Corrientes y Cobranzas',
      adminSub: 'Controlá vencimientos por Orden Madre o Cuotas FIFO, configurá ciclos de corte, mora y conciliaciones.',
      analystSub: 'Cuentas corrientes.',
    },
    liquidaciones: {
      icon: '💸',
      title: 'Liquidaciones a Comercios',
      adminSub: 'Incorporá ventas cargadas, revisá facturas PDF del comercio, emití liquidaciones y adjuntá comprobantes de transferencia.',
      analystSub: 'Liquidaciones.',
    },
    notificaciones: {
      icon: '🔔',
      title: 'Comunicación y Campañas Push',
      adminSub: 'Enviá notificaciones segmentadas a la PWA con vista previa móvil, métricas de apertura y mensajes en campanita.',
      analystSub: 'Notificaciones.',
    },
    configuracion: {
      icon: '⚙️',
      title: 'Configuración del Ecosistema',
      adminSub: 'Ajustes centrales de Mutual Modelo APP: Operatoria QR, Onboarding AMMER/MetaMap y Migración de Imágenes R2.',
      analystSub: 'Configuración.',
    },
  };

  function renderSectionHeader(tabId) {
    const el = document.getElementById('mpMvpSectionHeader');
    if (!el) return;
    const isAdmin = esAdminMvp();
    const meta = SECTION_META[tabId] || SECTION_META.inicio;
    const sub = isAdmin ? meta.adminSub : meta.analystSub;
    let ctaHtml = '';
    if (tabId === 'asociados') {
      ctaHtml = `<button type="button" class="mp-btn mp-btn-primary" onclick="window.abrirNuevoAsociadoMpMvp()">Nuevo Asociado</button>`;
    } else if (tabId === 'comercios' && isAdmin) {
      ctaHtml = `<button type="button" class="mp-btn mp-btn-primary" onclick="window.abrirNuevoComercioMpMvp()">Nuevo Comercio</button>`;
    } else if (tabId === 'promociones' && isAdmin) {
      ctaHtml = `<button type="button" class="mp-btn mp-btn-primary" onclick="window.abrirNuevaPromoMpMvp()">Nueva Promoción</button>`;
    } else if (tabId === 'ventas' && isAdmin) {
      ctaHtml = `<button type="button" class="mp-btn mp-btn-primary" onclick="window.toggleFormVentaManualMpMvp()">Cargar Venta Manual</button>`;
    } else if (tabId === 'liquidaciones' && isAdmin) {
      ctaHtml = `<button type="button" class="mp-btn mp-btn-primary" onclick="window.toggleFormLiqManualMpMvp()">Nueva Liquidación Manual</button>`;
    } else if (tabId === 'inicio') {
      ctaHtml = `<button type="button" class="mp-btn mp-btn-primary" onclick="window.cambiarSubtabMpMvp('solicitudes')">Ir a Pendientes</button>`;
    }
    el.innerHTML = `
      <div style="min-width:0;flex:1;">
        <h3 class="mpmvp-section-title"><span aria-hidden="true">${meta.icon}</span> <span>${esc(meta.title)}</span></h3>
        <p class="mpmvp-section-sub">${esc(sub)}</p>
      </div>
      ${ctaHtml ? `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">${ctaHtml}</div>` : ''}
    `;
  }

  // ==========================================================================
  // RENDER SHELL & KPIS
  // ==========================================================================
  function renderShell() {
    const root = document.getElementById('mpMvpBackofficeRoot');
    if (!root) return;
    _bindGlobalUiListeners();

    if (!tienePermisoMvp()) {
      root.innerHTML = `<div class="mpmvp-empty">Acceso restringido: el Backoffice de Mutual Pay está habilitado solo para usuarios <strong>Admin</strong> y <strong>Analista</strong>.</div>`;
      return;
    }

    const isAdmin = esAdminMvp();
    const permitidos = tabsPermitidosMvp();
    if (!permitidos.includes(state.subtab)) {
      state.subtab = permitidos[0] || 'inicio';
    }

    const _ico = (name, size) => (typeof global.uiIcon === 'function' ? global.uiIcon(name, { size: size || 15 }) : '');

    const navGroups = [
      {
        title: 'Operación Diaria',
        items: [
          { id: 'inicio', icon: _ico('layers', 15), label: 'Resumen Operativo' },
          {
            id: 'solicitudes',
            icon: _ico('inbox', 15),
            label: 'Pendientes',
            badgeHtml: '<span id="badgeMpMvpSolPendTop" class="mpmvp-badge mpmvp-badge--warn tabular-nums" style="display:none;">0</span>',
          },
          { id: 'ventas', icon: _ico('credit-card', 15), label: 'Ventas y Órdenes' },
          { id: 'reservas', icon: _ico('clock', 15), label: 'Reservas y Turnos' },
        ],
      },
      {
        title: 'Padrón y Oferta',
        items: [
          { id: 'asociados', icon: _ico('users', 15), label: 'Asociados y Cupos' },
          { id: 'lineas', icon: _ico('building', 15), label: 'Líneas de Ayuda' },
          { id: 'comercios', icon: _ico('store', 15), label: 'Comercios' },
          ...(isAdmin ? [{ id: 'promociones', icon: _ico('gift', 15), label: 'Promociones' }] : []),
        ],
      },
      ...(isAdmin
        ? [
            {
              title: 'Tesorería',
              items: [
                { id: 'ctacte', icon: _ico('book', 15), label: 'Cuentas Corrientes' },
                {
                  id: 'liquidaciones',
                  icon: _ico('wallet', 15),
                  label: 'Liquidaciones',
                  badgeHtml: '<span id="badgeMpMvpLiqPend" class="mpmvp-badge mpmvp-badge--warn tabular-nums" style="display:none;">0</span>',
                },
              ],
            },
            {
              title: 'Sistema',
              items: [
                { id: 'notificaciones', icon: _ico('bell', 15), label: 'Comunicación y Push' },
                { id: 'configuracion', icon: _ico('sliders', 15), label: 'Configuración' },
              ],
            },
          ]
        : []),
    ];

    const allPanelIds = tabsPermitidosMvp();

    root.innerHTML = `
      <div class="mpmvp-shell" id="mpMvpShellRoot">
        <div class="mpmvp-hero" id="mpMvpHeroBar">
          <div class="mpmvp-hero-left">
            <div class="mpmvp-hero-title">
              <span>${_ico('wallet', 17)} Mutual Modelo APP · Backoffice</span>
              ${isAdmin
                ? `<span class="mpmvp-pill mpmvp-pill--brand">${_ico('shield', 13)} Administrador</span>`
                : `<span class="mpmvp-pill mpmvp-pill--analyst">${_ico('user', 13)} Analista · Operativo</span>`}
              <span id="mpMvpSyncPill" class="mpmvp-sync-pill">${state.lastSyncLabel ? `✓ ${esc(state.lastSyncLabel)}` : '✓ Conectado'}</span>
            </div>
            <p class="mpmvp-hero-sub">
              ${isAdmin
                ? 'Consola unificada para operación diaria, padrón de asociados, comercios, tesorería, comunicación y ajustes de la App.'
                : 'Espacio de trabajo guiado para atención de pendientes, ventas QR, asociados, líneas y reservas.'}
            </p>
          </div>
          <div class="mpmvp-hero-actions" style="display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;">
            <button type="button" id="btnMpMvpToggleInnerNav" class="mpmvp-btn-ghost" onclick="window.toggleSidebarInternaMpMvp()" title="Ocultar o mostrar el menú interno para ganar espacio en pantalla">
              ⇄ Menú interno
            </button>
            ${isAdmin ? `
              <button type="button" id="btnMpMvpOperacionQr" class="mpmvp-btn-ghost" onclick="window.cambiarSubtabMpMvp('configuracion')" title="Abrir Configuración del Ecosistema (QR, Onboarding y R2)">
                ${_ico('sliders', 14)} Ajustes · QR: ${esc(etiquetaModoOperacionQr(state.modoOperacionQr))}
              </button>
            ` : ''}
            <button type="button" id="btnMpMvpRefreshAll" class="mp-btn mp-btn-primary" onclick="window.cargarTodoMutualPayMvp(true, this)">Actualizar
            </button>
          </div>
        </div>

        <div id="mpMvpTopProgress" class="mpmvp-topbar-progress" aria-hidden="true"><span></span></div>

        <div class="mpmvp-workspace" id="mpMvpWorkspaceEl">
          <nav class="mpmvp-sidebar" id="mpMvpInnerSidebar" role="tablist" aria-label="Menú Backoffice Mutual Modelo APP">
            ${navGroups.map((g) => `
              <div class="mpmvp-nav-group">
                <div class="mpmvp-nav-group-title">${esc(g.title)}</div>
                ${g.items.map((it) => `
                  <button
                    type="button"
                    role="tab"
                    aria-selected="${state.subtab === it.id ? 'true' : 'false'}"
                    id="btnMpMvpNav_${it.id}"
                    class="mpmvp-nav-item ${state.subtab === it.id ? 'active' : ''}"
                    onclick="window.cambiarSubtabMpMvp('${it.id}')"
                  >
                    <span class="mpmvp-nav-item-main"><span aria-hidden="true">${it.icon}</span><span>${esc(it.label)}</span></span>
                    ${it.badgeHtml || ''}
                  </button>
                `).join('')}
              </div>
            `).join('')}
          </nav>

          <div class="mpmvp-content-col">
            <div id="mpMvpBanner" style="display:none;"></div>
            <div id="mpMvpSectionHeader" class="mpmvp-section-header"></div>
            <div id="mpMvpKpiStrip" class="mpmvp-kpi-grid mpmvp-kpi-grid--3" style="${state.subtab === 'inicio' ? '' : 'display:none;'}"></div>
            ${allPanelIds.map((id) => `<div id="mpMvpPanel_${id}" class="mpmvp-panel ${state.subtab === id ? 'active' : ''}"></div>`).join('')}
          </div>
        </div>
      </div>
    `;
    state.renderedRole = isAdmin ? 'admin' : 'analista';
    renderSectionHeader(state.subtab);
    if (!state.hasLoadedOnce) {
      const kpiBox = document.getElementById('mpMvpKpiStrip');
      if (kpiBox && state.subtab === 'inicio') {
        kpiBox.innerHTML = `
          <div class="mpmvp-skeleton mpmvp-skeleton-card"></div>
          <div class="mpmvp-skeleton mpmvp-skeleton-card"></div>
          <div class="mpmvp-skeleton mpmvp-skeleton-card"></div>
        `;
      }
      const activePan = document.getElementById(`mpMvpPanel_${state.subtab}`);
      if (activePan) {
        activePan.innerHTML = renderSkeletonPanelHtml(state.subtab === 'inicio' ? 'inicio' : 'table');
      }
    }
    if (isAdmin) actualizarBotonOperacionQr();
  }

  function etiquetaModoOperacionQr(modo) {
    const m = String(modo || 'AMBOS').toUpperCase();
    if (m === 'QR_COMERCIO') return 'Solo QR Comercio';
    if (m === 'QR_ASOCIADO') return 'Solo QR Asociado';
    return 'Ambos Modos';
  }

  function actualizarBotonOperacionQr() {
    const btn = document.getElementById('btnMpMvpOperacionQr');
    if (!btn) return;
    btn.textContent = `⚙️ Ajustes · QR: ${etiquetaModoOperacionQr(state.modoOperacionQr)}`;
  }

  function renderPanelConfigOperacionQr() {
    const box = document.getElementById('mpMvpOperacionQrBox');
    if (!box) return;
    const inConfigPage = state.subtab === 'configuracion';
    if (!state.panelOperacionQrAbierto && !inConfigPage) {
      box.innerHTML = '';
      return;
    }
    const modoActual = String(state.modoOperacionQr || 'AMBOS').toUpperCase();
    const meta = state.configOperacionQrMeta || {};
    const opciones = [
      {
        id: 'AMBOS',
        titulo: 'Ambos Modos Habilitados',
        badge: 'Recomendado',
        descComercio: 'El comercio elige entre "Generar QR de Cobro" (Modo B) o "Escanear QR del Asociado" (Modo A).',
        descAsociado: 'El asociado ve "Pagar con QR" (escanea el del comercio) y "Mostrar mi QR" en su pantalla principal.',
      },
      {
        id: 'QR_COMERCIO',
        titulo: 'Solo QR de Cobro del Comercio (Modo B)',
        badge: 'Estilo Billetera',
        descComercio: 'El comercio carga importe y cuotas, genera un QR de cobro y espera la confirmación del cliente.',
        descAsociado: 'El asociado toca "Pagar con QR", escanea el QR del comercio, revisa monto/cuotas y acepta la compra.',
      },
      {
        id: 'QR_ASOCIADO',
        titulo: 'Solo QR Único del Asociado (Modo A)',
        badge: 'Clásico',
        descComercio: 'El comercio carga importe y cuotas y escanea el QR que le muestra el asociado (o código MP-XXXX).',
        descAsociado: 'El asociado toca "Mostrar mi QR" para que el comercio realice el cobro.',
      },
    ];

    box.innerHTML = `
      <div class="mpmvp-form-card" style="margin-bottom:1rem;border:1.5px solid #bfdbfe;">
        <div class="mpmvp-form-head">
          <div>
            <h4 style="margin:0;">Configuración de Operatoria QR (PWA Asociados y Comercios)</h4>
            <p style="margin:4px 0 0;font-size:0.82rem;color:#64748b;">
              Elegí cómo operan las compras con QR en la app. El cambio impacta inmediatamente sin necesidad de actualizar la PWA.
              ${meta.updated_by ? `<br/>Última modificación: <strong>${esc(meta.updated_by)}</strong>${meta.updated_at ? ` (${esc(meta.updated_at)})` : ''}` : ''}
            </p>
          </div>
          ${!inConfigPage ? `<button type="button" class="mpmvp-btn-ghost" onclick="window.togglePanelOperacionQrMpMvp()">Cerrar</button>` : ''}
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:0.75rem;margin-top:0.85rem;">
          ${opciones
            .map((op) => {
              const sel = modoActual === op.id;
              return `
                <label style="display:flex;flex-direction:column;gap:0.4rem;padding:0.9rem;border-radius:12px;border:2px solid ${sel ? '#135596' : '#cbd5e1'};background:${sel ? '#eff6ff' : 'var(--bg-card, #fff)'};cursor:pointer;transition:border-color 0.15s;">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                    <span style="display:flex;align-items:center;gap:0.45rem;font-weight:800;font-size:0.9rem;color:#0f2744;">
                      <input type="radio" name="radMpMvpOperacionQr" value="${op.id}" ${sel ? 'checked' : ''} onchange="window.seleccionarModoOperacionQrMpMvp('${op.id}')" />
                      ${esc(op.titulo)}
                    </span>
                    <span class="mpmvp-pill ${sel ? 'mpmvp-pill--brand' : ''}" style="font-size:0.7rem;">${esc(op.badge)}</span>
                  </div>
                  <div style="font-size:0.78rem;color:#475569;line-height:1.45;">
                    <div><strong>Comercio:</strong> ${esc(op.descComercio)}</div>
                    <div style="margin-top:0.25rem;"><strong>Asociado:</strong> ${esc(op.descAsociado)}</div>
                  </div>
                </label>
              `;
            })
            .join('')}
        </div>

        <div style="display:flex;justify-content:flex-end;gap:0.6rem;margin-top:0.95rem;padding-top:0.75rem;border-top:1px solid #e2e8f0;">
          ${!inConfigPage ? `<button type="button" class="mpmvp-btn-ghost" onclick="window.togglePanelOperacionQrMpMvp()">Cancelar</button>` : ''}
          <button type="button" class="mp-btn mp-btn-primary" ${state.guardandoOperacionQr ? 'disabled' : ''} onclick="window.guardarConfigOperacionQrMpMvp()">
            ${state.guardandoOperacionQr ? '<span class="mpmvp-spinner" aria-hidden="true"></span> Guardando...' : '💾 Guardar Operatoria QR'}
          </button>
        </div>
      </div>
    `;
  }

  async function togglePanelOperacionQrMpMvp() {
    if (esAdminMvp() && state.subtab !== 'configuracion') {
      cambiarSubtabMpMvp('configuracion');
      return;
    }
    state.panelOperacionQrAbierto = !state.panelOperacionQrAbierto;
    if (state.panelOperacionQrAbierto) {
      try {
        const res = await apiMvp('/admin/config/operacion');
        if (res && res.modo_operacion_qr) {
          state.modoOperacionQr = res.modo_operacion_qr;
          state.configOperacionQrMeta = res;
          actualizarBotonOperacionQr();
        }
      } catch (_) {}
    }
    renderPanelConfigOperacionQr();
  }

  function seleccionarModoOperacionQrMpMvp(modo) {
    state.modoOperacionQr = String(modo || 'AMBOS').toUpperCase();
    renderPanelConfigOperacionQr();
  }

  async function guardarConfigOperacionQrMpMvp() {
    const checked = document.querySelector('input[name="radMpMvpOperacionQr"]:checked');
    const modo = checked ? checked.value : state.modoOperacionQr || 'AMBOS';
    return mpMvpRunAction(
      { key: 'guardar_qr', busyLabel: 'Guardando...', doneLabel: '✓ Guardado' },
      async () => {
        state.guardandoOperacionQr = true;
        renderPanelConfigOperacionQr();
        try {
          const res = await apiMvp('/admin/config/operacion', {
            method: 'PUT',
            body: JSON.stringify({ modo_operacion_qr: modo }),
          });
          state.modoOperacionQr = res.modo_operacion_qr || modo;
          state.configOperacionQrMeta = res;
          actualizarBotonOperacionQr();
          toast(`✅ Operatoria QR actualizada: ${etiquetaModoOperacionQr(state.modoOperacionQr)}.`);
        } catch (err) {
          toast(`⚠️ No se pudo guardar la operatoria QR: ${err.message}`);
        } finally {
          state.guardandoOperacionQr = false;
          renderPanelConfigOperacionQr();
        }
      }
    );
  }

  function renderPanelMigrarCdn() {
    const box = document.getElementById('mpMvpMigrarCdnBox');
    if (!box) return;
    const inConfigPage = state.subtab === 'configuracion';
    if (!state.panelMigrarCdnAbierto && !inConfigPage) {
      box.innerHTML = '';
      return;
    }
    const res = state.migrarCdnResultado || null;
    const busy = !!state.migrarCdnCargando;
    const cleanup = !!state.migrarCdnCleanup;
    const fmtKb = (b) => {
      const n = Number(b || 0);
      if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
      return `${(n / 1024).toFixed(1)} KB`;
    };
    const det = (res && res.detectadas) || {};
    const mig = (res && res.migradas) || {};
    const totalDet = Number(det.logos || 0) + Number(det.banners || 0) + Number(det.productos || 0) + Number(det.reservas || 0);
    const totalMig = Number(mig.logos || 0) + Number(mig.banners || 0) + Number(mig.productos || 0) + Number(mig.reservas || 0);
    const errores = Array.isArray(res && res.errores) ? res.errores : [];

    box.innerHTML = `
      <div class="mpmvp-form-card" style="margin-bottom:1rem;border:1.5px solid #bfdbfe;">
        <div class="mpmvp-form-head">
          <div>
            <h4 style="margin:0;">Migración de Imágenes a Cloudflare R2 (WebP)</h4>
            <p style="margin:4px 0 0;font-size:0.82rem;color:#64748b;">
              Pasa logos de comercios, banners de promociones, productos de e-commerce y fotos de reservas desde Supabase Storage a R2 en formato WebP liviano.
            </p>
          </div>
          ${!inConfigPage ? `<button type="button" class="mpmvp-btn-ghost" onclick="window.togglePanelMigrarCdnMpMvp()">Cerrar</button>` : ''}
        </div>

        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.75rem;margin-top:0.85rem;">
          <button type="button" class="mpmvp-btn-ghost" ${busy ? 'disabled' : ''} onclick="window.ejecutarMigracionCdnMpMvp(true)">
            ${busy ? '<span class="mpmvp-spinner" aria-hidden="true"></span> Procesando...' : '🔍 1) Auditar pendientes'}
          </button>
          <button type="button" class="mp-btn mp-btn-primary" ${busy ? 'disabled' : ''} onclick="window.ejecutarMigracionCdnMpMvp(false)">
            ${busy ? '<span class="mpmvp-spinner" aria-hidden="true"></span> Migrando...' : '🚀 2) Migrar a R2 ahora'}
          </button>
          <label style="display:inline-flex;align-items:center;gap:0.4rem;font-size:0.82rem;color:#334155;cursor:pointer;">
            <input type="checkbox" ${cleanup ? 'checked' : ''} ${busy ? 'disabled' : ''} onchange="window.toggleCleanupMigrarCdnMpMvp(this.checked)" />
            Eliminar copia vieja de Supabase al migrar
          </label>
        </div>

        ${res ? `
          <div style="margin-top:0.9rem;padding:0.85rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;font-size:0.83rem;color:#1e293b;">
            <div style="display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;margin-bottom:0.5rem;">
              <span class="mpmvp-pill ${res.dry_run ? '' : 'mpmvp-pill--ok'}">${res.dry_run ? 'Solo auditoría (sin cambios)' : 'Migración aplicada'}</span>
              <span class="mpmvp-pill mpmvp-pill--brand">Proveedor: ${esc(String(res.provider || 'desconocido').toUpperCase())}</span>
              ${!res.dry_run && res.bytes_origen ? `<span class="mpmvp-pill tabular-nums">Peso: ${fmtKb(res.bytes_origen)} → ${fmtKb(res.bytes_webp)} WebP</span>` : ''}
              ${res.eliminadas_supabase ? `<span class="mpmvp-pill tabular-nums">Liberadas en Supabase: ${Number(res.eliminadas_supabase)}</span>` : ''}
            </div>
            <div class="tabular-nums">
              <strong>Detectadas en Supabase:</strong> ${totalDet}
              (Logos: ${Number(det.logos || 0)}, Banners: ${Number(det.banners || 0)}, Productos: ${Number(det.productos || 0)}, Reservas: ${Number(det.reservas || 0)})
            </div>
            ${!res.dry_run ? `
              <div class="tabular-nums" style="margin-top:0.25rem;">
                <strong>Migradas a R2:</strong> ${totalMig}
                (Logos: ${Number(mig.logos || 0)}, Banners: ${Number(mig.banners || 0)}, Productos: ${Number(mig.productos || 0)}, Reservas: ${Number(mig.reservas || 0)})
              </div>
            ` : ''}
            ${errores.length ? `
              <div style="margin-top:0.5rem;color:#b91c1c;">
                <strong>Errores (${errores.length}):</strong>
                <ul style="margin:0.25rem 0 0 1.1rem;padding:0;">
                  ${errores.slice(0, 10).map((e) => `<li>${esc(String(e))}</li>`).join('')}
                </ul>
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }

  function togglePanelMigrarCdnMpMvp() {
    if (esAdminMvp() && state.subtab !== 'configuracion') {
      cambiarSubtabMpMvp('configuracion');
      return;
    }
    state.panelMigrarCdnAbierto = !state.panelMigrarCdnAbierto;
    renderPanelMigrarCdn();
  }

  function toggleCleanupMigrarCdnMpMvp(checked) {
    state.migrarCdnCleanup = !!checked;
    renderPanelMigrarCdn();
  }

  async function ejecutarMigracionCdnMpMvp(dryRun) {
    const esDry = !!dryRun;
    const cleanup = !esDry && !!state.migrarCdnCleanup;
    if (!esDry) {
      const msg = cleanup
        ? '¿Migrar todas las imágenes pendientes a Cloudflare R2 y ELIMINAR las copias viejas de Supabase Storage?'
        : '¿Migrar todas las imágenes pendientes a Cloudflare R2? (Las copias en Supabase se conservan como respaldo).';
      if (!window.confirm(msg)) return;
    }
    return mpMvpRunAction(
      {
        key: 'migrar_cdn',
        busyLabel: esDry ? 'Auditando...' : 'Migrando a R2...',
        modalTitle: esDry ? 'Auditando imágenes en Supabase Storage...' : 'Migrando imágenes a Cloudflare R2 (WebP)...',
        modalSub: esDry
          ? 'Revisando logos, banners, productos y fotos de reservas sin modificar registros.'
          : 'Optimizando imágenes a WebP, subiendo a Cloudflare R2 y actualizando referencias en la base de datos.',
      },
      async () => {
        state.migrarCdnCargando = true;
        renderPanelMigrarCdn();
        try {
          const qs = `dry_run=${esDry ? 'true' : 'false'}&cleanup_supabase=${cleanup ? 'true' : 'false'}`;
          const res = await apiMvp(`/admin/media/migrar-cdn?${qs}`, { method: 'POST' });
          state.migrarCdnResultado = res;
          if (esDry) {
            toast('🔍 Auditoría de imágenes completada.');
          } else {
            toast('✅ Migración de imágenes a R2 finalizada.');
          }
        } catch (err) {
          toast(`⚠️ Error al migrar imágenes: ${err.message}`);
        } finally {
          state.migrarCdnCargando = false;
          renderPanelMigrarCdn();
        }
      }
    );
  }

  function renderPanelConfiguracion() {
    const panel = document.getElementById('mpMvpPanel_configuracion');
    if (!panel) return;
    if (!esAdminMvp()) {
      panel.innerHTML = `<div class="mpmvp-empty">Sección exclusiva para rol Administrador.</div>`;
      return;
    }
    panel.innerHTML = `
      <div id="mpMvpBannersServiciosBox"></div>
      <div id="mpMvpOperacionQrBox"></div>
      <div id="mpMvpMigrarCdnBox"></div>
      <div class="mpmvp-form-card" style="border:1.5px solid #cbd5e1;">
        <div class="mpmvp-form-head">
          <div>
            <h4 style="margin:0;">Onboarding y Primer Login (Firmas AMMER / MetaMap)</h4>
            <p style="margin:4px 0 0;font-size:0.82rem;color:#64748b;">
              Definí si los asociados nuevos deben validar identidad o firmar adhesión antes de operar en la PWA.
            </p>
          </div>
          <button type="button" class="mp-btn mp-btn-primary" onclick="window.abrirOnboardingDesdeConfigMpMvp()">Configurar Primer Login
          </button>
        </div>
      </div>
    `;
    renderPanelBannersServicios();
    renderPanelConfigOperacionQr();
    renderPanelMigrarCdn();
  }

  function abrirOnboardingDesdeConfigMpMvp() {
    cambiarSubtabMpMvp('asociados');
    if (typeof toggleConfigOnboardingMpMvp === 'function') {
      toggleConfigOnboardingMpMvp(true);
    }
  }

  function _totalPendientesBandeja() {
    return (
      Number(state.solicitudesPendientes || 0)
      + Number(state.solicitudesLineaPendientes || 0)
      + Number(state.solicitudesAyudaPendientes || 0)
      + Number(state.gestionesLegalesPendientes || 0)
    );
  }

  function renderKpis() {
    const box = document.getElementById('mpMvpKpiStrip');
    if (!box) return;
    const isAdmin = esAdminMvp();
    const r = (state.resumen && state.resumen.kpis) ? state.resumen.kpis : (state.resumen || {});
    const asocTotal = r.asociados_total ?? state.asociados.length ?? 0;
    const asocActivos = r.asociados_activos ?? 0;
    const asocPin = r.asociados_pin_whatsapp ?? r.asociados_pin_wa ?? 0;
    const asocRapido = r.asociados_acceso_rapido ?? Math.max(0, asocTotal - asocPin);
    const cupoDisp = r.cupo_disponible_total ?? 0;
    const limTotal = r.limite_total_asignado ?? state.asociados.reduce((acc, a) => acc + (a.estado === 'ACTIVO' ? Number(a.limite_total || 0) : 0), 0);
    const comActivos = r.comercios_activos ?? 0;
    const venCant = r.ventas_aprobadas ?? r.ventas_aprobadas_cant ?? 0;
    const venMonto = r.monto_ventas_aprobadas ?? r.ventas_aprobadas_monto ?? 0;
    const pendLiq = r.pendiente_liquidar ?? r.ventas_pendientes_liquidar ?? 0;
    const sinFact = r.ventas_sin_factura ?? 0;
    const totalPend = _totalPendientesBandeja();

    // Regla 3-5-1: exactamente 3 KPIs accionables de alto valor, diferenciados por rol
    if (!isAdmin) {
      box.innerHTML = `
        <button type="button" class="mpmvp-kpi-card mpmvp-kpi-card--clickable ${totalPend > 0 ? 'mpmvp-kpi-card--warn' : 'mpmvp-kpi-card--ok'}" onclick="window.cambiarSubtabMpMvp('solicitudes')">
          <span class="mpmvp-kpi-lbl">Bandeja de Pendientes</span>
          <strong class="mpmvp-kpi-val tabular-nums" style="color:${totalPend > 0 ? '#b45309' : '#047857'};">${esc(totalPend)}</strong>
          <span class="mpmvp-kpi-sub">Aumentos: ${esc(state.solicitudesPendientes || 0)} · Líneas/Ayudas: ${esc((state.solicitudesLineaPendientes || 0) + (state.solicitudesAyudaPendientes || 0))} · Legal: ${esc(state.gestionesLegalesPendientes || 0)}</span>
        </button>
        <button type="button" class="mpmvp-kpi-card mpmvp-kpi-card--clickable mpmvp-kpi-card--brand" onclick="window.cambiarSubtabMpMvp('ventas')">
          <span class="mpmvp-kpi-lbl">Ventas Aprobadas</span>
          <strong class="mpmvp-kpi-val tabular-nums">${esc(venCant)} <small>operaciones</small></strong>
          <span class="mpmvp-kpi-sub">Comercios activos: ${esc(comActivos)} · Sin ticket: ${esc(sinFact)}</span>
        </button>
        <button type="button" class="mpmvp-kpi-card mpmvp-kpi-card--clickable mpmvp-kpi-card--ok" onclick="window.cambiarSubtabMpMvp('asociados')">
          <span class="mpmvp-kpi-lbl">Asociados Activos</span>
          <strong class="mpmvp-kpi-val tabular-nums">${esc(asocActivos)} <small>/ ${esc(asocTotal)}</small></strong>
          <span class="mpmvp-kpi-sub">${esc(asocRapido)} Rápido · 🔐 ${esc(asocPin)} PIN WA</span>
        </button>
      `;
      renderPanelInicio();
      return;
    }

    box.innerHTML = `
      <button type="button" class="mpmvp-kpi-card mpmvp-kpi-card--clickable ${totalPend > 0 ? 'mpmvp-kpi-card--warn' : 'mpmvp-kpi-card--ok'}" onclick="window.cambiarSubtabMpMvp('solicitudes')">
        <span class="mpmvp-kpi-lbl">Pendientes de Gestión</span>
        <strong class="mpmvp-kpi-val tabular-nums" style="color:${totalPend > 0 ? '#b45309' : '#047857'};">${esc(totalPend)}</strong>
        <span class="mpmvp-kpi-sub">Solicitudes: ${esc((state.solicitudesPendientes || 0) + (state.solicitudesLineaPendientes || 0) + (state.solicitudesAyudaPendientes || 0))} · Legal SLA: ${esc(state.gestionesLegalesPendientes || 0)}</span>
      </button>
      <button type="button" class="mpmvp-kpi-card mpmvp-kpi-card--clickable mpmvp-kpi-card--brand" onclick="window.cambiarSubtabMpMvp('liquidaciones')">
        <span class="mpmvp-kpi-lbl">Ventas y Pendiente Liquidar</span>
        <strong class="mpmvp-kpi-val tabular-nums">${esc(fmtArs(venMonto))}</strong>
        <span class="mpmvp-kpi-sub tabular-nums">${esc(venCant)} ops · Pend. liquidar: ${esc(fmtArs(pendLiq))} · Sin ticket: ${esc(sinFact)}</span>
      </button>
      <button type="button" class="mpmvp-kpi-card mpmvp-kpi-card--clickable mpmvp-kpi-card--ok" onclick="window.cambiarSubtabMpMvp('asociados')">
        <span class="mpmvp-kpi-lbl">Padrón y Cupo Disponible</span>
        <strong class="mpmvp-kpi-val tabular-nums">${esc(fmtArs(cupoDisp))}</strong>
        <span class="mpmvp-kpi-sub tabular-nums">${esc(asocActivos)}/${esc(asocTotal)} asociados · ${esc(comActivos)} comercios · Lím: ${esc(fmtArs(limTotal))}</span>
      </button>
    `;
    renderPanelInicio();
  }

  function renderPanelInicio() {
    const panel = document.getElementById('mpMvpPanel_inicio');
    if (!panel) return;
    if (!state.hasLoadedOnce && !state.resumen) {
      panel.innerHTML = renderSkeletonPanelHtml('inicio', 'Cargando resumen operativo...');
      return;
    }

    const isAdmin = esAdminMvp();
    const r = (state.resumen && state.resumen.kpis) ? state.resumen.kpis : (state.resumen || {});
    const sinFact = Number(r.ventas_sin_factura || 0);
    const totalPend = _totalPendientesBandeja();
    const pendCargadas = Number(state.pendientesCargadasCount || 0);
    const legalesPend = Number(state.gestionesLegalesPendientes || 0);

    const alertas = [];
    if (legalesPend > 0) {
      alertas.push({
        tone: 'danger',
        title: `⚖️ ${legalesPend} trámite(s) legal(es) con plazo en curso`,
        sub: 'Revisá Notas al Consejo Directivo (20 días) y Revocaciones / Restituciones (48 hs).',
        cta: 'Revisar Legal',
        onclick: `window.cambiarSubtabMpMvp('solicitudes');window.cambiarSolicitudesSubtabMpMvp && window.cambiarSolicitudesSubtabMpMvp('legales');`,
      });
    }
    if (totalPend > 0) {
      alertas.push({
        tone: 'warn',
        title: `📥 ${totalPend} solicitud(es) esperando análisis`,
        sub: 'Aumentos de disponible, líneas de ayuda y ayudas económicas ingresadas por asociados.',
        cta: 'Abrir Bandeja',
        onclick: `window.cambiarSubtabMpMvp('solicitudes')`,
      });
    }
    if (isAdmin && pendCargadas > 0) {
      alertas.push({
        tone: 'warn',
        title: `💸 ${pendCargadas} venta(s) "Cargado" listas para liquidar`,
        sub: 'Podés incorporarlas a la liquidación Emitida de cada comercio en un clic.',
        cta: 'Ir a Liquidaciones',
        onclick: `window.cambiarSubtabMpMvp('liquidaciones')`,
      });
    }
    if (sinFact > 0) {
      alertas.push({
        tone: 'info',
        title: `📎 ${sinFact} venta(s) aprobada(s) sin ticket adjunto`,
        sub: 'Controlá el comprobante del comercio antes de cerrar la carga FEDEM.',
        cta: 'Filtrar en Ventas',
        onclick: `window.irAVentasSinTicketMpMvp()`,
      });
    }
    if (alertas.length === 0) {
      alertas.push({
        tone: 'ok',
        title: '✅ Todo al día en tu bandeja operativa',
        sub: 'No hay trámites urgentes ni liquidaciones pendientes de sincronizar en este momento.',
        cta: 'Ver Ventas',
        onclick: `window.cambiarSubtabMpMvp('ventas')`,
      });
    }

    const accesos = isAdmin
      ? [
          { icon: '👥', title: 'Alta / Padrón de Asociados', desc: 'Cargar asociados individuales, importar lote CSV/Sheets o ajustar cupos.', tab: 'asociados' },
          { icon: '💳', title: 'Monitor de Ventas QR', desc: 'Verificar tickets, estado FEDEM-Vikingo, gestiones hijas y Alta CUAD.', tab: 'ventas' },
          { icon: '💸', title: 'Liquidaciones y Pagos', desc: 'Emitir liquidaciones por comercio y adjuntar comprobantes de transferencia.', tab: 'liquidaciones' },
          { icon: '⚙️', title: 'Ajustes del Ecosistema', desc: 'Operatoria QR, Onboarding AMMER/MetaMap y Migración de Imágenes R2.', tab: 'configuracion' },
        ]
      : [
          { icon: '📥', title: 'Atender Pendientes', desc: 'Resolver pedidos de aumento, líneas de ayuda, ayudas económicas y legales.', tab: 'solicitudes' },
          { icon: '💳', title: 'Gestionar Ventas y CUAD', desc: 'Controlar tickets, cargar estado FEDEM-Vikingo y dar de alta en CUAD.', tab: 'ventas' },
          { icon: '👥', title: 'Consultar Asociados', desc: 'Buscar por DNI, revisar disponibles vinculados y cambiar Acceso Rápido / PIN.', tab: 'asociados' },
          { icon: '📅', title: 'Agenda de Reservas', desc: 'Ver turnos confirmados, confirmar solicitudes y enviar recordatorios.', tab: 'reservas' },
        ];

    panel.innerHTML = `
      <div class="mpmvp-card" style="margin-bottom:12px;">
        <div class="mpmvp-form-head" style="margin-bottom:0.75rem;">
          <h4>Qué requiere tu atención ahora</h4>
          <span class="mpmvp-pill mpmvp-pill--brand">${isAdmin ? 'Vista Administrador' : 'Vista Analista'}</span>
        </div>
        <div class="mpmvp-home-grid">
          ${alertas.map((a) => `
            <div class="mpmvp-alert-card mpmvp-alert-card--${a.tone}">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:800;font-size:0.84rem;color:#0f2744;">${a.title}</div>
                <div style="font-size:0.75rem;color:#475569;margin-top:3px;line-height:1.4;">${esc(a.sub)}</div>
              </div>
              <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="${a.onclick}">${esc(a.cta)}</button>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="mpmvp-card">
        <div class="mpmvp-form-head" style="margin-bottom:0.75rem;">
          <h4>Accesos rápidos guiados</h4>
          <span class="mpmvp-cell-sub">Elegí un flujo para comenzar</span>
        </div>
        <div class="mpmvp-quick-grid">
          ${accesos.map((ac) => `
            <button type="button" class="mpmvp-quick-tile" onclick="window.cambiarSubtabMpMvp('${ac.tab}')">
              <strong><span aria-hidden="true">${ac.icon}</span> ${esc(ac.title)}</strong>
              <span>${esc(ac.desc)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  function irAVentasSinTicketMpMvp() {
    state.filtroVentas.sin_factura = true;
    cambiarSubtabMpMvp('ventas');
    cargarVentas().catch((err) => toast(`⚠️ ${err.message}`));
  }

  function aplicarModoEnfocadoMpMvp(mode, targetSubtab) {
    const isFocus = mode === 'evaluaciones';
    global._mpMvpFocusMode = isFocus ? 'evaluaciones' : 'full';
    const shell = document.getElementById('mpMvpShellRoot');
    const bar = document.getElementById('mpMvpEvalFocusBar');
    const hero = document.getElementById('mpMvpHeroBar');
    const ws = document.getElementById('mpMvpWorkspaceEl');
    if (shell) shell.classList.toggle('mpmvp-shell--eval-focus', isFocus);
    if (bar) bar.style.display = isFocus ? '' : 'none';
    if (hero) hero.style.display = isFocus ? 'none' : '';
    if (ws) ws.classList.toggle('mpmvp-workspace--focused', isFocus);
    if (!isFocus) {
      const titleEl = document.getElementById('headerPageTitle');
      const subEl = document.getElementById('headerPageSubtitle');
      if (titleEl) titleEl.textContent = 'Mutual Modelo APP · Backoffice';
      if (subEl) subEl.textContent = 'Consola unificada de asociados, KYC, comercios, liquidaciones QR y cruce AMMER';
      document.querySelectorAll('.sidebar-nav-item[data-view]').forEach((b) => {
        b.classList.toggle('active', b.dataset.view === 'view-mutual-pay');
      });
    } else if (targetSubtab) {
      global._mpMvpActiveSubtab = targetSubtab;
    }
  }
  global.aplicarModoEnfocadoMpMvp = aplicarModoEnfocadoMpMvp;

  function toggleSidebarInternaMpMvp() {
    const ws = document.getElementById('mpMvpWorkspaceEl');
    if (!ws) return;
    ws.classList.toggle('mpmvp-workspace--collapsed');
  }
  global.toggleSidebarInternaMpMvp = toggleSidebarInternaMpMvp;

  function cambiarSubtabMpMvp(tab) {
    if (tab === 'evaluaciones_cuad' || tab === 'evaluaciones_fedem' || tab === 'evaluaciones_sidecreer') {
      const aliasMap = {
        evaluaciones_cuad: 'evaluaciones-cuad',
        evaluaciones_fedem: 'evaluaciones-fedem',
        evaluaciones_sidecreer: 'evaluaciones-sidecreer',
      };
      if (typeof global.cambiarVistaPrincipal === 'function') {
        global.cambiarVistaPrincipal(aliasMap[tab]);
        return;
      }
    }
    const permitidos = tabsPermitidosMvp();
    const safeTab = permitidos.includes(tab) ? tab : (permitidos[0] || 'inicio');
    state.subtab = safeTab;
    global._mpMvpActiveSubtab = safeTab;
    cerrarRowMenusMpMvp();

    permitidos.forEach((id) => {
      const navBtn = document.getElementById(`btnMpMvpNav_${id}`);
      const isAct = id === safeTab;
      if (navBtn) {
        navBtn.classList.toggle('active', isAct);
        navBtn.setAttribute('aria-selected', isAct ? 'true' : 'false');
      }
      const pan = document.getElementById(`mpMvpPanel_${id}`);
      if (pan) pan.classList.toggle('active', isAct);
    });

    const kpiBox = document.getElementById('mpMvpKpiStrip');
    if (kpiBox) {
      kpiBox.style.display = safeTab === 'inicio' ? '' : 'none';
    }
    renderSectionHeader(safeTab);

    if (safeTab === 'inicio') {
      renderKpis();
      renderPanelInicio();
    }
    if (safeTab === 'asociados') renderPanelAsociados();
    if (safeTab === 'lineas') renderPanelLineas();
    if (safeTab === 'comercios') renderPanelComercios();
    if (safeTab === 'promociones') renderPanelPromociones();
    if (safeTab === 'ventas') renderPanelVentas();
    if (safeTab === 'ctacte') renderPanelCuentasCorrientes();
    if (safeTab === 'solicitudes') renderPanelSolicitudes();
    if (safeTab === 'notificaciones') renderPanelNotificaciones();
    if (safeTab === 'liquidaciones') renderPanelLiquidaciones();
    if (safeTab === 'configuracion') renderPanelConfiguracion();
    if (safeTab === 'reservas' && typeof global.renderPanelReservasMpMvp === 'function') {
      global.renderPanelReservasMpMvp();
    }
    // Carga inteligente bajo demanda por pestaña (evita tormenta de 18 endpoints simultáneos)
    if (typeof cargarDatosSubtabActiva === 'function') {
      cargarDatosSubtabActiva(safeTab, false).catch(() => {});
    }
  }

  // ==========================================================================
  // CARGA DE DATOS DESDE API
  // ==========================================================================
  async function cargarResumen() {
    const res = await apiMvp('/admin/resumen');
    state.resumen = res;
    if (res && res.modo_operacion_qr) {
      state.modoOperacionQr = res.modo_operacion_qr;
      if (res.config_operacion_qr) {
        state.configOperacionQrMeta = res.config_operacion_qr;
      }
      actualizarBotonOperacionQr();
      if (state.panelOperacionQrAbierto || state.subtab === 'configuracion') renderPanelConfigOperacionQr();
    }
    renderKpis();
  }

  async function cargarAsociados() {
    const qs = new URLSearchParams();
    if (state.filtroAsoc.q) qs.set('q', state.filtroAsoc.q);
    if (state.filtroAsoc.estado) qs.set('estado', state.filtroAsoc.estado);
    if (state.filtroAsoc.modo) qs.set('modo_acceso', state.filtroAsoc.modo);
    if (state.filtroAsoc.sector) qs.set('sector_laboral', state.filtroAsoc.sector);
    if (state.filtroAsoc.condicion) qs.set('condicion_laboral', state.filtroAsoc.condicion);
    const res = await apiMvp(`/admin/asociados?${qs.toString()}`);
    state.asociados = res.asociados || [];
    renderPanelAsociados();
  }

  async function cargarComercios() {
    const qs = new URLSearchParams();
    if (state.filtroCom) qs.set('q', state.filtroCom);
    const res = await apiMvp(`/admin/comercios?${qs.toString()}`);
    state.comercios = res.comercios || [];
    renderPanelComercios();
  }

  async function cargarPromociones() {
    if (!esAdminMvp()) return;
    const res = await apiMvp('/admin/promociones');
    state.promociones = res.promociones || [];
    state.promocionesKpis = res.kpis || null;
    renderPanelPromociones();
  }

  async function cargarVentas() {
    const qs = new URLSearchParams();
    if (state.filtroVentas.comercio_id) qs.set('comercio_id', state.filtroVentas.comercio_id);
    if (state.filtroVentas.mes) qs.set('mes', state.filtroVentas.mes);
    if (state.filtroVentas.estado && state.filtroVentas.estado !== 'TODAS') qs.set('estado', state.filtroVentas.estado);
    if (state.filtroVentas.estado_fedem && state.filtroVentas.estado_fedem !== 'TODOS') qs.set('estado_fedem', state.filtroVentas.estado_fedem);
    if (state.filtroVentas.sin_factura) qs.set('sin_factura', 'true');
    if (state.filtroVentas.q) qs.set('q', state.filtroVentas.q);
    const res = await apiMvp(`/admin/ventas?${qs.toString()}`);
    state.ventas = res.ventas || [];
    renderPanelVentas();
  }

  async function cargarCuentasCorrientes() {
    if (!esAdminMvp()) return;
    const qs = new URLSearchParams();
    if (state.filtroCtacte.periodo_vencimiento) qs.set('periodo_vencimiento', state.filtroCtacte.periodo_vencimiento);
    if (state.filtroCtacte.estado && state.filtroCtacte.estado !== 'TODAS') qs.set('estado', state.filtroCtacte.estado);
    if (state.filtroCtacte.q) qs.set('q', state.filtroCtacte.q);
    const [resLibro, resCiclos] = await Promise.all([
      apiMvp(`/admin/cuentas-corrientes?${qs.toString()}`),
      apiMvp('/admin/ciclos').catch(() => ({ ciclos: [], proximo_cierre: null })),
    ]);
    state.ctacteCuotas = resLibro.cuotas || [];
    state.ctacteKpis = resLibro.kpis || null;
    state.ctacteConciliaciones = resLibro.conciliaciones || [];
    state.ctacteProximoCierre = resLibro.proximo_cierre || resCiclos.proximo_cierre || null;
    state.ctacteCiclos = resCiclos.ciclos || [];
    renderPanelCuentasCorrientes();
  }

  async function cargarSolicitudesAumento() {
    const qs = new URLSearchParams();
    if (state.filtroSolicitudes && state.filtroSolicitudes !== 'TODAS') {
      qs.set('estado', state.filtroSolicitudes);
    }
    const res = await apiMvp(`/admin/solicitudes-aumento?${qs.toString()}`);
    state.solicitudesAumento = res.solicitudes || [];
    state.solicitudesPendientes = Number(res.pendientes || 0);
    actualizarBadgeSolicitudesGlobal();
    renderPanelSolicitudes();
    renderKpis();
  }

  function actualizarBadgeSolicitudesGlobal() {
    const total = _totalPendientesBandeja();
    ['badgeMpMvpSolPend', 'badgeMpMvpSolPendTop'].forEach((id) => {
      const badge = document.getElementById(id);
      if (badge) {
        badge.textContent = String(total);
        badge.style.display = total > 0 ? 'inline-block' : 'none';
      }
    });
    const liqBadge = document.getElementById('badgeMpMvpLiqPend');
    if (liqBadge) {
      const nLiq = Number(state.pendientesCargadasCount || 0);
      liqBadge.textContent = String(nLiq);
      liqBadge.style.display = nLiq > 0 ? 'inline-block' : 'none';
    }
  }

  async function cargarLineasAyuda() {
    const res = await apiMvp('/admin/lineas');
    state.lineas = res.lineas || [];
    state.lineasMigracionPendiente = Boolean(res.migracion_pendiente);
    renderPanelLineas();
  }

  async function cargarSolicitudesLinea() {
    const qs = new URLSearchParams();
    if (state.filtroSolLinea.estado && state.filtroSolLinea.estado !== 'TODAS') {
      qs.set('estado', state.filtroSolLinea.estado);
    }
    if (state.filtroSolLinea.linea_id) {
      qs.set('linea_id', state.filtroSolLinea.linea_id);
    }
    const res = await apiMvp(`/admin/solicitudes-linea?${qs.toString()}`);
    state.solicitudesLinea = res.solicitudes || [];
    state.solicitudesLineaPendientes = Number(res.pendientes || 0);
    actualizarBadgeSolicitudesGlobal();
    renderPanelSolicitudes();
  }

  async function cargarSolicitudesAyuda() {
    const qs = new URLSearchParams();
    if (state.filtroSolAyuda.estado && state.filtroSolAyuda.estado !== 'TODAS') {
      qs.set('estado', state.filtroSolAyuda.estado);
    }
    if (state.filtroSolAyuda.tipo_origen && state.filtroSolAyuda.tipo_origen !== 'TODOS') {
      qs.set('tipo_origen', state.filtroSolAyuda.tipo_origen);
    }
    try {
      const res = await apiMvp(`/admin/ayudas-economicas/solicitudes?${qs.toString()}`);
      state.solicitudesAyuda = res.solicitudes || [];
      state.solicitudesAyudaPendientes = Number(res.pendientes || 0);
      if (state.solicitudAyudaActiva && state.solicitudAyudaActiva.id) {
        const upd = state.solicitudesAyuda.find((x) => x.id === state.solicitudAyudaActiva.id);
        if (upd) state.solicitudAyudaActiva = Object.assign({}, upd);
      }
      actualizarBadgeSolicitudesGlobal();
      renderPanelSolicitudes();
    } catch (_) {
      state.solicitudesAyuda = [];
      state.solicitudesAyudaPendientes = 0;
    }
  }

  async function cargarGestionesLegales() {
    const qs = new URLSearchParams();
    if (state.filtroLegales.tipo && state.filtroLegales.tipo !== 'TODOS') {
      qs.set('tipo', state.filtroLegales.tipo);
    }
    if (state.filtroLegales.estado && state.filtroLegales.estado !== 'TODOS') {
      qs.set('estado', state.filtroLegales.estado);
    }
    if (state.filtroLegales.q && state.filtroLegales.q.trim()) {
      qs.set('q', state.filtroLegales.q.trim());
    }
    try {
      const res = await apiMvp(`/admin/gestiones-legales?${qs.toString()}`);
      state.gestionesLegales = res.tramites || [];
      state.gestionesLegalesKpis = res.kpis || null;
      state.gestionesLegalesPendientes = Number((res.kpis && res.kpis.pendientes_total) || 0);
      if (state.gestionLegalActiva && state.gestionLegalActiva.codigo) {
        const upd = state.gestionesLegales.find((x) => x.codigo === state.gestionLegalActiva.codigo);
        if (upd) state.gestionLegalActiva = Object.assign({}, upd);
      }
      actualizarBadgeSolicitudesGlobal();
      renderPanelSolicitudes();
    } catch (_) {
      state.gestionesLegales = [];
      state.gestionesLegalesKpis = null;
      state.gestionesLegalesPendientes = 0;
    }
  }

  async function cargarNotificaciones() {
    if (!esAdminMvp()) return;
    const [res, resPush, resSubs] = await Promise.all([
      apiMvp('/admin/notificaciones'),
      apiMvp('/admin/push/estado').catch(() => null),
      apiMvp('/admin/push/suscriptos').catch(() => null),
    ]);
    state.notificaciones = res.notificaciones || [];
    if (resPush && resPush.ok) {
      state.pushEstado = resPush;
    }
    if (resSubs && resSubs.ok) {
      state.pushSuscriptos = resSubs.suscriptos || [];
    }
    renderPanelNotificaciones();
  }

  async function cargarLiquidaciones() {
    if (!esAdminMvp()) return;
    const res = await apiMvp('/admin/liquidaciones');
    state.liquidaciones = res.liquidaciones || [];
    state.pendientesCargadasCount = Number(res.pendientes_cargadas_count || 0);
    state.pendientesAprobadasCount = Number(res.pendientes_aprobadas_count || 0);
    if (state.liqDetalle && state.liqDetalle.liquidacion && state.liqDetalle.liquidacion.id) {
      const updated = state.liquidaciones.find((x) => x.id === state.liqDetalle.liquidacion.id);
      if (updated) {
        state.liqDetalle.liquidacion = Object.assign({}, state.liqDetalle.liquidacion, updated);
      } else {
        state.liqDetalle = null;
      }
    }
    actualizarBadgeSolicitudesGlobal();
    renderPanelLiquidaciones();
    if (state.subtab === 'inicio') renderPanelInicio();
  }

  async function cargarDatosSubtabActiva(tab, force = false) {
    if (!tienePermisoMvp()) return [];
    const t = String(tab || state.subtab || 'inicio');
    if (t === 'inicio' || t === 'solicitudes' || t === 'configuracion') return [];
    if (!force && state.loadedTabs && state.loadedTabs[t]) return [];
    const isAdmin = esAdminMvp();
    const tareas = [];
    if (t === 'ventas') {
      tareas.push(['Ventas', cargarVentas]);
      if (force || !state.loadedTabs.comercios) tareas.push(['Comercios', cargarComercios]);
    } else if (t === 'reservas') {
      tareas.push(['Reservas', () => (typeof global.cargarReservasMpMvp === 'function' ? global.cargarReservasMpMvp() : Promise.resolve())]);
    } else if (t === 'asociados') {
      tareas.push(['Asociados', cargarAsociados]);
      if (force || !state.loadedTabs.lineas) tareas.push(['Líneas de Ayuda', cargarLineasAyuda]);
    } else if (t === 'lineas') {
      tareas.push(['Líneas de Ayuda', cargarLineasAyuda]);
      if (force || !state.loadedTabs.asociados) tareas.push(['Asociados', cargarAsociados]);
    } else if (t === 'comercios') {
      tareas.push(['Comercios', cargarComercios]);
    } else if (t === 'promociones' && isAdmin) {
      tareas.push(['Promociones', cargarPromociones]);
      if (force || !state.loadedTabs.comercios) tareas.push(['Comercios', cargarComercios]);
    } else if (t === 'ctacte' && isAdmin) {
      tareas.push(['Cuentas Corrientes', cargarCuentasCorrientes]);
      tareas.push(['Cta. Cte. Orden Madre', () => (typeof global.cargarCtaCteOrdenMadreMpMvp === 'function' ? global.cargarCtaCteOrdenMadreMpMvp() : Promise.resolve())]);
    } else if (t === 'liquidaciones' && isAdmin) {
      tareas.push(['Liquidaciones', cargarLiquidaciones]);
      if (force || !state.loadedTabs.comercios) tareas.push(['Comercios', cargarComercios]);
    } else if (t === 'notificaciones' && isAdmin) {
      tareas.push(['Notificaciones', cargarNotificaciones]);
    }
    if (!tareas.length) return [];

    const errores = [];
    setTopbarLoadingMpMvp(true, `Cargando ${t}...`);
    try {
      await Promise.all(
        tareas.map(async ([nombre, fn]) => {
          try {
            await fn();
          } catch (err) {
            errores.push(`${nombre}: ${err && err.message ? err.message : 'Error de red'}`);
          }
        })
      );
      if (!errores.length) {
        if (!state.loadedTabs) state.loadedTabs = {};
        state.loadedTabs[t] = true;
        if (tareas.some(([n]) => n === 'Comercios')) state.loadedTabs.comercios = true;
        if (tareas.some(([n]) => n === 'Líneas de Ayuda')) state.loadedTabs.lineas = true;
        if (tareas.some(([n]) => n === 'Asociados')) state.loadedTabs.asociados = true;
      }
    } finally {
      setTopbarLoadingMpMvp(false);
    }
    return errores;
  }

  async function cargarTodoMutualPayMvp(notify = false, triggerBtn = null) {
    if (!tienePermisoMvp()) return;
    const refreshBtn = triggerBtn || document.getElementById('btnMpMvpRefreshAll');
    return mpMvpRunAction(
      {
        key: 'sync_all',
        btn: refreshBtn,
        busyLabel: 'Actualizando...',
        doneLabel: notify ? '✓ Actualizado' : '',
        topbarText: 'Sincronizando tablero...',
      },
      async () => {
        state.loading = true;
        state.syncProgressText = 'Sincronizando resumen y pendientes...';
        setBanner('');
        const errores = [];
        if (notify) {
          state.loadedTabs = {};
        }

        const ejecutarLote = async (items) => {
          await Promise.all(
            items.map(async ([nombre, fn]) => {
              try {
                await fn();
              } catch (err) {
                errores.push(`${nombre}: ${err && err.message ? err.message : 'Error de red'}`);
              }
            })
          );
        };

        try {
          // Lote 1 prioritario (en paralelo): solo Resumen y Pendientes (5 requests livianas)
          const lote1 = [
            ['Resumen', cargarResumen],
            ['Solicitudes Aumento', cargarSolicitudesAumento],
            ['Solicitudes Líneas', cargarSolicitudesLinea],
            ['Solicitudes Ayudas Económicas', cargarSolicitudesAyuda],
            ['Notas y Revocaciones (Legal)', cargarGestionesLegales],
          ];
          await ejecutarLote(lote1);
          state.hasLoadedOnce = true;

          // Si el usuario está posicionado en una subtab específica, sincronizar solo esa subtab
          if (state.subtab && state.subtab !== 'inicio' && state.subtab !== 'solicitudes') {
            const subErrors = await cargarDatosSubtabActiva(state.subtab, Boolean(notify));
            if (Array.isArray(subErrors) && subErrors.length) {
              errores.push(...subErrors);
            }
          }

          const hora = new Intl.DateTimeFormat('es-AR', {
            timeZone: 'America/Argentina/Buenos_Aires',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          }).format(new Date());
          state.lastSyncLabel = `Actualizado ${hora} hs`;
          renderKpis();
          renderPanelInicio();
          actualizarBadgeSolicitudesGlobal();

          if (errores.length > 0) {
            setBanner(
              `⚠️ Algunas secciones no se pudieron cargar (${esc(errores.join(' · '))}). Tocá <strong>Actualizar</strong> para reintentar.`,
              'err'
            );
          } else if (notify) {
            toast('✅ Datos de Mutual Modelo APP actualizados.');
          }
        } finally {
          state.loading = false;
          state.syncProgressText = '';
        }
      }
    );
  }

  // ==========================================================================
  // SUBTAB 1: ASOCIADOS Y CUPOS (INDIVIDUAL + IMPORTADOR POR LOTE)
  // ==========================================================================
  function renderFormAsociado() {
    if (!state.formAsociadoAbierto) return '';
    const a = state.editingAsociado || {};
    const isEdit = Boolean(a.id);
    const cuotas = Array.isArray(a.cuotas_habilitadas) ? a.cuotas_habilitadas : [1, 2, 3];
    const modo = a.modo_acceso || 'RAPIDO';
    const estado = a.estado || 'ACTIVO';
    const estadoMora = a.estado_mora === 'ADEUDA_CONSUMOS' ? 'ADEUDA_CONSUMOS' : 'AL_DIA';
    const saldoAdeudado = a.saldo_adeudado ?? 0;
    const tipoSub = a.tipo_sublimite === 'PORCENTAJE' ? 'PORCENTAJE' : 'MONTO';
    const limDefault = a.limite_total ?? 100000;
    const pct1 = a.pct_1_pago ?? 100;
    const pctC = a.pct_cuotas ?? 60;
    const lim1 = isEdit ? (a.limite_1_pago ?? limDefault) : '';
    const cupo1 = isEdit ? (a.cupo_1_pago ?? a.cupo_disponible ?? 0) : '';
    const limC = isEdit ? (a.limite_cuotas ?? limDefault) : '';
    const cupoC = isEdit ? (a.cupo_cuotas ?? a.cupo_disponible ?? 0) : '';
    const prev1 = fmtArs(Number(limDefault || 0) * (Number(pct1) / 100));
    const prevC = fmtArs(Number(limDefault || 0) * (Number(pctC) / 100));

    const sectorLab = (a.sector_laboral || '').toUpperCase();
    const condLab = (a.condicion_laboral || '').toUpperCase();
    const gfInit = Array.isArray(a.grupo_familiar) ? a.grupo_familiar : (Array.isArray(a.grupo_familiar_json) ? a.grupo_familiar_json : []);
    const renderFamRowHtml = (f) => `
      <div class="mpmvp-fam-row" style="display:grid;grid-template-columns:130px 1fr 120px 140px auto;gap:0.45rem;align-items:center;">
        <select class="mpmvp-fam-par" style="height:36px;border-radius:8px;border:1px solid #cbd5e1;padding:0 0.5rem;font-size:0.78rem;background:#fff;">
          ${['Cónyuge / Pareja', 'Hijo/a', 'Padre / Madre', 'Hermano/a', 'Familiar'].map((p) => `<option value="${esc(p)}" ${(f.parentesco || 'Familiar') === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}
        </select>
        <input type="text" class="mpmvp-fam-nom" value="${esc(f.nombre || '')}" placeholder="Apellido y Nombre" style="height:36px;border-radius:8px;border:1px solid #cbd5e1;padding:0 0.6rem;font-size:0.78rem;" />
        <input type="text" class="mpmvp-fam-dni" value="${esc(f.dni || '')}" placeholder="DNI" maxlength="10" style="height:36px;border-radius:8px;border:1px solid #cbd5e1;padding:0 0.6rem;font-size:0.78rem;" />
        <input type="date" class="mpmvp-fam-fnac" value="${esc(f.fecha_nacimiento || '')}" style="height:36px;border-radius:8px;border:1px solid #cbd5e1;padding:0 0.5rem;font-size:0.76rem;" />
        <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.quitarFamiliarAsocMpMvp(this)" title="Quitar familiar">Eliminar</button>
      </div>
    `;

    return `
      <div class="mpmvp-form-card">
        <div class="mpmvp-form-head">
          <h4>${isEdit ? `✏️ Editar Asociado · DNI ${esc(a.dni)}` : '➕ Alta Individual de Asociado'}</h4>
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.buscarCrmAsociadoMpMvp()" title="Autocompletar datos personales, laborales y grupo familiar desde la Ficha CRM por DNI">Traer datos del CRM</button>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarFormAsociadoMpMvp()">Cerrar</button>
          </div>
        </div>
        <form id="frmMpMvpAsociado" onsubmit="window.guardarAsociadoMpMvp(event)" class="mpmvp-form-grid">
          <label class="mpmvp-field">
            <span>DNI *</span>
            <input type="text" id="inpMpMvpAsocDni" required maxlength="10" value="${esc(a.dni || '')}" ${isEdit ? 'readonly' : ''} placeholder="Ej: 30111222" />
          </label>
          <label class="mpmvp-field">
            <span>Apellido y Nombre *</span>
            <input type="text" id="inpMpMvpAsocNombre" required value="${esc(a.apellido_nombre || '')}" placeholder="Ingresá apellido y nombre" />
          </label>
          <label class="mpmvp-field">
            <span>Teléfono WhatsApp (recibe Comprobante y PIN)</span>
            <input type="text" id="inpMpMvpAsocTel" value="${esc(a.telefono || '')}" placeholder="549 + área + número" />
          </label>
          <label class="mpmvp-field">
            <span>Email</span>
            <input type="email" id="inpMpMvpAsocEmail" value="${esc(a.email || '')}" placeholder="correo@ejemplo.com" />
          </label>
          <label class="mpmvp-field">
            <span>Límite Global Total ($) *</span>
            <input type="number" step="0.01" min="0" id="inpMpMvpAsocLimite" required value="${esc(limDefault)}" />
          </label>
          <label class="mpmvp-field">
            <span>Cupo Global Disponible ($)</span>
            <input type="number" step="0.01" min="0" id="inpMpMvpAsocCupo" value="${esc(isEdit ? (a.cupo_disponible ?? 0) : '')}" placeholder="Si queda vacío = Límite Global" />
          </label>
          <label class="mpmvp-field">
            <span>Modo de Acceso en App *</span>
            <select id="selMpMvpAsocModo">
              <option value="RAPIDO" ${modo === 'RAPIDO' ? 'selected' : ''}>Acceso Rápido (solo DNI)</option>
              <option value="PIN_WHATSAPP" ${modo === 'PIN_WHATSAPP' ? 'selected' : ''}>PIN automático por WhatsApp</option>
            </select>
          </label>

          <label class="mpmvp-field">
            <span>Estado *</span>
            <select id="selMpMvpAsocEstado">
              <option value="ACTIVO" ${estado === 'ACTIVO' ? 'selected' : ''}>✅ ACTIVO</option>
              <option value="BLOQUEADO" ${estado === 'BLOQUEADO' ? 'selected' : ''}>BLOQUEADO</option>
            </select>
          </label>
          <label class="mpmvp-field">
            <span>Situación de Consumos (Bloquea QR)</span>
            <select id="selMpMvpAsocMora">
              <option value="AL_DIA" ${estadoMora === 'AL_DIA' ? 'selected' : ''}>Al día (Habilitado)</option>
              <option value="ADEUDA_CONSUMOS" ${estadoMora === 'ADEUDA_CONSUMOS' ? 'selected' : ''}>Asociado Adeuda Consumos (Bloquea QR)</option>
            </select>
          </label>
          <label class="mpmvp-field">
            <span>Saldo Adeudado ($)</span>
            <input type="number" step="0.01" min="0" id="inpMpMvpAsocSaldoDeuda" value="${esc(saldoAdeudado)}" placeholder="0" />
          </label>
          <label class="mpmvp-field">
            <span>Observaciones internas</span>
            <input type="text" id="inpMpMvpAsocNotas" value="${esc(a.observaciones || a.notas || '')}" placeholder="Observaciones opcionales..." />
          </label>
          <label class="mpmvp-field">
            <span>Herramienta de Validación / Firma</span>
            <select id="selMpMvpAsocOnbProv">
              <option value="DEFAULT" ${(!a.onboarding_proveedor || a.onboarding_proveedor === 'DEFAULT') ? 'selected' : ''}>Según configuración global</option>
              <option value="INTERNO" ${a.onboarding_proveedor === 'INTERNO' ? 'selected' : ''}>Firmas AMMER (Interna propia)</option>
              <option value="METAMAP" ${a.onboarding_proveedor === 'METAMAP' ? 'selected' : ''}>MetaMap (Web SDK + Direct Link)</option>
            </select>
          </label>

          <!-- Sección Ficha de Asociado & Segmentación (alineada con CRM) -->
          <div style="grid-column:1/-1;margin-top:0.35rem;padding:0.95rem;border-radius:12px;background:#f8fafc;border:1px solid #dbe4f0;display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:0.75rem;">
            <div style="grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.5rem;padding-bottom:0.4rem;border-bottom:1px solid #e2e8f0;">
              <strong style="font-size:0.84rem;color:#0f2744;">Datos de Ficha y Segmentación (CRM)</strong>
              <span style="font-size:0.72rem;color:#64748b;">Se usan para segmentar Campañas Push, Tarjetas de Inicio y Beneficios</span>
            </div>

            <label class="mpmvp-field">
              <span>Sector Laboral</span>
              <select id="selMpMvpAsocSector">
                <option value="">Sin especificar</option>
                <option value="PROVINCIAL" ${sectorLab === 'PROVINCIAL' ? 'selected' : ''}>Provincial</option>
                <option value="MUNICIPAL" ${sectorLab === 'MUNICIPAL' ? 'selected' : ''}>Municipal</option>
                <option value="PRIVADO" ${sectorLab === 'PRIVADO' ? 'selected' : ''}>Privado</option>
                <option value="NACIONAL" ${sectorLab === 'NACIONAL' ? 'selected' : ''}>Nacional</option>
                <option value="AUTONOMO" ${sectorLab === 'AUTONOMO' ? 'selected' : ''}>Autónomo / Independiente</option>
                <option value="OTRO" ${sectorLab === 'OTRO' ? 'selected' : ''}>Otro</option>
              </select>
            </label>
            <label class="mpmvp-field">
              <span>Condición Laboral</span>
              <select id="selMpMvpAsocCondicion">
                <option value="">Sin especificar</option>
                <option value="ACTIVO" ${condLab === 'ACTIVO' ? 'selected' : ''}>Activo (En actividad)</option>
                <option value="PASIVO" ${condLab === 'PASIVO' ? 'selected' : ''}>Pasivo (Jubilado / Pensionado)</option>
              </select>
            </label>
            <label class="mpmvp-field">
              <span>Organismo / Empleador</span>
              <input type="text" id="inpMpMvpAsocOrganismo" value="${esc(a.organismo || '')}" placeholder="Ej: CGE, Policía ER, Muni Paraná..." />
            </label>
            <label class="mpmvp-field">
              <span>Dependencia / Área</span>
              <input type="text" id="inpMpMvpAsocDependencia" value="${esc(a.dependencia || '')}" placeholder="Ej: Escuela Nº..., Hospital..." />
            </label>
            <label class="mpmvp-field">
              <span>Cargo</span>
              <input type="text" id="inpMpMvpAsocCargo" value="${esc(a.cargo || '')}" placeholder="Ej: Docente, Administrativo..." />
            </label>
            <label class="mpmvp-field">
              <span>Localidad</span>
              <input type="text" id="inpMpMvpAsocLocalidad" value="${esc(a.localidad || '')}" placeholder="Ej: Paraná, Concordia..." />
            </label>
            <label class="mpmvp-field" style="grid-column:span 2;">
              <span>Domicilio</span>
              <input type="text" id="inpMpMvpAsocDomicilio" value="${esc(a.domicilio || '')}" placeholder="Calle, número, piso/dpto..." />
            </label>
            <label class="mpmvp-field">
              <span>Provincia</span>
              <input type="text" id="inpMpMvpAsocProvincia" value="${esc(a.provincia || 'Entre Ríos')}" placeholder="Entre Ríos" />
            </label>
            <label class="mpmvp-field">
              <span>CUIL</span>
              <input type="text" id="inpMpMvpAsocCuil" value="${esc(a.cuil || '')}" placeholder="20-30111222-3" />
            </label>
            <label class="mpmvp-field">
              <span>Fecha de Nacimiento</span>
              <input type="date" id="inpMpMvpAsocFechaNac" value="${esc(a.fecha_nacimiento || '')}" />
            </label>
            <label class="mpmvp-field">
              <span>Sexo</span>
              <select id="selMpMvpAsocSexo">
                <option value="">Sin especificar</option>
                <option value="F" ${(a.sexo || '').toUpperCase() === 'F' ? 'selected' : ''}>Femenino</option>
                <option value="M" ${(a.sexo || '').toUpperCase() === 'M' ? 'selected' : ''}>Masculino</option>
                <option value="X" ${(a.sexo || '').toUpperCase() === 'X' ? 'selected' : ''}>X / No binario</option>
              </select>
            </label>
            <label class="mpmvp-field">
              <span>Estado Civil</span>
              <select id="selMpMvpAsocEstadoCivil">
                <option value="">Sin especificar</option>
                ${['Soltero/a', 'Casado/a', 'Concubino/a', 'Divorciado/a', 'Viudo/a'].map((ec) => `<option value="${esc(ec)}" ${(a.estado_civil || '') === ec ? 'selected' : ''}>${esc(ec)}</option>`).join('')}
              </select>
            </label>

            <!-- Grupo Familiar dinámico -->
            <div style="grid-column:1/-1;margin-top:0.2rem;padding-top:0.65rem;border-top:1px dashed #cbd5e1;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.5rem;">
                <span style="font-size:0.78rem;font-weight:800;color:#0f2744;">👨‍👩‍👧 Grupo Familiar (${esc(gfInit.length)})</span>
                <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.agregarFamiliarAsocMpMvp()">Agregar Familiar</button>
              </div>
              <div id="listMpMvpAsocGrupoFamiliar" style="display:flex;flex-direction:column;gap:0.45rem;">
                ${gfInit.length > 0 ? gfInit.map((f) => renderFamRowHtml(f)).join('') : '<div class="mpmvp-fam-empty" style="font-size:0.74rem;color:#64748b;">Sin familiares cargados. Hacé clic en «Agregar Familiar» o «Traer datos del CRM».</div>'}
              </div>
            </div>
          </div>

          <label class="mpmvp-check-pill" style="grid-column:1/-1;width:fit-content;">
            <input type="checkbox" id="chkMpMvpAsocReqOnb" ${(isEdit ? Boolean(a.requiere_onboarding) : Boolean(state.onboardingConfig && state.onboardingConfig.activo_por_defecto)) ? 'checked' : ''} />
            Exigir validación de identidad y firma en primer ingreso
          </label>
          <div class="mpmvp-form-actions">
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarFormAsociadoMpMvp()">Cancelar</button>
            <button type="submit" class="mp-btn mp-btn-primary">${isEdit ? '💾 Guardar Cambios' : '✅ Crear Asociado'}</button>
          </div>
        </form>
      </div>
    `;
  }

  function toggleTipoSublimiteFormMpMvp() {
    const tipo = document.getElementById('selMpMvpAsocTipoSub')?.value || 'MONTO';
    const bM = document.getElementById('boxMpMvpSubMonto');
    const bP = document.getElementById('boxMpMvpSubPct');
    if (bM) bM.style.display = tipo === 'MONTO' ? 'grid' : 'none';
    if (bP) bP.style.display = tipo === 'PORCENTAJE' ? 'grid' : 'none';
    actualizarPreviewSublimitesMpMvp();
  }

  function actualizarPreviewSublimitesMpMvp() {
    const lim = Number(document.getElementById('inpMpMvpAsocLimite')?.value || 0);
    const p1 = Math.max(0, Math.min(100, Number(document.getElementById('inpMpMvpAsocPct1')?.value || 0)));
    const pc = Math.max(0, Math.min(100, Number(document.getElementById('inpMpMvpAsocPctC')?.value || 0)));
    const el1 = document.getElementById('lblMpMvpPrev1');
    const elC = document.getElementById('lblMpMvpPrevC');
    if (el1) el1.innerHTML = `Tope 1 Pago: <strong>${esc(fmtArs(lim * (p1 / 100)))}</strong>`;
    if (elC) elC.innerHTML = `Tope Cuotas: <strong>${esc(fmtArs(lim * (pc / 100)))}</strong>`;
  }

  function renderImportadorLote() {
    if (!state.importPanelAbierto) return '';
    const prev = state.importPreview;
    let prevHtml = '';
    if (prev) {
      const filasPrev = (prev.preview || []).map((r) => `
        <tr>
          <td><strong>${esc(r.dni)}</strong></td>
          <td>${esc(r.apellido_nombre)}</td>
          <td>${esc(fmtArs(r.limite_total))}</td>
          <td>${esc(fmtArs(r.limite_1_pago ?? r.limite_total))}</td>
          <td>${esc(fmtArs(r.limite_cuotas ?? r.limite_total))}</td>
          <td><span class="mpmvp-badge mpmvp-badge--neutral">${esc(r.tipo_sublimite || 'MONTO')}</span></td>
          <td><span class="mpmvp-badge ${r.modo_acceso === 'PIN_WHATSAPP' ? 'mpmvp-badge--indigo' : 'mpmvp-badge--ok'}">${r.modo_acceso === 'PIN_WHATSAPP' ? '🔐 PIN WA' : '⚡ Rápido'}</span></td>
        </tr>
      `).join('');

      const errHtml = (prev.errores || []).length
        ? `<div class="mpmvp-import-errors">
            <strong>⚠️ Filas con observaciones (${prev.errores.length}):</strong>
            <ul>${prev.errores.slice(0, 15).map((e) => `<li>Fila ${esc(e.fila)}: ${esc(e.error)}</li>`).join('')}</ul>
          </div>`
        : '';

      const validCount = prev.validos ?? prev.total_validos ?? 0;
      const errCount = prev.errores_count ?? (prev.errores ? prev.errores.length : 0);

      prevHtml = `
        <div class="mpmvp-import-preview">
          <div class="mpmvp-import-summary">
            <span class="mpmvp-badge mpmvp-badge--ok">🆕 Nuevos: ${esc(prev.nuevos ?? 0)}</span>
            <span class="mpmvp-badge mpmvp-badge--info">A actualizar: ${esc(prev.actualizaciones ?? 0)}</span>
            <span class="mpmvp-badge ${errCount > 0 ? 'mpmvp-badge--warn' : 'mpmvp-badge--neutral'}">⚠️ Errores: ${esc(errCount)}</span>
            ${validCount > 0 ? `<button type="button" class="mp-btn mp-btn-success" onclick="window.ejecutarImportacionLoteMpMvp(false)">✅ 2. Confirmar e Importar (${esc(validCount)} asociados)</button>` : ''}
          </div>
          ${errHtml}
          ${filasPrev ? `
            <div class="mpmvp-table-wrap" style="max-height:240px;">
              <table class="mpmvp-table">
                <thead><tr><th>DNI</th><th>Apellido y Nombre</th><th>Límite Global</th><th>Tope 1 Pago</th><th>Tope Cuotas</th><th>Tipo</th><th>Acceso</th></tr></thead>
                <tbody>${filasPrev}</tbody>
              </table>
            </div>
          ` : ''}
        </div>
      `;
    }

    return `
      <div class="mpmvp-form-card mpmvp-import-card">
        <div class="mpmvp-form-head">
          <h4>Carga Masiva de Asociados (CSV, Excel .xlsx/.xls, Google Sheets o Pegado)</h4>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="mp-btn mp-btn-primary" onclick="window.descargarPlantillaAsociadosMpMvp()">Descargar Plantilla Modelo (.csv)</button>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.toggleImportadorLoteMpMvp(false)">Cerrar</button>
          </div>
        </div>
        <p class="mpmvp-help">
          Descargá la <strong>Plantilla Modelo</strong> con todos los datos necesarios para el perfil y el cálculo del disponible: <code>dni</code>, <code>apellido_nombre</code>, <code>condicion</code> (<em>Activo Provincial</em>, <em>Pasivo Provincial</em>, <em>Activo Municipal</em>), <code>organismo</code>, <code>telefono</code>, <code>email</code>, <code>domicilio</code>, <code>localidad</code>, <code>provincia</code>, <code>cuil</code>, <code>fecha_nacimiento</code>, <code>limite_total</code> y <code>cuotas_habilitadas</code>. Para <strong>Activo/Pasivo Provincial</strong> se asigna automáticamente $100.000 en 3 cuotas; para <strong>Activo Municipal</strong> se calcula automáticamente vía Evaluaciones CUAD.
        </p>
        <div class="mpmvp-form-grid">
          <label class="mpmvp-field">
            <span>Opción A — Subir archivo (.csv, .xlsx, .tsv)</span>
            <input type="file" id="inpMpMvpLoteArchivo" accept=".csv,.xlsx,.xls,.tsv,.txt" />
          </label>
          <label class="mpmvp-field">
            <span>Opción B — URL de Google Sheets (lectura con enlace)</span>
            <input type="url" id="inpMpMvpLoteSheetUrl" placeholder="https://docs.google.com/spreadsheets/d/..." />
          </label>
          <label class="mpmvp-field">
            <span>Modo de acceso por defecto</span>
            <select id="selMpMvpLoteModoDefault">
              <option value="RAPIDO">Acceso Rápido (solo DNI)</option>
              <option value="PIN_WHATSAPP">PIN automático por WhatsApp</option>
            </select>
          </label>
          <label class="mpmvp-field">
            <span>Cuotas habilitadas por defecto (si no aplica regla auto)</span>
            <input type="text" id="inpMpMvpLoteCuotasDefault" value="5" placeholder="5" />
          </label>
          <label class="mpmvp-field">
            <span>Sublímites por defecto (si no vienen en planilla)</span>
            <select id="selMpMvpLoteTipoSubDefault">
              <option value="UNICO">Límite Único (Orden de Compra)</option>
              <option value="MONTO">100% del Límite Global (Montos)</option>
              <option value="PORCENTAJE">Calcular por Porcentaje (%)</option>
            </select>
          </label>
          <label class="mpmvp-field">
            <span>% por defecto 1 Pago / Cuotas</span>
            <div style="display:flex;gap:6px;">
              <input type="number" id="inpMpMvpLotePct1" min="0" max="100" value="100" title="% 1 Pago" style="width:50%;" placeholder="% 1 Pago" />
              <input type="number" id="inpMpMvpLotePctC" min="0" max="100" value="100" title="% Cuotas" style="width:50%;" placeholder="% Cuotas" />
            </div>
          </label>
        </div>
        <label class="mpmvp-field" style="margin-top:0.65rem;">
          <span>Opción C — Copiar y pegar tabla directa</span>
          <textarea id="txtMpMvpLoteTexto" rows="4" placeholder="dni;apellido_nombre;condicion;organismo;telefono;email;domicilio;localidad;provincia&#10;00000000;APELLIDO NOMBRE;Condición;Organismo;cod_area+num;correo@dominio.com;Calle N°;Localidad;Provincia"></textarea>
        </label>
        <div class="mpmvp-form-actions" style="margin-top:0.75rem;">
          <button type="button" class="mp-btn mp-btn-primary" onclick="window.ejecutarImportacionLoteMpMvp(true)">1. Validar y Ver Vista Previa</button>
        </div>
        ${prevHtml}
      </div>
    `;
  }

  function renderConfigOnboardingPanel() {
    if (!state.onboardingPanelAbierto) return '';
    const cfg = state.onboardingConfig || {
      activo_por_defecto: false,
      exigir_tyc: true,
      texto_tyc: '',
      plantillas_ids: [],
      proveedor_defecto: 'INTERNO',
      metamap_flow_id: '',
      metamap_modo_lanzamiento: 'WEB_SDK',
      metamap_auto_aprobar_verified: true,
      validaciones_json: {
        firma_olografa: true,
        dni_frente_dorso: true,
        selfie_liveness: true,
        declaracion_uif: true,
        requiere_pin_otp: false,
        gps_obligatorio: false,
      },
      enviar_copia_email: true,
    };
    const vals = cfg.validaciones_json || {};
    const provDef = (cfg.proveedor_defecto || vals.proveedor_defecto || 'INTERNO').toUpperCase();
    const mmFlow = cfg.metamap_flow_id || vals.metamap_flow_id || '';
    const mmModo = (cfg.metamap_modo_lanzamiento || vals.metamap_modo_lanzamiento || 'WEB_SDK').toUpperCase();
    const mmAuto = cfg.metamap_auto_aprobar_verified !== undefined
      ? Boolean(cfg.metamap_auto_aprobar_verified)
      : (vals.metamap_auto_aprobar_verified !== false);
    const mmCreds = state.onboardingMetamapCreds || {};
    const webhookUrl = mmCreds.webhook_url_sugerida || 'https://ammer-auditor-api.onrender.com/api/mp-mvp/webhooks/metamap';

    const selSet = new Set(Array.isArray(cfg.plantillas_ids) ? cfg.plantillas_ids.map(String) : []);
    const tplsHtml = state.onboardingPlantillas.length === 0
      ? '<span class="mpmvp-cell-sub">Sin plantillas PDF activas en Firmas AMMER (se usará modo Validación de Identidad + DNI + Selfie + DDJJ UIF).</span>'
      : state.onboardingPlantillas.map((p) => `
          <label class="mpmvp-check-pill" style="font-size:12px;">
            <input type="checkbox" class="chk-mpmvp-onb-tpl" value="${esc(p.id)}" ${selSet.has(String(p.id)) ? 'checked' : ''} />
            📄 ${esc(p.nombre)}
          </label>
        `).join('');

    return `
      <div class="mpmvp-form-card" style="border-color:#93c5fd;background:#f8fbff;">
        <div class="mpmvp-form-head">
          <h4>Configurar Primer Login · Validación de Identidad (Firmas AMMER + MetaMap)</h4>
          <button type="button" class="mpmvp-btn-ghost" onclick="window.toggleConfigOnboardingMpMvp(false)">Cerrar</button>
        </div>
        <p class="mpmvp-cell-sub" style="margin:0 0 0.75rem 0;">
          Podés operar con <strong>ambas herramientas en simultáneo</strong>: elegí cuál será el proveedor por defecto para nuevos asociados y, si necesitás, sobreescribilo individualmente en cualquier asociado.
        </p>
        <form onsubmit="window.guardarConfigOnboardingMpMvp(event)" class="mpmvp-form-grid">
          <label class="mpmvp-field">
            <span>Herramienta por Defecto *</span>
            <select id="selMpMvpOnbProvDef">
              <option value="INTERNO" ${provDef === 'INTERNO' ? 'selected' : ''}>Firmas AMMER (Interna propia · costo $0)</option>
              <option value="INTERNO_METAMAP" ${provDef === 'INTERNO_METAMAP' ? 'selected' : ''}>Firmas AMMER + MetaMap Integrado (UI/PDF AMMER + RENAPER/AML · Recomendado)</option>
              <option value="METAMAP" ${provDef === 'METAMAP' ? 'selected' : ''}>MetaMap Directo (Web SDK embebido + Direct Link)</option>
            </select>
          </label>
          <label class="mpmvp-check-pill" style="align-self:end;width:fit-content;">
            <input type="checkbox" id="chkMpMvpOnbDefault" ${cfg.activo_por_defecto ? 'checked' : ''} />
            <strong>Exigir validación por defecto a cada nuevo asociado</strong>
          </label>

          <!-- Bloque MetaMap -->
          <div style="grid-column:1/-1;background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;padding:0.85rem;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0.75rem;">
            <div style="grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
              <div>
                <strong style="font-size:0.85rem;color:#0f2744;">Configuración MetaMap (Web SDK + Direct Link)</strong>
                <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;">
                  <span class="mpmvp-badge ${mmCreds.configurado_sdk ? 'mpmvp-badge--ok' : 'mpmvp-badge--warn'}">${mmCreds.configurado_sdk ? '✅ SDK listo' : '⚠️ Falta METAMAP_CLIENT_ID / Flow ID'}</span>
                  <span class="mpmvp-badge ${mmCreds.configurado_api ? 'mpmvp-badge--ok' : 'mpmvp-badge--neutral'}">${mmCreds.configurado_api ? '✅ API OAuth activa' : 'ℹ️ Sin METAMAP_CLIENT_SECRET'}</span>
                  <span class="mpmvp-badge ${mmCreds.configurado_webhook ? 'mpmvp-badge--ok' : 'mpmvp-badge--warn'}">${mmCreds.configurado_webhook ? '✅ Webhook HMAC firmado' : '⚠️ Falta METAMAP_WEBHOOK_SECRET'}</span>
                </div>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--ok" onclick="window.cambiarVistaPrincipal && window.cambiarVistaPrincipal('metamap-hub')">Abrir Legajo Digital Mutual Modelo</button>
                <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.copiarTextoMpMvp('${esc(webhookUrl)}', 'URL de Webhook MetaMap')">Copiar Webhook URL</button>
              </div>
            </div>
            <label class="mpmvp-field">
              <span>MetaMap Flow ID ${mmCreds.flow_id_env ? `(env: ${esc(mmCreds.flow_id_env)})` : ''}</span>
              <input type="text" id="inpMpMvpOnbMmFlow" maxlength="120" value="${esc(mmFlow)}" placeholder="${mmCreds.flow_id_env ? 'Usando variable METAMAP_FLOW_ID' : 'Pegá tu Flow ID del Dashboard MetaMap'}" />
            </label>
            <label class="mpmvp-field">
              <span>Modo de Lanzamiento en PWA</span>
              <select id="selMpMvpOnbMmModo">
                <option value="WEB_SDK" ${mmModo === 'WEB_SDK' ? 'selected' : ''}>Web SDK embebido + Direct Link respaldo iOS</option>
                <option value="DIRECT_LINK" ${mmModo === 'DIRECT_LINK' ? 'selected' : ''}>Direct Link directo (nueva pestaña)</option>
                <option value="HIBRIDO_AMMER" ${mmModo === 'HIBRIDO_AMMER' ? 'selected' : ''}>Híbrido (1° Identidad MetaMap → 2° Firma AMMER TSA)</option>
              </select>
            </label>
            <label class="mpmvp-check-pill" style="grid-column:1/-1;width:fit-content;">
              <input type="checkbox" id="chkMpMvpOnbMmAuto" ${mmAuto ? 'checked' : ''} />
              ✅ Habilitar QR automáticamente cuando MetaMap devuelva estado <strong>verified</strong>
            </label>
            <div class="mpmvp-cell-sub" style="grid-column:1/-1;font-size:11px;color:#475569;">
              Webhook a registrar en MetaMap Dashboard → Integration → Webhooks: <code class="mpmvp-mono">${esc(webhookUrl)}</code>
            </div>
          </div>

          <label class="mpmvp-check-pill" style="width:fit-content;">
            <input type="checkbox" id="chkMpMvpOnbTyc" ${cfg.exigir_tyc !== false ? 'checked' : ''} />
            Exigir aceptación de Términos y Condiciones
          </label>
          <label class="mpmvp-check-pill" style="width:fit-content;">
            <input type="checkbox" id="chkMpMvpOnbEmail" ${cfg.enviar_copia_email !== false ? 'checked' : ''} />
            Enviar copia firmada automáticamente al email del asociado
          </label>

          <div class="mpmvp-field" style="grid-column:1/-1;">
            <span>Validaciones de Firmas AMMER (Herramienta Interna: PDF, UIF, DNI, Selfie, Voz, Firma, GPS, PIN)</span>
            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;">
              <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpOnbValPdf" ${(vals.requiere_pdf !== undefined ? vals.requiere_pdf : selSet.size > 0) ? 'checked' : ''} /> Con documento PDF</label>
              <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpOnbValUif" ${vals.declaracion_uif !== false ? 'checked' : ''} /> DDJJ UIF</label>
              <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpOnbValDni" ${vals.dni_frente_dorso !== false ? 'checked' : ''} /> Fotos DNI (Frente/Dorso)</label>
              <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpOnbValSelfie" ${vals.selfie_liveness !== false ? 'checked' : ''} /> Video Selfie Liveness</label>
              <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpOnbValVoz" ${vals.selfie_voz_consentimiento ? 'checked' : ''} onchange="if(this.checked){var s=document.getElementById('chkMpMvpOnbValSelfie');if(s)s.checked=true;}" /> Validación Extra Voz + Frase</label>
              <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpOnbValFirma" ${vals.firma_olografa !== false ? 'checked' : ''} /> Firma Ológrafa</label>
              <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpOnbValGps" ${vals.gps_obligatorio ? 'checked' : ''} /> GPS</label>
              <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpOnbValPinWa" ${(vals.requiere_pin_whatsapp || (vals.requiere_pin_otp && !vals.requiere_pin_email)) ? 'checked' : ''} /> PIN 2FA (WhatsApp)</label>
              <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpOnbValPinEmail" ${vals.requiere_pin_email ? 'checked' : ''} /> Confirmar con PIN por Email (Domicilio Electrónico)</label>
            </div>
          </div>

          <div class="mpmvp-field" style="grid-column:1/-1;">
            <span>Plantillas PDF de Firmas AMMER a firmar (Contratos, Adhesión, DDJJ)</span>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;">${tplsHtml}</div>
          </div>

          <label class="mpmvp-field" style="grid-column:1/-1;">
            <span>Texto de Términos y Condiciones mostrado antes de validar</span>
            <textarea id="txtMpMvpOnbTyc" rows="3">${esc(cfg.texto_tyc || '')}</textarea>
          </label>

          <div class="mpmvp-form-actions">
            <button type="submit" class="mp-btn mp-btn-primary">Guardar Configuración de Primer Login</button>
          </div>
        </form>
      </div>
    `;
  }

  function renderPanelAsociados() {
    const panel = document.getElementById('mpMvpPanel_asociados');
    if (!panel) return;
    if (!state.hasLoadedOnce && state.asociados.length === 0) {
      panel.innerHTML = renderSkeletonPanelHtml('table', 'Cargando padrón de asociados...');
      return;
    }

    const hayFiltrosAsoc = Boolean(
      state.filtroAsoc.q || state.filtroAsoc.estado || state.filtroAsoc.sector || state.filtroAsoc.condicion || state.filtroAsoc.modo
    );
    const advAsocCount = [state.filtroAsoc.sector, state.filtroAsoc.condicion, state.filtroAsoc.modo].filter(Boolean).length;

    const rowsHtml = state.asociados.length === 0
      ? `<tr><td colspan="8" style="padding:0;">${renderEmptyStateHtml({
          icon: hayFiltrosAsoc ? '🔍' : '👥',
          title: hayFiltrosAsoc ? 'No se encontraron asociados con esos filtros' : 'Aún no hay asociados cargados',
          desc: hayFiltrosAsoc
            ? 'Probá limpiar los filtros activos o buscar por otro DNI / apellido.'
            : 'Cargá el primer asociado de forma individual o importá tu padrón en lote.',
          ctaLabel: hayFiltrosAsoc ? '↺ Limpiar filtros' : '➕ Nuevo Asociado',
          ctaOnclick: hayFiltrosAsoc ? 'window.limpiarFiltrosAsociadosMpMvp()' : 'window.abrirNuevoAsociadoMpMvp()',
        })}</td></tr>`
      : state.asociados.map((a) => {
          const lim = Number(a.limite_total || 0);
          const disp = Number(a.cupo_disponible || 0);
          const disp1 = Number(a.disponible_1_pago ?? Math.min(disp, Number(a.cupo_1_pago ?? disp)));
          const dispC = Number(a.disponible_cuotas ?? Math.min(disp, Number(a.cupo_cuotas ?? disp)));
          const pct = lim > 0 ? Math.max(0, Math.min(100, Math.round((disp / lim) * 100))) : 0;
          const esPin = a.modo_acceso === 'PIN_WHATSAPP';
          const cuotasStr = (Array.isArray(a.cuotas_habilitadas) ? a.cuotas_habilitadas : [1, 2, 3]).join(', ');
          const subTag = a.tipo_sublimite === 'PORCENTAJE'
            ? `${Number(a.pct_1_pago ?? 100)}% / ${Number(a.pct_cuotas ?? 100)}%`
            : 'Montos';
          const provEf = (a.onboarding_proveedor_efectivo || 'INTERNO').toUpperCase();
          const mmEst = (a.onboarding_metamap_estado || '').toUpperCase();
          const mmDash = a.onboarding_metamap_dashboard_url || '';
          const mmLink = a.metamap_direct_link || '';
          let onbBadge = '';
          const mmHubBtn = `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" style="min-height:22px;padding:1px 7px;font-size:10.5px;" title="Inspeccionar DNI ${esc(a.dni)} en Legajo Digital Mutual Modelo" onclick="(async()=>{if(typeof window.ensureLazyModuleReady==='function'){await window.ensureLazyModuleReady('metamapHub');}else if(typeof window.cargarModuloOnDemand==='function'){await window.cargarModuloOnDemand('metamapHub');}if(typeof window.abrirCentroMetamapConDni==='function'){window.abrirCentroMetamapConDni('${esc(a.dni)}');}else if(typeof window.cambiarVistaPrincipal==='function'){window.cambiarVistaPrincipal('metamap-hub');}})()">Legajo</button>`;
          if (a.requiere_onboarding) {
            if (a.onboarding_completado) {
              const provLbl = provEf === 'METAMAP' ? ' · MetaMap' : '';
              onbBadge = `<div style="margin-top:4px;display:flex;flex-wrap:wrap;gap:4px;align-items:center;"><span class="mpmvp-badge mpmvp-badge--ok" title="Adherido ${esc(a.onboarding_completado_fecha || '')}">Adherido${provLbl}</span>${mmDash ? `<a href="${esc(mmDash)}" target="_blank" rel="noopener" class="mpmvp-badge mpmvp-badge--neutral" style="text-decoration:none;">MetaMap ↗</a>` : ''}${provEf === 'METAMAP' ? mmHubBtn : ''}</div>`;
            } else if (provEf === 'METAMAP' && mmEst === 'EN_REVISION') {
              onbBadge = `<div style="margin-top:4px;display:flex;flex-wrap:wrap;gap:4px;align-items:center;"><span class="mpmvp-badge mpmvp-badge--warn">MetaMap En Revisión</span>${mmDash ? `<a href="${esc(mmDash)}" target="_blank" rel="noopener" class="mpmvp-badge mpmvp-badge--indigo" style="text-decoration:none;">Ver ↗</a>` : ''}<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--ok" style="min-height:22px;padding:1px 7px;font-size:10.5px;" onclick="window.aprobarRevisionMetamapMpMvp('${esc(a.id)}', '${esc(a.apellido_nombre)}')">✅ Aprobar</button>${mmHubBtn}</div>`;
            } else if (provEf === 'METAMAP' && mmEst === 'RECHAZADO') {
              onbBadge = `<div style="margin-top:4px;display:flex;flex-wrap:wrap;gap:4px;align-items:center;"><span class="mpmvp-badge mpmvp-badge--danger">MetaMap Rechazado</span>${mmDash ? `<a href="${esc(mmDash)}" target="_blank" rel="noopener" class="mpmvp-badge mpmvp-badge--neutral" style="text-decoration:none;">Ver ↗</a>` : ''}${mmHubBtn}</div>`;
            } else if (provEf === 'METAMAP') {
              onbBadge = `<div style="margin-top:4px;display:flex;flex-wrap:wrap;gap:4px;align-items:center;"><span class="mpmvp-badge mpmvp-badge--indigo">MetaMap Pendiente</span>${mmLink ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" style="min-height:22px;padding:1px 7px;font-size:10.5px;" title="Copiar Direct Link MetaMap para enviar por WhatsApp" onclick="window.copiarTextoMpMvp('${esc(mmLink)}', 'Direct Link MetaMap')">Link</button>` : ''}${mmHubBtn}</div>`;
            } else {
              onbBadge = '<div style="margin-top:4px;"><span class="mpmvp-badge mpmvp-badge--indigo">Firma Pendiente</span></div>';
            }
          }
          const secLblMap = { PROVINCIAL: 'Provincial', MUNICIPAL: 'Municipal', PRIVADO: 'Privado', NACIONAL: 'Nacional', AUTONOMO: 'Autónomo', OTRO: 'Otro' };
          const secLbl = secLblMap[(a.sector_laboral || '').toUpperCase()] || '';
          const condLbl = (a.condicion_laboral || '').toUpperCase() === 'PASIVO'
            ? 'Pasivo'
            : ((a.condicion_laboral || '').toUpperCase() === 'ACTIVO' ? 'Activo' : '');
          const gfCount = Array.isArray(a.grupo_familiar) ? a.grupo_familiar.length : (Array.isArray(a.grupo_familiar_json) ? a.grupo_familiar_json.length : 0);
          const perfilChips = [
            secLbl ? `<span class="mpmvp-badge mpmvp-badge--indigo" style="font-size:0.68rem;">${esc(secLbl)}</span>` : '',
            condLbl ? `<span class="mpmvp-badge mpmvp-badge--neutral" style="font-size:0.68rem;">${esc(condLbl)}</span>` : '',
            a.localidad ? `<span class="mpmvp-badge mpmvp-badge--neutral" style="font-size:0.68rem;">📍 ${esc(a.localidad)}</span>` : '',
            gfCount > 0 ? `<span class="mpmvp-badge mpmvp-badge--ok" style="font-size:0.68rem;">👨‍👩‍👧 ${esc(gfCount)} fam.</span>` : '',
          ].filter(Boolean).join('');
          return `
            <tr>
              <td><strong class="mpmvp-mono tabular-nums">${esc(a.dni)}</strong></td>
              <td>
                <div class="mpmvp-cell-main">${esc(a.apellido_nombre)}</div>
                ${perfilChips ? `<div style="margin-top:3px;display:flex;flex-wrap:wrap;gap:4px;align-items:center;">${perfilChips}</div>` : ''}
                ${a.organismo ? `<div class="mpmvp-cell-sub">🏢 ${esc(a.organismo)}</div>` : ''}
                ${(a.observaciones || a.notas) ? `<div class="mpmvp-cell-sub">${esc(a.observaciones || a.notas)}</div>` : ''}
              </td>
              <td>
                <div class="mpmvp-cell-main tabular-nums">${esc(a.telefono || 'Sin WhatsApp')}</div>
                <div class="mpmvp-cell-sub">${esc(a.email || '—')}</div>
              </td>
              <td class="tabular-nums">
                <div class="mpmvp-cell-main">Global: ${esc(fmtArs(disp))} <small style="font-weight:500;color:#64748b;">/ ${esc(fmtArs(lim))}</small></div>
                <div class="mpmvp-cell-sub">1 Pago: <strong>${esc(fmtArs(disp1))}</strong> · Cuotas: <strong>${esc(fmtArs(dispC))}</strong> <span class="mpmvp-badge mpmvp-badge--neutral" style="margin-left:4px;">${esc(subTag)}</span></div>
                <div class="mpmvp-bar"><span style="width:${pct}%"></span></div>
              </td>
              <td><span class="mpmvp-badge mpmvp-badge--neutral tabular-nums">${esc(cuotasStr)} cuota(s)</span></td>
              <td>
                <button type="button" class="mpmvp-mode-toggle ${esPin ? 'is-pin' : 'is-fast'}" title="Click para cambiar entre Acceso Rápido y PIN por WhatsApp" onclick="window.toggleModoAccesoAsociadoMpMvp('${esc(a.id)}', '${esPin ? 'RAPIDO' : 'PIN_WHATSAPP'}')">
                  ${esPin ? '🔐 PIN WhatsApp' : '⚡ Acceso Rápido'}
                </button>
              </td>
              <td>
                <span class="mpmvp-badge ${a.estado === 'ACTIVO' ? 'mpmvp-badge--ok' : 'mpmvp-badge--danger'}">${esc(a.estado)}</span>
                ${a.estado_mora === 'ADEUDA_CONSUMOS'
                  ? `<div style="margin-top:4px;"><span class="mpmvp-badge mpmvp-badge--danger tabular-nums">⚠️ Adeuda Consumos${Number(a.saldo_adeudado || 0) > 0 ? ' · ' + esc(fmtArs(a.saldo_adeudado)) : ''}</span></div>`
                  : ''}
                ${onbBadge}
              </td>
              <td class="mpmvp-actions-cell">
                <div class="mpmvp-action-group">
                  <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.abrirEditarAsociadoMpMvp('${esc(a.id)}')">Editar</button>
                  <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--ok" title="Activar, desactivar o ajustar líneas de ayuda económica de este asociado" onclick="window.irAGestionarLineasAsociadoMpMvp('${esc(a.id)}')">Líneas</button>
                  <div class="mpmvp-row-menu">
                    <button type="button" class="mpmvp-row-menu-btn" aria-label="Más acciones para ${esc(a.apellido_nombre)}" aria-haspopup="menu" aria-expanded="false" onclick="window.toggleRowMenuMpMvp(this, event)">⋮</button>
                    <div class="mpmvp-row-menu-pop" role="menu">
                      <button type="button" role="menuitem" class="mpmvp-row-menu-item" onclick="window.accionOnboardingAsociadoMpMvp('${esc(a.id)}', '${a.requiere_onboarding && a.onboarding_completado ? 'REVALIDAR' : 'EXIGIR'}', '${esc(a.apellido_nombre)}')">${a.requiere_onboarding && a.onboarding_completado ? 'Re-validar identidad' : 'Pedir Firma / Onboarding'}</button>
                      ${esAdminMvp() ? `<button type="button" role="menuitem" class="mpmvp-row-menu-item mpmvp-row-menu-item--danger" onclick="window.eliminarAsociadoMpMvp('${esc(a.id)}', '${esc(a.apellido_nombre)}', '${esc(a.dni)}')">Eliminar asociado</button>` : ''}
                    </div>
                  </div>
                </div>
              </td>
            </tr>
          `;
        }).join('');

    panel.innerHTML = `
      <div class="mpmvp-card">
        <div class="mpmvp-toolbar">
          <div class="mpmvp-filters" style="flex:1;">
            <input type="text" id="inpMpMvpFiltroAsocQ" value="${esc(state.filtroAsoc.q)}" aria-label="Buscar asociados por DNI, nombre, localidad u organismo" placeholder="Buscar DNI, nombre, localidad, organismo..." onkeydown="if(event.key==='Enter'){window.aplicarFiltrosAsociadosMpMvp();}" />
            <select id="selMpMvpFiltroAsocEstado" aria-label="Filtrar por estado" onchange="window.aplicarFiltrosAsociadosMpMvp()">
              <option value="">Todos los estados</option>
              <option value="ACTIVO" ${state.filtroAsoc.estado === 'ACTIVO' ? 'selected' : ''}>Activos</option>
              <option value="BLOQUEADO" ${state.filtroAsoc.estado === 'BLOQUEADO' ? 'selected' : ''}>Bloqueados</option>
            </select>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.aplicarFiltrosAsociadosMpMvp()">Buscar</button>
            ${hayFiltrosAsoc ? `<button type="button" class="mpmvp-btn-ghost" onclick="window.limpiarFiltrosAsociadosMpMvp()">↺ Limpiar</button>` : ''}
          </div>
          <div class="mpmvp-toolbar-actions" style="flex-wrap:wrap;">
            ${esAdminMvp() ? `
              <button type="button" class="mpmvp-btn-ghost" onclick="window.toggleConfigOnboardingMpMvp()">Primer Login</button>
              <button type="button" class="mpmvp-btn-ghost" onclick="window.descargarPlantillaAsociadosMpMvp()" title="Descargar plantilla CSV modelo con todos los datos de perfil y disponible">Plantilla CSV</button>
              <button type="button" class="mp-btn mp-btn-success" onclick="window.toggleImportadorLoteMpMvp()">Importar Lote</button>
            ` : `
              <button type="button" class="mpmvp-btn-ghost" onclick="window.descargarPlantillaAsociadosMpMvp()" title="Descargar plantilla CSV modelo">Plantilla CSV</button>
            `}
          </div>
        </div>

        <details class="ui-accordion mpmvp-adv-filters" ${state.advFiltersAsocOpen || advAsocCount > 0 ? 'open' : ''} ontoggle="window._setAdvFilterAsocMpMvp && window._setAdvFilterAsocMpMvp(this.open)">
          <summary>
            🎛️ Filtros avanzados (Sector, Condición laboral y Modo de acceso)
            ${advAsocCount > 0 ? `<span class="mpmvp-badge mpmvp-badge--info" style="margin-left:6px;">${advAsocCount} activo(s)</span>` : ''}
          </summary>
          <div class="ui-accordion-body">
            <div class="mpmvp-filters">
              <select id="selMpMvpFiltroAsocSector" aria-label="Filtrar por sector laboral" onchange="window.aplicarFiltrosAsociadosMpMvp()">
                <option value="">Todos los sectores</option>
                <option value="PROVINCIAL" ${state.filtroAsoc.sector === 'PROVINCIAL' ? 'selected' : ''}>Provincial</option>
                <option value="MUNICIPAL" ${state.filtroAsoc.sector === 'MUNICIPAL' ? 'selected' : ''}>Municipal</option>
                <option value="PRIVADO" ${state.filtroAsoc.sector === 'PRIVADO' ? 'selected' : ''}>Privado</option>
                <option value="NACIONAL" ${state.filtroAsoc.sector === 'NACIONAL' ? 'selected' : ''}>Nacional</option>
                <option value="AUTONOMO" ${state.filtroAsoc.sector === 'AUTONOMO' ? 'selected' : ''}>Autónomo</option>
              </select>
              <select id="selMpMvpFiltroAsocCondicion" aria-label="Filtrar por condición laboral" onchange="window.aplicarFiltrosAsociadosMpMvp()">
                <option value="">Activo / Pasivo</option>
                <option value="ACTIVO" ${state.filtroAsoc.condicion === 'ACTIVO' ? 'selected' : ''}>Laboral: Activo</option>
                <option value="PASIVO" ${state.filtroAsoc.condicion === 'PASIVO' ? 'selected' : ''}>Laboral: Pasivo</option>
              </select>
              <select id="selMpMvpFiltroAsocModo" aria-label="Filtrar por modo de acceso" onchange="window.aplicarFiltrosAsociadosMpMvp()">
                <option value="">Todos los accesos</option>
                <option value="RAPIDO" ${state.filtroAsoc.modo === 'RAPIDO' ? 'selected' : ''}>Acceso Rápido</option>
                <option value="PIN_WHATSAPP" ${state.filtroAsoc.modo === 'PIN_WHATSAPP' ? 'selected' : ''}>PIN WhatsApp</option>
              </select>
            </div>
          </div>
        </details>

        <div style="margin-top:0.85rem;">
          ${esAdminMvp() ? renderConfigOnboardingPanel() : ''}
          ${renderFormAsociado()}
          ${esAdminMvp() ? renderImportadorLote() : ''}
        </div>

        <div class="mpmvp-table-wrap">
          <table class="mpmvp-table">
            <thead>
              <tr>
                <th>DNI</th>
                <th>Asociado / Perfil</th>
                <th>Contacto</th>
                <th>Disponibles Vinculados (Global / 1 Pago / Cuotas)</th>
                <th>Cuotas</th>
                <th>Acceso App (Click para alternar)</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function aplicarFiltrosAsociadosMpMvp() {
    state.filtroAsoc.q = (document.getElementById('inpMpMvpFiltroAsocQ')?.value || '').trim();
    state.filtroAsoc.estado = document.getElementById('selMpMvpFiltroAsocEstado')?.value || '';
    state.filtroAsoc.sector = document.getElementById('selMpMvpFiltroAsocSector')?.value || '';
    state.filtroAsoc.condicion = document.getElementById('selMpMvpFiltroAsocCondicion')?.value || '';
    state.filtroAsoc.modo = document.getElementById('selMpMvpFiltroAsocModo')?.value || '';
    mpMvpRunAction({ key: 'filtro_asoc', busyLabel: 'Buscando...' }, () =>
      cargarAsociados().catch((err) => toast(`⚠️ ${err.message}`))
    );
  }

  function limpiarFiltrosAsociadosMpMvp() {
    state.filtroAsoc = { q: '', estado: '', modo: '', sector: '', condicion: '' };
    mpMvpRunAction({ key: 'filtro_asoc', busyLabel: 'Limpiando...' }, () =>
      cargarAsociados().catch((err) => toast(`⚠️ ${err.message}`))
    );
  }

  function abrirNuevoAsociadoMpMvp() {
    state.editingAsociado = null;
    state.formAsociadoAbierto = true;
    state.importPanelAbierto = false;
    state.onboardingPanelAbierto = false;
    renderPanelAsociados();
  }

  function abrirEditarAsociadoMpMvp(id) {
    const found = state.asociados.find((x) => x.id === id);
    if (!found) return;
    state.editingAsociado = Object.assign({}, found);
    state.formAsociadoAbierto = true;
    state.importPanelAbierto = false;
    state.onboardingPanelAbierto = false;
    renderPanelAsociados();
  }

  function cerrarFormAsociadoMpMvp() {
    state.editingAsociado = null;
    state.formAsociadoAbierto = false;
    renderPanelAsociados();
  }

  async function toggleConfigOnboardingMpMvp(force) {
    state.onboardingPanelAbierto = typeof force === 'boolean' ? force : !state.onboardingPanelAbierto;
    if (state.onboardingPanelAbierto) {
      state.formAsociadoAbierto = false;
      state.importPanelAbierto = false;
      try {
        const res = await apiMvp('/admin/onboarding/config');
        state.onboardingConfig = res.config || null;
        state.onboardingPlantillas = res.plantillas_disponibles || [];
        state.onboardingMetamapCreds = res.metamap_credenciales || null;
      } catch (err) {
        toast(`⚠️ ${err.message}`);
      }
    }
    renderPanelAsociados();
  }

  async function guardarConfigOnboardingMpMvp(ev) {
    ev.preventDefault();
    const tpls = Array.from(document.querySelectorAll('.chk-mpmvp-onb-tpl:checked')).map((el) => el.value);
    const reqVoz = Boolean(document.getElementById('chkMpMvpOnbValVoz')?.checked);
    const reqPinWa = Boolean(document.getElementById('chkMpMvpOnbValPinWa')?.checked);
    const reqPinEm = Boolean(document.getElementById('chkMpMvpOnbValPinEmail')?.checked);
    const payload = {
      activo_por_defecto: Boolean(document.getElementById('chkMpMvpOnbDefault')?.checked),
      exigir_tyc: Boolean(document.getElementById('chkMpMvpOnbTyc')?.checked),
      enviar_copia_email: Boolean(document.getElementById('chkMpMvpOnbEmail')?.checked),
      texto_tyc: (document.getElementById('txtMpMvpOnbTyc')?.value || '').trim(),
      plantillas_ids: tpls,
      validaciones_json: {
        requiere_pdf: Boolean(document.getElementById('chkMpMvpOnbValPdf')?.checked),
        declaracion_uif: Boolean(document.getElementById('chkMpMvpOnbValUif')?.checked),
        dni_frente_dorso: Boolean(document.getElementById('chkMpMvpOnbValDni')?.checked),
        selfie_liveness: Boolean(document.getElementById('chkMpMvpOnbValSelfie')?.checked) || reqVoz,
        selfie_voz_consentimiento: reqVoz,
        firma_olografa: Boolean(document.getElementById('chkMpMvpOnbValFirma')?.checked),
        gps_obligatorio: Boolean(document.getElementById('chkMpMvpOnbValGps')?.checked),
        requiere_pin_whatsapp: reqPinWa,
        requiere_pin_email: reqPinEm,
        requiere_pin_otp: reqPinWa || reqPinEm,
        proveedor_defecto: document.getElementById('selMpMvpOnbProvDef')?.value || 'INTERNO',
        metamap_habilitado: (document.getElementById('selMpMvpOnbProvDef')?.value || 'INTERNO') === 'INTERNO_METAMAP',
        metamap_modo_firmas: 'HEADLESS_API',
        metamap_check_aml: true,
        metamap_flow_id: (document.getElementById('inpMpMvpOnbMmFlow')?.value || '').trim(),
        metamap_modo_lanzamiento: document.getElementById('selMpMvpOnbMmModo')?.value || 'WEB_SDK',
        metamap_auto_aprobar_verified: Boolean(document.getElementById('chkMpMvpOnbMmAuto')?.checked),
      },
    };
    try {
      const res = await apiMvp('/admin/onboarding/config', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      state.onboardingConfig = res.config || payload;
      if (res.metamap_credenciales) state.onboardingMetamapCreds = res.metamap_credenciales;
      toast('✅ Configuración de Primer Login (Firmas AMMER + MetaMap) guardada.');
      renderPanelAsociados();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function copiarTextoMpMvp(texto, etiqueta) {
    if (!texto) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto)
        .then(() => toast(`📋 ${etiqueta || 'Enlace'} copiado al portapapeles.`))
        .catch(() => {
          window.prompt(`Copiá ${etiqueta || 'el enlace'}:`, texto);
        });
    } else {
      window.prompt(`Copiá ${etiqueta || 'el enlace'}:`, texto);
    }
  }

  async function aprobarRevisionMetamapMpMvp(asociadoId, nombre) {
    if (!window.confirm(`¿Aprobar manualmente la validación en revisión de ${nombre} y habilitar su QR?`)) return;
    try {
      await apiMvp(`/admin/asociados/${encodeURIComponent(asociadoId)}/onboarding`, {
        method: 'POST',
        body: JSON.stringify({ accion: 'APROBAR_MANUAL' }),
      });
      toast(`✅ Validación aprobada manualmente para ${nombre}.`);
      await cargarAsociados();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function accionOnboardingAsociadoMpMvp(asociadoId, accion, nombre) {
    const eleccion = window.prompt(
      `${accion === 'REVALIDAR' ? 'Re-validar' : 'Pedir validación a'} ${nombre}.\n\nElegí la herramienta:\n1 = Firmas AMMER (Interna)\n2 = MetaMap (Web SDK + Direct Link)\n3 = Firmas AMMER + MetaMap Integrado (Recomendado)\nDejá vacío o 0 = Configuración global por defecto`,
      '0'
    );
    if (eleccion === null) return;
    const raw = String(eleccion || '').trim();
    const proveedor = raw === '1'
      ? 'INTERNO'
      : (raw === '2' ? 'METAMAP' : (raw === '3' ? 'INTERNO_METAMAP' : 'DEFAULT'));
    try {
      await apiMvp(`/admin/asociados/${encodeURIComponent(asociadoId)}/onboarding`, {
        method: 'POST',
        body: JSON.stringify({ accion, proveedor }),
      });
      const lbl = proveedor === 'INTERNO_METAMAP'
        ? 'Firmas AMMER + MetaMap Integrado'
        : (proveedor === 'METAMAP' ? 'MetaMap' : (proveedor === 'INTERNO' ? 'Firmas AMMER' : 'configuración global'));
      toast(`✅ Validación (${lbl}) actualizada para ${nombre}.`);
      await cargarAsociados();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function agregarFamiliarAsocMpMvp(fam) {
    const f = fam || {};
    const cont = document.getElementById('listMpMvpAsocGrupoFamiliar');
    if (!cont) return;
    const empty = cont.querySelector('.mpmvp-fam-empty');
    if (empty) empty.remove();
    const div = document.createElement('div');
    div.className = 'mpmvp-fam-row';
    div.style.cssText = 'display:grid;grid-template-columns:130px 1fr 120px 140px auto;gap:0.45rem;align-items:center;';
    const pars = ['Cónyuge / Pareja', 'Hijo/a', 'Padre / Madre', 'Hermano/a', 'Familiar'];
    div.innerHTML = `
      <select class="mpmvp-fam-par" style="height:36px;border-radius:8px;border:1px solid #cbd5e1;padding:0 0.5rem;font-size:0.78rem;background:#fff;">
        ${pars.map((p) => `<option value="${esc(p)}" ${(f.parentesco || 'Familiar') === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}
      </select>
      <input type="text" class="mpmvp-fam-nom" value="${esc(f.nombre || '')}" placeholder="Apellido y Nombre" style="height:36px;border-radius:8px;border:1px solid #cbd5e1;padding:0 0.6rem;font-size:0.78rem;" />
      <input type="text" class="mpmvp-fam-dni" value="${esc(f.dni || '')}" placeholder="DNI" maxlength="10" style="height:36px;border-radius:8px;border:1px solid #cbd5e1;padding:0 0.6rem;font-size:0.78rem;" />
      <input type="date" class="mpmvp-fam-fnac" value="${esc(f.fecha_nacimiento || '')}" style="height:36px;border-radius:8px;border:1px solid #cbd5e1;padding:0 0.5rem;font-size:0.76rem;" />
      <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.quitarFamiliarAsocMpMvp(this)" title="Quitar familiar">Eliminar</button>
    `;
    cont.appendChild(div);
  }

  function quitarFamiliarAsocMpMvp(btn) {
    const row = btn && btn.closest ? btn.closest('.mpmvp-fam-row') : null;
    if (row) row.remove();
  }

  function leerGrupoFamiliarAsocMpMvp() {
    const out = [];
    document.querySelectorAll('#listMpMvpAsocGrupoFamiliar .mpmvp-fam-row').forEach((row) => {
      const nombre = String(row.querySelector('.mpmvp-fam-nom')?.value || '').trim();
      const dni = String(row.querySelector('.mpmvp-fam-dni')?.value || '').replace(/\D/g, '').trim();
      if (!nombre && !dni) return;
      out.push({
        parentesco: String(row.querySelector('.mpmvp-fam-par')?.value || 'Familiar').trim(),
        nombre,
        dni,
        fecha_nacimiento: String(row.querySelector('.mpmvp-fam-fnac')?.value || '').trim(),
      });
    });
    return out;
  }

  async function buscarCrmAsociadoMpMvp() {
    const dniRaw = (document.getElementById('inpMpMvpAsocDni')?.value || '').replace(/\D/g, '').trim();
    if (dniRaw.length < 7) {
      toast('⚠️ Ingresá primero el DNI (7 u 8 dígitos) para buscar en el CRM.');
      return;
    }
    try {
      const res = await apiMvp(`/admin/asociados/buscar-crm/${encodeURIComponent(dniRaw)}`);
      if (!res || !res.encontrado || !res.datos) {
        toast('ℹ️ Ese DNI no tiene ficha cargada todavía en el CRM.');
        return;
      }
      const d = res.datos;
      const setIf = (id, val, force = false) => {
        const el = document.getElementById(id);
        if (!el || !val) return;
        if (force || !String(el.value || '').trim()) el.value = val;
      };
      setIf('inpMpMvpAsocNombre', d.apellido_nombre);
      setIf('inpMpMvpAsocTel', d.telefono);
      setIf('inpMpMvpAsocEmail', d.email);
      setIf('selMpMvpAsocSector', d.sector_laboral, true);
      setIf('selMpMvpAsocCondicion', d.condicion_laboral, true);
      setIf('inpMpMvpAsocOrganismo', d.organismo, true);
      setIf('inpMpMvpAsocDependencia', d.dependencia, true);
      setIf('inpMpMvpAsocCargo', d.cargo, true);
      setIf('inpMpMvpAsocLocalidad', d.localidad, true);
      setIf('inpMpMvpAsocDomicilio', d.domicilio, true);
      setIf('inpMpMvpAsocProvincia', d.provincia, true);
      setIf('inpMpMvpAsocCuil', d.cuil, true);
      setIf('inpMpMvpAsocFechaNac', d.fecha_nacimiento, true);
      setIf('selMpMvpAsocSexo', d.sexo, true);
      setIf('selMpMvpAsocEstadoCivil', d.estado_civil, true);
      if (Array.isArray(d.grupo_familiar) && d.grupo_familiar.length > 0) {
        const cont = document.getElementById('listMpMvpAsocGrupoFamiliar');
        if (cont) {
          cont.innerHTML = '';
          d.grupo_familiar.forEach((f) => agregarFamiliarAsocMpMvp(f));
        }
      }
      toast('✅ Datos traídos desde la Ficha del CRM. Revisalos y guardá.');
    } catch (err) {
      toast(`⚠️ No se pudo consultar el CRM: ${err.message}`);
    }
  }

  async function guardarAsociadoMpMvp(ev) {
    ev.preventDefault();
    const cuotas = Array.isArray(state.editingAsociado?.cuotas_habilitadas) && state.editingAsociado.cuotas_habilitadas.length
      ? state.editingAsociado.cuotas_habilitadas
      : [3];

    const optNum = (elId) => {
      const raw = document.getElementById(elId)?.value;
      return raw !== '' && raw != null ? Number(raw) : undefined;
    };

    const limVal = Number(document.getElementById('inpMpMvpAsocLimite')?.value || 0);
    const payload = {
      dni: (document.getElementById('inpMpMvpAsocDni')?.value || '').trim(),
      apellido_nombre: (document.getElementById('inpMpMvpAsocNombre')?.value || '').trim(),
      telefono: (document.getElementById('inpMpMvpAsocTel')?.value || '').trim(),
      email: (document.getElementById('inpMpMvpAsocEmail')?.value || '').trim(),
      limite_total: limVal,
      cupo_disponible: optNum('inpMpMvpAsocCupo'),
      cuotas_habilitadas: cuotas,
      modo_acceso: document.getElementById('selMpMvpAsocModo')?.value || 'RAPIDO',
      estado: document.getElementById('selMpMvpAsocEstado')?.value || 'ACTIVO',
      estado_mora: document.getElementById('selMpMvpAsocMora')?.value || 'AL_DIA',
      saldo_adeudado: Number(document.getElementById('inpMpMvpAsocSaldoDeuda')?.value || 0),
      requiere_onboarding: Boolean(document.getElementById('chkMpMvpAsocReqOnb')?.checked),
      onboarding_proveedor: document.getElementById('selMpMvpAsocOnbProv')?.value || 'DEFAULT',
      observaciones: (document.getElementById('inpMpMvpAsocNotas')?.value || '').trim(),
      sector_laboral: document.getElementById('selMpMvpAsocSector')?.value || '',
      condicion_laboral: document.getElementById('selMpMvpAsocCondicion')?.value || '',
      organismo: (document.getElementById('inpMpMvpAsocOrganismo')?.value || '').trim(),
      dependencia: (document.getElementById('inpMpMvpAsocDependencia')?.value || '').trim(),
      cargo: (document.getElementById('inpMpMvpAsocCargo')?.value || '').trim(),
      localidad: (document.getElementById('inpMpMvpAsocLocalidad')?.value || '').trim(),
      domicilio: (document.getElementById('inpMpMvpAsocDomicilio')?.value || '').trim(),
      provincia: (document.getElementById('inpMpMvpAsocProvincia')?.value || '').trim(),
      cuil: (document.getElementById('inpMpMvpAsocCuil')?.value || '').trim(),
      fecha_nacimiento: (document.getElementById('inpMpMvpAsocFechaNac')?.value || '').trim(),
      sexo: document.getElementById('selMpMvpAsocSexo')?.value || '',
      estado_civil: document.getElementById('selMpMvpAsocEstadoCivil')?.value || '',
      grupo_familiar: leerGrupoFamiliarAsocMpMvp(),
    };

    try {
      if (state.editingAsociado && state.editingAsociado.id) {
        delete payload.dni;
        await apiMvp(`/admin/asociados/${encodeURIComponent(state.editingAsociado.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast('✅ Asociado actualizado correctamente.');
      } else {
        await apiMvp('/admin/asociados', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast('✅ Asociado dado de alta en Mutual Pay MVP.');
      }
      state.formAsociadoAbierto = false;
      state.editingAsociado = null;
      await cargarAsociados();
      await cargarResumen();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function toggleModoAccesoAsociadoMpMvp(id, nuevoModo) {
    try {
      await apiMvp(`/admin/asociados/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ modo_acceso: nuevoModo }),
      });
      toast(`✅ Modo de acceso actualizado a ${nuevoModo === 'PIN_WHATSAPP' ? '🔐 PIN por WhatsApp' : '⚡ Acceso Rápido'}.`);
      await cargarAsociados();
      await cargarResumen();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function eliminarAsociadoMpMvp(id, nombre, dni) {
    const ok = window.confirm(
      `¿Seguro que querés ELIMINAR a "${nombre || 'este asociado'}" (DNI ${dni || '-'}) de Mutual Modelo APP?\n\nEsta acción no se puede deshacer. (Si tiene compras registradas, el sistema protegerá el historial y te pedirá bloquearlo en su lugar).`
    );
    if (!ok) return;
    try {
      await apiMvp(`/admin/asociados/${encodeURIComponent(id)}`, { method: 'DELETE' });
      toast(`🗑️ Asociado ${nombre || dni || ''} eliminado correctamente.`);
      await cargarAsociados();
      await cargarResumen();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function toggleImportadorLoteMpMvp(force) {
    state.importPanelAbierto = typeof force === 'boolean' ? force : !state.importPanelAbierto;
    if (state.importPanelAbierto) {
      state.formAsociadoAbierto = false;
    } else {
      state.importPreview = null;
      state.importLastSource = null;
    }
    renderPanelAsociados();
  }

  function descargarPlantillaAsociadosMpMvp() {
    descargarConAuth('/admin/asociados/plantilla', 'plantilla_asociados_mutual_pay.csv', false);
  }

  async function ejecutarImportacionLoteMpMvp(soloValidar) {
    return mpMvpRunAction(
      {
        key: 'importar_lote_asoc',
        busyLabel: soloValidar ? 'Validando lote...' : 'Importando lote...',
        modalTitle: soloValidar ? 'Validando lote de asociados...' : 'Importando padrón de asociados...',
        modalSub: soloValidar
          ? 'Analizando filas, DNI, cupos y columnas del archivo o Google Sheets.'
          : 'Creando y actualizando asociados en la base de datos. Aguardá un instante.',
      },
      async () => {
        try {
          const fd = new FormData();
          if (soloValidar) {
            const fileEl = document.getElementById('inpMpMvpLoteArchivo');
            const fileObj = fileEl && fileEl.files && fileEl.files[0] ? fileEl.files[0] : null;
            const sheetUrl = (document.getElementById('inpMpMvpLoteSheetUrl')?.value || '').trim();
            const texto = (document.getElementById('txtMpMvpLoteTexto')?.value || '').trim();
            const modoDef = document.getElementById('selMpMvpLoteModoDefault')?.value || 'RAPIDO';
            const cuotasDef = (document.getElementById('inpMpMvpLoteCuotasDefault')?.value || '1,2,3').trim();
            const tipoSubDef = document.getElementById('selMpMvpLoteTipoSubDefault')?.value || 'MONTO';
            const pct1Def = String(document.getElementById('inpMpMvpLotePct1')?.value ?? 100);
            const pctCDef = String(document.getElementById('inpMpMvpLotePctC')?.value ?? 60);

            if (!fileObj && !sheetUrl && !texto) {
              toast('⚠️ Cargá un archivo CSV/Excel, pegá una URL de Google Sheets o pegá filas en el cuadro de texto.');
              return;
            }
            state.importLastSource = { fileObj, sheetUrl, texto, modoDef, cuotasDef, tipoSubDef, pct1Def, pctCDef };
          }

          const src = state.importLastSource;
          if (!src) {
            toast('⚠️ Primero ejecutá "1. Validar y Ver Vista Previa".');
            return;
          }

          if (src.fileObj) fd.append('file', src.fileObj);
          if (src.sheetUrl) fd.append('google_sheet_url', src.sheetUrl);
          if (src.texto) fd.append('texto_plano', src.texto);
          fd.append('modo_acceso_default', src.modoDef);
          fd.append('cuotas_default', src.cuotasDef);
          fd.append('tipo_sublimite_default', src.tipoSubDef || 'MONTO');
          fd.append('pct_1_pago_default', src.pct1Def || '100');
          fd.append('pct_cuotas_default', src.pctCDef || '100');
          fd.append('solo_validar', soloValidar ? 'true' : 'false');

          const res = await apiMvp('/admin/asociados/importar-lote', {
            method: 'POST',
            body: fd,
          });

          if (soloValidar) {
            state.importPreview = res;
            renderPanelAsociados();
            toast(`🔍 Validación lista: ${res.nuevos || 0} nuevos, ${res.actualizaciones || 0} a actualizar, ${res.errores_count || 0} errores.`);
          } else {
            actualizarVentanaProcesandoMpMvp('Actualizando padrón y resumen...', 85);
            toast(`✅ Importación completada: ${res.creados ?? res.nuevos ?? 0} creados y ${res.actualizados ?? res.actualizaciones ?? 0} actualizados.`);
            state.importPreview = null;
            state.importLastSource = null;
            state.importPanelAbierto = false;
            await Promise.all([cargarAsociados(), cargarResumen()]);
          }
        } catch (err) {
          toast(`⚠️ Error en importación por lote: ${err.message}`);
        }
      }
    );
  }

  // ==========================================================================
  // SUBTAB 2: COMERCIOS ADHERIDOS (LOGOS CURADOS, MAPA Y PROMOS DEL DÍA)
  // ==========================================================================
  function renderFormComercio() {
    if (!state.formComercioAbierto) return '';
    const c = state.editingComercio || {};
    const isEdit = Boolean(c.id);
    const estado = c.estado || 'ACTIVO';
    const logoVer = c.logo_version || c.updated_at || Date.now();
    const logoPreviewUrl = c.tiene_logo
      ? (/^https?:\/\//i.test(String(c.logo_url || ''))
          ? String(c.logo_url)
          : `${getApiBase()}/api/mp-mvp/comercios/${encodeURIComponent(c.id)}/logo?v=${encodeURIComponent(String(logoVer))}`)
      : '';

    return `
      <div class="mpmvp-form-card">
        <div class="mpmvp-form-head">
          <h4>${isEdit ? `✏️ Editar Comercio · CUIT ${esc(c.cuit)}` : '➕ Alta de Comercio Adherido'}</h4>
          <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarFormComercioMpMvp()">Cerrar</button>
        </div>
        <form onsubmit="window.guardarComercioMpMvp(event)" class="mpmvp-form-grid">
          <label class="mpmvp-field">
            <span>CUIT (11 dígitos) *</span>
            <input type="text" id="inpMpMvpComCuit" required maxlength="13" value="${esc(c.cuit || '')}" ${isEdit ? 'readonly' : ''} placeholder="30712345678" />
          </label>
          <label class="mpmvp-field">
            <span>Razón Social *</span>
            <input type="text" id="inpMpMvpComRazon" required value="${esc(c.razon_social || '')}" placeholder="Ej: Farmacia del Centro SRL" />
          </label>
          <label class="mpmvp-field">
            <span>Nombre Fantasía</span>
            <input type="text" id="inpMpMvpComFantasia" value="${esc(c.nombre_fantasia || '')}" placeholder="Ej: Farmacia Centro" />
          </label>
          <label class="mpmvp-field">
            <span>Rubro</span>
            <input type="text" id="inpMpMvpComRubro" value="${esc(c.rubro || '')}" placeholder="Farmacia, Supermercado, Indumentaria..." />
          </label>
          <label class="mpmvp-field">
            <span>Teléfono</span>
            <input type="text" id="inpMpMvpComTel" value="${esc(c.telefono || '')}" placeholder="Sin 0 ni 15" />
          </label>
          <label class="mpmvp-field">
            <span>Email</span>
            <input type="email" id="inpMpMvpComEmail" value="${esc(c.email || '')}" placeholder="comercio@ejemplo.com" />
          </label>
          <label class="mpmvp-field">
            <span>CBU / Alias para liquidaciones</span>
            <input type="text" id="inpMpMvpComCbu" value="${esc(c.cbu_alias || '')}" placeholder="CBU 22 dígitos o Alias" />
          </label>
          <label class="mpmvp-field">
            <span>Comisión Mutual (%)</span>
            <input type="number" step="0.01" min="0" max="100" id="inpMpMvpComComision" value="${esc(c.comision_pct ?? 0)}" />
          </label>
          <label class="mpmvp-field">
            <span>${isEdit ? 'Nueva Clave (dejar vacío para mantener actual)' : 'Clave de Acceso Comercio *'}</span>
            <input type="text" id="inpMpMvpComClave" ${isEdit ? '' : 'required'} minlength="4" placeholder="${isEdit ? 'Opcional: resetear clave' : 'Mínimo 4 caracteres'}" />
          </label>
          <label class="mpmvp-field">
            <span>Estado</span>
            <select id="selMpMvpComEstado">
              <option value="ACTIVO" ${estado === 'ACTIVO' ? 'selected' : ''}>✅ ACTIVO</option>
              <option value="SUSPENDIDO" ${estado === 'SUSPENDIDO' ? 'selected' : ''}>SUSPENDIDO</option>
            </select>
          </label>
          <label class="mpmvp-field">
            <span>Periodicidad de Liquidaciones</span>
            <select id="selMpMvpComPeriodicidad" onchange="const el=document.getElementById('wrapMpMvpComPerDias');if(el)el.style.display=(this.value==='PERSONALIZADO'?'flex':'none');">
              <option value="MENSUAL" ${(c.periodicidad_liquidacion || 'MENSUAL') === 'MENSUAL' ? 'selected' : ''}>Mensual</option>
              <option value="PERSONALIZADO" ${(c.periodicidad_liquidacion || '') === 'PERSONALIZADO' ? 'selected' : ''}>Período Personalizado</option>
            </select>
          </label>
          <label class="mpmvp-field" id="wrapMpMvpComPerDias" style="display:${(c.periodicidad_liquidacion || '') === 'PERSONALIZADO' ? 'flex' : 'none'};">
            <span>Cada cuántos días se liquida</span>
            <input type="number" min="1" max="365" id="inpMpMvpComPerDias" value="${esc(c.periodo_liquidacion_dias ?? 15)}" placeholder="Ej: 7, 15, 20" />
          </label>

          <!-- Sección Logo Curado y Mapa -->
          <div class="mpmvp-form-grid" style="grid-column:1/-1;padding:0.95rem 1rem;border-radius:10px;border:1px dashed #93c5fd;background:#f8fbff;">
            <div style="grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-bottom:0.4rem;border-bottom:1px solid #dbeafe;">
              <strong style="font-size:0.84rem;color:#0f2744;">Perfil Público en App (Logo Oficial y Mapa)</strong>
              <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.geocodificarComercioMpMvp()">Buscar Coordenadas desde Dirección</button>
            </div>
            <label class="mpmvp-field">
              <span>Logo Oficial (PNG/JPG · auto 384×384)</span>
              <input type="file" id="inpMpMvpComLogoFile" accept="image/png,image/jpeg,image/webp" />
              ${logoPreviewUrl ? `<div style="margin-top:4px;display:flex;align-items:center;gap:8px;"><img src="${esc(logoPreviewUrl)}" alt="Logo" style="width:40px;height:40px;object-fit:contain;border-radius:8px;border:1px solid #cbd5e1;background:#fff;padding:2px;" /><small class="mpmvp-cell-sub">Logo actual cargado</small></div>` : '<small class="mpmvp-cell-sub">Subido por la Mutual para mantener calidad uniforme</small>'}
            </label>
            <label class="mpmvp-field">
              <span>Dirección (Calle y Altura)</span>
              <input type="text" id="inpMpMvpComDir" value="${esc(c.direccion || '')}" placeholder="Ej: San Martín 850" />
            </label>
            <label class="mpmvp-field">
              <span>Localidad</span>
              <input type="text" id="inpMpMvpComLoc" value="${esc(c.localidad || 'Paraná')}" placeholder="Paraná, Entre Ríos" />
            </label>
            <label class="mpmvp-field">
              <span>Latitud (Mapa)</span>
              <input type="number" step="0.000001" id="inpMpMvpComLat" value="${esc(c.lat ?? '')}" placeholder="-31.732000" />
            </label>
            <label class="mpmvp-field">
              <span>Longitud (Mapa)</span>
              <input type="number" step="0.000001" id="inpMpMvpComLng" value="${esc(c.lng ?? '')}" placeholder="-60.529000" />
            </label>
            <label class="mpmvp-field">
              <span>Horario de Atención</span>
              <input type="text" id="inpMpMvpComHorario" value="${esc(c.horario_atencion || '')}" placeholder="Lun a Sáb 8:30 a 20:00" />
            </label>
            <label class="mpmvp-field">
              <span>WhatsApp Público del Comercio</span>
              <input type="text" id="inpMpMvpComWaPub" value="${esc(c.whatsapp_publico || '')}" placeholder="549 + área + número" />
            </label>
            <label class="mpmvp-check-pill" style="grid-column:1/-1;background:#eff6ff;border-color:#bfdbfe;padding:0.55rem 0.75rem;">
              <input type="checkbox" id="chkMpMvpComEcom" ${c.ecommerce_habilitado ? 'checked' : ''} />
              <strong>Habilitar E-commerce en App</strong> (muestra catálogo, promos destacadas y pedidos online en la App de Asociados + pestaña Ecommerce en la App del Comercio)
            </label>
            <label class="mpmvp-field" style="grid-column:1/-1;">
              <span>Modalidad de Comercialización del Catálogo E-commerce</span>
              <select id="selMpMvpComEcomMod">
                <option value="ORDEN_COMPRA" ${(c.ecom_modalidad || 'ORDEN_COMPRA') === 'ORDEN_COMPRA' ? 'selected' : ''}>Saldo de Orden de Compra (Carrito estándar)</option>
                <option value="AYUDA_ECONOMICA" ${c.ecom_modalidad === 'AYUDA_ECONOMICA' ? 'selected' : ''}>Análisis Previo de Ayuda Económica (Ficha de producto con solicitud integrada)</option>
                <option value="AMBOS" ${c.ecom_modalidad === 'AMBOS' ? 'selected' : ''}>Mixta (se define por cada producto en el catálogo)</option>
              </select>
            </label>
            <label class="mpmvp-check-pill" style="grid-column:1/-1;background:#fefce8;border-color:#fde68a;padding:0.55rem 0.75rem;">
              <input type="checkbox" id="chkMpMvpComDestHome" ${c.promo_destacada ? 'checked' : ''} />
              <strong>Carrousel Especial de Catálogo en Pantalla Principal</strong> (destaca este comercio con un carrousel propio de sus productos en el inicio de la App de Asociados; requiere E-commerce activo)
            </label>
          </div>

          <div class="mpmvp-form-actions">
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarFormComercioMpMvp()">Cancelar</button>
            <button type="submit" class="mp-btn mp-btn-primary">${isEdit ? '💾 Guardar Comercio' : '✅ Crear Comercio'}</button>
          </div>
        </form>
      </div>
    `;
  }

  function renderPanelComercios() {
    const panel = document.getElementById('mpMvpPanel_comercios');
    if (!panel) return;
    const isAdmin = esAdminMvp();

    const rowsHtml = state.comercios.length === 0
      ? `<tr><td colspan="${isAdmin ? 7 : 5}" class="mpmvp-empty-cell">No hay comercios adheridos aún.</td></tr>`
      : state.comercios.map((c) => {
          const logoVer = c.logo_version || c.updated_at || Date.now();
          const logoSrc = /^https?:\/\//i.test(String(c.logo_url || ''))
            ? String(c.logo_url)
            : `${getApiBase()}/api/mp-mvp/comercios/${encodeURIComponent(c.id)}/logo?v=${encodeURIComponent(String(logoVer))}`;
          const logoImg = c.tiene_logo
            ? `<img src="${esc(logoSrc)}" alt="" loading="lazy" style="width:36px;height:36px;border-radius:8px;object-fit:contain;border:1px solid #e2e8f0;background:#fff;padding:2px;flex-shrink:0;" />`
            : `<div style="width:36px;height:36px;border-radius:8px;background:#e8f1fa;color:#135596;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;flex-shrink:0;"></div>`;
          const tieneCoords = c.lat != null && c.lng != null;
          return `
          <tr>
            <td><strong class="mpmvp-mono">${esc(c.cuit)}</strong></td>
            <td>
              <div style="display:flex;align-items:center;gap:10px;">
                ${logoImg}
                <div>
                  <div class="mpmvp-cell-main">
                    ${esc(c.nombre_fantasia || c.razon_social)}
                    ${c.ecommerce_habilitado ? '<span class="mpmvp-badge mpmvp-badge--indigo" style="margin-left:5px;">E-commerce</span>' : ''}
                    ${c.ecommerce_habilitado && c.ecom_modalidad === 'AYUDA_ECONOMICA' ? '<span class="mpmvp-badge mpmvp-badge--warn" style="margin-left:4px;">Catálogo Ayuda Econ.</span>' : ''}
                    ${c.ecommerce_habilitado && c.ecom_modalidad === 'AMBOS' ? '<span class="mpmvp-badge mpmvp-badge--neutral" style="margin-left:4px;">OC / Ayuda Econ.</span>' : ''}
                    ${c.ecommerce_habilitado && c.promo_destacada ? '<span class="mpmvp-badge mpmvp-badge--warn" style="margin-left:4px;">Carrousel Home</span>' : ''}
                  </div>
                  <div class="mpmvp-cell-sub">${esc(c.rubro || 'Sin rubro')}${c.localidad ? ' · ' + esc(c.localidad) : ''}${tieneCoords ? ' · 📍 En Mapa' : ''}</div>
                </div>
              </div>
            </td>
            <td>
              <div class="mpmvp-cell-main">${esc(c.telefono || '—')}</div>
              <div class="mpmvp-cell-sub">${esc(c.email || '—')}</div>
            </td>
            ${isAdmin ? `
              <td><span class="mpmvp-mono">${esc(c.cbu_alias || '—')}</span></td>
              <td><strong>${esc(Number(c.comision_pct || 0).toFixed(2))}%</strong></td>
            ` : `
              <td>
                <div class="mpmvp-cell-main">${esc(c.direccion || '—')}</div>
                <div class="mpmvp-cell-sub">${esc(c.horario_atencion || 'Sin horario cargado')}</div>
              </td>
            `}
            <td><span class="mpmvp-badge ${c.estado === 'ACTIVO' ? 'mpmvp-badge--ok' : 'mpmvp-badge--danger'}">${esc(c.estado)}</span></td>
            ${isAdmin ? `
              <td class="mpmvp-actions-cell">
                <div class="mpmvp-action-group">
                  <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.abrirEditarComercioMpMvp('${esc(c.id)}')">Editar / Logo</button>
                  <button type="button" class="mpmvp-btn-sm ${c.estado === 'ACTIVO' ? 'mpmvp-btn-sm--danger' : 'mpmvp-btn-sm--ok'}" onclick="window.toggleEstadoComercioMpMvp('${esc(c.id)}', '${c.estado === 'ACTIVO' ? 'SUSPENDIDO' : 'ACTIVO'}')">
                    ${c.estado === 'ACTIVO' ? '⛔ Suspender' : '✅ Activar'}
                  </button>
                </div>
              </td>
            ` : ''}
          </tr>
        `;
        }).join('');

    panel.innerHTML = `
      <div class="mpmvp-card">
        <div class="mpmvp-toolbar">
          <div class="mpmvp-filters">
            <input type="text" id="inpMpMvpFiltroComQ" value="${esc(state.filtroCom)}" placeholder="Buscar CUIT, fantasía o rubro..." onkeydown="if(event.key==='Enter'){window.aplicarFiltroComerciosMpMvp();}" />
            <button type="button" class="mpmvp-btn-ghost" onclick="window.aplicarFiltroComerciosMpMvp()">Filtrar</button>
          </div>
          ${isAdmin ? `
            <div class="mpmvp-toolbar-actions">
              <button type="button" class="mp-btn mp-btn-primary" onclick="window.abrirNuevoComercioMpMvp()">Nuevo Comercio</button>
            </div>
          ` : ''}
        </div>
        ${isAdmin ? renderFormComercio() : ''}
        <div class="mpmvp-table-wrap">
          <table class="mpmvp-table">
            <thead>
              <tr>
                <th>CUIT</th>
                <th>Comercio / Logo</th>
                <th>Contacto</th>
                ${isAdmin ? '<th>CBU / Alias</th><th>Comisión</th>' : '<th>Dirección y Horario</th>'}
                <th>Estado</th>
                ${isAdmin ? '<th>Acciones</th>' : ''}
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  async function geocodificarComercioMpMvp() {
    const dir = (document.getElementById('inpMpMvpComDir')?.value || '').trim();
    const loc = (document.getElementById('inpMpMvpComLoc')?.value || 'Paraná').trim();
    if (!dir) {
      toast('⚠️ Escribí primero la Dirección del comercio para buscar las coordenadas.');
      return;
    }
    try {
      const q = encodeURIComponent(`${dir}, ${loc}, Entre Ríos, Argentina`);
      const resp = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${q}`);
      const arr = await resp.json();
      if (!Array.isArray(arr) || !arr.length) {
        toast('⚠️ No se encontraron coordenadas exactas. Podés cargar Lat y Lng manualmente desde Google Maps.');
        return;
      }
      const latEl = document.getElementById('inpMpMvpComLat');
      const lngEl = document.getElementById('inpMpMvpComLng');
      if (latEl) latEl.value = Number(arr[0].lat).toFixed(6);
      if (lngEl) lngEl.value = Number(arr[0].lon).toFixed(6);
      toast('📍 Coordenadas detectadas y cargadas para el mapa.');
    } catch {
      toast('⚠️ No se pudo consultar el servicio de mapa. Cargá Lat y Lng manualmente.');
    }
  }

  function aplicarFiltroComerciosMpMvp() {
    state.filtroCom = (document.getElementById('inpMpMvpFiltroComQ')?.value || '').trim();
    cargarComercios().catch((err) => toast(`⚠️ ${err.message}`));
  }

  function abrirNuevoComercioMpMvp() {
    state.editingComercio = null;
    state.formComercioAbierto = true;
    renderPanelComercios();
  }

  function abrirEditarComercioMpMvp(id) {
    const c = state.comercios.find((x) => x.id === id);
    if (!c) return;
    state.editingComercio = Object.assign({}, c);
    state.formComercioAbierto = true;
    renderPanelComercios();
  }

  function cerrarFormComercioMpMvp() {
    state.editingComercio = null;
    state.formComercioAbierto = false;
    renderPanelComercios();
  }

  async function guardarComercioMpMvp(ev) {
    ev.preventDefault();
    const isEdit = Boolean(state.editingComercio && state.editingComercio.id);
    const clave = (document.getElementById('inpMpMvpComClave')?.value || '').trim();
    const latRaw = (document.getElementById('inpMpMvpComLat')?.value || '').trim();
    const lngRaw = (document.getElementById('inpMpMvpComLng')?.value || '').trim();
    const payload = {
      razon_social: (document.getElementById('inpMpMvpComRazon')?.value || '').trim(),
      nombre_fantasia: (document.getElementById('inpMpMvpComFantasia')?.value || '').trim(),
      rubro: (document.getElementById('inpMpMvpComRubro')?.value || '').trim(),
      telefono: (document.getElementById('inpMpMvpComTel')?.value || '').trim(),
      email: (document.getElementById('inpMpMvpComEmail')?.value || '').trim(),
      cbu_alias: (document.getElementById('inpMpMvpComCbu')?.value || '').trim(),
      comision_pct: Number(document.getElementById('inpMpMvpComComision')?.value || 0),
      estado: document.getElementById('selMpMvpComEstado')?.value || 'ACTIVO',
      direccion: (document.getElementById('inpMpMvpComDir')?.value || '').trim(),
      localidad: (document.getElementById('inpMpMvpComLoc')?.value || 'Paraná').trim(),
      horario_atencion: (document.getElementById('inpMpMvpComHorario')?.value || '').trim(),
      whatsapp_publico: (document.getElementById('inpMpMvpComWaPub')?.value || '').trim(),
      periodicidad_liquidacion: document.getElementById('selMpMvpComPeriodicidad')?.value || 'MENSUAL',
      ecommerce_habilitado: Boolean(document.getElementById('chkMpMvpComEcom')?.checked),
      ecom_modalidad: document.getElementById('selMpMvpComEcomMod')?.value || 'ORDEN_COMPRA',
      promo_destacada: Boolean(document.getElementById('chkMpMvpComDestHome')?.checked),
    };
    if (payload.periodicidad_liquidacion === 'PERSONALIZADO') {
      const perDiasRaw = Number(document.getElementById('inpMpMvpComPerDias')?.value || 15);
      payload.periodo_liquidacion_dias = Math.max(1, Math.min(365, perDiasRaw || 15));
    }
    if (latRaw !== '') payload.lat = Number(latRaw);
    if (lngRaw !== '') payload.lng = Number(lngRaw);

    const logoFile = document.getElementById('inpMpMvpComLogoFile')?.files?.[0] || null;
    try {
      let comercioId = state.editingComercio?.id || '';
      if (isEdit) {
        if (clave) payload.nueva_clave = clave;
        await apiMvp(`/admin/comercios/${encodeURIComponent(comercioId)}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        payload.cuit = (document.getElementById('inpMpMvpComCuit')?.value || '').trim();
        payload.clave = clave;
        const created = await apiMvp('/admin/comercios', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        comercioId = created?.comercio?.id || '';
      }

      if (logoFile && comercioId) {
        const fd = new FormData();
        fd.append('file', logoFile);
        await apiMvp(`/admin/comercios/${encodeURIComponent(comercioId)}/logo`, {
          method: 'POST',
          body: fd,
        });
      }

      toast(isEdit ? '✅ Comercio actualizado correctamente.' : '✅ Comercio adherido creado correctamente.');
      state.formComercioAbierto = false;
      state.editingComercio = null;
      await Promise.all([cargarComercios(), cargarResumen()]);
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function toggleEstadoComercioMpMvp(id, estado) {
    try {
      await apiMvp(`/admin/comercios/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ estado }),
      });
      toast(`✅ Comercio marcado como ${estado}.`);
      await Promise.all([cargarComercios(), cargarResumen()]);
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  // ==========================================================================
  // SUBTAB 3: VENTAS, FACTURAS Y GESTIÓN MANUAL
  // ==========================================================================
  function renderFormVentaManual() {
    if (!state.formVentaManualAbierto) return '';
    const comOpts = state.comercios.map((c) => `<option value="${esc(c.id)}">${esc(c.nombre_fantasia || c.razon_social)} (${esc(c.cuit)})</option>`).join('');

    return `
      <div class="mpmvp-form-card">
        <div class="mpmvp-form-head">
          <h4>Cargar Venta Manual (Backoffice Mutual)</h4>
          <button type="button" class="mpmvp-btn-ghost" onclick="window.toggleFormVentaManualMpMvp(false)">Cerrar</button>
        </div>
        <form onsubmit="window.guardarVentaManualMpMvp(event)" class="mpmvp-form-grid">
          <label class="mpmvp-field">
            <span>DNI del Asociado *</span>
            <input type="text" id="inpMpMvpVmDni" required placeholder="Ej: 30111222" />
          </label>
          <label class="mpmvp-field">
            <span>Comercio *</span>
            <select id="selMpMvpVmComercio" required>
              <option value="">Seleccioná comercio...</option>
              ${comOpts}
            </select>
          </label>
          <label class="mpmvp-field">
            <span>Monto ($) *</span>
            <input type="number" step="0.01" min="1" id="inpMpMvpVmMonto" required placeholder="Ej: 25000" />
          </label>
          <label class="mpmvp-field">
            <span>Cuotas *</span>
            <select id="selMpMvpVmCuotas">
              <option value="1">1 cuota</option>
              <option value="2">2 cuotas</option>
              <option value="3">3 cuotas</option>
            </select>
          </label>
          <label class="mpmvp-field">
            <span>Estado inicial</span>
            <select id="selMpMvpVmEstado">
              <option value="APROBADA">✅ APROBADA (descuenta cupo y envía WhatsApp + Email PDF)</option>
              <option value="PENDIENTE_AUTORIZACION">PENDIENTE_AUTORIZACION (autorizar luego)</option>
            </select>
          </label>
          <label class="mpmvp-field">
            <span>N° de Orden de Compra (opcional)</span>
            <input type="text" id="inpMpMvpVmNroOc" maxlength="80" placeholder="Ej: OC-2026-0045" />
          </label>
          <label class="mpmvp-field">
            <span>Observaciones</span>
            <input type="text" id="inpMpMvpVmObs" placeholder="Motivo / referencia manual..." />
          </label>
          <div class="mpmvp-form-actions">
            <button type="button" class="mpmvp-btn-ghost" onclick="window.toggleFormVentaManualMpMvp(false)">Cancelar</button>
            <button type="submit" class="mp-btn mp-btn-primary">✅ Registrar Venta Manual</button>
          </div>
        </form>
      </div>
    `;
  }

  function renderFormGestionFedem() {
    const v = state.editingFedemVenta;
    if (!v) return '';
    const estFed = v.estado_fedem || 'PENDIENTE';
    const yaLiquidada = Boolean(v.liquidacion_id);
    const puedeAutoLiq = esAdminMvp() && v.estado === 'APROBADA' && !yaLiquidada;
    return `
      <div class="mpmvp-detail-card">
        <div class="mpmvp-form-head">
          <h4>Gestionar Venta · <span class="mpmvp-mono">${esc(v.nro_comprobante)}</span> (${esc(v.asociado_nombre || '')} · ${esc(fmtArs(v.monto))})</h4>
          <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarGestionFedemMpMvp()">Cerrar</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:0.75rem;">
          <span class="mpmvp-badge ${v.estado === 'APROBADA' ? 'mpmvp-badge--ok' : (v.estado === 'ANULADA' ? 'mpmvp-badge--danger' : 'mpmvp-badge--warn')}">Venta: ${esc(v.estado)}</span>
          ${yaLiquidada
            ? (esAdminMvp()
              ? `<button type="button" class="mpmvp-link-badge ${v.liquidacion_estado === 'PAGADA' ? 'mpmvp-link-badge--pagada' : 'mpmvp-link-badge--emitida'}" onclick="window.irADetalleLiquidacionMpMvp('${esc(v.liquidacion_id)}')">Liquidada en ${esc(v.liquidacion_nro || 'LIQ')} (${esc(v.liquidacion_estado || 'EMITIDA')}) · Ver detalle →</button>`
              : `<span class="mpmvp-badge ${v.liquidacion_estado === 'PAGADA' ? 'mpmvp-badge--ok' : 'mpmvp-badge--indigo'}">Liquidada en ${esc(v.liquidacion_nro || 'LIQ')} (${esc(v.liquidacion_estado || 'EMITIDA')})</span>`)
            : (v.estado === 'APROBADA'
              ? `<span class="mpmvp-badge mpmvp-badge--warn">Pendiente de liquidación</span>`
              : '')}
        </div>
        <form id="formMpMvpGestionFedem" onsubmit="window.guardarGestionFedemMpMvp(event)" class="mpmvp-form-grid">
          <label class="mpmvp-field">
            <span>Estado Fedem-Vikingo *</span>
            <select id="selMpMvpFedemEstado" required>
              <option value="PENDIENTE" ${estFed === 'PENDIENTE' ? 'selected' : ''}>Pendiente</option>
              <option value="CARGADO" ${estFed === 'CARGADO' ? 'selected' : ''}>✅ Cargado</option>
              <option value="OBSERVACION" ${estFed === 'OBSERVACION' ? 'selected' : ''}>Observación</option>
            </select>
          </label>
          <label class="mpmvp-field">
            <span>N° de Orden de Compra</span>
            <input type="text" id="inpMpMvpFedemNroOc" maxlength="80" value="${esc(v.nro_orden_compra || '')}" placeholder="Ej: OC-12345" />
          </label>
          <label class="mpmvp-field" style="grid-column:1/-1;">
            <span>Comentario / Observación Fedem-Vikingo</span>
            <input type="text" id="inpMpMvpFedemComentario" maxlength="500" value="${esc(v.comentario_fedem || '')}" placeholder="Escribí un comentario o detalle de la carga en Fedem/Vikingo..." />
          </label>
          ${puedeAutoLiq ? `
            <label class="mpmvp-check-pill" style="grid-column:1/-1;width:fit-content;">
              <input type="checkbox" id="chkMpMvpFedemAutoLiq" checked />
              Al guardar en estado <strong>Cargado</strong>, incorporar automáticamente a Liquidaciones del comercio (estado Emitida)
            </label>
          ` : ''}
          ${v.fedem_actualizado_por ? `
            <div class="mpmvp-field" style="grid-column:1/-1;">
              <small class="mpmvp-cell-sub">Última actualización: <strong>${esc(v.fedem_actualizado_por)}</strong> · ${esc(v.fedem_actualizado_fecha || fmtFechaAr(v.fedem_actualizado_en))}</small>
            </div>
          ` : ''}
        </form>
        ${v.estado === 'APROBADA' ? '<div id="mpMvpGestionesHijasBox"></div>' : ''}
        <div class="mpmvp-form-actions" style="margin-top:0.9rem;padding-top:0.75rem;border-top:1px solid #e2e8f0;display:flex;justify-content:flex-end;align-items:center;gap:8px;flex-wrap:wrap;">
          <span id="mpMvpGestionHijaSubmitSlot" style="display:inline-flex;align-items:center;"></span>
          <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarGestionFedemMpMvp()">Cancelar</button>
          <button type="submit" form="formMpMvpGestionFedem" class="mp-btn mp-btn-primary">Guardar Gestión</button>
        </div>
      </div>
    `;
  }

  function renderPanelVentas() {
    const panel = document.getElementById('mpMvpPanel_ventas');
    if (!panel) return;
    if (!state.hasLoadedOnce && state.ventas.length === 0) {
      panel.innerHTML = renderSkeletonPanelHtml('table', 'Cargando ventas y órdenes...');
      return;
    }

    const comOpts = state.comercios.map((c) => `<option value="${esc(c.id)}" ${state.filtroVentas.comercio_id === c.id ? 'selected' : ''}>${esc(c.nombre_fantasia || c.razon_social)}</option>`).join('');
    const hayFiltrosVen = Boolean(
      state.filtroVentas.comercio_id
      || state.filtroVentas.mes
      || (state.filtroVentas.estado && state.filtroVentas.estado !== 'TODAS')
      || (state.filtroVentas.estado_fedem && state.filtroVentas.estado_fedem !== 'TODOS')
      || state.filtroVentas.sin_factura
      || state.filtroVentas.q
    );
    const advVenCount = [
      state.filtroVentas.comercio_id,
      state.filtroVentas.mes,
      state.filtroVentas.estado && state.filtroVentas.estado !== 'TODAS' ? state.filtroVentas.estado : '',
      state.filtroVentas.sin_factura ? '1' : '',
    ].filter(Boolean).length;

    const rowsHtml = state.ventas.length === 0
      ? `<tr><td colspan="6" style="padding:0;">${renderEmptyStateHtml({
          icon: hayFiltrosVen ? '🔍' : '💳',
          title: hayFiltrosVen ? 'No se encontraron ventas con esos filtros' : 'Sin ventas registradas',
          desc: hayFiltrosVen
            ? 'Probá limpiar los filtros activos o ampliar el mes seleccionado.'
            : 'Las compras QR realizadas por asociados aparecerán aquí automáticamente.',
          ctaLabel: hayFiltrosVen ? '↺ Limpiar filtros' : (esAdminMvp() ? '➕ Cargar Venta Manual' : ''),
          ctaOnclick: hayFiltrosVen ? 'window.limpiarFiltrosVentasMpMvp()' : 'window.toggleFormVentaManualMpMvp()',
        })}</td></tr>`
      : state.ventas.map((v) => {
          const asoc = v.mp_mvp_asociados || {};
          const com = v.mp_mvp_comercios || {};
          const asocNombre = v.asociado_nombre || asoc.apellido_nombre || '—';
          const asocDni = v.asociado_dni || asoc.dni || '—';
          const comNombre = v.comercio_nombre || com.nombre_fantasia || com.razon_social || '—';
          const tieneFact = Boolean(v.tiene_factura || v.factura_comercio_path);
          const estFed = v.estado_fedem || 'PENDIENTE';
          const fedBadge = estFed === 'CARGADO'
            ? 'mpmvp-badge--ok'
            : (estFed === 'OBSERVACION' ? 'mpmvp-badge--danger' : 'mpmvp-badge--warn');
          const fedLabel = estFed === 'CARGADO' ? '✅ Cargado' : (estFed === 'OBSERVACION' ? '⚠️ Observación' : '⏳ Pendiente');
          const fedFecha = v.fedem_actualizado_fecha || (v.fedem_actualizado_en ? fmtFechaAr(v.fedem_actualizado_en) : '');
          const nroOc = (v.nro_orden_compra || '').trim();
          const yaLiq = Boolean(v.liquidacion_id);
          const liqEst = v.liquidacion_estado || 'EMITIDA';
          const liqNro = v.liquidacion_nro || 'Liquidada';
          const liqBadgeHtml = yaLiq
            ? (esAdminMvp()
              ? `<button type="button" class="mpmvp-link-badge ${liqEst === 'PAGADA' ? 'mpmvp-link-badge--pagada' : 'mpmvp-link-badge--emitida'}" title="Ver detalle de esta liquidación" onclick="window.irADetalleLiquidacionMpMvp('${esc(v.liquidacion_id)}')">${liqEst === 'PAGADA' ? '✅' : '📑'} ${esc(liqNro)} · ${esc(liqEst === 'PAGADA' ? 'Pagada' : 'Emitida')}</button>`
              : `<span class="mpmvp-badge ${liqEst === 'PAGADA' ? 'mpmvp-badge--ok' : 'mpmvp-badge--indigo'}">${liqEst === 'PAGADA' ? '✅' : '📑'} ${esc(liqNro)} · ${esc(liqEst === 'PAGADA' ? 'Pagada' : 'Emitida')}</span>`)
            : (v.estado === 'APROBADA'
              ? `<span class="mpmvp-badge mpmvp-badge--neutral">Sin liquidar</span>`
              : '');

          return `
            <tr>
              <td>
                <div class="mpmvp-cell-main mpmvp-mono tabular-nums">${esc(v.nro_comprobante)}</div>
                <div class="mpmvp-cell-sub tabular-nums">${esc(v.fecha || fmtFechaAr(v.created_at))}</div>
                <div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
                  ${nroOc
                    ? `<span class="mpmvp-badge mpmvp-badge--indigo tabular-nums">OC: ${esc(nroOc)}</span>`
                    : `<span class="mpmvp-cell-sub" style="opacity:0.75;">Sin N° OC</span>`}
                  ${v.linea_nombre
                    ? `<span class="mpmvp-badge mpmvp-badge--neutral">${esc(v.linea_nombre)}</span>`
                    : ''}
                </div>
              </td>
              <td>
                <div class="mpmvp-cell-main">${esc(asocNombre)}</div>
                <div class="mpmvp-cell-sub tabular-nums">DNI ${esc(asocDni)}</div>
              </td>
              <td>
                <div class="mpmvp-cell-main">${esc(comNombre)}</div>
                <div class="mpmvp-cell-sub" style="margin-top:3px;">
                  ${tieneFact
                    ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--ok" style="min-height:24px;padding:2px 8px;font-size:11px;" onclick="window.verFacturaVentaMpMvp('${esc(v.id)}', '${esc(v.factura_comercio_nombre || 'ticket.pdf')}')">Ver Ticket</button>`
                    : 'Sin ticket adjunto'}
                </div>
              </td>
              <td class="tabular-nums">
                <div class="mpmvp-cell-main">${esc(fmtArs(v.monto))}</div>
                <div class="mpmvp-cell-sub">${esc(v.cuotas)} cuota(s) de ${esc(fmtArs(v.valor_cuota))}</div>
                ${v.estado !== 'APROBADA'
                  ? `<div style="margin-top:4px;"><span class="mpmvp-badge ${v.estado === 'ANULADA' ? 'mpmvp-badge--danger' : 'mpmvp-badge--warn'}">${esc(v.estado)}</span></div>`
                  : ''}
              </td>
              <td>
                <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;">
                  <span class="mpmvp-badge ${fedBadge}">${fedLabel}</span>
                  ${liqBadgeHtml}
                </div>
                ${v.comentario_fedem ? `<div class="mpmvp-cell-sub" style="margin-top:4px;color:#334155;">💬 ${esc(v.comentario_fedem)}</div>` : ''}
                ${v.fedem_actualizado_por
                  ? `<div class="mpmvp-cell-sub" style="margin-top:2px;font-size:11px;">👤 ${esc(v.fedem_actualizado_por)}${fedFecha ? ' · ' + esc(fedFecha) : ''}</div>`
                  : ''}
              </td>
              <td class="mpmvp-actions-cell">
                <div class="mpmvp-action-group">
                  <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.abrirGestionFedemMpMvp('${esc(v.id)}')" title="Gestionar estado Fedem-Vikingo, N° Orden de Compra y gestiones hijas parciales">Gestionar</button>
                  ${v.estado === 'PENDIENTE_AUTORIZACION'
                    ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--ok" onclick="window.autorizarVentaMpMvp('${esc(v.id)}')">✅ Autorizar</button>`
                    : (tienePermisoMvp() && v.estado === 'APROBADA'
                      ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.abrirAltaCuadDesdeVentaMpMvp('${esc(v.id)}')" title="Dar de Alta esta Orden de Compra pre-llenada en Sistema CUAD">Alta CUAD</button>`
                      : '')}
                  <div class="mpmvp-row-menu">
                    <button type="button" class="mpmvp-row-menu-btn" aria-label="Más acciones para venta ${esc(v.nro_comprobante)}" aria-haspopup="menu" aria-expanded="false" onclick="window.toggleRowMenuMpMvp(this, event)">⋮</button>
                    <div class="mpmvp-row-menu-pop" role="menu">
                      ${esAdminMvp() && v.estado === 'APROBADA' && !yaLiq
                        ? `<button type="button" role="menuitem" class="mpmvp-row-menu-item" onclick="window.liquidarVentaIndividualMpMvp('${esc(v.id)}', '${esc(v.nro_comprobante)}')">Incorporar a Liquidación</button>`
                        : ''}
                      <button type="button" role="menuitem" class="mpmvp-row-menu-item" onclick="window.verComprobantePdfMpMvp('${esc(v.id)}', '${esc(v.nro_comprobante)}')">Comprobante PDF</button>
                      <button type="button" role="menuitem" class="mpmvp-row-menu-item" onclick="window.verComprobanteImgMpMvp('${esc(v.id)}', '${esc(v.nro_comprobante)}')">Comprobante Imagen</button>
                      ${v.estado === 'APROBADA'
                        ? `<button type="button" role="menuitem" class="mpmvp-row-menu-item" onclick="window.reenviarWhatsappVentaMpMvp('${esc(v.id)}')">Reenviar WhatsApp / Email</button>`
                        : ''}
                      ${esAdminMvp() && v.estado === 'APROBADA' && !yaLiq
                        ? `<button type="button" role="menuitem" class="mpmvp-row-menu-item mpmvp-row-menu-item--danger" onclick="window.anularVentaAdminMpMvp('${esc(v.id)}', '${esc(v.nro_comprobante)}')">Anular venta</button>`
                        : ''}
                    </div>
                  </div>
                </div>
              </td>
            </tr>
          `;
        }).join('');

    panel.innerHTML = `
      <div class="mpmvp-card">
        <div class="mpmvp-toolbar">
          <div class="mpmvp-filters" style="flex:1;">
            <input type="text" id="inpMpMvpFiltroVenQ" value="${esc(state.filtroVentas.q)}" aria-label="Buscar por comprobante, OC, DNI o liquidación" placeholder="Buscar comprobante, N° OC, DNI, LIQ..." onkeydown="if(event.key==='Enter'){window.aplicarFiltrosVentasMpMvp();}" />
            <select id="selMpMvpFiltroVenFedem" aria-label="Filtrar por estado Fedem-Vikingo" onchange="window.aplicarFiltrosVentasMpMvp()">
              <option value="TODOS" ${state.filtroVentas.estado_fedem === 'TODOS' ? 'selected' : ''}>Fedem-Vikingo: Todos</option>
              <option value="PENDIENTE" ${state.filtroVentas.estado_fedem === 'PENDIENTE' ? 'selected' : ''}>Pendiente</option>
              <option value="CARGADO" ${state.filtroVentas.estado_fedem === 'CARGADO' ? 'selected' : ''}>✅ Cargado</option>
              <option value="OBSERVACION" ${state.filtroVentas.estado_fedem === 'OBSERVACION' ? 'selected' : ''}>Observación</option>
            </select>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.aplicarFiltrosVentasMpMvp()">Buscar</button>
            ${hayFiltrosVen ? `<button type="button" class="mpmvp-btn-ghost" onclick="window.limpiarFiltrosVentasMpMvp()">↺ Limpiar</button>` : ''}
          </div>
        </div>

        <details class="ui-accordion mpmvp-adv-filters" ${state.advFiltersVentasOpen || advVenCount > 0 ? 'open' : ''} ontoggle="window._setAdvFilterVentasMpMvp && window._setAdvFilterVentasMpMvp(this.open)">
          <summary>
            🎛️ Filtros avanzados (Comercio, Mes, Estado venta y Sin ticket)
            ${advVenCount > 0 ? `<span class="mpmvp-badge mpmvp-badge--info" style="margin-left:6px;">${advVenCount} activo(s)</span>` : ''}
          </summary>
          <div class="ui-accordion-body">
            <div class="mpmvp-filters">
              <select id="selMpMvpFiltroVenCom" aria-label="Filtrar por comercio" onchange="window.aplicarFiltrosVentasMpMvp()">
                <option value="">Todos los comercios</option>
                ${comOpts}
              </select>
              <input type="month" id="inpMpMvpFiltroVenMes" aria-label="Filtrar por mes" value="${esc(state.filtroVentas.mes)}" onchange="window.aplicarFiltrosVentasMpMvp()" />
              <select id="selMpMvpFiltroVenEstado" aria-label="Filtrar por estado de venta" onchange="window.aplicarFiltrosVentasMpMvp()">
                <option value="TODAS" ${state.filtroVentas.estado === 'TODAS' ? 'selected' : ''}>Estado venta: Todas</option>
                <option value="APROBADA" ${state.filtroVentas.estado === 'APROBADA' ? 'selected' : ''}>Aprobadas</option>
                <option value="PENDIENTE_AUTORIZACION" ${state.filtroVentas.estado === 'PENDIENTE_AUTORIZACION' ? 'selected' : ''}>Pend. autorización</option>
                <option value="ANULADA" ${state.filtroVentas.estado === 'ANULADA' ? 'selected' : ''}>Anuladas</option>
              </select>
              <label class="mpmvp-check-pill">
                <input type="checkbox" id="chkMpMvpFiltroSinFact" ${state.filtroVentas.sin_factura ? 'checked' : ''} onchange="window.aplicarFiltrosVentasMpMvp()" />
                Solo sin ticket
              </label>
            </div>
          </div>
        </details>

        <div style="margin-top:0.85rem;">
          ${esAdminMvp() ? renderFormVentaManual() : ''}
          ${renderFormGestionFedem()}
        </div>

        <div class="mpmvp-table-wrap">
          <table class="mpmvp-table">
            <thead>
              <tr>
                <th>Comprobante / N° OC</th>
                <th>Asociado</th>
                <th>Comercio</th>
                <th>Importe / Cuotas</th>
                <th>Estado / Liquidación</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
    if (typeof global.renderBoxGestionesHijasVentaMpMvp === 'function') {
      global.renderBoxGestionesHijasVentaMpMvp();
    }
  }

  function aplicarFiltrosVentasMpMvp() {
    state.filtroVentas.comercio_id = document.getElementById('selMpMvpFiltroVenCom')?.value || '';
    state.filtroVentas.mes = document.getElementById('inpMpMvpFiltroVenMes')?.value || '';
    state.filtroVentas.estado = document.getElementById('selMpMvpFiltroVenEstado')?.value || 'TODAS';
    state.filtroVentas.estado_fedem = document.getElementById('selMpMvpFiltroVenFedem')?.value || 'TODOS';
    state.filtroVentas.sin_factura = Boolean(document.getElementById('chkMpMvpFiltroSinFact')?.checked);
    state.filtroVentas.q = (document.getElementById('inpMpMvpFiltroVenQ')?.value || '').trim();
    mpMvpRunAction({ key: 'filtro_ventas', busyLabel: 'Buscando...' }, () =>
      cargarVentas().catch((err) => toast(`⚠️ ${err.message}`))
    );
  }

  function limpiarFiltrosVentasMpMvp() {
    state.filtroVentas = { comercio_id: '', mes: '', estado: 'TODAS', estado_fedem: 'TODOS', sin_factura: false, q: '' };
    mpMvpRunAction({ key: 'filtro_ventas', busyLabel: 'Limpiando...' }, () =>
      cargarVentas().catch((err) => toast(`⚠️ ${err.message}`))
    );
  }

  function toggleFormVentaManualMpMvp(force) {
    state.formVentaManualAbierto = typeof force === 'boolean' ? force : !state.formVentaManualAbierto;
    if (state.formVentaManualAbierto) {
      state.editingFedemVenta = null;
      if (typeof global.cerrarGestionesHijasVentaMpMvp === 'function') {
        global.cerrarGestionesHijasVentaMpMvp();
      }
    }
    renderPanelVentas();
  }

  function abrirGestionFedemMpMvp(ventaId) {
    const found = state.ventas.find((x) => x.id === ventaId);
    if (!found) return;
    state.editingFedemVenta = Object.assign({}, found);
    state.formVentaManualAbierto = false;
    renderPanelVentas();
    if (found.estado === 'APROBADA' && typeof global.abrirGestionesHijasVentaMpMvp === 'function') {
      global.abrirGestionesHijasVentaMpMvp(ventaId);
    } else if (typeof global.cerrarGestionesHijasVentaMpMvp === 'function') {
      global.cerrarGestionesHijasVentaMpMvp();
    }
    const panel = document.getElementById('mpMvpPanel_ventas');
    const card = panel ? panel.querySelector('.mpmvp-detail-card') : null;
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function cerrarGestionFedemMpMvp() {
    state.editingFedemVenta = null;
    if (typeof global.cerrarGestionesHijasVentaMpMvp === 'function') {
      global.cerrarGestionesHijasVentaMpMvp();
    }
    renderPanelVentas();
  }

  async function guardarGestionFedemMpMvp(ev) {
    ev.preventDefault();
    const v = state.editingFedemVenta;
    if (!v || !v.id) return;
    const chkAuto = document.getElementById('chkMpMvpFedemAutoLiq');
    const payload = {
      estado_fedem: document.getElementById('selMpMvpFedemEstado')?.value || 'PENDIENTE',
      nro_orden_compra: (document.getElementById('inpMpMvpFedemNroOc')?.value || '').trim(),
      comentario_fedem: (document.getElementById('inpMpMvpFedemComentario')?.value || '').trim(),
      auto_liquidar: esAdminMvp() ? (chkAuto ? Boolean(chkAuto.checked) : true) : false,
    };
    try {
      const res = await apiMvp(`/admin/ventas/${encodeURIComponent(v.id)}/gestion`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      if (res && res.liquidacion_auto && res.liquidacion_auto.nro_liquidacion) {
        toast(`✅ ${v.nro_comprobante} guardada e incorporada automáticamente a ${res.liquidacion_auto.nro_liquidacion} (Emitida).`);
      } else {
        toast(`✅ Gestión actualizada para ${v.nro_comprobante}.`);
      }
      state.editingFedemVenta = null;
      if (typeof global.cerrarGestionesHijasVentaMpMvp === 'function') {
        global.cerrarGestionesHijasVentaMpMvp();
      }
      await Promise.all([cargarVentas(), cargarLiquidaciones(), cargarResumen(), cargarCuentasCorrientes()]);
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function liquidarVentaIndividualMpMvp(ventaId, nro) {
    try {
      const res = await apiMvp(`/admin/ventas/${encodeURIComponent(ventaId)}/liquidar`, {
        method: 'POST',
      });
      toast(`✅ Venta ${nro || ''} incorporada a ${res.nro_liquidacion || 'liquidación'} (${res.estado || 'EMITIDA'}).`);
      await Promise.all([cargarVentas(), cargarLiquidaciones(), cargarResumen()]);
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function irADetalleLiquidacionMpMvp(liqId) {
    if (!esAdminMvp() || !liqId) return;
    cambiarSubtabMpMvp('liquidaciones');
    await abrirDetalleLiquidacionMpMvp(liqId);
  }

  async function guardarVentaManualMpMvp(ev) {
    ev.preventDefault();
    const payload = {
      dni: (document.getElementById('inpMpMvpVmDni')?.value || '').trim(),
      comercio_id: document.getElementById('selMpMvpVmComercio')?.value || '',
      monto: Number(document.getElementById('inpMpMvpVmMonto')?.value || 0),
      cuotas: Number(document.getElementById('selMpMvpVmCuotas')?.value || 1),
      estado_inicial: document.getElementById('selMpMvpVmEstado')?.value || 'APROBADA',
      nro_orden_compra: (document.getElementById('inpMpMvpVmNroOc')?.value || '').trim(),
      observaciones: (document.getElementById('inpMpMvpVmObs')?.value || '').trim(),
    };
    try {
      const res = await apiMvp('/admin/ventas/manual', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast(`✅ Venta manual ${res.nro_comprobante || ''} registrada.`);
      state.formVentaManualAbierto = false;
      await Promise.all([cargarVentas(), cargarAsociados(), cargarResumen(), cargarLiquidaciones(), cargarCuentasCorrientes()]);
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function verComprobantePdfMpMvp(ventaId, nro) {
    descargarConAuth(`/ventas/${encodeURIComponent(ventaId)}/comprobante.pdf`, `Comprobante_${nro || ventaId}.pdf`, true);
  }

  function verFacturaVentaMpMvp(ventaId, nombre) {
    descargarConAuth(`/ventas/${encodeURIComponent(ventaId)}/factura`, nombre || 'factura.pdf', true);
  }

  async function autorizarVentaMpMvp(ventaId) {
    if (!window.confirm('¿Autorizar esta venta pendiente? Se descontará el cupo del asociado y se enviará el comprobante PDF por WhatsApp.')) return;
    try {
      await apiMvp(`/admin/ventas/${encodeURIComponent(ventaId)}/autorizar`, { method: 'POST' });
      toast('✅ Venta autorizada y comprobante enviado por WhatsApp.');
      await Promise.all([cargarVentas(), cargarAsociados(), cargarResumen(), cargarLiquidaciones(), cargarCuentasCorrientes()]);
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function anularVentaAdminMpMvp(ventaId, nro) {
    const motivo = window.prompt(`Motivo de anulación para ${nro} (reintegra el cupo al asociado):`, 'Anulación solicitada por Mutual');
    if (motivo === null) return;
    try {
      const res = await apiMvp(`/admin/ventas/${encodeURIComponent(ventaId)}/anular`, {
        method: 'POST',
        body: JSON.stringify({ motivo }),
      });
      if (res?.cuad_reversion?.cancelado_en_cuad) {
        const rev = res.cuad_reversion;
        toast(`✅ Venta ${nro} anulada, cupo reintegrado y orden CUAD Clave ${rev.clave || ''} cancelada${rev.trc_id ? ` (Comp. #${rev.trc_id})` : ''}.`);
      } else {
        toast(`✅ Venta ${nro} anulada y cupo reintegrado.`);
      }
      await Promise.all([cargarVentas(), cargarAsociados(), cargarResumen(), cargarLiquidaciones(), cargarCuentasCorrientes()]);
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function reenviarWhatsappVentaMpMvp(ventaId) {
    try {
      const res = await apiMvp(`/admin/ventas/${encodeURIComponent(ventaId)}/reenviar-whatsapp`, { method: 'POST' });
      if (res.whatsapp_estado === 'ENVIADO') {
        toast('✅ Comprobante PDF reenviado al WhatsApp y Email del asociado.');
      } else {
        toast(`⚠️ Estado WhatsApp: ${res.whatsapp_estado} (${res.whatsapp_detalle || ''})`);
      }
      await cargarVentas();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  // ==========================================================================
  // SUBTAB 4: LIQUIDACIONES A COMERCIOS (DETALLE INLINE + PAGO + COMPROBANTE)
  // ==========================================================================
  function renderDetalleLiquidacion() {
    if (state.liqDetalleLoading) {
      return `
        <div class="mpmvp-detail-card">
          <div class="mpmvp-form-head">
            <h4>Cargando detalle de ventas de la liquidación...</h4>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarDetalleLiquidacionMpMvp()">Cerrar</button>
          </div>
        </div>
      `;
    }
    const det = state.liqDetalle;
    if (!det || !det.liquidacion) return '';
    const l = det.liquidacion;
    const com = l.mp_mvp_comercios || {};
    const ventas = Array.isArray(det.ventas) ? det.ventas : [];
    const pagada = l.estado === 'PAGADA';
    const cbu = (com.cbu_alias || '').trim();

    const ventasRows = ventas.length === 0
      ? `<tr><td colspan="7" class="mpmvp-empty-cell">No hay ventas vinculadas a esta liquidación.</td></tr>`
      : ventas.map((v) => {
          const estFed = v.estado_fedem || 'PENDIENTE';
          const fedCls = estFed === 'CARGADO' ? 'mpmvp-badge--ok' : (estFed === 'OBSERVACION' ? 'mpmvp-badge--danger' : 'mpmvp-badge--warn');
          const fedLbl = estFed === 'CARGADO' ? '✅ Cargado' : (estFed === 'OBSERVACION' ? '⚠️ Observación' : '⏳ Pendiente');
          return `
            <tr>
              <td>
                <div class="mpmvp-cell-main mpmvp-mono">${esc(v.nro_comprobante)}</div>
                ${v.nro_orden_compra ? `<span class="mpmvp-badge mpmvp-badge--indigo" style="margin-top:3px;">OC: ${esc(v.nro_orden_compra)}</span>` : '<div class="mpmvp-cell-sub">Sin N° OC</div>'}
              </td>
              <td><div class="mpmvp-cell-sub">${esc(v.fecha || fmtFechaAr(v.created_at))}</div></td>
              <td>
                <div class="mpmvp-cell-main">${esc(v.asociado_nombre || '—')}</div>
                <div class="mpmvp-cell-sub">DNI ${esc(v.asociado_dni || '—')}</div>
              </td>
              <td>
                <div class="mpmvp-cell-main">${esc(fmtArs(v.monto_liquidable ?? v.monto))}</div>
                ${Number(v.promo_descuento_monto || 0) > 0 || Number(v.promo_reintegro_monto || 0) > 0
                  ? `<div class="mpmvp-cell-sub" style="color:#0f766e;">
                      Orig.: <strong>${esc(fmtArs(v.monto_original ?? v.monto))}</strong>
                      ${Number(v.promo_descuento_monto || 0) > 0 ? ` · Desc. promo: <strong>-${esc(fmtArs(v.promo_descuento_monto))}</strong>` : ''}
                      ${Number(v.promo_reintegro_monto || 0) > 0 ? ` · Reintegro: <strong>${esc(fmtArs(v.promo_reintegro_monto))}</strong>` : ''}
                      ${v.promo_titulo ? ` (${esc(v.promo_titulo)})` : ''}
                    </div>
                    <div class="mpmvp-cell-sub">Pagó asociado: ${esc(fmtArs(v.monto))} · ${esc(v.cuotas)} cuota(s) de ${esc(fmtArs(v.valor_cuota))}</div>`
                  : `<div class="mpmvp-cell-sub">${esc(v.cuotas)} cuota(s) de ${esc(fmtArs(v.valor_cuota))}</div>`}
              </td>
              <td><span class="mpmvp-badge ${fedCls}">${fedLbl}</span></td>
              <td>
                ${v.tiene_factura
                  ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--ok" onclick="window.verFacturaVentaMpMvp('${esc(v.id)}', '${esc(v.factura_comercio_nombre || 'ticket.pdf')}')">Ticket</button>`
                  : '<span class="mpmvp-cell-sub">Sin ticket</span>'}
              </td>
              <td class="mpmvp-actions-cell">
                <div class="mpmvp-action-group">
                  <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.verComprobantePdfMpMvp('${esc(v.id)}', '${esc(v.nro_comprobante)}')">PDF</button>
                  ${!pagada
                    ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" title="Quitar esta venta de la liquidación Emitida (vuelve a Pendiente de liquidar)" onclick="window.quitarVentaDeLiquidacionMpMvp('${esc(l.id)}', '${esc(v.id)}', '${esc(v.nro_comprobante)}')">↩️ Quitar</button>`
                    : ''}
                </div>
              </td>
            </tr>
          `;
        }).join('');

    return `
      <div class="mpmvp-detail-card">
        <div class="mpmvp-form-head" style="flex-wrap:wrap;gap:8px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <h4 style="margin:0;">Detalle de Liquidación · <span class="mpmvp-mono">${esc(l.nro_liquidacion)}</span></h4>
            <span class="mpmvp-badge ${pagada ? 'mpmvp-badge--ok' : 'mpmvp-badge--warn'}">${pagada ? '✅ PAGADA' : '⏳ EMITIDA'}</span>
            ${l.tiene_factura_comercio_pdf
              ? `<span class="mpmvp-badge mpmvp-badge--ok">Factura PDF Comercio cargada</span>`
              : `<span class="mpmvp-badge mpmvp-badge--warn">Pendiente Factura PDF Comercio</span>`}
          </div>
          <div class="mpmvp-action-group">
            ${l.tiene_factura_comercio_pdf
              ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--ok" onclick="window.verFacturaComercioLiqMpMvp('${esc(l.id)}', '${esc(l.factura_comercio_pdf_nombre || 'factura_comercio.pdf')}')">Factura Comercio</button>`
              : ''}
            <button type="button" class="mpmvp-btn-sm ${pagada ? 'mpmvp-btn-sm--muted' : 'mpmvp-btn-sm--ok'}" onclick="window.abrirPagoLiquidacionMpMvp('${esc(l.id)}')">${pagada ? '⚙️ Editar Pago / Comprobante' : '💸 Registrar Pago y Comprobante'}</button>
            ${l.tiene_comprobante_pago
              ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.verComprobantePagoLiqMpMvp('${esc(l.id)}', '${esc(l.comprobante_pago_nombre || 'transferencia.pdf')}')">Ver Transferencia</button>`
              : ''}
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.descargarLiquidacionMpMvp('${esc(l.id)}', '${esc(l.nro_liquidacion)}', 'pdf')">PDF</button>
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.descargarLiquidacionMpMvp('${esc(l.id)}', '${esc(l.nro_liquidacion)}', 'csv')">Excel</button>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarDetalleLiquidacionMpMvp()">Cerrar</button>
          </div>
        </div>

        <div class="mpmvp-stat-strip">
          <div class="mpmvp-stat-box">
            <span>Comercio</span>
            <strong>${esc(com.nombre_fantasia || com.razon_social || '—')}</strong>
            <small class="mpmvp-cell-sub">CUIT ${esc(com.cuit || '—')}</small>
          </div>
          <div class="mpmvp-stat-box">
            <span>CBU / Alias Destino</span>
            <strong class="mpmvp-mono" style="font-size:0.8rem;word-break:break-all;">${esc(cbu || 'Sin CBU/Alias')}</strong>
            ${cbu ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" style="margin-top:4px;min-height:24px;padding:2px 8px;font-size:11px;" onclick="window.copiarTextoMpMvp('${esc(cbu)}', 'CBU/Alias copiado')">Copiar CBU</button>` : ''}
          </div>
          <div class="mpmvp-stat-box">
            <span>Bruto Liquidable (${esc(ventas.length)} ventas)</span>
            <strong>${esc(fmtArs(l.monto_bruto))}</strong>
            <small class="mpmvp-cell-sub">Comisión ${esc(Number(l.comision_pct || 0).toFixed(2))}% (-${esc(fmtArs(l.comision_monto))})${Number(l.total_descuento_promo || 0) > 0 ? ` · Promos: -${esc(fmtArs(l.total_descuento_promo))}` : ''}</small>
          </div>
          <div class="mpmvp-stat-box">
            <span>Neto a Transferir</span>
            <strong style="color:#15803d;">${esc(fmtArs(l.monto_neto))}</strong>
            <small class="mpmvp-cell-sub">${esc(fmtFechaCortaAr(l.periodo_desde))} a ${esc(fmtFechaCortaAr(l.periodo_hasta))}</small>
          </div>
        </div>

        ${(l.referencia_pago || l.observaciones || l.pagada_fecha_ar) ? `
          <div style="display:flex;flex-wrap:wrap;gap:12px;margin-bottom:0.75rem;font-size:0.76rem;color:#334155;">
            ${l.referencia_pago ? `<span><strong>Ref. bancaria:</strong> ${esc(l.referencia_pago)}</span>` : ''}
            ${l.pagada_fecha_ar ? `<span><strong>Pagada el:</strong> ${esc(l.pagada_fecha_ar)}</span>` : ''}
            ${l.observaciones ? `<span><strong>Obs.:</strong> ${esc(l.observaciones)}</span>` : ''}
          </div>
        ` : ''}

        <div class="mpmvp-table-wrap" style="background:#fff;">
          <table class="mpmvp-table">
            <thead>
              <tr>
                <th>Comprobante / N° OC</th>
                <th>Fecha (AR)</th>
                <th>Asociado</th>
                <th>Importe / Promoción / Cuotas</th>
                <th>Fedem-Vikingo</th>
                <th>Ticket Comercio</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>${ventasRows}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderFormPagoLiquidacion() {
    const l = state.liqPagoActiva;
    if (!l) return '';
    const com = l.mp_mvp_comercios || {};
    const pagada = l.estado === 'PAGADA';
    const cbu = (com.cbu_alias || '').trim();
    return `
      <div class="mpmvp-detail-card" style="border-left-color:#15803d;">
        <div class="mpmvp-form-head">
          <h4>Pago y Comprobante de Transferencia · <span class="mpmvp-mono">${esc(l.nro_liquidacion)}</span> (${esc(com.nombre_fantasia || com.razon_social || '')})</h4>
          <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarPagoLiquidacionMpMvp()">Cerrar</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;margin-bottom:0.75rem;font-size:0.8rem;">
          <span><strong>Neto a transferir:</strong> <span style="color:#15803d;font-weight:800;">${esc(fmtArs(l.monto_neto))}</span></span>
          <span><strong>CBU / Alias:</strong> <span class="mpmvp-mono">${esc(cbu || 'Sin CBU/Alias')}</span></span>
          ${cbu ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" style="min-height:24px;padding:2px 8px;font-size:11px;" onclick="window.copiarTextoMpMvp('${esc(cbu)}', 'CBU/Alias copiado')">Copiar</button>` : ''}
        </div>
        ${l.tiene_factura_comercio_pdf
          ? `<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:0.55rem 0.75rem;border-radius:10px;background:#f0fdf4;border:1px solid #bbf7d0;color:#166534;font-size:0.78rem;margin-bottom:0.75rem;">
               <span>✅ El comercio ya cargó su <strong>Factura PDF</strong> (${esc(l.factura_comercio_pdf_nombre || 'factura.pdf')}). Al registrar el pago se notificará automáticamente al comercio.</span>
               <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--ok" onclick="window.verFacturaComercioLiqMpMvp('${esc(l.id)}', '${esc(l.factura_comercio_pdf_nombre || 'factura_comercio.pdf')}')">Ver Factura PDF</button>
             </div>`
          : `<div style="padding:0.55rem 0.75rem;border-radius:10px;background:#fffbeb;border:1px solid #fde68a;color:#92400e;font-size:0.78rem;margin-bottom:0.75rem;">
               <strong>Atención:</strong> el comercio todavía <strong>no cargó la Factura PDF</strong> por el total de esta liquidación desde su App. Recordale cargarla antes de transferir.
             </div>`}
        <form onsubmit="window.guardarPagoLiquidacionMpMvp(event)" class="mpmvp-form-grid">
          <label class="mpmvp-field">
            <span>Estado de la Liquidación *</span>
            <select id="selMpMvpLiqPagoEstado" required>
              <option value="PAGADA" selected>✅ PAGADA (Transferida al comercio)</option>
              <option value="EMITIDA" ${!pagada ? '' : ''}>EMITIDA (Pendiente de transferencia)</option>
            </select>
          </label>
          <label class="mpmvp-field">
            <span>Referencia Bancaria / N° de Transferencia</span>
            <input type="text" id="inpMpMvpLiqPagoRef" maxlength="120" value="${esc(l.referencia_pago || '')}" placeholder="Ej: TRF-00489122 / COELSA..." />
          </label>
          <label class="mpmvp-field">
            <span>Comprobante de Transferencia (PDF, JPG, PNG, WebP)</span>
            <input type="file" id="inpMpMvpLiqPagoFile" accept="application/pdf,image/png,image/jpeg,image/webp" />
            ${l.tiene_comprobante_pago
              ? `<small class="mpmvp-cell-sub">Actual: <strong>${esc(l.comprobante_pago_nombre || 'comprobante_transferencia')}</strong> · <button type="button" class="mpmvp-link-badge mpmvp-link-badge--emitida" onclick="window.verComprobantePagoLiqMpMvp('${esc(l.id)}', '${esc(l.comprobante_pago_nombre || 'transferencia.pdf')}')">Ver actual</button></small>`
              : '<small class="mpmvp-cell-sub">Adjuntá el comprobante bancario de la Mutual al comercio (hasta 10 MB)</small>'}
          </label>
          <label class="mpmvp-field" style="grid-column:1/-1;">
            <span>Observaciones</span>
            <input type="text" id="inpMpMvpLiqPagoObs" maxlength="300" value="${esc(l.observaciones || '')}" placeholder="Ej: Transferencia realizada desde Banco Macro..." />
          </label>
          <div class="mpmvp-form-actions">
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarPagoLiquidacionMpMvp()">Cancelar</button>
            <button type="submit" class="mp-btn mp-btn-success">Guardar Pago y Comprobante</button>
          </div>
        </form>
      </div>
    `;
  }

  function renderPanelLiquidaciones() {
    const panel = document.getElementById('mpMvpPanel_liquidaciones');
    if (!panel) return;
    if (!state.hasLoadedOnce && state.liquidaciones.length === 0) {
      panel.innerHTML = renderSkeletonPanelHtml('table', 'Cargando liquidaciones...');
      return;
    }

    const hoy = fechaHoyArIso();
    const inicioMes = `${hoy.slice(0, 8)}01`;
    const comOpts = state.comercios.map((c) => `<option value="${esc(c.id)}">${esc(c.nombre_fantasia || c.razon_social)} (${esc(c.cuit)})</option>`).join('');

    const qLow = (state.filtroLiqQ || '').trim().toLowerCase();
    const estFiltro = state.filtroLiqEstado || 'TODAS';
    const filtradas = state.liquidaciones.filter((l) => {
      if (estFiltro !== 'TODAS' && l.estado !== estFiltro) return false;
      if (qLow) {
        const com = l.mp_mvp_comercios || {};
        const hay = `${l.nro_liquidacion || ''} ${com.nombre_fantasia || ''} ${com.razon_social || ''} ${com.cuit || ''} ${l.referencia_pago || ''}`.toLowerCase();
        if (!hay.includes(qLow)) return false;
      }
      return true;
    });

    const rowsHtml = filtradas.length === 0
      ? `<tr><td colspan="7" style="padding:0;">${renderEmptyStateHtml({
          icon: '💸',
          title: 'Sin liquidaciones con este filtro',
          desc: 'Cuando marcás una venta como Cargado en Ventas, se incorpora automáticamente aquí en estado Emitida.',
          ctaLabel: '➕ Nueva Liquidación Manual',
          ctaOnclick: 'window.toggleFormLiqManualMpMvp(true)',
        })}</td></tr>`
      : filtradas.map((l) => {
          const com = l.mp_mvp_comercios || {};
          const pagada = l.estado === 'PAGADA';
          const esActiva = Boolean(state.liqDetalle && state.liqDetalle.liquidacion && state.liqDetalle.liquidacion.id === l.id);
          return `
            <tr style="${esActiva ? 'background:#eff6ff;' : ''}">
              <td>
                <div class="mpmvp-cell-main mpmvp-mono tabular-nums">
                  <button type="button" class="mpmvp-link-badge ${pagada ? 'mpmvp-link-badge--pagada' : 'mpmvp-link-badge--emitida'}" onclick="window.abrirDetalleLiquidacionMpMvp('${esc(l.id)}')">${esc(l.nro_liquidacion)}</button>
                </div>
                <div class="mpmvp-cell-sub tabular-nums">${esc(l.created_fecha_ar || fmtFechaAr(l.created_at))}</div>
              </td>
              <td>
                <div class="mpmvp-cell-main">${esc(com.nombre_fantasia || com.razon_social || '—')}</div>
                <div class="mpmvp-cell-sub tabular-nums">CUIT ${esc(com.cuit || '—')} · ${esc(com.cbu_alias || 'Sin CBU/Alias')}</div>
              </td>
              <td class="tabular-nums">
                <div class="mpmvp-cell-main">${esc(fmtFechaCortaAr(l.periodo_desde))} a ${esc(fmtFechaCortaAr(l.periodo_hasta))}</div>
                <div class="mpmvp-cell-sub">${esc(l.cantidad_ventas || 0)} venta(s)</div>
              </td>
              <td class="tabular-nums">
                <div class="mpmvp-cell-main">${esc(fmtArs(l.monto_bruto))}</div>
                <div class="mpmvp-cell-sub">Comisión ${esc(Number(l.comision_pct || 0).toFixed(2))}% (-${esc(fmtArs(l.comision_monto))})</div>
              </td>
              <td class="tabular-nums"><strong style="font-size:0.9rem;">${esc(fmtArs(l.monto_neto))}</strong></td>
              <td>
                <span class="mpmvp-badge ${pagada ? 'mpmvp-badge--ok' : 'mpmvp-badge--warn'}">${pagada ? '✅ PAGADA' : '⏳ EMITIDA'}</span>
                <div style="margin-top:3px;">
                  ${l.tiene_factura_comercio_pdf
                    ? `<span class="mpmvp-badge mpmvp-badge--ok">Factura PDF OK</span>`
                    : `<span class="mpmvp-badge mpmvp-badge--warn">Sin Factura PDF</span>`}
                </div>
                ${l.referencia_pago ? `<div class="mpmvp-cell-sub tabular-nums">🏦 Ref: ${esc(l.referencia_pago)}</div>` : ''}
                ${l.pagada_fecha_ar ? `<div class="mpmvp-cell-sub tabular-nums">📅 ${esc(l.pagada_fecha_ar)}</div>` : ''}
                ${l.tiene_comprobante_pago ? `<div style="margin-top:3px;"><span class="mpmvp-badge mpmvp-badge--info">Transferencia adjunta</span></div>` : ''}
              </td>
              <td class="mpmvp-actions-cell">
                <div class="mpmvp-action-group">
                  <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.abrirDetalleLiquidacionMpMvp('${esc(l.id)}')">Detalle</button>
                  <button type="button" class="mpmvp-btn-sm ${pagada ? 'mpmvp-btn-sm--muted' : 'mpmvp-btn-sm--ok'}" onclick="window.abrirPagoLiquidacionMpMvp('${esc(l.id)}')">${pagada ? '⚙️ Pago' : '💸 Pagar'}</button>
                  <div class="mpmvp-row-menu">
                    <button type="button" class="mpmvp-row-menu-btn" aria-label="Más acciones para liquidación ${esc(l.nro_liquidacion)}" aria-haspopup="menu" aria-expanded="false" onclick="window.toggleRowMenuMpMvp(this, event)">⋮</button>
                    <div class="mpmvp-row-menu-pop" role="menu">
                      ${l.tiene_factura_comercio_pdf
                        ? `<button type="button" role="menuitem" class="mpmvp-row-menu-item" onclick="window.verFacturaComercioLiqMpMvp('${esc(l.id)}', '${esc(l.factura_comercio_pdf_nombre || 'factura_comercio.pdf')}')">Ver Factura Comercio</button>`
                        : ''}
                      ${l.tiene_comprobante_pago
                        ? `<button type="button" role="menuitem" class="mpmvp-row-menu-item" onclick="window.verComprobantePagoLiqMpMvp('${esc(l.id)}', '${esc(l.comprobante_pago_nombre || 'transferencia.pdf')}')">Ver Transferencia</button>`
                        : ''}
                      <button type="button" role="menuitem" class="mpmvp-row-menu-item" onclick="window.descargarLiquidacionMpMvp('${esc(l.id)}', '${esc(l.nro_liquidacion)}', 'pdf')">Exportar PDF</button>
                      <button type="button" role="menuitem" class="mpmvp-row-menu-item" onclick="window.descargarLiquidacionMpMvp('${esc(l.id)}', '${esc(l.nro_liquidacion)}', 'csv')">Exportar Excel / CSV</button>
                    </div>
                  </div>
                </div>
              </td>
            </tr>
          `;
        }).join('');

    const calloutSyncHtml = state.pendientesCargadasCount > 0
      ? `
        <div class="mpmvp-callout-sync">
          <div>
            <strong>🔄 Tenés ${esc(state.pendientesCargadasCount)} venta(s) marcada(s) como "Cargado" pendientes de liquidación.</strong>
            Podés incorporarlas ahora mismo en un clic (se suman a la liquidación Emitida abierta de cada comercio o crean una nueva).
          </div>
          <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--warn" onclick="window.sincronizarCargadasLiquidacionesMpMvp()">Liquidar ${esc(state.pendientesCargadasCount)} Cargada(s) Ahora</button>
        </div>
      `
      : '';

    const formManualHtml = state.formLiqManualAbierto
      ? `
        <div class="mpmvp-form-card" style="margin-bottom:1rem;">
          <div class="mpmvp-form-head">
            <h4>Generar Liquidación Manual por Período</h4>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.toggleFormLiqManualMpMvp(false)">Cerrar</button>
          </div>
          <p class="mpmvp-help" style="margin-top:0;">
            Recordá que al cambiar una venta a estado <strong>Cargado</strong> en Ventas se liquida automáticamente. Usá este formulario solo si querés agrupar manualmente un período específico.
          </p>
          <form onsubmit="window.generarLiquidacionMpMvp(event)" class="mpmvp-form-grid">
            <label class="mpmvp-field">
              <span>Comercio *</span>
              <select id="selMpMvpLiqComercio" required>
                <option value="">Seleccioná comercio...</option>
                ${comOpts}
              </select>
            </label>
            <label class="mpmvp-field">
              <span>Desde</span>
              <input type="date" id="inpMpMvpLiqDesde" value="${inicioMes}" />
            </label>
            <label class="mpmvp-field">
              <span>Hasta</span>
              <input type="date" id="inpMpMvpLiqHasta" value="${hoy}" />
            </label>
            <label class="mpmvp-field">
              <span>Observaciones</span>
              <input type="text" id="inpMpMvpLiqObs" placeholder="Ej: Liquidación quincenal" />
            </label>
            <div class="mpmvp-form-actions">
              <button type="button" class="mpmvp-btn-ghost" onclick="window.toggleFormLiqManualMpMvp(false)">Cancelar</button>
              <button type="submit" class="mp-btn mp-btn-primary">Agrupar Ventas y Emitir</button>
            </div>
          </form>
        </div>
      `
      : '';

    panel.innerHTML = `
      ${calloutSyncHtml}
      ${renderDetalleLiquidacion()}
      ${renderFormPagoLiquidacion()}

      <div class="mpmvp-card">
        <div class="mpmvp-toolbar">
          <div class="mpmvp-filters" style="flex:1;">
            <select id="selMpMvpFiltroLiqEst" aria-label="Filtrar liquidaciones por estado" onchange="window.aplicarFiltrosLiqMpMvp()">
              <option value="TODAS" ${estFiltro === 'TODAS' ? 'selected' : ''}>Estado: Todas</option>
              <option value="EMITIDA" ${estFiltro === 'EMITIDA' ? 'selected' : ''}>Emitidas (pendientes de pago)</option>
              <option value="PAGADA" ${estFiltro === 'PAGADA' ? 'selected' : ''}>✅ Pagadas</option>
            </select>
            <input type="text" id="inpMpMvpFiltroLiqQ" aria-label="Buscar liquidaciones" value="${esc(state.filtroLiqQ)}" placeholder="Buscar N° liquidación, comercio, CUIT, ref..." onkeydown="if(event.key==='Enter'){window.aplicarFiltrosLiqMpMvp();}" />
            <button type="button" class="mpmvp-btn-ghost" onclick="window.aplicarFiltrosLiqMpMvp()">Buscar</button>
          </div>
        </div>

        ${formManualHtml}

        <div class="mpmvp-table-wrap">
          <table class="mpmvp-table">
            <thead>
              <tr>
                <th>Nro Liquidación</th>
                <th>Comercio / CBU</th>
                <th>Período / Ventas</th>
                <th>Bruto / Comisión</th>
                <th>Neto a Transferir</th>
                <th>Estado / Pago</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function aplicarFiltrosLiqMpMvp() {
    state.filtroLiqEstado = document.getElementById('selMpMvpFiltroLiqEst')?.value || 'TODAS';
    state.filtroLiqQ = (document.getElementById('inpMpMvpFiltroLiqQ')?.value || '').trim();
    renderPanelLiquidaciones();
  }

  function toggleFormLiqManualMpMvp(force) {
    state.formLiqManualAbierto = typeof force === 'boolean' ? force : !state.formLiqManualAbierto;
    renderPanelLiquidaciones();
  }

  async function sincronizarCargadasLiquidacionesMpMvp() {
    return mpMvpRunAction(
      {
        key: 'sync_liq_cargadas',
        busyLabel: 'Liquidando...',
        modalTitle: 'Incorporando ventas a Liquidaciones...',
        modalSub: 'Agrupando ventas en estado "Cargado" por comercio y recalculando netos.',
      },
      async () => {
        try {
          const res = await apiMvp('/admin/liquidaciones/sincronizar-cargadas', { method: 'POST' });
          const n = Number(res.procesadas || 0);
          if (n > 0) {
            toast(`✅ ${n} venta(s) Cargada(s) incorporada(s) a Liquidaciones.`);
          } else {
            toast('ℹ️ No había ventas Cargadas pendientes de liquidar.');
          }
          actualizarVentanaProcesandoMpMvp('Actualizando tablas y resumen...', 85);
          await Promise.all([cargarLiquidaciones(), cargarVentas(), cargarResumen()]);
        } catch (err) {
          toast(`⚠️ ${err.message}`);
        }
      }
    );
  }

  async function abrirDetalleLiquidacionMpMvp(liqId) {
    state.liqDetalleLoading = true;
    state.liqPagoActiva = null;
    renderPanelLiquidaciones();
    setTopbarLoadingMpMvp(true, 'Cargando detalle de liquidación...');
    try {
      const res = await apiMvp(`/admin/liquidaciones/${encodeURIComponent(liqId)}/detalle`);
      state.liqDetalle = res;
    } catch (err) {
      state.liqDetalle = null;
      toast(`⚠️ ${err.message}`);
    } finally {
      state.liqDetalleLoading = false;
      setTopbarLoadingMpMvp(false);
      renderPanelLiquidaciones();
    }
  }

  function cerrarDetalleLiquidacionMpMvp() {
    state.liqDetalle = null;
    renderPanelLiquidaciones();
  }

  async function quitarVentaDeLiquidacionMpMvp(liqId, ventaId, nro) {
    if (!window.confirm(`¿Quitar la venta ${nro || ''} de esta liquidación Emitida? Volverá a figurar como "Sin liquidar" en Ventas.`)) return;
    return mpMvpRunAction(
      { key: `quitar_v_liq_${ventaId}`, busyLabel: 'Quitando...', modalTitle: 'Quitando venta de la liquidación...', modalSub: `Recalculando totales sin el comprobante ${nro || ''}.` },
      async () => {
        try {
          const res = await apiMvp(`/admin/liquidaciones/${encodeURIComponent(liqId)}/ventas/${encodeURIComponent(ventaId)}`, {
            method: 'DELETE',
          });
          toast(res.liquidacion_eliminada
            ? `✅ Venta ${nro || ''} quitada. La liquidación quedó vacía y se eliminó.`
            : `✅ Venta ${nro || ''} quitada y totales recalculados.`);
          if (res.liquidacion_eliminada) {
            state.liqDetalle = null;
          } else {
            await abrirDetalleLiquidacionMpMvp(liqId);
          }
          await Promise.all([cargarLiquidaciones(), cargarVentas(), cargarResumen()]);
        } catch (err) {
          toast(`⚠️ ${err.message}`);
        }
      }
    );
  }

  function abrirPagoLiquidacionMpMvp(liqId) {
    const found = state.liquidaciones.find((x) => x.id === liqId)
      || (state.liqDetalle && state.liqDetalle.liquidacion && state.liqDetalle.liquidacion.id === liqId ? state.liqDetalle.liquidacion : null);
    if (!found) return;
    state.liqPagoActiva = Object.assign({}, found);
    renderPanelLiquidaciones();
  }

  function cerrarPagoLiquidacionMpMvp() {
    state.liqPagoActiva = null;
    renderPanelLiquidaciones();
  }

  async function guardarPagoLiquidacionMpMvp(ev) {
    ev.preventDefault();
    const l = state.liqPagoActiva;
    if (!l || !l.id) return;
    const estado = document.getElementById('selMpMvpLiqPagoEstado')?.value || 'PAGADA';
    const ref = (document.getElementById('inpMpMvpLiqPagoRef')?.value || '').trim();
    const obs = (document.getElementById('inpMpMvpLiqPagoObs')?.value || '').trim();
    const file = document.getElementById('inpMpMvpLiqPagoFile')?.files?.[0] || null;

    const fd = new FormData();
    fd.append('estado', estado);
    fd.append('referencia_pago', ref);
    fd.append('observaciones', obs);
    if (file) fd.append('file', file);

    return mpMvpRunAction(
      {
        key: `pago_liq_${l.id}`,
        ev,
        busyLabel: 'Guardando pago...',
        modalTitle: `Registrando pago de ${l.nro_liquidacion}...`,
        modalSub: file ? 'Subiendo comprobante de transferencia y notificando al comercio...' : 'Actualizando estado de la liquidación...',
      },
      async () => {
        try {
          await apiMvp(`/admin/liquidaciones/${encodeURIComponent(l.id)}/comprobante-pago`, {
            method: 'POST',
            body: fd,
          });
          toast(`✅ Liquidación ${l.nro_liquidacion} actualizada (${estado})${file ? ' con comprobante de transferencia adjunto' : ''}.`);
          state.liqPagoActiva = null;
          actualizarVentanaProcesandoMpMvp('Actualizando panel de liquidaciones...', 85);
          await Promise.all([cargarLiquidaciones(), cargarVentas(), cargarResumen()]);
          if (state.liqDetalle && state.liqDetalle.liquidacion && state.liqDetalle.liquidacion.id === l.id) {
            await abrirDetalleLiquidacionMpMvp(l.id);
          }
        } catch (err) {
          toast(`⚠️ ${err.message}`);
        }
      }
    );
  }

  function verComprobantePagoLiqMpMvp(liqId, nombre) {
    descargarConAuth(`/admin/liquidaciones/${encodeURIComponent(liqId)}/comprobante-pago`, nombre || 'comprobante_transferencia.pdf', true);
  }

  function verFacturaComercioLiqMpMvp(liqId, nombre) {
    descargarConAuth(`/liquidaciones/${encodeURIComponent(liqId)}/factura-comercio`, nombre || 'factura_comercio.pdf', true);
  }

  function copiarTextoMpMvp(texto, msgOk) {
    if (!texto) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(() => toast(`📋 ${msgOk || 'Copiado al portapapeles'}`)).catch(() => {});
    }
  }

  async function generarLiquidacionMpMvp(ev) {
    ev.preventDefault();
    const payload = {
      comercio_id: document.getElementById('selMpMvpLiqComercio')?.value || '',
      periodo_desde: document.getElementById('inpMpMvpLiqDesde')?.value || null,
      periodo_hasta: document.getElementById('inpMpMvpLiqHasta')?.value || null,
      observaciones: (document.getElementById('inpMpMvpLiqObs')?.value || '').trim(),
    };
    return mpMvpRunAction(
      {
        key: 'generar_liq_manual',
        ev,
        busyLabel: 'Emitiendo...',
        modalTitle: 'Emitiendo liquidación del período...',
        modalSub: 'Agrupando ventas aprobadas y calculando comisiones y neto a transferir.',
      },
      async () => {
        try {
          const res = await apiMvp('/admin/liquidaciones', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          toast(`✅ Liquidación ${res.liquidacion?.nro_liquidacion || ''} emitida.`);
          state.formLiqManualAbierto = false;
          await Promise.all([cargarLiquidaciones(), cargarVentas(), cargarResumen()]);
        } catch (err) {
          toast(`⚠️ ${err.message}`);
        }
      }
    );
  }

  function descargarLiquidacionMpMvp(liqId, nro, formato) {
    const ext = formato === 'csv' ? 'csv' : 'pdf';
    descargarConAuth(`/admin/liquidaciones/${encodeURIComponent(liqId)}/export?formato=${ext}`, `${nro || liqId}.${ext}`, formato === 'pdf');
  }

  function marcarLiquidacionPagadaMpMvp(liqId) {
    abrirPagoLiquidacionMpMvp(liqId);
  }

  // ==========================================================================
  // SUBTAB 5: SOLICITUDES DE DISPONIBLES (LISTADO + FICHA DETALLADA)
  // ==========================================================================
  function renderFichaSolicitudAumento() {
    const s = state.solicitudActiva;
    if (!s) return '';
    const destTxt = s.destino === 'USO_LIBRE' ? '💰 Uso Libre' : '🛍️ Comercios y Alianzas';
    return `
      <div class="mpmvp-form-card" style="border-color:#93c5fd;background:#f8fbff;">
        <div class="mpmvp-form-head">
          <h4>🔎 Ficha de Solicitud de Disponible · ${esc(s.asociado_nombre)} (DNI ${esc(s.asociado_dni)})</h4>
          <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarFichaSolicitudAumentoMpMvp()">Cerrar Ficha</button>
        </div>

        <div class="mpmvp-form-grid" style="margin-bottom:0.85rem;">
          <div class="mpmvp-field">
            <span>Límite Global / Cupo Actual</span>
            <strong style="font-size:0.95rem;color:#0f2744;">${esc(fmtArs(s.asociado_cupo_disponible))} disp. / ${esc(fmtArs(s.asociado_limite_total))} tope</strong>
            ${s.asociado_estado_mora === 'ADEUDA_CONSUMOS' ? '<span class="mpmvp-badge mpmvp-badge--danger" style="width:fit-content;margin-top:3px;">Adeuda Consumos</span>' : '<span class="mpmvp-badge mpmvp-badge--ok" style="width:fit-content;margin-top:3px;">Al día</span>'}
          </div>
          <div class="mpmvp-field">
            <span>Destino del Aumento</span>
            <strong>${destTxt}</strong>
            <small class="mpmvp-cell-sub">Monto deseado: ${s.monto_solicitado ? esc(fmtArs(s.monto_solicitado)) : 'A definir por Mutual'}</small>
          </div>
          <div class="mpmvp-field">
            <span>Contacto y Fecha</span>
            <strong>${esc(s.asociado_telefono || 'Sin tel')} · ${esc(s.asociado_email || 'Sin email')}</strong>
            <small class="mpmvp-cell-sub">Enviada: ${esc(s.fecha)}${s.resuelto_por ? ` · Resuelta por ${esc(s.resuelto_por)} (${esc(s.resuelto_fecha)})` : ''}</small>
          </div>
          <div class="mpmvp-field">
            <span>Documentación Adjunta</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${s.tiene_recibo
                ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--ok" onclick="window.verArchivoSolicitudAumentoMpMvp('${esc(s.id)}', 'recibo', '${esc(s.recibo_nombre || 'recibo_sueldo')}')">Ver Recibo de Sueldo</button>`
                : '<span class="mpmvp-badge mpmvp-badge--warn">Sin recibo</span>'}
              ${s.tiene_doc_adicional
                ? `<button type="button" class="mpmvp-btn-sm" onclick="window.verArchivoSolicitudAumentoMpMvp('${esc(s.id)}', 'adicional', '${esc(s.doc_adicional_nombre || 'doc_adicional')}')">Ver Doc. Adicional</button>`
                : ''}
            </div>
          </div>
          ${s.comentarios_asociado ? `
            <div class="mpmvp-field" style="grid-column:1/-1;">
              <span>Comentario del Asociado</span>
              <div style="padding:8px 10px;border-radius:8px;background:#fff;border:1px solid #cbd5e1;font-size:0.84rem;">${esc(s.comentarios_asociado)}</div>
            </div>
          ` : ''}
        </div>

        <div class="mpmvp-form-grid" style="border-top:1px solid #cbd5e1;padding-top:0.85rem;">
          <label class="mpmvp-field">
            <span>Nuevo Límite Global a Asignar ($) (si aprobás)</span>
            <input type="number" step="0.01" min="0" id="inpMpMvpSolNuevoLim" value="${esc(s.nuevo_limite_aprobado ?? s.monto_solicitado ?? s.asociado_limite_total)}" placeholder="Ej: 300000" />
            <small class="mpmvp-cell-sub">Al aprobar, actualiza automáticamente el límite y suma el aumento al disponible.</small>
          </label>
          <label class="mpmvp-field">
            <span>Respuesta visible para el Asociado (App + Campanita)</span>
            <input type="text" id="inpMpMvpSolRespuesta" value="${esc(s.respuesta_asociado || '')}" placeholder="Ej: ¡Aprobado! Ya tenés tu nuevo disponible activo / Necesitamos recibo más nítido..." />
          </label>
          <label class="mpmvp-field" style="grid-column:1/-1;">
            <span>Nota Interna de Gestión (solo analistas)</span>
            <input type="text" id="inpMpMvpSolNotaInt" value="${esc(s.nota_interna || '')}" placeholder="Observaciones internas de análisis crediticio..." />
          </label>
          <label class="mpmvp-check-pill" style="grid-column:1/-1;width:fit-content;">
            <input type="checkbox" id="chkMpMvpSolWa" />
            Enviar aviso también por WhatsApp al resolver
          </label>
          <div class="mpmvp-form-actions" style="flex-wrap:wrap;">
            <button type="button" class="mp-btn mp-btn-success" onclick="window.resolverSolicitudAumentoMpMvp('${esc(s.id)}', 'APROBAR')">✅ Aprobar Aumento</button>
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--warn" style="padding:8px 12px;" onclick="window.resolverSolicitudAumentoMpMvp('${esc(s.id)}', 'MAS_DOCUMENTACION')">Pedir Más Documentación</button>
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" style="padding:8px 12px;" onclick="window.resolverSolicitudAumentoMpMvp('${esc(s.id)}', 'DENEGAR')">Denegar</button>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.resolverSolicitudAumentoMpMvp('${esc(s.id)}', 'NOTA_INTERNA')">Guardar Solo Nota</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderFichaSolicitudLinea() {
    const s = state.solicitudLineaActiva;
    if (!s) return '';
    const respEntries = Object.entries(s.respuestas || {});
    const archivos = Array.isArray(s.archivos) ? s.archivos : [];
    const linObj = state.lineas.find((l) => String(l.id) === String(s.linea_id));
    const cuotasInit = Array.isArray(s.cuotas_aprobadas) && s.cuotas_aprobadas.length
      ? s.cuotas_aprobadas
      : (linObj && Array.isArray(linObj.cuotas_default) && linObj.cuotas_default.length ? linObj.cuotas_default : [1, 2, 3]);
    const limDefault = s.limite_aprobado ?? s.monto_solicitado ?? (linObj ? linObj.limite_sugerido : 200000);

    return `
      <div class="mpmvp-form-card" style="border-color:${esc(s.linea_color_hex || '#135596')};background:#f8fbff;">
        <div class="mpmvp-form-head">
          <h4>Ficha de Solicitud · ${esc(s.linea_nombre)} — ${esc(s.asociado_nombre)} (DNI ${esc(s.asociado_dni)})</h4>
          <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarFichaSolicitudLineaMpMvp()">Cerrar Ficha</button>
        </div>

        <div class="mpmvp-form-grid" style="margin-bottom:0.85rem;">
          <div class="mpmvp-field">
            <span>Línea Solicitada</span>
            <strong style="color:${esc(s.linea_color_hex || '#0f2744')};">${esc(s.linea_nombre)}</strong>
            <small class="mpmvp-cell-sub">${s.tipo_solicitud === 'AUMENTO_LINEA' ? 'Aumento en línea existente' : 'Alta de nueva línea'} · Deseado: ${s.monto_solicitado ? esc(fmtArs(s.monto_solicitado)) : 'A evaluar'}</small>
          </div>
          <div class="mpmvp-field">
            <span>Asociado y Contacto</span>
            <strong>${esc(s.asociado_telefono || 'Sin tel')} · ${esc(s.asociado_email || 'Sin email')}</strong>
            <small class="mpmvp-cell-sub">Enviada: ${esc(s.fecha)} · ${s.asociado_estado_mora === 'ADEUDA_CONSUMOS' ? '⚠️ Adeuda Consumos' : '✅ Al día'}</small>
          </div>
          <div class="mpmvp-field" style="grid-column:1/-1;">
            <span>Documentación Adjunta (${archivos.length})</span>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
              ${archivos.length === 0
                ? '<span class="mpmvp-badge mpmvp-badge--neutral">Sin archivos adjuntos</span>'
                : archivos.map((a) => `
                  <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--ok" onclick="window.verArchivoSolicitudLineaMpMvp('${esc(s.id)}', ${Number(a.idx)}, '${esc(a.nombre || 'adjunto')}')">${esc(a.label || a.nombre)}
                  </button>
                `).join('')}
            </div>
          </div>
          ${respEntries.length > 0 ? `
            <div class="mpmvp-field" style="grid-column:1/-1;">
              <span>Respuestas del Formulario Personalizado</span>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:0.55rem;margin-top:4px;">
                ${respEntries.map(([k, v]) => `
                  <div style="padding:8px 10px;border-radius:8px;background:#fff;border:1px solid #cbd5e1;">
                    <div style="font-size:0.7rem;font-weight:700;color:#64748b;text-transform:uppercase;">${esc(String(k).replace(/_/g, ' '))}</div>
                    <div style="font-size:0.85rem;font-weight:700;color:#0f2744;margin-top:2px;">${esc(v)}</div>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
          ${s.comentarios_asociado ? `
            <div class="mpmvp-field" style="grid-column:1/-1;">
              <span>Comentarios del Asociado</span>
              <div style="padding:8px 10px;border-radius:8px;background:#fff;border:1px solid #cbd5e1;font-size:0.84rem;">${esc(s.comentarios_asociado)}</div>
            </div>
          ` : ''}
        </div>

        <div class="mpmvp-form-grid" style="border-top:1px solid #cbd5e1;padding-top:0.85rem;">
          <label class="mpmvp-field">
            <span>Límite / Disponible a Aprobar en esta Línea ($)</span>
            <input type="number" step="0.01" min="0" id="inpMpMvpSolLinLim" value="${esc(limDefault || 0)}" placeholder="Ej: 250000" />
            <small class="mpmvp-cell-sub">Al aprobar, activa automáticamente la línea en la App del asociado.</small>
          </label>
          <div class="mpmvp-field" style="grid-column:1/-1;">
            <span>Cuotas Habilitadas en la Oferta del Asociado (personalizable)</span>
            <div style="display:flex;gap:0.45rem;flex-wrap:wrap;align-items:center;padding-top:2px;">
              ${[1, 2, 3, 6, 12, 18, 24, 36, 48].map((c) => `
                <label class="mpmvp-check-pill">
                  <input type="checkbox" id="chkMpMvpSolLinCuo_${c}" ${cuotasInit.includes(c) ? 'checked' : ''} /> ${c} ${c === 1 ? 'pago' : 'cuotas'}
                </label>
              `).join('')}
            </div>
          </div>
          <label class="mpmvp-field" style="grid-column:1/-1;">
            <span>Respuesta visible para el Asociado (App + Campanita)</span>
            <input type="text" id="inpMpMvpSolLinResp" value="${esc(s.respuesta_asociado || '')}" placeholder="Ej: ¡Aprobada! Ya tenés tu disponible activo en el carrusel / Necesitamos dorso más nítido..." />
          </label>
          <label class="mpmvp-field" style="grid-column:1/-1;">
            <span>Nota Interna de Gestión (solo analistas)</span>
            <input type="text" id="inpMpMvpSolLinNota" value="${esc(s.nota_interna || '')}" placeholder="Observaciones internas de evaluación..." />
          </label>
          <label class="mpmvp-check-pill" style="grid-column:1/-1;width:fit-content;">
            <input type="checkbox" id="chkMpMvpSolLinWa" />
            Enviar aviso también por WhatsApp al resolver
          </label>
          <div class="mpmvp-form-actions" style="flex-wrap:wrap;">
            <button type="button" class="mp-btn mp-btn-success" onclick="window.resolverSolicitudLineaMpMvp('${esc(s.id)}', 'APROBAR')">✅ Aprobar y Activar Línea</button>
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--warn" style="padding:8px 12px;" onclick="window.resolverSolicitudLineaMpMvp('${esc(s.id)}', 'MAS_DOCUMENTACION')">Pedir Más Documentación</button>
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" style="padding:8px 12px;" onclick="window.resolverSolicitudLineaMpMvp('${esc(s.id)}', 'DENEGAR')">Denegar</button>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.resolverSolicitudLineaMpMvp('${esc(s.id)}', 'NOTA_INTERNA')">Guardar Solo Nota</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderFichaSolicitudAyuda() {
    const s = state.solicitudAyudaActiva;
    if (!s) return '';
    const adjHtml = (s.archivos || []).length === 0
      ? '<p class="mpmvp-cell-sub">Sin archivos adjuntos.</p>'
      : (s.archivos || []).map((a) => `
          <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--ok" onclick="window.verArchivoSolicitudAyudaMpMvp('${esc(s.id)}', '${esc(a.id)}', '${esc(a.nombre || 'documento')}')">${esc(a.label || 'Documento')}: ${esc(a.nombre || 'archivo')}
          </button>
        `).join(' ');
    const histHtml = (s.historial || []).length === 0
      ? ''
      : `<div style="margin-top:0.65rem;padding-top:0.55rem;border-top:1px solid #e2e8f0;">
          <div style="font-size:11px;font-weight:800;color:#475569;margin-bottom:4px;">TIMELINE DE ESTADOS</div>
          ${[...(s.historial || [])].reverse().map((ev) => `
            <div style="font-size:11.5px;margin-bottom:4px;">
              <strong>${esc(ev.fecha)}</strong> · <span style="color:#0f2744;font-weight:700;">${esc(ev.titulo)}</span>
              ${ev.detalle ? `<div style="color:#475569;">${esc(ev.detalle)}</div>` : ''}
            </div>
          `).join('')}
        </div>`;

    return `
      <div class="mpmvp-form-card" style="margin-bottom:1rem;border-color:#93c5fd;background:#f8fafc;">
        <div class="mpmvp-form-head">
          <h4>Ficha Solicitud ${esc(s.nro_solicitud)} — ${esc(s.asociado_nombre || 'Asociado')} (DNI ${esc(s.asociado_dni || '-')})</h4>
          <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarFichaSolicitudAyudaMpMvp()">Cerrar</button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:0.6rem;margin-bottom:0.75rem;font-size:12px;">
          <div style="background:#fff;padding:0.6rem;border-radius:8px;border:1px solid #e2e8f0;">
            <div style="color:#64748b;font-size:10.5px;font-weight:700;">ASOCIADO / CONDICIÓN</div>
            <div style="font-weight:800;color:#0f2744;">${esc(s.asociado_condicion_label || 'Sin condición')}</div>
            ${s.asociado_email ? `<div style="color:#475569;font-size:11px;">📧 ${esc(s.asociado_email)}</div>` : ''}
            ${s.asociado_telefono ? `<div style="color:#475569;font-size:11px;">📱 ${esc(s.asociado_telefono)}</div>` : ''}
          </div>
          <div style="background:#fff;padding:0.6rem;border-radius:8px;border:1px solid #e2e8f0;">
            <div style="color:#64748b;font-size:10.5px;font-weight:700;">MOTIVO / ORIGEN</div>
            <div style="font-weight:800;color:#0f2744;">${esc(s.motivo)}</div>
            ${s.tipo_origen === 'PRODUCTO_COMERCIO' ? `<div style="color:#b45309;font-weight:700;margin-top:2px;">🛒 ${esc(s.producto_nombre)} ×${esc(s.producto_cantidad || 1)} (${esc(s.comercio_nombre)})</div>` : ''}
          </div>
          <div style="background:#fff;padding:0.6rem;border-radius:8px;border:1px solid #e2e8f0;">
            <div style="color:#64748b;font-size:10.5px;font-weight:700;">SOLICITADO</div>
            <div style="font-weight:800;color:#0f2744;">${esc(fmtArs(s.monto_solicitado))} · ${esc(s.cuotas_solicitadas)} cuotas</div>
            ${s.ingresos_declarados ? `<div style="color:#475569;">Ingresos decl.: ${esc(fmtArs(s.ingresos_declarados))}</div>` : ''}
            ${s.cbu_alias ? `<div style="color:#475569;">CBU/Alias: ${esc(s.cbu_alias)}</div>` : ''}
          </div>
          <div style="background:#fff;padding:0.6rem;border-radius:8px;border:1px solid #e2e8f0;">
            <div style="color:#64748b;font-size:10.5px;font-weight:700;">ESTADO ACTUAL</div>
            <div style="font-weight:800;color:#135596;">${esc(s.estado_label || s.estado)}</div>
            ${s.decision_asociado ? `<div style="color:${s.decision_asociado === 'ACEPTADA' ? '#15803d' : '#b91c1c'};font-weight:700;">Asociado: ${esc(s.decision_asociado)} ${esc(s.decision_asociado_nota || '')}</div>` : ''}
          </div>
        </div>

        ${s.cuad_alta ? (() => {
          const ca = s.cuad_alta;
          const rev = s.cuad_reversion || null;
          return `
            <div style="margin-bottom:0.75rem;padding:0.75rem;border-radius:10px;border:1px solid ${rev ? '#fecaca' : '#99f6e4'};background:${rev ? '#fef2f2' : '#f0fdfa'};font-size:12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
                <strong style="color:${rev ? '#991b1b' : '#115e59'};">
                  ${rev ? '↩️ Alta CUAD Revertida' : '✅ Alta CUAD Confirmada Automáticamente'}
                </strong>
                <span style="font-weight:800;color:#0f2744;">
                  Comprobante #${esc(ca.trc_id || '-')} · Clave ${esc(ca.clave || '-')}
                </span>
              </div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:6px;color:#334155;font-size:11.5px;">
                <div><strong>A entregar (depósito):</strong> ${esc(fmtArs(ca.monto_a_entregar || s.propuesta_neto || s.monto_solicitado))}</div>
                <div><strong>Plan:</strong> ${esc(ca.cuotas || s.propuesta_cuotas)} cuotas de ${esc(fmtArs(ca.importe_cuota || s.propuesta_valor_cuota))}</div>
                <div><strong>Capital QUAD:</strong> ${esc(fmtArs(ca.capital_quad || 0))}</div>
                <div><strong>TNA CUAD:</strong> ${esc(ca.tna_cuad != null ? `${ca.tna_cuad}%` : '-')} · Sellado/Gastos: $0</div>
                <div><strong>Período inicio:</strong> ${esc(ca.periodo_desc || ca.fecha_inicio || '-')}</div>
                <div><strong>Total a pagar:</strong> ${esc(fmtArs(ca.total_a_pagar || s.propuesta_monto || 0))}</div>
              </div>
              ${rev ? `
                <div style="margin-top:6px;padding-top:6px;border-top:1px solid #fecaca;color:#991b1b;font-size:11.5px;">
                  <strong>Revertida por ${esc(rev.operador || 'Analista')} (${esc(rev.revertido_en || '')}):</strong> ${esc(rev.motivo || '')}
                  ${rev.trc_id ? ` · Comp. cancelación CUAD #${esc(rev.trc_id)}` : ''}
                </div>
              ` : `
                <details style="margin-top:8px;padding-top:6px;border-top:1px solid #99f6e4;">
                  <summary style="cursor:pointer;font-weight:800;color:#b91c1c;font-size:11.5px;">↩️ Revertir Ayuda Económica y anular orden en CUAD</summary>
                  <div style="margin-top:8px;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;align-items:end;">
                    <label class="mpmvp-field">
                      <span>Estado luego de revertir</span>
                      <select id="selMpMvpRevCuadEst">
                        <option value="DENEGADA">Anulada / No aprobada</option>
                        <option value="EN_ANALISIS">Volver a En proceso de análisis (para modificar)</option>
                      </select>
                    </label>
                    <label class="mpmvp-field" style="grid-column:span 2;">
                      <span>Motivo de la reversión (visible para el asociado por Push y Email) *</span>
                      <input type="text" id="inpMpMvpRevCuadMotivo" placeholder="Ej: Se ajustaron las condiciones a pedido del asociado / error en CBU..." />
                    </label>
                    <label style="display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;color:#0f2744;">
                      <input type="checkbox" id="chkMpMvpRevCuadCancelar" checked />
                      Cancelar cuotas de Clave ${esc(ca.clave || '')} en CUAD
                    </label>
                    <div style="text-align:right;">
                      <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.revertirSolicitudAyudaCuadMpMvp('${esc(s.id)}')">
                        ↩️ Confirmar Reversión y Notificar
                      </button>
                    </div>
                  </div>
                </details>
              `}
            </div>
          `;
        })() : ''}

        ${s.comentarios_asociado ? `<p style="font-size:12px;margin:0 0 0.6rem;color:#334155;"><strong>Detalle / Comentario del asociado:</strong> ${esc(s.comentarios_asociado)}</p>` : ''}
        <div style="margin-bottom:0.75rem;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
          <strong style="font-size:11.5px;color:#0f2744;">Adjuntos (Recibos / Docs):</strong> ${adjHtml}
        </div>

        <form onsubmit="window.guardarGestionSolicitudAyudaMpMvp(event, '${esc(s.id)}')" style="border-top:1px solid #cbd5e1;padding-top:0.75rem;">
          <div class="mpmvp-form-grid">
            <label class="mpmvp-field">
              <span>Acción / Nuevo Estado (notifica por Push + Email + WA) *</span>
              <select id="selMpMvpAyudaEst">
                <option value="EN_ANALISIS" ${s.estado === 'EN_ANALISIS' || s.estado === 'RECIBIDA' ? 'selected' : ''}>En proceso de análisis</option>
                <option value="MAS_DOCUMENTACION" ${s.estado === 'MAS_DOCUMENTACION' ? 'selected' : ''}>Aprobado · Pendiente doc. adicional / validación de identidad</option>
                <option value="PROPUESTA_ENVIADA" ${s.estado === 'PROPUESTA_ENVIADA' ? 'selected' : ''}>Enviar Propuesta al Asociado (Aceptar / Declinar)</option>
                <option value="ACEPTADA" ${s.estado === 'ACEPTADA' ? 'selected' : ''}>Aprobado · Pendiente de depósito</option>
                <option value="DESEMBOLSADA" ${s.estado === 'DESEMBOLSADA' ? 'selected' : ''}>✅ Aprobado y depositado (pasa a Ayudas Vigentes)</option>
                <option value="DENEGADA" ${s.estado === 'DENEGADA' ? 'selected' : ''}>No aprobada / Denegada</option>
              </select>
            </label>
            <label class="mpmvp-field">
              <span>Total a Pagar / Monto Propuesta ($)</span>
              <input type="number" step="0.01" id="inpMpMvpAyudaMonto" value="${esc(s.propuesta_monto ?? s.monto_solicitado ?? '')}" />
            </label>
            <label class="mpmvp-field">
              <span>Cuotas Propuesta</span>
              <input type="number" min="1" max="120" id="inpMpMvpAyudaCuotas" value="${esc(s.propuesta_cuotas ?? s.cuotas_solicitadas ?? 12)}" />
            </label>
            <label class="mpmvp-field">
              <span>Valor de Cuota ($)</span>
              <input type="number" step="0.01" id="inpMpMvpAyudaValCuota" value="${esc(s.propuesta_valor_cuota ?? '')}" placeholder="Calcula auto si vacío" />
            </label>
            <label class="mpmvp-field">
              <span>Monto a Depositar / Neto ($) (opc.)</span>
              <input type="number" step="0.01" id="inpMpMvpAyudaNeto" value="${esc(s.propuesta_neto ?? '')}" />
            </label>
            <label class="mpmvp-field">
              <span>TNA % (opc.)</span>
              <input type="number" step="0.01" id="inpMpMvpAyudaTna" value="${esc(s.propuesta_tna ?? '')}" />
            </label>
            <label class="mpmvp-field" style="grid-column:1/-1;">
              <span>Mensaje / Resultado visible para el Asociado (se envía por Push y Email)</span>
              <textarea rows="2" id="inpMpMvpAyudaResp" placeholder="Ej: Evaluamos tu solicitud y actualizamos las condiciones...">${esc(s.respuesta_analista || '')}</textarea>
            </label>
            <label class="mpmvp-field" style="grid-column:1/-1;">
              <span>Detalle de condiciones de la propuesta (visible para el asociado)</span>
              <input type="text" id="inpMpMvpAyudaDet" value="${esc(s.propuesta_detalle || '')}" placeholder="Ej: Descuento por recibo de haberes, primera cuota a los 30 días." />
            </label>
            <label class="mpmvp-field" style="grid-column:1/-1;">
              <span>Nota interna (solo equipo Mutual)</span>
              <input type="text" id="inpMpMvpAyudaNotaInt" value="${esc(s.nota_interna || '')}" />
            </label>
          </div>
          <div class="mpmvp-form-actions">
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarFichaSolicitudAyudaMpMvp()">Cancelar</button>
            <button type="submit" class="mp-btn mp-btn-primary">Guardar / Modificar y Notificar (Push + Email)</button>
          </div>
        </form>
        ${histHtml}
      </div>
    `;
  }

  function renderPanelSolicitudes() {
    const panel = document.getElementById('mpMvpPanel_solicitudes');
    if (!panel) return;

    const sub = state.solicitudesSubtab || 'aumento';
    const subNavHtml = `
      <div class="mpmvp-push-subtabs" style="margin-bottom:0.85rem;">
        <button type="button" class="mpmvp-push-subtab ${sub === 'aumento' ? 'active' : ''}" onclick="window.cambiarSolicitudesSubtabMpMvp('aumento')">Aumentos de Disponible ${state.solicitudesPendientes > 0 ? `<span class="mpmvp-badge mpmvp-badge--warn" style="margin-left:4px;">${esc(state.solicitudesPendientes)}</span>` : ''}
        </button>
        <button type="button" class="mpmvp-push-subtab ${sub === 'lineas' ? 'active' : ''}" onclick="window.cambiarSolicitudesSubtabMpMvp('lineas')">Solicitudes de Líneas de Ayuda ${state.solicitudesLineaPendientes > 0 ? `<span class="mpmvp-badge mpmvp-badge--warn" style="margin-left:4px;">${esc(state.solicitudesLineaPendientes)}</span>` : ''}
        </button>
        <button type="button" class="mpmvp-push-subtab ${sub === 'ayudas' ? 'active' : ''}" onclick="window.cambiarSolicitudesSubtabMpMvp('ayudas')">Ayudas Económicas (Análisis) ${state.solicitudesAyudaPendientes > 0 ? `<span class="mpmvp-badge mpmvp-badge--warn" style="margin-left:4px;">${esc(state.solicitudesAyudaPendientes)}</span>` : ''}
        </button>
        <button type="button" class="mpmvp-push-subtab ${sub === 'legales' ? 'active' : ''}" onclick="window.cambiarSolicitudesSubtabMpMvp('legales')">Notas y Revocaciones ${state.gestionesLegalesPendientes > 0 ? `<span class="mpmvp-badge mpmvp-badge--danger" style="margin-left:4px;">${esc(state.gestionesLegalesPendientes)}</span>` : ''}
        </button>
      </div>
    `;

    if (sub === 'legales') {
      const kpis = state.gestionesLegalesKpis || {
        total: state.gestionesLegales.length,
        notas_consejo_pendientes: 0,
        proximas_o_vencidas_20d: 0,
        restituciones_tesoreria_pendientes: 0,
      };
      const rowsLegHtml = state.gestionesLegales.length === 0
        ? `<tr><td colspan="6" class="mpmvp-empty-cell">No hay notas al Consejo Directivo ni revocaciones/bajas con el filtro actual.</td></tr>`
        : state.gestionesLegales.map((tr) => {
            const esNota = tr.tipo_acceso === 'ACCESO_1_NOTA_CONSEJO';
            const sla = String(tr.sla_estado || 'EN_PLAZO').toUpperCase();
            let slaBadge = '';
            if (tr.requiere_restitucion_tesoreria && tr.estado !== 'RESUELTO' && tr.estado !== 'CERRADO') {
              const hs = tr.horas_restantes_48h;
              const cls = sla === 'VENCIDO' ? 'mpmvp-badge--danger' : 'mpmvp-badge--warn';
              slaBadge = `<span class="mpmvp-badge ${cls}">Tesorería 48 hs${hs != null ? ` (${hs} hs)` : ''}</span>`;
            } else if (esNota && tr.estado !== 'RESUELTO' && tr.estado !== 'CERRADO') {
              const dr = tr.dias_restantes_20d;
              const cls = sla === 'VENCIDO' ? 'mpmvp-badge--danger' : (sla === 'PROXIMO' ? 'mpmvp-badge--warn' : 'mpmvp-badge--ok');
              const txt = dr != null ? (dr < 0 ? `Vencido (${Math.abs(dr)} d)` : `Quedan ${dr} día(s)`) : '20 días';
              slaBadge = `<span class="mpmvp-badge ${cls}">${esc(txt)}</span>`;
            } else {
              slaBadge = `<span class="mpmvp-badge mpmvp-badge--neutral">✓ En regla</span>`;
            }

            const estBadge = ['RESUELTO', 'CERRADO', 'REVOCADA_ASOCIADO'].includes(tr.estado)
              ? 'mpmvp-badge--ok'
              : (tr.estado === 'RESTITUCION_PENDIENTE' ? 'mpmvp-badge--danger' : 'mpmvp-badge--warn');

            return `
              <tr>
                <td>
                  <div class="mpmvp-cell-main mpmvp-mono">${esc(tr.codigo)}</div>
                  <div class="mpmvp-cell-sub">${esc(tr.fecha_recepcion_ar || '')} hs</div>
                </td>
                <td>
                  <span class="mpmvp-badge ${esNota ? 'mpmvp-badge--indigo' : 'mpmvp-badge--warn'}">
                    ${esNota ? '📜 Consejo Directivo (Art. 8º inc. f)' : '↩️ Revocación / Baja (10 días)'}
                  </span>
                  <div class="mpmvp-cell-sub" style="margin-top:3px;">
                    ${esc(tr.servicio_mutual_label || tr.gestion_descripcion || tr.tipo_solicitud_label || '')}
                  </div>
                </td>
                <td>
                  <div class="mpmvp-cell-main">${esc(tr.apellido_nombre || 'Asociado')}</div>
                  <div class="mpmvp-cell-sub">DNI / Nº Asoc. ${esc(tr.dni || '-')} · ${esc(tr.email || '-')}</div>
                </td>
                <td>
                  ${slaBadge}
                  ${tr.fecha_limite_20d_ar ? `<div class="mpmvp-cell-sub">Vence: ${esc(tr.fecha_limite_20d_ar)}</div>` : ''}
                  ${tr.requiere_reversion_cuad ? `<div class="mpmvp-cell-sub" style="color:#b91c1c;font-weight:700;">Revisar reversión CUAD</div>` : ''}
                </td>
                <td>
                  <span class="mpmvp-badge ${estBadge}">${esc(String(tr.estado || '').replace(/_/g, ' '))}</span>
                  ${tr.acta_consejo ? `<div class="mpmvp-cell-sub">Acta: ${esc(tr.acta_consejo)}</div>` : ''}
                </td>
                <td class="mpmvp-actions-cell">
                  <div class="mpmvp-action-group">
                    <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.abrirFichaLegalMpMvp('${esc(tr.codigo)}')">Gestionar</button>
                    <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.descargarConstanciaLegalAdminMpMvp('${esc(tr.codigo)}')" title="Descargar Constancia Oficial PDF">PDF</button>
                  </div>
                </td>
              </tr>
            `;
          }).join('');

      const act = state.gestionLegalActiva;
      const modalLegalHtml = act ? `
        <div class="mpmvp-card" style="margin-bottom:1rem;border:2px solid #135596;background:#ffffff;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.75rem;">
            <div>
              <div style="font-size:0.75rem;font-weight:800;color:#135596;text-transform:uppercase;">
                ${act.tipo_acceso === 'ACCESO_1_NOTA_CONSEJO' ? 'Acceso 1 · Nota al Consejo Directivo (Secretaría — legales@ammer.com.ar)' : 'Acceso 2 · Revocación / Baja Digital (Arts. 1110-1113 CCyCN)'}
              </div>
              <h3 style="margin:0.15rem 0 0;color:#0f2744;font-size:1.05rem;">Trámite ${esc(act.codigo)}</h3>
              <div style="font-size:0.78rem;color:#64748b;margin-top:2px;">
                Ingresado: <strong>${esc(act.fecha_recepcion_ar || '')} hs</strong>
                ${act.fecha_limite_20d_ar ? ` · Plazo 20 días hasta: <strong>${esc(act.fecha_limite_20d_ar)}</strong>` : ''}
                ${act.requiere_restitucion_tesoreria ? ` · <strong style="color:#b45309;">Tesorería (gerencia@ammer.com.ar): enviar CBU oficial AMMER manualmente (48 hs hábiles)</strong>` : ''}
              </div>
            </div>
            <div style="display:flex;gap:0.4rem;">
              <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.descargarConstanciaLegalAdminMpMvp('${esc(act.codigo)}')">Descargar Constancia PDF</button>
              <button type="button" class="mpmvp-btn-sm" onclick="window.cerrarFichaLegalMpMvp()">Cerrar</button>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0.65rem;background:#faf8f5;border:1px solid #e5dfd3;border-radius:10px;padding:0.75rem;margin-bottom:0.75rem;font-size:0.82rem;">
            <div><strong>Asociado:</strong> ${esc(act.apellido_nombre || '-')}</div>
            <div><strong>DNI / Nº Asociado:</strong> ${esc(act.dni || '-')}</div>
            <div><strong>Email:</strong> ${esc(act.email || '-')}</div>
            <div><strong>Teléfono:</strong> ${esc(act.telefono || '-')}</div>
            <div><strong>Domicilio:</strong> ${esc(act.domicilio || '-')}</div>
            <div><strong>Verificación SHA-256:</strong> <span class="mpmvp-mono" style="font-size:0.72rem;">${esc((act.hash_sha256 || '').slice(0, 24))}...</span></div>
          </div>

          ${act.tipo_acceso === 'ACCESO_1_NOTA_CONSEJO' ? `
            <div style="background:#f8fafc;border:1px solid #cbd5e1;border-left:4px solid #135596;border-radius:8px;padding:0.75rem;margin-bottom:0.75rem;font-size:0.82rem;">
              <div><strong>Servicio Mutual (Art. 2º):</strong> ${esc(act.servicio_mutual_label || '-')} ${act.servicio_mutual_otro ? `— ${esc(act.servicio_mutual_otro)}` : ''}</div>
              <div style="margin-top:3px;"><strong>Encuadre:</strong> ${esc(act.encuadre_label || '-')}</div>
              ${act.codigo_operacion || act.fecha_operacion ? `<div style="margin-top:3px;"><strong>Operación cuestionada:</strong> ${esc(act.codigo_operacion || '-')} (${esc(act.fecha_operacion || '-')})</div>` : ''}
              <div style="margin-top:8px;padding-top:8px;border-top:1px solid #e2e8f0;white-space:pre-wrap;color:#0f172a;"><strong>Exposición literal del asociado:</strong>\n${esc(act.relato || '-')}</div>
            </div>
          ` : `
            <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;padding:0.75rem;margin-bottom:0.75rem;font-size:0.82rem;">
              <div><strong>Tipo:</strong> ${esc(act.tipo_solicitud_label || act.tipo_solicitud || '-')}</div>
              <div style="margin-top:3px;"><strong>Gestión seleccionada:</strong> ${esc(act.gestion_descripcion || '-')}</div>
              ${act.gestion_fecha_ar ? `<div style="margin-top:3px;"><strong>Fecha original:</strong> ${esc(act.gestion_fecha_ar)} hs (${esc(act.dias_transcurridos)} día(s) corridos)</div>` : ''}
              <div style="margin-top:6px;"><strong>Efecto aplicado:</strong> ${esc(act.efecto_descripcion || '-')}</div>
            </div>
          `}

          ${(act.adjuntos && act.adjuntos.length > 0) ? `
            <div style="margin-bottom:0.85rem;">
              <div style="font-size:0.78rem;font-weight:800;color:#0f2744;margin-bottom:0.35rem;">📎 Archivos respaldatorios adjuntados (${act.adjuntos.length}):</div>
              <div style="display:flex;flex-wrap:wrap;gap:0.45rem;">
                ${act.adjuntos.map((a) => `
                  <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.descargarAdjuntoLegalAdminMpMvp('${esc(act.codigo)}', ${Number(a.indice || 1)}, '${esc(a.nombre || 'adjunto')}')">${esc(a.nombre || 'adjunto')}
                  </button>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <form onsubmit="window.guardarResolucionLegalMpMvp(event, '${esc(act.codigo)}')" style="border-top:1px solid #e2e8f0;padding-top:0.85rem;">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0.75rem;margin-bottom:0.75rem;">
              <div>
                <label style="display:block;font-size:0.76rem;font-weight:800;color:#0f2744;margin-bottom:4px;">Estado del trámite *</label>
                <select id="selMpMvpLegalEst" class="mpmvp-input" style="width:100%;">
                  <option value="INGRESADO" ${act.estado === 'INGRESADO' ? 'selected' : ''}>Ingresado — Pendiente Consejo Directivo</option>
                  <option value="EN_ORDEN_DEL_DIA" ${act.estado === 'EN_ORDEN_DEL_DIA' ? 'selected' : ''}>En Orden del Día (Consejo Directivo)</option>
                  <option value="RESTITUCION_PENDIENTE" ${act.estado === 'RESTITUCION_PENDIENTE' ? 'selected' : ''}>Restitución Pendiente (Tesorería · 48 hs)</option>
                  <option value="REVOCADA_ASOCIADO" ${act.estado === 'REVOCADA_ASOCIADO' ? 'selected' : ''}>Revocada por el Asociado</option>
                  <option value="RESUELTO" ${act.estado === 'RESUELTO' ? 'selected' : ''}>Resuelto y Notificado</option>
                  <option value="CERRADO" ${act.estado === 'CERRADO' ? 'selected' : ''}>Cerrado / Archivado</option>
                </select>
              </div>
              <div>
                <label style="display:block;font-size:0.76rem;font-weight:800;color:#0f2744;margin-bottom:4px;">Acta de Consejo / Referencia (opcional)</label>
                <input id="inpMpMvpLegalActa" type="text" class="mpmvp-input" style="width:100%;" value="${esc(act.acta_consejo || '')}" placeholder="Ej: Acta CD Nº 42/2026" />
              </div>
            </div>
            <div style="margin-bottom:0.65rem;">
              <label style="display:block;font-size:0.76rem;font-weight:800;color:#0f2744;margin-bottom:4px;">Resolución / Comunicación fehaciente al asociado (visible en App y Email)</label>
              <textarea id="txtMpMvpLegalResAsoc" class="mpmvp-input" rows="3" style="width:100%;" placeholder="Texto de respuesta o resolución adoptada (Art. 8º inc. d Estatuto)...">${esc(act.resolucion_asociado || '')}</textarea>
            </div>
            <div style="margin-bottom:0.75rem;">
              <label style="display:block;font-size:0.76rem;font-weight:800;color:#475569;margin-bottom:4px;">Observación interna (solo BackOffice Secretaría / Tesorería)</label>
              <input id="inpMpMvpLegalObsInt" type="text" class="mpmvp-input" style="width:100%;" value="${esc(act.observacion_interna || '')}" placeholder="Notas internas de seguimiento..." />
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;">
              <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.8rem;font-weight:700;color:#0f2744;cursor:pointer;">
                <input id="chkMpMvpLegalNotif" type="checkbox" checked />
                Notificar actualización al asociado por Email + Push (Art. 8º inc. d)
              </label>
              <button type="submit" class="mpmvp-btn mpmvp-btn--primary">Guardar Resolución y Actualizar Estado</button>
            </div>
          </form>
        </div>
      ` : '';

      panel.innerHTML = `
        ${subNavHtml}
        <div class="mpmvp-kpi-grid" style="margin-bottom:0.85rem;">
          <div class="mpmvp-kpi-card">
            <div class="mpmvp-kpi-label">Total Trámites Legales</div>
            <div class="mpmvp-kpi-val">${esc(kpis.total || 0)}</div>
          </div>
          <div class="mpmvp-kpi-card">
            <div class="mpmvp-kpi-label">Notas Consejo Pendientes (20d)</div>
            <div class="mpmvp-kpi-val" style="color:#135596;">${esc(kpis.notas_consejo_pendientes || 0)}</div>
          </div>
          <div class="mpmvp-kpi-card">
            <div class="mpmvp-kpi-label">Próximas a Vencer / Vencidas</div>
            <div class="mpmvp-kpi-val" style="color:${Number(kpis.proximas_o_vencidas_20d || 0) > 0 ? '#b91c1c' : '#15803d'};">${esc(kpis.proximas_o_vencidas_20d || 0)}</div>
          </div>
          <div class="mpmvp-kpi-card">
            <div class="mpmvp-kpi-label">Restituciones Tesorería (48 hs)</div>
            <div class="mpmvp-kpi-val" style="color:${Number(kpis.restituciones_tesoreria_pendientes || 0) > 0 ? '#b45309' : '#15803d'};">${esc(kpis.restituciones_tesoreria_pendientes || 0)}</div>
          </div>
        </div>

        ${modalLegalHtml}

        <div class="mpmvp-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.6rem;margin-bottom:0.75rem;">
            <div>
              <h3 style="margin:0;color:#0f2744;font-size:0.98rem;">Notas al Consejo Directivo (Secretaría) y Revocaciones / Bajas (Tesorería)</h3>
              <div style="font-size:0.75rem;color:#64748b;margin-top:2px;">
                Secretaría (Art. 24º inc. b): <strong>legales@ammer.com.ar</strong> · Tesorería (restituciones Art. 1113): <strong>gerencia@ammer.com.ar</strong>
              </div>
            </div>
            <div style="display:flex;gap:0.45rem;flex-wrap:wrap;align-items:center;">
              <select id="selMpMvpFiltroLegTipo" class="mpmvp-input" onchange="window.aplicarFiltroLegalesMpMvp()">
                <option value="TODOS" ${state.filtroLegales.tipo === 'TODOS' ? 'selected' : ''}>Todos los tipos</option>
                <option value="NOTA_CONSEJO" ${state.filtroLegales.tipo === 'NOTA_CONSEJO' ? 'selected' : ''}>Acceso 1 · Notas Consejo Directivo</option>
                <option value="REVOCACION_BAJA" ${state.filtroLegales.tipo === 'REVOCACION_BAJA' ? 'selected' : ''}>Acceso 2 · Revocaciones y Bajas</option>
              </select>
              <select id="selMpMvpFiltroLegEst" class="mpmvp-input" onchange="window.aplicarFiltroLegalesMpMvp()">
                <option value="TODOS" ${state.filtroLegales.estado === 'TODOS' ? 'selected' : ''}>Todos los estados</option>
                <option value="INGRESADO" ${state.filtroLegales.estado === 'INGRESADO' ? 'selected' : ''}>Ingresado</option>
                <option value="EN_ORDEN_DEL_DIA" ${state.filtroLegales.estado === 'EN_ORDEN_DEL_DIA' ? 'selected' : ''}>En Orden del Día</option>
                <option value="RESTITUCION_PENDIENTE" ${state.filtroLegales.estado === 'RESTITUCION_PENDIENTE' ? 'selected' : ''}>Restitución Pendiente (Tesorería)</option>
                <option value="REVOCADA_ASOCIADO" ${state.filtroLegales.estado === 'REVOCADA_ASOCIADO' ? 'selected' : ''}>Revocada por Asociado</option>
                <option value="RESUELTO" ${state.filtroLegales.estado === 'RESUELTO' ? 'selected' : ''}>Resuelto</option>
                <option value="CERRADO" ${state.filtroLegales.estado === 'CERRADO' ? 'selected' : ''}>Cerrado</option>
              </select>
              <input id="inpMpMvpFiltroLegQ" type="text" class="mpmvp-input" style="min-width:170px;" value="${esc(state.filtroLegales.q || '')}" placeholder="Buscar DNI, código..." onkeydown="if(event.key==='Enter'){event.preventDefault();window.aplicarFiltroLegalesMpMvp();}" />
              <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.aplicarFiltroLegalesMpMvp()">Actualizar</button>
            </div>
          </div>

          <div class="mpmvp-table-wrap">
            <table class="mpmvp-table">
              <thead>
                <tr>
                  <th>Trámite / Fecha</th>
                  <th>Tipo / Servicio</th>
                  <th>Asociado</th>
                  <th>Plazo / Alerta</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>${rowsLegHtml}</tbody>
            </table>
          </div>
        </div>
      `;
      return;
    }

    if (sub === 'ayudas') {
      const rowsAyHtml = state.solicitudesAyuda.length === 0
        ? `<tr><td colspan="7" class="mpmvp-empty-cell">No hay solicitudes de Ayudas Económicas con el filtro actual.</td></tr>`
        : state.solicitudesAyuda.map((s) => {
            const estBadge = ['PROPUESTA_ENVIADA', 'ACEPTADA', 'DESEMBOLSADA'].includes(s.estado)
              ? 'mpmvp-badge--ok'
              : (['DENEGADA', 'DECLINADA'].includes(s.estado) ? 'mpmvp-badge--danger' : (s.estado === 'MAS_DOCUMENTACION' ? 'mpmvp-badge--indigo' : 'mpmvp-badge--warn'));
            return `
              <tr>
                <td>
                  <div class="mpmvp-cell-main mpmvp-mono">${esc(s.nro_solicitud)}</div>
                  <div class="mpmvp-cell-sub">${esc(s.fecha)}</div>
                </td>
                <td>
                  <div class="mpmvp-cell-main">${esc(s.asociado_nombre || 'Asociado')}</div>
                  <div class="mpmvp-cell-sub">DNI ${esc(s.asociado_dni || '-')}${s.asociado_condicion_label ? ` · ${esc(s.asociado_condicion_label)}` : ''}</div>
                </td>
                <td>
                  <div class="mpmvp-cell-main">${esc(s.motivo)}</div>
                  ${s.tipo_origen === 'PRODUCTO_COMERCIO'
                    ? `<span class="mpmvp-badge mpmvp-badge--warn">🛒 ${esc(s.producto_nombre)} · ${esc(s.comercio_nombre)}</span>`
                    : `<span class="mpmvp-badge mpmvp-badge--neutral">General</span>`}
                </td>
                <td>
                  <div class="mpmvp-cell-main">${esc(fmtArs(s.monto_solicitado))}</div>
                  <div class="mpmvp-cell-sub">${esc(s.cuotas_solicitadas)} cuotas</div>
                </td>
                <td>
                  ${s.propuesta_monto
                    ? `<div class="mpmvp-cell-main" style="color:#15803d;">${esc(fmtArs(s.propuesta_neto || s.propuesta_monto))}</div><div class="mpmvp-cell-sub">${esc(s.propuesta_cuotas)} × ${esc(fmtArs(s.propuesta_valor_cuota || 0))}</div>`
                    : `<span class="mpmvp-cell-sub">Sin propuesta aún</span>`}
                </td>
                <td>
                  <span class="mpmvp-badge ${estBadge}">${esc(s.estado_label || s.estado)}</span>
                  ${s.decision_asociado ? `<div class="mpmvp-cell-sub">👤 ${esc(s.decision_asociado)}</div>` : ''}
                </td>
                <td class="mpmvp-actions-cell">
                  <div class="mpmvp-action-group">
                    <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.abrirFichaSolicitudAyudaMpMvp('${esc(s.id)}')">Analizar / Propuesta</button>
                    ${tienePermisoMvp() && ['PROPUESTA_ENVIADA', 'ACEPTADA', 'DESEMBOLSADA'].includes(s.estado)
                      ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.abrirAltaCuadDesdeAyudaMpMvp('${esc(s.id)}')" title="Dar de Alta esta Ayuda Económica pre-llenada en Sistema CUAD">Alta CUAD</button>`
                      : ''}
                  </div>
                </td>
              </tr>
            `;
          }).join('');

      panel.innerHTML = `
        <div class="mpmvp-card">
          ${subNavHtml}
          <div class="mpmvp-toolbar">
            <div class="mpmvp-filters">
              <select id="selMpMvpFiltroSolAyEst" onchange="window.aplicarFiltroSolicitudesAyudaMpMvp()">
                <option value="TODAS" ${state.filtroSolAyuda.estado === 'TODAS' ? 'selected' : ''}>Todos los estados</option>
                <option value="EN_ANALISIS" ${state.filtroSolAyuda.estado === 'EN_ANALISIS' ? 'selected' : ''}>En proceso de análisis</option>
                <option value="MAS_DOCUMENTACION" ${state.filtroSolAyuda.estado === 'MAS_DOCUMENTACION' ? 'selected' : ''}>Aprobado · Pend. doc. / validación</option>
                <option value="PROPUESTA_ENVIADA" ${state.filtroSolAyuda.estado === 'PROPUESTA_ENVIADA' ? 'selected' : ''}>Propuesta Enviada</option>
                <option value="ACEPTADA" ${state.filtroSolAyuda.estado === 'ACEPTADA' ? 'selected' : ''}>Pendiente de depósito</option>
                <option value="DESEMBOLSADA" ${state.filtroSolAyuda.estado === 'DESEMBOLSADA' ? 'selected' : ''}>Aprobado y depositado</option>
                <option value="DECLINADA" ${state.filtroSolAyuda.estado === 'DECLINADA' ? 'selected' : ''}>Declinadas</option>
                <option value="DENEGADA" ${state.filtroSolAyuda.estado === 'DENEGADA' ? 'selected' : ''}>Denegadas</option>
              </select>
              <select id="selMpMvpFiltroSolAyOrig" onchange="window.aplicarFiltroSolicitudesAyudaMpMvp()">
                <option value="TODOS" ${state.filtroSolAyuda.tipo_origen === 'TODOS' ? 'selected' : ''}>Todos los orígenes</option>
                <option value="GENERAL" ${state.filtroSolAyuda.tipo_origen === 'GENERAL' ? 'selected' : ''}>Ayudas Generales</option>
                <option value="PRODUCTO_COMERCIO" ${state.filtroSolAyuda.tipo_origen === 'PRODUCTO_COMERCIO' ? 'selected' : ''}>Productos de Comercio</option>
              </select>
              <button type="button" class="mpmvp-btn-ghost" onclick="window.aplicarFiltroSolicitudesAyudaMpMvp()">Actualizar</button>
            </div>
          </div>
          ${renderFichaSolicitudAyuda()}
          <div class="mpmvp-table-wrap">
            <table class="mpmvp-table">
              <thead>
                <tr>
                  <th>Nro / Fecha</th>
                  <th>Asociado</th>
                  <th>Motivo / Producto</th>
                  <th>Solicitado</th>
                  <th>Propuesta</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>${rowsAyHtml}</tbody>
            </table>
          </div>
        </div>
      `;
      return;
    }

    if (sub === 'lineas') {
      const lineasOpts = (state.lineas || [])
        .map((l) => `<option value="${esc(l.id)}" ${state.filtroSolLinea.linea_id === l.id ? 'selected' : ''}>${esc(l.nombre)}</option>`)
        .join('');
      const rowsLinHtml = state.solicitudesLinea.length === 0
        ? `<tr><td colspan="7" class="mpmvp-empty-cell">No hay solicitudes de líneas de ayuda con el filtro actual.</td></tr>`
        : state.solicitudesLinea.map((s) => {
            const estBadge = s.estado === 'APROBADA'
              ? 'mpmvp-badge--ok'
              : (s.estado === 'DENEGADA' ? 'mpmvp-badge--danger' : (s.estado === 'MAS_DOCUMENTACION' ? 'mpmvp-badge--indigo' : 'mpmvp-badge--warn'));
            const estLbl = s.estado === 'EN_ANALISIS'
              ? '🔍 En Análisis'
              : (s.estado === 'MAS_DOCUMENTACION' ? '📎 Pide Doc.' : (s.estado === 'APROBADA' ? '✅ Aprobada' : '⛔ Denegada'));
            const cantAdj = Array.isArray(s.archivos) ? s.archivos.length : 0;
            const cantResp = Object.keys(s.respuestas || {}).length;
            return `
              <tr>
                <td><div class="mpmvp-cell-sub">${esc(s.fecha)}</div></td>
                <td>
                  <div class="mpmvp-cell-main">${esc(s.asociado_nombre)}</div>
                  <div class="mpmvp-cell-sub">DNI ${esc(s.asociado_dni)}</div>
                </td>
                <td>
                  <span class="mpmvp-badge" style="background:${esc(s.linea_color_hex || '#135596')};color:#fff;">${esc(s.linea_nombre)}</span>
                </td>
                <td>
                  <div class="mpmvp-cell-sub">📎 ${cantAdj} adjunto(s) · 📝 ${cantResp} resp.</div>
                </td>
                <td>
                  <div class="mpmvp-cell-main">${s.monto_solicitado ? esc(fmtArs(s.monto_solicitado)) : 'A evaluar'}</div>
                  ${s.limite_aprobado ? `<div class="mpmvp-cell-sub" style="color:#15803d;font-weight:700;">Aprob.: ${esc(fmtArs(s.limite_aprobado))}</div>` : ''}
                </td>
                <td>
                  <span class="mpmvp-badge ${estBadge}">${estLbl}</span>
                  ${s.resuelto_por ? `<div class="mpmvp-cell-sub">👤 ${esc(s.resuelto_por)}</div>` : ''}
                </td>
                <td class="mpmvp-actions-cell">
                  <div class="mpmvp-action-group">
                    <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.abrirFichaSolicitudLineaMpMvp('${esc(s.id)}')">Abrir Ficha</button>
                  </div>
                </td>
              </tr>
            `;
          }).join('');

      panel.innerHTML = `
        <div class="mpmvp-card">
          ${subNavHtml}
          <div class="mpmvp-toolbar">
            <div class="mpmvp-filters">
              <select id="selMpMvpFiltroSolLinEst" onchange="window.aplicarFiltroSolicitudesLineaMpMvp()">
                <option value="TODAS" ${state.filtroSolLinea.estado === 'TODAS' ? 'selected' : ''}>Todos los estados</option>
                <option value="EN_ANALISIS" ${state.filtroSolLinea.estado === 'EN_ANALISIS' ? 'selected' : ''}>En Análisis</option>
                <option value="MAS_DOCUMENTACION" ${state.filtroSolLinea.estado === 'MAS_DOCUMENTACION' ? 'selected' : ''}>Más Documentación</option>
                <option value="APROBADA" ${state.filtroSolLinea.estado === 'APROBADA' ? 'selected' : ''}>✅ Aprobadas</option>
                <option value="DENEGADA" ${state.filtroSolLinea.estado === 'DENEGADA' ? 'selected' : ''}>Denegadas</option>
              </select>
              <select id="selMpMvpFiltroSolLinId" onchange="window.aplicarFiltroSolicitudesLineaMpMvp()">
                <option value="">Todas las líneas</option>
                ${lineasOpts}
              </select>
              <button type="button" class="mpmvp-btn-ghost" onclick="window.aplicarFiltroSolicitudesLineaMpMvp()">Actualizar</button>
            </div>
            <div class="mpmvp-toolbar-actions">
              <span class="mpmvp-badge mpmvp-badge--warn">Pendientes: ${esc(state.solicitudesLineaPendientes)}</span>
            </div>
          </div>

          ${renderFichaSolicitudLinea()}

          <div class="mpmvp-table-wrap">
            <table class="mpmvp-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Asociado</th>
                  <th>Línea Solicitada</th>
                  <th>Documentación</th>
                  <th>Solicitado / Aprob.</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>${rowsLinHtml}</tbody>
            </table>
          </div>
        </div>
      `;
      return;
    }

    const rowsHtml = state.solicitudesAumento.length === 0
      ? `<tr><td colspan="7" class="mpmvp-empty-cell">No hay solicitudes de aumento de disponible con el filtro actual.</td></tr>`
      : state.solicitudesAumento.map((s) => {
          const estBadge = s.estado === 'APROBADA'
            ? 'mpmvp-badge--ok'
            : (s.estado === 'DENEGADA' ? 'mpmvp-badge--danger' : (s.estado === 'MAS_DOCUMENTACION' ? 'mpmvp-badge--indigo' : 'mpmvp-badge--warn'));
          const estLbl = s.estado === 'EN_ANALISIS'
            ? '🔍 En Análisis'
            : (s.estado === 'MAS_DOCUMENTACION' ? '📎 Pide Doc.' : (s.estado === 'APROBADA' ? '✅ Aprobada' : '⛔ Denegada'));
          return `
            <tr>
              <td><div class="mpmvp-cell-sub">${esc(s.fecha)}</div></td>
              <td>
                <div class="mpmvp-cell-main">${esc(s.asociado_nombre)}</div>
                <div class="mpmvp-cell-sub">DNI ${esc(s.asociado_dni)}</div>
              </td>
              <td>
                <span class="mpmvp-badge mpmvp-badge--neutral">${s.destino === 'USO_LIBRE' ? '💰 Uso Libre' : '🛍️ Comercios/Alianzas'}</span>
              </td>
              <td>
                <div class="mpmvp-cell-main">${esc(fmtArs(s.asociado_limite_total))}</div>
                <div class="mpmvp-cell-sub">Disp.: ${esc(fmtArs(s.asociado_cupo_disponible))}</div>
              </td>
              <td>
                <div class="mpmvp-cell-main">${s.monto_solicitado ? esc(fmtArs(s.monto_solicitado)) : 'A evaluar'}</div>
                ${s.nuevo_limite_aprobado ? `<div class="mpmvp-cell-sub" style="color:#15803d;font-weight:700;">Aprob.: ${esc(fmtArs(s.nuevo_limite_aprobado))}</div>` : ''}
              </td>
              <td>
                <span class="mpmvp-badge ${estBadge}">${estLbl}</span>
                ${s.resuelto_por ? `<div class="mpmvp-cell-sub">👤 ${esc(s.resuelto_por)}</div>` : ''}
              </td>
              <td class="mpmvp-actions-cell">
                <div class="mpmvp-action-group">
                  <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.abrirFichaSolicitudAumentoMpMvp('${esc(s.id)}')">Abrir Ficha</button>
                </div>
              </td>
            </tr>
          `;
        }).join('');

    panel.innerHTML = `
      <div class="mpmvp-card">
        ${subNavHtml}
        <div class="mpmvp-toolbar">
          <div class="mpmvp-filters">
            <select id="selMpMvpFiltroSolEst" onchange="window.aplicarFiltroSolicitudesMpMvp()">
              <option value="TODAS" ${state.filtroSolicitudes === 'TODAS' ? 'selected' : ''}>Todas las solicitudes</option>
              <option value="EN_ANALISIS" ${state.filtroSolicitudes === 'EN_ANALISIS' ? 'selected' : ''}>En Análisis</option>
              <option value="MAS_DOCUMENTACION" ${state.filtroSolicitudes === 'MAS_DOCUMENTACION' ? 'selected' : ''}>Más Documentación</option>
              <option value="APROBADA" ${state.filtroSolicitudes === 'APROBADA' ? 'selected' : ''}>✅ Aprobadas</option>
              <option value="DENEGADA" ${state.filtroSolicitudes === 'DENEGADA' ? 'selected' : ''}>Denegadas</option>
            </select>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.aplicarFiltroSolicitudesMpMvp()">Actualizar</button>
          </div>
          <div class="mpmvp-toolbar-actions">
            <span class="mpmvp-badge mpmvp-badge--warn">Pendientes: ${esc(state.solicitudesPendientes)}</span>
          </div>
        </div>

        ${renderFichaSolicitudAumento()}

        <div class="mpmvp-table-wrap">
          <table class="mpmvp-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Asociado</th>
                <th>Destino</th>
                <th>Límite Actual</th>
                <th>Solicitado / Aprob.</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function cambiarSolicitudesSubtabMpMvp(sub) {
    state.solicitudesSubtab =
      sub === 'lineas'
        ? 'lineas'
        : (sub === 'ayudas'
            ? 'ayudas'
            : (sub === 'legales' ? 'legales' : 'aumento'));
    if (state.solicitudesSubtab === 'ayudas') {
      cargarSolicitudesAyuda().catch((err) => toast(`⚠️ ${err.message}`));
    } else if (state.solicitudesSubtab === 'legales') {
      cargarGestionesLegales().catch((err) => toast(`⚠️ ${err.message}`));
    }
    renderPanelSolicitudes();
  }

  function aplicarFiltroLegalesMpMvp() {
    state.filtroLegales.tipo = document.getElementById('selMpMvpFiltroLegTipo')?.value || 'TODOS';
    state.filtroLegales.estado = document.getElementById('selMpMvpFiltroLegEst')?.value || 'TODOS';
    state.filtroLegales.q = document.getElementById('inpMpMvpFiltroLegQ')?.value || '';
    cargarGestionesLegales().catch((err) => toast(`⚠️ ${err.message}`));
  }

  function abrirFichaLegalMpMvp(codigo) {
    const found = (state.gestionesLegales || []).find((x) => x.codigo === codigo);
    if (!found) return;
    state.gestionLegalActiva = Object.assign({}, found);
    renderPanelSolicitudes();
  }

  function cerrarFichaLegalMpMvp() {
    state.gestionLegalActiva = null;
    renderPanelSolicitudes();
  }

  function descargarConstanciaLegalAdminMpMvp(codigo) {
    descargarConAuth(
      `/admin/gestiones-legales/${encodeURIComponent(codigo)}/constancia.pdf`,
      `Constancia_AMMER_${codigo}.pdf`,
      false
    );
  }

  function descargarAdjuntoLegalAdminMpMvp(codigo, indice, nombre) {
    descargarConAuth(
      `/admin/gestiones-legales/${encodeURIComponent(codigo)}/adjunto/${encodeURIComponent(String(indice))}`,
      nombre || `adjunto_${indice}`,
      true
    );
  }

  async function guardarResolucionLegalMpMvp(ev, codigo) {
    ev.preventDefault();
    const estado = document.getElementById('selMpMvpLegalEst')?.value || 'INGRESADO';
    const acta_consejo = document.getElementById('inpMpMvpLegalActa')?.value?.trim() || '';
    const resolucion_asociado = document.getElementById('txtMpMvpLegalResAsoc')?.value?.trim() || '';
    const observacion_interna = document.getElementById('inpMpMvpLegalObsInt')?.value?.trim() || '';
    const notificar_asociado = Boolean(document.getElementById('chkMpMvpLegalNotif')?.checked);
    try {
      const res = await apiMvp(`/admin/gestiones-legales/${encodeURIComponent(codigo)}/resolver`, {
        method: 'POST',
        body: JSON.stringify({
          estado,
          acta_consejo,
          resolucion_asociado,
          observacion_interna,
          notificar_asociado,
        }),
      });
      toast(
        res.email_notificado
          ? `✅ Trámite ${codigo} actualizado y notificado al asociado por Email + Push.`
          : `✅ Trámite ${codigo} actualizado correctamente.`
      );
      await cargarGestionesLegales();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function aplicarFiltroSolicitudesAyudaMpMvp() {
    state.filtroSolAyuda.estado = document.getElementById('selMpMvpFiltroSolAyEst')?.value || 'TODAS';
    state.filtroSolAyuda.tipo_origen = document.getElementById('selMpMvpFiltroSolAyOrig')?.value || 'TODOS';
    cargarSolicitudesAyuda().catch((err) => toast(`⚠️ ${err.message}`));
  }

  function abrirFichaSolicitudAyudaMpMvp(solId) {
    const found = state.solicitudesAyuda.find((x) => x.id === solId);
    if (!found) return;
    state.solicitudAyudaActiva = Object.assign({}, found);
    renderPanelSolicitudes();
  }

  function cerrarFichaSolicitudAyudaMpMvp() {
    state.solicitudAyudaActiva = null;
    renderPanelSolicitudes();
  }

  function verArchivoSolicitudAyudaMpMvp(solId, archivoId, nombre) {
    descargarConAuth(`/admin/ayudas-economicas/solicitudes/${encodeURIComponent(solId)}/archivos/${encodeURIComponent(archivoId)}`, nombre || 'documento', true);
  }

  async function guardarGestionSolicitudAyudaMpMvp(ev, solId) {
    ev.preventDefault();
    const estado = document.getElementById('selMpMvpAyudaEst')?.value || 'EN_ANALISIS';
    const readNum = (id) => {
      const raw = (document.getElementById(id)?.value || '').trim();
      return raw !== '' ? Number(raw) : undefined;
    };
    const payload = {
      estado,
      respuesta_analista: (document.getElementById('inpMpMvpAyudaResp')?.value || '').trim(),
      nota_interna: (document.getElementById('inpMpMvpAyudaNotaInt')?.value || '').trim(),
      propuesta_monto: readNum('inpMpMvpAyudaMonto'),
      propuesta_cuotas: readNum('inpMpMvpAyudaCuotas'),
      propuesta_valor_cuota: readNum('inpMpMvpAyudaValCuota'),
      propuesta_neto: readNum('inpMpMvpAyudaNeto'),
      propuesta_tna: readNum('inpMpMvpAyudaTna'),
      propuesta_detalle: (document.getElementById('inpMpMvpAyudaDet')?.value || '').trim(),
    };
    try {
      await apiMvp(`/admin/ayudas-economicas/solicitudes/${encodeURIComponent(solId)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      toast('✅ Solicitud de Ayuda Económica actualizada y notificada.');
      await cargarSolicitudesAyuda();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function revertirSolicitudAyudaCuadMpMvp(solId) {
    const motivo = (document.getElementById('inpMpMvpRevCuadMotivo')?.value || '').trim();
    const nuevoEstado = document.getElementById('selMpMvpRevCuadEst')?.value || 'DENEGADA';
    const cancelarEnCuad = Boolean(document.getElementById('chkMpMvpRevCuadCancelar')?.checked);
    if (!motivo) {
      toast('⚠️ Indicá el motivo de la reversión antes de confirmar.');
      return;
    }
    if (!confirm(`¿Confirmás revertir esta Ayuda Económica${cancelarEnCuad ? ' y cancelar la orden en CUAD' : ''} y notificar al asociado?`)) {
      return;
    }
    try {
      const res = await apiMvp(`/admin/ayudas-economicas/solicitudes/${encodeURIComponent(solId)}/revertir-cuad`, {
        method: 'POST',
        body: JSON.stringify({
          nuevo_estado: nuevoEstado,
          motivo,
          cancelar_en_cuad: cancelarEnCuad,
        }),
      });
      const rev = res.reversion || {};
      toast(
        rev.cancelado_en_cuad
          ? `✅ Orden Clave ${rev.clave || ''} revertida en CUAD y asociado notificado.`
          : '✅ Ayuda Económica revertida y asociado notificado.'
      );
      if (res.solicitud) {
        state.solicitudAyudaActiva = res.solicitud;
      }
      await cargarSolicitudesAyuda();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function aplicarFiltroSolicitudesLineaMpMvp() {
    state.filtroSolLinea.estado = document.getElementById('selMpMvpFiltroSolLinEst')?.value || 'TODAS';
    state.filtroSolLinea.linea_id = document.getElementById('selMpMvpFiltroSolLinId')?.value || '';
    cargarSolicitudesLinea().catch((err) => toast(`⚠️ ${err.message}`));
  }

  function abrirFichaSolicitudLineaMpMvp(solId) {
    const found = state.solicitudesLinea.find((x) => x.id === solId);
    if (!found) return;
    state.solicitudLineaActiva = Object.assign({}, found);
    renderPanelSolicitudes();
  }

  function cerrarFichaSolicitudLineaMpMvp() {
    state.solicitudLineaActiva = null;
    renderPanelSolicitudes();
  }

  function verArchivoSolicitudLineaMpMvp(solId, idx, nombre) {
    descargarConAuth(`/admin/solicitudes-linea/${encodeURIComponent(solId)}/archivo/${Number(idx)}`, nombre || 'adjunto', true);
  }

  async function resolverSolicitudLineaMpMvp(solId, accion) {
    const limRaw = (document.getElementById('inpMpMvpSolLinLim')?.value || '').trim();
    const respuesta = (document.getElementById('inpMpMvpSolLinResp')?.value || '').trim();
    const nota = (document.getElementById('inpMpMvpSolLinNota')?.value || '').trim();
    const notifWa = Boolean(document.getElementById('chkMpMvpSolLinWa')?.checked);
    const cuotas = [1, 2, 3, 6, 12, 18, 24, 36, 48].filter((c) => document.getElementById(`chkMpMvpSolLinCuo_${c}`)?.checked);

    const payload = {
      accion,
      respuesta_asociado: respuesta,
      nota_interna: nota,
      notificar_whatsapp: notifWa,
      cuotas_aprobadas: cuotas.length ? cuotas : [1, 2, 3],
    };
    if (accion === 'APROBAR' && limRaw !== '') {
      payload.limite_aprobado = Number(limRaw);
    }

    try {
      await apiMvp(`/admin/solicitudes-linea/${encodeURIComponent(solId)}/resolver`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast(`✅ Solicitud de línea actualizada (${accion}).`);
      state.solicitudLineaActiva = null;
      await Promise.all([cargarSolicitudesLinea(), cargarLineasAyuda(), cargarAsociados()]);
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function aplicarFiltroSolicitudesMpMvp() {
    state.filtroSolicitudes = document.getElementById('selMpMvpFiltroSolEst')?.value || 'TODAS';
    cargarSolicitudesAumento().catch((err) => toast(`⚠️ ${err.message}`));
  }

  function abrirFichaSolicitudAumentoMpMvp(solId) {
    const found = state.solicitudesAumento.find((x) => x.id === solId);
    if (!found) return;
    state.solicitudActiva = Object.assign({}, found);
    renderPanelSolicitudes();
  }

  function cerrarFichaSolicitudAumentoMpMvp() {
    state.solicitudActiva = null;
    renderPanelSolicitudes();
  }

  function verArchivoSolicitudAumentoMpMvp(solId, tipo, nombre) {
    descargarConAuth(`/admin/solicitudes-aumento/${encodeURIComponent(solId)}/archivo?tipo=${encodeURIComponent(tipo || 'recibo')}`, nombre || 'documento', true);
  }

  async function resolverSolicitudAumentoMpMvp(solId, accion) {
    const nuevoLimRaw = (document.getElementById('inpMpMvpSolNuevoLim')?.value || '').trim();
    const respuesta = (document.getElementById('inpMpMvpSolRespuesta')?.value || '').trim();
    const nota = (document.getElementById('inpMpMvpSolNotaInt')?.value || '').trim();
    const notifWa = Boolean(document.getElementById('chkMpMvpSolWa')?.checked);

    const payload = {
      accion,
      respuesta_asociado: respuesta,
      nota_interna: nota,
      notificar_whatsapp: notifWa,
    };
    if (accion === 'APROBAR' && nuevoLimRaw !== '') {
      payload.nuevo_limite_total = Number(nuevoLimRaw);
    }

    try {
      await apiMvp(`/admin/solicitudes-aumento/${encodeURIComponent(solId)}/resolver`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast(`✅ Solicitud actualizada (${accion}).`);
      state.solicitudActiva = null;
      await Promise.all([cargarSolicitudesAumento(), cargarAsociados(), cargarResumen(), cargarNotificaciones()]);
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  // ==========================================================================
  // SUBTAB 6: CENTRO DE COMUNICACIÓN, PUBLICIDAD INTERNA Y CAMPAÑAS WEB PUSH
  // ==========================================================================
  const PUSH_TEMPLATES = {
    promo: {
      categoria: 'PROMO',
      dest_tipo: 'PROMOS',
      titulo: '🎁 ¡Nuevo beneficio disponible hoy!',
      mensaje: 'Aprovechá descuentos exclusivos abonando con QR en los comercios adheridos de Mutual Modelo. Tocá para ver las promos vigentes.',
      cta_preset: 'VER_DESTINO',
      acciones: [{ action: 'ver_promo', title: '🎁 Ver promos', tipo: 'URL', url: '/?tab=promos' }],
    },
    comercio: {
      categoria: 'PROMO',
      dest_tipo: 'COMERCIO',
      titulo: '🏪 ¡Nuevo comercio adherido en Paraná!',
      mensaje: 'Sumamos un nuevo comercio aliado para que uses tu disponible en 1, 2 o 3 cuotas. Tocá para ver su ubicación y descuentos.',
      cta_preset: 'VER_DESTINO',
      acciones: [{ action: 'ver_comercio', title: '🏪 Ver comercio', tipo: 'URL', url: '/?tab=promos' }],
    },
    ayuda: {
      categoria: 'DISPONIBLE',
      dest_tipo: 'AUMENTO',
      titulo: '💰 Ayuda Económica y Aumento de Disponible',
      mensaje: '¿Necesitás ampliar tu disponible o consultar una ayuda económica? Iniciá tu solicitud online desde la app en 1 minuto.',
      cta_preset: 'PERSONALIZADO',
      acciones: [
        { action: 'solicitar_aumento', title: '💳 Solicitar ahora', tipo: 'URL', url: '/?tab=aumento' },
        { action: 'me_interesa', title: '👍 Quiero que me contacten', tipo: 'RESPUESTA', url: '' },
      ],
    },
    invitacion: {
      categoria: 'NOVEDAD',
      dest_tipo: 'INICIO',
      titulo: '🎟️ Invitación exclusiva para asociados',
      mensaje: 'Te invitamos al próximo evento de Mutual Modelo. Confirmá o rechazá tu lugar con un toque desde esta notificación.',
      cta_preset: 'CONFIRMAR_RECHAZAR',
      acciones: [
        { action: 'confirmar', title: '✅ Confirmo asistencia', tipo: 'RESPUESTA', url: '' },
        { action: 'rechazar', title: '❌ No puedo ir', tipo: 'RESPUESTA', url: '' },
      ],
    },
    formulario: {
      categoria: 'NOVEDAD',
      dest_tipo: 'LINK',
      url_externa: 'https://',
      titulo: '📋 Completá este formulario en 1 minuto',
      mensaje: 'Participá de nuestra encuesta / inscripción especial para asociados de Mutual Modelo. Tocá el botón para abrir el formulario.',
      cta_preset: 'VER_DESTINO',
      acciones: [{ action: 'abrir_form', title: '📋 Abrir formulario', tipo: 'URL', url: '' }],
    },
    cierre: {
      categoria: 'DISPONIBLE',
      dest_tipo: 'CUOTAS',
      titulo: '📅 Recordatorio de cierre y resumen mensual',
      mensaje: 'Ya podés consultar tu resumen de cuotas y vencimientos desde Mis Cuotas en la app Mutual Modelo.',
      cta_preset: 'VER_DESTINO',
      acciones: [{ action: 'ver_cuotas', title: '📅 Ver mis cuotas', tipo: 'URL', url: '/?tab=cuotas' }],
    },
    reactivacion: {
      categoria: 'PROMO',
      dest_tipo: 'PROMOS',
      titulo: '💳 ¡Tenés disponible listo para usar!',
      mensaje: 'Hace un tiempo no usás tu disponible. Revisá los comercios con descuento de esta semana y pagá con QR en segundos.',
      cta_preset: 'INTERESA_NO',
      acciones: [
        { action: 'ver_promos', title: '🎁 Ver beneficios', tipo: 'URL', url: '/?tab=promos' },
        { action: 'ahora_no', title: '🔕 Ahora no', tipo: 'RESPUESTA', url: '' },
      ],
    },
  };

  function leerDestinoPushFormulario() {
    const tipo = document.getElementById('selMpMvpPushDestTipo')?.value || 'INICIO';
    if (tipo === 'PROMOS') return { url: '/?tab=promos', label: '🎁 Catálogo de Promociones' };
    if (tipo === 'LINEAS') return { url: '/?tab=lineas', label: '🏦 Líneas de Ayuda Económica' };
    if (tipo === 'MAPA') return { url: '/?tab=mapa', label: '🗺️ Mapa de Comercios' };
    if (tipo === 'AUMENTO') return { url: '/?tab=aumento', label: '💳 Solicitar Aumento / Ayuda Económica' };
    if (tipo === 'CUOTAS') return { url: '/?tab=cuotas', label: '📅 Mis Cuotas y Resúmenes' };
    if (tipo === 'COMPRAS') return { url: '/?tab=compras', label: '🧾 Mis Últimas Compras' };
    if (tipo === 'COMERCIO') {
      const sel = document.getElementById('selMpMvpPushDestCom');
      const cid = (sel?.value || '').trim();
      const nom = sel?.selectedOptions?.[0]?.textContent || 'Comercio';
      return {
        url: cid ? `/?tab=comercio&comercio_id=${encodeURIComponent(cid)}` : '/?tab=promos',
        label: cid ? `🏪 Comercio: ${nom}` : '🏪 Comercios Adheridos',
      };
    }
    if (tipo === 'PROMO') {
      const sel = document.getElementById('selMpMvpPushDestPromo');
      const pid = (sel?.value || '').trim();
      const nom = sel?.selectedOptions?.[0]?.textContent || 'Promoción';
      return {
        url: pid ? `/?tab=promo&promo_id=${encodeURIComponent(pid)}` : '/?tab=promos',
        label: pid ? `🏷️ Promo: ${nom}` : '🏷️ Promociones',
      };
    }
    if (tipo === 'LINK') {
      const raw = (document.getElementById('inpMpMvpPushDestLink')?.value || '').trim();
      return {
        url: raw.toLowerCase().startsWith('https://') ? raw : '/',
        label: raw ? `🔗 ${raw.replace(/^https?:\/\//i, '').slice(0, 38)}` : '🔗 Link externo (https://...)',
      };
    }
    return { url: '/', label: '🏠 Inicio de la App' };
  }

  function leerAccionesCtaPushFormulario() {
    const preset = document.getElementById('selMpMvpPushCtaPreset')?.value || 'NINGUNA';
    if (preset === 'NINGUNA') return [];
    const dest = leerDestinoPushFormulario();
    const out = [];
    for (const idx of [1, 2]) {
      const title = (document.getElementById(`inpMpMvpPushAct${idx}Title`)?.value || '').trim().slice(0, 32);
      if (!title) continue;
      const tipo = document.getElementById(`selMpMvpPushAct${idx}Tipo`)?.value || 'RESPUESTA';
      const urlRaw = (document.getElementById(`inpMpMvpPushAct${idx}Url`)?.value || '').trim();
      const slugBase = title
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 22) || `accion_${idx}`;
      out.push({
        action: slugBase,
        title,
        tipo,
        url: tipo === 'URL' ? (urlRaw || dest.url || '/') : urlRaw,
      });
    }
    return out;
  }

  function leerSegmentoPushFormulario() {
    const alcance = document.getElementById('selMpMvpNotifAlcance')?.value || 'GLOBAL';
    const dni = (document.getElementById('inpMpMvpNotifDni')?.value || '').trim();
    if (alcance === 'ESPECIFICA') {
      return { alcance: 'ESPECIFICA', dni, segmento: { tipo: 'ESPECIFICA', dni } };
    }
    if (alcance !== 'SEGMENTO') {
      return { alcance: 'GLOBAL', segmento: { tipo: 'TODOS' } };
    }
    const tipo = document.getElementById('selMpMvpPushSegTipo')?.value || 'ACTIVOS';
    const seg = { tipo };
    if (tipo === 'CON_SALDO') {
      seg.monto_minimo = Number(document.getElementById('inpMpMvpPushSegMonto')?.value || 0);
    } else if (tipo === 'SIN_COMPRAS_RECIENTES') {
      seg.dias_sin_compra = Number(document.getElementById('inpMpMvpPushSegDias')?.value || 30);
    } else if (tipo === 'COMPRO_EN_COMERCIO') {
      const sel = document.getElementById('selMpMvpPushSegCom');
      seg.comercio_id = sel?.value || '';
      seg.comercio_nombre = sel?.selectedOptions?.[0]?.textContent || '';
    } else if (tipo === 'COMPRO_EN_RUBRO') {
      seg.rubro = document.getElementById('selMpMvpPushSegRubro')?.value || '';
    } else if (tipo === 'PLATAFORMA') {
      seg.plataforma = document.getElementById('selMpMvpPushSegPlat')?.value || 'ANDROID';
    } else if (tipo === 'CON_LINEA' || tipo === 'SIN_LINEA') {
      const selL = document.getElementById('selMpMvpPushSegLinea');
      seg.linea_id = selL?.value || '';
      seg.linea_nombre = selL?.selectedOptions?.[0]?.textContent || '';
    } else if (tipo === 'SECTOR_LABORAL') {
      seg.sector_laboral = document.getElementById('selMpMvpPushSegSector')?.value || 'PROVINCIAL';
    } else if (tipo === 'CONDICION_LABORAL') {
      seg.condicion_laboral = document.getElementById('selMpMvpPushSegCondicion')?.value || 'ACTIVO';
    } else if (tipo === 'LOCALIDAD') {
      seg.localidad = (document.getElementById('inpMpMvpPushSegLocalidad')?.value || '').trim();
    } else if (tipo === 'ORGANISMO') {
      seg.organismo = (document.getElementById('inpMpMvpPushSegOrganismo')?.value || '').trim();
    } else if (tipo === 'CON_GRUPO_FAMILIAR') {
      seg.tiene_grupo_familiar = (document.getElementById('selMpMvpPushSegFamilia')?.value || 'CON') === 'CON';
    } else if (tipo === 'PERFIL_COMBINADO') {
      const sec = document.getElementById('selMpMvpPushSegCombSec')?.value || '';
      const cond = document.getElementById('selMpMvpPushSegCombCond')?.value || '';
      const loc = (document.getElementById('inpMpMvpPushSegCombLoc')?.value || '').trim();
      const org = (document.getElementById('inpMpMvpPushSegCombOrg')?.value || '').trim();
      const gf = document.getElementById('selMpMvpPushSegCombFam')?.value || '';
      if (sec) seg.sector_laboral = sec;
      if (cond) seg.condicion_laboral = cond;
      if (loc) seg.localidad = loc;
      if (org) seg.organismo = org;
      if (gf) seg.grupo_familiar_filtro = gf;
    }
    return { alcance: 'SEGMENTO', segmento: seg };
  }

  function renderModalDetalleCampanaPush() {
    const det = state.pushCampanaDetalle;
    if (!det || !det.campana) return '';
    const c = det.campana;
    const ents = Array.isArray(det.entregas) ? det.entregas : [];
    const resumenResp = Array.isArray(det.resumen_respuestas) ? det.resumen_respuestas : [];
    const baseObj = Math.max(1, Number(c.total_objetivo || 0));
    const pctAcep = Math.min(100, Math.round(((c.total_aceptadas || 0) / baseObj) * 100));
    const pctRec = Math.min(100, Number(c.entrega_pct || 0));
    const pctClic = Math.min(100, Number(c.ctr_pct || 0));

    const badgeEstEnt = (est) => {
      if (est === 'CLICKEADA') return '<span class="mpmvp-badge mpmvp-badge--indigo">Abierta / Clic</span>';
      if (est === 'RECIBIDA') return '<span class="mpmvp-badge mpmvp-badge--ok">Recibida</span>';
      if (est === 'ACEPTADA') return '<span class="mpmvp-badge mpmvp-badge--neutral">Aceptada FCM/APNs</span>';
      if (est === 'BAJA_410') return '<span class="mpmvp-badge mpmvp-badge--warn">Baja 410</span>';
      if (est === 'FALLIDA') return '<span class="mpmvp-badge mpmvp-badge--danger">Fallida</span>';
      return `<span class="mpmvp-badge mpmvp-badge--neutral">${esc(est)}</span>`;
    };

    return `
      <div class="mpmvp-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="mpMvpCampDetTitle" onclick="if (event.target === this) window.cerrarDetalleCampanaPushMpMvp()">
        <div class="mpmvp-modal-card" style="max-width:920px;">
          <div class="mpmvp-modal-head">
            <div>
              <h4 id="mpMvpCampDetTitle" class="mpmvp-modal-title">Detalle de Campaña — ${esc(c.titulo)}</h4>
              <div class="mpmvp-modal-sub">
                <span class="mpmvp-badge mpmvp-badge--indigo">${esc(c.segmento_label)}</span>
                <span class="mpmvp-badge mpmvp-badge--neutral">${esc(c.fecha)}</span>
                <span class="mpmvp-badge mpmvp-badge--neutral">${esc(c.url_destino || '/')}</span>
              </div>
            </div>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarDetalleCampanaPushMpMvp()" aria-label="Cerrar">×</button>
          </div>
          <div class="mpmvp-modal-body">
            <p style="margin:0 0 0.9rem;font-size:0.82rem;color:#334155;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:0.65rem 0.85rem;">
              ${esc(c.mensaje)}
            </p>
            ${resumenResp.length > 0 ? `
              <div style="margin-bottom:0.9rem;padding:0.65rem 0.85rem;border-radius:10px;background:#ebf3fb;border:1px solid #cfe0f5;display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem;">
                <strong style="font-size:0.78rem;color:#0f2744;">Respuestas / Acciones CTA registradas:</strong>
                ${resumenResp.map((r) => `<span class="mpmvp-badge mpmvp-badge--indigo">${esc(r.label)}: <strong>${esc(r.cantidad)}</strong></span>`).join('')}
              </div>
            ` : ''}
            <div class="mpmvp-funnel-grid">
              <div class="mpmvp-funnel-step">
                <div class="mpmvp-kpi-lbl">1. Objetivo</div>
                <strong style="font-size:1.1rem;color:#0f2744;">${esc(c.total_objetivo)}</strong>
                <div class="mpmvp-funnel-bar"><span style="width:100%;"></span></div>
              </div>
              <div class="mpmvp-funnel-step">
                <div class="mpmvp-kpi-lbl">2. Aceptadas</div>
                <strong style="font-size:1.1rem;color:#0f2744;">${esc(c.total_aceptadas)} <small>(${pctAcep}%)</small></strong>
                <div class="mpmvp-funnel-bar"><span style="width:${pctAcep}%;background:#2563eb;"></span></div>
              </div>
              <div class="mpmvp-funnel-step">
                <div class="mpmvp-kpi-lbl">3. Recibidas</div>
                <strong style="font-size:1.1rem;color:#15803d;">${esc(c.total_recibidas)} <small>(${pctRec}%)</small></strong>
                <div class="mpmvp-funnel-bar"><span style="width:${pctRec}%;background:#16a34a;"></span></div>
              </div>
              <div class="mpmvp-funnel-step">
                <div class="mpmvp-kpi-lbl">4. Abiertas / CTR</div>
                <strong style="font-size:1.1rem;color:#135596;">${esc(c.total_clics)} <small>(${pctClic}%)</small></strong>
                <div class="mpmvp-funnel-bar"><span style="width:${pctClic}%;background:#135596;"></span></div>
              </div>
            </div>

            <div class="mpmvp-table-wrap">
              <table class="mpmvp-table">
                <thead>
                  <tr>
                    <th>Asociado</th>
                    <th>Dispositivo</th>
                    <th>Estado</th>
                    <th>Respuesta / Acción CTA</th>
                    <th>Recibida</th>
                    <th>Abierta</th>
                  </tr>
                </thead>
                <tbody>
                  ${ents.length === 0
                    ? '<tr><td colspan="6" class="mpmvp-empty-cell">No hay registros individuales de entrega para esta campaña.</td></tr>'
                    : ents.map((e) => `
                        <tr>
                          <td>
                            <div class="mpmvp-cell-main">${esc(e.asociado_nombre)}</div>
                            <div class="mpmvp-cell-sub">DNI ${esc(e.asociado_dni || '—')}</div>
                          </td>
                          <td><div class="mpmvp-cell-sub">${esc(e.plataforma_label)}</div></td>
                          <td>
                            ${badgeEstEnt(e.estado)}
                            ${e.error_detalle ? `<div class="mpmvp-cell-sub" style="color:#b91c1c;margin-top:2px;">${esc(e.error_detalle.slice(0, 90))}</div>` : ''}
                          </td>
                          <td>
                            ${e.accion_label
                              ? `<span class="mpmvp-badge mpmvp-badge--ok">${esc(e.accion_label)}</span><div class="mpmvp-cell-sub">${esc(e.fecha_accion || '')}</div>`
                              : '<span class="mpmvp-cell-sub">—</span>'}
                          </td>
                          <td><div class="mpmvp-cell-sub">${esc(e.fecha_recibida)}</div></td>
                          <td><div class="mpmvp-cell-sub"><strong>${esc(e.fecha_clickeada)}</strong></div></td>
                        </tr>
                      `).join('')}
                </tbody>
              </table>
            </div>
          </div>
          <div class="mpmvp-modal-foot">
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.duplicarCampanaPushMpMvp('${esc(c.id)}')">Duplicar campaña</button>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarDetalleCampanaPushMpMvp()">Cerrar</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderPanelNotificaciones() {
    const panel = document.getElementById('mpMvpPanel_notificaciones');
    if (!panel) return;

    const pe = state.pushEstado || {};
    const vapidOk = Boolean(pe.vapid_configurado);
    const tablasOk = pe.tablas_listas !== false;
    const plat = pe.por_plataforma || { android: 0, ios: 0, desktop: 0, otros: 0 };
    const kpis = pe.kpis || {};
    const campanas = Array.isArray(pe.campanas) ? pe.campanas : [];
    const suscriptosAll = Array.isArray(state.pushSuscriptos) ? state.pushSuscriptos : [];
    const activosCount = suscriptosAll.filter((s) => s.activo).length;
    const tabActiva = state.pushSubtab || 'crear';
    const draft = state.pushDraft || {};

    const rubrosUnicos = Array.from(
      new Set((state.comercios || []).map((c) => (c.rubro || '').trim()).filter(Boolean))
    ).sort();
    const comerciosOpts = (state.comercios || [])
      .map((c) => `<option value="${esc(c.id)}">${esc(c.nombre_fantasia || c.razon_social)}</option>`)
      .join('');
    const rubrosOpts = rubrosUnicos
      .map((r) => `<option value="${esc(r)}">${esc(r)}</option>`)
      .join('');

    // Filtrado local de suscriptos para respuesta instantánea
    const fq = (state.filtroPushSub.q || '').trim().toLowerCase();
    const fplat = state.filtroPushSub.plataforma || 'TODAS';
    const fsolo = Boolean(state.filtroPushSub.solo_activos);
    const subsFiltrados = suscriptosAll.filter((s) => {
      if (fsolo && !s.activo) return false;
      if (fplat === 'ANDROID' && !String(s.plataforma || '').startsWith('ANDROID')) return false;
      if (fplat === 'IOS' && !String(s.plataforma || '').startsWith('IOS')) return false;
      if (fplat === 'DESKTOP' && !String(s.plataforma || '').startsWith('DESKTOP')) return false;
      if (fq) {
        const hay = `${s.asociado_nombre || ''} ${s.asociado_dni || ''} ${s.plataforma_label || ''}`.toLowerCase();
        if (!hay.includes(fq)) return false;
      }
      return true;
    });

    let contenidoSubtab = '';

    if (tabActiva === 'crear') {
      const titInit = draft.titulo || '';
      const msgInit = draft.mensaje || '';
      const catInit = draft.categoria || 'PROMO';
      const urlInit = draft.url_destino || '/';
      const alcInit = draft.alcance || 'GLOBAL';
      const dniInit = draft.dni || '';
      const accInit = Array.isArray(draft.acciones) ? draft.acciones : [];
      const ctaPresetInit = accInit.length > 0 ? 'PERSONALIZADO' : 'NINGUNA';
      const homeInit = Boolean(draft.mostrar_en_home);
      const homeImgInit = draft.imagen_url || '';
      const homeColorInit = draft.color_fondo || '#0F2744';
      const homeCtaInit = draft.cta_texto || '';
      const destTipoInit = urlInit.startsWith('https://')
        ? 'LINK'
        : (urlInit.includes('tab=comercio')
          ? 'COMERCIO'
          : (urlInit.includes('tab=promo&')
            ? 'PROMO'
            : (urlInit.includes('tab=promos')
              ? 'PROMOS'
              : (urlInit.includes('tab=mapa')
                ? 'MAPA'
                : (urlInit.includes('tab=aumento')
                  ? 'AUMENTO'
                  : (urlInit.includes('tab=cuotas')
                    ? 'CUOTAS'
                    : (urlInit.includes('tab=compras') ? 'COMPRAS' : 'INICIO')))))));
      const promosOpts = (state.promociones || [])
        .map((p) => `<option value="${esc(p.id)}">${esc(p.badge_corto || p.titulo)} — ${esc(p.alcance_label || '')}</option>`)
        .join('');
      const act1 = accInit[0] || { title: '', tipo: 'RESPUESTA', url: '' };
      const act2 = accInit[1] || { title: '', tipo: 'RESPUESTA', url: '' };

      contenidoSubtab = `
        <div class="mpmvp-form-card">
          <div class="mpmvp-form-head">
            <h4>Estudio de Campañas Push y Acciones CTA / CPA</h4>
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.refrescarMetricasPushMpMvp()">Actualizar datos</button>
          </div>

          <div class="mpmvp-push-templates">
            <span style="font-size:0.75rem;font-weight:800;color:#475569;margin-right:0.25rem;">Plantillas rápidas:</span>
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.aplicarPlantillaPushMpMvp('promo')">Promo</button>
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.aplicarPlantillaPushMpMvp('comercio')">Comercio</button>
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.aplicarPlantillaPushMpMvp('ayuda')">Ayuda Económica</button>
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.aplicarPlantillaPushMpMvp('invitacion')">Invitación / Reserva</button>
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.aplicarPlantillaPushMpMvp('formulario')">Formulario / Link</button>
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.aplicarPlantillaPushMpMvp('cierre')">Cierre</button>
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.aplicarPlantillaPushMpMvp('reactivacion')">Reactivación</button>
          </div>

          <div class="mpmvp-push-studio">
            <form onsubmit="window.enviarNotificacionMpMvp(event)" class="mpmvp-form-grid">
              <label class="mpmvp-field">
                <span>Alcance *</span>
                <select id="selMpMvpNotifAlcance" onchange="window.toggleAlcanceNotifMpMvp()">
                  <option value="GLOBAL" ${alcInit === 'GLOBAL' ? 'selected' : ''}>Global (todos los asociados)</option>
                  <option value="SEGMENTO" ${alcInit === 'SEGMENTO' ? 'selected' : ''}>Segmento inteligente (campaña)</option>
                  <option value="ESPECIFICA" ${alcInit === 'ESPECIFICA' ? 'selected' : ''}>Específica (un asociado por DNI)</option>
                </select>
              </label>
              <label class="mpmvp-field">
                <span>Categoría</span>
                <select id="selMpMvpNotifCat">
                  <option value="PROMO" ${catInit === 'PROMO' ? 'selected' : ''}>Promo / Publicidad</option>
                  <option value="NOVEDAD" ${catInit === 'NOVEDAD' ? 'selected' : ''}>Noticia / Invitación</option>
                  <option value="DISPONIBLE" ${catInit === 'DISPONIBLE' ? 'selected' : ''}>Disponible / Ayuda Econ.</option>
                  <option value="ALERTA" ${catInit === 'ALERTA' ? 'selected' : ''}>Alerta Importante</option>
                </select>
              </label>
              <label class="mpmvp-field">
                <span>Destino principal al tocar Push</span>
                <select id="selMpMvpPushDestTipo" onchange="window.toggleDestinoPushMpMvp()">
                  <option value="INICIO" ${destTipoInit === 'INICIO' ? 'selected' : ''}>Inicio de la App</option>
                  <option value="PROMOS" ${destTipoInit === 'PROMOS' ? 'selected' : ''}>Catálogo de Promociones</option>
                  <option value="LINEAS" ${destTipoInit === 'LINEAS' ? 'selected' : ''}>Líneas de Ayuda Económica</option>
                  <option value="COMERCIO" ${destTipoInit === 'COMERCIO' ? 'selected' : ''}>Un Comercio Adherido específico</option>
                  <option value="PROMO" ${destTipoInit === 'PROMO' ? 'selected' : ''}>Una Promoción específica</option>
                  <option value="MAPA" ${destTipoInit === 'MAPA' ? 'selected' : ''}>Mapa de Comercios</option>
                  <option value="AUMENTO" ${destTipoInit === 'AUMENTO' ? 'selected' : ''}>Solicitar Aumento / Ayuda Económica</option>
                  <option value="CUOTAS" ${destTipoInit === 'CUOTAS' ? 'selected' : ''}>Mis Cuotas y Resúmenes</option>
                  <option value="COMPRAS" ${destTipoInit === 'COMPRAS' ? 'selected' : ''}>Mis Últimas Compras</option>
                  <option value="LINK" ${destTipoInit === 'LINK' ? 'selected' : ''}>Link externo / Formulario / Web (https://)</option>
                </select>
              </label>
              <label class="mpmvp-field">
                <span>Vigencia en pantalla de la App</span>
                <select id="selMpMvpNotifVigencia" onchange="window.toggleVigenciaNotifMpMvp()">
                  <option value="1">1 día (24 hs)</option>
                  <option value="3">3 días</option>
                  <option value="7">7 días (1 semana)</option>
                  <option value="15">15 días</option>
                  <option value="30" selected>30 días (recomendado)</option>
                  <option value="60">60 días</option>
                  <option value="FECHA">Fecha exacta de vencimiento</option>
                  <option value="0">Sin vencimiento</option>
                </select>
              </label>
              <label class="mpmvp-field" id="wrapMpMvpNotifExpiraFecha" style="display:none;">
                <span>Eliminar de la App después del día *</span>
                <input type="date" id="inpMpMvpNotifExpiraFecha" />
              </label>

              <label class="mpmvp-field" id="wrapMpMvpPushDestCom" style="display:${destTipoInit === 'COMERCIO' ? 'flex' : 'none'};">
                <span>Comercio destino *</span>
                <select id="selMpMvpPushDestCom" onchange="window.actualizarPreviewCelularPushMpMvp()">
                  <option value="">Seleccioná un comercio...</option>
                  ${comerciosOpts}
                </select>
              </label>
              <label class="mpmvp-field" id="wrapMpMvpPushDestPromo" style="display:${destTipoInit === 'PROMO' ? 'flex' : 'none'};">
                <span>Promoción destino *</span>
                <select id="selMpMvpPushDestPromo" onchange="window.actualizarPreviewCelularPushMpMvp()">
                  <option value="">Seleccioná una promoción...</option>
                  ${promosOpts}
                </select>
              </label>
              <label class="mpmvp-field" id="wrapMpMvpPushDestLink" style="display:${destTipoInit === 'LINK' ? 'flex' : 'none'};grid-column:1/-1;">
                <span>URL externa segura (Formulario, Encuesta, Landing, WhatsApp) *</span>
                <input type="url" id="inpMpMvpPushDestLink" value="${esc(destTipoInit === 'LINK' ? urlInit : '')}" placeholder="https://forms.gle/... o https://mutualmodelo.org.ar/..." oninput="window.actualizarPreviewCelularPushMpMvp()" />
              </label>

              <label class="mpmvp-field" id="wrapMpMvpNotifDni" style="display:${alcInit === 'ESPECIFICA' ? 'flex' : 'none'};">
                <span>DNI del Asociado Destinatario *</span>
                <input type="text" id="inpMpMvpNotifDni" value="${esc(dniInit)}" placeholder="Ej: 38447382" onchange="window.previsualizarSegmentoPushMpMvp()" />
              </label>

              <label class="mpmvp-field" id="wrapMpMvpPushSegTipo" style="display:${alcInit === 'SEGMENTO' ? 'flex' : 'none'};">
                <span>Regla de Segmentación *</span>
                <select id="selMpMvpPushSegTipo" onchange="window.toggleReglaSegmentoPushMpMvp()">
                  <option value="ACTIVOS">✅ Asociados activos</option>
                  <option value="CON_SALDO">Con disponible mínimo</option>
                  <option value="SIN_COMPRAS_RECIENTES">Sin compras recientes</option>
                  <option value="COMPRO_EN_COMERCIO">Compraron en un comercio</option>
                  <option value="COMPRO_EN_RUBRO">Compraron en un rubro</option>
                  <option value="CON_LINEA">Tienen una Línea de Ayuda activa</option>
                  <option value="SIN_LINEA">NO tienen una Línea de Ayuda (adopción)</option>
                  <option value="SECTOR_LABORAL">Por Sector Laboral (Provincial / Municipal / Privado)</option>
                  <option value="CONDICION_LABORAL">Por Condición (Activo / Pasivo)</option>
                  <option value="LOCALIDAD">Por Localidad</option>
                  <option value="ORGANISMO">Por Organismo / Repartición</option>
                  <option value="CON_GRUPO_FAMILIAR">‍‍Por Grupo Familiar</option>
                  <option value="PERFIL_COMBINADO">Perfil Combinado (Sector + Condición + Localidad + Familia)</option>
                  <option value="PLATAFORMA">Por plataforma (Android / iOS / PC)</option>
                </select>
              </label>

              <label class="mpmvp-field" id="wrapMpMvpPushSegMonto" style="display:none;">
                <span>Disponible mínimo ($)</span>
                <input type="number" id="inpMpMvpPushSegMonto" min="0" step="1000" value="10000" onchange="window.previsualizarSegmentoPushMpMvp()" />
              </label>
              <label class="mpmvp-field" id="wrapMpMvpPushSegDias" style="display:none;">
                <span>Sin compras en últimos (días)</span>
                <input type="number" id="inpMpMvpPushSegDias" min="1" max="365" value="30" onchange="window.previsualizarSegmentoPushMpMvp()" />
              </label>
              <label class="mpmvp-field" id="wrapMpMvpPushSegCom" style="display:none;">
                <span>Comercio donde compró</span>
                <select id="selMpMvpPushSegCom" onchange="window.previsualizarSegmentoPushMpMvp()">
                  <option value="">Seleccioná un comercio...</option>
                  ${comerciosOpts}
                </select>
              </label>
              <label class="mpmvp-field" id="wrapMpMvpPushSegRubro" style="display:none;">
                <span>Rubro donde compró</span>
                <select id="selMpMvpPushSegRubro" onchange="window.previsualizarSegmentoPushMpMvp()">
                  <option value="">Seleccioná un rubro...</option>
                  ${rubrosOpts}
                </select>
              </label>
              <label class="mpmvp-field" id="wrapMpMvpPushSegLinea" style="display:none;">
                <span>Línea de Ayuda Económica</span>
                <select id="selMpMvpPushSegLinea" onchange="window.previsualizarSegmentoPushMpMvp()">
                  <option value="">Seleccioná una línea...</option>
                  ${(state.lineas || []).map((l) => `<option value="${esc(l.id)}">${esc(l.nombre)}</option>`).join('')}
                </select>
              </label>
              <label class="mpmvp-field" id="wrapMpMvpPushSegSector" style="display:none;">
                <span>Sector Laboral</span>
                <select id="selMpMvpPushSegSector" onchange="window.previsualizarSegmentoPushMpMvp()">
                  <option value="PROVINCIAL">Provincial</option>
                  <option value="MUNICIPAL">Municipal</option>
                  <option value="PRIVADO">Privado</option>
                  <option value="NACIONAL">Nacional</option>
                  <option value="AUTONOMO">Autónomo / Independiente</option>
                </select>
              </label>
              <label class="mpmvp-field" id="wrapMpMvpPushSegCondicion" style="display:none;">
                <span>Condición Laboral</span>
                <select id="selMpMvpPushSegCondicion" onchange="window.previsualizarSegmentoPushMpMvp()">
                  <option value="ACTIVO">Activo (En actividad)</option>
                  <option value="PASIVO">Pasivo (Jubilado / Pensionado)</option>
                </select>
              </label>
              <label class="mpmvp-field" id="wrapMpMvpPushSegLocalidad" style="display:none;">
                <span>Localidad objetivo</span>
                <input type="text" id="inpMpMvpPushSegLocalidad" placeholder="Ej: Paraná, Concordia..." onchange="window.previsualizarSegmentoPushMpMvp()" />
              </label>
              <label class="mpmvp-field" id="wrapMpMvpPushSegOrganismo" style="display:none;">
                <span>Organismo / Empleador</span>
                <input type="text" id="inpMpMvpPushSegOrganismo" placeholder="Ej: CGE, Policía, Municipalidad..." onchange="window.previsualizarSegmentoPushMpMvp()" />
              </label>
              <label class="mpmvp-field" id="wrapMpMvpPushSegFamilia" style="display:none;">
                <span>Grupo Familiar</span>
                <select id="selMpMvpPushSegFamilia" onchange="window.previsualizarSegmentoPushMpMvp()">
                  <option value="CON">‍‍Con grupo familiar cargado</option>
                  <option value="SIN">Sin grupo familiar cargado</option>
                </select>
              </label>
              <div id="wrapMpMvpPushSegComb" style="display:none;grid-column:1/-1;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.65rem;padding:0.75rem;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;">
                <label class="mpmvp-field">
                  <span>Sector</span>
                  <select id="selMpMvpPushSegCombSec" onchange="window.previsualizarSegmentoPushMpMvp()">
                    <option value="">Cualquiera</option>
                    <option value="PROVINCIAL">Provincial</option>
                    <option value="MUNICIPAL">Municipal</option>
                    <option value="PRIVADO">Privado</option>
                    <option value="NACIONAL">Nacional</option>
                    <option value="AUTONOMO">Autónomo</option>
                  </select>
                </label>
                <label class="mpmvp-field">
                  <span>Condición</span>
                  <select id="selMpMvpPushSegCombCond" onchange="window.previsualizarSegmentoPushMpMvp()">
                    <option value="">Cualquiera</option>
                    <option value="ACTIVO">Activo</option>
                    <option value="PASIVO">Pasivo</option>
                  </select>
                </label>
                <label class="mpmvp-field">
                  <span>Localidad</span>
                  <input type="text" id="inpMpMvpPushSegCombLoc" placeholder="Ej: Paraná" onchange="window.previsualizarSegmentoPushMpMvp()" />
                </label>
                <label class="mpmvp-field">
                  <span>Organismo</span>
                  <input type="text" id="inpMpMvpPushSegCombOrg" placeholder="Ej: CGE" onchange="window.previsualizarSegmentoPushMpMvp()" />
                </label>
                <label class="mpmvp-field">
                  <span>Grupo Familiar</span>
                  <select id="selMpMvpPushSegCombFam" onchange="window.previsualizarSegmentoPushMpMvp()">
                    <option value="">Cualquiera</option>
                    <option value="CON">Con familia</option>
                    <option value="SIN">Sin familia</option>
                  </select>
                </label>
              </div>
              <label class="mpmvp-field" id="wrapMpMvpPushSegPlat" style="display:none;">
                <span>Plataforma objetivo</span>
                <select id="selMpMvpPushSegPlat" onchange="window.previsualizarSegmentoPushMpMvp()">
                  <option value="ANDROID">Android (App + Web)</option>
                  <option value="IOS">iOS (iPhone / iPad PWA)</option>
                  <option value="DESKTOP">PC / Escritorio</option>
                </select>
              </label>

              <label class="mpmvp-field" style="grid-column:1/-1;">
                <span>Título de la notificación * <small id="lblMpMvpPushTitCount" style="font-weight:600;color:#64748b;">(${titInit.length}/140)</small></span>
                <input type="text" id="inpMpMvpNotifTitulo" required maxlength="140" value="${esc(titInit)}" oninput="window.actualizarPreviewCelularPushMpMvp()" placeholder="Ej: ¡20% OFF hoy en Fábrica de Pastas Joselito!" />
              </label>
              <label class="mpmvp-field" style="grid-column:1/-1;">
                <span>Mensaje * <small id="lblMpMvpPushMsgCount" style="font-weight:600;color:#64748b;">(${msgInit.length}/1200)</small></span>
                <textarea id="txtMpMvpNotifMsg" rows="3" required maxlength="1200" oninput="window.actualizarPreviewCelularPushMpMvp()" placeholder="Escribí el aviso publicitario, invitación, ayuda económica o novedad...">${esc(msgInit)}</textarea>
              </label>

              <!-- Constructor de Botones Interactivos CTA / CPA (hasta 2 botones en la notificación) -->
              <div class="mpmvp-push-cta-box">
                <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.5rem;">
                  <strong style="font-size:0.8rem;color:#0f2744;">Botones de Acción CTA / CPA en la notificación (opcional, hasta 2)</strong>
                  <select id="selMpMvpPushCtaPreset" onchange="window.toggleCtaPresetPushMpMvp()" style="height:34px;border-radius:8px;border:1px solid #cbd5e1;padding:0 0.6rem;font-size:0.78rem;font-weight:700;background:#fff;color:#0f2744;">
                    <option value="NINGUNA" ${ctaPresetInit === 'NINGUNA' ? 'selected' : ''}>Sin botones extra</option>
                    <option value="CONFIRMAR_RECHAZAR">✅ Confirmar / Rechazar (Invitación o Reserva)</option>
                    <option value="INTERESA_NO">Me interesa / Ahora no (Lead comercial)</option>
                    <option value="VER_DESTINO">Botón principal hacia el destino elegido</option>
                    <option value="PERSONALIZADO" ${ctaPresetInit === 'PERSONALIZADO' ? 'selected' : ''}>Personalizar 1 o 2 botones</option>
                  </select>
                </div>
                <div id="wrapMpMvpPushCtaEditor" class="mpmvp-push-cta-grid" style="display:${ctaPresetInit !== 'NINGUNA' ? 'grid' : 'none'};">
                  <div class="mpmvp-push-cta-card">
                    <span style="font-size:0.72rem;font-weight:800;color:#135596;">BOTÓN 1 (Principal)</span>
                    <input type="text" id="inpMpMvpPushAct1Title" maxlength="32" value="${esc(act1.title)}" placeholder="Ej: ✅ Confirmo asistencia" oninput="window.actualizarPreviewCelularPushMpMvp()" style="height:34px;border-radius:8px;border:1px solid #cbd5e1;padding:0 0.6rem;font-size:0.78rem;" />
                    <select id="selMpMvpPushAct1Tipo" onchange="window.actualizarPreviewCelularPushMpMvp()" style="height:34px;border-radius:8px;border:1px solid #cbd5e1;padding:0 0.55rem;font-size:0.76rem;">
                      <option value="RESPUESTA" ${act1.tipo === 'RESPUESTA' ? 'selected' : ''}>Registrar respuesta rápida (sin abrir app)</option>
                      <option value="URL" ${act1.tipo === 'URL' ? 'selected' : ''}>Abrir destino / link / formulario</option>
                    </select>
                    <input type="text" id="inpMpMvpPushAct1Url" value="${esc(act1.url)}" placeholder="URL opcional (si queda vacío usa el destino principal)" oninput="window.actualizarPreviewCelularPushMpMvp()" style="height:32px;border-radius:8px;border:1px solid #cbd5e1;padding:0 0.6rem;font-size:0.74rem;" />
                  </div>
                  <div class="mpmvp-push-cta-card">
                    <span style="font-size:0.72rem;font-weight:800;color:#475569;">BOTÓN 2 (Secundario · opcional)</span>
                    <input type="text" id="inpMpMvpPushAct2Title" maxlength="32" value="${esc(act2.title)}" placeholder="Ej: ❌ No puedo ir" oninput="window.actualizarPreviewCelularPushMpMvp()" style="height:34px;border-radius:8px;border:1px solid #cbd5e1;padding:0 0.6rem;font-size:0.78rem;" />
                    <select id="selMpMvpPushAct2Tipo" onchange="window.actualizarPreviewCelularPushMpMvp()" style="height:34px;border-radius:8px;border:1px solid #cbd5e1;padding:0 0.55rem;font-size:0.76rem;">
                      <option value="RESPUESTA" ${act2.tipo === 'RESPUESTA' ? 'selected' : ''}>Registrar respuesta rápida (sin abrir app)</option>
                      <option value="URL" ${act2.tipo === 'URL' ? 'selected' : ''}>Abrir destino / link / formulario</option>
                    </select>
                    <input type="text" id="inpMpMvpPushAct2Url" value="${esc(act2.url)}" placeholder="URL opcional (https://... o /?tab=...)" oninput="window.actualizarPreviewCelularPushMpMvp()" style="height:32px;border-radius:8px;border:1px solid #cbd5e1;padding:0 0.6rem;font-size:0.74rem;" />
                  </div>
                </div>
              </div>

              <div style="grid-column:1/-1;display:flex;flex-wrap:wrap;gap:0.65rem;align-items:center;">
                <label class="mpmvp-check-pill" id="wrapMpMvpNotifPush">
                  <input type="checkbox" id="chkMpMvpNotifPush" ${vapidOk || alcInit === 'SEGMENTO' ? 'checked' : ''} />
                  Enviar como Notificación Push al celular
                </label>
                <label class="mpmvp-check-pill" id="wrapMpMvpNotifHome">
                  <input type="checkbox" id="chkMpMvpNotifHome" ${homeInit ? 'checked' : ''} onchange="window.toggleHomeCardCampanaMpMvp()" />
                  Mostrar como Tarjeta en Inicio de la App
                </label>
                <label class="mpmvp-check-pill" id="wrapMpMvpNotifCamp" style="display:${alcInit === 'SEGMENTO' ? 'inline-flex' : 'none'};">
                  <input type="checkbox" id="chkMpMvpNotifCamp" checked />
                  Guardar también en la campanita del asociado
                </label>
                <label class="mpmvp-check-pill" id="wrapMpMvpNotifWa" style="display:${alcInit === 'ESPECIFICA' ? 'inline-flex' : 'none'};">
                  <input type="checkbox" id="chkMpMvpNotifWa" />
                  Enviar también copia por WhatsApp
                </label>
              </div>

              <!-- Configuración opcional de Tarjeta Visual en Inicio (Stack estilo Mercado Pago) -->
              <div id="wrapMpMvpHomeCardCfg" style="grid-column:1/-1;display:${homeInit ? 'grid' : 'none'};grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:0.75rem;padding:0.9rem;border-radius:12px;background:#f0f6fc;border:1px solid #bfdbfe;">
                <div style="grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                  <strong style="font-size:0.82rem;color:#0f2744;">Tarjeta Apilable en Inicio (Novedades y Publicidades)</strong>
                  <span style="font-size:0.72rem;color:#475569;">Aparece apilada al scrollear en Consumos · Se respeta la vigencia elegida</span>
                </div>
                <label class="mpmvp-field">
                  <span>Texto del botón CTA (opcional)</span>
                  <input type="text" id="inpMpMvpHomeCta" maxlength="48" value="${esc(homeCtaInit)}" oninput="window.actualizarPreviewCelularPushMpMvp()" placeholder="Ej: Descubrir más, Ver catálogo, Solicitar..." />
                </label>
                <label class="mpmvp-field">
                  <span>Color / estilo de la tarjeta</span>
                  <select id="selMpMvpHomeColor" onchange="window.actualizarPreviewCelularPushMpMvp()">
                    <option value="#0F2744" ${homeColorInit === '#0F2744' ? 'selected' : ''}>Azul Marino Institucional (#0F2744)</option>
                    <option value="#135596" ${homeColorInit === '#135596' ? 'selected' : ''}>Azul Mutual (#135596)</option>
                    <option value="#065F46" ${homeColorInit === '#065F46' ? 'selected' : ''}>Verde Beneficio (#065F46)</option>
                    <option value="#92400E" ${homeColorInit === '#92400E' ? 'selected' : ''}>Ámbar Destacado (#92400E)</option>
                    <option value="#7F1D1D" ${homeColorInit === '#7F1D1D' ? 'selected' : ''}>Borgoña Especial (#7F1D1D)</option>
                    <option value="#334155" ${homeColorInit === '#334155' ? 'selected' : ''}>Pizarra Elegante (#334155)</option>
                  </select>
                </label>
                <div class="mpmvp-field" style="grid-column:1/-1;">
                  <span>Imagen de fondo o banner (opcional · URL https:// o subir archivo)</span>
                  <div style="display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;">
                    <input type="text" id="inpMpMvpHomeImg" value="${esc(homeImgInit)}" oninput="window.actualizarPreviewCelularPushMpMvp()" placeholder="https://... o subí una imagen desde tu PC" style="flex:1;min-width:220px;" />
                    <label class="mpmvp-btn-sm mpmvp-btn-sm--info" style="cursor:pointer;margin:0;display:inline-flex;align-items:center;gap:0.35rem;">Subir imagen
                      <input type="file" id="fileMpMvpHomeImg" accept="image/*" style="display:none;" onchange="window.cargarImagenHomeCampanaMpMvp(this)" />
                    </label>
                    <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.limpiarImagenHomeCampanaMpMvp()">Quitar</button>
                  </div>
                </div>
              </div>

              <div id="mpMvpPushPreviewBar" style="grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.5rem;padding:0.6rem 0.85rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;font-size:0.78rem;color:#334155;">
                <span id="mpMvpPushPreviewTxt">Audiencia Push actual: <strong>${esc(pe.suscriptos_asociados || 0)} asociados</strong> · <strong>${esc(pe.suscriptos_dispositivos || 0)} dispositivos</strong> (🤖 ${esc(plat.android || 0)} · 🍎 ${esc(plat.ios || 0)} · 💻 ${esc(plat.desktop || 0)})</span>
                <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.previsualizarSegmentoPushMpMvp()">Calcular audiencia</button>
              </div>

              <div class="mpmvp-form-actions">
                <button type="submit" class="mp-btn mp-btn-primary">Lanzar Campaña y Publicar</button>
              </div>
            </form>

            <aside class="mpmvp-push-preview-box" aria-label="Vista previa en celular">
              <div class="mpmvp-push-preview-lbl">
                <span>Vista previa en celular</span>
                <span>Android / iOS</span>
              </div>
              <div class="mpmvp-push-phone-notif">
                <div class="mpmvp-push-phone-head">
                  <span class="mpmvp-push-phone-app">Mutual Modelo</span>
                  <span>ahora</span>
                </div>
                <div id="mpMvpPhonePrevTitle" class="mpmvp-push-phone-title">${esc(titInit || 'Título de tu campaña push')}</div>
                <div id="mpMvpPhonePrevBody" class="mpmvp-push-phone-body">${esc(msgInit || 'Acá vas a ver en tiempo real cómo les llegará el aviso y los botones CTA en su celular.')}</div>
                <div id="mpMvpPhonePrevActions" class="mpmvp-push-phone-actions" style="display:${accInit.length > 0 ? 'flex' : 'none'};">
                  ${accInit.map((a) => `<span class="mpmvp-push-phone-act">${esc(a.title)}</span>`).join('')}
                </div>
              </div>
              <div id="mpMvpHomeCardPrevWrap" style="display:${homeInit ? 'block' : 'none'};margin-top:0.75rem;">
                <div style="font-size:0.7rem;font-weight:800;color:#cbd5e1;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.35rem;">Vista previa Tarjeta en Inicio</div>
                <div id="mpMvpHomeCardPrev" style="position:relative;border-radius:16px;overflow:hidden;min-height:126px;padding:0.9rem;color:#fff;background:${esc(homeColorInit)};display:flex;flex-direction:column;justify-content:space-between;background-size:cover;background-position:center;${homeImgInit ? `background-image:linear-gradient(125deg,rgba(15,39,68,0.88),rgba(15,39,68,0.35)),url('${esc(homeImgInit)}');` : ''}">
                  <div>
                    <div id="mpMvpHomeCardPrevTitle" style="font-size:0.95rem;font-weight:900;line-height:1.15;">${esc(titInit || 'Título de la novedad')}</div>
                    <div id="mpMvpHomeCardPrevMsg" style="font-size:0.74rem;opacity:0.9;margin-top:0.25rem;line-height:1.3;">${esc((msgInit || 'Subtítulo breve de la promoción o aviso...').slice(0, 95))}</div>
                  </div>
                  <div id="mpMvpHomeCardPrevCta" style="font-size:0.75rem;font-weight:800;margin-top:0.65rem;">${esc(homeCtaInit || 'Conocer más')} →</div>
                </div>
              </div>
              <div class="mpmvp-push-preview-tips">
                <div>Destino al tocar: <strong id="mpMvpPhonePrevUrl" style="color:#ffffff;">Inicio de la App</strong></div>
                <div style="margin-top:0.35rem;"><strong>Respuestas CTA:</strong> Los botones tipo <em>Registrar respuesta</em> guardan el voto/confirmación de cada asociado directo en <strong>Detalle</strong> sin obligarlo a abrir la app.</div>
              </div>
            </aside>
          </div>
        </div>
      `;
    } else if (tabActiva === 'campanas') {
      const totEnv = Number(kpis.total_enviadas || 0);
      const totAcep = Number(kpis.total_aceptadas || 0);
      const totRec = Number(kpis.total_recibidas || 0);
      const totClic = Number(kpis.total_clics || 0);
      const baseF = Math.max(1, totEnv || totAcep);
      const pAcep = Math.min(100, Math.round((totAcep / baseF) * 100));
      const pRec = Math.min(100, Number(kpis.entrega_promedio_pct || 0));
      const pClic = Math.min(100, Number(kpis.ctr_promedio_pct || 0));

      const campRowsHtml = campanas.length === 0
        ? `<tr><td colspan="7" class="mpmvp-empty-cell">Todavía no se enviaron campañas Web Push. Creá tu primera campaña desde la pestaña Crear Campaña.</td></tr>`
        : campanas.map((c) => {
            const estCls = c.estado === 'COMPLETADA' || c.estado === 'SOLO_INICIO'
              ? 'mpmvp-badge--ok'
              : (c.estado === 'ENVIANDO' || c.estado === 'EN_COLA'
                ? 'mpmvp-badge--indigo'
                : (c.estado === 'SIN_DESTINATARIOS' ? 'mpmvp-badge--neutral' : 'mpmvp-badge--danger'));
            const enHome = Boolean(c.mostrar_en_home);
            return `
              <tr>
                <td><div class="mpmvp-cell-sub">${esc(c.fecha)}</div></td>
                <td>
                  <div class="mpmvp-cell-main">
                    ${esc(c.titulo)}
                    ${enHome ? `<span class="mpmvp-badge mpmvp-badge--indigo" style="margin-left:6px;font-size:0.68rem;">En Inicio</span>` : ''}
                  </div>
                  <div class="mpmvp-cell-sub">🎯 ${esc(c.segmento_label)} · <span class="mpmvp-mono">${esc(c.url_destino || '/')}</span></div>
                </td>
                <td>
                  <div class="mpmvp-cell-main">${esc(c.total_objetivo)}</div>
                  <div class="mpmvp-cell-sub">Acept.: ${esc(c.total_aceptadas)}</div>
                </td>
                <td>
                  <div class="mpmvp-cell-main" style="color:#15803d;">${esc(c.total_recibidas)}</div>
                  <div class="mpmvp-cell-sub">${esc(c.entrega_pct)}% entrega</div>
                </td>
                <td>
                  <div class="mpmvp-cell-main" style="color:#135596;">${esc(c.total_clics)}</div>
                  <div class="mpmvp-cell-sub"><strong>${esc(c.ctr_pct)}% CTR</strong></div>
                </td>
                <td>
                  <span class="mpmvp-badge ${estCls}">${esc(c.estado === 'SOLO_INICIO' ? 'SOLO INICIO' : c.estado)}</span>
                  ${c.total_bajas_410 > 0 ? `<div class="mpmvp-cell-sub" style="margin-top:3px;">🧹 ${esc(c.total_bajas_410)} bajas</div>` : ''}
                </td>
                <td class="mpmvp-actions-cell">
                  <div class="mpmvp-action-group">
                    <button type="button" class="mpmvp-btn-sm ${enHome ? 'mpmvp-btn-sm--warn' : 'mpmvp-btn-sm--info'}" onclick="window.toggleCampanaHomeMpMvp('${esc(c.id)}', ${enHome ? 'false' : 'true'})" title="${enHome ? 'Ocultar tarjeta del Inicio' : 'Mostrar tarjeta en Inicio'}">${enHome ? '🏠 Quitar' : '🏠 Inicio'}</button>
                    <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.abrirDetalleCampanaPushMpMvp('${esc(c.id)}')" title="Ver entregas por asociado">Detalle</button>
                    <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.duplicarCampanaPushMpMvp('${esc(c.id)}')" title="Duplicar y relanzar">Duplicar</button>
                    <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.eliminarCampanaPushMpMvp('${esc(c.id)}')" title="Eliminar campaña">Eliminar</button>
                  </div>
                </td>
              </tr>
            `;
          }).join('');

      contenidoSubtab = `
        <div class="mpmvp-card" style="margin-bottom:1rem;">
          <div class="mpmvp-form-head" style="margin-bottom:0.75rem;">
            <h4>Embudo Acumulado de Campañas Web Push</h4>
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.refrescarMetricasPushMpMvp()">Actualizar métricas</button>
          </div>
          <div class="mpmvp-funnel-grid">
            <div class="mpmvp-funnel-step">
              <div class="mpmvp-kpi-lbl">1. Enviadas</div>
              <strong style="font-size:1.15rem;color:#0f2744;">${esc(totEnv)}</strong>
              <div class="mpmvp-funnel-bar"><span style="width:${totEnv > 0 ? 100 : 0}%;"></span></div>
            </div>
            <div class="mpmvp-funnel-step">
              <div class="mpmvp-kpi-lbl">2. Aceptadas (FCM/APNs)</div>
              <strong style="font-size:1.15rem;color:#0f2744;">${esc(totAcep)} <small>(${pAcep}%)</small></strong>
              <div class="mpmvp-funnel-bar"><span style="width:${pAcep}%;background:#2563eb;"></span></div>
            </div>
            <div class="mpmvp-funnel-step">
              <div class="mpmvp-kpi-lbl">3. Recibidas en Celular</div>
              <strong style="font-size:1.15rem;color:#15803d;">${esc(totRec)} <small>(${pRec}%)</small></strong>
              <div class="mpmvp-funnel-bar"><span style="width:${pRec}%;background:#16a34a;"></span></div>
            </div>
            <div class="mpmvp-funnel-step">
              <div class="mpmvp-kpi-lbl">4. Abiertas / Clics (CTR)</div>
              <strong style="font-size:1.15rem;color:#135596;">${esc(totClic)} <small>(${pClic}%)</small></strong>
              <div class="mpmvp-funnel-bar"><span style="width:${pClic}%;background:#135596;"></span></div>
            </div>
          </div>
          <div class="mpmvp-table-wrap">
            <table class="mpmvp-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Campaña / Segmento</th>
                  <th>Objetivo</th>
                  <th>Recibidas</th>
                  <th>Abiertas / CTR</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>${campRowsHtml}</tbody>
            </table>
          </div>
        </div>
      `;
    } else if (tabActiva === 'suscriptos') {
      const subRowsHtml = subsFiltrados.length === 0
        ? `<tr><td colspan="6" class="mpmvp-empty-cell">No se encontraron asociados suscriptos con esos filtros.</td></tr>`
        : subsFiltrados.map((s) => `
            <tr>
              <td>
                <div class="mpmvp-cell-main">${esc(s.asociado_nombre)}</div>
                <div class="mpmvp-cell-sub">DNI ${esc(s.asociado_dni || '—')} · <span class="mpmvp-badge ${s.asociado_estado === 'ACTIVO' ? 'mpmvp-badge--ok' : 'mpmvp-badge--warn'}" style="font-size:10px;padding:1px 6px;">${esc(s.asociado_estado)}</span></div>
              </td>
              <td>
                <div class="mpmvp-cell-main">${esc(fmtArs(s.cupo_disponible))}</div>
                <div class="mpmvp-cell-sub">Disponible actual</div>
              </td>
              <td>
                <div class="mpmvp-cell-main">${esc(s.plataforma_label)}</div>
                <div class="mpmvp-cell-sub">${esc(s.navegador || '')}</div>
              </td>
              <td>
                <div class="mpmvp-cell-sub">Alta: ${esc(s.fecha_alta)}</div>
                <div class="mpmvp-cell-sub">Últ. uso: ${esc(s.fecha_ultimo_uso)}</div>
              </td>
              <td>
                ${s.activo
                  ? '<span class="mpmvp-badge mpmvp-badge--ok">✅ Activo</span>'
                  : '<span class="mpmvp-badge mpmvp-badge--warn">Inactivo / Baja</span>'}
                ${s.ultimo_error ? `<div class="mpmvp-cell-sub" style="color:#b91c1c;margin-top:2px;">${esc(s.ultimo_error.slice(0, 75))}</div>` : ''}
              </td>
              <td class="mpmvp-actions-cell">
                <div class="mpmvp-action-group">
                  ${s.activo ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.enviarPushPruebaSuscriptoMpMvp('${esc(s.id)}', '${esc(s.asociado_nombre)}')" title="Enviar notificación push de prueba ahora mismo">Probar Push</button>` : ''}
                  ${s.asociado_dni ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.prepararCampanaParaDniMpMvp('${esc(s.asociado_dni)}')" title="Enviar campaña puntual a este asociado">Enviar</button>` : ''}
                  <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.eliminarSuscripcionPushMpMvp('${esc(s.id)}')" title="Quitar dispositivo">Eliminar</button>
                </div>
              </td>
            </tr>
          `).join('');

      contenidoSubtab = `
        <div class="mpmvp-card">
          <div class="mpmvp-form-head" style="margin-bottom:0.75rem;">
            <h4>Asociados y Dispositivos con Notificaciones Push (${esc(activosCount)} activos vigentes / ${esc(suscriptosAll.length)} registrados)</h4>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--warn" onclick="window.limpiarSesionesAntiguasPushMpMvp()" title="Desactivar y purgar sesiones antiguas o duplicadas de dispositivos">Depurar sesiones antiguas</button>
              <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.refrescarMetricasPushMpMvp()">Actualizar padrón</button>
            </div>
          </div>
          <div class="mpmvp-toolbar" style="margin-bottom:0.85rem;">
            <div class="mpmvp-filters">
              <input type="text" id="inpMpMvpFiltroPushSubQ" value="${esc(state.filtroPushSub.q || '')}" placeholder="Buscar por nombre o DNI..." oninput="window.aplicarFiltroSuscriptosPushMpMvp()" />
              <select id="selMpMvpFiltroPushSubPlat" onchange="window.aplicarFiltroSuscriptosPushMpMvp()">
                <option value="TODAS" ${fplat === 'TODAS' ? 'selected' : ''}>Todas las plataformas</option>
                <option value="ANDROID" ${fplat === 'ANDROID' ? 'selected' : ''}>Android</option>
                <option value="IOS" ${fplat === 'IOS' ? 'selected' : ''}>iOS (iPhone/iPad)</option>
                <option value="DESKTOP" ${fplat === 'DESKTOP' ? 'selected' : ''}>PC / Escritorio</option>
              </select>
              <label class="mpmvp-check-pill">
                <input type="checkbox" id="chkMpMvpFiltroPushSubAct" ${fsolo ? 'checked' : ''} onchange="window.aplicarFiltroSuscriptosPushMpMvp()" />
                Solo activos
              </label>
            </div>
          </div>
          <div class="mpmvp-table-wrap">
            <table class="mpmvp-table">
              <thead>
                <tr>
                  <th>Asociado</th>
                  <th>Disponible</th>
                  <th>Dispositivo / Plataforma</th>
                  <th>Actividad</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>${subRowsHtml}</tbody>
            </table>
          </div>
        </div>
      `;
    } else {
      const rowsHtml = state.notificaciones.length === 0
        ? `<tr><td colspan="6" class="mpmvp-empty-cell">Todavía no se enviaron notificaciones a la campanita.</td></tr>`
        : state.notificaciones.map((n) => `
            <tr>
              <td>
                <div class="mpmvp-cell-sub">${esc(n.fecha)}</div>
                ${n.vigente === false
                  ? '<div style="margin-top:3px;"><span class="mpmvp-badge mpmvp-badge--danger">⌛ Expirada</span></div>'
                  : (n.expira_fecha
                    ? `<div style="margin-top:3px;"><span class="mpmvp-badge mpmvp-badge--neutral">Hasta ${esc(n.expira_fecha)}</span></div>`
                    : (Number(n.duracion_dias) === 0
                      ? '<div style="margin-top:3px;"><span class="mpmvp-badge mpmvp-badge--ok">Sin vto.</span></div>'
                      : ''))}
              </td>
              <td>
                ${n.alcance === 'GLOBAL'
                  ? '<span class="mpmvp-badge mpmvp-badge--indigo">Global (Todos)</span>'
                  : `<span class="mpmvp-badge mpmvp-badge--ok">${esc(n.asociado_nombre || 'Asociado')} (${esc(n.asociado_dni)})</span>`}
              </td>
              <td><span class="mpmvp-badge mpmvp-badge--neutral">${esc(n.categoria)}</span></td>
              <td>
                <div class="mpmvp-cell-main">${esc(n.titulo)}</div>
                <div class="mpmvp-cell-sub">${esc(n.mensaje)}</div>
              </td>
              <td>
                <div class="mpmvp-cell-sub">${esc(n.creado_por || 'Mutual')}</div>
                ${n.enviada_whatsapp ? '<span class="mpmvp-badge mpmvp-badge--ok">+WA</span>' : ''}
              </td>
              <td class="mpmvp-actions-cell">
                <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.eliminarNotificacionMpMvp('${esc(n.id)}')">Borrar</button>
              </td>
            </tr>
          `).join('');

      contenidoSubtab = `
        <div class="mpmvp-card">
          <div class="mpmvp-form-head" style="margin-bottom:0.65rem;">
            <h4>Historial de Avisos en Campanita de la App</h4>
          </div>
          <div class="mpmvp-table-wrap">
            <table class="mpmvp-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Destinatario</th>
                  <th>Categoría</th>
                  <th>Título / Mensaje</th>
                  <th>Enviada por</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </div>
      `;
    }

    panel.innerHTML = `
      <div class="mpmvp-kpi-grid" style="margin-bottom:1rem;">
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Adopción Web Push (VAPID)</span>
          <strong class="mpmvp-kpi-val" style="color:${vapidOk && tablasOk ? '#15803d' : '#b45309'};">
            ${!tablasOk ? 'SQL pend.' : (!vapidOk ? 'Sin VAPID' : `${esc(pe.adopcion_pct || 0)}%`)}
          </strong>
          <span class="mpmvp-kpi-sub">${vapidOk && tablasOk ? `✅ Activo · ${esc(pe.suscriptos_asociados || 0)} de ${esc(pe.total_asociados_activos || 0)} asociados activos` : 'Revisar SQL / variables VAPID en Render'}</span>
        </div>
        <div class="mpmvp-kpi-card" style="cursor:pointer;" onclick="window.cambiarPushSubtabMpMvp('suscriptos')" title="Ver listado detallado de asociados suscriptos">
          <span class="mpmvp-kpi-lbl">Dispositivos Suscriptos →</span>
          <strong class="mpmvp-kpi-val">${esc(pe.suscriptos_dispositivos || 0)} <small>disp.</small></strong>
          <span class="mpmvp-kpi-sub">${esc(plat.android || 0)} · 🍎 ${esc(plat.ios || 0)} · 💻 ${esc(plat.desktop || 0)} · Tocá para ver quiénes</span>
        </div>
        <div class="mpmvp-kpi-card" style="cursor:pointer;" onclick="window.cambiarPushSubtabMpMvp('campanas')" title="Ver embudo de entregas y campañas">
          <span class="mpmvp-kpi-lbl">Entregas Push (${esc(kpis.campanas_total || 0)} camp.)</span>
          <strong class="mpmvp-kpi-val">${esc(kpis.entrega_promedio_pct || 0)}%</strong>
          <span class="mpmvp-kpi-sub">Acept.: ${esc(kpis.total_aceptadas || 0)} · Recib.: ${esc(kpis.total_recibidas || 0)}</span>
        </div>
        <div class="mpmvp-kpi-card" style="cursor:pointer;" onclick="window.cambiarPushSubtabMpMvp('campanas')" title="Ver métricas de aperturas y CTR">
          <span class="mpmvp-kpi-lbl">Aperturas / CTR Global</span>
          <strong class="mpmvp-kpi-val" style="color:#135596;">${esc(kpis.ctr_promedio_pct || 0)}%</strong>
          <span class="mpmvp-kpi-sub">${esc(kpis.total_clics || 0)} clics desde notificación</span>
        </div>
      </div>

      <div class="mpmvp-push-subtabs" role="tablist" aria-label="Secciones de Notificaciones y Campañas">
        <button type="button" class="mpmvp-push-subtab ${tabActiva === 'crear' ? 'active' : ''}" onclick="window.cambiarPushSubtabMpMvp('crear')">
          Crear Campaña
        </button>
        <button type="button" class="mpmvp-push-subtab ${tabActiva === 'campanas' ? 'active' : ''}" onclick="window.cambiarPushSubtabMpMvp('campanas')">Campañas y Métricas (${esc(campanas.length)})
        </button>
        <button type="button" class="mpmvp-push-subtab ${tabActiva === 'suscriptos' ? 'active' : ''}" onclick="window.cambiarPushSubtabMpMvp('suscriptos')">Suscriptos Push (${esc(activosCount)})
        </button>
        <button type="button" class="mpmvp-push-subtab ${tabActiva === 'campanita' ? 'active' : ''}" onclick="window.cambiarPushSubtabMpMvp('campanita')">Campanita In-App (${esc(state.notificaciones.length)})
        </button>
      </div>

      ${contenidoSubtab}
      ${renderModalDetalleCampanaPush()}
    `;

    if (tabActiva === 'crear') {
      if (state.pushDraft) {
        state.pushDraft = null;
        previsualizarSegmentoPushMpMvp();
      }
      actualizarPreviewCelularPushMpMvp();
    }
  }

  function cambiarPushSubtabMpMvp(sub) {
    state.pushSubtab = sub || 'crear';
    renderPanelNotificaciones();
  }

  function toggleDestinoPushMpMvp() {
    const tipo = document.getElementById('selMpMvpPushDestTipo')?.value || 'INICIO';
    const show = (id, cond) => {
      const el = document.getElementById(id);
      if (el) el.style.display = cond ? 'flex' : 'none';
    };
    show('wrapMpMvpPushDestCom', tipo === 'COMERCIO');
    show('wrapMpMvpPushDestPromo', tipo === 'PROMO');
    show('wrapMpMvpPushDestLink', tipo === 'LINK');
    actualizarPreviewCelularPushMpMvp();
  }

  function _setBotonesCtaEnDom(acciones) {
    const a1 = acciones[0] || { title: '', tipo: 'RESPUESTA', url: '' };
    const a2 = acciones[1] || { title: '', tipo: 'RESPUESTA', url: '' };
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = v || '';
    };
    setVal('inpMpMvpPushAct1Title', a1.title);
    setVal('selMpMvpPushAct1Tipo', a1.tipo || 'RESPUESTA');
    setVal('inpMpMvpPushAct1Url', a1.url);
    setVal('inpMpMvpPushAct2Title', a2.title);
    setVal('selMpMvpPushAct2Tipo', a2.tipo || 'RESPUESTA');
    setVal('inpMpMvpPushAct2Url', a2.url);
  }

  function toggleCtaPresetPushMpMvp() {
    const preset = document.getElementById('selMpMvpPushCtaPreset')?.value || 'NINGUNA';
    const ed = document.getElementById('wrapMpMvpPushCtaEditor');
    if (ed) ed.style.display = preset === 'NINGUNA' ? 'none' : 'grid';

    if (preset === 'CONFIRMAR_RECHAZAR') {
      _setBotonesCtaEnDom([
        { title: '✅ Confirmo asistencia', tipo: 'RESPUESTA', url: '' },
        { title: '❌ No puedo ir', tipo: 'RESPUESTA', url: '' },
      ]);
    } else if (preset === 'INTERESA_NO') {
      _setBotonesCtaEnDom([
        { title: '👍 Me interesa', tipo: 'RESPUESTA', url: '' },
        { title: '🔕 Ahora no', tipo: 'RESPUESTA', url: '' },
      ]);
    } else if (preset === 'VER_DESTINO') {
      const dest = leerDestinoPushFormulario();
      _setBotonesCtaEnDom([
        { title: '🔗 Abrir ahora', tipo: 'URL', url: dest.url || '/' },
        { title: '', tipo: 'RESPUESTA', url: '' },
      ]);
    }
    actualizarPreviewCelularPushMpMvp();
  }

  function aplicarPlantillaPushMpMvp(clave) {
    const tpl = PUSH_TEMPLATES[clave];
    if (!tpl) return;
    const selCat = document.getElementById('selMpMvpNotifCat');
    const selDest = document.getElementById('selMpMvpPushDestTipo');
    const inpLink = document.getElementById('inpMpMvpPushDestLink');
    const inpTit = document.getElementById('inpMpMvpNotifTitulo');
    const txtMsg = document.getElementById('txtMpMvpNotifMsg');
    const selCta = document.getElementById('selMpMvpPushCtaPreset');
    const ed = document.getElementById('wrapMpMvpPushCtaEditor');

    if (selCat) selCat.value = tpl.categoria;
    if (selDest) selDest.value = tpl.dest_tipo || 'INICIO';
    if (inpLink && tpl.url_externa) inpLink.value = tpl.url_externa;
    if (inpTit) inpTit.value = tpl.titulo;
    if (txtMsg) txtMsg.value = tpl.mensaje;
    toggleDestinoPushMpMvp();

    if (selCta) selCta.value = tpl.cta_preset || 'NINGUNA';
    if (ed) ed.style.display = (tpl.acciones && tpl.acciones.length > 0) ? 'grid' : 'none';
    _setBotonesCtaEnDom(tpl.acciones || []);

    if (clave === 'reactivacion') {
      const selAlc = document.getElementById('selMpMvpNotifAlcance');
      const selSeg = document.getElementById('selMpMvpPushSegTipo');
      if (selAlc) selAlc.value = 'SEGMENTO';
      if (selSeg) selSeg.value = 'SIN_COMPRAS_RECIENTES';
      toggleAlcanceNotifMpMvp();
    }
    actualizarPreviewCelularPushMpMvp();
    toast('⚡ Plantilla con acciones CTA cargada. Podés personalizarla antes de enviar.');
  }

  function actualizarPreviewCelularPushMpMvp() {
    const tit = (document.getElementById('inpMpMvpNotifTitulo')?.value || '').trim();
    const msg = (document.getElementById('txtMpMvpNotifMsg')?.value || '').trim();
    const dest = leerDestinoPushFormulario();
    const acciones = leerAccionesCtaPushFormulario();
    const elTit = document.getElementById('mpMvpPhonePrevTitle');
    const elBody = document.getElementById('mpMvpPhonePrevBody');
    const elUrl = document.getElementById('mpMvpPhonePrevUrl');
    const elActs = document.getElementById('mpMvpPhonePrevActions');
    const elCt = document.getElementById('lblMpMvpPushTitCount');
    const elCm = document.getElementById('lblMpMvpPushMsgCount');
    if (elTit) elTit.textContent = tit || 'Título de tu campaña push';
    if (elBody) elBody.textContent = msg || 'Acá vas a ver en tiempo real cómo les llegará el aviso y los botones CTA en su celular.';
    if (elUrl) elUrl.textContent = dest.label;
    if (elActs) {
      if (acciones.length > 0) {
        elActs.style.display = 'flex';
        elActs.innerHTML = acciones.map((a) => `<span class="mpmvp-push-phone-act">${esc(a.title)}</span>`).join('');
      } else {
        elActs.style.display = 'none';
        elActs.innerHTML = '';
      }
    }
    if (elCt) elCt.textContent = `(${tit.length}/140)`;
    if (elCm) elCm.textContent = `(${msg.length}/1200)`;

    // Vista previa de Tarjeta Apilable en Inicio
    const homeOn = Boolean(document.getElementById('chkMpMvpNotifHome')?.checked);
    const homeWrap = document.getElementById('mpMvpHomeCardPrevWrap');
    if (homeWrap) homeWrap.style.display = homeOn ? 'block' : 'none';
    const homeCard = document.getElementById('mpMvpHomeCardPrev');
    if (homeCard && homeOn) {
      const col = document.getElementById('selMpMvpHomeColor')?.value || '#0F2744';
      const img = (document.getElementById('inpMpMvpHomeImg')?.value || '').trim();
      const cta = (document.getElementById('inpMpMvpHomeCta')?.value || '').trim();
      homeCard.style.backgroundColor = col;
      homeCard.style.backgroundImage = img
        ? `linear-gradient(125deg,rgba(15,39,68,0.88),rgba(15,39,68,0.35)),url("${img.replace(/"/g, '')}")`
        : 'none';
      const hTit = document.getElementById('mpMvpHomeCardPrevTitle');
      const hMsg = document.getElementById('mpMvpHomeCardPrevMsg');
      const hCta = document.getElementById('mpMvpHomeCardPrevCta');
      if (hTit) hTit.textContent = tit || 'Título de la novedad';
      if (hMsg) hMsg.textContent = (msg || 'Subtítulo breve de la promoción o aviso...').slice(0, 95);
      if (hCta) hCta.textContent = `${cta || 'Conocer más'} →`;
    }
  }

  function toggleHomeCardCampanaMpMvp() {
    const on = Boolean(document.getElementById('chkMpMvpNotifHome')?.checked);
    const cfg = document.getElementById('wrapMpMvpHomeCardCfg');
    if (cfg) cfg.style.display = on ? 'grid' : 'none';
    actualizarPreviewCelularPushMpMvp();
  }

  function cargarImagenHomeCampanaMpMvp(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxW = 860;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          const inp = document.getElementById('inpMpMvpHomeImg');
          if (inp) inp.value = dataUrl;
          actualizarPreviewCelularPushMpMvp();
          toast('🖼️ Imagen optimizada y cargada para la tarjeta de Inicio.');
        } catch (err) {
          toast(`⚠️ No se pudo procesar la imagen: ${err.message}`);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  function limpiarImagenHomeCampanaMpMvp() {
    const inp = document.getElementById('inpMpMvpHomeImg');
    const file = document.getElementById('fileMpMvpHomeImg');
    if (inp) inp.value = '';
    if (file) file.value = '';
    actualizarPreviewCelularPushMpMvp();
  }

  function aplicarFiltroSuscriptosPushMpMvp() {
    state.filtroPushSub.q = document.getElementById('inpMpMvpFiltroPushSubQ')?.value || '';
    state.filtroPushSub.plataforma = document.getElementById('selMpMvpFiltroPushSubPlat')?.value || 'TODAS';
    state.filtroPushSub.solo_activos = Boolean(document.getElementById('chkMpMvpFiltroPushSubAct')?.checked);
    renderPanelNotificaciones();
  }

  async function enviarPushPruebaSuscriptoMpMvp(subId, nombre) {
    try {
      toast(`⚡ Enviando push de prueba a ${nombre || 'dispositivo'}...`);
      await apiMvp(`/admin/push/suscriptos/${encodeURIComponent(subId)}/test`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      toast(`✅ Push de prueba entregado al servidor para ${nombre || 'el asociado'}.`);
      await cargarNotificaciones();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function prepararCampanaParaDniMpMvp(dni) {
    state.pushDraft = { alcance: 'ESPECIFICA', dni: String(dni || '').trim() };
    state.pushSubtab = 'crear';
    renderPanelNotificaciones();
  }

  async function eliminarSuscripcionPushMpMvp(subId) {
    if (!window.confirm('¿Quitar esta suscripción de dispositivo? El asociado deberá volver a activar alertas en la app si desea recibirlas.')) return;
    try {
      await apiMvp(`/admin/push/suscriptos/${encodeURIComponent(subId)}`, { method: 'DELETE' });
      toast('🗑️ Suscripción eliminada.');
      await cargarNotificaciones();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function limpiarSesionesAntiguasPushMpMvp() {
    if (!window.confirm('¿Depurar sesiones Push antiguas, duplicadas o inactivas? Se conservará únicamente la sesión vigente de cada dispositivo activo.')) return;
    try {
      const res = await apiMvp('/admin/push/limpiar-antiguas?eliminar_inactivas=true', { method: 'POST' });
      toast(
        `✅ Padrón depurado: ${res.vigentes || 0} dispositivos vigentes · ${res.eliminadas_inactivas || 0} sesiones antiguas eliminadas.`
      );
      await cargarNotificaciones();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function abrirDetalleCampanaPushMpMvp(campanaId) {
    try {
      const res = await apiMvp(`/admin/push/campanas/${encodeURIComponent(campanaId)}/detalle`);
      state.pushCampanaDetalle = res;
      renderPanelNotificaciones();
    } catch (err) {
      toast(`⚠️ No se pudo cargar el detalle: ${err.message}`);
    }
  }

  function cerrarDetalleCampanaPushMpMvp() {
    state.pushCampanaDetalle = null;
    renderPanelNotificaciones();
  }

  function duplicarCampanaPushMpMvp(campanaId) {
    const camps = (state.pushEstado && state.pushEstado.campanas) || [];
    const found = camps.find((c) => String(c.id) === String(campanaId)) || (state.pushCampanaDetalle && state.pushCampanaDetalle.campana);
    if (!found) return;
    state.pushCampanaDetalle = null;
    state.pushDraft = {
      alcance: found.segmento_tipo === 'TODOS' ? 'GLOBAL' : (found.segmento_tipo === 'ESPECIFICA' ? 'ESPECIFICA' : 'SEGMENTO'),
      dni: (found.segmento_json && found.segmento_json.dni) || '',
      categoria: found.categoria || 'PROMO',
      url_destino: found.url_destino || '/',
      acciones: Array.isArray(found.acciones) ? found.acciones : [],
      titulo: found.titulo || '',
      mensaje: found.mensaje || '',
      mostrar_en_home: Boolean(found.mostrar_en_home),
      imagen_url: found.imagen_url || '',
      color_fondo: found.color_fondo || '#0F2744',
      cta_texto: found.cta_texto || '',
    };
    state.pushSubtab = 'crear';
    renderPanelNotificaciones();
    toast('📋 Campaña duplicada en el compositor.');
  }

  async function toggleCampanaHomeMpMvp(campanaId, activar) {
    try {
      await apiMvp(`/admin/push/campanas/${encodeURIComponent(campanaId)}/home`, {
        method: 'PATCH',
        body: JSON.stringify({ mostrar_en_home: Boolean(activar) }),
      });
      toast(activar ? '🏠 Tarjeta activada en el Inicio de la App.' : '🏠 Tarjeta ocultada del Inicio.');
      await cargarNotificaciones();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function eliminarCampanaPushMpMvp(campanaId) {
    if (!window.confirm('¿Eliminar esta campaña y sus métricas del historial?')) return;
    try {
      await apiMvp(`/admin/push/campanas/${encodeURIComponent(campanaId)}`, { method: 'DELETE' });
      toast('🗑️ Campaña eliminada.');
      await cargarNotificaciones();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function toggleReglaSegmentoPushMpMvp() {
    const alc = document.getElementById('selMpMvpNotifAlcance')?.value || 'GLOBAL';
    const isSeg = alc === 'SEGMENTO';
    const tipo = document.getElementById('selMpMvpPushSegTipo')?.value || 'ACTIVOS';
    const show = (id, cond, disp = 'flex') => {
      const el = document.getElementById(id);
      if (el) el.style.display = cond ? disp : 'none';
    };
    show('wrapMpMvpPushSegMonto', isSeg && tipo === 'CON_SALDO');
    show('wrapMpMvpPushSegDias', isSeg && tipo === 'SIN_COMPRAS_RECIENTES');
    show('wrapMpMvpPushSegCom', isSeg && tipo === 'COMPRO_EN_COMERCIO');
    show('wrapMpMvpPushSegRubro', isSeg && tipo === 'COMPRO_EN_RUBRO');
    show('wrapMpMvpPushSegLinea', isSeg && (tipo === 'CON_LINEA' || tipo === 'SIN_LINEA'));
    show('wrapMpMvpPushSegSector', isSeg && tipo === 'SECTOR_LABORAL');
    show('wrapMpMvpPushSegCondicion', isSeg && tipo === 'CONDICION_LABORAL');
    show('wrapMpMvpPushSegLocalidad', isSeg && tipo === 'LOCALIDAD');
    show('wrapMpMvpPushSegOrganismo', isSeg && tipo === 'ORGANISMO');
    show('wrapMpMvpPushSegFamilia', isSeg && tipo === 'CON_GRUPO_FAMILIAR');
    show('wrapMpMvpPushSegComb', isSeg && tipo === 'PERFIL_COMBINADO', 'grid');
    show('wrapMpMvpPushSegPlat', isSeg && tipo === 'PLATAFORMA');
    if (isSeg) previsualizarSegmentoPushMpMvp();
  }

  function toggleAlcanceNotifMpMvp() {
    const alc = document.getElementById('selMpMvpNotifAlcance')?.value || 'GLOBAL';
    const wrapDni = document.getElementById('wrapMpMvpNotifDni');
    const wrapWa = document.getElementById('wrapMpMvpNotifWa');
    const wrapSeg = document.getElementById('wrapMpMvpPushSegTipo');
    const wrapCamp = document.getElementById('wrapMpMvpNotifCamp');
    const chkPush = document.getElementById('chkMpMvpNotifPush');
    if (wrapDni) wrapDni.style.display = alc === 'ESPECIFICA' ? 'flex' : 'none';
    if (wrapWa) wrapWa.style.display = alc === 'ESPECIFICA' ? 'inline-flex' : 'none';
    if (wrapSeg) wrapSeg.style.display = alc === 'SEGMENTO' ? 'flex' : 'none';
    if (wrapCamp) wrapCamp.style.display = alc === 'SEGMENTO' ? 'inline-flex' : 'none';
    if (alc === 'SEGMENTO' && chkPush) chkPush.checked = true;
    toggleReglaSegmentoPushMpMvp();
    previsualizarSegmentoPushMpMvp();
  }

  async function previsualizarSegmentoPushMpMvp() {
    const txt = document.getElementById('mpMvpPushPreviewTxt');
    if (!txt) return;
    const { alcance, dni, segmento } = leerSegmentoPushFormulario();
    if (alcance === 'ESPECIFICA' && !dni) {
      txt.innerHTML = '🎯 Ingresá el DNI del asociado para verificar si tiene Push activo.';
      return;
    }
    txt.innerHTML = '⏳ Calculando audiencia Push...';
    try {
      const res = await apiMvp('/admin/push/segmento-preview', {
        method: 'POST',
        body: JSON.stringify({ alcance, dni: dni || undefined, segmento }),
      });
      const pl = res.por_plataforma || {};
      txt.innerHTML = `🎯 <strong>${esc(res.segmento_label || 'Audiencia')}</strong>: <strong>${esc(res.asociados_unicos || 0)} asociados</strong> · <strong>${esc(res.dispositivos || 0)} dispositivos</strong> (🤖 ${esc(pl.android || 0)} · 🍎 ${esc(pl.ios || 0)} · 💻 ${esc(pl.desktop || 0)})`;
    } catch (err) {
      txt.innerHTML = `⚠️ No se pudo calcular la audiencia: ${esc(err.message)}`;
    }
  }

  async function refrescarMetricasPushMpMvp() {
    try {
      await cargarNotificaciones();
      toast('✅ Métricas y padrón Push actualizados.');
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function toggleVigenciaNotifMpMvp() {
    const val = document.getElementById('selMpMvpNotifVigencia')?.value || '30';
    const wrap = document.getElementById('wrapMpMvpNotifExpiraFecha');
    if (wrap) wrap.style.display = val === 'FECHA' ? 'flex' : 'none';
  }

  async function enviarNotificacionMpMvp(ev) {
    ev.preventDefault();
    const { alcance, dni, segmento } = leerSegmentoPushFormulario();
    const destTipo = document.getElementById('selMpMvpPushDestTipo')?.value || 'INICIO';
    const dest = leerDestinoPushFormulario();
    if (destTipo === 'LINK' && (!dest.url || !dest.url.startsWith('https://'))) {
      toast('⚠️ Ingresá una URL externa válida que empiece con https://');
      return;
    }
    const vigSel = document.getElementById('selMpMvpNotifVigencia')?.value || '30';
    let duracionDias = 30;
    let expiraEn = null;
    if (vigSel === 'FECHA') {
      const fVal = (document.getElementById('inpMpMvpNotifExpiraFecha')?.value || '').trim();
      if (!fVal) {
        toast('⚠️ Elegí la fecha exacta de vencimiento de la notificación.');
        return;
      }
      duracionDias = null;
      expiraEn = fVal;
    } else {
      duracionDias = Number(vigSel);
    }
    const acciones = leerAccionesCtaPushFormulario();
    const mostrarEnHome = Boolean(document.getElementById('chkMpMvpNotifHome')?.checked);
    const enviarPush = Boolean(document.getElementById('chkMpMvpNotifPush')?.checked) || (alcance === 'SEGMENTO' && !mostrarEnHome);
    const homeImg = (document.getElementById('inpMpMvpHomeImg')?.value || '').trim();
    const homeColor = document.getElementById('selMpMvpHomeColor')?.value || '#0F2744';
    const homeCta = (document.getElementById('inpMpMvpHomeCta')?.value || '').trim();
    const payload = {
      alcance,
      dni: alcance === 'ESPECIFICA' ? dni : undefined,
      categoria: document.getElementById('selMpMvpNotifCat')?.value || 'NOVEDAD',
      titulo: (document.getElementById('inpMpMvpNotifTitulo')?.value || '').trim(),
      mensaje: (document.getElementById('txtMpMvpNotifMsg')?.value || '').trim(),
      enviar_whatsapp: alcance === 'ESPECIFICA' && Boolean(document.getElementById('chkMpMvpNotifWa')?.checked),
      enviar_push: enviarPush,
      publicar_en_campanita: alcance !== 'SEGMENTO' || Boolean(document.getElementById('chkMpMvpNotifCamp')?.checked),
      url_destino: dest.url || '/',
      acciones,
      segmento,
      duracion_dias: duracionDias,
      expira_en: expiraEn,
      mostrar_en_home: mostrarEnHome,
      imagen_url: mostrarEnHome ? (homeImg || null) : null,
      color_fondo: mostrarEnHome ? homeColor : '#0F2744',
      cta_texto: mostrarEnHome ? (homeCta || null) : null,
    };
    return mpMvpRunAction(
      {
        key: 'enviar_notif_push',
        ev,
        busyLabel: enviarPush ? 'Lanzando campaña...' : 'Publicando...',
        modalTitle: enviarPush ? 'Lanzando campaña Push...' : 'Publicando notificación...',
        modalSub: 'Procesando destinatarios y registrando la publicación en Mutual Modelo APP.',
      },
      async () => {
        try {
          const res = await apiMvp('/admin/notificaciones', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          if (res && res.campana_push) {
            const obj = Number(res.campana_push.total_objetivo || 0);
            if (res.campana_push.estado === 'SOLO_INICIO') {
              toast('🏠 Tarjeta publicada en el Inicio de la App del Asociado.');
            } else {
              toast(obj > 0
                ? `🚀 Campaña lanzada y encolada para ${obj} dispositivo(s) Push${mostrarEnHome ? ' + Tarjeta en Inicio' : ''}.`
                : `✅ Publicada${mostrarEnHome ? ' en Inicio de la App' : ''} (0 dispositivos suscriptos en ese segmento).`);
            }
            state.pushSubtab = 'campanas';
          } else {
            toast('✅ Notificación publicada en la app.');
          }
          state.pushDraft = {};
          await cargarNotificaciones();
        } catch (err) {
          toast(`⚠️ ${err.message}`);
        }
      }
    );
  }

  async function eliminarNotificacionMpMvp(id) {
    if (!window.confirm('¿Eliminar esta notificación? Dejará de mostrarse en la app.')) return;
    try {
      await apiMvp(`/admin/notificaciones/${encodeURIComponent(id)}`, { method: 'DELETE' });
      toast('✅ Notificación eliminada.');
      await cargarNotificaciones();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  // ==========================================================================
  // SUBTAB 7: CUENTAS CORRIENTES (LIBRO CONTABLE + CICLOS + CONCILIACIÓN FIFO)
  // ==========================================================================
  function renderPanelCiclosCtacte() {
    if (!state.ctactePanelCiclosAbierto) return '';
    const def = state.ctacteCiclos.find((c) => c.clave === 'DEFAULT') || { dia_cierre: 19, dia_vencimiento: 1 };
    const listaHtml = state.ctacteCiclos.length === 0
      ? '<span class="mpmvp-cell-sub">Usando regla por defecto: cierre día 19, vencimiento día 1 del mes siguiente.</span>'
      : state.ctacteCiclos.map((c) => `
          <span class="mpmvp-badge ${c.clave === 'DEFAULT' ? 'mpmvp-badge--indigo' : 'mpmvp-badge--neutral'}" style="margin-right:6px;margin-bottom:4px;">
            ${esc(c.clave)}: cierre día ${esc(c.dia_cierre)} → vto día ${esc(c.dia_vencimiento)}${c.observaciones ? ` (${esc(c.observaciones)})` : ''}
          </span>
        `).join('');

    return `
      <div class="mpmvp-form-card" style="border-color:#cbd5e1;background:#f8fafc;">
        <div class="mpmvp-form-head">
          <h4>Configurar Fechas de Cierre Mensual y Vencimiento</h4>
          <button type="button" class="mpmvp-btn-ghost" onclick="window.togglePanelCiclosCtacteMpMvp(false)">Cerrar</button>
        </div>
        <p class="mpmvp-cell-sub" style="margin:0 0 0.7rem 0;">
          Definí la regla general (<code>DEFAULT</code>) o una excepción puntual para un mes específico (ej. <code>2026-12</code> si cae feriado). Las compras realizadas hasta el día de cierre vencen el día de vencimiento del mes siguiente.
        </p>
        <form onsubmit="window.guardarCicloCtacteMpMvp(event)" class="mpmvp-form-grid">
          <label class="mpmvp-field">
            <span>Regla / Mes (DEFAULT o YYYY-MM) *</span>
            <input type="text" id="inpMpMvpCicloClave" value="DEFAULT" required placeholder="DEFAULT o 2026-12" />
          </label>
          <label class="mpmvp-field">
            <span>Día de Cierre (1–28) *</span>
            <input type="number" id="inpMpMvpCicloCierre" min="1" max="28" required value="${esc(def.dia_cierre || 19)}" />
          </label>
          <label class="mpmvp-field">
            <span>Día de Vencimiento mes sig. (1–28) *</span>
            <input type="number" id="inpMpMvpCicloVto" min="1" max="28" required value="${esc(def.dia_vencimiento || 1)}" />
          </label>
          <label class="mpmvp-field">
            <span>Observaciones</span>
            <input type="text" id="inpMpMvpCicloObs" placeholder="Ej: Feriado trasladado" />
          </label>
          <div class="mpmvp-form-actions">
            <button type="submit" class="mp-btn mp-btn-primary">Guardar Ciclo</button>
          </div>
        </form>
        <div style="margin-top:0.75rem;display:flex;flex-wrap:wrap;gap:4px;">${listaHtml}</div>
      </div>
    `;
  }

  function renderPreviewConciliacionFifo() {
    const p = state.ctacteConcPreview;
    if (!p) return '';
    const errHtml = (p.errores && p.errores.length > 0)
      ? `<div style="margin-top:0.65rem;padding:0.6rem 0.75rem;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:0.8rem;">
           <strong>⚠️ Observaciones / Filas omitidas (${esc(p.errores.length)}):</strong>
           <ul style="margin:4px 0 0 18px;padding:0;">
             ${p.errores.slice(0, 12).map((e) => `<li>Fila ${esc(e.fila || '—')}${e.dni ? ` (DNI ${esc(e.dni)})` : ''}: ${esc(e.error || '')}</li>`).join('')}
           </ul>
         </div>`
      : '';

    const filasHtml = (!p.detalle_filas || p.detalle_filas.length === 0)
      ? `<tr><td colspan="6" class="mpmvp-empty-cell">No se encontraron filas válidas para imputar.</td></tr>`
      : p.detalle_filas.map((f) => {
          const apps = (f.aplicaciones || []).map((a) => `
            <div style="font-size:11px;color:#334155;">
              • Cuota <strong>${esc(a.cuota_label)}</strong> (Vto ${esc(fmtFechaCortaAr(a.fecha_vencimiento))})
              ${a.nro_orden_compra ? `· OC ${esc(a.nro_orden_compra)}` : (a.nro_comprobante ? `· ${esc(a.nro_comprobante)}` : '')}
              → <strong>${esc(fmtArs(a.imputado))}</strong>
              <span class="mpmvp-badge ${a.nuevo_estado === 'CONCILIADA' ? 'mpmvp-badge--ok' : 'mpmvp-badge--warn'}" style="font-size:10px;padding:1px 6px;">${esc(a.nuevo_estado)}</span>
            </div>
          `).join('') || '<span class="mpmvp-cell-sub">Sin cuotas abiertas</span>';
          return `
            <tr>
              <td class="mpmvp-mono">${esc(f.fila)}</td>
              <td>
                <div class="mpmvp-cell-main">${esc(f.asociado_nombre || '—')}</div>
                <div class="mpmvp-cell-sub mpmvp-mono">DNI ${esc(f.dni)}${f.periodo ? ` · Per. ${esc(f.periodo)}` : ''}</div>
              </td>
              <td class="mpmvp-mono">${esc(fmtArs(f.importe_archivo))}</td>
              <td class="mpmvp-mono" style="color:#15803d;font-weight:700;">${esc(fmtArs(f.imputado))}</td>
              <td class="mpmvp-mono" style="color:${Number(f.excedente || 0) > 0.01 ? '#b45309' : '#64748b'};">${esc(fmtArs(f.excedente))}</td>
              <td>${apps}</td>
            </tr>
          `;
        }).join('');

    const asocUpdHtml = (p.asociados_updates && p.asociados_updates.length > 0)
      ? `<div style="margin-top:0.75rem;">
           <strong style="font-size:0.82rem;color:#0f2744;">💳 Liberación automática de cupo por asociado (${esc(p.asociados_updates.length)}):</strong>
           <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
             ${p.asociados_updates.slice(0, 15).map((u) => `
               <span class="mpmvp-badge mpmvp-badge--ok" style="font-size:11px;">
                 DNI ${esc(u.dni)}: +${esc(fmtArs(u.cupo_liberado_efectivo))} (Nuevo disp.: ${esc(fmtArs(u.cupo_nuevo))})${!u.quedan_mora ? ' · Al día' : ' · Queda mora'}
               </span>
             `).join('')}
           </div>
         </div>`
      : '';

    const puedeConfirmar = Number(p.monto_total_imputado || 0) > 0;

    return `
      <div style="margin-top:0.9rem;padding:0.85rem;border-radius:10px;background:#ffffff;border:1px solid #93c5fd;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:0.65rem;">
          <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
            <strong style="font-size:0.88rem;color:#0f2744;">Previsualización FIFO (Dry Run)</strong>
            <span class="mpmvp-badge mpmvp-badge--neutral">Filas: ${esc(p.filas_procesadas || 0)}</span>
            <span class="mpmvp-badge mpmvp-badge--ok">Conciliadas: ${esc(p.cuotas_conciliadas || 0)}</span>
            <span class="mpmvp-badge mpmvp-badge--warn">Parciales: ${esc(p.cuotas_parciales || 0)}</span>
            <span class="mpmvp-badge mpmvp-badge--indigo">Imputado: ${esc(fmtArs(p.monto_total_imputado))}</span>
            <span class="mpmvp-badge mpmvp-badge--ok">Cupo a liberar: ${esc(fmtArs(p.cupo_total_liberado))}</span>
          </div>
          ${puedeConfirmar
            ? `<button type="button" class="mp-btn mp-btn-success" onclick="window.ejecutarConciliacionCtacteMpMvp(false)">✅ 2. Confirmar Conciliación y Liberar Cupo</button>`
            : `<span class="mpmvp-badge mpmvp-badge--warn">Sin saldo imputable para confirmar</span>`}
        </div>
        ${errHtml}
        ${asocUpdHtml}
        <div class="mpmvp-table-wrap" style="margin-top:0.65rem;max-height:280px;overflow:auto;">
          <table class="mpmvp-table">
            <thead>
              <tr>
                <th>Fila</th>
                <th>Asociado</th>
                <th>Archivo</th>
                <th>Imputado</th>
                <th>Excedente</th>
                <th>Imputación FIFO (más antigua → más nueva)</th>
              </tr>
            </thead>
            <tbody>${filasHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderPanelConciliacionFifo() {
    if (!state.ctactePanelConcAbierto) return '';
    const mesActual = new Date().toISOString().slice(0, 7);
    const lotesHtml = state.ctacteConciliaciones.length === 0
      ? ''
      : `<div style="margin-top:0.85rem;border-top:1px solid #cbd5e1;padding-top:0.65rem;">
           <strong style="font-size:0.8rem;color:#475569;">Últimos lotes conciliados</strong>
           <div style="display:flex;flex-direction:column;gap:4px;margin-top:5px;font-size:11.5px;color:#334155;">
             ${state.ctacteConciliaciones.slice(0, 6).map((l) => `
               <div>
                 • <strong>${esc(l.fecha || '')}</strong> · ${esc(l.fuente || '')} (${esc(l.archivo_nombre || 'lote')})
                 · Período <code>${esc(l.periodo || '—')}</code>
                 · <strong>${esc(l.cuotas_conciliadas || 0)}</strong> conc. / <strong>${esc(l.cuotas_parciales || 0)}</strong> parc.
                 · Cobrado <strong>${esc(fmtArs(l.monto_total_cobrado))}</strong>
                 · Cupo liberado <strong style="color:#15803d;">${esc(fmtArs(l.cupo_total_liberado))}</strong>
                 · 👤 ${esc(l.ejecutado_por || 'Mutual')}
               </div>
             `).join('')}
           </div>
         </div>`;

    return `
      <div class="mpmvp-form-card" style="border-color:#93c5fd;background:#f8fbff;">
        <div class="mpmvp-form-head">
          <h4>Conciliación Automática de Cobros FIFO (Excel / CSV / Google Sheets)</h4>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="mpmvp-btn-sm" onclick="window.descargarPlantillaConcCtacteMpMvp()">Plantilla CSV</button>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.togglePanelConcCtacteMpMvp(false)">Cerrar</button>
          </div>
        </div>
        <p class="mpmvp-cell-sub" style="margin:0 0 0.7rem 0;">
          Subí tu planilla de cobranzas (Fedem-Vikingo / retención) con columnas <strong>DNI + Importe + Período</strong>. El motor imputa automáticamente de la cuota más antigua a la más nueva (FIFO), soporta <strong>pagos parciales</strong>, libera cupo proporcional en global y sublímite, regulariza mora y avisa por campanita al asociado.
        </p>
        <div class="mpmvp-form-grid">
          <label class="mpmvp-field">
            <span>1. Subir Archivo Excel (.xlsx) o CSV</span>
            <input type="file" id="inpMpMvpConcFile" accept=".xlsx,.csv,.txt" />
          </label>
          <label class="mpmvp-field">
            <span>2. O pegar Link de Google Sheets público</span>
            <input type="url" id="inpMpMvpConcSheet" placeholder="https://docs.google.com/spreadsheets/d/..." />
          </label>
          <label class="mpmvp-field">
            <span>Período de Cobranza (YYYY-MM)</span>
            <input type="month" id="inpMpMvpConcPeriodo" value="${esc(mesActual)}" />
          </label>
          <label class="mpmvp-field" style="grid-column:1/-1;">
            <span>3. O pegar filas directo (DNI;Importe;Período)</span>
            <textarea id="txtMpMvpConcRaw" rows="3" placeholder="30111222;15000.00;2026-12&#10;28444555;22500.00;2026-12"></textarea>
          </label>
          <div class="mpmvp-form-actions">
            <button type="button" class="mp-btn mp-btn-primary" onclick="window.ejecutarConciliacionCtacteMpMvp(true)">1. Previsualizar Imputación FIFO</button>
          </div>
        </div>
        ${renderPreviewConciliacionFifo()}
        ${lotesHtml}
      </div>
    `;
  }

  function renderPanelCuentasCorrientes() {
    const panel = document.getElementById('mpMvpPanel_ctacte');
    if (!panel) return;

    const k = state.ctacteKpis || { total_cuotas: 0, saldo_pendiente: 0, saldo_mora: 0, total_cobrado: 0 };
    const prox = state.ctacteProximoCierre;

    const rowsHtml = state.ctacteCuotas.length === 0
      ? `<tr><td colspan="8" class="mpmvp-empty-cell">No hay cuotas registradas con el filtro actual. Si ya tenés ventas aprobadas anteriores a Fase 3, tocá <strong>Sincronizar</strong> para generar el calendario automáticamente.</td></tr>`
      : state.ctacteCuotas.map((c) => {
          const est = c.estado || 'PENDIENTE';
          const badgeCls = est === 'CONCILIADA'
            ? 'mpmvp-badge--ok'
            : (est === 'MORA' ? 'mpmvp-badge--danger' : (est === 'PARCIAL' ? 'mpmvp-badge--warn' : (est === 'ANULADA' ? 'mpmvp-badge--neutral' : 'mpmvp-badge--indigo')));
          const abierta = est === 'PENDIENTE' || est === 'PARCIAL' || est === 'MORA';
          return `
            <tr>
              <td>
                <div class="mpmvp-cell-main mpmvp-mono">${esc(c.fecha_vencimiento_ar || fmtFechaCortaAr(c.fecha_vencimiento))}</div>
                <div class="mpmvp-cell-sub">Cierre: ${esc(c.fecha_cierre_ar || fmtFechaCortaAr(c.fecha_cierre))}</div>
              </td>
              <td>
                <div class="mpmvp-cell-main">${esc(c.asociado_nombre || '—')}</div>
                <div class="mpmvp-cell-sub mpmvp-mono">
                  DNI ${esc(c.asociado_dni || '—')}
                  ${c.asociado_estado_mora === 'ADEUDA_CONSUMOS' ? ' · <span style="color:#b91c1c;font-weight:700;">Adeuda</span>' : ''}
                </div>
              </td>
              <td>
                <div class="mpmvp-cell-main mpmvp-mono">${c.nro_orden_compra ? `OC ${esc(c.nro_orden_compra)}` : esc(c.nro_comprobante || '—')}</div>
                <div class="mpmvp-cell-sub mpmvp-mono">${c.nro_orden_compra ? esc(c.nro_comprobante || '') : 'Sin N° OC'}</div>
              </td>
              <td><div class="mpmvp-cell-main">${esc(c.comercio_nombre || '—')}</div></td>
              <td><span class="mpmvp-badge mpmvp-badge--neutral">${esc(c.nro_cuota)} / ${esc(c.total_cuotas)}</span></td>
              <td>
                <div class="mpmvp-cell-main mpmvp-mono">${esc(fmtArs(c.importe))}</div>
                <div class="mpmvp-cell-sub mpmvp-mono">
                  Cob: ${esc(fmtArs(c.importe_cobrado))} · <strong style="color:${Number(c.saldo || 0) > 0.01 ? '#0f2744' : '#15803d'};">Saldo: ${esc(fmtArs(c.saldo))}</strong>
                </div>
              </td>
              <td>
                <span class="mpmvp-badge ${badgeCls}">${esc(est)}</span>
                ${c.conciliada_por ? `<div class="mpmvp-cell-sub" style="font-size:10.5px;">👤 ${esc(c.conciliada_por)}${c.conciliada_fecha ? ` · ${esc(c.conciliada_fecha)}` : ''}</div>` : ''}
              </td>
              <td class="mpmvp-actions-cell">
                ${abierta
                  ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--ok" onclick="window.conciliarCuotaManualMpMvp('${esc(c.id)}', ${Number(c.saldo || 0)}, '${esc(c.asociado_nombre || '')} (${esc(c.nro_cuota)}/${esc(c.total_cuotas)})')">✅ Cobro Manual</button>`
                  : '<span class="mpmvp-cell-sub">—</span>'}
              </td>
            </tr>
          `;
        }).join('');

    panel.innerHTML = `
      <div class="mpmvp-kpi-grid" style="margin-bottom:0.85rem;">
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Saldo Pendiente a Cobrar</span>
          <strong class="mpmvp-kpi-val">${esc(fmtArs(k.saldo_pendiente))}</strong>
          <span class="mpmvp-kpi-sub">${esc(k.total_cuotas || 0)} cuotas en vista</span>
        </div>
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Saldo en Mora (QR bloqueado)</span>
          <strong class="mpmvp-kpi-val" style="color:${Number(k.saldo_mora || 0) > 0 ? '#b91c1c' : '#0f2744'};">${esc(fmtArs(k.saldo_mora))}</strong>
          <span class="mpmvp-kpi-sub">Cuotas vencidas impagas</span>
        </div>
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Total Cobrado / Conciliado</span>
          <strong class="mpmvp-kpi-val" style="color:#15803d;">${esc(fmtArs(k.total_cobrado))}</strong>
          <span class="mpmvp-kpi-sub">Cupo liberado proporcionalmente</span>
        </div>
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Próximo Cierre / Vencimiento</span>
          <strong class="mpmvp-kpi-val" style="font-size:1.05rem;">${esc(prox ? prox.fecha_cierre_ar : 'Día 19')} → ${esc(prox ? prox.fecha_vencimiento_ar : 'Día 1')}</strong>
          <span class="mpmvp-kpi-sub">Regla activa: cierre día ${esc(prox ? prox.dia_cierre : 19)} · vto día ${esc(prox ? prox.dia_vencimiento : 1)}</span>
        </div>
      </div>

      <div class="mpmvp-card">
        <div class="mpmvp-toolbar">
          <div class="mpmvp-filters">
            <input type="text" id="inpMpMvpCtacteQ" value="${esc(state.filtroCtacte.q)}" placeholder="Asociado, DNI, N° Orden Madre, Comprobante..." onkeydown="if(event.key==='Enter'){window.aplicarFiltrosCtacteMpMvp();}" />
            <input type="month" id="inpMpMvpCtactePeriodo" value="${esc(state.filtroCtacte.periodo_vencimiento)}" title="Filtrar cuotas por mes de vencimiento" onchange="window.aplicarFiltrosCtacteMpMvp()" />
            <select id="selMpMvpCtacteEstado" onchange="window.aplicarFiltrosCtacteMpMvp()">
              <option value="TODAS" ${state.filtroCtacte.estado === 'TODAS' ? 'selected' : ''}>Estado cuota: Todas</option>
              <option value="PENDIENTE" ${state.filtroCtacte.estado === 'PENDIENTE' ? 'selected' : ''}>Pendientes</option>
              <option value="PARCIAL" ${state.filtroCtacte.estado === 'PARCIAL' ? 'selected' : ''}>Parciales</option>
              <option value="MORA" ${state.filtroCtacte.estado === 'MORA' ? 'selected' : ''}>En Mora</option>
              <option value="CONCILIADA" ${state.filtroCtacte.estado === 'CONCILIADA' ? 'selected' : ''}>✅ Conciliadas</option>
              <option value="ANULADA" ${state.filtroCtacte.estado === 'ANULADA' ? 'selected' : ''}>Anuladas</option>
            </select>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.aplicarFiltrosCtacteMpMvp()">Filtrar</button>
          </div>
          <div class="mpmvp-toolbar-actions" style="flex-wrap:wrap;">
            <button type="button" class="mp-btn mp-btn-primary" onclick="window.togglePanelConcCtacteMpMvp()">Conciliar Cobros (FIFO)</button>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.togglePanelCiclosCtacteMpMvp()">Ciclos (19 / 1)</button>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.sincronizarCuotasCtacteMpMvp()" title="Genera cuotas para ventas históricas aprobadas">Sincronizar</button>
            <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.marcarMoraCtacteMpMvp()">Marcar Mora</button>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.exportarLibroCtacteMpMvp()">CSV</button>
          </div>
        </div>

        ${renderPanelCiclosCtacte()}
        ${renderPanelConciliacionFifo()}

        <div id="mpMvpCtacteOrdenMadreBox" data-embebido="1"></div>

        <details class="ui-accordion" style="margin-top:0.9rem;border:1px solid #e2e8f0;border-radius:10px;padding:0.55rem 0.75rem;background:#f8fafc;">
          <summary style="cursor:pointer;font-size:0.82rem;font-weight:800;color:#0f2744;">Libro Detallado de Cuotas Individuales (${esc(state.ctacteCuotas.length)} cuotas)</summary>
          <div class="ui-accordion-body" style="margin-top:0.65rem;">
            <div class="mpmvp-table-wrap" style="background:#fff;">
              <table class="mpmvp-table">
                <thead>
                  <tr>
                    <th>Vencimiento / Cierre</th>
                    <th>Asociado</th>
                    <th>N° OC / Comprobante</th>
                    <th>Comercio</th>
                    <th>Cuota</th>
                    <th>Importe / Cobrado / Saldo</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
          </div>
        </details>
      </div>
    `;

    if (typeof global.renderCtaCteOrdenMadreEnMpMvp === 'function') {
      global.renderCtaCteOrdenMadreEnMpMvp('mpMvpCtacteOrdenMadreBox', { embebido: true });
    }
  }

  function aplicarFiltrosCtacteMpMvp() {
    state.filtroCtacte.periodo_vencimiento = document.getElementById('inpMpMvpCtactePeriodo')?.value || '';
    state.filtroCtacte.estado = document.getElementById('selMpMvpCtacteEstado')?.value || 'TODAS';
    state.filtroCtacte.q = (document.getElementById('inpMpMvpCtacteQ')?.value || '').trim();
    const tareas = [cargarCuentasCorrientes()];
    if (typeof global.cargarCtaCteOrdenMadreMpMvp === 'function') {
      tareas.push(global.cargarCtaCteOrdenMadreMpMvp(state.filtroCtacte.q));
    }
    Promise.all(tareas).catch((err) => toast(`⚠️ ${err.message}`));
  }

  function togglePanelCiclosCtacteMpMvp(force) {
    state.ctactePanelCiclosAbierto = typeof force === 'boolean' ? force : !state.ctactePanelCiclosAbierto;
    if (state.ctactePanelCiclosAbierto) state.ctactePanelConcAbierto = false;
    renderPanelCuentasCorrientes();
  }

  function togglePanelConcCtacteMpMvp(force) {
    state.ctactePanelConcAbierto = typeof force === 'boolean' ? force : !state.ctactePanelConcAbierto;
    if (state.ctactePanelConcAbierto) {
      state.ctactePanelCiclosAbierto = false;
    } else {
      state.ctacteConcPreview = null;
      state.ctacteLastSource = null;
    }
    renderPanelCuentasCorrientes();
  }

  async function guardarCicloCtacteMpMvp(ev) {
    ev.preventDefault();
    const payload = {
      clave: (document.getElementById('inpMpMvpCicloClave')?.value || 'DEFAULT').trim().toUpperCase(),
      dia_cierre: Number(document.getElementById('inpMpMvpCicloCierre')?.value || 19),
      dia_vencimiento: Number(document.getElementById('inpMpMvpCicloVto')?.value || 1),
      observaciones: (document.getElementById('inpMpMvpCicloObs')?.value || '').trim(),
    };
    try {
      await apiMvp('/admin/ciclos', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast(`✅ Regla de ciclo ${payload.clave} guardada (cierre ${payload.dia_cierre} → vto ${payload.dia_vencimiento}).`);
      await cargarCuentasCorrientes();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function descargarPlantillaConcCtacteMpMvp() {
    descargarConAuth('/admin/cuentas-corrientes/plantilla', 'plantilla_conciliacion_cobros.csv', false);
  }

  function exportarLibroCtacteMpMvp() {
    const qs = new URLSearchParams();
    if (state.filtroCtacte.periodo_vencimiento) qs.set('periodo_vencimiento', state.filtroCtacte.periodo_vencimiento);
    if (state.filtroCtacte.estado && state.filtroCtacte.estado !== 'TODAS') qs.set('estado', state.filtroCtacte.estado);
    if (state.filtroCtacte.q) qs.set('q', state.filtroCtacte.q);
    descargarConAuth(`/admin/cuentas-corrientes/export.csv?${qs.toString()}`, 'cuentas_corrientes_alianzas.csv', false);
  }

  async function sincronizarCuotasCtacteMpMvp() {
    return mpMvpRunAction(
      {
        key: 'ctacte_sync',
        busyLabel: 'Sincronizando...',
        modalTitle: 'Sincronizando cuotas históricas...',
        modalSub: 'Verificando ventas aprobadas y asegurando el cronograma de cuotas en Cuenta Corriente.',
      },
      async () => {
        try {
          const res = await apiMvp('/admin/cuentas-corrientes/sincronizar', { method: 'POST' });
          toast(`✅ Sincronización completada: ${res.cuotas_aseguradas || 0} cuota(s) aseguradas sobre ${res.ventas_procesadas || 0} ventas.`);
          await Promise.all([
            cargarCuentasCorrientes(),
            typeof global.cargarCtaCteOrdenMadreMpMvp === 'function' ? global.cargarCtaCteOrdenMadreMpMvp() : Promise.resolve(),
          ]);
        } catch (err) {
          toast(`⚠️ ${err.message}`);
        }
      }
    );
  }

  async function marcarMoraCtacteMpMvp() {
    if (!window.confirm('¿Detectar cuotas vencidas impagas, marcarlas en MORA y bloquear la generación de QR de los asociados deudores?')) return;
    return mpMvpRunAction(
      {
        key: 'ctacte_mora',
        busyLabel: 'Detectando mora...',
        modalTitle: 'Evaluando cuotas vencidas y mora...',
        modalSub: 'Actualizando estados de mora y bloqueos preventivos de QR.',
      },
      async () => {
        try {
          const res = await apiMvp('/admin/cuentas-corrientes/marcar-mora', { method: 'POST' });
          toast(`⚠️ Mora actualizada: ${res.cuotas_marcadas_mora || 0} cuota(s) vencidas · ${res.asociados_en_mora || 0} asociado(s) con deuda.`);
          await Promise.all([
            cargarCuentasCorrientes(),
            typeof global.cargarCtaCteOrdenMadreMpMvp === 'function' ? global.cargarCtaCteOrdenMadreMpMvp() : Promise.resolve(),
            cargarAsociados(),
            cargarResumen(),
          ]);
        } catch (err) {
          toast(`⚠️ ${err.message}`);
        }
      }
    );
  }

  async function ejecutarConciliacionCtacteMpMvp(soloValidar) {
    let source = null;
    if (soloValidar) {
      const fileInput = document.getElementById('inpMpMvpConcFile');
      const file = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
      const sheetUrl = (document.getElementById('inpMpMvpConcSheet')?.value || '').trim();
      const rawText = (document.getElementById('txtMpMvpConcRaw')?.value || '').trim();
      const periodo = (document.getElementById('inpMpMvpConcPeriodo')?.value || '').trim();
      if (!file && !sheetUrl && !rawText) {
        toast('⚠️ Subí un archivo Excel/CSV, pegá un link de Google Sheets o ingresá filas DNI;Importe;Período.');
        return;
      }
      source = { file, sheetUrl, rawText, periodo };
      state.ctacteLastSource = source;
    } else {
      source = state.ctacteLastSource;
      if (!source) {
        toast('⚠️ Primero ejecutá la previsualización FIFO.');
        return;
      }
      if (!window.confirm('¿Confirmar la conciliación FIFO, actualizar las cuotas y liberar el cupo automáticamente a los asociados?')) return;
    }

    const fd = new FormData();
    if (source.file) fd.append('file', source.file);
    if (source.sheetUrl) fd.append('google_sheet_url', source.sheetUrl);
    if (source.rawText) fd.append('raw_text', source.rawText);
    fd.append('periodo', source.periodo || '');
    fd.append('solo_validar', soloValidar ? 'true' : 'false');

    return mpMvpRunAction(
      {
        key: 'ctacte_conciliar_fifo',
        busyLabel: soloValidar ? 'Simulando FIFO...' : 'Conciliando...',
        modalTitle: soloValidar ? 'Simulando conciliación FIFO...' : 'Aplicando conciliación FIFO...',
        modalSub: soloValidar
          ? 'Cruzando DNI e importes cobrados contra las cuotas más antiguas sin modificar saldos.'
          : 'Imputando cobros, liberando cupo disponible y enviando comprobantes.',
      },
      async () => {
        try {
          const res = await apiMvp('/admin/cuentas-corrientes/conciliar', {
            method: 'POST',
            body: fd,
          });
          if (soloValidar) {
            state.ctacteConcPreview = res;
            toast(`🔍 Simulación FIFO lista: ${res.cuotas_conciliadas || 0} conciliada(s), ${res.cuotas_parciales || 0} parcial(es), cupo a liberar ${fmtArs(res.cupo_total_liberado)}.`);
            renderPanelCuentasCorrientes();
          } else {
            state.ctacteConcPreview = null;
            state.ctacteLastSource = null;
            toast(`✅ Conciliación aplicada: ${res.cuotas_conciliadas || 0} cuotas conciliadas y ${fmtArs(res.cupo_total_liberado)} de cupo liberado.`);
            actualizarVentanaProcesandoMpMvp('Refrescando cuentas corrientes y padrón...', 85);
            await Promise.all([
              cargarCuentasCorrientes(),
              typeof global.cargarCtaCteOrdenMadreMpMvp === 'function' ? global.cargarCtaCteOrdenMadreMpMvp() : Promise.resolve(),
              cargarAsociados(),
              cargarResumen(),
              cargarNotificaciones(),
            ]);
          }
        } catch (err) {
          toast(`⚠️ ${err.message}`);
        }
      }
    );
  }

  async function conciliarCuotaManualMpMvp(cuotaId, saldoActual, label) {
    const raw = window.prompt(
      `Registrar cobro manual para ${label}\nIngresá el importe cobrado (puede ser parcial; dejá el saldo completo para cancelar la cuota):`,
      String(Number(saldoActual || 0).toFixed(2))
    );
    if (raw === null) return;
    const monto = Number(String(raw).replace(',', '.'));
    if (!Number.isFinite(monto) || monto <= 0) {
      toast('⚠️ Ingresá un importe mayor a cero.');
      return;
    }
    const obs = window.prompt('Observación / Referencia de caja (opcional):', 'Cobro en ventanilla Mutual') || '';
    try {
      const res = await apiMvp(`/admin/cuentas-corrientes/cuotas/${encodeURIComponent(cuotaId)}/conciliar-manual`, {
        method: 'POST',
        body: JSON.stringify({ importe: monto, observacion: obs }),
      });
      toast(`✅ Cobro registrado (${fmtArs(monto)}). Cupo liberado: ${fmtArs(res.cupo_liberado || 0)}.`);
      await Promise.all([
        cargarCuentasCorrientes(),
        typeof global.cargarCtaCteOrdenMadreMpMvp === 'function' ? global.cargarCtaCteOrdenMadreMpMvp() : Promise.resolve(),
        cargarAsociados(),
        cargarResumen(),
        cargarNotificaciones(),
      ]);
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function cambiarModoMutualPayView(_modo) {
    const mvpWrap = document.getElementById('mpMvpBackofficeRoot');
    if (mvpWrap) mvpWrap.style.display = 'block';
  }

  function initMutualPayMvpBackoffice() {
    const curRole = esAdminMvp() ? 'admin' : 'analista';
    if (!state.initialized || state.renderedRole !== curRole) {
      renderShell();
      state.initialized = true;
    }
    cambiarModoMutualPayView('mvp');
    cargarTodoMutualPayMvp(false);
  }

  function verComprobanteImgMpMvp(ventaId, nro) {
    descargarConAuth(`/ventas/${encodeURIComponent(ventaId)}/comprobante.png`, `Comprobante_${nro || ventaId}.png`, true);
  }

  // Exports globales
  // ==========================================================================
  // SUBTAB 2B: PROMOCIONES (REGLAS, VIGENCIA, ABSORCIÓN Y LETRA CHICA AUTO)
  // ==========================================================================
  const DIAS_SEMANA_PROMO = [
    { n: 1, corto: 'L', nombre: 'Lunes' },
    { n: 2, corto: 'M', nombre: 'Martes' },
    { n: 3, corto: 'X', nombre: 'Miércoles' },
    { n: 4, corto: 'J', nombre: 'Jueves' },
    { n: 5, corto: 'V', nombre: 'Viernes' },
    { n: 6, corto: 'S', nombre: 'Sábados' },
    { n: 7, corto: 'D', nombre: 'Domingos' },
  ];

  function fmtFechaArPromo(iso) {
    if (!iso || typeof iso !== 'string') return '';
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
  }

  function generarPreviewLetraChicaPromo(f) {
    const dias = (f.dias_semana && f.dias_semana.length) ? f.dias_semana.slice().sort((a, b) => a - b) : [1, 2, 3, 4, 5, 6, 7];
    const cuotas = (f.cuotas_validas && f.cuotas_validas.length) ? f.cuotas_validas.slice().sort((a, b) => a - b) : [1, 2, 3];
    const diasTxt = dias.length === 7
      ? 'todos los días de la semana'
      : dias.join(',') === '1,2,3,4,5'
      ? 'de Lunes a Viernes'
      : dias.join(',') === '6,7'
      ? 'Sábados y Domingos'
      : (() => {
          const ns = dias.map((d) => (DIAS_SEMANA_PROMO.find((x) => x.n === d) || {}).nombre || String(d));
          return ns.length === 1 ? `los días ${ns[0]}` : `los días ${ns.slice(0, -1).join(', ')} y ${ns[ns.length - 1]}`;
        })();
    const cuotasTxt = cuotas.join(',') === '1,2,3'
      ? '1, 2 y 3 cuotas'
      : cuotas.length === 1
      ? (cuotas[0] === 1 ? '1 pago' : `${cuotas[0]} cuotas`)
      : (() => {
          const ls = cuotas.map((c) => (c === 1 ? '1 pago' : `${c} cuotas`));
          return `${ls.slice(0, -1).join(', ')} y ${ls[ls.length - 1]}`;
        })();

    let alcanceTxt = 'en todos los comercios adheridos al programa Alianzas y Beneficios de Mutual Modelo';
    if (f.alcance === 'COMERCIO') {
      const com = state.comercios.find((c) => String(c.id) === String(f.comercio_id || ''));
      const nom = com ? (com.nombre_fantasia || com.razon_social) : 'el comercio adherido seleccionado';
      const loc = com && com.localidad ? ` (${com.localidad})` : '';
      alcanceTxt = `exclusivamente en ${nom}${loc}`;
    } else if (f.alcance === 'RUBRO') {
      alcanceTxt = `en todos los comercios adheridos del rubro ${f.rubro || 'seleccionado'}`;
    }

    let vigTxt = 'vigente hasta nuevo aviso o hasta agotar disponibilidad presupuestaria';
    if (f.vigencia_desde && f.vigencia_hasta) {
      vigTxt = `desde el ${fmtFechaArPromo(f.vigencia_desde)} hasta el ${fmtFechaArPromo(f.vigencia_hasta)} inclusive`;
    } else if (f.vigencia_desde) {
      vigTxt = `a partir del ${fmtFechaArPromo(f.vigencia_desde)} hasta nuevo aviso`;
    } else if (f.vigencia_hasta) {
      vigTxt = `hasta el ${fmtFechaArPromo(f.vigencia_hasta)} inclusive`;
    }

    const pct = Number(f.porcentaje || 0);
    const fijo = Number(f.monto_fijo || 0);
    let benTxt = `Permite abonar en ${cuotasTxt} sin interés adicional, sujeto al límite habilitado del asociado.`;
    if (f.tipo_beneficio === 'PORCENTAJE' && pct > 0) {
      benTxt = f.modalidad === 'REINTEGRO_RESUMEN'
        ? `Otorga un ${pct}% de reintegro sobre el importe de la compra, acreditable en el próximo resumen mensual del asociado.`
        : `Otorga un ${pct}% de descuento directo aplicado en el acto al confirmar la compra con QR, debitándose del cupo solo el importe neto final.`;
    } else if (f.tipo_beneficio === 'MONTO_FIJO' && fijo > 0) {
      benTxt = f.modalidad === 'REINTEGRO_RESUMEN'
        ? `Otorga un reintegro fijo de ${fmtArs(fijo)} por operación, acreditable en el próximo resumen mensual.`
        : `Otorga un descuento directo fijo de ${fmtArs(fijo)} aplicado en el acto sobre el total de la compra.`;
    }

    const conds = [];
    if (Number(f.monto_minimo || 0) > 0) conds.push(`monto mínimo de compra de ${fmtArs(f.monto_minimo)}`);
    if (Number(f.tope_por_compra || 0) > 0) conds.push(`tope máximo de ${fmtArs(f.tope_por_compra)} por operación`);
    if (Number(f.tope_mensual_asociado || 0) > 0) conds.push(`tope acumulado mensual de ${fmtArs(f.tope_mensual_asociado)} por asociado`);
    const condTxt = conds.length ? `Aplica con ${conds.join('; ')}.` : 'Sin monto mínimo de compra ni tope de descuento establecido.';

    const acumTxt = f.acumulable
      ? 'Acumulable con otras promociones vigentes.'
      : 'No acumulable con otras promociones vigentes; de coexistir varias, aplica automáticamente la de mayor ahorro.';

    const clausulas = [
      `1. Alcance: Promoción válida para asociados activos de Asociación Mutual Modelo de Entre Ríos (AMMER) con cupo habilitado, aplicable ${alcanceTxt} abonando con QR.`,
      `2. Vigencia y días: Válida ${vigTxt}, ${diasTxt} (hora oficial Argentina, GMT-3).`,
      `3. Beneficio y modalidad: ${benTxt}`,
      `4. Topes y condiciones: ${condTxt}`,
      `5. Planes de cuotas habilitados: Válida únicamente para compras en ${cuotasTxt}.`,
      `6. Acumulabilidad y exclusiones: ${acumTxt} En caso de anulación total de la compra el beneficio queda sin efecto.`,
    ];
    if (f.terminos_custom && f.terminos_custom.trim()) {
      clausulas.push(`7. Aclaraciones adicionales: ${f.terminos_custom.trim()}`);
    }
    return clausulas.join('\n\n');
  }

  function resolverUrlMediaPromoMpMvp(rawUrl) {
    const s = String(rawUrl || '').trim();
    if (!s) return '';
    if (/^(https?:|blob:|data:)/i.test(s)) return s;
    return `${getApiBase()}${s.startsWith('/') ? '' : '/'}${s}`;
  }

  function esColorOscuroHexPromo(hex) {
    const clean = String(hex || '').trim().replace(/^#/, '');
    if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(clean)) return false;
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.58;
  }

  function _limpiarPendingBannerPreviewUrl() {
    if (state.pendingPromoBannerPreviewUrl && state.pendingPromoBannerPreviewUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(state.pendingPromoBannerPreviewUrl);
      } catch (_) {}
    }
    state.pendingPromoBannerFile = null;
    state.pendingPromoBannerPreviewUrl = '';
  }

  function _obtenerUrlBannerActualPreview(f) {
    if (state.pendingPromoBannerPreviewUrl) return state.pendingPromoBannerPreviewUrl;
    const extInput = String((f && f.banner_imagen_url) || '').trim();
    if (extInput) return resolverUrlMediaPromoMpMvp(extInput);
    const ep = state.editingPromo;
    if (ep && ep.banner_imagen_url && !ep._bannerRemoved) {
      return resolverUrlMediaPromoMpMvp(ep.banner_imagen_url);
    }
    return '';
  }

  function renderPreviewBannerPromoHtml(f) {
    const bgColor = /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(f.banner_bg_color || '')
      ? f.banner_bg_color
      : '#F5F6FA';
    const esBgOscuro = esColorOscuroHexPromo(bgColor);
    const pillColor = /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(f.banner_pill_color || '')
      ? f.banner_pill_color
      : '#FFDF00';
    const esPillOscura = esColorOscuroHexPromo(pillColor);

    const diasSel = Array.isArray(f.dias_semana) ? f.dias_semana : [1, 2, 3, 4, 5, 6, 7];
    let diasLabel = '';
    if (diasSel.length > 0 && diasSel.length < 7) {
      const nombres = diasSel
        .map((n) => (DIAS_SEMANA_PROMO.find((d) => d.n === n) || {}).largo || '')
        .filter(Boolean);
      diasLabel = nombres.length > 1
        ? `Sólo ${nombres.slice(0, -1).join(', ').toLowerCase()} y ${nombres[nombres.length - 1].toLowerCase()}`
        : `Sólo ${(nombres[0] || '').toLowerCase()}`;
    }

    let pillTexto = '';
    if (f.banner_mostrar_pill !== false) {
      pillTexto = String(f.banner_pill_texto || '').trim() || diasLabel;
    }

    let badgeAuto = 'Beneficio';
    if (f.tipo_beneficio === 'PORCENTAJE') {
      const pct = Number(f.porcentaje || 0);
      badgeAuto = `${pct % 1 === 0 ? pct : pct.toFixed(1)}% OFF`;
    } else if (f.tipo_beneficio === 'MONTO_FIJO') {
      badgeAuto = `$${Number(f.monto_fijo || 0).toLocaleString('es-AR')} OFF`;
    } else if (f.tipo_beneficio === 'CUOTAS_SIN_INTERES') {
      const maxC = Math.max(...(Array.isArray(f.cuotas_validas) && f.cuotas_validas.length ? f.cuotas_validas : [3]));
      badgeAuto = `${maxC} cuotas sin interés`;
    }

    let comercioObj = null;
    let alcanceLabel = 'comercios adheridos';
    if (f.alcance === 'COMERCIO' && f.comercio_id) {
      comercioObj = (state.comercios || []).find((c) => String(c.id) === String(f.comercio_id)) || null;
      alcanceLabel = (comercioObj && (comercioObj.nombre_fantasia || comercioObj.razon_social)) || 'Comercio Adherido';
    } else if (f.alcance === 'RUBRO' && f.rubro) {
      alcanceLabel = f.rubro;
    }

    const titulo = String(f.banner_titulo || '').trim() || `${badgeAuto} en ${alcanceLabel}`;
    const cta = String(f.banner_cta_texto || '').trim() || 'Usar beneficio';
    const imgUrl = _obtenerUrlBannerActualPreview(f);
    const logoUrl =
      comercioObj && comercioObj.tiene_logo
        ? (/^https?:\/\//i.test(String(comercioObj.logo_url || ''))
            ? String(comercioObj.logo_url)
            : `${getApiBase()}/api/mp-mvp/comercios/${encodeURIComponent(comercioObj.id)}/logo?v=${encodeURIComponent(comercioObj.logo_version || '1')}`)
        : '';

    return `
      <div style="max-width:390px;width:100%;min-height:166px;border-radius:22px;overflow:hidden;display:flex;background:${esc(bgColor)};box-shadow:0 6px 20px rgba(15,39,68,0.10);border:1px solid ${esBgOscuro ? 'transparent' : 'rgba(15,23,42,0.06)'};">
        <div style="width:54%;padding:16px;display:flex;flex-direction:column;justify-content:space-between;gap:10px;min-width:0;">
          <div>
            ${pillTexto ? `
              <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:${esc(pillColor)};color:${esPillOscura ? '#ffffff' : '#111827'};font-size:11px;font-weight:800;line-height:1.1;margin-bottom:8px;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                ${esc(pillTexto)}
              </span>
            ` : ''}
            <div style="font-size:17px;font-weight:800;line-height:1.22;letter-spacing:-0.01em;color:${esBgOscuro ? '#ffffff' : '#111827'};display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">
              ${esc(titulo)}
            </div>
          </div>
          <div style="display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:${esBgOscuro ? '#ffffff' : '#135596'};">
            <span>${esc(cta)}</span>
            <span aria-hidden="true">→</span>
          </div>
        </div>
        <div style="width:46%;position:relative;overflow:hidden;background:${imgUrl ? '#e2e8f0' : 'linear-gradient(135deg,#135596 0%,#0f2744 100%)'};">
          ${imgUrl ? `
            <img src="${esc(imgUrl)}" alt="Vista previa banner" style="width:100%;height:100%;object-fit:cover;position:absolute;inset:0;" />
            <div style="position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,0.18),transparent 55%);pointer-events:none;"></div>
          ` : `
            <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:12px;text-align:center;color:rgba(255,255,255,0.75);font-size:11px;font-weight:700;">
              Subí una foto para el banner
            </div>
          `}
          <div style="position:absolute;bottom:10px;right:10px;width:54px;height:54px;border-radius:15px;background:#ffffff;padding:4px;box-shadow:0 6px 16px rgba(0,0,0,0.22);display:flex;align-items:center;justify-content:center;overflow:hidden;">
            ${logoUrl ? `
              <img src="${esc(logoUrl)}" alt="${esc(alcanceLabel)}" style="width:100%;height:100%;object-fit:contain;transform:scale(1.06);" />
            ` : `
              <span style="font-size:20px;"></span>
            `}
          </div>
        </div>
      </div>
    `;
  }

  function leerFormularioPromoActual() {
    const val = (id) => (document.getElementById(id)?.value || '').trim();
    const num = (id) => {
      const n = Number(val(id).replace(',', '.'));
      return Number.isFinite(n) && n >= 0 ? n : 0;
    };
    const dias = Array.from(document.querySelectorAll('input[name="chkMpMvpPromoDia"]:checked'))
      .map((el) => Number(el.value))
      .filter((n) => n >= 1 && n <= 7);
    const cuotas = Array.from(document.querySelectorAll('input[name="chkMpMvpPromoCuota"]:checked'))
      .map((el) => Number(el.value))
      .filter((n) => [1, 2, 3].includes(n));
    return {
      titulo: val('inpMpMvpPromoTitulo'),
      subtitulo: val('inpMpMvpPromoSubtitulo'),
      alcance: val('selMpMvpPromoAlcance') || 'COMERCIO',
      comercio_id: val('selMpMvpPromoComercio') || null,
      rubro: val('inpMpMvpPromoRubro'),
      modalidad: val('selMpMvpPromoModalidad') || 'DESCUENTO_INMEDIATO',
      tipo_beneficio: val('selMpMvpPromoTipo') || 'PORCENTAJE',
      porcentaje: num('inpMpMvpPromoPct'),
      monto_fijo: num('inpMpMvpPromoFijo'),
      tope_por_compra: num('inpMpMvpPromoTopeCompra'),
      tope_mensual_asociado: num('inpMpMvpPromoTopeMes'),
      monto_minimo: num('inpMpMvpPromoMinimo'),
      cuotas_validas: cuotas.length ? cuotas : [1, 2, 3],
      dias_semana: dias.length ? dias : [1, 2, 3, 4, 5, 6, 7],
      vigencia_desde: val('inpMpMvpPromoDesde') || null,
      vigencia_hasta: val('inpMpMvpPromoHasta') || null,
      absorcion_tipo: val('selMpMvpPromoAbsorcion') || 'COMERCIO',
      absorcion_mutual_pct: num('inpMpMvpPromoAbsMutualPct'),
      acumulable: Boolean(document.getElementById('chkMpMvpPromoAcum')?.checked),
      destacada: Boolean(document.getElementById('chkMpMvpPromoDest')?.checked),
      activa: Boolean(document.getElementById('chkMpMvpPromoActiva')?.checked),
      prioridad: Math.max(1, Number(val('inpMpMvpPromoPrio') || 10) || 10),
      terminos_custom: val('txtMpMvpPromoCustomTyc'),
      banner_titulo: val('inpMpMvpPromoBannerTitulo'),
      banner_pill_texto: val('inpMpMvpPromoBannerPill'),
      banner_mostrar_pill: Boolean(document.getElementById('chkMpMvpPromoBannerMostrarPill')?.checked),
      banner_pill_color: val('inpMpMvpPromoBannerPillColor') || '#FFDF00',
      banner_cta_texto: val('inpMpMvpPromoBannerCta') || 'Usar beneficio',
      banner_bg_color: val('inpMpMvpPromoBannerBgColor') || '#F5F6FA',
      banner_imagen_url: val('inpMpMvpPromoBannerImgUrl'),
    };
  }

  function actualizarUiFormularioPromoMpMvp() {
    const f = leerFormularioPromoActual();
    const boxCom = document.getElementById('boxMpMvpPromoComercio');
    const boxRub = document.getElementById('boxMpMvpPromoRubro');
    const boxPct = document.getElementById('boxMpMvpPromoPct');
    const boxFijo = document.getElementById('boxMpMvpPromoFijo');
    const boxComp = document.getElementById('boxMpMvpPromoAbsComp');
    const prevTyc = document.getElementById('preMpMvpPromoLetraChica');
    const lblComPct = document.getElementById('lblMpMvpPromoAbsComPct');
    const prevBanner = document.getElementById('boxMpMvpPromoBannerPreview');
    const btnQuitarImg = document.getElementById('btnMpMvpPromoBannerQuitar');

    if (boxCom) boxCom.style.display = f.alcance === 'COMERCIO' ? '' : 'none';
    if (boxRub) boxRub.style.display = f.alcance === 'RUBRO' ? '' : 'none';
    if (boxPct) boxPct.style.display = f.tipo_beneficio === 'PORCENTAJE' ? '' : 'none';
    if (boxFijo) boxFijo.style.display = f.tipo_beneficio === 'MONTO_FIJO' ? '' : 'none';
    if (boxComp) boxComp.style.display = f.absorcion_tipo === 'COMPARTIDO' ? '' : 'none';
    if (lblComPct) {
      const mPct = Math.max(0, Math.min(100, f.absorcion_mutual_pct));
      lblComPct.textContent = `Comercio absorbe ${Math.round((100 - mPct) * 100) / 100}%`;
    }
    if (prevTyc) {
      prevTyc.textContent = generarPreviewLetraChicaPromo(f);
    }
    if (prevBanner) {
      prevBanner.innerHTML = renderPreviewBannerPromoHtml(f);
    }
    if (btnQuitarImg) {
      btnQuitarImg.style.display = _obtenerUrlBannerActualPreview(f) ? '' : 'none';
    }
  }

  function seleccionarDiasRapidosPromoMpMvp(preset) {
    const mapa = {
      todos: [1, 2, 3, 4, 5, 6, 7],
      habiles: [1, 2, 3, 4, 5],
      finde: [5, 6, 7],
    };
    const target = mapa[preset] || [1, 2, 3, 4, 5, 6, 7];
    document.querySelectorAll('input[name="chkMpMvpPromoDia"]').forEach((el) => {
      el.checked = target.includes(Number(el.value));
    });
    actualizarUiFormularioPromoMpMvp();
  }

  function setColorPresetPromoBannerMpMvp(tipo, hex) {
    const id = tipo === 'pill' ? 'inpMpMvpPromoBannerPillColor' : 'inpMpMvpPromoBannerBgColor';
    const el = document.getElementById(id);
    if (el) {
      el.value = hex;
      actualizarUiFormularioPromoMpMvp();
    }
  }

  async function _procesarArchivoBannerPromo(file) {
    if (!file) return;
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (file.type && !allowed.includes(file.type.toLowerCase())) {
      toast('⚠️ Formato no admitido. Usá JPG, PNG o WEBP.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast('⚠️ La imagen supera el límite de 8 MB.');
      return;
    }

    const isEdit = Boolean(state.editingPromo && state.editingPromo.id);
    if (isEdit) {
      state.promoBannerUploading = true;
      const statusEl = document.getElementById('lblMpMvpPromoBannerUploadStatus');
      if (statusEl) statusEl.textContent = '⏳ Subiendo foto del banner...';
      try {
        const fd = new FormData();
        fd.append('file', file);
        const res = await apiMvp(`/admin/promociones/${encodeURIComponent(state.editingPromo.id)}/banner-imagen`, {
          method: 'POST',
          body: fd,
        });
        state.editingPromo.banner_imagen_url = res?.banner_imagen_url || '';
        state.editingPromo.banner_tiene_imagen = Boolean(state.editingPromo.banner_imagen_url);
        state.editingPromo.banner_imagen_es_externa = false;
        state.editingPromo._bannerRemoved = false;
        const urlInp = document.getElementById('inpMpMvpPromoBannerImgUrl');
        if (urlInp) urlInp.value = '';
        _limpiarPendingBannerPreviewUrl();
        toast('✅ Foto del banner actualizada.');
        actualizarUiFormularioPromoMpMvp();
      } catch (err) {
        toast(`⚠️ Error subiendo imagen: ${err.message}`);
      } finally {
        state.promoBannerUploading = false;
        if (statusEl) statusEl.textContent = 'Arrastrá una foto acá o tocá para elegir (JPG, PNG, WEBP · máx. 8 MB)';
      }
    } else {
      _limpiarPendingBannerPreviewUrl();
      state.pendingPromoBannerFile = file;
      state.pendingPromoBannerPreviewUrl = URL.createObjectURL(file);
      const urlInp = document.getElementById('inpMpMvpPromoBannerImgUrl');
      if (urlInp) urlInp.value = '';
      toast('📷 Imagen lista para subir al publicar la promoción.');
      actualizarUiFormularioPromoMpMvp();
    }
  }

  function onSelectBannerFilePromoMpMvp(ev) {
    const file = ev && ev.target && ev.target.files ? ev.target.files[0] : null;
    if (ev && ev.target) ev.target.value = '';
    if (file) _procesarArchivoBannerPromo(file);
  }

  function onDropBannerFilePromoMpMvp(ev) {
    if (ev) {
      ev.preventDefault();
      ev.stopPropagation();
    }
    const zone = document.getElementById('dzMpMvpPromoBanner');
    if (zone) zone.style.borderColor = '#cbd5e1';
    const file = ev && ev.dataTransfer && ev.dataTransfer.files ? ev.dataTransfer.files[0] : null;
    if (file) _procesarArchivoBannerPromo(file);
  }

  async function eliminarBannerImagenPromoMpMvp() {
    const urlInp = document.getElementById('inpMpMvpPromoBannerImgUrl');
    if (urlInp) urlInp.value = '';
    _limpiarPendingBannerPreviewUrl();
    if (state.editingPromo && state.editingPromo.id) {
      try {
        await apiMvp(`/admin/promociones/${encodeURIComponent(state.editingPromo.id)}/banner-imagen`, {
          method: 'DELETE',
        });
        state.editingPromo.banner_imagen_url = '';
        state.editingPromo.banner_tiene_imagen = false;
        state.editingPromo.banner_imagen_es_externa = false;
        state.editingPromo._bannerRemoved = true;
        toast('🗑️ Imagen del banner eliminada.');
      } catch (err) {
        toast(`⚠️ No se pudo eliminar la imagen: ${err.message}`);
        return;
      }
    }
    actualizarUiFormularioPromoMpMvp();
  }

  function renderFormPromocion() {
    if (!state.formPromoAbierto) return '';
    const p = state.editingPromo || {
      titulo: '',
      subtitulo: '',
      alcance: 'COMERCIO',
      comercio_id: '',
      rubro: '',
      modalidad: 'DESCUENTO_INMEDIATO',
      tipo_beneficio: 'PORCENTAJE',
      porcentaje: 15,
      monto_fijo: 0,
      tope_por_compra: 0,
      tope_mensual_asociado: 0,
      monto_minimo: 0,
      cuotas_validas: [1, 2, 3],
      dias_semana: [1, 2, 3, 4, 5, 6, 7],
      vigencia_desde: '',
      vigencia_hasta: '',
      absorcion_tipo: 'COMERCIO',
      absorcion_mutual_pct: 50,
      acumulable: false,
      destacada: true,
      activa: true,
      prioridad: 10,
      terminos_custom: '',
      banner_titulo: '',
      banner_pill_texto: '',
      banner_mostrar_pill: true,
      banner_pill_color: '#FFDF00',
      banner_cta_texto: 'Usar beneficio',
      banner_bg_color: '#F5F6FA',
      banner_imagen_url: '',
      banner_imagen_es_externa: false,
    };
    const isEdit = Boolean(p.id);
    const rubrosUnicos = Array.from(
      new Set((state.comercios || []).map((c) => (c.rubro || '').trim()).filter(Boolean))
    ).sort();
    const diasSel = Array.isArray(p.dias_semana) && p.dias_semana.length ? p.dias_semana : [1, 2, 3, 4, 5, 6, 7];
    const cuotasSel = Array.isArray(p.cuotas_validas) && p.cuotas_validas.length ? p.cuotas_validas : [1, 2, 3];
    const previewInicial = generarPreviewLetraChicaPromo(p);
    const bannerPreviewInicial = renderPreviewBannerPromoHtml(p);
    const tieneImgInicial = Boolean(_obtenerUrlBannerActualPreview(p));
    const urlExternaInicial = p.banner_imagen_es_externa ? (p.banner_imagen_url || '') : '';
    const BG_PRESETS = [
      { hex: '#F5F6FA', nombre: 'Claro' },
      { hex: '#FAF8F5', nombre: 'Crema' },
      { hex: '#E11D48', nombre: 'Rojo' },
      { hex: '#0F2744', nombre: 'Azul noche' },
      { hex: '#065F46', nombre: 'Esmeralda' },
      { hex: '#6D28D9', nombre: 'Violeta' },
    ];
    const PILL_PRESETS = [
      { hex: '#FFDF00', nombre: 'Amarillo' },
      { hex: '#E8F1FA', nombre: 'Celeste' },
      { hex: '#10B981', nombre: 'Verde' },
      { hex: '#135596', nombre: 'Azul' },
      { hex: '#EF4444', nombre: 'Rojo' },
    ];

    return `
      <div class="mpmvp-form-card" style="margin-bottom:1rem;border:1.5px solid #bfdbfe;">
        <div class="mpmvp-form-head">
          <div>
            <h4 style="margin:0;">${isEdit ? '✏️ Editar Promoción' : '🏷️ Nueva Promoción / Bonificación'}</h4>
            <p style="margin:4px 0 0;font-size:0.8rem;color:#64748b;">
              Configurá las reglas, el diseño visual del banner en la App Asociado, vigencia, absorción en liquidaciones y la letra chica automática.
            </p>
          </div>
          <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarFormPromoMpMvp()">Cerrar</button>
        </div>

        <form id="formMpMvpPromo" onsubmit="window.guardarPromocionMpMvp(event)" oninput="window.actualizarUiFormularioPromoMpMvp()" onchange="window.actualizarUiFormularioPromoMpMvp()">
          <div class="mpmvp-form-grid">
            <label class="mpmvp-field">
              <span>Título corto (opcional, auto si se deja vacío)</span>
              <input type="text" id="inpMpMvpPromoTitulo" value="${esc(p.titulo || '')}" placeholder="Ej: 20% OFF / 15% Reintegro / 3 cuotas s/i" maxlength="120" />
            </label>
            <label class="mpmvp-field">
              <span>Subtítulo breve (opcional)</span>
              <input type="text" id="inpMpMvpPromoSubtitulo" value="${esc(p.subtitulo || '')}" placeholder="Ej: En perfumería y dermocosmética" maxlength="160" />
            </label>
            <label class="mpmvp-field">
              <span>Alcance de la promoción</span>
              <select id="selMpMvpPromoAlcance">
                <option value="COMERCIO" ${p.alcance === 'COMERCIO' ? 'selected' : ''}>Un comercio adherido puntual</option>
                <option value="RUBRO" ${p.alcance === 'RUBRO' ? 'selected' : ''}>Un rubro completo (ej. Supermercados)</option>
                <option value="TODOS" ${p.alcance === 'TODOS' ? 'selected' : ''}>Todos los comercios adheridos</option>
              </select>
            </label>
            <label class="mpmvp-field" id="boxMpMvpPromoComercio" style="${p.alcance === 'COMERCIO' ? '' : 'display:none;'}">
              <span>Comercio adherido *</span>
              <select id="selMpMvpPromoComercio">
                <option value="">— Seleccioná un comercio —</option>
                ${(state.comercios || [])
                  .filter((c) => c.estado === 'ACTIVO' || String(c.id) === String(p.comercio_id || ''))
                  .map((c) => `<option value="${esc(c.id)}" ${String(c.id) === String(p.comercio_id || '') ? 'selected' : ''}>${esc(c.nombre_fantasia || c.razon_social)} (${esc(c.rubro || 'Sin rubro')})</option>`)
                  .join('')}
              </select>
            </label>
            <label class="mpmvp-field" id="boxMpMvpPromoRubro" style="${p.alcance === 'RUBRO' ? '' : 'display:none;'}">
              <span>Rubro alcanzado *</span>
              <input type="text" id="inpMpMvpPromoRubro" list="dlMpMvpPromoRubros" value="${esc(p.rubro || '')}" placeholder="Ej: Supermercados, Farmacia, Indumentaria" />
              <datalist id="dlMpMvpPromoRubros">
                ${rubrosUnicos.map((rb) => `<option value="${esc(rb)}"></option>`).join('')}
              </datalist>
            </label>
            <label class="mpmvp-field">
              <span>Modalidad de aplicación al pagar</span>
              <select id="selMpMvpPromoModalidad">
                <option value="DESCUENTO_INMEDIATO" ${p.modalidad === 'DESCUENTO_INMEDIATO' ? 'selected' : ''}>Descuento en el acto (cobra importe neto)</option>
                <option value="REINTEGRO_RESUMEN" ${p.modalidad === 'REINTEGRO_RESUMEN' ? 'selected' : ''}>Reintegro en próximo resumen</option>
              </select>
            </label>
            <label class="mpmvp-field">
              <span>Tipo de beneficio</span>
              <select id="selMpMvpPromoTipo">
                <option value="PORCENTAJE" ${p.tipo_beneficio === 'PORCENTAJE' ? 'selected' : ''}>% Porcentaje OFF / Reintegro</option>
                <option value="MONTO_FIJO" ${p.tipo_beneficio === 'MONTO_FIJO' ? 'selected' : ''}>$ Monto fijo de ahorro</option>
                <option value="CUOTAS_SIN_INTERES" ${p.tipo_beneficio === 'CUOTAS_SIN_INTERES' ? 'selected' : ''}>Cuotas sin interés</option>
              </select>
            </label>
            <label class="mpmvp-field" id="boxMpMvpPromoPct" style="${p.tipo_beneficio === 'PORCENTAJE' ? '' : 'display:none;'}">
              <span>Porcentaje de beneficio (%)</span>
              <input type="number" id="inpMpMvpPromoPct" min="0" max="100" step="0.5" value="${esc(p.porcentaje ?? 15)}" />
            </label>
            <label class="mpmvp-field" id="boxMpMvpPromoFijo" style="${p.tipo_beneficio === 'MONTO_FIJO' ? '' : 'display:none;'}">
              <span>Monto fijo de ahorro ($)</span>
              <input type="number" id="inpMpMvpPromoFijo" min="0" step="100" value="${esc(p.monto_fijo ?? 0)}" />
            </label>
            <label class="mpmvp-field">
              <span>Tope por compra ($ · 0 = sin tope)</span>
              <input type="number" id="inpMpMvpPromoTopeCompra" min="0" step="500" value="${esc(p.tope_por_compra ?? 0)}" />
            </label>
            <label class="mpmvp-field">
              <span>Tope mensual por asociado ($ · 0 = sin tope)</span>
              <input type="number" id="inpMpMvpPromoTopeMes" min="0" step="500" value="${esc(p.tope_mensual_asociado ?? 0)}" />
            </label>
            <label class="mpmvp-field">
              <span>Compra mínima ($ · 0 = sin mínimo)</span>
              <input type="number" id="inpMpMvpPromoMinimo" min="0" step="500" value="${esc(p.monto_minimo ?? 0)}" />
            </label>
            <label class="mpmvp-field">
              <span>Vigencia desde</span>
              <input type="date" id="inpMpMvpPromoDesde" value="${esc(p.vigencia_desde || '')}" />
            </label>
            <label class="mpmvp-field">
              <span>Vigencia hasta</span>
              <input type="date" id="inpMpMvpPromoHasta" value="${esc(p.vigencia_hasta || '')}" />
            </label>
            <label class="mpmvp-field">
              <span>Quién absorbe el costo (Liquidaciones)</span>
              <select id="selMpMvpPromoAbsorcion">
                <option value="COMERCIO" ${p.absorcion_tipo === 'COMERCIO' ? 'selected' : ''}>100% Comercio</option>
                <option value="MUTUAL" ${p.absorcion_tipo === 'MUTUAL' ? 'selected' : ''}>100% Mutual Modelo</option>
                <option value="COMPARTIDO" ${p.absorcion_tipo === 'COMPARTIDO' ? 'selected' : ''}>Compartido (Mutual / Comercio)</option>
              </select>
            </label>
            <label class="mpmvp-field" id="boxMpMvpPromoAbsComp" style="${p.absorcion_tipo === 'COMPARTIDO' ? '' : 'display:none;'}">
              <span>% que absorbe la Mutual (<small id="lblMpMvpPromoAbsComPct">Comercio absorbe ${100 - Number(p.absorcion_mutual_pct || 50)}%</small>)</span>
              <input type="number" id="inpMpMvpPromoAbsMutualPct" min="0" max="100" step="5" value="${esc(p.absorcion_mutual_pct ?? 50)}" />
            </label>
            <label class="mpmvp-field">
              <span>Prioridad de orden (1 = más alta)</span>
              <input type="number" id="inpMpMvpPromoPrio" min="1" max="999" value="${esc(p.prioridad ?? 10)}" />
            </label>
          </div>

          <!-- Personalización Visual del Banner (App Asociado · Bonificaciones) -->
          <div style="margin-top:0.95rem;padding:1rem;border-radius:14px;background:#f8fafc;border:1.5px solid #cbd5e1;">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.85rem;">
              <div>
                <h5 style="margin:0;font-size:0.92rem;font-weight:800;color:#0f2744;">Personalización del Banner (Menú Bonificaciones)</h5>
                <p style="margin:2px 0 0;font-size:0.76rem;color:#64748b;">
                  Personalizá la foto lateral, el titular, la etiqueta superior, el enlace y los colores. El logo del comercio se muestra automáticamente abajo a la derecha.
                </p>
              </div>
              <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.78rem;font-weight:700;color:#0f2744;cursor:pointer;background:#fff;padding:5px 10px;border-radius:999px;border:1px solid #cbd5e1;">
                <input type="checkbox" id="chkMpMvpPromoBannerMostrarPill" ${p.banner_mostrar_pill !== false ? 'checked' : ''} />
                <span>Mostrar etiqueta superior</span>
              </label>
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:1rem;align-items:start;">
              <!-- Columna izquierda: Vista previa en vivo + subida de foto -->
              <div style="display:flex;flex-direction:column;gap:0.75rem;">
                <div>
                  <span style="display:block;font-size:0.72rem;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:#475569;margin-bottom:0.4rem;">
                    Vista previa en vivo (App Asociado)
                  </span>
                  <div id="boxMpMvpPromoBannerPreview" style="display:flex;justify-content:center;padding:0.85rem;background:#ffffff;border-radius:14px;border:1px solid #e2e8f0;">
                    ${bannerPreviewInicial}
                  </div>
                </div>

                <div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.35rem;">
                    <span style="font-size:0.78rem;font-weight:800;color:#0f2744;">Foto del banner (lado derecho)</span>
                    <button
                      type="button"
                      id="btnMpMvpPromoBannerQuitar"
                      class="mpmvp-btn-sm mpmvp-btn-sm--danger"
                      style="${tieneImgInicial ? '' : 'display:none;'}"
                      onclick="window.eliminarBannerImagenPromoMpMvp()"
                    >Quitar imagen</button>
                  </div>
                  <div
                    id="dzMpMvpPromoBanner"
                    onclick="document.getElementById('inpMpMvpPromoBannerFile')?.click()"
                    ondragover="event.preventDefault();this.style.borderColor='#135596';this.style.background='#eff6ff';"
                    ondragleave="this.style.borderColor='#cbd5e1';this.style.background='#ffffff';"
                    ondrop="window.onDropBannerFilePromoMpMvp(event)"
                    style="border:2px dashed #cbd5e1;border-radius:12px;background:#ffffff;padding:0.85rem;text-align:center;cursor:pointer;transition:all 0.15s ease;"
                  >
                    <div style="font-size:1.3rem;margin-bottom:2px;"></div>
                    <div id="lblMpMvpPromoBannerUploadStatus" style="font-size:0.76rem;font-weight:700;color:#334155;">
                      Arrastrá una foto acá o tocá para elegir (JPG, PNG, WEBP · máx. 8 MB)
                    </div>
                    <div style="font-size:0.7rem;color:#64748b;margin-top:2px;">
                      Recomendado: foto vertical/cuadrada del producto o comercio sin texto encima.
                    </div>
                  </div>
                  <input
                    type="file"
                    id="inpMpMvpPromoBannerFile"
                    accept="image/jpeg,image/png,image/webp"
                    style="display:none;"
                    onchange="window.onSelectBannerFilePromoMpMvp(event)"
                  />
                </div>
              </div>

              <!-- Columna derecha: campos de texto y paleta de colores -->
              <div style="display:flex;flex-direction:column;gap:0.65rem;">
                <label class="mpmvp-field">
                  <span>Titular del banner (vacío = automático, ej: "40% OFF en Burger King")</span>
                  <input type="text" id="inpMpMvpPromoBannerTitulo" value="${esc(p.banner_titulo || '')}" placeholder="Ej: 3 cuotas sin interés en Farmacity" maxlength="120" />
                </label>

                <label class="mpmvp-field">
                  <span>Texto de etiqueta superior / Pill (vacío = días de la promo)</span>
                  <input type="text" id="inpMpMvpPromoBannerPill" value="${esc(p.banner_pill_texto || '')}" placeholder="Ej: Sólo martes y jueves" maxlength="60" />
                </label>

                <label class="mpmvp-field">
                  <span>Texto del enlace inferior</span>
                  <input type="text" id="inpMpMvpPromoBannerCta" value="${esc(p.banner_cta_texto || 'Usar beneficio')}" placeholder="Ej: Usar beneficio / Descubrí más" maxlength="48" />
                </label>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.65rem;">
                  <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:0.55rem 0.65rem;">
                    <span style="display:block;font-size:0.74rem;font-weight:800;color:#0f2744;margin-bottom:0.35rem;">Fondo de tarjeta</span>
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      <input type="color" id="inpMpMvpPromoBannerBgColor" value="${esc(p.banner_bg_color || '#F5F6FA')}" style="width:32px;height:28px;border:1px solid #cbd5e1;border-radius:6px;padding:1px;cursor:pointer;background:#fff;" />
                      ${BG_PRESETS.map((c) => `
                        <button type="button" title="${esc(c.nombre)}" onclick="window.setColorPresetPromoBannerMpMvp('bg','${c.hex}')" style="width:22px;height:22px;border-radius:999px;background:${c.hex};border:1.5px solid #cbd5e1;cursor:pointer;padding:0;"></button>
                      `).join('')}
                    </div>
                  </div>

                  <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:0.55rem 0.65rem;">
                    <span style="display:block;font-size:0.74rem;font-weight:800;color:#0f2744;margin-bottom:0.35rem;">Color de etiqueta</span>
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      <input type="color" id="inpMpMvpPromoBannerPillColor" value="${esc(p.banner_pill_color || '#FFDF00')}" style="width:32px;height:28px;border:1px solid #cbd5e1;border-radius:6px;padding:1px;cursor:pointer;background:#fff;" />
                      ${PILL_PRESETS.map((c) => `
                        <button type="button" title="${esc(c.nombre)}" onclick="window.setColorPresetPromoBannerMpMvp('pill','${c.hex}')" style="width:22px;height:22px;border-radius:999px;background:${c.hex};border:1.5px solid #cbd5e1;cursor:pointer;padding:0;"></button>
                      `).join('')}
                    </div>
                  </div>
                </div>

                <label class="mpmvp-field">
                  <span>URL externa de imagen (opcional, alternativa a subir archivo)</span>
                  <input type="url" id="inpMpMvpPromoBannerImgUrl" value="${esc(urlExternaInicial)}" placeholder="https://ejemplo.com/foto-promocion.jpg" maxlength="700" />
                </label>
              </div>
            </div>
          </div>

          <!-- Días de aplicación y planes de cuotas -->
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:0.85rem;margin-top:0.85rem;padding:0.85rem;border-radius:12px;background:#f8fafc;border:1px solid #e2e8f0;">
            <div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.45rem;">
                <span style="font-size:0.78rem;font-weight:800;color:#0f2744;">Días de aplicación</span>
                <span style="display:flex;gap:0.35rem;">
                  <button type="button" class="mpmvp-btn-ghost" style="padding:2px 7px;font-size:0.7rem;" onclick="window.seleccionarDiasRapidosPromoMpMvp('todos')">Todos</button>
                  <button type="button" class="mpmvp-btn-ghost" style="padding:2px 7px;font-size:0.7rem;" onclick="window.seleccionarDiasRapidosPromoMpMvp('habiles')">Lun–Vie</button>
                  <button type="button" class="mpmvp-btn-ghost" style="padding:2px 7px;font-size:0.7rem;" onclick="window.seleccionarDiasRapidosPromoMpMvp('finde')">Vie–Dom</button>
                </span>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:0.4rem;">
                ${DIAS_SEMANA_PROMO.map((d) => `
                  <label style="display:inline-flex;align-items:center;gap:4px;padding:4px 9px;border-radius:999px;background:#fff;border:1px solid #cbd5e1;font-size:0.78rem;font-weight:700;cursor:pointer;">
                    <input type="checkbox" name="chkMpMvpPromoDia" value="${d.n}" ${diasSel.includes(d.n) ? 'checked' : ''} />
                    <span>${d.corto}</span>
                  </label>
                `).join('')}
              </div>
            </div>

            <div>
              <span style="display:block;font-size:0.78rem;font-weight:800;color:#0f2744;margin-bottom:0.45rem;">Cuotas habilitadas para la promo</span>
              <div style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.65rem;">
                ${[1, 2, 3].map((c) => `
                  <label style="display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:10px;background:#fff;border:1px solid #cbd5e1;font-size:0.78rem;font-weight:700;cursor:pointer;">
                    <input type="checkbox" name="chkMpMvpPromoCuota" value="${c}" ${cuotasSel.includes(c) ? 'checked' : ''} />
                    <span>${c === 1 ? '1 pago' : `${c} cuotas`}</span>
                  </label>
                `).join('')}
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:0.85rem;font-size:0.8rem;font-weight:700;color:#1e293b;">
                <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
                  <input type="checkbox" id="chkMpMvpPromoDest" ${p.destacada ? 'checked' : ''} /> Destacada en Carrusel
                </label>
                <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
                  <input type="checkbox" id="chkMpMvpPromoAcum" ${p.acumulable ? 'checked' : ''} /> Acumulable
                </label>
                <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
                  <input type="checkbox" id="chkMpMvpPromoActiva" ${p.activa !== false ? 'checked' : ''} /> Activa
                </label>
              </div>
            </div>
          </div>

          <!-- Aclaraciones custom + Vista previa automática de Letra Chica -->
          <div style="margin-top:0.85rem;display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:0.85rem;">
            <label style="display:flex;flex-direction:column;gap:4px;">
              <span style="font-size:0.78rem;font-weight:800;color:#0f2744;">Aclaraciones adicionales (opcional · se suma como cláusula 7)</span>
              <textarea id="txtMpMvpPromoCustomTyc" rows="6" placeholder="Ej: No aplica en productos en oferta ni bebidas alcohólicas. Válido solo en sucursal Centro." style="width:100%;padding:0.65rem;border-radius:10px;border:1px solid #cbd5e1;font-size:0.8rem;resize:vertical;">${esc(p.terminos_custom || '')}</textarea>
            </label>
            <div style="display:flex;flex-direction:column;gap:4px;">
              <span style="font-size:0.78rem;font-weight:800;color:#135596;">Vista previa automática de Términos y Condiciones (Letra chica)</span>
              <pre id="preMpMvpPromoLetraChica" style="margin:0;padding:0.75rem;border-radius:10px;border:1px solid #dbeafe;background:#eff6ff;color:#1e293b;font-family:inherit;font-size:0.74rem;line-height:1.45;white-space:pre-wrap;max-height:190px;overflow-y:auto;">${esc(previewInicial)}</pre>
            </div>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:0.6rem;margin-top:1rem;padding-top:0.8rem;border-top:1px solid #e2e8f0;">
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarFormPromoMpMvp()">Cancelar</button>
            <button type="submit" class="mp-btn mp-btn-primary">
              ${isEdit ? '💾 Guardar Cambios' : '✅ Publicar Promoción'}
            </button>
          </div>
        </form>
      </div>
    `;
  }

  function renderPanelPromociones() {
    const pan = document.getElementById('mpMvpPanel_promociones');
    if (!pan) return;
    const k = state.promocionesKpis || {};
    const q = (state.filtroPromo.q || '').trim().toLowerCase();
    const estF = state.filtroPromo.estado || 'TODAS';

    const lista = (state.promociones || []).filter((p) => {
      if (estF !== 'TODAS' && p.estado_vigencia !== estF) return false;
      if (!q) return true;
      const hay = `${p.titulo} ${p.badge_corto} ${p.alcance_label} ${p.rubro} ${p.pill_condicion}`.toLowerCase();
      return hay.includes(q);
    });

    const badgeEstado = (est) => {
      if (est === 'ACTIVA_HOY') return '<span class="mpmvp-badge mpmvp-badge--ok">Activa hoy</span>';
      if (est === 'ACTIVA_OTROS_DIAS') return '<span class="mpmvp-badge" style="background:#e0f2fe;color:#0369a1;">Vigente (otros días)</span>';
      if (est === 'PROXIMA') return '<span class="mpmvp-badge mpmvp-badge--warn">Próxima</span>';
      if (est === 'VENCIDA') return '<span class="mpmvp-badge mpmvp-badge--err">Vencida</span>';
      return '<span class="mpmvp-badge" style="background:#e2e8f0;color:#475569;">Pausada</span>';
    };

    const labelAbsorcion = (p) => {
      if (p.absorcion_tipo === 'MUTUAL') return '🏛️ 100% Mutual';
      if (p.absorcion_tipo === 'COMPARTIDO') return `🤝 ${p.absorcion_mutual_pct}% Mut / ${100 - Number(p.absorcion_mutual_pct || 0)}% Com`;
      return '🏪 100% Comercio';
    };

    pan.innerHTML = `
      <div class="mpmvp-kpi-grid" style="margin-bottom:0.85rem;">
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Activas Hoy</span>
          <strong class="mpmvp-kpi-val" style="color:#15803d;">${esc(k.activas_hoy ?? 0)}</strong>
          <span class="mpmvp-kpi-sub">Aplican en compras QR hoy</span>
        </div>
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Total Vigentes</span>
          <strong class="mpmvp-kpi-val">${esc(k.vigentes ?? 0)}</strong>
          <span class="mpmvp-kpi-sub">${esc(k.destacadas ?? 0)} destacadas en carrusel</span>
        </div>
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Programadas</span>
          <strong class="mpmvp-kpi-val" style="color:#b45309;">${esc(k.proximas ?? 0)}</strong>
          <span class="mpmvp-kpi-sub">Aún no iniciaron vigencia</span>
        </div>
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Pausadas / Vencidas</span>
          <strong class="mpmvp-kpi-val" style="color:#64748b;">${esc(k.pausadas_o_vencidas ?? 0)}</strong>
          <span class="mpmvp-kpi-sub">Total cargadas: ${esc(k.total ?? (state.promociones || []).length)}</span>
        </div>
      </div>

      <div class="mpmvp-card">
        <div class="mpmvp-toolbar">
          <div class="mpmvp-filters">
            <input type="text" id="inpMpMvpFiltroPromoQ" value="${esc(state.filtroPromo.q || '')}" placeholder="Buscar por título, comercio o rubro..." oninput="window.aplicarFiltroPromosMpMvp()" />
            <select id="selMpMvpFiltroPromoEst" onchange="window.aplicarFiltroPromosMpMvp()">
              <option value="TODAS" ${estF === 'TODAS' ? 'selected' : ''}>Todos los estados</option>
              <option value="ACTIVA_HOY" ${estF === 'ACTIVA_HOY' ? 'selected' : ''}>Activas hoy</option>
              <option value="ACTIVA_OTROS_DIAS" ${estF === 'ACTIVA_OTROS_DIAS' ? 'selected' : ''}>Vigentes otros días</option>
              <option value="PROXIMA" ${estF === 'PROXIMA' ? 'selected' : ''}>Próximas</option>
              <option value="PAUSADA" ${estF === 'PAUSADA' ? 'selected' : ''}>Pausadas</option>
              <option value="VENCIDA" ${estF === 'VENCIDA' ? 'selected' : ''}>Vencidas</option>
            </select>
          </div>
          <div class="mpmvp-toolbar-actions">
            <button type="button" class="mp-btn mp-btn-primary" onclick="window.abrirNuevaPromoMpMvp()">Nueva Promoción
            </button>
          </div>
        </div>

        ${renderFormPromocion()}

        <div class="mpmvp-table-wrap">
        <table class="mpmvp-table">
          <thead>
            <tr>
              <th>Promoción</th>
              <th>Alcance</th>
              <th>Reglas y Topes</th>
              <th>Vigencia y Días</th>
              <th>Liquidación</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${lista.length === 0 ? `
              <tr>
                <td colspan="7" style="text-align:center;padding:2rem;color:#64748b;">
                  Todavía no hay promociones cargadas con este filtro. Tocá <strong>Nueva Promoción</strong> para crear la primera.
                </td>
              </tr>
            ` : lista.map((p) => {
              const thumbUrl = p.banner_imagen_url ? resolverUrlMediaPromoMpMvp(p.banner_imagen_url) : '';
              return `
              <tr>
                <td>
                  <div style="display:flex;align-items:center;gap:0.6rem;">
                    ${thumbUrl ? `
                      <img src="${esc(thumbUrl)}" alt="Banner" style="width:46px;height:34px;object-fit:cover;border-radius:8px;border:1px solid #cbd5e1;flex-shrink:0;" loading="lazy" />
                    ` : ''}
                    <div>
                      <div style="font-weight:800;color:#0f2744;">
                        ${p.destacada ? '⭐ ' : ''}${esc(p.banner_titulo || p.badge_corto || p.titulo)}
                      </div>
                      <div class="mpmvp-cell-sub">
                        ${p.modalidad === 'REINTEGRO_RESUMEN' ? '🧾 Reintegro en resumen' : '⚡ Descuento en el acto'}
                        ${p.subtitulo ? ` · ${esc(p.subtitulo)}` : ''}
                      </div>
                    </div>
                  </div>
                </td>
                <td>
                  <div style="font-weight:700;color:#1e293b;">${esc(p.alcance_label)}</div>
                  <div class="mpmvp-cell-sub">
                    ${p.alcance === 'COMERCIO' ? esc(p.rubro || '') : `${esc(p.comercios_alcanzados_count || 0)} comercio(s)`}
                  </div>
                </td>
                <td>
                  <div style="font-size:0.78rem;color:#1e293b;font-weight:700;">
                    ${p.tope_por_compra > 0 ? `Tope compra: ${esc(fmtArs(p.tope_por_compra))}` : 'Sin tope/compra'}
                    ${p.tope_mensual_asociado > 0 ? ` · Mes: ${esc(fmtArs(p.tope_mensual_asociado))}` : ''}
                  </div>
                  <div class="mpmvp-cell-sub">
                    ${p.monto_minimo > 0 ? `Mín. ${esc(fmtArs(p.monto_minimo))} · ` : ''}Cuotas: ${esc(p.cuotas_texto)}
                  </div>
                </td>
                <td>
                  <div style="font-size:0.78rem;font-weight:700;color:#0f2744;">${esc(p.dias_texto)}</div>
                  <div class="mpmvp-cell-sub">${esc(p.vigencia_texto)}</div>
                </td>
                <td style="font-size:0.78rem;font-weight:700;color:#334155;">
                  ${esc(labelAbsorcion(p))}
                </td>
                <td>${badgeEstado(p.estado_vigencia)}</td>
                <td class="mpmvp-actions-cell">
                  <div class="mpmvp-action-group">
                    <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.abrirEditarPromoMpMvp('${esc(p.id)}')" title="Editar promoción">Editar</button>
                    <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.verLetraChicaPromoMpMvp('${esc(p.id)}')" title="Ver Términos y Condiciones">T&C</button>
                    <button type="button" class="mpmvp-btn-sm ${p.activa ? 'mpmvp-btn-sm--warn' : 'mpmvp-btn-sm--ok'}" onclick="window.toggleActivaPromoMpMvp('${esc(p.id)}', ${p.activa ? 'false' : 'true'})" title="${p.activa ? 'Pausar' : 'Activar'}">${p.activa ? '⏸️ Pausar' : '▶️ Activar'}</button>
                    <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.eliminarPromoMpMvp('${esc(p.id)}')" title="Eliminar promoción">Eliminar</button>
                  </div>
                </td>
              </tr>
            `;
            }).join('')}
          </tbody>
        </table>
        </div>
        ${renderModalTycPromo()}
      </div>
    `;
  }

  function renderModalTycPromo() {
    const p = state.promoTycModal;
    if (!p) return '';
    const titulo = p.badge_corto || p.titulo || 'Promoción';
    const textoLegal = (p.terminos_condiciones || '').trim() || 'Sin términos y condiciones registrados para esta promoción.';
    return `
      <div class="mpmvp-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="mpMvpTycModalTitle" onclick="if (event.target === this) window.cerrarLetraChicaPromoMpMvp()">
        <div class="mpmvp-modal-card">
          <div class="mpmvp-modal-head">
            <div>
              <h4 id="mpMvpTycModalTitle" class="mpmvp-modal-title">Términos y Condiciones — ${esc(titulo)}</h4>
              <div class="mpmvp-modal-sub">
                ${p.alcance_label ? `<span class="mpmvp-badge mpmvp-badge--indigo">${esc(p.alcance_label)}</span>` : ''}
                ${p.dias_texto ? `<span class="mpmvp-badge mpmvp-badge--neutral">${esc(p.dias_texto)}</span>` : ''}
                ${p.vigencia_texto ? `<span class="mpmvp-badge mpmvp-badge--neutral">${esc(p.vigencia_texto)}</span>` : ''}
              </div>
            </div>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarLetraChicaPromoMpMvp()" aria-label="Cerrar modal">×</button>
          </div>
          <div class="mpmvp-modal-body">
            <div class="mpmvp-modal-legal">${esc(textoLegal)}</div>
          </div>
          <div class="mpmvp-modal-foot">
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarLetraChicaPromoMpMvp()">Cerrar</button>
            <button type="button" class="mp-btn mp-btn-primary" onclick="window.copiarLetraChicaPromoMpMvp()">Copiar texto legal</button>
          </div>
        </div>
      </div>
    `;
  }

  function _onPromoTycEsc(ev) {
    if (ev && ev.key === 'Escape' && state.promoTycModal) {
      cerrarLetraChicaPromoMpMvp();
    }
  }

  function aplicarFiltroPromosMpMvp() {
    state.filtroPromo.q = document.getElementById('inpMpMvpFiltroPromoQ')?.value || '';
    state.filtroPromo.estado = document.getElementById('selMpMvpFiltroPromoEst')?.value || 'TODAS';
    renderPanelPromociones();
  }

  function abrirNuevaPromoMpMvp() {
    _limpiarPendingBannerPreviewUrl();
    state.editingPromo = null;
    state.formPromoAbierto = true;
    renderPanelPromociones();
  }

  function abrirEditarPromoMpMvp(promoId) {
    const found = (state.promociones || []).find((x) => String(x.id) === String(promoId));
    if (!found) return;
    _limpiarPendingBannerPreviewUrl();
    state.editingPromo = Object.assign({}, found);
    state.formPromoAbierto = true;
    renderPanelPromociones();
  }

  function cerrarFormPromoMpMvp() {
    _limpiarPendingBannerPreviewUrl();
    state.editingPromo = null;
    state.formPromoAbierto = false;
    renderPanelPromociones();
  }

  async function guardarPromocionMpMvp(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    const payload = leerFormularioPromoActual();
    if (payload.alcance === 'COMERCIO' && !payload.comercio_id) {
      toast('⚠️ Seleccioná un comercio adherido para la promoción.');
      return;
    }
    if (payload.alcance === 'RUBRO' && !payload.rubro) {
      toast('⚠️ Indicá el rubro alcanzado por la promoción.');
      return;
    }
    if (payload.tipo_beneficio === 'PORCENTAJE' && payload.porcentaje <= 0) {
      toast('⚠️ Ingresá un porcentaje mayor a 0%.');
      return;
    }
    if (payload.tipo_beneficio === 'MONTO_FIJO' && payload.monto_fijo <= 0) {
      toast('⚠️ Ingresá un monto fijo mayor a $0.');
      return;
    }

    try {
      const isEdit = Boolean(state.editingPromo && state.editingPromo.id);
      if (isEdit) {
        await apiMvp(`/admin/promociones/${encodeURIComponent(state.editingPromo.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast('✅ Promoción actualizada correctamente.');
      } else {
        const created = await apiMvp('/admin/promociones', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const newId = created?.promocion?.id || '';
        if (newId && state.pendingPromoBannerFile) {
          try {
            const fd = new FormData();
            fd.append('file', state.pendingPromoBannerFile);
            await apiMvp(`/admin/promociones/${encodeURIComponent(newId)}/banner-imagen`, {
              method: 'POST',
              body: fd,
            });
          } catch (imgErr) {
            toast(`⚠️ Promoción creada, pero falló la subida de la foto: ${imgErr.message}`);
          }
        }
        toast('✅ Promoción publicada y activa en la app.');
      }
      _limpiarPendingBannerPreviewUrl();
      state.formPromoAbierto = false;
      state.editingPromo = null;
      await cargarPromociones();
    } catch (err) {
      toast(`⚠️ Error guardando promoción: ${err.message}`);
    }
  }

  async function toggleActivaPromoMpMvp(promoId, nextActiva) {
    try {
      await apiMvp(`/admin/promociones/${encodeURIComponent(promoId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ activa: Boolean(nextActiva) }),
      });
      toast(nextActiva ? '✅ Promoción activada.' : '⏸️ Promoción pausada.');
      await cargarPromociones();
    } catch (err) {
      toast(`⚠️ No se pudo cambiar el estado: ${err.message}`);
    }
  }

  async function eliminarPromoMpMvp(promoId) {
    if (!window.confirm('¿Confirmás eliminar definitivamente esta promoción?')) return;
    try {
      await apiMvp(`/admin/promociones/${encodeURIComponent(promoId)}`, {
        method: 'DELETE',
      });
      toast('🗑️ Promoción eliminada.');
      await cargarPromociones();
    } catch (err) {
      toast(`⚠️ No se pudo eliminar la promoción: ${err.message}`);
    }
  }

  function verLetraChicaPromoMpMvp(promoId) {
    const p = (state.promociones || []).find((x) => String(x.id) === String(promoId));
    if (!p) return;
    state.promoTycModal = Object.assign({}, p);
    document.removeEventListener('keydown', _onPromoTycEsc);
    document.addEventListener('keydown', _onPromoTycEsc);
    renderPanelPromociones();
  }

  function cerrarLetraChicaPromoMpMvp() {
    state.promoTycModal = null;
    document.removeEventListener('keydown', _onPromoTycEsc);
    renderPanelPromociones();
  }

  function copiarLetraChicaPromoMpMvp() {
    const p = state.promoTycModal;
    if (!p) return;
    const texto = (p.terminos_condiciones || '').trim();
    if (!texto) {
      toast('⚠️ Esta promoción no tiene texto legal para copiar.');
      return;
    }
    copiarTextoMpMvp(texto, 'Texto legal copiado al portapapeles');
  }

  global.initMutualPayMvpBackoffice = initMutualPayMvpBackoffice;
  global.cambiarModoMutualPayView = cambiarModoMutualPayView;
  global.cargarTodoMutualPayMvp = cargarTodoMutualPayMvp;
  global.cambiarSubtabMpMvp = cambiarSubtabMpMvp;
  global.aplicarFiltrosAsociadosMpMvp = aplicarFiltrosAsociadosMpMvp;
  global.abrirNuevoAsociadoMpMvp = abrirNuevoAsociadoMpMvp;
  global.abrirEditarAsociadoMpMvp = abrirEditarAsociadoMpMvp;
  global.eliminarAsociadoMpMvp = eliminarAsociadoMpMvp;
  global.cerrarFormAsociadoMpMvp = cerrarFormAsociadoMpMvp;
  global.toggleTipoSublimiteFormMpMvp = toggleTipoSublimiteFormMpMvp;
  global.actualizarPreviewSublimitesMpMvp = actualizarPreviewSublimitesMpMvp;
  global.guardarAsociadoMpMvp = guardarAsociadoMpMvp;
  global.buscarCrmAsociadoMpMvp = buscarCrmAsociadoMpMvp;
  global.agregarFamiliarAsocMpMvp = agregarFamiliarAsocMpMvp;
  global.quitarFamiliarAsocMpMvp = quitarFamiliarAsocMpMvp;
  global.toggleModoAccesoAsociadoMpMvp = toggleModoAccesoAsociadoMpMvp;
  global.toggleImportadorLoteMpMvp = toggleImportadorLoteMpMvp;
  global.descargarPlantillaAsociadosMpMvp = descargarPlantillaAsociadosMpMvp;
  global.ejecutarImportacionLoteMpMvp = ejecutarImportacionLoteMpMvp;
  global.aplicarFiltroComerciosMpMvp = aplicarFiltroComerciosMpMvp;
  global.abrirNuevoComercioMpMvp = abrirNuevoComercioMpMvp;
  global.abrirEditarComercioMpMvp = abrirEditarComercioMpMvp;
  global.cerrarFormComercioMpMvp = cerrarFormComercioMpMvp;
  global.guardarComercioMpMvp = guardarComercioMpMvp;
  global.geocodificarComercioMpMvp = geocodificarComercioMpMvp;
  global.toggleEstadoComercioMpMvp = toggleEstadoComercioMpMvp;
  global.aplicarFiltroPromosMpMvp = aplicarFiltroPromosMpMvp;
  global.abrirNuevaPromoMpMvp = abrirNuevaPromoMpMvp;
  global.abrirEditarPromoMpMvp = abrirEditarPromoMpMvp;
  global.cerrarFormPromoMpMvp = cerrarFormPromoMpMvp;
  global.actualizarUiFormularioPromoMpMvp = actualizarUiFormularioPromoMpMvp;
  global.seleccionarDiasRapidosPromoMpMvp = seleccionarDiasRapidosPromoMpMvp;
  global.guardarPromocionMpMvp = guardarPromocionMpMvp;
  global.toggleActivaPromoMpMvp = toggleActivaPromoMpMvp;
  global.eliminarPromoMpMvp = eliminarPromoMpMvp;
  global.verLetraChicaPromoMpMvp = verLetraChicaPromoMpMvp;
  global.cerrarLetraChicaPromoMpMvp = cerrarLetraChicaPromoMpMvp;
  global.copiarLetraChicaPromoMpMvp = copiarLetraChicaPromoMpMvp;
  global.aplicarFiltrosVentasMpMvp = aplicarFiltrosVentasMpMvp;
  global.toggleFormVentaManualMpMvp = toggleFormVentaManualMpMvp;
  global.abrirGestionFedemMpMvp = abrirGestionFedemMpMvp;
  global.cerrarGestionFedemMpMvp = cerrarGestionFedemMpMvp;
  global.guardarGestionFedemMpMvp = guardarGestionFedemMpMvp;
  global.liquidarVentaIndividualMpMvp = liquidarVentaIndividualMpMvp;
  global.irADetalleLiquidacionMpMvp = irADetalleLiquidacionMpMvp;
  global.guardarVentaManualMpMvp = guardarVentaManualMpMvp;
  global.verComprobanteImgMpMvp = verComprobanteImgMpMvp;
  global.verComprobantePdfMpMvp = verComprobantePdfMpMvp;
  global.verFacturaVentaMpMvp = verFacturaVentaMpMvp;
  global.autorizarVentaMpMvp = autorizarVentaMpMvp;
  global.anularVentaAdminMpMvp = anularVentaAdminMpMvp;
  global.reenviarWhatsappVentaMpMvp = reenviarWhatsappVentaMpMvp;
  global.generarLiquidacionMpMvp = generarLiquidacionMpMvp;
  global.descargarLiquidacionMpMvp = descargarLiquidacionMpMvp;
  global.marcarLiquidacionPagadaMpMvp = marcarLiquidacionPagadaMpMvp;
  global.aplicarFiltrosLiqMpMvp = aplicarFiltrosLiqMpMvp;
  global.toggleFormLiqManualMpMvp = toggleFormLiqManualMpMvp;
  global.sincronizarCargadasLiquidacionesMpMvp = sincronizarCargadasLiquidacionesMpMvp;
  global.abrirDetalleLiquidacionMpMvp = abrirDetalleLiquidacionMpMvp;
  global.cerrarDetalleLiquidacionMpMvp = cerrarDetalleLiquidacionMpMvp;
  global.quitarVentaDeLiquidacionMpMvp = quitarVentaDeLiquidacionMpMvp;
  global.abrirPagoLiquidacionMpMvp = abrirPagoLiquidacionMpMvp;
  global.cerrarPagoLiquidacionMpMvp = cerrarPagoLiquidacionMpMvp;
  global.guardarPagoLiquidacionMpMvp = guardarPagoLiquidacionMpMvp;
  global.verComprobantePagoLiqMpMvp = verComprobantePagoLiqMpMvp;
  global.copiarTextoMpMvp = copiarTextoMpMvp;
  global.aplicarFiltroSolicitudesMpMvp = aplicarFiltroSolicitudesMpMvp;
  global.abrirFichaSolicitudAumentoMpMvp = abrirFichaSolicitudAumentoMpMvp;
  global.cerrarFichaSolicitudAumentoMpMvp = cerrarFichaSolicitudAumentoMpMvp;
  global.verArchivoSolicitudAumentoMpMvp = verArchivoSolicitudAumentoMpMvp;
  global.resolverSolicitudAumentoMpMvp = resolverSolicitudAumentoMpMvp;
  global.toggleAlcanceNotifMpMvp = toggleAlcanceNotifMpMvp;
  global.toggleReglaSegmentoPushMpMvp = toggleReglaSegmentoPushMpMvp;
  global.previsualizarSegmentoPushMpMvp = previsualizarSegmentoPushMpMvp;
  global.refrescarMetricasPushMpMvp = refrescarMetricasPushMpMvp;
  global.cambiarPushSubtabMpMvp = cambiarPushSubtabMpMvp;
  global.toggleDestinoPushMpMvp = toggleDestinoPushMpMvp;
  global.toggleCtaPresetPushMpMvp = toggleCtaPresetPushMpMvp;
  global.aplicarPlantillaPushMpMvp = aplicarPlantillaPushMpMvp;
  global.actualizarPreviewCelularPushMpMvp = actualizarPreviewCelularPushMpMvp;
  global.aplicarFiltroSuscriptosPushMpMvp = aplicarFiltroSuscriptosPushMpMvp;
  global.enviarPushPruebaSuscriptoMpMvp = enviarPushPruebaSuscriptoMpMvp;
  global.prepararCampanaParaDniMpMvp = prepararCampanaParaDniMpMvp;
  global.eliminarSuscripcionPushMpMvp = eliminarSuscripcionPushMpMvp;
  global.limpiarSesionesAntiguasPushMpMvp = limpiarSesionesAntiguasPushMpMvp;
  global.abrirDetalleCampanaPushMpMvp = abrirDetalleCampanaPushMpMvp;
  global.cerrarDetalleCampanaPushMpMvp = cerrarDetalleCampanaPushMpMvp;
  global.duplicarCampanaPushMpMvp = duplicarCampanaPushMpMvp;
  global.toggleHomeCardCampanaMpMvp = toggleHomeCardCampanaMpMvp;
  global.cargarImagenHomeCampanaMpMvp = cargarImagenHomeCampanaMpMvp;
  global.limpiarImagenHomeCampanaMpMvp = limpiarImagenHomeCampanaMpMvp;
  global.toggleCampanaHomeMpMvp = toggleCampanaHomeMpMvp;
  global.eliminarCampanaPushMpMvp = eliminarCampanaPushMpMvp;
  global.enviarNotificacionMpMvp = enviarNotificacionMpMvp;
  global.eliminarNotificacionMpMvp = eliminarNotificacionMpMvp;
  global.aplicarFiltrosCtacteMpMvp = aplicarFiltrosCtacteMpMvp;
  global.togglePanelCiclosCtacteMpMvp = togglePanelCiclosCtacteMpMvp;
  global.togglePanelConcCtacteMpMvp = togglePanelConcCtacteMpMvp;
  global.guardarCicloCtacteMpMvp = guardarCicloCtacteMpMvp;
  global.descargarPlantillaConcCtacteMpMvp = descargarPlantillaConcCtacteMpMvp;
  global.exportarLibroCtacteMpMvp = exportarLibroCtacteMpMvp;
  global.sincronizarCuotasCtacteMpMvp = sincronizarCuotasCtacteMpMvp;
  global.marcarMoraCtacteMpMvp = marcarMoraCtacteMpMvp;
  global.ejecutarConciliacionCtacteMpMvp = ejecutarConciliacionCtacteMpMvp;
  global.conciliarCuotaManualMpMvp = conciliarCuotaManualMpMvp;
  global.toggleConfigOnboardingMpMvp = toggleConfigOnboardingMpMvp;
  global.guardarConfigOnboardingMpMvp = guardarConfigOnboardingMpMvp;
  global.accionOnboardingAsociadoMpMvp = accionOnboardingAsociadoMpMvp;
  // ==========================================================================
  // SUBTAB: LÍNEAS DE AYUDA ECONÓMICA (CATÁLOGO, REQUISITOS DINÁMICOS, LOTES Y ASOCIADO)
  // ==========================================================================
  const LINEA_CAMPOS_PRESETS = {
    recibo: {
      id: 'recibo_sueldo',
      label: 'Último recibo de sueldo actualizado',
      tipo: 'ARCHIVO',
      obligatorio: true,
      ayuda: 'Foto nítida o PDF de tu último recibo de haberes.',
    },
    sidecreer_frente: {
      id: 'sidecreer_frente',
      label: 'Foto FRENTE Tarjeta Sidecreer',
      tipo: 'ARCHIVO',
      obligatorio: true,
      ayuda: 'Asegurate de que se vea tu nombre y los números con claridad.',
    },
    sidecreer_dorso: {
      id: 'sidecreer_dorso',
      label: 'Foto DORSO Tarjeta Sidecreer',
      tipo: 'ARCHIVO',
      obligatorio: true,
      ayuda: 'Foto clara del dorso de tu tarjeta Sidecreer.',
    },
    reparticion: {
      id: 'reparticion',
      label: 'Organismo / Municipio / Repartición',
      tipo: 'TEXTO',
      obligatorio: true,
      ayuda: 'Ej: Municipalidad de Paraná, Ministerio de Salud, etc.',
    },
    pregunta: {
      id: '',
      label: '',
      tipo: 'TEXTO',
      obligatorio: true,
      ayuda: '',
    },
    sino: {
      id: '',
      label: '¿Cumplís con el requisito?',
      tipo: 'SI_NO',
      obligatorio: true,
      ayuda: '',
    },
  };

  function _sincronizarCamposDraftDesdeDom() {
    const cards = document.querySelectorAll('.mpmvp-linea-campo-row');
    if (!cards || cards.length === 0) return;
    const out = [];
    cards.forEach((row, idx) => {
      const label = (row.querySelector('[data-field="label"]')?.value || '').trim();
      const tipo = row.querySelector('[data-field="tipo"]')?.value || 'TEXTO';
      const obligatorio = Boolean(row.querySelector('[data-field="obligatorio"]')?.checked);
      const ayuda = (row.querySelector('[data-field="ayuda"]')?.value || '').trim();
      const opcionesRaw = (row.querySelector('[data-field="opciones"]')?.value || '').trim();
      const idPrev = (row.getAttribute('data-campo-id') || '').trim();
      const entry = {
        id: idPrev || `campo_${idx + 1}`,
        label,
        tipo,
        obligatorio,
        ayuda,
      };
      if (tipo === 'OPCIONES' && opcionesRaw) {
        entry.opciones = opcionesRaw.split(',').map((s) => s.trim()).filter(Boolean);
      }
      out.push(entry);
    });
    state.lineaCamposDraft = out;
  }

  const DEFAULT_REGLAS_OC_BO = {
    municipal: {
      activo: true,
      modo: 'PROPORCIONAL',
      disponible_cuad_minimo: 1000,
      tope_maximo: 100000,
      plazo_maximo_cuotas: 10,
      cuotas_minimas: 1,
      cuotas_minimas_tope: 3,
      redondeo_multiplo: 1000,
      descontar_consumo_local: false,
      tramos: [
        { cuad_hasta: 10000, tope: 50000 },
        { cuad_hasta: null, tope: 100000 },
      ],
    },
    activo_provincial: {
      activo: true,
      limite_maximo: 100000,
      cuotas_habilitadas: [1, 2, 3],
      descontar_consumo_local: true,
    },
    pasivo_provincial: {
      activo: true,
      limite_maximo: 100000,
      cuotas_habilitadas: [1, 2, 3],
      descontar_consumo_local: true,
    },
    analisis_vivo: {
      actualizar_al_abrir_app: true,
      intervalo_min_seg: 15,
    },
  };

  function _clonarReglasOcBo(raw) {
    const base = JSON.parse(JSON.stringify(DEFAULT_REGLAS_OC_BO));
    if (!raw || typeof raw !== 'object') return base;
    if (raw.municipal && typeof raw.municipal === 'object') {
      Object.assign(base.municipal, raw.municipal);
      if (Array.isArray(raw.municipal.tramos) && raw.municipal.tramos.length) {
        base.municipal.tramos = raw.municipal.tramos.map((t) => ({
          cuad_hasta: t && t.cuad_hasta !== '' && t.cuad_hasta != null ? Number(t.cuad_hasta) : null,
          tope: Number(t?.tope || 0),
        }));
      }
    }
    if (raw.activo_provincial && typeof raw.activo_provincial === 'object') {
      Object.assign(base.activo_provincial, raw.activo_provincial);
    }
    if (raw.pasivo_provincial && typeof raw.pasivo_provincial === 'object') {
      Object.assign(base.pasivo_provincial, raw.pasivo_provincial);
    }
    if (raw.analisis_vivo && typeof raw.analisis_vivo === 'object') {
      Object.assign(base.analisis_vivo, raw.analisis_vivo);
    }
    return base;
  }

  function _simularReglaMunicipalBo(dispCuad, m) {
    const disp = Math.max(0, Number(dispCuad || 0));
    const minCuad = Math.max(0, Number(m.disponible_cuad_minimo ?? 1000));
    const topeMax = Math.max(1000, Number(m.tope_maximo ?? 100000));
    const plazoMax = Math.max(1, Math.min(48, Math.round(Number(m.plazo_maximo_cuotas ?? 10))));
    const cuoMin = Math.max(1, Math.min(plazoMax, Math.round(Number(m.cuotas_minimas ?? 1))));
    const cuoMinTope = Math.max(cuoMin, Math.min(plazoMax, Math.round(Number(m.cuotas_minimas_tope ?? 3))));
    const redondeo = Math.max(1, Number(m.redondeo_multiplo ?? 1000));
    const modo = String(m.modo || 'PROPORCIONAL').toUpperCase();

    if (disp < minCuad || disp <= 0) {
      return { disponible: 0, leyenda: 'Sin disponible', cuotas: [] };
    }
    let lim = 0;
    if (modo === 'ESCALONADA') {
      const tramos = (Array.isArray(m.tramos) ? m.tramos : []).slice().sort((a, b) => {
        if (a.cuad_hasta == null) return 1;
        if (b.cuad_hasta == null) return -1;
        return Number(a.cuad_hasta) - Number(b.cuad_hasta);
      });
      for (const tr of tramos) {
        if (tr.cuad_hasta == null || disp <= Number(tr.cuad_hasta)) {
          lim = Number(tr.tope || 0);
          break;
        }
      }
      lim = Math.min(topeMax, Math.max(0, lim));
    } else {
      lim = Math.min(topeMax, Math.floor((disp * plazoMax) / redondeo) * redondeo);
    }
    if (lim <= 0) return { disponible: 0, leyenda: 'Sin disponible', cuotas: [] };
    const cuoNec = Math.ceil(lim / disp);
    const cuoMax = Math.max(cuoMin, Math.min(plazoMax, Math.max(cuoMinTope, cuoNec)));
    const cuotas = [];
    for (let c = cuoMin; c <= cuoMax; c += 1) cuotas.push(c);
    const leyenda = cuotas.length <= 1
      ? (cuotas[0] === 1 ? 'En 1 cuota' : `En ${cuotas[0]} cuotas`)
      : `Hasta ${cuotas[cuotas.length - 1]} cuotas`;
    return { disponible: lim, leyenda, cuotas };
  }

  function _leerReglasOcDesdeDom() {
    const draft = _clonarReglasOcBo(state.reglasOcDraft);
    const numVal = (id, fb) => {
      const el = document.getElementById(id);
      if (!el) return fb;
      const n = Number(el.value);
      return Number.isFinite(n) ? n : fb;
    };
    const chkVal = (id, fb) => {
      const el = document.getElementById(id);
      return el ? Boolean(el.checked) : fb;
    };
    const selModo = document.getElementById('selMpMvpRegMuniModo');
    draft.municipal.activo = chkVal('chkMpMvpRegMuniActivo', draft.municipal.activo);
    draft.municipal.modo = selModo ? String(selModo.value || 'PROPORCIONAL').toUpperCase() : draft.municipal.modo;
    draft.municipal.disponible_cuad_minimo = Math.max(0, numVal('inpMpMvpRegMuniMinCuad', draft.municipal.disponible_cuad_minimo));
    draft.municipal.tope_maximo = Math.max(1000, numVal('inpMpMvpRegMuniTopeMax', draft.municipal.tope_maximo));
    draft.municipal.plazo_maximo_cuotas = Math.max(1, Math.min(48, Math.round(numVal('inpMpMvpRegMuniPlazoMax', draft.municipal.plazo_maximo_cuotas))));
    draft.municipal.cuotas_minimas = Math.max(1, Math.min(draft.municipal.plazo_maximo_cuotas, Math.round(numVal('inpMpMvpRegMuniCuoMin', draft.municipal.cuotas_minimas))));
    draft.municipal.cuotas_minimas_tope = Math.max(draft.municipal.cuotas_minimas, Math.min(draft.municipal.plazo_maximo_cuotas, Math.round(numVal('inpMpMvpRegMuniCuoMinTope', draft.municipal.cuotas_minimas_tope))));
    draft.municipal.redondeo_multiplo = Math.max(1, numVal('inpMpMvpRegMuniRedondeo', draft.municipal.redondeo_multiplo));
    draft.municipal.descontar_consumo_local = chkVal('chkMpMvpRegMuniDescLocal', draft.municipal.descontar_consumo_local);

    const tramosWrap = document.getElementById('mpMvpRegMuniTramosWrap');
    if (tramosWrap) {
      const rows = Array.from(tramosWrap.querySelectorAll('.mpmvp-reg-tramo-row'));
      if (rows.length) {
        draft.municipal.tramos = rows.map((row) => {
          const hRaw = (row.querySelector('[data-tr="hasta"]')?.value || '').trim();
          const tVal = Number(row.querySelector('[data-tr="tope"]')?.value || 0);
          return {
            cuad_hasta: hRaw === '' ? null : Math.max(0, Number(hRaw)),
            tope: Math.max(0, Number.isFinite(tVal) ? tVal : 0),
          };
        });
      }
    }

    const cuotasOptsProv = [1, 2, 3, 4, 5, 6, 9, 12];
    draft.activo_provincial.activo = chkVal('chkMpMvpRegActProvActivo', draft.activo_provincial.activo);
    draft.activo_provincial.limite_maximo = Math.max(0, numVal('inpMpMvpRegActProvLim', draft.activo_provincial.limite_maximo));
    draft.activo_provincial.descontar_consumo_local = chkVal('chkMpMvpRegActProvDesc', draft.activo_provincial.descontar_consumo_local);
    const cuoActP = cuotasOptsProv.filter((c) => document.getElementById(`chkMpMvpRegActProvCuo_${c}`)?.checked);
    draft.activo_provincial.cuotas_habilitadas = cuoActP.length ? cuoActP : [1, 2, 3];

    draft.pasivo_provincial.activo = chkVal('chkMpMvpRegPasProvActivo', draft.pasivo_provincial.activo);
    draft.pasivo_provincial.limite_maximo = Math.max(0, numVal('inpMpMvpRegPasProvLim', draft.pasivo_provincial.limite_maximo));
    draft.pasivo_provincial.descontar_consumo_local = chkVal('chkMpMvpRegPasProvDesc', draft.pasivo_provincial.descontar_consumo_local);
    const cuoPasP = cuotasOptsProv.filter((c) => document.getElementById(`chkMpMvpRegPasProvCuo_${c}`)?.checked);
    draft.pasivo_provincial.cuotas_habilitadas = cuoPasP.length ? cuoPasP : [1, 2, 3];

    draft.analisis_vivo.actualizar_al_abrir_app = chkVal('chkMpMvpRegVivoAbrir', draft.analisis_vivo.actualizar_al_abrir_app);
    draft.analisis_vivo.intervalo_min_seg = Math.max(0, Math.min(600, Math.round(numVal('inpMpMvpRegVivoIv', draft.analisis_vivo.intervalo_min_seg))));

    state.reglasOcDraft = draft;
    return draft;
  }

  function _renderPreviewTablaReglasOc(m) {
    const muestras = [900, 1000, 3000, 5000, 7650, 10000, 15000, 25000, 35000];
    return muestras.map((v) => {
      const sim = _simularReglaMunicipalBo(v, m);
      return `
        <tr>
          <td class="mpmvp-mono">${esc(fmtArs(v))}</td>
          <td><strong>${sim.disponible > 0 ? esc(fmtArs(sim.disponible)) : '<span style="color:#b45309;">Sin Disponible</span>'}</strong></td>
          <td><span class="mpmvp-badge ${sim.disponible > 0 ? 'mpmvp-badge--indigo' : 'mpmvp-badge--warn'}">${esc(sim.leyenda)}</span></td>
        </tr>
      `;
    }).join('');
  }

  function actualizarPreviewReglasOcMpMvp(reRenderFull) {
    const draft = _leerReglasOcDesdeDom();
    if (reRenderFull) {
      renderPanelLineas();
      return;
    }
    const tbody = document.getElementById('mpMvpRegOcPreviewBody');
    if (tbody) {
      tbody.innerHTML = _renderPreviewTablaReglasOc(draft.municipal);
    }
  }

  function agregarTramoReglaOcMpMvp() {
    const draft = _leerReglasOcDesdeDom();
    draft.municipal.tramos.push({ cuad_hasta: null, tope: draft.municipal.tope_maximo || 100000 });
    state.reglasOcDraft = draft;
    renderPanelLineas();
  }

  function quitarTramoReglaOcMpMvp(idx) {
    const draft = _leerReglasOcDesdeDom();
    if (draft.municipal.tramos.length <= 1) {
      toast('⚠️ Debe quedar al menos un tramo configurado.');
      return;
    }
    draft.municipal.tramos.splice(idx, 1);
    state.reglasOcDraft = draft;
    renderPanelLineas();
  }

  function restaurarReglasOcDefaultMpMvp() {
    state.reglasOcDraft = _clonarReglasOcBo(DEFAULT_REGLAS_OC_BO);
    renderPanelLineas();
    toast('↩️ Reglas restauradas a valores recomendados (recordá Guardar Cambios).');
  }

  function renderSeccionReglasOrdenCompra(l) {
    const esBase = Boolean(l.es_linea_base) || String(l.codigo || '').toUpperCase() === 'MUTUAL_MODELO';
    if (!esBase) return '';
    const reg = _clonarReglasOcBo(state.reglasOcDraft || l.reglas_disponible);
    const m = reg.municipal;
    const ap = reg.activo_provincial;
    const pp = reg.pasivo_provincial;
    const av = reg.analisis_vivo;
    const cuotasOptsProv = [1, 2, 3, 4, 5, 6, 9, 12];

    const tramosHtml = m.modo === 'ESCALONADA' ? `
      <div style="margin-top:0.65rem;padding:0.65rem;background:#fff;border:1px solid #cbd5e1;border-radius:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.45rem;">
          <strong style="font-size:0.78rem;color:#0f2744;">Tramos por Margen CUAD (dejar "Hasta $" vacío para "Sin tope superior")</strong>
          <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.agregarTramoReglaOcMpMvp()">+ Agregar tramo</button>
        </div>
        <div id="mpMvpRegMuniTramosWrap" style="display:flex;flex-direction:column;gap:0.4rem;">
          ${(m.tramos || []).map((tr, idx) => `
            <div class="mpmvp-reg-tramo-row" style="display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;">
              <label style="font-size:0.76rem;color:#475569;">CUAD hasta $:</label>
              <input type="number" data-tr="hasta" min="0" step="500" value="${tr.cuad_hasta != null ? esc(tr.cuad_hasta) : ''}" placeholder="Sin límite (resto)" oninput="window.actualizarPreviewReglasOcMpMvp(false)" style="width:140px;" />
              <label style="font-size:0.76rem;color:#475569;">→ Disponible Máx $:</label>
              <input type="number" data-tr="tope" min="0" step="1000" value="${esc(tr.tope ?? 0)}" oninput="window.actualizarPreviewReglasOcMpMvp(false)" style="width:140px;" />
              <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.quitarTramoReglaOcMpMvp(${idx})" title="Quitar tramo">Eliminar</button>
            </div>
          `).join('')}
        </div>
      </div>
    ` : '';

    return `
      <div id="mpMvpSeccionReglasOc" class="mpmvp-push-cta-box" style="margin-top:0.95rem;border-color:#93c5fd;background:#f8fbff;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.65rem;">
          <div>
            <strong style="font-size:0.88rem;color:#0f2744;">Motor de Análisis de Disponible — Mutual Modelo - Orden de Compra</strong>
            <div class="mpmvp-cell-sub">Personalizá mínimos, máximos, fórmula CUAD, cuotas habilitadas y análisis en vivo para cada condición.</div>
          </div>
          <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.restaurarReglasOcDefaultMpMvp()">↩️ Restaurar defaults</button>
        </div>

        <div style="padding:0.75rem;background:#fff;border:1px solid #dbeafe;border-radius:10px;margin-bottom:0.7rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.55rem;">
            <strong style="font-size:0.82rem;color:#0f2744;">Activos Municipales (Evaluaciones CUAD)</strong>
            <label class="mpmvp-check-pill">
              <input type="checkbox" id="chkMpMvpRegMuniActivo" ${m.activo !== false ? 'checked' : ''} onchange="window.actualizarPreviewReglasOcMpMvp(false)" /> Regla automática activa
            </label>
          </div>
          <div class="mpmvp-form-grid">
            <label class="mpmvp-field">
              <span>Modo de cálculo</span>
              <select id="selMpMvpRegMuniModo" onchange="window.actualizarPreviewReglasOcMpMvp(true)">
                <option value="PROPORCIONAL" ${m.modo === 'PROPORCIONAL' ? 'selected' : ''}>Proporcional continua (Recomendada)</option>
                <option value="ESCALONADA" ${m.modo === 'ESCALONADA' ? 'selected' : ''}>Escalonada por tramos</option>
              </select>
            </label>
            <label class="mpmvp-field">
              <span>Margen CUAD mínimo ($)</span>
              <input type="number" id="inpMpMvpRegMuniMinCuad" min="0" step="100" value="${esc(m.disponible_cuad_minimo ?? 1000)}" oninput="window.actualizarPreviewReglasOcMpMvp(false)" />
            </label>
            <label class="mpmvp-field">
              <span>Tope máximo de Orden ($)</span>
              <input type="number" id="inpMpMvpRegMuniTopeMax" min="1000" step="1000" value="${esc(m.tope_maximo ?? 100000)}" oninput="window.actualizarPreviewReglasOcMpMvp(false)" />
            </label>
            <label class="mpmvp-field">
              <span>Plazo máximo (cuotas)</span>
              <input type="number" id="inpMpMvpRegMuniPlazoMax" min="1" max="48" value="${esc(m.plazo_maximo_cuotas ?? 10)}" oninput="window.actualizarPreviewReglasOcMpMvp(false)" />
            </label>
            <label class="mpmvp-field">
              <span>Cuota mínima habilitada</span>
              <input type="number" id="inpMpMvpRegMuniCuoMin" min="1" max="48" value="${esc(m.cuotas_minimas ?? 1)}" oninput="window.actualizarPreviewReglasOcMpMvp(false)" />
            </label>
            <label class="mpmvp-field">
              <span>Cuotas mínimas en tope máximo</span>
              <input type="number" id="inpMpMvpRegMuniCuoMinTope" min="1" max="48" value="${esc(m.cuotas_minimas_tope ?? 3)}" oninput="window.actualizarPreviewReglasOcMpMvp(false)" />
            </label>
            <label class="mpmvp-field">
              <span>Redondeo del disponible ($)</span>
              <input type="number" id="inpMpMvpRegMuniRedondeo" min="1" step="1" value="${esc(m.redondeo_multiplo ?? 1000)}" oninput="window.actualizarPreviewReglasOcMpMvp(false)" />
            </label>
            <div class="mpmvp-field">
              <span>Consumo local adicional</span>
              <label class="mpmvp-check-pill" style="min-height:38px;">
                <input type="checkbox" id="chkMpMvpRegMuniDescLocal" ${m.descontar_consumo_local ? 'checked' : ''} onchange="window.actualizarPreviewReglasOcMpMvp(false)" /> Descontar consumo local (desmarcado = margen real CUAD sin doble descuento)
              </label>
            </div>
          </div>
          ${tramosHtml}

          <div style="margin-top:0.7rem;">
            <div style="font-size:0.76rem;font-weight:700;color:#1e40af;margin-bottom:0.35rem;">Vista previa en vivo (simulación según Margen CUAD mensual)</div>
            <div class="mpmvp-table-wrap" style="max-height:220px;overflow:auto;">
              <table class="mpmvp-table" style="font-size:0.78rem;">
                <thead>
                  <tr>
                    <th>Margen CUAD / mes</th>
                    <th>Disponible Orden de Compra</th>
                    <th>Leyenda en App</th>
                  </tr>
                </thead>
                <tbody id="mpMvpRegOcPreviewBody">
                  ${_renderPreviewTablaReglasOc(m)}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:0.7rem;margin-bottom:0.7rem;">
          <div style="padding:0.75rem;background:#fff;border:1px solid #e2e8f0;border-radius:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem;">
              <strong style="font-size:0.8rem;color:#0f2744;">Activos Provinciales</strong>
              <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpRegActProvActivo" ${ap.activo !== false ? 'checked' : ''} /> Activa</label>
            </div>
            <label class="mpmvp-field" style="margin-bottom:0.5rem;">
              <span>Límite máximo ($)</span>
              <input type="number" id="inpMpMvpRegActProvLim" min="0" step="1000" value="${esc(ap.limite_maximo ?? 100000)}" />
            </label>
            <div class="mpmvp-field" style="margin-bottom:0.45rem;">
              <span>Cuotas habilitadas</span>
              <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                ${cuotasOptsProv.map((c) => `
                  <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpRegActProvCuo_${c}" ${(ap.cuotas_habilitadas || [1, 2, 3]).includes(c) ? 'checked' : ''} /> ${c}c</label>
                `).join('')}
              </div>
            </div>
            <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpRegActProvDesc" ${ap.descontar_consumo_local !== false ? 'checked' : ''} /> Descontar consumo local</label>
          </div>

          <div style="padding:0.75rem;background:#fff;border:1px solid #e2e8f0;border-radius:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem;">
              <strong style="font-size:0.8rem;color:#0f2744;">Pasivos Provinciales</strong>
              <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpRegPasProvActivo" ${pp.activo !== false ? 'checked' : ''} /> Activa</label>
            </div>
            <label class="mpmvp-field" style="margin-bottom:0.5rem;">
              <span>Límite máximo ($)</span>
              <input type="number" id="inpMpMvpRegPasProvLim" min="0" step="1000" value="${esc(pp.limite_maximo ?? 100000)}" />
            </label>
            <div class="mpmvp-field" style="margin-bottom:0.45rem;">
              <span>Cuotas habilitadas</span>
              <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                ${cuotasOptsProv.map((c) => `
                  <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpRegPasProvCuo_${c}" ${(pp.cuotas_habilitadas || [1, 2, 3]).includes(c) ? 'checked' : ''} /> ${c}c</label>
                `).join('')}
              </div>
            </div>
            <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpRegPasProvDesc" ${pp.descontar_consumo_local !== false ? 'checked' : ''} /> Descontar consumo local</label>
          </div>
        </div>

        <div style="padding:0.65rem 0.75rem;background:#fff;border:1px solid #e2e8f0;border-radius:10px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.6rem;">
          <label class="mpmvp-check-pill">
            <input type="checkbox" id="chkMpMvpRegVivoAbrir" ${av.actualizar_al_abrir_app !== false ? 'checked' : ''} /> Analizar disponible en vivo cada vez que el asociado abre la App
          </label>
          <label style="display:flex;align-items:center;gap:0.4rem;font-size:0.78rem;color:#475569;">
            <span>Intervalo anti-ráfaga (seg):</span>
            <input type="number" id="inpMpMvpRegVivoIv" min="0" max="600" value="${esc(av.intervalo_min_seg ?? 15)}" style="width:76px;" />
          </label>
        </div>
      </div>
    `;
  }

  function renderFormLineaAyuda() {
    if (!state.formLineaAbierto || !esAdminMvp()) return '';
    const l = state.editingLinea || {};
    const isEdit = Boolean(l.id);
    const cuotasSel = Array.isArray(l.cuotas_default) && l.cuotas_default.length ? l.cuotas_default : [1, 2, 3];
    const campos = Array.isArray(state.lineaCamposDraft) ? state.lineaCamposDraft : [];

    const camposHtml = campos.length === 0
      ? `<div class="mpmvp-cell-sub" style="padding:10px;border:1px dashed #cbd5e1;border-radius:10px;text-align:center;">Sin campos configurados. Usá los botones de arriba para agregar recibo de sueldo, fotos de tarjeta o preguntas personalizadas.</div>`
      : campos.map((c, idx) => {
          const opsStr = Array.isArray(c.opciones) ? c.opciones.join(', ') : '';
          return `
            <div class="mpmvp-linea-campo-row" data-campo-id="${esc(c.id || '')}">
              <div class="mpmvp-linea-campo-top">
                <input type="text" data-field="label" value="${esc(c.label || '')}" placeholder="Ej: Último recibo de sueldo / ¿En qué municipio trabajás?" />
                <select data-field="tipo" onchange="window.actualizarTipoCampoLineaMpMvp(${idx}, this.value)">
                  <option value="ARCHIVO" ${c.tipo === 'ARCHIVO' ? 'selected' : ''}>Archivo (Foto / PDF)</option>
                  <option value="TEXTO" ${c.tipo === 'TEXTO' ? 'selected' : ''}>Pregunta Texto</option>
                  <option value="NUMERO" ${c.tipo === 'NUMERO' ? 'selected' : ''}>Número</option>
                  <option value="SI_NO" ${c.tipo === 'SI_NO' ? 'selected' : ''}>Sí / No</option>
                  <option value="OPCIONES" ${c.tipo === 'OPCIONES' ? 'selected' : ''}>Lista de Opciones</option>
                </select>
                <label class="mpmvp-check-pill" style="height:36px;white-space:nowrap;">
                  <input type="checkbox" data-field="obligatorio" ${c.obligatorio !== false ? 'checked' : ''} /> Oblig.
                </label>
                <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.quitarCampoLineaMpMvp(${idx})" title="Quitar campo">Eliminar</button>
              </div>
              <div class="mpmvp-linea-campo-sub">
                <input type="text" data-field="ayuda" value="${esc(c.ayuda || '')}" placeholder="Texto de ayuda u orientación para el asociado (opcional)" />
                ${c.tipo === 'OPCIONES' ? `<input type="text" data-field="opciones" value="${esc(opsStr)}" placeholder="Opciones separadas por coma (ej: Planta permanente, Contratado, Jubilado)" />` : ''}
              </div>
            </div>
          `;
        }).join('');

    return `
      <form class="mpmvp-form-card" onsubmit="window.guardarLineaAyudaMpMvp(event)" style="border-color:#93c5fd;">
        <div class="mpmvp-form-head">
          <h4>${isEdit ? `✏️ Editar Línea: ${esc(l.nombre)}` : '➕ Nueva Línea de Ayuda Económica'}</h4>
          <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarFormLineaAyudaMpMvp()">Cerrar</button>
        </div>

        <div class="mpmvp-form-grid">
          <label class="mpmvp-field">
            <span>Nombre de la Línea *</span>
            <input type="text" id="inpMpMvpLinNombre" required maxlength="120" value="${esc(l.nombre || '')}" placeholder="Ej: Convenio Sidecreer, Municipales, FEDEM..." />
          </label>
          <label class="mpmvp-field">
            <span>Código Interno ${isEdit ? '(fijo)' : '(auto si queda vacío)'}</span>
            <input type="text" id="inpMpMvpLinCodigo" maxlength="40" value="${esc(l.codigo || '')}" ${isEdit ? 'disabled' : ''} placeholder="Ej: CONVENIO_SIDECREER" />
          </label>
          <label class="mpmvp-field">
            <span>Subtítulo corto (App Asociado)</span>
            <input type="text" id="inpMpMvpLinSubtitulo" maxlength="180" value="${esc(l.subtitulo || '')}" placeholder="Ej: Disponible adicional con tu tarjeta Sidecreer" />
          </label>
          <label class="mpmvp-field">
            <span>Público Objetivo</span>
            <input type="text" id="inpMpMvpLinPublico" maxlength="300" value="${esc(l.publico_objetivo || '')}" placeholder="Ej: Empleados Municipales / Titulares Sidecreer" />
          </label>
          <label class="mpmvp-field">
            <span>Límite Sugerido de Referencia ($)</span>
            <input type="number" id="inpMpMvpLinLimSug" min="0" step="1000" value="${esc(l.limite_sugerido ?? 200000)}" />
          </label>
          <label class="mpmvp-field">
            <span>Color y Orden en Carrusel</span>
            <div style="display:flex;gap:8px;align-items:center;">
              <input type="color" id="inpMpMvpLinColor" value="${esc(l.color_hex || '#135596')}" style="width:52px;height:38px;padding:2px;cursor:pointer;" />
              <input type="number" id="inpMpMvpLinOrden" min="1" max="999" value="${esc(l.orden ?? 10)}" title="Orden en carrusel" style="width:82px;" placeholder="Orden" />
            </div>
          </label>
          <label class="mpmvp-field" style="grid-column:1/-1;">
            <span>Descripción visible para el Asociado</span>
            <textarea id="txtMpMvpLinDesc" rows="2" maxlength="1000" placeholder="Explicá brevemente los beneficios de esta línea...">${esc(l.descripcion || '')}</textarea>
          </label>
          <label class="mpmvp-field" style="grid-column:1/-1;">
            <span>Resumen de Requisitos</span>
            <input type="text" id="inpMpMvpLinReq" maxlength="1000" value="${esc(l.requisitos_resumen || '')}" placeholder="Ej: Último recibo de sueldo actualizado y foto frente/dorso de Tarjeta Sidecreer." />
          </label>

          <div class="mpmvp-field" style="grid-column:1/-1;">
            <span>Cuotas disponibles en esta Línea (1, 2, 3, 6, 12, 18, 24, 36 y 48 cuotas)</span>
            <div style="display:flex;gap:0.45rem;flex-wrap:wrap;align-items:center;padding-top:2px;">
              ${[1, 2, 3, 6, 12, 18, 24, 36, 48].map((c) => `
                <label class="mpmvp-check-pill">
                  <input type="checkbox" id="chkMpMvpLinCuo_${c}" ${cuotasSel.includes(c) ? 'checked' : ''} /> ${c} ${c === 1 ? 'pago' : 'cuotas'}
                </label>
              `).join('')}
            </div>
          </div>
          <div class="mpmvp-field">
            <span>Visibilidad y Estado</span>
            <div style="display:flex;gap:0.65rem;flex-wrap:wrap;align-items:center;min-height:38px;">
              <label class="mpmvp-check-pill">
                <input type="checkbox" id="chkMpMvpLinActiva" ${l.activa !== false ? 'checked' : ''} /> ✅ Línea Activa
              </label>
              <label class="mpmvp-check-pill">
                <input type="checkbox" id="chkMpMvpLinVisibleSol" ${l.visible_para_solicitud !== false ? 'checked' : ''} /> Solicitable desde la App
              </label>
            </div>
          </div>
        </div>

        <!-- Constructor Dinámico de Documentación y Preguntas Personalizadas -->
        <div class="mpmvp-push-cta-box" style="margin-top:0.9rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
            <strong style="font-size:0.84rem;color:#0f2744;">Formulario de Solicitud en la App (Documentación y Preguntas Personalizadas)</strong>
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
              <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.agregarCampoLineaPresetMpMvp('recibo')">+ Recibo Sueldo</button>
              <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.agregarCampoLineaPresetMpMvp('sidecreer_frente')">+ Frente Sidecreer</button>
              <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.agregarCampoLineaPresetMpMvp('sidecreer_dorso')">+ Dorso Sidecreer</button>
              <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.agregarCampoLineaPresetMpMvp('reparticion')">+ Repartición</button>
              <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.agregarCampoLineaPresetMpMvp('pregunta')">+ Pregunta Libre</button>
              <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="window.agregarCampoLineaPresetMpMvp('sino')">+ Sí / No</button>
            </div>
          </div>
          <div id="mpMvpLinCamposWrap" style="display:flex;flex-direction:column;gap:0.55rem;margin-top:0.65rem;">
            ${camposHtml}
          </div>
        </div>

        ${renderSeccionReglasOrdenCompra(l)}

        <div class="mpmvp-form-actions" style="margin-top:0.95rem;">
          <button type="submit" class="mp-btn mp-btn-primary">${isEdit ? 'Guardar Cambios' : 'Crear Línea de Ayuda'}</button>
          <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarFormLineaAyudaMpMvp()">Cancelar</button>
        </div>
      </form>
    `;
  }

  function renderPanelLineas() {
    const panel = document.getElementById('mpMvpPanel_lineas');
    if (!panel) return;
    const isAdmin = esAdminMvp();

    if (state.lineasMigracionPendiente) {
      panel.innerHTML = `
        <div class="mpmvp-card">
          <div class="mpmvp-banner mpmvp-banner--info" style="display:block;">
            <strong>Migración SQL pendiente:</strong> ejecutá el archivo <code>supabase_mp_mvp_lineas_ayuda.sql</code> en el SQL Editor de Supabase para habilitar el módulo de múltiples Líneas de Ayuda Económica y luego tocá <strong>Actualizar</strong>.
          </div>
        </div>
      `;
      return;
    }

    const sub = state.lineasSubtab || 'catalogo';
    const safeSub = (!isAdmin && sub === 'lote') ? 'catalogo' : sub;
    const totalLineasActivas = state.lineas.filter((l) => l.activa).length;
    const totalAsocSec = state.lineas.filter((l) => !l.es_linea_base).reduce((acc, l) => acc + Number(l.asociados_activos || 0), 0);
    const totalCupoSec = state.lineas.filter((l) => !l.es_linea_base).reduce((acc, l) => acc + Number(l.cupo_total_asignado || 0), 0);

    const kpisHtml = `
      <div class="mpmvp-kpi-grid" style="margin-bottom:0.85rem;">
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Líneas Activas</span>
          <strong class="mpmvp-kpi-val">${esc(totalLineasActivas)} <small>/ ${esc(state.lineas.length)}</small></strong>
          <span class="mpmvp-kpi-sub">Disponibles en ecosistema Mutual</span>
        </div>
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Habilitaciones Adicionales</span>
          <strong class="mpmvp-kpi-val">${esc(totalAsocSec)}</strong>
          <span class="mpmvp-kpi-sub">FEDEM, Municipales, Sidecreer, etc.</span>
        </div>
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Límite Líneas Adicionales</span>
          <strong class="mpmvp-kpi-val">${esc(fmtArs(totalCupoSec))}</strong>
          <span class="mpmvp-kpi-sub">Sumatoria de líneas complementarias</span>
        </div>
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Solicitudes Pendientes</span>
          <strong class="mpmvp-kpi-val">${esc(state.solicitudesLineaPendientes)}</strong>
          <span class="mpmvp-kpi-sub"><a href="#" onclick="event.preventDefault();window.irASolicitudesLineasMpMvp();">Ir a bandeja →</a></span>
        </div>
      </div>
    `;

    const subtabsHtml = `
      <div class="mpmvp-push-subtabs" style="margin-bottom:0.9rem;">
        <button type="button" class="mpmvp-push-subtab ${safeSub === 'catalogo' ? 'active' : ''}" onclick="window.cambiarLineasSubtabMpMvp('catalogo')">Catálogo y Requisitos
        </button>
        ${isAdmin ? `
          <button type="button" class="mpmvp-push-subtab ${safeSub === 'lote' ? 'active' : ''}" onclick="window.cambiarLineasSubtabMpMvp('lote')">Activación por Lotes / Campañas
          </button>
        ` : ''}
        <button type="button" class="mpmvp-push-subtab ${safeSub === 'asociado' ? 'active' : ''}" onclick="window.cambiarLineasSubtabMpMvp('asociado')">Líneas por Asociado
        </button>
      </div>
    `;

    let bodyHtml = '';

    if (safeSub === 'catalogo') {
      const rows = state.lineas.length === 0
        ? `<tr><td colspan="7" class="mpmvp-empty-cell">No hay líneas de ayuda cargadas todavía.</td></tr>`
        : state.lineas.map((l) => {
            const cantCampos = Array.isArray(l.campos_solicitud) ? l.campos_solicitud.length : 0;
            const cantArch = (l.campos_solicitud || []).filter((c) => c.tipo === 'ARCHIVO').length;
            const cuotasTxt = (l.cuotas_default || [1, 2, 3]).join(', ');
            return `
              <tr>
                <td>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span style="width:12px;height:12px;border-radius:999px;background:${esc(l.color_hex || '#0f2744')};display:inline-block;flex-shrink:0;"></span>
                    <div>
                      <div class="mpmvp-cell-main">${esc(l.nombre)} ${l.es_linea_base ? '<span class="mpmvp-badge mpmvp-badge--indigo" style="margin-left:4px;">Base</span>' : ''}</div>
                      <div class="mpmvp-cell-sub mpmvp-mono">${esc(l.codigo)}</div>
                    </div>
                  </div>
                </td>
                <td>
                  <div class="mpmvp-cell-main">${esc(l.publico_objetivo || 'Todos los asociados')}</div>
                  <div class="mpmvp-cell-sub">${esc((l.requisitos_resumen || '').slice(0, 75))}${(l.requisitos_resumen || '').length > 75 ? '…' : ''}</div>
                </td>
                <td>
                  <div class="mpmvp-cell-main">${esc(fmtArs(l.limite_sugerido))}</div>
                  <div class="mpmvp-cell-sub">${esc(cuotasTxt)} cuota(s)</div>
                  ${l.es_linea_base && l.reglas_disponible?.municipal ? (() => {
                    const rm = l.reglas_disponible.municipal;
                    return `<div class="mpmvp-cell-sub" style="color:#1e40af;font-weight:700;margin-top:2px;">⚙️ ${esc(rm.modo === 'ESCALONADA' ? 'Escalonada' : 'Proporcional')} · Mín ${esc(fmtArs(rm.disponible_cuad_minimo ?? 1000))} · Máx ${esc(fmtArs(rm.tope_maximo ?? 100000))} · Hasta ${esc(rm.plazo_maximo_cuotas ?? 10)}c</div>`;
                  })() : ''}
                </td>
                <td>
                  <div class="mpmvp-cell-main">${cantCampos} campo(s)</div>
                  <div class="mpmvp-cell-sub">📎 ${cantArch} archivo(s) · ✏️ ${Math.max(0, cantCampos - cantArch)} preg.</div>
                </td>
                <td>
                  <div class="mpmvp-cell-main">${esc(l.asociados_activos || 0)} activos</div>
                  <div class="mpmvp-cell-sub">${esc(fmtArs(l.cupo_total_asignado || 0))}</div>
                </td>
                <td>
                  <span class="mpmvp-badge ${l.activa ? 'mpmvp-badge--ok' : 'mpmvp-badge--danger'}">${l.activa ? 'Activa' : 'Inactiva'}</span>
                  <div class="mpmvp-cell-sub" style="margin-top:3px;">${l.visible_para_solicitud ? '📱 Solicitable en App' : '🔒 Solo backoffice'}</div>
                </td>
                <td class="mpmvp-actions-cell">
                  <div class="mpmvp-action-group">
                    ${isAdmin ? `
                      <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.abrirEditarLineaAyudaMpMvp('${esc(l.id)}')">Editar</button>
                      ${l.es_linea_base ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.abrirEditarLineaAyudaMpMvp('${esc(l.id)}', true)" title="Personalizar reglas de análisis de disponible">Reglas</button>` : ''}
                      <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.irALoteDeLineaMpMvp('${esc(l.id)}')">Lote</button>
                      ${!l.es_linea_base ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.eliminarLineaAyudaMpMvp('${esc(l.id)}', '${esc(l.nombre)}')">Eliminar</button>` : ''}
                    ` : '<span class="mpmvp-cell-sub">Solo consulta</span>'}
                  </div>
                </td>
              </tr>
            `;
          }).join('');

      bodyHtml = `
        <div class="mpmvp-toolbar">
          <div class="mpmvp-filters">
            <span class="mpmvp-cell-sub">Administrá las líneas de ayuda económica, sus requisitos dinámicos y visibilidad en la App.</span>
          </div>
          <div class="mpmvp-toolbar-actions">
            ${isAdmin ? `<button type="button" class="mp-btn mp-btn-primary" onclick="window.abrirNuevaLineaAyudaMpMvp()">Nueva Línea de Ayuda</button>` : ''}
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cargarLineasAyudaMpMvp()">Actualizar</button>
          </div>
        </div>
        ${renderFormLineaAyuda()}
        <div class="mpmvp-table-wrap">
          <table class="mpmvp-table">
            <thead>
              <tr>
                <th>Línea</th>
                <th>Público Objetivo / Requisitos</th>
                <th>Ref. / Cuotas</th>
                <th>Formulario App</th>
                <th>Asociados Activos</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    } else if (safeSub === 'lote' && isAdmin) {
      const lineasOpts = state.lineas
        .map((l) => `<option value="${esc(l.id)}" ${state.lineaLoteSelectedId === l.id ? 'selected' : ''}>${esc(l.nombre)} (${esc(l.asociados_activos || 0)} activos)</option>`)
        .join('');
      const prev = state.lineaLotePreview;
      const prevHtml = prev ? `
        <div class="mpmvp-form-card" style="margin-top:0.85rem;border-color:#93c5fd;background:#f8fbff;">
          <div class="mpmvp-form-head">
            <h4>Alcance calculado: <strong>${esc(prev.total_encontrados)}</strong> asociado(s) para <em>${esc(prev.linea_nombre)}</em> (${esc(prev.accion)})</h4>
            ${prev.total_encontrados > 0 ? `<button type="button" class="mp-btn mp-btn-success" onclick="window.ejecutarLoteLineaMpMvp(false)">🚀 Aplicar ahora a ${esc(prev.total_encontrados)} asociado(s)</button>` : ''}
          </div>
          ${prev.muestra && prev.muestra.length > 0 ? `
            <div class="mpmvp-table-wrap" style="max-height:220px;">
              <table class="mpmvp-table">
                <thead><tr><th>DNI</th><th>Asociado</th><th>Límite Base</th><th>Estado en esta Línea</th></tr></thead>
                <tbody>
                  ${prev.muestra.map((m) => `
                    <tr>
                      <td class="mpmvp-mono">${esc(m.dni)}</td>
                      <td>${esc(m.apellido_nombre)}</td>
                      <td>${esc(fmtArs(m.limite_base))}</td>
                      <td><span class="mpmvp-badge ${m.ya_tiene_linea ? 'mpmvp-badge--ok' : 'mpmvp-badge--neutral'}">${m.ya_tiene_linea ? 'Ya activa' : 'Sin activar'}</span></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            ${prev.total_encontrados > prev.muestra.length ? `<div class="mpmvp-cell-sub" style="margin-top:6px;">Mostrando los primeros ${prev.muestra.length} de ${prev.total_encontrados} asociados alcanzados.</div>` : ''}
          ` : '<div class="mpmvp-empty-cell">Ningún asociado coincide con los criterios actuales.</div>'}
        </div>
      ` : '';

      bodyHtml = `
        <div class="mpmvp-form-card" style="margin-top:0;">
          <div class="mpmvp-form-head">
            <h4>Activación / Desactivación Masiva por Lotes y Filtros de Campaña</h4>
            <div style="display:flex;gap:0.4rem;">
              <button type="button" class="mpmvp-btn-sm ${state.lineaLoteModo === 'FILTROS' ? 'mpmvp-btn-sm--primary' : 'mpmvp-btn-sm--muted'}" onclick="window.cambiarModoLoteLineaMpMvp('FILTROS')">Por Filtros Masivos</button>
              <button type="button" class="mpmvp-btn-sm ${state.lineaLoteModo === 'DNIS' ? 'mpmvp-btn-sm--primary' : 'mpmvp-btn-sm--muted'}" onclick="window.cambiarModoLoteLineaMpMvp('DNIS')">Por Lista de DNIs</button>
            </div>
          </div>

          <div class="mpmvp-form-grid">
            <label class="mpmvp-field">
              <span>Línea de Ayuda Objetivo *</span>
              <select id="selMpMvpLoteLinea" onchange="window.onCambioLoteLineaSelectMpMvp(this.value)">
                ${lineasOpts}
              </select>
            </label>
            <label class="mpmvp-field">
              <span>Acción a Ejecutar *</span>
              <select id="selMpMvpLoteAccion">
                <option value="ACTIVAR">✅ Activar línea y asignar disponible</option>
                <option value="ACTUALIZAR_CUPO">Actualizar disponible / límite</option>
                <option value="DESACTIVAR">Desactivar línea para el lote</option>
              </select>
            </label>
            <label class="mpmvp-field">
              <span>Límite / Disponible a Asignar ($)</span>
              <input type="number" id="inpMpMvpLoteLim" min="0" step="1000" placeholder="Vacío = usa límite sugerido de la línea" />
            </label>
            <div class="mpmvp-field" style="grid-column:1/-1;">
              <span>Cuotas Habilitadas para el Lote</span>
              <div style="display:flex;gap:0.45rem;flex-wrap:wrap;align-items:center;padding-top:2px;">
                ${(() => {
                  const linSelLote = state.lineas.find((x) => String(x.id) === String(state.lineaLoteSelectedId)) || state.lineas[0];
                  const cuoDefLote = (linSelLote && Array.isArray(linSelLote.cuotas_default) && linSelLote.cuotas_default.length)
                    ? linSelLote.cuotas_default
                    : [1, 2, 3];
                  return [1, 2, 3, 6, 12, 18, 24, 36, 48].map((c) => `
                    <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpLoteCuo_${c}" ${cuoDefLote.includes(c) ? 'checked' : ''} /> ${c} ${c === 1 ? 'pago' : 'cuotas'}</label>
                  `).join('');
                })()}
              </div>
            </div>

            ${state.lineaLoteModo === 'DNIS' ? `
              <label class="mpmvp-field" style="grid-column:1/-1;">
                <span>Lista de DNIs (pegá desde Excel, separados por coma o salto de línea) *</span>
                <textarea id="txtMpMvpLoteDnis" rows="4" placeholder="Ej:&#10;30111222&#10;28999111&#10;35444555"></textarea>
              </label>
            ` : `
              <label class="mpmvp-field">
                <span>Límite base mínimo ($)</span>
                <input type="number" id="inpMpMvpLoteLimMin" min="0" step="1000" placeholder="Opcional" />
              </label>
              <label class="mpmvp-field">
                <span>Límite base máximo ($)</span>
                <input type="number" id="inpMpMvpLoteLimMax" min="0" step="1000" placeholder="Opcional" />
              </label>
              <label class="mpmvp-field" style="grid-column:1/-1;">
                <span>Palabra clave en nombre / DNI / observaciones (ej. "Municipal", "FEDEM", "Sidecreer")</span>
                <input type="text" id="inpMpMvpLoteBusq" placeholder="Opcional: filtrar por texto en ficha del asociado..." />
              </label>
              <div class="mpmvp-field" style="grid-column:1/-1;">
                <span>Filtros de Segmentación Masiva</span>
                <div style="display:flex;gap:0.55rem;flex-wrap:wrap;margin-top:4px;">
                  <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpLoteActivos" checked /> Solo asociados ACTIVOS</label>
                  <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpLoteAlDia" checked /> Solo AL DÍA (sin mora)</label>
                  <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpLoteSinEsta" /> Solo quienes NO tienen esta línea</label>
                  <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpLoteSoloConEsta" /> Solo quienes YA tienen esta línea</label>
                  <label class="mpmvp-check-pill"><input type="checkbox" id="chkMpMvpLoteConPush" /> Solo con App/Push activo</label>
                </div>
              </div>
            `}
            <label class="mpmvp-field" style="grid-column:1/-1;">
              <span>Observación / Nombre de Campaña (opcional)</span>
              <input type="text" id="inpMpMvpLoteObs" placeholder="Ej: Campaña activación Convenio Sidecreer Diciembre 2026" />
            </label>
          </div>

          <div class="mpmvp-form-actions" style="margin-top:0.85rem;">
            <button type="button" class="mp-btn mp-btn-primary" onclick="window.ejecutarLoteLineaMpMvp(true)" ${state.lineaLoteLoading ? 'disabled' : ''}>${state.lineaLoteLoading ? 'Calculando...' : 'Previsualizar Alcance del Lote'}
            </button>
          </div>
        </div>
        ${prevHtml}
      `;
    } else {
      // Subtab: Líneas por Asociado
      const q = (state.lineaAsocBusq || '').trim().toLowerCase();
      const coincidencias = q
        ? (state.asociados || []).filter((a) => `${a.dni} ${a.apellido_nombre}`.toLowerCase().includes(q)).slice(0, 12)
        : (state.asociados || []).slice(0, 10);

      const det = state.lineaAsocDetalle;
      const detalleHtml = det && det.asociado ? `
        <div class="mpmvp-form-card" style="margin-top:0.85rem;border-color:#93c5fd;">
          <div class="mpmvp-form-head">
            <h4>Líneas de Ayuda de <strong>${esc(det.asociado.apellido_nombre)}</strong> (DNI ${esc(det.asociado.dni)})</h4>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarLineasAsociadoMpMvp()">Cerrar</button>
          </div>
          <div class="mpmvp-lineas-asoc-grid">
            ${(det.lineas || []).map((l) => {
              const activa = l.estado === 'ACTIVA';
              const cuotas = Array.isArray(l.cuotas_habilitadas) ? l.cuotas_habilitadas : [1, 2, 3];
              const tipoSubL = String(l.tipo_sublimite || 'MONTO').toUpperCase();
              const limDefCard = l.limite_total || (activa ? 0 : l.limite_sugerido || 0);
              const cupoDefCard = l.cupo_disponible || (activa ? 0 : l.limite_sugerido || 0);
              const subHtml = `
                <label class="mpmvp-field" style="grid-column:1/-1;">
                  <span>Tipo de Sublímites (1 Pago vs Cuotas)</span>
                  <select id="selMpMvpAlTipoSub_${esc(l.linea_id)}" onchange="window.toggleSublimiteLineaAsocMpMvp('${esc(l.linea_id)}')">
                    <option value="UNICO" ${tipoSubL === 'UNICO' ? 'selected' : ''}>Límite único (sin diferenciar 1 Pago / Cuotas)</option>
                    <option value="MONTO" ${tipoSubL === 'MONTO' ? 'selected' : ''}>Montos manuales ($)</option>
                    <option value="PORCENTAJE" ${tipoSubL === 'PORCENTAJE' ? 'selected' : ''}>Porcentaje sobre Límite Total (%)</option>
                  </select>
                </label>
                <div id="boxMpMvpAlSubMonto_${esc(l.linea_id)}" style="grid-column:1/-1;display:${tipoSubL === 'MONTO' ? 'grid' : 'none'};grid-template-columns:1fr 1fr;gap:0.5rem;padding:0.55rem;border-radius:8px;border:1px dashed #94a3b8;">
                  <label class="mpmvp-field">
                    <span>Límite en 1 Pago ($)</span>
                    <input type="number" step="100" min="0" id="inpMpMvpAlLim1_${esc(l.linea_id)}" value="${esc(l.limite_1_pago ?? limDefCard)}" />
                  </label>
                  <label class="mpmvp-field">
                    <span>Disponible en 1 Pago ($)</span>
                    <input type="number" step="100" min="0" id="inpMpMvpAlCupo1_${esc(l.linea_id)}" value="${esc(l.cupo_1_pago ?? cupoDefCard)}" />
                  </label>
                  <label class="mpmvp-field">
                    <span>Límite en Cuotas ($)</span>
                    <input type="number" step="100" min="0" id="inpMpMvpAlLimC_${esc(l.linea_id)}" value="${esc(l.limite_cuotas ?? limDefCard)}" />
                  </label>
                  <label class="mpmvp-field">
                    <span>Disponible en Cuotas ($)</span>
                    <input type="number" step="100" min="0" id="inpMpMvpAlCupoC_${esc(l.linea_id)}" value="${esc(l.cupo_cuotas ?? cupoDefCard)}" />
                  </label>
                </div>
                <div id="boxMpMvpAlSubPct_${esc(l.linea_id)}" style="grid-column:1/-1;display:${tipoSubL === 'PORCENTAJE' ? 'grid' : 'none'};grid-template-columns:1fr 1fr;gap:0.5rem;padding:0.55rem;border-radius:8px;border:1px dashed #60a5fa;">
                  <label class="mpmvp-field">
                    <span>% Límite en 1 Pago (0-100%)</span>
                    <input type="number" step="1" min="0" max="100" id="inpMpMvpAlPct1_${esc(l.linea_id)}" value="${esc(l.pct_1_pago ?? 100)}" />
                  </label>
                  <label class="mpmvp-field">
                    <span>% Límite en Cuotas (0-100%)</span>
                    <input type="number" step="1" min="0" max="100" id="inpMpMvpAlPctC_${esc(l.linea_id)}" value="${esc(l.pct_cuotas ?? 100)}" />
                  </label>
                </div>
              `;
              return `
                <div class="mpmvp-linea-asoc-card ${activa ? 'is-active' : ''}" style="border-top:4px solid ${esc(l.color_hex || '#135596')};">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:0.55rem;">
                    <strong style="font-size:0.9rem;color:#0f2744;">${esc(l.nombre)}</strong>
                    <span class="mpmvp-badge ${activa ? 'mpmvp-badge--ok' : 'mpmvp-badge--neutral'}">${esc(l.estado)}</span>
                  </div>
                  <div class="mpmvp-form-grid" style="grid-template-columns:1fr 1fr;gap:0.55rem;">
                    <label class="mpmvp-field">
                      <span>Estado</span>
                      <select id="selMpMvpAlEst_${esc(l.linea_id)}">
                        <option value="ACTIVA" ${l.estado === 'ACTIVA' ? 'selected' : ''}>✅ ACTIVA</option>
                        <option value="INACTIVA" ${l.estado === 'INACTIVA' ? 'selected' : ''}>INACTIVA</option>
                        <option value="BLOQUEADA" ${l.estado === 'BLOQUEADA' ? 'selected' : ''}>BLOQUEADA</option>
                      </select>
                    </label>
                    <label class="mpmvp-field">
                      <span>Límite Total ($)</span>
                      <input type="number" step="100" min="0" id="inpMpMvpAlLim_${esc(l.linea_id)}" value="${esc(l.limite_total || (activa ? 0 : l.limite_sugerido || 0))}" />
                    </label>
                    <label class="mpmvp-field">
                      <span>Disponible Actual ($)</span>
                      <input type="number" step="100" min="0" id="inpMpMvpAlCupo_${esc(l.linea_id)}" value="${esc(l.cupo_disponible || (activa ? 0 : l.limite_sugerido || 0))}" />
                    </label>
                    ${subHtml}
                    <div class="mpmvp-field" style="grid-column:1/-1;">
                      <span>Cuotas habilitadas en la oferta de este asociado</span>
                      <div style="display:flex;gap:0.35rem;flex-wrap:wrap;align-items:center;padding-top:2px;">
                        ${[1, 2, 3, 6, 12, 18, 24, 36, 48].map((c) => `
                          <label class="mpmvp-check-pill" style="padding:3px 8px;font-size:0.74rem;">
                            <input type="checkbox" id="chkMpMvpAlCuo_${esc(l.linea_id)}_${c}" ${cuotas.includes(c) ? 'checked' : ''} /> ${c}
                          </label>
                        `).join('')}
                      </div>
                    </div>
                  </div>
                  <div style="margin-top:0.65rem;display:flex;justify-content:flex-end;">
                    <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.guardarLineaAsociadoMpMvp('${esc(det.asociado.id)}', '${esc(l.linea_id)}')">Guardar Línea</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : '';

      bodyHtml = `
        <div class="mpmvp-toolbar">
          <div class="mpmvp-filters">
            <input type="text" id="inpMpMvpBusqAsocLinea" value="${esc(state.lineaAsocBusq || '')}" placeholder="Buscar asociado por DNI o nombre..." oninput="window.buscarAsociadoParaLineasMpMvp(this.value)" />
          </div>
          <div class="mpmvp-toolbar-actions">
            <span class="mpmvp-cell-sub">Elegí un asociado para activar, desactivar o ajustar sus líneas individuales.</span>
          </div>
        </div>
        ${detalleHtml}
        <div class="mpmvp-table-wrap" style="margin-top:0.75rem;">
          <table class="mpmvp-table">
            <thead>
              <tr><th>DNI</th><th>Asociado</th><th>Estado</th><th>Límite Base</th><th>Acción</th></tr>
            </thead>
            <tbody>
              ${coincidencias.length === 0
                ? '<tr><td colspan="5" class="mpmvp-empty-cell">No se encontraron asociados con esa búsqueda.</td></tr>'
                : coincidencias.map((a) => `
                  <tr>
                    <td class="mpmvp-mono"><strong>${esc(a.dni)}</strong></td>
                    <td>${esc(a.apellido_nombre)}</td>
                    <td><span class="mpmvp-badge ${a.estado === 'ACTIVO' ? 'mpmvp-badge--ok' : 'mpmvp-badge--danger'}">${esc(a.estado)}</span></td>
                    <td>${esc(fmtArs(a.limite_total))}</td>
                    <td class="mpmvp-actions-cell">
                      <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.cargarLineasDeAsociadoMpMvp('${esc(a.id)}')">Gestionar Líneas</button>
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    panel.innerHTML = `
      ${kpisHtml}
      <div class="mpmvp-card">
        ${subtabsHtml}
        ${bodyHtml}
      </div>
    `;
  }

  function cambiarLineasSubtabMpMvp(sub) {
    state.lineasSubtab = sub || 'catalogo';
    state.lineaLotePreview = null;
    renderPanelLineas();
  }

  function irASolicitudesLineasMpMvp() {
    state.solicitudesSubtab = 'lineas';
    cambiarSubtabMpMvp('solicitudes');
  }

  function irALoteDeLineaMpMvp(lineaId) {
    state.lineaLoteSelectedId = lineaId;
    state.lineasSubtab = 'lote';
    state.lineaLotePreview = null;
    renderPanelLineas();
  }

  function onCambioLoteLineaSelectMpMvp(lineaId) {
    state.lineaLoteSelectedId = lineaId;
    state.lineaLotePreview = null;
    renderPanelLineas();
  }

  function cambiarModoLoteLineaMpMvp(modo) {
    state.lineaLoteModo = modo === 'DNIS' ? 'DNIS' : 'FILTROS';
    state.lineaLotePreview = null;
    renderPanelLineas();
  }

  function abrirNuevaLineaAyudaMpMvp() {
    state.editingLinea = null;
    state.lineaCamposDraft = [Object.assign({}, LINEA_CAMPOS_PRESETS.recibo)];
    state.formLineaAbierto = true;
    renderPanelLineas();
  }

  function abrirEditarLineaAyudaMpMvp(lineaId, focusReglas) {
    const found = state.lineas.find((l) => String(l.id) === String(lineaId));
    if (!found) return;
    state.editingLinea = Object.assign({}, found);
    state.lineaCamposDraft = Array.isArray(found.campos_solicitud)
      ? found.campos_solicitud.map((c) => Object.assign({}, c))
      : [];
    state.reglasOcDraft = (Boolean(found.es_linea_base) || String(found.codigo || '').toUpperCase() === 'MUTUAL_MODELO')
      ? _clonarReglasOcBo(found.reglas_disponible)
      : null;
    state.formLineaAbierto = true;
    renderPanelLineas();
    if (focusReglas) {
      setTimeout(() => {
        const el = document.getElementById('mpMvpSeccionReglasOc');
        if (el && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
    }
  }

  function cerrarFormLineaAyudaMpMvp() {
    state.formLineaAbierto = false;
    state.editingLinea = null;
    state.reglasOcDraft = null;
    renderPanelLineas();
  }

  function agregarCampoLineaPresetMpMvp(presetKey) {
    _sincronizarCamposDraftDesdeDom();
    const base = LINEA_CAMPOS_PRESETS[presetKey] || LINEA_CAMPOS_PRESETS.pregunta;
    const copy = Object.assign({}, base, {
      id: base.id ? `${base.id}_${state.lineaCamposDraft.length + 1}` : `pregunta_${state.lineaCamposDraft.length + 1}`,
    });
    state.lineaCamposDraft.push(copy);
    renderPanelLineas();
  }

  function quitarCampoLineaMpMvp(idx) {
    _sincronizarCamposDraftDesdeDom();
    state.lineaCamposDraft.splice(idx, 1);
    renderPanelLineas();
  }

  function actualizarTipoCampoLineaMpMvp(idx, nuevoTipo) {
    _sincronizarCamposDraftDesdeDom();
    if (state.lineaCamposDraft[idx]) {
      state.lineaCamposDraft[idx].tipo = nuevoTipo;
    }
    renderPanelLineas();
  }

  async function guardarLineaAyudaMpMvp(ev) {
    ev.preventDefault();
    _sincronizarCamposDraftDesdeDom();
    const isEdit = Boolean(state.editingLinea && state.editingLinea.id);
    const cuotas = [1, 2, 3, 6, 12, 18, 24, 36, 48].filter((c) => document.getElementById(`chkMpMvpLinCuo_${c}`)?.checked);
    const payload = {
      nombre: (document.getElementById('inpMpMvpLinNombre')?.value || '').trim(),
      codigo: (document.getElementById('inpMpMvpLinCodigo')?.value || '').trim(),
      subtitulo: (document.getElementById('inpMpMvpLinSubtitulo')?.value || '').trim(),
      publico_objetivo: (document.getElementById('inpMpMvpLinPublico')?.value || '').trim(),
      descripcion: (document.getElementById('txtMpMvpLinDesc')?.value || '').trim(),
      requisitos_resumen: (document.getElementById('inpMpMvpLinReq')?.value || '').trim(),
      limite_sugerido: Number(document.getElementById('inpMpMvpLinLimSug')?.value || 0),
      icono: '',
      color_hex: (document.getElementById('inpMpMvpLinColor')?.value || '#135596').trim(),
      orden: Number(document.getElementById('inpMpMvpLinOrden')?.value || 10),
      cuotas_default: cuotas.length ? cuotas : [1, 2, 3],
      activa: Boolean(document.getElementById('chkMpMvpLinActiva')?.checked),
      visible_para_solicitud: Boolean(document.getElementById('chkMpMvpLinVisibleSol')?.checked),
      campos_solicitud: state.lineaCamposDraft.filter((c) => c.label && c.label.trim()),
    };
    if (!payload.nombre) {
      toast('⚠️ Ingresá un nombre para la línea.');
      return;
    }
    const esBaseEdit = isEdit && (Boolean(state.editingLinea?.es_linea_base) || String(state.editingLinea?.codigo || '').toUpperCase() === 'MUTUAL_MODELO');
    if (esBaseEdit) {
      payload.reglas_disponible = _leerReglasOcDesdeDom();
    }
    try {
      if (isEdit) {
        await apiMvp(`/admin/lineas/${encodeURIComponent(state.editingLinea.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast(esBaseEdit ? '✅ Línea y reglas de análisis de disponible actualizadas.' : '✅ Línea de ayuda actualizada.');
      } else {
        await apiMvp('/admin/lineas', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast('✅ Nueva línea de ayuda creada.');
      }
      state.formLineaAbierto = false;
      state.editingLinea = null;
      state.reglasOcDraft = null;
      await cargarLineasAyuda();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function eliminarLineaAyudaMpMvp(lineaId, nombre) {
    if (!window.confirm(`¿Eliminar la línea "${nombre}"? Esta acción no se puede deshacer.`)) return;
    try {
      await apiMvp(`/admin/lineas/${encodeURIComponent(lineaId)}`, { method: 'DELETE' });
      toast('🗑️ Línea eliminada.');
      await cargarLineasAyuda();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function ejecutarLoteLineaMpMvp(isPreview) {
    const lineaId = document.getElementById('selMpMvpLoteLinea')?.value || state.lineaLoteSelectedId || (state.lineas[0] && state.lineas[0].id);
    if (!lineaId) {
      toast('⚠️ Seleccioná una línea de ayuda.');
      return;
    }
    state.lineaLoteSelectedId = lineaId;
    const accion = document.getElementById('selMpMvpLoteAccion')?.value || 'ACTIVAR';
    const limRaw = (document.getElementById('inpMpMvpLoteLim')?.value || '').trim();
    const cuotas = [1, 2, 3, 6, 12, 18, 24, 36, 48].filter((c) => document.getElementById(`chkMpMvpLoteCuo_${c}`)?.checked);
    const obs = (document.getElementById('inpMpMvpLoteObs')?.value || '').trim();

    const payload = {
      accion,
      preview: Boolean(isPreview),
      cuotas_habilitadas: cuotas.length ? cuotas : [1, 2, 3],
      observaciones: obs,
    };
    if (limRaw !== '') payload.limite_total = Number(limRaw);

    if (state.lineaLoteModo === 'DNIS') {
      payload.dnis = (document.getElementById('txtMpMvpLoteDnis')?.value || '').trim();
      if (!payload.dnis) {
        toast('⚠️ Pegá al menos un DNI para procesar el lote.');
        return;
      }
    } else {
      payload.solo_activos = Boolean(document.getElementById('chkMpMvpLoteActivos')?.checked);
      payload.solo_al_dia = Boolean(document.getElementById('chkMpMvpLoteAlDia')?.checked);
      payload.sin_esta_linea = Boolean(document.getElementById('chkMpMvpLoteSinEsta')?.checked);
      payload.solo_con_esta_linea = Boolean(document.getElementById('chkMpMvpLoteSoloConEsta')?.checked);
      payload.con_push = Boolean(document.getElementById('chkMpMvpLoteConPush')?.checked);
      const lMin = (document.getElementById('inpMpMvpLoteLimMin')?.value || '').trim();
      const lMax = (document.getElementById('inpMpMvpLoteLimMax')?.value || '').trim();
      if (lMin !== '') payload.limite_min = Number(lMin);
      if (lMax !== '') payload.limite_max = Number(lMax);
      payload.busqueda = (document.getElementById('inpMpMvpLoteBusq')?.value || '').trim();
    }

    if (!isPreview) {
      const cant = state.lineaLotePreview ? state.lineaLotePreview.total_encontrados : 0;
      if (!window.confirm(`¿Confirmás aplicar "${accion}" sobre ${cant || 'los'} asociado(s) seleccionados?`)) return;
    }

    return mpMvpRunAction(
      {
        key: 'lote_linea',
        busyLabel: isPreview ? 'Simulando lote...' : 'Aplicando lote...',
        modalTitle: isPreview ? 'Previsualizando lote de línea...' : 'Aplicando habilitación masiva de línea...',
        modalSub: isPreview
          ? 'Calculando asociados alcanzados según los filtros seleccionados.'
          : 'Actualizando límites y habilitaciones de la línea para los asociados seleccionados.',
      },
      async () => {
        state.lineaLoteLoading = true;
        renderPanelLineas();
        try {
          const res = await apiMvp(`/admin/lineas/${encodeURIComponent(lineaId)}/lote`, {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          if (isPreview) {
            state.lineaLotePreview = res;
          } else {
            toast(`✅ Lote ejecutado: ${res.procesados || 0} asociado(s) actualizados en ${res.linea_nombre || 'la línea'}.`);
            state.lineaLotePreview = null;
            await cargarLineasAyuda();
          }
        } catch (err) {
          toast(`⚠️ ${err.message}`);
        } finally {
          state.lineaLoteLoading = false;
          renderPanelLineas();
        }
      }
    );
  }

  function buscarAsociadoParaLineasMpMvp(val) {
    state.lineaAsocBusq = val || '';
    renderPanelLineas();
    const inp = document.getElementById('inpMpMvpBusqAsocLinea');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
  }

  async function cargarLineasDeAsociadoMpMvp(asociadoId) {
    state.lineaAsocLoading = true;
    try {
      const res = await apiMvp(`/admin/asociados/${encodeURIComponent(asociadoId)}/lineas`);
      state.lineaAsocDetalle = res;
      renderPanelLineas();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    } finally {
      state.lineaAsocLoading = false;
    }
  }

  function cerrarLineasAsociadoMpMvp() {
    state.lineaAsocDetalle = null;
    renderPanelLineas();
  }

  function irAGestionarLineasAsociadoMpMvp(asociadoId) {
    state.lineasSubtab = 'asociado';
    cambiarSubtabMpMvp('lineas');
    cargarLineasDeAsociadoMpMvp(asociadoId);
  }

  function toggleSublimiteLineaAsocMpMvp(lineaId) {
    const tipo = document.getElementById(`selMpMvpAlTipoSub_${lineaId}`)?.value || 'MONTO';
    const boxM = document.getElementById(`boxMpMvpAlSubMonto_${lineaId}`);
    const boxP = document.getElementById(`boxMpMvpAlSubPct_${lineaId}`);
    if (boxM) boxM.style.display = tipo === 'MONTO' ? 'grid' : 'none';
    if (boxP) boxP.style.display = tipo === 'PORCENTAJE' ? 'grid' : 'none';
  }

  async function guardarLineaAsociadoMpMvp(asociadoId, lineaId) {
    const estado = document.getElementById(`selMpMvpAlEst_${lineaId}`)?.value || 'ACTIVA';
    const limite_total = Number(document.getElementById(`inpMpMvpAlLim_${lineaId}`)?.value || 0);
    const cupo_disponible = Number(document.getElementById(`inpMpMvpAlCupo_${lineaId}`)?.value || 0);
    const cuotas = [1, 2, 3, 6, 12, 18, 24, 36, 48].filter((c) => document.getElementById(`chkMpMvpAlCuo_${lineaId}_${c}`)?.checked);
    const bodyObj = {
      linea_id: lineaId,
      estado,
      limite_total,
      cupo_disponible,
      cuotas_habilitadas: cuotas.length ? cuotas : [1, 2, 3],
    };
    const selTipoSub = document.getElementById(`selMpMvpAlTipoSub_${lineaId}`);
    if (selTipoSub) {
      bodyObj.tipo_sublimite = selTipoSub.value || 'MONTO';
      if (bodyObj.tipo_sublimite === 'PORCENTAJE') {
        bodyObj.pct_1_pago = Number(document.getElementById(`inpMpMvpAlPct1_${lineaId}`)?.value ?? 100);
        bodyObj.pct_cuotas = Number(document.getElementById(`inpMpMvpAlPctC_${lineaId}`)?.value ?? 100);
      } else if (bodyObj.tipo_sublimite === 'MONTO') {
        const readOpt = (id) => {
          const raw = document.getElementById(id)?.value;
          return raw !== '' && raw != null ? Number(raw) : undefined;
        };
        bodyObj.limite_1_pago = readOpt(`inpMpMvpAlLim1_${lineaId}`);
        bodyObj.cupo_1_pago = readOpt(`inpMpMvpAlCupo1_${lineaId}`);
        bodyObj.limite_cuotas = readOpt(`inpMpMvpAlLimC_${lineaId}`);
        bodyObj.cupo_cuotas = readOpt(`inpMpMvpAlCupoC_${lineaId}`);
      }
    }
    try {
      await apiMvp(`/admin/asociados/${encodeURIComponent(asociadoId)}/lineas`, {
        method: 'POST',
        body: JSON.stringify(bodyObj),
      });
      toast('✅ Línea del asociado actualizada.');
      await Promise.all([cargarLineasDeAsociadoMpMvp(asociadoId), cargarLineasAyuda(), cargarAsociados()]);
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  global.toggleSublimiteLineaAsocMpMvp = toggleSublimiteLineaAsocMpMvp;

  global.togglePanelOperacionQrMpMvp = togglePanelOperacionQrMpMvp;
  global.seleccionarModoOperacionQrMpMvp = seleccionarModoOperacionQrMpMvp;
  global.guardarConfigOperacionQrMpMvp = guardarConfigOperacionQrMpMvp;
  global.togglePanelMigrarCdnMpMvp = togglePanelMigrarCdnMpMvp;
  global.toggleCleanupMigrarCdnMpMvp = toggleCleanupMigrarCdnMpMvp;
  global.ejecutarMigracionCdnMpMvp = ejecutarMigracionCdnMpMvp;
  global.cargarLineasAyudaMpMvp = cargarLineasAyuda;
  global.cambiarLineasSubtabMpMvp = cambiarLineasSubtabMpMvp;
  global.irASolicitudesLineasMpMvp = irASolicitudesLineasMpMvp;
  global.irALoteDeLineaMpMvp = irALoteDeLineaMpMvp;
  global.onCambioLoteLineaSelectMpMvp = onCambioLoteLineaSelectMpMvp;
  global.cambiarModoLoteLineaMpMvp = cambiarModoLoteLineaMpMvp;
  global.abrirNuevaLineaAyudaMpMvp = abrirNuevaLineaAyudaMpMvp;
  global.abrirEditarLineaAyudaMpMvp = abrirEditarLineaAyudaMpMvp;
  global.cerrarFormLineaAyudaMpMvp = cerrarFormLineaAyudaMpMvp;
  global.actualizarPreviewReglasOcMpMvp = actualizarPreviewReglasOcMpMvp;
  global.agregarTramoReglaOcMpMvp = agregarTramoReglaOcMpMvp;
  global.quitarTramoReglaOcMpMvp = quitarTramoReglaOcMpMvp;
  global.restaurarReglasOcDefaultMpMvp = restaurarReglasOcDefaultMpMvp;
  global.agregarCampoLineaPresetMpMvp = agregarCampoLineaPresetMpMvp;
  global.quitarCampoLineaMpMvp = quitarCampoLineaMpMvp;
  global.actualizarTipoCampoLineaMpMvp = actualizarTipoCampoLineaMpMvp;
  global.guardarLineaAyudaMpMvp = guardarLineaAyudaMpMvp;
  global.eliminarLineaAyudaMpMvp = eliminarLineaAyudaMpMvp;
  global.ejecutarLoteLineaMpMvp = ejecutarLoteLineaMpMvp;
  global.buscarAsociadoParaLineasMpMvp = buscarAsociadoParaLineasMpMvp;
  global.cargarLineasDeAsociadoMpMvp = cargarLineasDeAsociadoMpMvp;
  global.cerrarLineasAsociadoMpMvp = cerrarLineasAsociadoMpMvp;
  global.irAGestionarLineasAsociadoMpMvp = irAGestionarLineasAsociadoMpMvp;
  global.guardarLineaAsociadoMpMvp = guardarLineaAsociadoMpMvp;
  global.cambiarSolicitudesSubtabMpMvp = cambiarSolicitudesSubtabMpMvp;
  global.aplicarFiltroSolicitudesLineaMpMvp = aplicarFiltroSolicitudesLineaMpMvp;
  global.abrirFichaSolicitudLineaMpMvp = abrirFichaSolicitudLineaMpMvp;
  global.cerrarFichaSolicitudLineaMpMvp = cerrarFichaSolicitudLineaMpMvp;
  global.verArchivoSolicitudLineaMpMvp = verArchivoSolicitudLineaMpMvp;
  global.resolverSolicitudLineaMpMvp = resolverSolicitudLineaMpMvp;
  global.toggleVigenciaNotifMpMvp = toggleVigenciaNotifMpMvp;
  global.verFacturaComercioLiqMpMvp = verFacturaComercioLiqMpMvp;
  global.renderPanelCuentasCorrientesMpMvp = renderPanelCuentasCorrientes;
  global.copiarTextoMpMvp = copiarTextoMpMvp;
  global.aprobarRevisionMetamapMpMvp = aprobarRevisionMetamapMpMvp;
  global.aplicarFiltroSolicitudesAyudaMpMvp = aplicarFiltroSolicitudesAyudaMpMvp;
  global.abrirFichaSolicitudAyudaMpMvp = abrirFichaSolicitudAyudaMpMvp;
  global.cerrarFichaSolicitudAyudaMpMvp = cerrarFichaSolicitudAyudaMpMvp;
  global.verArchivoSolicitudAyudaMpMvp = verArchivoSolicitudAyudaMpMvp;
  function _abrirAltaCuadConPrefill(prefill) {
    if (!tienePermisoMvp()) {
      toast('⛔ Solo Admin y Analista pueden operar Altas en CUAD.');
      return;
    }
    const abrir = () => {
      if (typeof global.abrirModalAltaCuad === 'function') {
        global.abrirModalAltaCuad(prefill);
      } else {
        toast('⚠️ No se pudo cargar el módulo CUAD. Recargá la página.');
      }
    };
    if (typeof global.abrirModalAltaCuad === 'function') {
      abrir();
      return;
    }
    if (typeof global.cargarModuloOnDemand === 'function') {
      global.cargarModuloOnDemand('evaluacionesCuad').then(abrir).catch(() => toast('⚠️ Error cargando módulo CUAD.'));
      return;
    }
    abrir();
  }

  function abrirAltaCuadDesdeVentaMpMvp(ventaId) {
    const v = (state.ventas || []).find((it) => String(it.id) === String(ventaId));
    if (!v) {
      toast('No se encontró la venta seleccionada.');
      return;
    }
    const cuotas = Number(v.cuotas) || 1;
    const monto = Number(v.monto) || 0;
    const valorCuota = Number(v.valor_cuota) || (cuotas > 0 ? Math.round((monto / cuotas) * 100) / 100 : monto);
    _abrirAltaCuadConPrefill({
      dni: v.asociado_dni || '',
      apellidoNombre: v.asociado_nombre || '',
      cuotas,
      importeCuota: valorCuota,
      capital: monto,
      observacion: `Mutual Modelo APP — Venta ${v.nro_comprobante || v.id}${v.comercio_nombre ? ' (' + v.comercio_nombre + ')' : ''}`,
      origen: 'venta'
    });
  }

  function abrirAltaCuadDesdeAyudaMpMvp(solId) {
    const s = (state.solicitudesAyuda || []).find((it) => String(it.id) === String(solId));
    if (!s) {
      toast('No se encontró la solicitud de ayuda económica.');
      return;
    }
    const cuotas = Number(s.propuesta_cuotas || s.cuotas_solicitadas) || 1;
    const capital = Number(s.propuesta_monto || s.monto_solicitado) || 0;
    const valorCuota = Number(s.propuesta_valor_cuota) || (cuotas > 0 ? Math.round((capital / cuotas) * 100) / 100 : capital);
    _abrirAltaCuadConPrefill({
      dni: s.asociado_dni || '',
      apellidoNombre: s.asociado_nombre || '',
      cuotas,
      importeCuota: valorCuota,
      capital,
      observacion: `Mutual Modelo APP — Ayuda ${s.nro_solicitud || s.id}${s.motivo ? ' · ' + s.motivo : ''}`,
      origen: 'ayuda'
    });
  }

  function abrirEvaluacionesFedemMpMvp(subtab, opts) {
    if (typeof global.abrirEvaluacionesFedemDirecto === 'function') {
      global.abrirEvaluacionesFedemDirecto(subtab, opts);
      return;
    }
    const targetSub = subtab || 'documentos';
    if (typeof global.cambiarVistaPrincipal === 'function') {
      global.cambiarVistaPrincipal('evaluaciones-fedem');
    }
    const ejecutar = () => {
      if (typeof global.mountEvaluacionesFedemPanel === 'function') {
        global.mountEvaluacionesFedemPanel('evalHubPanel_fedem');
      }
      if (typeof global.cambiarSubtabFedem === 'function') {
        global.cambiarSubtabFedem(targetSub);
      }
      if (opts && opts.importarAuditoria && typeof global.importarDesdeAuditoriaIaFedem === 'function') {
        global.importarDesdeAuditoriaIaFedem();
      }
    };
    if (typeof global.mountEvaluacionesFedemPanel === 'function') {
      ejecutar();
    } else if (typeof global.cargarModuloOnDemand === 'function') {
      global.cargarModuloOnDemand('evaluacionesFedem').then(ejecutar).catch(() => toast('⚠️ Error cargando Evaluaciones FEDEM.'));
    }
  }

  // ==========================================================================
  // PERSONALIZACIÓN DE BANNERS DE SERVICIOS (INICIO Y MÁS SERVICIOS)
  // ==========================================================================
  async function cargarBannersServiciosMpMvp(forzar) {
    if (state.bannersServiciosLoading) return;
    if (state.bannersServicios && !forzar) {
      renderPanelBannersServicios();
      return;
    }
    state.bannersServiciosLoading = true;
    renderPanelBannersServicios();
    try {
      const res = await apiMvp('/admin/banners-servicios', { method: 'GET' });
      state.bannersServicios = {
        home_cards: (res && res.home_cards) ? res.home_cards : {},
        mas_servicios_cards: (res && res.mas_servicios_cards) ? res.mas_servicios_cards : {},
        defaults: (res && res.defaults) ? res.defaults : { home_cards: {}, mas_servicios_cards: {} },
      };
    } catch (err) {
      toast(`⚠️ No se pudo cargar la configuración de banners: ${err.message}`);
    } finally {
      state.bannersServiciosLoading = false;
      renderPanelBannersServicios();
    }
  }

  function cambiarSubtabBannersServiciosMpMvp(sec) {
    state.bannersServiciosSubtab = sec === 'mas_servicios_cards' ? 'mas_servicios_cards' : 'home_cards';
    renderPanelBannersServicios();
  }

  function _actualizarCampoBannerServicioMpMvp(sec, cardId, campo, valor) {
    if (!state.bannersServicios || !state.bannersServicios[sec]) return;
    const item = state.bannersServicios[sec][cardId];
    if (!item) return;
    item[campo] = valor;
    _actualizarPreviewBannerServicioDom(sec, cardId);
  }

  function _actualizarPreviewBannerServicioDom(sec, cardId) {
    const prev = document.getElementById(`mpMvpBannerPrev_${sec}_${cardId}`);
    if (!prev || !state.bannersServicios || !state.bannersServicios[sec]) return;
    const item = state.bannersServicios[sec][cardId] || {};
    const imgUrl = item.imagen_url ? resolverUrlMediaPromoMpMvp(item.imagen_url) : '';
    const esOscuro = item.tema_texto === 'oscuro';
    const esHome = sec === 'home_cards';
    const bgHex = item.color_fondo || '#0F2744';

    if (imgUrl) {
      const scrim = esOscuro
        ? 'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.72) 45%, rgba(255,255,255,0.08) 100%)'
        : 'linear-gradient(180deg, rgba(11,31,56,0.86) 0%, rgba(15,39,68,0.56) 48%, rgba(15,39,68,0.12) 100%)';
      prev.style.background = `${scrim}, url('${imgUrl.replace(/'/g, "\\'")}') center / cover no-repeat`;
      prev.style.color = esOscuro ? '#111827' : '#ffffff';
      prev.style.borderColor = esOscuro ? '#e5dfd3' : 'rgba(255,255,255,0.22)';
    } else {
      prev.style.background = esHome ? bgHex : '#ffffff';
      prev.style.color = esHome ? '#ffffff' : '#0f2744';
      prev.style.borderColor = '#e5dfd3';
    }

    const titleEl = prev.querySelector('[data-prev-title]');
    const descEl = prev.querySelector('[data-prev-desc]');
    const ctaEl = prev.querySelector('[data-prev-cta]');
    const badgeEl = prev.querySelector('[data-prev-badge]');
    if (titleEl) titleEl.textContent = item.titulo || cardId;
    if (descEl) descEl.textContent = item.descripcion || '';
    if (ctaEl) ctaEl.textContent = `${item.cta_texto || 'Ingresar'} →`;
    if (badgeEl) {
      badgeEl.textContent = item.badge || '';
      badgeEl.style.display = item.badge ? 'inline-block' : 'none';
    }
    prev.style.opacity = item.oculto ? '0.45' : '1';
  }

  async function onSelectImagenBannerServicioMpMvp(sec, cardId, ev) {
    const file = ev && ev.target && ev.target.files ? ev.target.files[0] : null;
    if (ev && ev.target) ev.target.value = '';
    if (!file) return;
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (file.type && !allowed.includes(file.type.toLowerCase())) {
      toast('⚠️ Formato no admitido. Usá JPG, PNG o WEBP.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast('⚠️ La imagen supera el límite de 8 MB.');
      return;
    }
    state.bannersServiciosUploadingKey = `${sec}:${cardId}`;
    renderPanelBannersServicios();
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiMvp(
        `/admin/banners-servicios/${encodeURIComponent(sec)}/${encodeURIComponent(cardId)}/imagen`,
        { method: 'POST', body: fd }
      );
      if (state.bannersServicios && state.bannersServicios[sec] && state.bannersServicios[sec][cardId]) {
        state.bannersServicios[sec][cardId].imagen_url = (res && res.imagen_url) || '';
      }
      toast('✅ Imagen subida correctamente.');
    } catch (err) {
      toast(`⚠️ Error subiendo imagen: ${err.message}`);
    } finally {
      state.bannersServiciosUploadingKey = '';
      renderPanelBannersServicios();
    }
  }

  async function eliminarImagenBannerServicioMpMvp(sec, cardId) {
    state.bannersServiciosUploadingKey = `${sec}:${cardId}`;
    renderPanelBannersServicios();
    try {
      await apiMvp(
        `/admin/banners-servicios/${encodeURIComponent(sec)}/${encodeURIComponent(cardId)}/imagen`,
        { method: 'DELETE' }
      );
      if (state.bannersServicios && state.bannersServicios[sec] && state.bannersServicios[sec][cardId]) {
        state.bannersServicios[sec][cardId].imagen_url = '';
      }
      toast('🗑️ Imagen eliminada. Se usará el fondo por defecto.');
    } catch (err) {
      toast(`⚠️ Error eliminando imagen: ${err.message}`);
    } finally {
      state.bannersServiciosUploadingKey = '';
      renderPanelBannersServicios();
    }
  }

  function restaurarDefaultBannerServicioMpMvp(sec, cardId) {
    if (!state.bannersServicios || !state.bannersServicios.defaults) return;
    const def = (state.bannersServicios.defaults[sec] || {})[cardId];
    if (!def) return;
    state.bannersServicios[sec][cardId] = Object.assign({}, def);
    renderPanelBannersServicios();
    toast('↩️ Valores restaurados localmente. Hacé clic en "Guardar cambios" para publicar.');
  }

  async function guardarBannersServiciosMpMvp() {
    if (!state.bannersServicios || state.bannersServiciosSaving) return;
    state.bannersServiciosSaving = true;
    renderPanelBannersServicios();
    try {
      const res = await apiMvp('/admin/banners-servicios', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          home_cards: state.bannersServicios.home_cards || {},
          mas_servicios_cards: state.bannersServicios.mas_servicios_cards || {},
        }),
      });
      state.bannersServicios = {
        home_cards: (res && res.home_cards) || state.bannersServicios.home_cards,
        mas_servicios_cards: (res && res.mas_servicios_cards) || state.bannersServicios.mas_servicios_cards,
        defaults: state.bannersServicios.defaults || { home_cards: {}, mas_servicios_cards: {} },
      };
      toast('✅ Banners de servicios guardados y publicados en la App.');
    } catch (err) {
      toast(`⚠️ No se pudo guardar: ${err.message}`);
    } finally {
      state.bannersServiciosSaving = false;
      renderPanelBannersServicios();
    }
  }

  function renderPanelBannersServicios() {
    const box = document.getElementById('mpMvpBannersServiciosBox');
    if (!box) return;
    if (!esAdminMvp()) {
      box.innerHTML = '';
      return;
    }

    if (!state.bannersServicios && !state.bannersServiciosLoading) {
      cargarBannersServiciosMpMvp(false);
      return;
    }

    if (state.bannersServiciosLoading && !state.bannersServicios) {
      box.innerHTML = `
        <div class="mpmvp-form-card" style="margin-bottom:1rem;border:1.5px solid #cbd5e1;">
          <p style="margin:0;font-size:0.84rem;color:#64748b;">⏳ Cargando configuración de banners de servicios...</p>
        </div>
      `;
      return;
    }

    const sec = state.bannersServiciosSubtab === 'mas_servicios_cards' ? 'mas_servicios_cards' : 'home_cards';
    const esHome = sec === 'home_cards';
    const mapCards = (state.bannersServicios && state.bannersServicios[sec]) || {};
    const items = Object.values(mapCards).sort((a, b) => Number(a.orden || 99) - Number(b.orden || 99));

    const cardsHtml = items.map((item) => {
      const cid = String(item.id || '');
      const imgUrl = item.imagen_url ? resolverUrlMediaPromoMpMvp(item.imagen_url) : '';
      const esOscuro = item.tema_texto === 'oscuro';
      const isUp = state.bannersServiciosUploadingKey === `${sec}:${cid}`;
      const bgHex = item.color_fondo || '#0F2744';
      const scrim = esOscuro
        ? 'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.72) 45%, rgba(255,255,255,0.08) 100%)'
        : 'linear-gradient(180deg, rgba(11,31,56,0.86) 0%, rgba(15,39,68,0.56) 48%, rgba(15,39,68,0.12) 100%)';
      const prevBg = imgUrl
        ? `${scrim}, url('${esc(imgUrl)}') center / cover no-repeat`
        : (esHome ? bgHex : '#ffffff');
      const prevColor = imgUrl ? (esOscuro ? '#111827' : '#ffffff') : (esHome ? '#ffffff' : '#0f2744');

      return `
        <div style="border:1px solid #e2e8f0;border-radius:14px;padding:0.9rem;background:#fff;display:grid;grid-template-columns:minmax(210px,260px) 1fr;gap:1rem;align-items:start;">
          <div style="display:flex;flex-direction:column;gap:0.55rem;">
            <div
              id="mpMvpBannerPrev_${esc(sec)}_${esc(cid)}"
              style="position:relative;border-radius:18px;overflow:hidden;min-height:${esHome ? '170px' : '136px'};padding:0.9rem;display:flex;flex-direction:column;justify-content:space-between;border:1px solid #e5dfd3;box-shadow:0 6px 16px rgba(15,39,68,0.1);background:${prevBg};color:${prevColor};opacity:${item.oculto ? '0.45' : '1'};"
            >
              <div>
                <div data-prev-title style="font-size:${esHome ? '1.02rem' : '0.92rem'};font-weight:900;line-height:1.15;">${esc(item.titulo || cid)}</div>
                <div data-prev-desc style="font-size:0.74rem;opacity:0.9;margin-top:0.25rem;line-height:1.25;">${esc(item.descripcion || '')}</div>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.4rem;margin-top:0.65rem;">
                <span data-prev-cta style="font-size:0.76rem;font-weight:800;">${esc(item.cta_texto || 'Ingresar')} →</span>
                ${!esHome ? `<span data-prev-badge style="font-size:0.66rem;font-weight:800;padding:2px 8px;border-radius:999px;background:#0f2744;color:#fff;${item.badge ? '' : 'display:none;'}">${esc(item.badge || '')}</span>` : ''}
              </div>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:0.4rem;">
              <label class="mp-btn mp-btn-secondary" style="font-size:0.74rem;padding:0.35rem 0.65rem;cursor:pointer;margin:0;">
                ${isUp ? '⏳ Subiendo...' : '📷 Subir imagen'}
                <input type="file" accept="image/jpeg,image/png,image/webp" style="display:none;" onchange="window.onSelectImagenBannerServicioMpMvp('${esc(sec)}','${esc(cid)}',event)" ${isUp ? 'disabled' : ''} />
              </label>
              ${imgUrl ? `
                <button type="button" class="mp-btn mp-btn-ghost" style="font-size:0.74rem;padding:0.35rem 0.6rem;color:#b91c1c;" onclick="window.eliminarImagenBannerServicioMpMvp('${esc(sec)}','${esc(cid)}')" ${isUp ? 'disabled' : ''}>
                  Quitar foto
                </button>
              ` : ''}
              <button type="button" class="mp-btn mp-btn-ghost" style="font-size:0.74rem;padding:0.35rem 0.6rem;" onclick="window.restaurarDefaultBannerServicioMpMvp('${esc(sec)}','${esc(cid)}')">
                Restaurar
              </button>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:0.6rem;">
            <label style="display:flex;flex-direction:column;gap:3px;font-size:0.74rem;font-weight:700;color:#334155;">
              Título
              <input type="text" value="${esc(item.titulo || '')}" oninput="window._actualizarCampoBannerServicioMpMvp('${esc(sec)}','${esc(cid)}','titulo',this.value)" style="padding:0.42rem 0.55rem;border:1px solid #cbd5e1;border-radius:8px;font-size:0.8rem;" />
            </label>
            <label style="display:flex;flex-direction:column;gap:3px;font-size:0.74rem;font-weight:700;color:#334155;">
              Botón de acción (CTA)
              <input type="text" value="${esc(item.cta_texto || '')}" oninput="window._actualizarCampoBannerServicioMpMvp('${esc(sec)}','${esc(cid)}','cta_texto',this.value)" style="padding:0.42rem 0.55rem;border:1px solid #cbd5e1;border-radius:8px;font-size:0.8rem;" />
            </label>
            <label style="display:flex;flex-direction:column;gap:3px;font-size:0.74rem;font-weight:700;color:#334155;grid-column:1/-1;">
              Descripción breve
              <input type="text" value="${esc(item.descripcion || '')}" oninput="window._actualizarCampoBannerServicioMpMvp('${esc(sec)}','${esc(cid)}','descripcion',this.value)" style="padding:0.42rem 0.55rem;border:1px solid #cbd5e1;border-radius:8px;font-size:0.8rem;" />
            </label>
            <label style="display:flex;flex-direction:column;gap:3px;font-size:0.74rem;font-weight:700;color:#334155;grid-column:1/-1;">
              URL de imagen de fondo (opcional o subida desde PC)
              <input type="text" value="${esc(item.imagen_url || '')}" placeholder="https://... (dejar vacío para usar color)" oninput="window._actualizarCampoBannerServicioMpMvp('${esc(sec)}','${esc(cid)}','imagen_url',this.value)" style="padding:0.42rem 0.55rem;border:1px solid #cbd5e1;border-radius:8px;font-size:0.78rem;" />
            </label>
            <label style="display:flex;flex-direction:column;gap:3px;font-size:0.74rem;font-weight:700;color:#334155;">
              Contraste de texto sobre foto
              <select onchange="window._actualizarCampoBannerServicioMpMvp('${esc(sec)}','${esc(cid)}','tema_texto',this.value)" style="padding:0.42rem 0.55rem;border:1px solid #cbd5e1;border-radius:8px;font-size:0.8rem;background:#fff;">
                <option value="claro" ${!esOscuro ? 'selected' : ''}>Texto Claro (foto oscura)</option>
                <option value="oscuro" ${esOscuro ? 'selected' : ''}>Texto Oscuro (foto clara)</option>
              </select>
            </label>
            ${!esHome ? `
              <label style="display:flex;flex-direction:column;gap:3px;font-size:0.74rem;font-weight:700;color:#334155;">
                Etiqueta / Badge
                <input type="text" value="${esc(item.badge || '')}" oninput="window._actualizarCampoBannerServicioMpMvp('${esc(sec)}','${esc(cid)}','badge',this.value)" style="padding:0.42rem 0.55rem;border:1px solid #cbd5e1;border-radius:8px;font-size:0.8rem;" />
              </label>
            ` : `
              <label style="display:flex;flex-direction:column;gap:3px;font-size:0.74rem;font-weight:700;color:#334155;">
                Color de respaldo (sin foto)
                <input type="color" value="${esc(bgHex)}" oninput="window._actualizarCampoBannerServicioMpMvp('${esc(sec)}','${esc(cid)}','color_fondo',this.value)" style="height:34px;width:100%;padding:2px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;" />
              </label>
            `}
            <div style="display:flex;align-items:center;gap:0.75rem;padding-top:0.35rem;">
              <label style="display:inline-flex;align-items:center;gap:0.35rem;font-size:0.76rem;font-weight:700;color:#334155;cursor:pointer;">
                <input type="checkbox" ${item.oculto ? '' : 'checked'} onchange="window._actualizarCampoBannerServicioMpMvp('${esc(sec)}','${esc(cid)}','oculto',!this.checked)" />
                Visible en la App
              </label>
              <label style="display:inline-flex;align-items:center;gap:0.3rem;font-size:0.74rem;font-weight:700;color:#64748b;">
                Orden:
                <input type="number" min="1" max="99" value="${esc(item.orden || 1)}" oninput="window._actualizarCampoBannerServicioMpMvp('${esc(sec)}','${esc(cid)}','orden',Number(this.value)||1)" style="width:54px;padding:0.25rem 0.4rem;border:1px solid #cbd5e1;border-radius:6px;font-size:0.76rem;" />
              </label>
            </div>
          </div>
        </div>
      `;
    }).join('');

    box.innerHTML = `
      <div class="mpmvp-form-card" style="margin-bottom:1rem;border:1.5px solid #cbd5e1;">
        <div class="mpmvp-form-head" style="flex-wrap:wrap;gap:0.75rem;">
          <div>
            <h4 style="margin:0;">Personalización de Banners de Servicios (Inicio y Más Servicios)</h4>
            <p style="margin:4px 0 0;font-size:0.82rem;color:#64748b;">
              Subí imágenes de fondo, ajustá el contraste de texto (claro u oscuro), editá títulos, descripciones y botones de acción manteniendo las tarjetas apilables de Inicio y las 2 columnas de Más Servicios.
            </p>
          </div>
          <div style="display:flex;gap:0.5rem;align-items:center;">
            <button type="button" class="mp-btn mp-btn-ghost" onclick="window.cargarBannersServiciosMpMvp(true)" ${state.bannersServiciosLoading ? 'disabled' : ''}>
              ↻ Recargar
            </button>
            <button type="button" class="mp-btn mp-btn-primary" onclick="window.guardarBannersServiciosMpMvp()" ${state.bannersServiciosSaving ? 'disabled' : ''}>
              ${state.bannersServiciosSaving ? 'Guardando...' : '💾 Guardar cambios'}
            </button>
          </div>
        </div>

        <div class="mpmvp-push-subtabs" style="margin:0.85rem 0;">
          <button type="button" class="mpmvp-push-subtab ${esHome ? 'active' : ''}" onclick="window.cambiarSubtabBannersServiciosMpMvp('home_cards')">
            Tarjetas de Inicio (Apilables)
          </button>
          <button type="button" class="mpmvp-push-subtab ${!esHome ? 'active' : ''}" onclick="window.cambiarSubtabBannersServiciosMpMvp('mas_servicios_cards')">
            Grilla "Más Servicios" (2 columnas)
          </button>
        </div>

        <div style="display:flex;flex-direction:column;gap:0.75rem;">
          ${cardsHtml || '<p style="font-size:0.82rem;color:#64748b;">No hay tarjetas configuradas en esta sección.</p>'}
        </div>
      </div>
    `;
  }

  global.cargarBannersServiciosMpMvp = cargarBannersServiciosMpMvp;
  global.cambiarSubtabBannersServiciosMpMvp = cambiarSubtabBannersServiciosMpMvp;
  global._actualizarCampoBannerServicioMpMvp = _actualizarCampoBannerServicioMpMvp;
  global.onSelectImagenBannerServicioMpMvp = onSelectImagenBannerServicioMpMvp;
  global.eliminarImagenBannerServicioMpMvp = eliminarImagenBannerServicioMpMvp;
  global.restaurarDefaultBannerServicioMpMvp = restaurarDefaultBannerServicioMpMvp;
  global.guardarBannersServiciosMpMvp = guardarBannersServiciosMpMvp;
  global.guardarGestionSolicitudAyudaMpMvp = guardarGestionSolicitudAyudaMpMvp;
  global.revertirSolicitudAyudaCuadMpMvp = revertirSolicitudAyudaCuadMpMvp;
  global.abrirAltaCuadDesdeVentaMpMvp = abrirAltaCuadDesdeVentaMpMvp;
  global.abrirAltaCuadDesdeAyudaMpMvp = abrirAltaCuadDesdeAyudaMpMvp;
  global.abrirEvaluacionesFedemMpMvp = abrirEvaluacionesFedemMpMvp;
  global.setColorPresetPromoBannerMpMvp = setColorPresetPromoBannerMpMvp;
  global.onSelectBannerFilePromoMpMvp = onSelectBannerFilePromoMpMvp;
  global.onDropBannerFilePromoMpMvp = onDropBannerFilePromoMpMvp;
  global.eliminarBannerImagenPromoMpMvp = eliminarBannerImagenPromoMpMvp;
  global.aplicarFiltroLegalesMpMvp = aplicarFiltroLegalesMpMvp;
  global.abrirFichaLegalMpMvp = abrirFichaLegalMpMvp;
  global.cerrarFichaLegalMpMvp = cerrarFichaLegalMpMvp;
  global.descargarConstanciaLegalAdminMpMvp = descargarConstanciaLegalAdminMpMvp;
  global.descargarAdjuntoLegalAdminMpMvp = descargarAdjuntoLegalAdminMpMvp;
  global.guardarResolucionLegalMpMvp = guardarResolucionLegalMpMvp;
  global.mpMvpRunAction = mpMvpRunAction;
  global.mpMvpMostrarProcesando = mostrarVentanaProcesandoMpMvp;
  global.mpMvpActualizarProcesando = actualizarVentanaProcesandoMpMvp;
  global.mpMvpOcultarProcesando = ocultarVentanaProcesandoMpMvp;
  global.setBtnBusyMpMvp = setBtnBusyMpMvp;
  global.setTopbarLoadingMpMvp = setTopbarLoadingMpMvp;
  global.toggleRowMenuMpMvp = toggleRowMenuMpMvp;
  global.cerrarRowMenusMpMvp = cerrarRowMenusMpMvp;
  global.abrirOnboardingDesdeConfigMpMvp = abrirOnboardingDesdeConfigMpMvp;
  global.irAVentasSinTicketMpMvp = irAVentasSinTicketMpMvp;
  global.limpiarFiltrosAsociadosMpMvp = limpiarFiltrosAsociadosMpMvp;
  global.limpiarFiltrosVentasMpMvp = limpiarFiltrosVentasMpMvp;
  global._setAdvFilterAsocMpMvp = function (open) { state.advFiltersAsocOpen = Boolean(open); };
  global._setAdvFilterVentasMpMvp = function (open) { state.advFiltersVentasOpen = Boolean(open); };
})(window);
