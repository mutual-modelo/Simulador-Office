/* ==========================================================================
   js/asociadoHub360.js — Hub Unificador de Asociados (Ficha 360°) v6
   Centraliza:
   - Dashboard inicial paginado de asociados (reemplaza estado vacío gigante)
   - Cabecera unificada Ficha 360° con 6 sub-pestañas contextualizadas por DNI:
     1. Resumen y Datos
     2. Gestiones e Historial
     3. Evaluaciones (CUAD · FEDEM · SIDECREER)
     4. Documentación y Auditoría IA
     5. Firmas y Legajo Digital (MetaMap)
     6. Ecosistema (App · Puntos · WhatsApp / Teleprom)
   ========================================================================== */
(function (global) {
  'use strict';

  const RECENT_KEY = 'mm_asoc360_recents_v1';
  const state = {
    current: null, // { dni, nombre, cuil, estado, telefono, email }
    activeTab: 'resumen',
    dirPage: 1,
    dirPageSize: 15,
    gestPage: 1,
    gestPageSize: 10,
    sidecreerCache: {}, // dni -> payload historial
    sidecreerLoading: false,
    sidecreerError: '',
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function onlyDigits(v) {
    return String(v || '').replace(/\D+/g, '');
  }

  function getInitials(name, dni) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return String(dni || 'AS').slice(-2).toUpperCase();
  }

  function loadRecents() {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveRecent(asoc) {
    if (!asoc || !asoc.dni) return;
    const dni = onlyDigits(asoc.dni);
    if (!dni) return;
    const list = loadRecents().filter(function (x) { return onlyDigits(x.dni) !== dni; });
    list.unshift({
      dni: dni,
      nombre: asoc.nombre || 'Asociado ' + dni,
      estado: asoc.estado || 'ACTIVO',
      telefono: asoc.telefono || '',
      ts: Date.now(),
    });
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 40)));
    } catch (_) { /* ignore quota */ }
  }

  function collectDirectoryItems() {
    const map = new Map();
    // 1. Recientes consultados
    loadRecents().forEach(function (r) {
      const d = onlyDigits(r.dni);
      if (d) map.set(d, Object.assign({ source: 'Reciente' }, r));
    });
    // 2. Cache de padrón si existe
    const padronArr = global._padronAsociadosCache || global.asociadosPadronCache || [];
    if (Array.isArray(padronArr)) {
      padronArr.forEach(function (a) {
        const d = onlyDigits(a.dni || a.documento);
        if (!d) return;
        const nombre = a.apellido_nombre || a.nombre_completo || ((a.apellido || '') + ' ' + (a.nombre || '')).trim() || ('DNI ' + d);
        if (!map.has(d)) {
          map.set(d, {
            dni: d,
            nombre: nombre,
            estado: a.estado_perfil || a.estado || 'ACTIVO',
            telefono: a.telefono || a.celular || '',
            source: 'Padrón',
          });
        }
      });
    }
    // 3. Expedientes en memoria (gestiones)
    const exps = global.gestionesCache || global.expedientesCache || global.listaGestionesGlobal || [];
    if (Array.isArray(exps)) {
      exps.forEach(function (g) {
        const d = onlyDigits(g.dni || g.asociado_dni || g.cliente_dni);
        if (!d || map.has(d)) return;
        map.set(d, {
          dni: d,
          nombre: g.nombre_completo || g.asociado_nombre || g.cliente || ('DNI ' + d),
          estado: g.estado || 'EN GESTIÓN',
          telefono: g.telefono || '',
          source: 'Gestión',
        });
      });
    }
    return Array.from(map.values());
  }

  function getGestionesForDni(dni) {
    const clean = onlyDigits(dni);
    if (!clean) return [];
    const pools = [
      global.gestionesCache,
      global.expedientesCache,
      global.listaGestionesGlobal,
      global.solicitudesMutual,
    ];
    const seen = new Set();
    const out = [];
    pools.forEach(function (arr) {
      if (!Array.isArray(arr)) return;
      arr.forEach(function (g) {
        const gd = onlyDigits(g.dni || g.asociado_dni || g.cliente_dni);
        if (gd !== clean) return;
        const key = String(g.id || g.codigo || g.numero_expediente || Math.random());
        if (seen.has(key)) return;
        seen.add(key);
        out.push(g);
      });
    });
    return out;
  }

  function abrirAsociadoPorDni(dni) {
    const clean = onlyDigits(dni);
    if (!clean) return;
    const inp = document.getElementById('inputBuscarFichaPadron');
    if (inp) inp.value = clean;
    if (typeof global.seleccionarAsociadoPadron === 'function') {
      global.seleccionarAsociadoPadron(clean);
    } else if (typeof global.abrirFichaAsociadoPorDni === 'function') {
      global.abrirFichaAsociadoPorDni(clean);
    } else if (typeof global.buscarPadronFichasAsociados === 'function') {
      global.buscarPadronFichasAsociados();
    }
  }

  function _leerFiltrosDirectorio360() {
    const val = function (id) {
      const el = document.getElementById(id);
      return el ? String(el.value || '').trim() : '';
    };
    const prestSel = val('selectFiltroPrestamosFedemPadron');
    return {
      q: val('inputBuscarFichaPadron'),
      estado_perfil: val('selectFiltroEstadoFichaPadron') || 'TODOS',
      organismo: val('selectFiltroOrganismoPadron') || 'TODOS',
      localidad: val('inputFiltroLocalidadPadron'),
      condicion: val('selectFiltroCondicionPadron') || 'TODOS',
      con_disponible: val('selectFiltroDisponiblePadron') || 'TODOS',
      sexo: val('selectFiltroSexoPadron') || 'TODOS',
      fuente: val('selectFiltroFuentePadron') || 'TODAS',
      solo_activos_fedem: prestSel === 'ACTIVOS' ? 'true' : '',
      con_prestamos: prestSel === 'CON_PRESTAMOS' ? 'true' : '',
    };
  }

  function _fmtPesosDir360(v) {
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return '—';
    return '$' + n.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  function _pillsOrigenDir360(fuentesRaw) {
    const arr = Array.isArray(fuentesRaw) && fuentesRaw.length ? fuentesRaw : ['LOCAL'];
    const hasCuadModelo = arr.some(function (x) { return String(x || '').toUpperCase() === 'CUAD_MODELO'; });
    const filtered = hasCuadModelo
      ? arr.filter(function (x) { return String(x || '').toUpperCase() !== 'CUAD'; })
      : arr;
    return filtered.map(function (f) {
      const up = String(f || '').toUpperCase();
      if (up === 'FEDEM') {
        return '<span style="display:inline-flex;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe;margin-right:3px;">FEDEM · MODELO</span>';
      }
      if (up === 'CUAD_MODELO') {
        return '<span style="display:inline-flex;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;margin-right:3px;">CUAD · MODELO</span>';
      }
      if (up === 'CUAD') {
        return '<span style="display:inline-flex;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:600;background:#f0fdf4;color:#166534;border:1px solid #bbf7d0;margin-right:3px;">CUAD</span>';
      }
      return '<span style="display:inline-flex;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:600;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;margin-right:3px;">' + esc(up || 'LOCAL') + '</span>';
    }).join('');
  }

  function _renderDirectorioTableHtml(items, total, page, pageSize, kpis) {
    const k = kpis || {};
    const totalPadron = Number(k.total_padron != null ? k.total_padron : total) || 0;
    const conFedem = Number(k.con_fedem || 0);
    const conCuad = Number(k.con_cuad || 0);
    const aptosCount = Number(k.aptos != null ? k.aptos : items.filter(function (x) { return /apto|activo|aprob/i.test(String(x.perfil_validacion_estado || x.estado || '')); }).length) || 0;
    const conDisp = Number(k.con_disponible || 0);

    const rowsHtml = items.length
      ? items.map(function (it) {
          const dni = onlyDigits(it.dni || '');
          const nombre = it.apellido_nombres || it.nombre || ('DNI ' + dni);
          const estado = it.perfil_validacion_estado || it.estado || 'PENDIENTE';
          const org = it.organismo && it.organismo !== 'SIN_ESPECIFICAR' ? it.organismo : '—';
          const dispTxt = _fmtPesosDir360(it.ultimo_disponible);
          const prestCant = Number(it.fedem_prestamos_activos || 0);
          const prestTxt = prestCant > 0 ? (prestCant + ' act.') : (it.fedem_activo === false ? 'Inactivo' : '—');
          return (
            '<tr>' +
              '<td class="v6-nowrap-cell tabular-nums"><strong>' + esc(dni) + '</strong></td>' +
              '<td><div style="font-weight:700;color:#0f2744;">' + esc(nombre) + '</div>' +
                (it.localidad ? '<div style="font-size:0.71rem;color:#64748b;">' + esc(it.localidad) + '</div>' : '') +
              '</td>' +
              '<td class="v6-nowrap-cell">' + _pillsOrigenDir360(it.fuentes_origen) + '</td>' +
              '<td style="font-size:0.78rem;color:#334155;">' + esc(org) + '</td>' +
              '<td class="v6-nowrap-cell tabular-nums" style="font-weight:700;color:#065f46;">' + esc(dispTxt) + '</td>' +
              '<td class="v6-nowrap-cell tabular-nums" style="font-size:0.77rem;color:#334155;">' + esc(prestTxt) + '</td>' +
              '<td><span class="badge">' + esc(estado) + '</span></td>' +
              '<td style="text-align:right;">' +
                '<button type="button" class="v6-btn-normal" style="padding:5px 12px;font-size:0.78rem;" onclick="window.asociadoHub360.abrir(\'' + esc(dni) + '\')">Abrir Ficha 360°</button>' +
              '</td>' +
            '</tr>'
          );
        }).join('')
      : '<tr><td colspan="8" style="text-align:center;padding:24px;color:#64748B;">No se encontraron asociados con los filtros actuales. Usá «Sincronizar FEDEM / CUAD» para importar todo el padrón de Mutual Modelo.</td></tr>';

    const pagerHtml = (global.uiPagination && total > pageSize)
      ? global.uiPagination.renderHtml({
          total: total,
          page: page,
          pageSize: pageSize,
          onPageFn: 'window.asociadoHub360.goDirPage',
          onSizeFn: 'window.asociadoHub360.setDirPageSize',
          sizes: [15, 25, 50, 100],
          itemLabel: 'asociados',
        })
      : '';

    const ultSyncRaw = k.ultima_sincronizacion_general_at || '';
    const ultSyncTxt = ultSyncRaw
      ? (typeof global.formatearFechaHoraAR === 'function' ? global.formatearFechaHoraAR(ultSyncRaw) : String(ultSyncRaw).slice(0, 16).replace('T', ' '))
      : 'Sin sincronizar aún';

    return (
      '<div class="asoc360-dashboard">' +
        '<div class="asoc360-ledger">' +
          '<div class="asoc360-ledger-item"><div class="asoc360-ledger-label">Padrón Total (Base 360°)</div><div class="asoc360-ledger-val tabular-nums">' + totalPadron.toLocaleString('es-AR') + '</div></div>' +
          '<div class="asoc360-ledger-item"><div class="asoc360-ledger-label">Sincronizados FEDEM / CUAD</div><div class="asoc360-ledger-val tabular-nums">' + conFedem.toLocaleString('es-AR') + ' / ' + conCuad.toLocaleString('es-AR') + '</div><div class="tabular-nums" style="font-size:0.7rem;color:#64748b;margin-top:2px;">Última sync: ' + esc(ultSyncTxt) + '</div></div>' +
          '<div class="asoc360-ledger-item"><div class="asoc360-ledger-label">Aptos / Con Disponible</div><div class="asoc360-ledger-val tabular-nums">' + aptosCount.toLocaleString('es-AR') + ' · ' + conDisp.toLocaleString('es-AR') + '</div></div>' +
        '</div>' +
        '<div style="overflow-x:auto;">' +
          '<table class="asoc360-recent-table" aria-label="Directorio completo de asociados">' +
            '<thead><tr><th>DNI</th><th>Asociado</th><th>Origen</th><th>Organismo</th><th>Disp. CUAD</th><th>FEDEM</th><th>Estado</th><th style="text-align:right;">Acción</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
        '</div>' +
        pagerHtml +
      '</div>'
    );
  }

  let _dirFetchSeq = 0;

  async function renderDirectoryDashboard() {
    const box = document.getElementById('asoc360EmptyDashboard');
    if (!box) return;

    const apiBase = typeof global.RENDER_API_URL === 'string' ? global.RENDER_API_URL : '';
    const fetchFn = typeof global.fetchConTimeout === 'function' ? global.fetchConTimeout : null;

    if (!apiBase || !fetchFn) {
      const localItems = collectDirectoryItems();
      const sliced = global.uiPagination
        ? global.uiPagination.slice(localItems, state.dirPage, state.dirPageSize)
        : { items: localItems.slice(0, 15), page: 1, pageSize: 15, total: localItems.length };
      box.innerHTML = _renderDirectorioTableHtml(sliced.items, localItems.length, sliced.page, sliced.pageSize, null);
      return;
    }

    const seq = ++_dirFetchSeq;
    const f = _leerFiltrosDirectorio360();
    const qs = new URLSearchParams();
    if (f.q) qs.set('q', f.q);
    if (f.estado_perfil && f.estado_perfil !== 'TODOS') qs.set('estado_perfil', f.estado_perfil);
    if (f.organismo && f.organismo !== 'TODOS') qs.set('organismo', f.organismo);
    if (f.localidad) qs.set('localidad', f.localidad);
    if (f.condicion && f.condicion !== 'TODOS') qs.set('condicion', f.condicion);
    if (f.con_disponible && f.con_disponible !== 'TODOS') qs.set('con_disponible', f.con_disponible);
    if (f.sexo && f.sexo !== 'TODOS') qs.set('sexo', f.sexo);
    if (f.fuente && f.fuente !== 'TODAS') qs.set('fuente', f.fuente);
    if (f.solo_activos_fedem) qs.set('solo_activos_fedem', 'true');
    if (f.con_prestamos) qs.set('con_prestamos', 'true');
    qs.set('page', String(state.dirPage || 1));
    qs.set('page_size', String(state.dirPageSize || 25));

    try {
      const resp = await fetchFn(apiBase + '/api/asociados/directorio?' + qs.toString(), { method: 'GET' }, 15000);
      if (seq !== _dirFetchSeq) return;
      if (resp && resp.ok) {
        const data = await resp.json().catch(function () { return {}; });
        if (data && data.ok !== false && Array.isArray(data.items)) {
          box.innerHTML = _renderDirectorioTableHtml(
            data.items,
            Number(data.total || 0),
            Number(data.page || 1),
            Number(data.page_size || state.dirPageSize || 25),
            data.kpis || {}
          );
          if (typeof global.verificarSyncPadronActivo360 === 'function') {
            global.verificarSyncPadronActivo360();
          }
          return;
        }
      }
    } catch (err) {
      console.warn('Directorio 360 backend no disponible, usando caché local:', err);
    }

    if (seq !== _dirFetchSeq) return;
    const localItems = collectDirectoryItems();
    const sliced = global.uiPagination
      ? global.uiPagination.slice(localItems, state.dirPage, state.dirPageSize)
      : { items: localItems.slice(0, 15), page: 1, pageSize: 15, total: localItems.length };
    box.innerHTML = _renderDirectorioTableHtml(sliced.items, localItems.length, sliced.page, sliced.pageSize, null);
  }

  function renderSubpanel() {
    const panel = document.getElementById('asoc360SubpanelContainer');
    const detail = document.getElementById('fichaAsociadoDetalleContainer');
    if (!panel || !detail || !state.current) return;

    const c = state.current;
    const dni = esc(c.dni);

    if (state.activeTab === 'resumen') {
      panel.style.display = 'none';
      detail.style.display = 'block';
      return;
    }

    detail.style.display = 'none';
    panel.style.display = 'block';

    if (state.activeTab === 'gestiones') {
      const gestiones = getGestionesForDni(c.dni);
      const sliced = global.uiPagination
        ? global.uiPagination.slice(gestiones, state.gestPage, state.gestPageSize)
        : { items: gestiones.slice(0, 10), page: 1, pageSize: 10 };
      const rows = sliced.items.length
        ? sliced.items.map(function (g) {
            const id = esc(g.codigo || g.id || '—');
            const linea = esc(g.linea || g.producto || g.tipo || 'Ayuda Económica');
            const monto = g.monto ? ('$' + Number(g.monto).toLocaleString('es-AR')) : '—';
            const estado = esc(g.estado || 'En gestión');
            const fecha = esc(String(g.fecha || g.created_at || '').slice(0, 10) || '—');
            return (
              '<tr>' +
                '<td class="v6-nowrap-cell"><strong>' + id + '</strong></td>' +
                '<td>' + linea + '</td>' +
                '<td class="v6-nowrap-cell">' + esc(monto) + '</td>' +
                '<td>' + estado + '</td>' +
                '<td class="v6-nowrap-cell">' + fecha + '</td>' +
              '</tr>'
            );
          }).join('')
        : '<tr><td colspan="5" style="text-align:center;padding:20px;color:#64748B;">No se registran gestiones cargadas en caché para este DNI. Podés iniciar una nueva solicitud o sincronizar expedientes.</td></tr>';

      const pager = (global.uiPagination && gestiones.length > state.gestPageSize)
        ? global.uiPagination.renderHtml({
            total: gestiones.length,
            page: sliced.page,
            pageSize: sliced.pageSize,
            onPageFn: 'window.asociadoHub360.goGestPage',
            onSizeFn: 'window.asociadoHub360.setGestPageSize',
            sizes: [10, 20, 50],
            itemLabel: 'gestiones',
          })
        : '';

      panel.innerHTML =
        '<div class="asoc360-subpanel">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:10px;flex-wrap:wrap;">' +
            '<div><h3 style="margin:0;font-family:Lora,Georgia,serif;font-size:1rem;color:#0F2744;">Historial de Gestiones</h3><p style="margin:2px 0 0;font-size:0.78rem;color:#64748B;">Expedientes y solicitudes vinculados al DNI ' + dni + '.</p></div>' +
            '<button type="button" class="btn-primary" style="padding:6px 14px;font-size:0.8rem;" onclick="window.cambiarPestana && window.cambiarPestana(\'view-simulador\')">+ Nueva Solicitud en Simulador</button>' +
          '</div>' +
          '<div style="overflow-x:auto;"><table class="asoc360-recent-table"><thead><tr><th>ID</th><th>Línea</th><th>Monto</th><th>Estado</th><th>Fecha</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
          pager +
        '</div>';
      return;
    }

    if (state.activeTab === 'evaluaciones') {
      panel.innerHTML =
        '<div class="asoc360-subpanel">' +
          '<div style="margin-bottom:12px;"><h3 style="margin:0;font-family:Lora,Georgia,serif;font-size:1rem;color:#0F2744;">Evaluaciones del Asociado (DNI ' + dni + ')</h3><p style="margin:2px 0 0;font-size:0.78rem;color:#64748B;">Ejecutá o consultá calificaciones en CUAD, FEDEM y SIDECREER pre-completando automáticamente este DNI.</p></div>' +
          '<div class="asoc360-subpanel-grid">' +
            '<div class="asoc360-module-card"><div><h4>Evaluación CUAD</h4><p>Consulta de disponible municipal, pre-cierre y alta en convenio.</p></div><button type="button" class="btn-primary" style="padding:7px 12px;font-size:0.8rem;" onclick="window.asociadoHub360.irEvaluacion(\'cuad\')">Consultar en CUAD</button></div>' +
            '<div class="asoc360-module-card"><div><h4>Evaluación FEDEM</h4><p>Consulta de padrón provincial, cálculo de ayuda y recibos.</p></div><button type="button" class="btn-primary" style="padding:7px 12px;font-size:0.8rem;" onclick="window.asociadoHub360.irEvaluacion(\'fedem\')">Consultar en FEDEM</button></div>' +
            '<div class="asoc360-module-card"><div><h4>Evaluación SIDECREER</h4><p>Disponible en cuotas, tarjeta Sidecreer y link de pago.</p></div><button type="button" class="btn-primary" style="padding:7px 12px;font-size:0.8rem;" onclick="window.asociadoHub360.irEvaluacion(\'sidecreer\')">Consultar en SIDECREER</button></div>' +
          '</div>' +
        '</div>';
      return;
    }

    if (state.activeTab === 'auditoria') {
      panel.innerHTML =
        '<div class="asoc360-subpanel">' +
          '<div style="margin-bottom:12px;"><h3 style="margin:0;font-family:Lora,Georgia,serif;font-size:1rem;color:#0F2744;">Documentación y Validaciones</h3><p style="margin:2px 0 0;font-size:0.78rem;color:#64748B;">Acciones puntuales para el DNI ' + dni + ' (los controles de Boletín ER y CajaJPER corren en background en Legajo Digital y Firmas AMMER).</p></div>' +
          '<div class="asoc360-subpanel-grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));">' +
            '<div class="asoc360-module-card"><div><h4>Analizar Recibo (FEDEM)</h4><p>Evaluación de recibos de haberes, márgenes 30%/50% y cálculo de ayuda con soporte IA.</p></div><button type="button" class="btn-primary" style="padding:7px 12px;font-size:0.8rem;" onclick="window.asociadoHub360 && window.asociadoHub360.irEvaluacion(\'fedem\')">Analizar Recibo (FEDEM)</button></div>' +
            '<div class="asoc360-module-card"><div><h4>Legajo Digital (MetaMap · CajaJPER)</h4><p>Validación directa de DNI, RENAPER, AML, Boletín ER y CajaJPER en Inspector 360°.</p></div><button type="button" class="btn-primary" style="padding:7px 12px;font-size:0.8rem;" onclick="(async()=>{if(typeof window.ensureLazyModuleReady===\'function\'){await window.ensureLazyModuleReady(\'metamapHub\');}if(typeof window.abrirCentroMetamapConDni===\'function\'){window.abrirCentroMetamapConDni(\'' + dni + '\');}else if(typeof window.cambiarVistaPrincipal===\'function\'){window.cambiarVistaPrincipal(\'metamap-hub\');}})()">Abrir Legajo Digital</button></div>' +
            '<div class="asoc360-module-card"><div><h4>Consulta Datuar</h4><p>Verificación crediticia externa autocompletando el DNI del asociado.</p></div><button type="button" class="btn-secondary" style="padding:7px 12px;font-size:0.8rem;" onclick="if(typeof window.abrirConsultaDatuarAudit20===\'function\'){window.abrirConsultaDatuarAudit20(\'' + dni + '\');}else{window.open(\'https://www.datuar.com.ar/\',\'_blank\',\'noopener\');}">Consultar Datuar</button></div>' +
          '</div>' +
        '</div>';
      return;
    }

    if (state.activeTab === 'firmas') {
      panel.innerHTML =
        '<div class="asoc360-subpanel">' +
          '<div style="margin-bottom:12px;"><h3 style="margin:0;font-family:Lora,Georgia,serif;font-size:1rem;color:#0F2744;">Firmas AMMER y Legajo Digital</h3><p style="margin:2px 0 0;font-size:0.78rem;color:#64748B;">Gestioná enlaces de firma electrónica (Ley 25.506) y verificación biométrica MetaMap KYC/AML.</p></div>' +
          '<div class="asoc360-subpanel-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));">' +
            '<div class="asoc360-module-card"><div><h4>Firmas AMMER</h4><p>Generar y enviar documentos PDF a firma móvil o revisar legajos firmados.</p></div><button type="button" class="btn-primary" style="padding:7px 12px;font-size:0.8rem;" onclick="window.cambiarSubVistaFichasValidaciones && window.cambiarSubVistaFichasValidaciones(\'firmas\')">Gestionar Firmas</button></div>' +
            '<div class="asoc360-module-card"><div><h4>Legajo Digital (MetaMap)</h4><p>Estado de identidad biométrica, OCR y controles AML del asociado.</p></div><button type="button" class="btn-primary" style="padding:7px 12px;font-size:0.8rem;" onclick="window.cambiarVistaPrincipal && window.cambiarVistaPrincipal(\'metamap-hub\')">Abrir Legajo Digital</button></div>' +
          '</div>' +
        '</div>';
      return;
    }

    if (state.activeTab === 'ecosistema') {
      panel.innerHTML =
        '<div class="asoc360-subpanel">' +
          '<div style="margin-bottom:12px;"><h3 style="margin:0;font-family:Lora,Georgia,serif;font-size:1rem;color:#0F2744;">Ecosistema Mutual Modelo</h3><p style="margin:2px 0 0;font-size:0.78rem;color:#64748B;">Accesos contextualizados a la App, Puntos Mutual y canales de WhatsApp.</p></div>' +
          '<div class="asoc360-subpanel-grid">' +
            '<div class="asoc360-module-card"><div><h4>Mutual Modelo APP</h4><p>Cupo disponible, movimientos y estado de adhesión digital.</p></div><button type="button" class="v6-btn-normal" style="padding:7px 12px;font-size:0.8rem;" onclick="window.cambiarVistaPrincipal && window.cambiarVistaPrincipal(\'mutual-pay\')">Ver en Mutual APP</button></div>' +
            '<div class="asoc360-module-card"><div><h4>Puntos Mutual</h4><p>Saldo de puntos acumulados, canjes y beneficios activos.</p></div><button type="button" class="v6-btn-normal" style="padding:7px 12px;font-size:0.8rem;" onclick="window.cambiarVistaPrincipal && window.cambiarVistaPrincipal(\'puntos-mutual\')">Ver Puntos Mutual</button></div>' +
            '<div class="asoc360-module-card"><div><h4>WhatsApp y Teleprom</h4><p>Historial de conversaciones y seguimiento por WhatsApp.</p></div><button type="button" class="v6-btn-normal" style="padding:7px 12px;font-size:0.8rem;" onclick="window.cambiarPestana && window.cambiarPestana(\'view-whatsapp-bot\')">Abrir Canales WhatsApp</button></div>' +
          '</div>' +
        '</div>';
      return;
    }

    if (state.activeTab === 'sidecreer') {
      const hist = state.sidecreerCache[dni] || null;
      if (!hist && !state.sidecreerLoading && !state.sidecreerError) {
        cargarHistorialSidecreer360(dni);
      }
      const fmtPesos = function (n) {
        const v = Number(n || 0);
        return '$ ' + v.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      };
      if (state.sidecreerLoading) {
        panel.innerHTML =
          '<div class="asoc360-subpanel"><div style="padding:24px;text-align:center;color:#475569;font-size:0.88rem;">⏳ Cargando historial completo SIDECREER para DNI ' + esc(dni) + '...</div></div>';
        return;
      }
      if (state.sidecreerError) {
        panel.innerHTML =
          '<div class="asoc360-subpanel"><div style="padding:14px;border-radius:10px;background:#fef2f2;border:1px solid #fca5a5;color:#991b1b;font-size:0.85rem;">⚠️ ' + esc(state.sidecreerError) + ' <button type="button" class="v6-btn-normal" style="margin-left:8px;padding:4px 10px;font-size:0.75rem;" onclick="window.asociadoHub360.recargarSidecreer()">Reintentar</button></div></div>';
        return;
      }
      const res = (hist && hist.resumen) || {};
      const ops = (hist && hist.operaciones) || [];
      const lnks = (hist && hist.links) || [];
      const evals = (hist && hist.evaluaciones) || [];

      const opsRows = ops.length
        ? ops.map(function (o) {
            const b = o.resultado === 'AUTORIZADO'
              ? '<span style="background:#dcfce7;color:#166534;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;">Autorizado</span>'
              : '<span style="background:#fee2e2;color:#991b1b;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;">' + esc(o.resultado || '—') + '</span>';
            return '<tr>' +
              '<td class="tabular-nums">' + esc(o.fecha_operacion || '—') + '<div style="font-size:11px;color:#64748B;">Tx #' + esc(o.nro_transaccion || '—') + ' · Aut: ' + esc(o.nro_autorizacion || '—') + '</div></td>' +
              '<td class="tabular-nums"><strong>' + fmtPesos(o.importe) + '</strong><div style="font-size:11px;color:#64748B;">Plan ' + esc(o.codigo_plan || '—') + ' · ' + esc(o.cuotas || '—') + ' cuotas</div></td>' +
              '<td class="tabular-nums">' + esc(o.tarjeta_enmascarada || '—') + '<div style="font-size:11px;color:#64748B;">' + esc(o.origen_pago || 'Link de pago') + '</div></td>' +
              '<td>' + b + (o.es_prueba ? ' <span style="font-size:10px;color:#b45309;font-weight:700;">(PRUEBA)</span>' : '') + '</td>' +
            '</tr>';
          }).join('')
        : '<tr><td colspan="4" style="text-align:center;padding:16px;color:#64748B;">Sin operaciones Sidecreer vinculadas a este DNI todavía.</td></tr>';

      const lnksRows = lnks.length
        ? lnks.map(function (l) {
            const est = String(l.estado_conciliado || 'PENDIENTE_PAGO').toUpperCase();
            const bEst = est === 'AUTORIZADO'
              ? '<span style="background:#dcfce7;color:#166534;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;">Cobrado</span>'
              : est === 'RECHAZADO'
              ? '<span style="background:#fee2e2;color:#991b1b;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;">Rechazado</span>'
              : '<span style="background:#fef3c7;color:#92400e;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;">' + esc(est) + '</span>';
            const btnLink = l.link_url
              ? '<button type="button" class="v6-btn-normal" style="padding:3px 8px;font-size:11px;" onclick="navigator.clipboard && navigator.clipboard.writeText(\'' + esc(l.link_url) + '\'); window.showToast && window.showToast(\'📋 Link copiado\')">Copiar</button>'
              : '—';
            return '<tr>' +
              '<td><strong>' + esc(l.nro_referencia || '—') + '</strong><div style="font-size:11px;color:#64748B;">' + esc(l.producto || '—') + '</div></td>' +
              '<td class="tabular-nums"><strong>' + fmtPesos(l.importe) + '</strong><div style="font-size:11px;color:#64748B;">' + esc(l.fecha_emision || '—') + ' → ' + esc(l.fecha_vencimiento || '—') + '</div></td>' +
              '<td>' + esc(l.email_destino || '—') + '</td>' +
              '<td>' + bEst + '</td>' +
              '<td>' + btnLink + '</td>' +
            '</tr>';
          }).join('')
        : '<tr><td colspan="5" style="text-align:center;padding:16px;color:#64748B;">Sin links de pago Sidecreer vinculados a este DNI todavía.</td></tr>';

      const evalsRows = evals.length
        ? evals.map(function (ev) {
            return '<tr>' +
              '<td class="tabular-nums">' + esc((ev.ultima_consulta_en || '').slice(0, 16).replace('T', ' ') || '—') + '</td>' +
              '<td class="tabular-nums">' + esc(ev.tarjeta_enmascarada || '—') + '</td>' +
              '<td class="tabular-nums"><strong>' + fmtPesos(ev.saldo_cuotas) + '</strong></td>' +
              '<td class="tabular-nums">' + fmtPesos(ev.cuota_objetivo_sugerida) + '</td>' +
              '<td>' + esc(ev.estado || '—') + '</td>' +
            '</tr>';
          }).join('')
        : '<tr><td colspan="5" style="text-align:center;padding:16px;color:#64748B;">Sin evaluaciones de saldo Sidecreer registradas para este DNI.</td></tr>';

      panel.innerHTML =
        '<div class="asoc360-subpanel">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">' +
            '<div><h3 style="margin:0;font-family:Lora,Georgia,serif;font-size:1rem;color:#0F2744;">Historial Completo SIDECREER (DNI ' + esc(dni) + ')</h3><p style="margin:2px 0 0;font-size:0.78rem;color:#64748B;">Operaciones del portal, links de pago enviados y evaluaciones de saldo vinculadas.</p></div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
              '<button type="button" class="v6-btn-normal" style="padding:6px 12px;font-size:0.78rem;" onclick="window.asociadoHub360.recargarSidecreer()">Actualizar</button>' +
              '<button type="button" class="btn-primary" style="padding:6px 12px;font-size:0.78rem;" onclick="window.asociadoHub360.irLinkPagoSidecreer()">+ Generar Link de Pago</button>' +
            '</div>' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px;">' +
            '<div style="padding:10px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;"><div style="font-size:11px;font-weight:700;color:#64748b;">OPERACIONES</div><div class="tabular-nums" style="font-size:18px;font-weight:800;color:#0f2744;">' + Number(res.total_operaciones || 0) + ' <span style="font-size:12px;color:#065f46;">(' + Number(res.operaciones_autorizadas || 0) + ' aut.)</span></div></div>' +
            '<div style="padding:10px;border-radius:10px;background:#f0fdf4;border:1px solid #bbf7d0;"><div style="font-size:11px;font-weight:700;color:#166534;">MONTO AUTORIZADO</div><div class="tabular-nums" style="font-size:16px;font-weight:800;color:#065f46;">' + fmtPesos(res.monto_autorizado || 0) + '</div></div>' +
            '<div style="padding:10px;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;"><div style="font-size:11px;font-weight:700;color:#1e40af;">LINKS ENVIADOS</div><div class="tabular-nums" style="font-size:18px;font-weight:800;color:#0f2744;">' + Number(res.total_links || 0) + '</div></div>' +
            '<div style="padding:10px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;"><div style="font-size:11px;font-weight:700;color:#64748b;">SALDO CUOTAS</div><div class="tabular-nums" style="font-size:16px;font-weight:800;color:#0f2744;">' + (res.saldo_cuotas_actual != null ? fmtPesos(res.saldo_cuotas_actual) : '—') + '</div></div>' +
          '</div>' +
          '<h4 style="margin:12px 0 6px;font-size:0.88rem;color:#0F2744;">Operaciones del Portal (' + ops.length + ')</h4>' +
          '<div style="overflow-x:auto;margin-bottom:14px;"><table class="asoc360-recent-table"><thead><tr><th>Fecha / Tx / Aut</th><th>Importe / Plan</th><th>Tarjeta / Origen</th><th>Resultado</th></tr></thead><tbody>' + opsRows + '</tbody></table></div>' +
          '<h4 style="margin:12px 0 6px;font-size:0.88rem;color:#0F2744;">Links de Pago Enviados (' + lnks.length + ')</h4>' +
          '<div style="overflow-x:auto;margin-bottom:14px;"><table class="asoc360-recent-table"><thead><tr><th>Referencia / Producto</th><th>Importe / Vigencia</th><th>Email</th><th>Estado</th><th>Link</th></tr></thead><tbody>' + lnksRows + '</tbody></table></div>' +
          '<h4 style="margin:12px 0 6px;font-size:0.88rem;color:#0F2744;">Evaluaciones de Saldo (' + evals.length + ')</h4>' +
          '<div style="overflow-x:auto;"><table class="asoc360-recent-table"><thead><tr><th>Fecha</th><th>Tarjeta</th><th>Saldo Cuotas</th><th>Cuota Sugerida</th><th>Estado</th></tr></thead><tbody>' + evalsRows + '</tbody></table></div>' +
        '</div>';
    }
  }

  function cargarHistorialSidecreer360(dni) {
    const base = (typeof global.RENDER_API_URL === 'string' && global.RENDER_API_URL)
      ? global.RENDER_API_URL.replace(/\/+$/, '')
      : 'https://ammer-auditor-api.onrender.com';
    const headers = (typeof global.getAmmerAuthHeaders === 'function')
      ? global.getAmmerAuthHeaders({ 'Content-Type': 'application/json' })
      : { 'Content-Type': 'application/json' };
    state.sidecreerLoading = true;
    state.sidecreerError = '';
    fetch(base + '/api/sidecreer/asociado/' + encodeURIComponent(dni) + '/historial?incluir_pruebas=true', { headers: headers })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.detail || ('HTTP ' + r.status)); return d; }); })
      .then(function (data) {
        state.sidecreerCache[dni] = data;
        state.sidecreerLoading = false;
        renderSubpanel();
      })
      .catch(function (err) {
        state.sidecreerLoading = false;
        state.sidecreerError = err && err.message ? err.message : 'No se pudo cargar historial SIDECREER';
        renderSubpanel();
      });
  }

  function renderHistorialSidecreerEn(containerId, dniParam, nombreParam) {
    const el = document.getElementById(containerId);
    const dni = onlyDigits(dniParam || (state.current && state.current.dni) || '');
    if (!el || !dni) return;
    if (nombreParam && (!state.current || state.current.dni !== dni)) {
      state.current = { dni: dni, nombre: nombreParam, estado: 'ACTIVO' };
    }
    const hist = state.sidecreerCache[dni] || null;
    if (!hist && !state.sidecreerLoading && !state.sidecreerError) {
      state.sidecreerLoading = true;
      state.sidecreerError = '';
      el.innerHTML = '<div style="padding:24px;text-align:center;color:#475569;font-size:0.88rem;">⏳ Cargando historial completo SIDECREER para DNI ' + esc(dni) + '...</div>';
      const base = (typeof global.RENDER_API_URL === 'string' && global.RENDER_API_URL)
        ? global.RENDER_API_URL.replace(/\/+$/, '')
        : 'https://ammer-auditor-api.onrender.com';
      const headers = (typeof global.getAmmerAuthHeaders === 'function')
        ? global.getAmmerAuthHeaders({ 'Content-Type': 'application/json' })
        : { 'Content-Type': 'application/json' };
      fetch(base + '/api/sidecreer/asociado/' + encodeURIComponent(dni) + '/historial?incluir_pruebas=true', { headers: headers })
        .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.detail || ('HTTP ' + r.status)); return d; }); })
        .then(function (data) {
          state.sidecreerCache[dni] = data;
          state.sidecreerLoading = false;
          renderHistorialSidecreerEn(containerId, dni, nombreParam);
        })
        .catch(function (err) {
          state.sidecreerLoading = false;
          state.sidecreerError = err && err.message ? err.message : 'No se pudo cargar historial SIDECREER';
          renderHistorialSidecreerEn(containerId, dni, nombreParam);
        });
      return;
    }
    if (state.sidecreerLoading) {
      el.innerHTML = '<div style="padding:24px;text-align:center;color:#475569;font-size:0.88rem;">⏳ Cargando historial completo SIDECREER para DNI ' + esc(dni) + '...</div>';
      return;
    }
    if (state.sidecreerError) {
      el.innerHTML = '<div style="padding:14px;border-radius:10px;background:#fef2f2;border:1px solid #fca5a5;color:#991b1b;font-size:0.85rem;">⚠️ ' + esc(state.sidecreerError) + ' <button type="button" class="v6-btn-normal" style="margin-left:8px;padding:4px 10px;font-size:0.75rem;" onclick="window.asociadoHub360.recargarSidecreer(\'' + esc(containerId) + '\',\'' + esc(dni) + '\')">Reintentar</button></div>';
      return;
    }
    const fmtPesos = function (n) {
      const v = Number(n || 0);
      return '$ ' + v.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };
    const res = (hist && hist.resumen) || {};
    const ops = (hist && hist.operaciones) || [];
    const lnks = (hist && hist.links) || [];
    const evals = (hist && hist.evaluaciones) || [];

    const opsRows = ops.length
      ? ops.map(function (o) {
          const b = o.resultado === 'AUTORIZADO'
            ? '<span style="background:#dcfce7;color:#166534;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;">Autorizado</span>'
            : '<span style="background:#fee2e2;color:#991b1b;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;">' + esc(o.resultado || '—') + '</span>';
          return '<tr>' +
            '<td class="tabular-nums">' + esc(o.fecha_operacion || '—') + '<div style="font-size:11px;color:#64748B;">Tx #' + esc(o.nro_transaccion || '—') + ' · Aut: ' + esc(o.nro_autorizacion || '—') + '</div></td>' +
            '<td class="tabular-nums"><strong>' + fmtPesos(o.importe) + '</strong><div style="font-size:11px;color:#64748B;">Plan ' + esc(o.codigo_plan || '—') + ' · ' + esc(o.cuotas || '—') + ' cuotas</div></td>' +
            '<td class="tabular-nums">' + esc(o.numero_tarjeta || o.tarjeta_enmascarada || '—') + '<div style="font-size:11px;color:#64748B;">' + esc(o.origen_pago || 'Link de pago') + '</div></td>' +
            '<td>' + b + '</td>' +
          '</tr>';
        }).join('')
      : '<tr><td colspan="4" style="text-align:center;padding:16px;color:#64748B;">Sin operaciones Sidecreer vinculadas a este DNI todavía.</td></tr>';

    const lnksRows = lnks.length
      ? lnks.map(function (l) {
          const est = String(l.estado_conciliado || 'PENDIENTE_PAGO').toUpperCase();
          const bEst = est === 'AUTORIZADO'
            ? '<span style="background:#dcfce7;color:#166534;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;">Cobrado</span>'
            : est === 'RECHAZADO'
            ? '<span style="background:#fee2e2;color:#991b1b;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;">Rechazado</span>'
            : '<span style="background:#fef3c7;color:#92400e;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;">' + esc(est) + '</span>';
          const btnLink = l.link_url
            ? '<div style="display:flex;gap:4px;"><a href="' + esc(l.link_url) + '" target="_blank" rel="noopener noreferrer" class="v6-btn-normal" style="padding:3px 8px;font-size:11px;text-decoration:none;">Link</a><button type="button" class="v6-btn-normal" style="padding:3px 8px;font-size:11px;" onclick="navigator.clipboard && navigator.clipboard.writeText(\'' + esc(l.link_url) + '\'); window.showToast && window.showToast(\'📋 Link copiado\')">Copiar</button></div>'
            : '—';
          return '<tr>' +
            '<td><strong>' + esc(l.nro_referencia || '—') + '</strong><div style="font-size:11px;color:#64748B;">' + esc(l.producto || '—') + '</div></td>' +
            '<td class="tabular-nums"><strong>' + fmtPesos(l.importe) + '</strong><div style="font-size:11px;color:#64748B;">' + esc(l.fecha_emision || '—') + ' → ' + esc(l.fecha_vencimiento || '—') + '</div></td>' +
            '<td>' + esc(l.email_destino || '—') + '</td>' +
            '<td>' + bEst + '</td>' +
            '<td>' + btnLink + '</td>' +
          '</tr>';
        }).join('')
      : '<tr><td colspan="5" style="text-align:center;padding:16px;color:#64748B;">Sin links de pago Sidecreer vinculados a este DNI todavía.</td></tr>';

    const evalsRows = evals.length
      ? evals.map(function (ev) {
          return '<tr>' +
            '<td class="tabular-nums">' + esc((ev.ultima_consulta_en || '').slice(0, 16).replace('T', ' ') || '—') + '</td>' +
            '<td class="tabular-nums">' + esc(ev.tarjeta_enmascarada || '—') + '</td>' +
            '<td class="tabular-nums"><strong>' + fmtPesos(ev.saldo_cuotas) + '</strong></td>' +
            '<td class="tabular-nums">' + fmtPesos(ev.cuota_objetivo_sugerida) + '</td>' +
            '<td>' + esc(ev.estado || '—') + '</td>' +
          '</tr>';
        }).join('')
      : '<tr><td colspan="5" style="text-align:center;padding:16px;color:#64748B;">Sin evaluaciones de saldo Sidecreer registradas para este DNI.</td></tr>';

    el.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">' +
        '<div><h4 style="margin:0;font-size:0.95rem;color:#0F2744;">Historial Completo SIDECREER (DNI ' + esc(dni) + ')</h4><p style="margin:2px 0 0;font-size:0.78rem;color:#64748B;">Operaciones del portal, links de pago enviados y evaluaciones de saldo vinculadas.</p></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="v6-btn-normal" style="padding:6px 12px;font-size:0.78rem;" onclick="window.asociadoHub360.recargarSidecreer(\'' + esc(containerId) + '\',\'' + esc(dni) + '\')">Actualizar</button>' +
          '<button type="button" class="btn-primary" style="padding:6px 12px;font-size:0.78rem;" onclick="window.asociadoHub360.irLinkPagoSidecreer()">+ Generar Link de Pago</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px;">' +
        '<div style="padding:10px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;"><div style="font-size:11px;font-weight:700;color:#64748b;">OPERACIONES</div><div class="tabular-nums" style="font-size:18px;font-weight:800;color:#0f2744;">' + Number(res.total_operaciones || 0) + ' <span style="font-size:12px;color:#065f46;">(' + Number(res.operaciones_autorizadas || 0) + ' aut.)</span></div></div>' +
        '<div style="padding:10px;border-radius:10px;background:#f0fdf4;border:1px solid #bbf7d0;"><div style="font-size:11px;font-weight:700;color:#166534;">MONTO AUTORIZADO</div><div class="tabular-nums" style="font-size:16px;font-weight:800;color:#065f46;">' + fmtPesos(res.monto_autorizado || 0) + '</div></div>' +
        '<div style="padding:10px;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;"><div style="font-size:11px;font-weight:700;color:#1e40af;">LINKS ENVIADOS</div><div class="tabular-nums" style="font-size:18px;font-weight:800;color:#0f2744;">' + Number(res.total_links || 0) + '</div></div>' +
        '<div style="padding:10px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;"><div style="font-size:11px;font-weight:700;color:#64748b;">SALDO CUOTAS</div><div class="tabular-nums" style="font-size:16px;font-weight:800;color:#0f2744;">' + (res.saldo_cuotas_actual != null ? fmtPesos(res.saldo_cuotas_actual) : '—') + '</div></div>' +
      '</div>' +
      '<h4 style="margin:12px 0 6px;font-size:0.88rem;color:#0F2744;">Operaciones del Portal (' + ops.length + ')</h4>' +
      '<div style="overflow-x:auto;margin-bottom:14px;"><table class="asoc360-recent-table"><thead><tr><th>Fecha / Tx / Aut</th><th>Importe / Plan</th><th>Tarjeta / Origen</th><th>Resultado</th></tr></thead><tbody>' + opsRows + '</tbody></table></div>' +
      '<h4 style="margin:12px 0 6px;font-size:0.88rem;color:#0F2744;">Links de Pago Enviados (' + lnks.length + ')</h4>' +
      '<div style="overflow-x:auto;margin-bottom:14px;"><table class="asoc360-recent-table"><thead><tr><th>Referencia / Producto</th><th>Importe / Vigencia</th><th>Email</th><th>Estado</th><th>Link</th></tr></thead><tbody>' + lnksRows + '</tbody></table></div>' +
      '<h4 style="margin:12px 0 6px;font-size:0.88rem;color:#0F2744;">Evaluaciones de Saldo (' + evals.length + ')</h4>' +
      '<div style="overflow-x:auto;"><table class="asoc360-recent-table"><thead><tr><th>Fecha</th><th>Tarjeta</th><th>Saldo Cuotas</th><th>Cuota Sugerida</th><th>Estado</th></tr></thead><tbody>' + evalsRows + '</tbody></table></div>';
  }

  function tieneFichaAbierta() {
    if (state.current && state.current.dni) return true;
    if (global._fichaPadronDniActivo) return true;
    const detail = document.getElementById('fichaAsociadoDetalleContainer');
    if (!detail) return false;
    const hasEmptyMarker = !!detail.querySelector('.padron-empty-detail');
    return !hasEmptyMarker && Boolean((detail.textContent || '').trim());
  }

  function _syncAsociadoBackControls() {
    const abierta = tieneFichaAbierta();
    const btnLocal = document.getElementById('btnVolverIndiceAsociados360');
    if (btnLocal) {
      btnLocal.style.display = abierta ? 'inline-flex' : 'none';
    }
    const crumb = document.getElementById('asoc360BreadcrumbActual');
    if (crumb) {
      if (abierta && state.current && state.current.dni) {
        crumb.textContent = (state.current.nombre ? state.current.nombre + ' · ' : '') + 'DNI ' + state.current.dni;
      } else if (abierta && global._fichaPadronDniActivo) {
        crumb.textContent = 'Ficha DNI ' + global._fichaPadronDniActivo;
      } else {
        crumb.textContent = 'Índice General de Asociados';
      }
    }
    if (typeof global.actualizarBarraNavegacionAtras === 'function') {
      global.actualizarBarraNavegacionAtras();
    }
  }

  function renderStickyShell() {
    const shell = document.getElementById('asoc360ContextShell');
    const panel = document.getElementById('asoc360SubpanelContainer');
    const emptyDash = document.getElementById('asoc360EmptyDashboard');
    if (shell) {
      shell.style.display = 'none';
      shell.innerHTML = '';
    }
    if (panel) {
      panel.style.display = 'none';
      panel.innerHTML = '';
    }
    if (!state.current && !tieneFichaAbierta()) {
      if (emptyDash) {
        emptyDash.style.display = 'block';
        renderDirectoryDashboard();
      }
      _syncAsociadoBackControls();
      return;
    }
    if (emptyDash) emptyDash.style.display = 'none';
    _syncAsociadoBackControls();
  }

  function detectLoadedAssociateFromDom() {
    const detail = document.getElementById('fichaAsociadoDetalleContainer');
    if (!detail) return;
    const isEmpty = !!detail.querySelector('.padron-empty-detail') || !detail.textContent.trim();
    if (isEmpty) {
      if (state.current) {
        state.current = null;
        state.activeTab = 'resumen';
      }
      renderStickyShell();
      return;
    }

    const inp = document.getElementById('inputBuscarFichaPadron');
    const txt = detail.textContent || '';
    const dniMatch = txt.match(/\bDNI[:\s]*(\d{7,8})\b/i) || (inp && onlyDigits(inp.value).length >= 7 ? [null, onlyDigits(inp.value)] : null);
    const dni = dniMatch ? dniMatch[1] : onlyDigits(global._fichaPadronDniActivo || '');
    if (!dni) {
      renderStickyShell();
      return;
    }

    const hEl = detail.querySelector('h2, h3, .ficha-asoc-nombre, strong');
    const nombre = hEl ? String(hEl.textContent || '').trim().slice(0, 80) : ('Asociado ' + dni);
    if (!state.current || state.current.dni !== dni) {
      state.current = { dni: dni, nombre: nombre, estado: 'ACTIVO' };
      state.activeTab = 'resumen';
      saveRecent(state.current);
      renderStickyShell();
    } else {
      _syncAsociadoBackControls();
    }
  }

  function initObserver() {
    const detail = document.getElementById('fichaAsociadoDetalleContainer');
    if (!detail || detail.dataset.asoc360Bound === '1') return;
    detail.dataset.asoc360Bound = '1';

    const obs = new MutationObserver(function () {
      detectLoadedAssociateFromDom();
    });
    obs.observe(detail, { childList: true, subtree: false });
    detectLoadedAssociateFromDom();
  }

  global.asociadoHub360 = {
    init: initObserver,
    abrir: abrirAsociadoPorDni,
    tieneFichaAbierta: tieneFichaAbierta,
    setTab: function (tabId) {
      state.activeTab = tabId || 'resumen';
      renderStickyShell();
    },
    volverListado: function () {
      state.current = null;
      state.activeTab = 'resumen';
      global._fichaPadronDniActivo = '';
      global._fichaAsociadoActivoCache = null;

      const inp = document.getElementById('inputBuscarFichaPadron');
      if (inp) inp.value = '';
      const btnClear = document.getElementById('btnLimpiarBusquedaPadron');
      if (btnClear) btnClear.style.display = 'none';
      if (typeof global.cerrarSugerenciasPadron === 'function') {
        global.cerrarSugerenciasPadron();
      } else {
        const dd = document.getElementById('padronSugerenciasDropdown');
        if (dd) dd.style.display = 'none';
      }

      const shell = document.getElementById('asoc360ContextShell');
      const panel = document.getElementById('asoc360SubpanelContainer');
      const detail = document.getElementById('fichaAsociadoDetalleContainer');
      const emptyDash = document.getElementById('asoc360EmptyDashboard');

      if (shell) {
        shell.style.display = 'none';
        shell.innerHTML = '';
      }
      if (panel) {
        panel.style.display = 'none';
        panel.innerHTML = '';
      }
      if (detail) {
        detail.innerHTML = '<div class="padron-empty-detail" style="display:none;"></div>';
        detail.style.display = 'block';
      }
      if (emptyDash) {
        emptyDash.style.display = 'block';
      }
      renderDirectoryDashboard();
      _syncAsociadoBackControls();

      const workspace = document.getElementById('mainWorkspaceContent');
      if (workspace) workspace.scrollTop = 0;
    },
    irEvaluacion: function (tipo) {
      const dni = state.current ? state.current.dni : '';
      if (typeof global.cambiarSubVistaEvaluacionesHub === 'function') {
        global.cambiarSubVistaEvaluacionesHub(tipo);
      }
      setTimeout(function () {
        const idMap = {
          cuad: 'inpCuadDniIndividual',
          fedem: 'inpFedemBuscarDni',
          sidecreer: 'inpSidecreerDni',
        };
        const inputEl = document.getElementById(idMap[tipo]);
        if (inputEl && dni) {
          inputEl.value = dni;
          inputEl.focus();
        }
      }, 220);
    },
    goDirPage: function (p) {
      state.dirPage = Number(p) || 1;
      renderDirectoryDashboard();
    },
    setDirPageSize: function (sz) {
      state.dirPageSize = Number(sz) || 15;
      state.dirPage = 1;
      renderDirectoryDashboard();
    },
    goGestPage: function (p) {
      state.gestPage = Number(p) || 1;
      renderSubpanel();
    },
    setGestPageSize: function (sz) {
      state.gestPageSize = Number(sz) || 10;
      state.gestPage = 1;
      renderSubpanel();
    },
    refreshDashboard: renderDirectoryDashboard,
    renderHistorialSidecreerEn: renderHistorialSidecreerEn,
    recargarSidecreer: function (containerId, dniParam) {
      const d = onlyDigits(dniParam || (state.current && state.current.dni) || '');
      if (!d) return;
      delete state.sidecreerCache[d];
      state.sidecreerError = '';
      if (containerId) {
        renderHistorialSidecreerEn(containerId, d, state.current && state.current.nombre);
      } else {
        cargarHistorialSidecreer360(d);
        renderSubpanel();
      }
    },
    irLinkPagoSidecreer: function () {
      const c = state.current || {};
      const hist = c.dni ? state.sidecreerCache[c.dni] : null;
      const cuotaSug = hist && hist.resumen && hist.resumen.cuota_sugerida_actual ? Number(hist.resumen.cuota_sugerida_actual) : 0;
      if (typeof global.cambiarSubVistaEvaluacionesHub === 'function') {
        global.cambiarSubVistaEvaluacionesHub('sidecreer');
      } else if (typeof global.cambiarVistaPrincipal === 'function') {
        global.cambiarVistaPrincipal('evaluaciones-sidecreer');
      }
      setTimeout(function () {
        if (typeof global.sidecreerHubIrLinkPago === 'function') {
          global.sidecreerHubIrLinkPago(c.dni || '', c.nombre || '', cuotaSug, false, false);
        }
      }, 300);
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initObserver);
  } else {
    initObserver();
  }
})(window);
