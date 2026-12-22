/* ============================================================================
 * js/puntosMutualBackoffice.js
 * Panel Exclusivo «Puntos Mutual Modelo» — Gobernanza 100% Centralizada Mutual
 * Regla 3–5–1, .tabular-nums, Ley 20.321 (Asociado · Sede Social · Estímulos)
 * ============================================================================ */
(function (global) {
  'use strict';

  const state = {
    tab: 'resumen',
    loading: false,
    config: null,
    kpis: {},
    catalogo: [],
    comercios: [],
    radar: [],
    filtroRadar: 'TODOS',
    canjes: [],
    movimientos: [],
    filtroMovDni: '',
    editItemId: null,
    prefillDnis: '',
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

  function _ico(name, size) {
    if (typeof global.uiIcon === 'function') return global.uiIcon(name, { size: size || 15 });
    return '';
  }

  function _toast(msg) {
    if (typeof global.showToast === 'function') global.showToast(msg);
    else console.log('[PuntosMutual]', msg);
  }

  function _apiBase() {
    if (typeof global.AMMER_AUDITOR_API_BASE === 'string' && global.AMMER_AUDITOR_API_BASE) {
      return global.AMMER_AUDITOR_API_BASE.replace(/\/+$/, '');
    }
    return 'https://ammer-auditor-api.onrender.com';
  }

  function _headers(hasBody) {
    const base = typeof global.getAuthHeaders === 'function' ? (global.getAuthHeaders() || {}) : {};
    const h = Object.assign({}, base);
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

  function _fmtNum(n) {
    return Number(n || 0).toLocaleString('es-AR');
  }

  function _fmtFecha(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    } catch (_) {
      return String(iso).slice(0, 16);
    }
  }

  function _badgeRetencion(est) {
    const e = String(est || 'NUEVO').toUpperCase();
    if (e === 'RECURRENTE') return '<span class="badge-status badge-Aprobado">Recurrente</span>';
    if (e === 'EN_RIESGO') return '<span class="badge-status badge-Observado">En riesgo</span>';
    if (e === 'INACTIVO') return '<span class="badge-status badge-Rechazado">Inactivo</span>';
    return '<span class="badge-status badge-Pendiente">Nuevo</span>';
  }

  function _catLabel(cat) {
    const map = {
      PRODUCTO: '📦 Producto',
      SERVICIO_MUTUAL: '🏛️ Servicio Mutual',
      BENEFICIO_CONVENIO: '🤝 Beneficio Convenio',
      VOUCHER_COMERCIO: '🎟️ Voucher Comercio',
      CORTESIA: '🎁 Cortesía',
    };
    return map[cat] || cat;
  }

  async function cargarResumenPuntosMutual(force) {
    state.loading = true;
    render();
    try {
      const data = await _api('/api/mp-mvp/admin/fidelizacion/resumen');
      state.config = data.config || {};
      state.kpis = data.kpis || {};
      state.catalogo = Array.isArray(data.catalogo) ? data.catalogo : [];
      state.comercios = Array.isArray(data.comercios) ? data.comercios : [];
      state.radar = Array.isArray(data.radar_retencion) ? data.radar_retencion : [];
      if (state.tab === 'canjes' || force) {
        const [cj, mv] = await Promise.all([
          _api('/api/mp-mvp/admin/fidelizacion/canjes').catch(() => ({ canjes: [] })),
          _api('/api/mp-mvp/admin/fidelizacion/movimientos' + (state.filtroMovDni ? '?dni=' + encodeURIComponent(state.filtroMovDni) : '')).catch(() => ({ movimientos: [] })),
        ]);
        state.canjes = cj.canjes || [];
        state.movimientos = mv.movimientos || [];
      }
    } catch (err) {
      _toast('⚠️ No se pudo cargar Puntos Mutual Modelo: ' + (err.message || 'Error de red'));
    } finally {
      state.loading = false;
      render();
    }
  }

  function cambiarTabPuntosMutual(tab) {
    state.tab = tab || 'resumen';
    if (state.tab === 'canjes') {
      cargarResumenPuntosMutual(true);
    } else {
      render();
    }
  }

  function prellenarAsignacionDni(dni) {
    state.prefillDnis = String(dni || '');
    state.tab = 'asignar';
    render();
  }

  async function guardarConfigPuntosMutual(ev) {
    if (ev) ev.preventDefault();
    if (!_esAdmin()) {
      _toast('⛔ Solo rol Admin puede modificar reglas y tasas.');
      return;
    }
    const payload = {
      nombre_programa: (document.getElementById('pmCfgNombre')?.value || 'Puntos Mutual Modelo').trim(),
      activo: Boolean(document.getElementById('pmCfgActivo')?.checked),
      pesos_por_punto_qr: Number(document.getElementById('pmCfgQr')?.value || 100),
      pesos_por_punto_ayuda: Number(document.getElementById('pmCfgAyuda')?.value || 1000),
      pesos_por_punto_mostrador: Number(document.getElementById('pmCfgMostrador')?.value || 200),
      tope_puntos_mostrador_dia: Number(document.getElementById('pmCfgTopeDia')?.value || 500),
      puntos_bienvenida: Number(document.getElementById('pmCfgBienvenida')?.value || 50),
      cumple_ventana_dias: Number(document.getElementById('pmCfgCumpleDias')?.value || 7),
    };
    try {
      const res = await _api('/api/mp-mvp/admin/fidelizacion/config', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      state.config = res.config || payload;
      _toast('✅ Reglas y tasas de Puntos Mutual Modelo guardadas.');
      render();
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  }

  async function guardarReglaComercioPuntos(comercioId) {
    if (!_esAdmin()) {
      _toast('⛔ Solo rol Admin puede modificar reglas por comercio.');
      return;
    }
    const payload = {
      habilitado_qr: Boolean(document.getElementById(`pmComQr_${comercioId}`)?.checked),
      habilitado_mostrador: Boolean(document.getElementById(`pmComMost_${comercioId}`)?.checked),
      habilitado_canjes: Boolean(document.getElementById(`pmComCanje_${comercioId}`)?.checked),
      multiplicador: Number(document.getElementById(`pmComMult_${comercioId}`)?.value || 1),
    };
    try {
      await _api(`/api/mp-mvp/admin/fidelizacion/comercios/${encodeURIComponent(comercioId)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      _toast('✅ Regla del comercio adherido actualizada.');
      cargarResumenPuntosMutual(false);
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  }

  async function guardarItemCatalogoPuntos(ev) {
    if (ev) ev.preventDefault();
    if (!_esAdmin()) {
      _toast('⛔ Solo rol Admin puede administrar el catálogo.');
      return;
    }
    const comSel = document.getElementById('pmCatComercio')?.value || '';
    const stockRaw = document.getElementById('pmCatStock')?.value;
    const tipoCort = document.getElementById('pmCatTipoCortesia')?.value || 'NINGUNA';
    const payload = {
      categoria: document.getElementById('pmCatCategoria')?.value || 'PRODUCTO',
      titulo: (document.getElementById('pmCatTitulo')?.value || '').trim(),
      descripcion: (document.getElementById('pmCatDesc')?.value || '').trim(),
      imagen_url: (document.getElementById('pmCatImg')?.value || '').trim(),
      puntos_requeridos: Number(document.getElementById('pmCatPuntos')?.value || 0),
      es_cortesia: tipoCort !== 'NINGUNA',
      tipo_cortesia: tipoCort,
      comercio_retiro_id: comSel || null,
      lugar_retiro_texto: (document.getElementById('pmCatLugar')?.value || 'Sede Social Mutual Modelo').trim(),
      stock_disponible: stockRaw === '' || stockRaw === null ? null : Number(stockRaw),
      activo: true,
    };
    if (!payload.titulo) {
      _toast('⚠️ Ingresá el título del producto, servicio o beneficio.');
      return;
    }
    try {
      if (state.editItemId) {
        await _api(`/api/mp-mvp/admin/fidelizacion/catalogo/${encodeURIComponent(state.editItemId)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        _toast('✅ Beneficio actualizado en el catálogo.');
      } else {
        await _api('/api/mp-mvp/admin/fidelizacion/catalogo', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        _toast('✅ Beneficio agregado al catálogo de Puntos Mutual Modelo.');
      }
      state.editItemId = null;
      cargarResumenPuntosMutual(false);
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  }

  function editarItemCatalogoPuntos(itemId) {
    state.editItemId = itemId;
    render();
    const el = document.getElementById('pmCatFormCard');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function desactivarItemCatalogoPuntos(itemId) {
    if (!confirm('¿Pausar este ítem del catálogo de Puntos Mutual Modelo?')) return;
    try {
      await _api(`/api/mp-mvp/admin/fidelizacion/catalogo/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
      _toast('✅ Ítem pausado del catálogo.');
      cargarResumenPuntosMutual(false);
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  }

  async function enviarPuntosManuales(ev) {
    if (ev) ev.preventDefault();
    const rawDnis = String(document.getElementById('pmAsigDnis')?.value || '');
    const dnis = rawDnis.split(/[\s,;]+/).map((s) => s.replace(/\D/g, '')).filter((s) => s.length >= 6);
    const puntos = Number(document.getElementById('pmAsigPuntos')?.value || 0);
    const cortesiaId = document.getElementById('pmAsigCortesia')?.value || null;
    const motivo = document.getElementById('pmAsigMotivo')?.value || 'CAMPANA_ESPECIAL';
    const observacion = (document.getElementById('pmAsigObs')?.value || '').trim();
    const notificar_push = Boolean(document.getElementById('pmAsigPush')?.checked);

    if (!dnis.length) {
      _toast('⚠️ Ingresá al menos un DNI de asociado válido.');
      return;
    }
    if (puntos === 0 && !cortesiaId) {
      _toast('⚠️ Indicá puntos a acreditar o elegí una cortesía para activar.');
      return;
    }
    if (!confirm(`¿Confirmar activación para ${dnis.length} asociado(s) (${puntos} pt${cortesiaId ? ' + cortesía' : ''})?`)) {
      return;
    }
    try {
      const res = await _api('/api/mp-mvp/admin/fidelizacion/asignar-puntos', {
        method: 'POST',
        body: JSON.stringify({
          dnis,
          puntos,
          catalogo_cortesia_id: cortesiaId || null,
          motivo,
          observacion,
          notificar_push,
        }),
      });
      const msg = `✅ Activado para ${res.procesados_count} asociado(s)` + (res.no_encontrados_count ? ` · ${res.no_encontrados_count} DNI no encontrado(s) en la App` : '');
      _toast(msg);
      state.prefillDnis = '';
      cargarResumenPuntosMutual(true);
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  }

  async function confirmarEntregaCanjeAdmin(colaId) {
    if (!confirm('¿Confirmar entrega del beneficio y descontar los puntos comprometidos?')) return;
    try {
      await _api(`/api/mp-mvp/admin/fidelizacion/canjes/${encodeURIComponent(colaId)}/entregar`, {
        method: 'POST',
        body: JSON.stringify({ observacion: 'Entregado en Sede Social Mutual Modelo' }),
      });
      _toast('✅ Canje entregado y registrado en el libro mayor.');
      cargarResumenPuntosMutual(true);
    } catch (err) {
      _toast('⚠️ ' + err.message);
    }
  }

  function _renderTabResumen() {
    const k = state.kpis || {};
    const filtrados = state.radar.filter((r) => state.filtroRadar === 'TODOS' || r.estado_retencion === state.filtroRadar);
    return `
      <div class="home-kpi-strip" style="margin-bottom:16px;">
        <article class="home-kpi-card">
          <div class="home-kpi-label">Puntos en circulación</div>
          <div class="home-kpi-value tabular-nums">${_fmtNum(k.puntos_en_circulacion)}</div>
          <div class="home-kpi-meta">${_fmtNum(k.asociados_con_saldo)} asociados con saldo activo</div>
        </article>
        <article class="home-kpi-card home-kpi-card--ok">
          <div class="home-kpi-label">Canjes entregados</div>
          <div class="home-kpi-value tabular-nums">${_fmtNum(k.canjes_entregados)}</div>
          <div class="home-kpi-meta">${_fmtNum(k.canjes_pendientes)} pendiente(s) de retiro · ${_fmtNum(k.items_catalogo_activos)} ítems en catálogo</div>
        </article>
        <article class="home-kpi-card ${Number(k.asociados_en_riesgo || 0) > 0 ? 'home-kpi-card--warn' : ''}">
          <div class="home-kpi-label">Asociados en riesgo / inactivos</div>
          <div class="home-kpi-value tabular-nums">${_fmtNum(k.asociados_en_riesgo)}</div>
          <div class="home-kpi-meta">Reactivalos en 1 clic con puntos o cortesía</div>
        </article>
      </div>

      <div class="home-panel">
        <div class="home-panel-head">
          <div>
            <h3 class="home-panel-title">📡 Radar de Retención de Asociados</h3>
            <p class="home-panel-sub">Identificá quiénes operan seguido y quiénes dejaron de visitar para enviarles un estímulo mutual.</p>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${['TODOS', 'RECURRENTE', 'NUEVO', 'EN_RIESGO', 'INACTIVO']
              .map(
                (f) => `<button type="button" class="saved-view-chip ${state.filtroRadar === f ? 'is-active' : ''}" onclick="window.pmFiltrarRadar('${f}')">${f === 'TODOS' ? 'Todos' : f.replace('_', ' ')}</button>`
              )
              .join('')}
          </div>
        </div>
        ${
          filtrados.length
            ? `<div style="overflow-x:auto;">
                <table class="mpmvp-table" style="width:100%;">
                  <thead>
                    <tr>
                      <th>Asociado</th>
                      <th>Estado</th>
                      <th>Saldo</th>
                      <th>Operaciones</th>
                      <th>Última actividad</th>
                      <th style="text-align:right;">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filtrados
                      .slice(0, 40)
                      .map(
                        (r) => `
                      <tr>
                        <td>
                          <strong>${_esc(r.nombre_completo)}</strong>
                          <div style="font-size:0.74rem;color:var(--text-muted);" class="tabular-nums">DNI ${_esc(r.dni || '—')}</div>
                        </td>
                        <td>${_badgeRetencion(r.estado_retencion)}</td>
                        <td class="tabular-nums"><strong>${_fmtNum(r.puntos_actuales)} pt</strong></td>
                        <td class="tabular-nums">${_fmtNum(r.total_operaciones)}</td>
                        <td class="tabular-nums">${r.dias_sin_operar === null ? '—' : (r.dias_sin_operar === 0 ? 'Hoy' : `Hace ${r.dias_sin_operar} días`)}</td>
                        <td style="text-align:right;">
                          <button type="button" class="btn-action-primary home-btn-sm" onclick="window.pmPrellenarAsignacion('${_esc(r.dni)}')">🎯 Activar puntos</button>
                        </td>
                      </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>`
            : `<div class="home-empty-state">
                <div class="home-empty-icon">⭐</div>
                <strong>Aún no hay asociados en este segmento</strong>
                <p>Cuando se aprueben Órdenes de Compra QR, Ayudas Económicas o acreditaciones manuales aparecerán automáticamente aquí.</p>
                <button type="button" class="btn-action-primary" onclick="window.pmCambiarTab('asignar')">🎯 Activar primeros puntos</button>
              </div>`
        }
      </div>
    `;
  }

  function _renderTabReglas() {
    const c = state.config || {};
    const disabled = _esAdmin() ? '' : 'disabled';
    return `
      <div class="home-panel" style="margin-bottom:16px;">
        <div class="home-panel-head">
          <div>
            <h3 class="home-panel-title">${_ico('sliders', 16)} Reglas y Tasas Oficiales (Gobernanza Mutual Modelo)</h3>
            <p class="home-panel-sub">Solo la Mutual define cuánto vale cada punto en cada canal. Los comercios adheridos aplican estas reglas en modo solo lectura.</p>
          </div>
        </div>
        <form onsubmit="window.pmGuardarConfig(event)" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">
          <div>
            <label for="pmCfgNombre" class="form-label">Nombre del Programa</label>
            <input id="pmCfgNombre" type="text" class="form-control" value="${_esc(c.nombre_programa || 'Puntos Mutual Modelo')}" ${disabled} />
          </div>
          <div>
            <label for="pmCfgQr" class="form-label">Órdenes de Compra QR (\$ por 1 pt)</label>
            <input id="pmCfgQr" type="number" step="1" min="1" class="form-control tabular-nums" value="${_esc(c.pesos_por_punto_qr ?? 100)}" ${disabled} />
          </div>
          <div>
            <label for="pmCfgAyuda" class="form-label">Ayudas Económicas (\$ por 1 pt)</label>
            <input id="pmCfgAyuda" type="number" step="1" min="1" class="form-control tabular-nums" value="${_esc(c.pesos_por_punto_ayuda ?? 1000)}" ${disabled} />
          </div>
          <div>
            <label for="pmCfgMostrador" class="form-label">Mostrador Efectivo/Débito (\$ por 1 pt)</label>
            <input id="pmCfgMostrador" type="number" step="1" min="1" class="form-control tabular-nums" value="${_esc(c.pesos_por_punto_mostrador ?? 200)}" ${disabled} />
          </div>
          <div>
            <label for="pmCfgTopeDia" class="form-label">Tope diario mostrador (pts/asociado)</label>
            <input id="pmCfgTopeDia" type="number" step="1" min="0" class="form-control tabular-nums" value="${_esc(c.tope_puntos_mostrador_dia ?? 500)}" ${disabled} />
          </div>
          <div>
            <label for="pmCfgBienvenida" class="form-label">Puntos de bienvenida automáticos</label>
            <input id="pmCfgBienvenida" type="number" step="1" min="0" class="form-control tabular-nums" value="${_esc(c.puntos_bienvenida ?? 50)}" ${disabled} />
          </div>
          <div>
            <label for="pmCfgCumpleDias" class="form-label">Ventana de cumpleaños (± días)</label>
            <input id="pmCfgCumpleDias" type="number" step="1" min="0" max="60" class="form-control tabular-nums" value="${_esc(c.cumple_ventana_dias ?? 7)}" ${disabled} />
          </div>
          <div style="display:flex;align-items:center;gap:8px;padding-top:22px;">
            <input id="pmCfgActivo" type="checkbox" ${c.activo !== false ? 'checked' : ''} ${disabled} />
            <label for="pmCfgActivo" style="font-size:0.84rem;font-weight:700;">Programa activo globalmente</label>
          </div>
          <div style="grid-column:1 / -1;display:flex;justify-content:flex-end;padding-top:6px;">
            ${_esAdmin() ? `<button type="submit" class="btn-action-primary">${_ico('save', 14)} Guardar reglas y tasas</button>` : '<span style="font-size:0.78rem;color:var(--text-muted);">Solo Admin puede modificar tasas globales.</span>'}
          </div>
        </form>
      </div>

      <div class="home-panel">
        <div class="home-panel-head">
          <div>
            <h3 class="home-panel-title">${_ico('store', 16)} Habilitación y Multiplicadores por Comercio Adherido</h3>
            <p class="home-panel-sub">Elegí qué comercios pueden acreditar consumos de mostrador y aplicá multiplicadores de campaña (x1.5, x2).</p>
          </div>
        </div>
        <div style="overflow-x:auto;">
          <table class="mpmvp-table" style="width:100%;">
            <thead>
              <tr>
                <th>Comercio Adherido</th>
                <th>Suma QR</th>
                <th>Mostrador libre</th>
                <th>Entrega canjes</th>
                <th>Multiplicador</th>
                <th style="text-align:right;">Guardar</th>
              </tr>
            </thead>
            <tbody>
              ${state.comercios
                .map(
                  (cm) => `
                <tr>
                  <td><strong>${_esc(cm.nombre_fantasia)}</strong><div style="font-size:0.74rem;color:var(--text-muted);">${_esc(cm.rubro || 'Convenio Mutual')}</div></td>
                  <td><input type="checkbox" id="pmComQr_${_esc(cm.id)}" ${cm.habilitado_qr ? 'checked' : ''} ${disabled} aria-label="Habilitar QR en ${_esc(cm.nombre_fantasia)}" /></td>
                  <td><input type="checkbox" id="pmComMost_${_esc(cm.id)}" ${cm.habilitado_mostrador ? 'checked' : ''} ${disabled} aria-label="Habilitar Mostrador en ${_esc(cm.nombre_fantasia)}" /></td>
                  <td><input type="checkbox" id="pmComCanje_${_esc(cm.id)}" ${cm.habilitado_canjes ? 'checked' : ''} ${disabled} aria-label="Habilitar Canjes en ${_esc(cm.nombre_fantasia)}" /></td>
                  <td>
                    <select id="pmComMult_${_esc(cm.id)}" class="form-control" style="max-width:100px;" ${disabled} aria-label="Multiplicador de ${_esc(cm.nombre_fantasia)}">
                      ${[1, 1.5, 2, 3].map((m) => `<option value="${m}" ${Number(cm.multiplicador) === m ? 'selected' : ''}>x${m}</option>`).join('')}
                    </select>
                  </td>
                  <td style="text-align:right;">
                    ${_esAdmin() ? `<button type="button" class="btn-outline home-btn-sm" onclick="window.pmGuardarComercio('${_esc(cm.id)}')">Aplicar</button>` : '—'}
                  </td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function _renderTabCatalogo() {
    const edit = state.editItemId ? state.catalogo.find((x) => x.id === state.editItemId) : null;
    return `
      <div class="home-panel" id="pmCatFormCard" style="margin-bottom:16px;">
        <div class="home-panel-head">
          <div>
            <h3 class="home-panel-title">${edit ? _ico('edit', 16) + ' Editar ítem del catálogo' : _ico('plus', 16) + ' Nuevo Producto, Servicio o Beneficio Canjeable'}</h3>
            <p class="home-panel-sub">Los asociados verán estas fotos llenándose de color en «Puntos Mutual Modelo».</p>
          </div>
          ${edit ? '<button type="button" class="btn-outline home-btn-sm" onclick="window.pmCancelarEdicion()">Cancelar edición</button>' : ''}
        </div>
        <form onsubmit="window.pmGuardarItem(event)" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">
          <div>
            <label for="pmCatCategoria" class="form-label">Categoría</label>
            <select id="pmCatCategoria" class="form-control">
              ${['PRODUCTO', 'SERVICIO_MUTUAL', 'BENEFICIO_CONVENIO', 'VOUCHER_COMERCIO', 'CORTESIA']
                .map((cat) => `<option value="${cat}" ${(edit?.categoria || 'PRODUCTO') === cat ? 'selected' : ''}>${_catLabel(cat)}</option>`)
                .join('')}
            </select>
          </div>
          <div>
            <label for="pmCatTitulo" class="form-label">Título visible</label>
            <input id="pmCatTitulo" type="text" class="form-control" placeholder="Ej: Orden de café / Bonificación cuota / Voucher" value="${_esc(edit?.titulo || '')}" required />
          </div>
          <div>
            <label for="pmCatPuntos" class="form-label">Puntos requeridos</label>
            <input id="pmCatPuntos" type="number" min="0" class="form-control tabular-nums" value="${_esc(edit?.puntos_requeridos ?? 100)}" required />
          </div>
          <div>
            <label for="pmCatStock" class="form-label">Stock (vacío = ilimitado)</label>
            <input id="pmCatStock" type="number" min="0" class="form-control tabular-nums" value="${edit && edit.stock_disponible !== null && edit.stock_disponible !== undefined ? _esc(edit.stock_disponible) : ''}" />
          </div>
          <div>
            <label for="pmCatComercio" class="form-label">Retiro en Comercio Adherido (opcional)</label>
            <select id="pmCatComercio" class="form-control">
              <option value="">Sede Social Mutual Modelo / Digital</option>
              ${state.comercios
                .map((cm) => `<option value="${_esc(cm.id)}" ${edit?.comercio_retiro_id === cm.id ? 'selected' : ''}>${_esc(cm.nombre_fantasia)}</option>`)
                .join('')}
            </select>
          </div>
          <div>
            <label for="pmCatLugar" class="form-label">Texto lugar de retiro</label>
            <input id="pmCatLugar" type="text" class="form-control" value="${_esc(edit?.lugar_retiro_texto || 'Sede Social Mutual Modelo')}" />
          </div>
          <div>
            <label for="pmCatTipoCortesia" class="form-label">¿Es cortesía sin gastar puntos?</label>
            <select id="pmCatTipoCortesia" class="form-control">
              <option value="NINGUNA" ${(edit?.tipo_cortesia || 'NINGUNA') === 'NINGUNA' ? 'selected' : ''}>No (se canjea con puntos)</option>
              <option value="BIENVENIDA" ${edit?.tipo_cortesia === 'BIENVENIDA' ? 'selected' : ''}>Cortesía Bienvenida</option>
              <option value="CUMPLEANOS" ${edit?.tipo_cortesia === 'CUMPLEANOS' ? 'selected' : ''}>Cortesía Cumpleaños (automática)</option>
              <option value="MISTERIOSO" ${edit?.tipo_cortesia === 'MISTERIOSO' ? 'selected' : ''}>Beneficio Misterioso (Raspa y Gana)</option>
              <option value="MANUAL" ${edit?.tipo_cortesia === 'MANUAL' ? 'selected' : ''}>Cortesía activación manual</option>
            </select>
          </div>
          <div style="grid-column:1 / -1;">
            <label for="pmCatImg" class="form-label">Foto del beneficio (subí una imagen o pegá una URL · proporción 4:3 recomendada)</label>
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
              <input id="pmCatImg" type="url" class="form-control" style="flex:1;min-width:220px;" placeholder="https://..." value="${_esc(edit?.imagen_url || '')}" oninput="window.pmActualizarPreviewImg(this.value)" />
              ${_esAdmin() ? `<label class="btn-outline home-btn-sm" style="cursor:pointer;display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 14px;border-radius:10px;white-space:nowrap;">
                ${_ico('upload', 14)}
                <span id="pmCatImgUploadLabel">Subir imagen</span>
                <input id="pmCatImgFile" type="file" accept="image/jpeg,image/png,image/webp" style="display:none;" onchange="window.pmSubirImagenBeneficio(this)" />
              </label>` : ''}
            </div>
            <div id="pmCatImgPreviewWrap" style="margin-top:8px;${edit?.imagen_url ? '' : 'display:none;'}">
              <img id="pmCatImgPreview" src="${_esc(edit?.imagen_url || '')}" alt="Vista previa del beneficio" style="width:200px;aspect-ratio:4/3;object-fit:cover;object-position:center;border-radius:8px;border:1px solid var(--border-color);display:block;" />
            </div>
          </div>
          <div style="grid-column:1 / -1;">
            <label for="pmCatDesc" class="form-label">Descripción breve</label>
            <input id="pmCatDesc" type="text" class="form-control" placeholder="Detalle del producto, servicio mutual o condiciones de retiro" value="${_esc(edit?.descripcion || '')}" />
          </div>
          <div style="grid-column:1 / -1;display:flex;justify-content:flex-end;">
            ${_esAdmin() ? `<button type="submit" class="btn-action-primary">${edit ? _ico('save', 14) + ' Guardar cambios' : _ico('plus', 14) + ' Agregar al catálogo'}</button>` : ''}
          </div>
        </form>
      </div>

      <div class="home-panel">
        <div class="home-panel-head">
          <h3 class="home-panel-title">${_ico('gift', 16)} Catálogo Vigente (${state.catalogo.filter((x) => x.activo).length} activos)</h3>
        </div>
        ${
          state.catalogo.length
            ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;">
                ${state.catalogo
                  .map(
                    (it) => `
                  <article class="home-kpi-card" style="display:flex;flex-direction:column;gap:8px;border:1px solid var(--border-color);border-radius:8px;opacity:${it.activo ? '1' : '0.55'};">
                    ${it.imagen_url ? `<img src="${_esc(it.imagen_url)}" alt="${_esc(it.titulo)}" style="width:100%;aspect-ratio:4/3;height:auto;object-fit:cover;object-position:center;border-radius:6px;border:1px solid var(--border-color);" />` : ''}
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                      <span style="font-size:0.72rem;font-weight:700;color:var(--text-muted);">${_esc(_catLabel(it.categoria))}</span>
                      <span class="badge-status ${it.es_cortesia ? 'badge-Aprobado' : 'badge-Pendiente'} tabular-nums">${it.es_cortesia ? 'Cortesía' : _fmtNum(it.puntos_requeridos) + ' pt'}</span>
                    </div>
                    <strong style="font-size:0.92rem;">${_esc(it.titulo)}</strong>
                    <div style="font-size:0.76rem;color:var(--text-muted);display:flex;align-items:center;gap:4px;">${_ico('pin', 13)} <span>${_esc(it.lugar_retiro_texto || 'Sede Social Mutual Modelo')}${it.stock_disponible !== null && it.stock_disponible !== undefined ? ' · Stock: ' + it.stock_disponible : ''}</span></div>
                    ${_esAdmin() ? `<div style="display:flex;gap:6px;margin-top:auto;padding-top:6px;">
                      <button type="button" class="btn-outline home-btn-sm" onclick="window.pmEditarItem('${_esc(it.id)}')">${_ico('edit', 13)} Editar</button>
                      ${it.activo ? `<button type="button" class="btn-outline home-btn-sm" onclick="window.pmDesactivarItem('${_esc(it.id)}')">${_ico('pause', 13)} Pausar</button>` : ''}
                    </div>` : ''}
                  </article>`
                  )
                  .join('')}
              </div>`
            : `<div class="home-empty-state"><strong>Catálogo vacío</strong><p>Cargá tu primer producto, servicio mutual o beneficio arriba.</p></div>`
        }
      </div>
    `;
  }

  function _renderTabAsignar() {
    const cortesias = state.catalogo.filter((x) => x.activo);
    return `
      <div class="home-panel" style="max-width:780px;">
        <div class="home-panel-head">
          <div>
            <h3 class="home-panel-title">🎯 Enviar o Activar Puntos / Cortesías a Asociados Específicos</h3>
            <p class="home-panel-sub">Acreditá puntos manuales o activá un beneficio «Raspa y Gana» a 1 asociado o a un lote de DNIs con motivo trazable.</p>
          </div>
        </div>
        <form onsubmit="window.pmEnviarPuntos(event)" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <div style="grid-column:1 / -1;">
            <label for="pmAsigDnis" class="form-label">DNI(s) de Asociado(s) (uno o varios separados por coma o salto de línea)</label>
            <textarea id="pmAsigDnis" rows="3" class="form-control tabular-nums" placeholder="Ingresá DNI(s) separados por coma">${_esc(state.prefillDnis)}</textarea>
          </div>
          <div>
            <label for="pmAsigPuntos" class="form-label">Puntos a acreditar (o negativo para ajuste)</label>
            <input id="pmAsigPuntos" type="number" class="form-control tabular-nums" value="100" />
          </div>
          <div>
            <label for="pmAsigMotivo" class="form-label">Motivo institucional</label>
            <select id="pmAsigMotivo" class="form-control">
              <option value="CUOTA_AL_DIA">✅ Cuota Social al día</option>
              <option value="CUMPLEANOS">🎂 Cumpleaños del Asociado</option>
              <option value="ANTIGUEDAD">🏅 Reconocimiento por Antigüedad</option>
              <option value="REFERIDO">🤝 Asociado Referido</option>
              <option value="CAMPANA_ESPECIAL">✨ Campaña Especial Mutual</option>
              <option value="BIENVENIDA">👋 Bienvenida</option>
              <option value="COMPENSACION">🛡️ Compensación / Atención</option>
              <option value="OTRO">📝 Otro motivo</option>
            </select>
          </div>
          <div style="grid-column:1 / -1;">
            <label for="pmAsigCortesia" class="form-label">Activar también cortesía «Raspa y Gana» sin gastar puntos (opcional)</label>
            <select id="pmAsigCortesia" class="form-control">
              <option value="">— Solo acreditar puntos —</option>
              ${cortesias.map((it) => `<option value="${_esc(it.id)}">🎁 ${_esc(it.titulo)} (${_esc(it.lugar_retiro_texto || 'Sede Social')})</option>`).join('')}
            </select>
          </div>
          <div style="grid-column:1 / -1;">
            <label for="pmAsigObs" class="form-label">Mensaje / observación visible en historial</label>
            <input id="pmAsigObs" type="text" class="form-control" placeholder="Ej: Gracias por mantener tu cuota al día en Mutual Modelo" />
          </div>
          <div style="grid-column:1 / -1;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
            <label style="display:inline-flex;align-items:center;gap:8px;font-size:0.84rem;font-weight:700;">
              <input id="pmAsigPush" type="checkbox" checked />
              Enviar notificación Push inmediata a la App del asociado
            </label>
            <button type="submit" class="btn-action-primary">🚀 Activar puntos / cortesía</button>
          </div>
        </form>
      </div>
    `;
  }

  function _renderTabCanjes() {
    const pend = state.canjes.filter((c) => c.estado === 'PENDIENTE');
    return `
      <div class="home-panel" style="margin-bottom:16px;">
        <div class="home-panel-head">
          <div>
            <h3 class="home-panel-title">📦 Canjes Pendientes de Entrega (${pend.length})</h3>
            <p class="home-panel-sub">Validá el código PMM-XXXX y confirmá la entrega en Sede Social o controlá los retiros en Comercios Adheridos.</p>
          </div>
        </div>
        ${
          pend.length
            ? `<div style="overflow-x:auto;">
                <table class="mpmvp-table" style="width:100%;">
                  <thead>
                    <tr><th>Código</th><th>Asociado</th><th>Beneficio</th><th>Lugar de retiro</th><th>Puntos</th><th style="text-align:right;">Acción</th></tr>
                  </thead>
                  <tbody>
                    ${pend
                      .map(
                        (c) => `
                      <tr>
                        <td class="tabular-nums"><strong>${_esc(c.codigo_retiro || '—')}</strong></td>
                        <td><strong>${_esc(c.asociado_nombre)}</strong><div style="font-size:0.74rem;color:var(--text-muted);" class="tabular-nums">DNI ${_esc(c.asociado_dni)}</div></td>
                        <td>${_esc(c.beneficio_titulo)}</td>
                        <td>${_esc(c.lugar_retiro || 'Sede Social Mutual Modelo')}</td>
                        <td class="tabular-nums">${_fmtNum(c.puntos_comprometidos)} pt</td>
                        <td style="text-align:right;">
                          <button type="button" class="btn-action-primary home-btn-sm" onclick="window.pmEntregarCanje('${_esc(c.id)}')">✓ Entregar</button>
                        </td>
                      </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>`
            : `<div class="home-empty-state"><strong>No hay canjes pendientes</strong><p>Cuando un asociado solicite un canje con «Mantener apretado» aparecerá aquí al instante.</p></div>`
        }
      </div>

      <div class="home-panel">
        <div class="home-panel-head">
          <div>
            <h3 class="home-panel-title">📒 Libro Mayor de Movimientos (Auditoría)</h3>
          </div>
          <div style="display:flex;gap:8px;">
            <input id="pmMovFiltroDni" type="text" class="form-control tabular-nums" style="max-width:180px;" placeholder="Filtrar por DNI..." value="${_esc(state.filtroMovDni)}" />
            <button type="button" class="btn-outline home-btn-sm" onclick="window.pmBuscarMovimientos()">🔍 Buscar</button>
          </div>
        </div>
        <div style="overflow-x:auto;">
          <table class="mpmvp-table" style="width:100%;">
            <thead>
              <tr><th>Fecha</th><th>Asociado</th><th>Tipo / Motivo</th><th>Puntos</th><th>Operador</th></tr>
            </thead>
            <tbody>
              ${state.movimientos
                .map(
                  (m) => `
                <tr>
                  <td class="tabular-nums">${_esc(_fmtFecha(m.created_at))}</td>
                  <td><strong>${_esc(m.asociado_nombre)}</strong> <span class="tabular-nums" style="color:var(--text-muted);">${_esc(m.asociado_dni)}</span></td>
                  <td>${_esc(m.tipo_movimiento)} ${m.motivo ? '· ' + _esc(m.motivo) : ''}<div style="font-size:0.74rem;color:var(--text-muted);">${_esc(m.observacion || '')}</div></td>
                  <td class="tabular-nums"><strong style="color:${Number(m.puntos_delta) >= 0 ? '#059669' : '#dc2626'};">${Number(m.puntos_delta) >= 0 ? '+' : ''}${_fmtNum(m.puntos_delta)} pt</strong></td>
                  <td>${_esc(m.operador_nombre || 'Sistema')}</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function render() {
    const root = document.getElementById('puntosMutualBackofficeRoot');
    if (!root) return;

    const tabs = [
      { id: 'resumen', label: `${_ico('star', 14)} Resumen y Radar` },
      { id: 'reglas', label: `${_ico('sliders', 14)} Reglas y Tasas` },
      { id: 'catalogo', label: `${_ico('gift', 14)} Catálogo de Canjes` },
      { id: 'asignar', label: `${_ico('target', 14)} Enviar / Activar Puntos` },
      { id: 'canjes', label: `${_ico('history', 14)} Canjes y Auditoría` },
    ];

    let body = '';
    if (state.loading && !state.config) {
      body = '<div class="home-panel"><div class="ui-skeleton" style="height:28px;width:45%;margin-bottom:12px;"></div><div class="ui-skeleton" style="height:120px;width:100%;"></div></div>';
    } else if (state.tab === 'reglas') {
      body = _renderTabReglas();
    } else if (state.tab === 'catalogo') {
      body = _renderTabCatalogo();
    } else if (state.tab === 'asignar') {
      body = _renderTabAsignar();
    } else if (state.tab === 'canjes') {
      body = _renderTabCanjes();
    } else {
      body = _renderTabResumen();
    }

    root.innerHTML = `
      <div class="home-hub-shell">
        <div class="mpmvp-eval-focus-bar">
          <div class="mpmvp-eval-focus-pills" role="tablist" aria-label="Secciones de Puntos Mutual Modelo">
            ${tabs
              .map(
                (t) => `<button type="button" role="tab" aria-selected="${state.tab === t.id ? 'true' : 'false'}" class="mpmvp-eval-pill ${state.tab === t.id ? 'is-active' : ''}" onclick="window.pmCambiarTab('${t.id}')">${t.label}</button>`
              )
              .join('')}
          </div>
          <div class="mpmvp-eval-focus-actions">
            <button type="button" class="mpmvp-btn-ghost" onclick="window.pmRecargar()">🔄 Actualizar</button>
          </div>
        </div>
        ${body}
      </div>
    `;
  }

  global.initPuntosMutualBackoffice = function () {
    cargarResumenPuntosMutual(false);
  };
  global.pmCambiarTab = cambiarTabPuntosMutual;
  global.pmRecargar = function () {
    cargarResumenPuntosMutual(true);
  };
  global.pmFiltrarRadar = function (f) {
    state.filtroRadar = f;
    render();
  };
  global.pmPrellenarAsignacion = prellenarAsignacionDni;
  global.pmGuardarConfig = guardarConfigPuntosMutual;
  global.pmGuardarComercio = guardarReglaComercioPuntos;
  global.pmGuardarItem = guardarItemCatalogoPuntos;
  global.pmEditarItem = editarItemCatalogoPuntos;
  global.pmCancelarEdicion = function () {
    state.editItemId = null;
    render();
  };
  function actualizarPreviewImgBeneficio(url) {
    const wrap = document.getElementById('pmCatImgPreviewWrap');
    const img = document.getElementById('pmCatImgPreview');
    const clean = String(url || '').trim();
    if (!wrap || !img) return;
    if (clean) {
      img.src = clean;
      wrap.style.display = '';
    } else {
      img.removeAttribute('src');
      wrap.style.display = 'none';
    }
  }

  async function subirImagenBeneficio(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    const lbl = document.getElementById('pmCatImgUploadLabel');
    if (lbl) lbl.textContent = '⏳ Subiendo...';
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(_apiBase() + '/api/mp-mvp/admin/fidelizacion/catalogo/imagen', {
        method: 'POST',
        headers: _headers(false),
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || data.error || `Error HTTP ${res.status}`);
      }
      const url = String(data.url || '').trim();
      const inp = document.getElementById('pmCatImg');
      if (inp) inp.value = url;
      actualizarPreviewImgBeneficio(url);
      _toast('✅ Imagen subida correctamente.');
    } catch (e) {
      _toast('❌ ' + (e.message || 'No se pudo subir la imagen.'));
    } finally {
      if (lbl) lbl.textContent = '📷 Subir imagen';
      if (inputEl) inputEl.value = '';
    }
  }

  global.pmSubirImagenBeneficio = subirImagenBeneficio;
  global.pmActualizarPreviewImg = actualizarPreviewImgBeneficio;
  global.pmDesactivarItem = desactivarItemCatalogoPuntos;
  global.pmEnviarPuntos = enviarPuntosManuales;
  global.pmEntregarCanje = confirmarEntregaCanjeAdmin;
  global.pmBuscarMovimientos = function () {
    state.filtroMovDni = (document.getElementById('pmMovFiltroDni')?.value || '').replace(/\D/g, '');
    cargarResumenPuntosMutual(true);
  };
})(window);
