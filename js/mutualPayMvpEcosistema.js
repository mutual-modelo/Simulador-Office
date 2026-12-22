// ============================================================================
// MÓDULO ECOSISTEMA MUTUAL PAY BACKOFFICE (Fases 2, 3, 4 y 5)
// - Gestiones Hijas parciales sobre Ventas (hasta cubrir 100% del importe)
// - Cuenta Corriente agrupada por Asociado + Orden de Compra Madre + Acordeón
// - Módulo completo de Reservas y Turnos (Servicios y Salones de Eventos)
//   con notificaciones automáticas (WhatsApp + Email + Push)
// ============================================================================
(function (global) {
  'use strict';

  const ecoState = {
    // Gestiones Hijas (Ventas)
    gestVentaId: null,
    gestLoading: false,
    gestData: null,

    // Cuenta Corriente Orden Madre
    ctacteModo: 'orden_madre', // orden_madre | cuotas_fifo
    omLoading: false,
    omQ: '',
    omTotales: { asociados: 0, debe: 0, haber: 0, saldo: 0 },
    omAsociados: [],
    omExpandedAsoc: {},
    omExpandedVenta: {},

    // Reservas y Turnos
    resSubtab: 'agenda', // agenda | recursos | profesionales
    resLoading: false,
    resMigracionPendiente: false,
    resKpis: { pendientes: 0, confirmadas: 0, servicios: 0, salones: 0 },
    resLista: [],
    resFiltro: { tipo: '', estado: '', recurso_id: '', fecha: '', q: '' },
    resEditando: null,
    resConfig: { recursos: [], prestaciones: [], profesionales: [], bloqueos: [] },
    resFormRecursoAbierto: false,
    resEditingRecurso: null,
    resGaleriaRecursoId: null,
    resEnviandoRecordatorios: false,
  };

  function getApiBase() {
    if (typeof RENDER_API_URL === 'string' && RENDER_API_URL.startsWith('http')) {
      return RENDER_API_URL.replace(/\/+$/, '');
    }
    return 'https://ammer-auditor-api.onrender.com';
  }

  function resolveFotoUrl(raw) {
    const u = String(raw || '').trim();
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    return `${getApiBase()}${u.startsWith('/') ? u : `/${u}`}`;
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

  function toast(msg) {
    if (typeof showToast === 'function') showToast(msg);
  }

  function esAdminEco() {
    if (typeof getSession !== 'function') return true;
    const s = getSession();
    const rol = String((s && (s.rol || s.role)) || '').trim().toLowerCase();
    return rol === 'admin' || rol === 'administrador';
  }

  async function apiEco(path, opts = {}) {
    const url = `${getApiBase()}/api/mp-mvp${path}`;
    const isFormData = typeof FormData !== 'undefined' && opts.body instanceof FormData;
    const method = String(opts.method || 'GET').toUpperCase();
    const baseHeaders = (typeof getAuthHeaders === 'function' ? getAuthHeaders() : {}) || {};
    const headers = Object.assign({}, baseHeaders, opts.headers || {});
    if (opts.body && !isFormData && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const reqOpts = Object.assign({}, opts, { headers });
    const esMutacion = method !== 'GET' && method !== 'HEAD';
    let autoBtn = null;
    if (esMutacion && typeof global.setTopbarLoadingMpMvp === 'function') {
      global.setTopbarLoadingMpMvp(true, isFormData ? 'Subiendo archivo...' : 'Procesando...');
      const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
      if (activeEl && activeEl.tagName === 'BUTTON' && !activeEl.classList.contains('is-busy') && !activeEl.disabled && typeof global.setBtnBusyMpMvp === 'function') {
        autoBtn = activeEl;
        global.setBtnBusyMpMvp(autoBtn, true, method === 'DELETE' ? 'Eliminando...' : (isFormData ? 'Subiendo...' : 'Procesando...'));
      }
    }
    try {
      const resp = typeof fetchConTimeout === 'function'
        ? await fetchConTimeout(url, reqOpts, 45000)
        : await fetch(url, reqOpts);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.detail || data.error || `Error HTTP ${resp.status}`);
      }
      return data;
    } finally {
      if (esMutacion && typeof global.setTopbarLoadingMpMvp === 'function') {
        global.setTopbarLoadingMpMvp(false);
        if (autoBtn && typeof global.setBtnBusyMpMvp === 'function') {
          global.setBtnBusyMpMvp(autoBtn, false);
        }
      }
    }
  }

  // ==========================================================================
  // 1. GESTIONES HIJAS DE VENTAS (CARGAS PARCIALES)
  // ==========================================================================
  function renderBoxGestionesHijasVenta() {
    const box = document.getElementById('mpMvpGestionesHijasBox');
    if (!box) return;
    if (!ecoState.gestVentaId) {
      box.innerHTML = '';
      return;
    }
    if (ecoState.gestLoading && !ecoState.gestData) {
      box.innerHTML = `
        <div style="margin-top:1.1rem;padding-top:1rem;border-top:1px solid #e2e8f0;">
          <p class="mpmvp-cell-sub" style="margin:0;">⏳ Cargando gestiones hijas (cargas parciales)...</p>
        </div>
      `;
      return;
    }

    const d = ecoState.gestData;
    if (!d || !d.venta) {
      box.innerHTML = '';
      return;
    }
    const v = d.venta;
    const montoTotal = Number(v.monto || 0);
    const totalCargado = Number(d.total_cargado || 0);
    const pendiente = Number(d.pendiente_cargar || 0);
    const pct = montoTotal > 0 ? Math.min(100, Math.round((totalCargado / montoTotal) * 100)) : 0;
    const gestiones = Array.isArray(d.gestiones) ? d.gestiones : [];

    const rowsHtml = gestiones.length === 0
      ? `<tr><td colspan="5" class="mpmvp-empty-cell">Todavía no hay gestiones hijas cargadas para esta venta. Cargá el primer tramo parcial abajo.</td></tr>`
      : gestiones.map((g) => `
          <tr>
            <td><strong class="mpmvp-mono">${esc(g.nro_gestion)}</strong></td>
            <td><strong class="mpmvp-mono" style="color:#0f2744;">${esc(fmtArs(g.monto))}</strong></td>
            <td><div class="mpmvp-cell-sub">${esc(g.observaciones || '—')}</div></td>
            <td>
              <div class="mpmvp-cell-sub">${esc(g.cargado_por || '—')}</div>
              <div class="mpmvp-cell-sub">${esc(g.fecha || '')}</div>
            </td>
            <td class="mpmvp-actions-cell">
              <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.eliminarGestionHijaMpMvp('${esc(v.id)}', '${esc(g.id)}')">🗑️ Quitar</button>
            </td>
          </tr>
        `).join('');

    box.innerHTML = `
      <div style="margin-top:1.15rem;padding-top:1.1rem;border-top:1px solid #e2e8f0;">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:0.65rem;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <h5 style="margin:0;font-size:0.9rem;font-weight:800;color:#0f2744;">🧩 Gestiones Hijas (Cargas Parciales)</h5>
            <span class="mpmvp-badge ${d.completo ? 'mpmvp-badge--ok' : 'mpmvp-badge--warn'}">
              ${d.completo ? '✅ 100% Cubierto (Listo para Liquidación)' : `⏳ Resta cubrir ${esc(fmtArs(pendiente))}`}
            </span>
          </div>
        </div>

        <div style="margin:0.35rem 0 0.85rem;">
          <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-bottom:5px;flex-wrap:wrap;gap:8px;">
            <span>Total venta: <strong>${esc(fmtArs(montoTotal))}</strong></span>
            <span>Cargado en gestiones hijas: <strong style="color:#15803d;">${esc(fmtArs(totalCargado))}</strong> (${pct}%)</span>
            <span>Pendiente: <strong style="color:${pendiente > 0.01 ? '#b45309' : '#15803d'};">${esc(fmtArs(pendiente))}</strong></span>
          </div>
          <div style="height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden;">
            <div style="height:100%;width:${pct}%;background:${d.completo ? '#15803d' : '#135596'};transition:width .25s;"></div>
          </div>
        </div>

        <div class="mpmvp-table-wrap" style="margin-bottom:0.85rem;">
          <table class="mpmvp-table">
            <thead>
              <tr>
                <th>N° Gestión / OC Hija</th>
                <th>Monto Parcial</th>
                <th>Observaciones</th>
                <th>Cargado por / Fecha</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>

        ${!d.completo ? `
          <form id="formMpMvpGestionHija" onsubmit="window.agregarGestionHijaMpMvp(event, '${esc(v.id)}')" class="mpmvp-form-grid" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:0.75rem;">
            <label class="mpmvp-field">
              <span>N° Gestión / OC Hija *</span>
              <input type="text" id="inpMpMvpGhNro" required maxlength="80" placeholder="Ej: OC-2026-0041-A" />
            </label>
            <label class="mpmvp-field">
              <span>Monto de esta carga ($) *</span>
              <input type="number" id="inpMpMvpGhMonto" required step="0.01" min="0.01" max="${pendiente.toFixed(2)}" value="${pendiente.toFixed(2)}" />
            </label>
            <label class="mpmvp-field">
              <span>Observaciones</span>
              <input type="text" id="inpMpMvpGhObs" maxlength="300" placeholder="Ej: Carga parcial tramo 1 en sistema..." />
            </label>
          </form>
        ` : `
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:0.65rem 0.85rem;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;font-size:0.8rem;color:#166534;">
            <span>✅ El total de la venta ya fue cubierto con gestiones hijas y se marcó como <strong>Cargado</strong>.</span>
            ${esAdminEco() ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.liquidarVentaIndividualMpMvp('${esc(v.id)}', '${esc(v.nro_comprobante)}')">📑 Enviar a Liquidaciones</button>` : ''}
          </div>
        `}
      </div>
    `;
    const slot = document.getElementById('mpMvpGestionHijaSubmitSlot');
    if (slot) {
      slot.innerHTML = !d.completo
        ? `<button type="submit" form="formMpMvpGestionHija" class="mp-btn mp-btn-success">➕ Agregar Gestión Hija</button>`
        : '';
    }
  }

  async function abrirGestionesHijasVentaMpMvp(ventaId) {
    ecoState.gestVentaId = ventaId;
    ecoState.gestLoading = true;
    ecoState.gestData = null;
    renderBoxGestionesHijasVenta();
    try {
      const res = await apiEco(`/admin/ventas/${encodeURIComponent(ventaId)}/gestiones-hijas`);
      ecoState.gestData = res;
    } catch (err) {
      toast(`⚠️ ${err.message}`);
      ecoState.gestVentaId = null;
    } finally {
      ecoState.gestLoading = false;
      renderBoxGestionesHijasVenta();
    }
  }

  function cerrarGestionesHijasVentaMpMvp() {
    ecoState.gestVentaId = null;
    ecoState.gestData = null;
    renderBoxGestionesHijasVenta();
  }

  async function agregarGestionHijaMpMvp(ev, ventaId) {
    ev.preventDefault();
    const nro = (document.getElementById('inpMpMvpGhNro')?.value || '').trim();
    const monto = Number(document.getElementById('inpMpMvpGhMonto')?.value || 0);
    const obs = (document.getElementById('inpMpMvpGhObs')?.value || '').trim();
    if (!nro || monto <= 0) {
      toast('⚠️ Completá el número de gestión y un monto mayor a 0.');
      return;
    }
    try {
      const res = await apiEco(`/admin/ventas/${encodeURIComponent(ventaId)}/gestiones-hijas`, {
        method: 'POST',
        body: JSON.stringify({ nro_gestion: nro, monto, observaciones: obs }),
      });
      ecoState.gestData = res;
      renderBoxGestionesHijasVenta();
      toast(res.completo ? '✅ Venta cubierta al 100% con gestiones hijas.' : '✅ Gestión hija parcial agregada.');
      if (typeof global.aplicarFiltrosVentasMpMvp === 'function') {
        global.aplicarFiltrosVentasMpMvp();
      }
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function eliminarGestionHijaMpMvp(ventaId, gestionId) {
    if (!global.confirm('¿Quitar esta gestión hija de la venta?')) return;
    try {
      const res = await apiEco(`/admin/ventas/${encodeURIComponent(ventaId)}/gestiones-hijas/${encodeURIComponent(gestionId)}`, {
        method: 'DELETE',
      });
      ecoState.gestData = res;
      renderBoxGestionesHijasVenta();
      toast('🗑️ Gestión hija eliminada.');
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  // ==========================================================================
  // 2. CUENTA CORRIENTE — ORDEN DE COMPRA MADRE + ACORDEÓN DEBE / HABER
  // ==========================================================================
  function getCtacteModoMpMvp() {
    return ecoState.ctacteModo;
  }

  function cambiarModoCtacteMpMvp(modo) {
    ecoState.ctacteModo = modo === 'cuotas_fifo' ? 'cuotas_fifo' : 'orden_madre';
    if (ecoState.ctacteModo === 'orden_madre' && ecoState.omAsociados.length === 0) {
      cargarCtaCteOrdenMadreMpMvp();
    }
    if (typeof global.renderPanelCuentasCorrientesMpMvp === 'function') {
      global.renderPanelCuentasCorrientesMpMvp();
    }
  }

  async function cargarCtaCteOrdenMadreMpMvp(qOverride) {
    if (typeof qOverride === 'string') ecoState.omQ = qOverride;
    ecoState.omLoading = true;
    renderCtaCteOrdenMadreEn('mpMvpCtacteOrdenMadreBox');
    try {
      const qs = ecoState.omQ ? `?q=${encodeURIComponent(ecoState.omQ)}` : '';
      const res = await apiEco(`/admin/ctacte/ordenes-madre${qs}`);
      ecoState.omTotales = res.totales || { asociados: 0, debe: 0, haber: 0, saldo: 0 };
      ecoState.omAsociados = Array.isArray(res.asociados) ? res.asociados : [];
    } catch (err) {
      toast(`⚠️ Error cargando Orden Madre: ${err.message}`);
    } finally {
      ecoState.omLoading = false;
      renderCtaCteOrdenMadreEn('mpMvpCtacteOrdenMadreBox');
    }
  }

  function filtrarCtaCteOrdenMadreMpMvp() {
    const q = (document.getElementById('inpMpMvpOmQ')?.value || '').trim();
    cargarCtaCteOrdenMadreMpMvp(q);
  }

  function toggleAcordeonOrdenMadreMpMvp(asocId) {
    ecoState.omExpandedAsoc[asocId] = !ecoState.omExpandedAsoc[asocId];
    renderCtaCteOrdenMadreEn('mpMvpCtacteOrdenMadreBox');
  }

  function toggleAcordeonVentaCtacteMpMvp(ventaId) {
    ecoState.omExpandedVenta[ventaId] = !ecoState.omExpandedVenta[ventaId];
    renderCtaCteOrdenMadreEn('mpMvpCtacteOrdenMadreBox');
  }

  async function editarOrdenMadreAsociadoMpMvp(asocId, actual, nombreAsoc) {
    const nuevo = global.prompt(
      `Ingresá el N° de Orden de Compra Madre para ${nombreAsoc}:`,
      actual || ''
    );
    if (nuevo === null) return;
    try {
      await apiEco(`/admin/asociados/${encodeURIComponent(asocId)}/orden-madre`, {
        method: 'PATCH',
        body: JSON.stringify({ nro_orden_madre: nuevo.trim() }),
      });
      toast('✅ Orden de Compra Madre actualizada.');
      await cargarCtaCteOrdenMadreMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function renderCtaCteOrdenMadreEn(targetId, opts) {
    const box = document.getElementById(targetId || 'mpMvpCtacteOrdenMadreBox');
    if (!box) return;
    const embebido = Boolean(opts && opts.embebido) || box.getAttribute('data-embebido') === '1';
    const t = ecoState.omTotales || { asociados: 0, debe: 0, haber: 0, saldo: 0 };

    const itemsHtml = ecoState.omLoading && ecoState.omAsociados.length === 0
      ? `<div class="mpmvp-empty-cell" style="padding:1.5rem;text-align:center;">Cargando cuentas corrientes agrupadas por Orden Madre...</div>`
      : ecoState.omAsociados.length === 0
        ? `<div class="mpmvp-empty-cell" style="padding:1.5rem;text-align:center;">No se encontraron asociados con el filtro actual.</div>`
        : ecoState.omAsociados.map((a) => {
            const open = Boolean(ecoState.omExpandedAsoc[a.asociado_id]);
            const ventas = Array.isArray(a.ventas) ? a.ventas : [];
            const ventasHtml = ventas.length === 0
              ? `<div style="padding:0.75rem 1rem;font-size:0.8rem;color:#64748b;">Sin ventas aprobadas bajo esta Orden Madre todavía.</div>`
              : ventas.map((v) => {
                  const vOpen = Boolean(ecoState.omExpandedVenta[v.id]);
                  const cuotas = Array.isArray(v.cuotas_detalle) ? v.cuotas_detalle : [];
                  const hijas = Array.isArray(v.gestiones_hijas) ? v.gestiones_hijas : [];
                  return `
                    <div style="border:1px solid #e2e8f0;border-radius:10px;background:#fff;margin-bottom:0.55rem;overflow:hidden;">
                      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:0.65rem 0.85rem;cursor:pointer;" onclick="window.toggleAcordeonVentaCtacteMpMvp('${esc(v.id)}')">
                        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                          <span style="font-size:0.78rem;color:#64748b;">${vOpen ? '▼' : '▶'}</span>
                          <strong class="mpmvp-mono" style="font-size:0.82rem;color:#0f2744;">${esc(v.nro_comprobante)}</strong>
                          ${v.nro_orden_compra
                            ? `<span class="mpmvp-badge mpmvp-badge--indigo">OC Venta: ${esc(v.nro_orden_compra)}</span>`
                            : `<span class="mpmvp-badge mpmvp-badge--neutral">Bajo ${esc(a.nro_orden_madre)}</span>`}
                          <span style="font-size:0.82rem;font-weight:700;color:#1e293b;">${esc(v.comercio_nombre)}</span>
                          <span style="font-size:0.74rem;color:#64748b;">${esc(v.fecha)} · ${esc(v.cuotas_n)} cuota(s)</span>
                        </div>
                        <div style="display:flex;align-items:center;gap:12px;font-size:0.78rem;flex-wrap:wrap;">
                          <span>Debe: <strong class="mpmvp-mono">${esc(fmtArs(v.debe))}</strong></span>
                          <span>Haber: <strong class="mpmvp-mono" style="color:#15803d;">${esc(fmtArs(v.haber))}</strong></span>
                          <span>Saldo: <strong class="mpmvp-mono" style="color:${Number(v.saldo || 0) > 0.01 ? '#b45309' : '#15803d'};">${esc(fmtArs(v.saldo))}</strong></span>
                        </div>
                      </div>
                      ${vOpen ? `
                        <div style="border-top:1px solid #f1f5f9;background:#f8fafc;padding:0.65rem 0.85rem;">
                          ${hijas.length > 0 ? `
                            <div style="margin-bottom:0.6rem;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
                              <span style="font-size:0.72rem;font-weight:800;color:#475569;text-transform:uppercase;">Gestiones Hijas:</span>
                              ${hijas.map((h) => `<span class="mpmvp-badge mpmvp-badge--info">${esc(h.nro_gestion)} · ${esc(fmtArs(h.monto))}</span>`).join('')}
                            </div>
                          ` : ''}
                          ${cuotas.length === 0
                            ? `<div style="font-size:0.76rem;color:#64748b;">Sin cuotas generadas para esta venta (usá <strong>🔄 Sincronizar</strong> arriba si es histórica).</div>`
                            : `
                              <table class="mpmvp-table" style="font-size:0.76rem;">
                                <thead>
                                  <tr>
                                    <th>Cuota</th>
                                    <th>Vencimiento</th>
                                    <th>Debe (Cuota)</th>
                                    <th>Haber (Pagado)</th>
                                    <th>Estado</th>
                                    <th>Acción</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  ${cuotas.map((c) => {
                                    const estC = String(c.estado || 'PENDIENTE').toUpperCase();
                                    const pag = estC === 'PAGADA' || estC === 'COBRADA' || estC === 'CONCILIADA' || estC === 'CANCELADA';
                                    const badgeC = pag ? 'mpmvp-badge--ok' : (estC === 'MORA' ? 'mpmvp-badge--danger' : 'mpmvp-badge--warn');
                                    const saldoC = c.saldo != null ? Number(c.saldo) : (pag ? 0 : Number(c.importe || 0));
                                    const cobradoC = c.importe_cobrado != null ? Number(c.importe_cobrado) : (pag ? Number(c.importe || 0) : 0);
                                    const puedeCobrar = !pag && estC !== 'ANULADA' && Boolean(c.id);
                                    return `
                                      <tr>
                                        <td><strong>${esc(c.nro_cuota)} / ${esc(c.total_cuotas)}</strong></td>
                                        <td class="mpmvp-mono">${esc(c.vencimiento || c.periodo || '—')}</td>
                                        <td class="mpmvp-mono">${esc(fmtArs(c.importe))}</td>
                                        <td class="mpmvp-mono" style="color:#15803d;">${esc(fmtArs(cobradoC))}</td>
                                        <td><span class="mpmvp-badge ${badgeC}">${esc(estC)}</span></td>
                                        <td>
                                          ${puedeCobrar
                                            ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--ok" onclick="window.conciliarCuotaManualMpMvp && window.conciliarCuotaManualMpMvp('${esc(c.id)}', ${saldoC}, '${esc(a.apellido_nombre || '')} (${esc(c.nro_cuota)}/${esc(c.total_cuotas)})')">✅ Cobro Manual</button>`
                                            : '<span class="mpmvp-cell-sub">—</span>'}
                                        </td>
                                      </tr>
                                    `;
                                  }).join('')}
                                </tbody>
                              </table>
                            `}
                        </div>
                      ` : ''}
                    </div>
                  `;
                }).join('');

            return `
              <div style="border:1px solid ${open ? '#93c5fd' : '#e2e8f0'};border-radius:12px;margin-bottom:0.65rem;background:#fff;overflow:hidden;box-shadow:0 1px 2px rgba(15,39,68,0.04);">
                <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:0.75rem 1rem;background:${open ? '#eff6ff' : '#fff'};cursor:pointer;" onclick="window.toggleAcordeonOrdenMadreMpMvp('${esc(a.asociado_id)}')">
                  <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-width:220px;">
                    <span style="font-size:0.85rem;color:#135596;font-weight:800;">${open ? '▼' : '▶'}</span>
                    <div>
                      <div style="font-weight:800;font-size:0.88rem;color:#0f2744;">
                        ${esc(a.apellido_nombre)}
                        <span class="mpmvp-mono" style="font-weight:600;font-size:0.76rem;color:#64748b;margin-left:6px;">DNI ${esc(a.dni)}</span>
                      </div>
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:3px;">
                        <span class="mpmvp-badge mpmvp-badge--indigo">Orden Madre: ${esc(a.nro_orden_madre)}</span>
                        <span class="mpmvp-badge mpmvp-badge--neutral">${esc(a.cantidad_ventas)} venta(s)</span>
                        <span style="font-size:0.74rem;color:#475569;">Límite: <strong>${esc(fmtArs(a.limite_total))}</strong> · Disp.: <strong style="color:#15803d;">${esc(fmtArs(a.cupo_disponible))}</strong></span>
                      </div>
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
                    <div style="text-align:right;font-size:0.76rem;">
                      <div style="color:#64748b;font-weight:700;">DEBE</div>
                      <strong class="mpmvp-mono" style="font-size:0.86rem;color:#0f2744;">${esc(fmtArs(a.debe))}</strong>
                    </div>
                    <div style="text-align:right;font-size:0.76rem;">
                      <div style="color:#64748b;font-weight:700;">HABER</div>
                      <strong class="mpmvp-mono" style="font-size:0.86rem;color:#15803d;">${esc(fmtArs(a.haber))}</strong>
                    </div>
                    <div style="text-align:right;font-size:0.76rem;">
                      <div style="color:#64748b;font-weight:700;">SALDO</div>
                      <strong class="mpmvp-mono" style="font-size:0.88rem;color:${Number(a.saldo || 0) > 0.01 ? '#b45309' : '#15803d'};">${esc(fmtArs(a.saldo))}</strong>
                    </div>
                    <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--muted" onclick="event.stopPropagation();window.editarOrdenMadreAsociadoMpMvp('${esc(a.asociado_id)}', '${esc(a.nro_orden_madre_custom || a.nro_orden_madre)}', '${esc(a.apellido_nombre)}')" title="Editar número de Orden de Compra Madre">✏️ Orden Madre</button>
                  </div>
                </div>
                ${open ? `
                  <div style="border-top:1px solid #dbeafe;padding:0.85rem 1rem;background:#f8fafc;">
                    ${ventasHtml}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('');

    if (embebido) {
      box.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin:0.55rem 0 0.65rem;padding:0.55rem 0.75rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;font-size:0.78rem;">
          <strong style="color:#0f2744;">📋 Por Asociado · Orden Madre (${esc(t.asociados || ecoState.omAsociados.length)} asociado/s)</strong>
          <div style="display:flex;gap:14px;flex-wrap:wrap;">
            <span>Debe: <strong class="mpmvp-mono">${esc(fmtArs(t.debe))}</strong></span>
            <span>Haber: <strong class="mpmvp-mono" style="color:#15803d;">${esc(fmtArs(t.haber))}</strong></span>
            <span>Saldo: <strong class="mpmvp-mono" style="color:${Number(t.saldo || 0) > 0.01 ? '#b45309' : '#15803d'};">${esc(fmtArs(t.saldo))}</strong></span>
          </div>
        </div>
        <div style="padding:0.15rem 0;">
          ${itemsHtml}
        </div>
      `;
      return;
    }

    box.innerHTML = `
      <div class="mpmvp-kpi-grid" style="margin-bottom:0.85rem;">
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Asociados en Vista</span>
          <strong class="mpmvp-kpi-val">${esc(t.asociados || 0)}</strong>
          <span class="mpmvp-kpi-sub">Agrupados por Orden Madre</span>
        </div>
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">DEBE General (Consumos)</span>
          <strong class="mpmvp-kpi-val" style="color:#0f2744;">${esc(fmtArs(t.debe))}</strong>
          <span class="mpmvp-kpi-sub">Ventas aprobadas acumuladas</span>
        </div>
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">HABER General (Pagado)</span>
          <strong class="mpmvp-kpi-val" style="color:#15803d;">${esc(fmtArs(t.haber))}</strong>
          <span class="mpmvp-kpi-sub">Cuotas cobradas / conciliadas</span>
        </div>
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">SALDO General Pendiente</span>
          <strong class="mpmvp-kpi-val" style="color:${Number(t.saldo || 0) > 0.01 ? '#b45309' : '#15803d'};">${esc(fmtArs(t.saldo))}</strong>
          <span class="mpmvp-kpi-sub">Debe menos Haber</span>
        </div>
      </div>

      <div class="mpmvp-card">
        <div class="mpmvp-toolbar">
          <div class="mpmvp-filters">
            <input type="text" id="inpMpMvpOmQ" value="${esc(ecoState.omQ)}" placeholder="Buscar asociado, DNI o N° Orden Madre..." onkeydown="if(event.key==='Enter'){window.filtrarCtaCteOrdenMadreMpMvp();}" />
            <button type="button" class="mpmvp-btn-ghost" onclick="window.filtrarCtaCteOrdenMadreMpMvp()">🔍 Buscar</button>
          </div>
          <div class="mpmvp-toolbar-actions">
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cargarCtaCteOrdenMadreMpMvp()">🔄 Actualizar</button>
          </div>
        </div>
        <div style="padding:0.25rem 0;">
          ${itemsHtml}
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 3. MÓDULO RESERVAS Y TURNOS (SERVICIOS + SALONES DE EVENTOS)
  // ==========================================================================
  async function cargarReservasMpMvp() {
    ecoState.resLoading = true;
    renderPanelReservasMpMvp();
    try {
      const f = ecoState.resFiltro;
      const qs = new URLSearchParams();
      if (f.tipo) qs.set('tipo', f.tipo);
      if (f.estado) qs.set('estado', f.estado);
      if (f.recurso_id) qs.set('recurso_id', f.recurso_id);
      if (f.fecha) qs.set('fecha', f.fecha);
      if (f.q) qs.set('q', f.q);
      const [resAgenda, resCfg] = await Promise.all([
        apiEco(`/admin/reservas${qs.toString() ? `?${qs.toString()}` : ''}`),
        apiEco('/admin/reservas/config'),
      ]);
      ecoState.resMigracionPendiente = Boolean(resAgenda.migracion_pendiente || resCfg.migracion_pendiente);
      ecoState.resKpis = resAgenda.kpis || { pendientes: 0, confirmadas: 0, servicios: 0, salones: 0 };
      ecoState.resLista = Array.isArray(resAgenda.reservas) ? resAgenda.reservas : [];
      ecoState.resConfig = {
        recursos: Array.isArray(resCfg.recursos) ? resCfg.recursos : [],
        prestaciones: Array.isArray(resCfg.prestaciones) ? resCfg.prestaciones : [],
        profesionales: Array.isArray(resCfg.profesionales) ? resCfg.profesionales : [],
        bloqueos: Array.isArray(resCfg.bloqueos) ? resCfg.bloqueos : [],
      };
    } catch (err) {
      toast(`⚠️ Error cargando Reservas: ${err.message}`);
    } finally {
      ecoState.resLoading = false;
      renderPanelReservasMpMvp();
    }
  }

  function cambiarReservasSubtabMpMvp(sub) {
    ecoState.resSubtab = sub;
    renderPanelReservasMpMvp();
  }

  function aplicarFiltrosReservasMpMvp() {
    ecoState.resFiltro = {
      tipo: document.getElementById('selMpMvpResTipo')?.value || '',
      estado: document.getElementById('selMpMvpResEstado')?.value || '',
      recurso_id: document.getElementById('selMpMvpResRecurso')?.value || '',
      fecha: document.getElementById('inpMpMvpResFecha')?.value || '',
      q: (document.getElementById('inpMpMvpResQ')?.value || '').trim(),
    };
    cargarReservasMpMvp();
  }

  function filtroRapidoReservasMpMvp(preset) {
    const hoy = new Date();
    const hoyIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    if (preset === 'todos') {
      ecoState.resFiltro = { tipo: '', estado: '', recurso_id: '', fecha: '', q: '' };
    } else if (preset === 'hoy') {
      ecoState.resFiltro = { tipo: '', estado: '', recurso_id: '', fecha: hoyIso, q: '' };
    } else if (preset === 'pendientes') {
      ecoState.resFiltro = { tipo: '', estado: 'PENDIENTE', recurso_id: '', fecha: '', q: '' };
    } else if (preset === 'salones') {
      ecoState.resFiltro = { tipo: 'SALON', estado: '', recurso_id: '', fecha: '', q: '' };
    } else if (preset === 'servicios') {
      ecoState.resFiltro = { tipo: 'SERVICIO', estado: '', recurso_id: '', fecha: '', q: '' };
    }
    cargarReservasMpMvp();
  }

  async function enviarRecordatorioReservaMpMvp(reservaId) {
    try {
      const res = await apiEco(`/admin/reservas/${encodeURIComponent(reservaId)}/recordatorio`, {
        method: 'POST',
      });
      const ch = res.canales || {};
      const canalesOk = [
        ch.push ? 'Push' : null,
        ch.whatsapp ? 'WhatsApp' : null,
        ch.email ? 'Email' : null,
        ch.in_app ? 'App' : null,
      ].filter(Boolean);
      toast(`🔔 Recordatorio enviado (${canalesOk.join(' + ') || 'App'}).`);
      await cargarReservasMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function enviarRecordatoriosProximosMpMvp(horas) {
    if (ecoState.resEnviandoRecordatorios) return;
    const h = Number(horas || 24);
    if (!global.confirm(`¿Enviar recordatorios Push + WhatsApp + Email a todos los turnos y reservas de las próximas ${h} horas que aún no fueron recordados?`)) {
      return;
    }
    ecoState.resEnviandoRecordatorios = true;
    renderPanelReservasMpMvp();
    if (typeof global.mpMvpMostrarProcesando === 'function') {
      global.mpMvpMostrarProcesando(
        `Enviando recordatorios (${h} hs)...`,
        'Notificando por Push, WhatsApp y Email a los asociados con turnos próximos.'
      );
    }
    try {
      const res = await apiEco('/admin/reservas/enviar-recordatorios-proximos', {
        method: 'POST',
        body: JSON.stringify({ horas_ventana: h }),
      });
      const env = Number(res.enviados || 0);
      const om = Number(res.omitidos_ya_enviados || 0);
      toast(
        env > 0
          ? `🔔 Se enviaron ${env} recordatorio(s) para las próximas ${h} hs${om > 0 ? ` (${om} ya habían sido recordados)` : ''}.`
          : `ℹ️ No hubo recordatorios pendientes para las próximas ${h} hs${om > 0 ? ` (${om} ya recordados)` : ''}.`
      );
      await cargarReservasMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    } finally {
      if (typeof global.mpMvpOcultarProcesando === 'function') {
        global.mpMvpOcultarProcesando();
      }
      ecoState.resEnviandoRecordatorios = false;
      renderPanelReservasMpMvp();
    }
  }

  function abrirGaleriaRecursoResMpMvp(recId) {
    ecoState.resFormRecursoAbierto = false;
    ecoState.resEditingRecurso = null;
    ecoState.resGaleriaRecursoId = recId || null;
    renderPanelReservasMpMvp();
  }

  function cerrarGaleriaRecursoResMpMvp() {
    ecoState.resGaleriaRecursoId = null;
    renderPanelReservasMpMvp();
  }

  async function subirListaFotosRecursoResMpMvp(recId, fileList) {
    const arr = Array.from(fileList || []).filter((f) => f && f.size > 0);
    if (arr.length === 0) {
      toast('⚠️ Elegí o arrastrá al menos una imagen JPG, PNG o WEBP.');
      return;
    }
    if (ecoState.resSubiendoFotos) return;
    ecoState.resSubiendoFotos = true;
    const dz = document.getElementById('mpMvpResDropzone');
    if (dz) {
      dz.setAttribute('data-uploading', '1');
      const st = dz.querySelector('[data-dz-status]');
      if (st) st.textContent = `⏳ Subiendo ${arr.length} imagen${arr.length === 1 ? '' : 'es'}...`;
    }
    try {
      const captionInput = document.getElementById('inpMpMvpRecFotoCaption');
      const cap = (captionInput?.value || '').trim();
      const fd = new FormData();
      arr.forEach((f) => fd.append('files', f));
      fd.append('caption', cap);
      const res = await apiEco(`/admin/reservas/recursos/${encodeURIComponent(recId)}/fotos`, {
        method: 'POST',
        body: fd,
      });
      const n = Number(res.subidas || arr.length);
      const errs = Array.isArray(res.errores) ? res.errores : [];
      toast(
        errs.length > 0
          ? `📷 Se subieron ${n} foto(s). Avisos: ${errs.join(' · ')}`
          : `📷 ${n === 1 ? 'Foto agregada' : `${n} fotos agregadas`} a la galería.`
      );
      await cargarReservasMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    } finally {
      ecoState.resSubiendoFotos = false;
      renderPanelReservasMpMvp();
    }
  }

  async function subirFotoRecursoResMpMvp(ev, recId) {
    ev.preventDefault();
    const fileInput = document.getElementById('inpMpMvpRecFotoFile');
    await subirListaFotosRecursoResMpMvp(recId, fileInput && fileInput.files ? fileInput.files : []);
  }

  function onDragOverFotosResMpMvp(ev) {
    ev.preventDefault();
    ev.stopPropagation();
    const dz = ev.currentTarget;
    if (dz) {
      dz.style.borderColor = '#135596';
      dz.style.background = '#ebf3fb';
    }
  }

  function onDragLeaveFotosResMpMvp(ev) {
    ev.preventDefault();
    ev.stopPropagation();
    const dz = ev.currentTarget;
    if (dz) {
      dz.style.borderColor = '#cbd5e1';
      dz.style.background = '#faf8f5';
    }
  }

  async function onDropFotosResMpMvp(ev, recId) {
    ev.preventDefault();
    ev.stopPropagation();
    const dz = ev.currentTarget;
    if (dz) {
      dz.style.borderColor = '#cbd5e1';
      dz.style.background = '#faf8f5';
    }
    const files = ev.dataTransfer && ev.dataTransfer.files ? ev.dataTransfer.files : [];
    await subirListaFotosRecursoResMpMvp(recId, files);
  }

  async function onSelectFotosResMpMvp(inputEl, recId) {
    if (!inputEl || !inputEl.files || inputEl.files.length === 0) return;
    await subirListaFotosRecursoResMpMvp(recId, inputEl.files);
  }

  async function agregarFotoUrlRecursoResMpMvp(ev, recId) {
    ev.preventDefault();
    const urlVal = (document.getElementById('inpMpMvpRecFotoUrl')?.value || '').trim();
    const capVal = (document.getElementById('inpMpMvpRecFotoUrlCap')?.value || '').trim();
    if (!urlVal) {
      toast('⚠️ Ingresá una URL válida de imagen (https://...).');
      return;
    }
    try {
      await apiEco(`/admin/reservas/recursos/${encodeURIComponent(recId)}/extras`, {
        method: 'PATCH',
        body: JSON.stringify({
          agregar_foto_url: urlVal,
          agregar_foto_caption: capVal,
        }),
      });
      toast('📷 Foto por URL agregada a la galería.');
      await cargarReservasMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function eliminarFotoRecursoResMpMvp(recId, fotoId) {
    if (!global.confirm('¿Eliminar esta foto de la galería?')) return;
    try {
      await apiEco(`/admin/reservas/recursos/${encodeURIComponent(recId)}/fotos/${encodeURIComponent(fotoId)}`, {
        method: 'DELETE',
      });
      toast('🗑️ Foto eliminada.');
      await cargarReservasMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function guardarExtrasRecursoResMpMvp(ev, recId) {
    ev.preventDefault();
    const rawAm = (document.getElementById('inpMpMvpRecAmenidades')?.value || '').trim();
    const amenidades = rawAm
      ? rawAm.split(',').map((x) => x.trim()).filter(Boolean)
      : [];
    const normas = (document.getElementById('inpMpMvpRecNormas')?.value || '').trim();
    try {
      await apiEco(`/admin/reservas/recursos/${encodeURIComponent(recId)}/extras`, {
        method: 'PATCH',
        body: JSON.stringify({ amenidades, normas }),
      });
      toast('✅ Amenidades y normas actualizadas.');
      await cargarReservasMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function abrirGestionReservaMpMvp(reservaId) {
    const found = ecoState.resLista.find((x) => x.id === reservaId);
    if (!found) return;
    ecoState.resEditando = Object.assign({}, found);
    renderPanelReservasMpMvp();
  }

  function cerrarGestionReservaMpMvp() {
    ecoState.resEditando = null;
    renderPanelReservasMpMvp();
  }

  async function accionRapidaReservaMpMvp(reservaId, nuevoEstado) {
    let motivo = '';
    if (nuevoEstado === 'CANCELADA') {
      const m = global.prompt('Motivo de cancelación (se enviará al asociado por WhatsApp, Email y Push):', 'Cancelado por la Mutual');
      if (m === null) return;
      motivo = m.trim();
    }
    try {
      await apiEco(`/admin/reservas/${encodeURIComponent(reservaId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ estado: nuevoEstado, motivo_cambio: motivo, notificar: true }),
      });
      toast(`✅ Reserva marcada como ${nuevoEstado}. Notificación enviada (WA + Email + Push).`);
      await cargarReservasMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function guardarGestionReservaMpMvp(ev) {
    ev.preventDefault();
    const r = ecoState.resEditando;
    if (!r) return;
    const payload = {
      estado: document.getElementById('selMpMvpResEditEst')?.value || r.estado,
      fecha: document.getElementById('inpMpMvpResEditFecha')?.value || r.fecha,
      hora_inicio: document.getElementById('inpMpMvpResEditHIni')?.value || r.hora_inicio,
      hora_fin: document.getElementById('inpMpMvpResEditHFin')?.value || r.hora_fin || '',
      profesional_id: document.getElementById('selMpMvpResEditProf')?.value || null,
      notas_mutual: (document.getElementById('inpMpMvpResEditNotas')?.value || '').trim(),
      motivo_cambio: (document.getElementById('inpMpMvpResEditMotivo')?.value || '').trim(),
      notificar: Boolean(document.getElementById('chkMpMvpResEditNotif')?.checked),
    };
    try {
      await apiEco(`/admin/reservas/${encodeURIComponent(r.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      ecoState.resEditando = null;
      toast(payload.notificar ? '✅ Reserva actualizada y notificada al asociado (WA + Email + Push).' : '✅ Reserva actualizada.');
      await cargarReservasMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function abrirFormRecursoResMpMvp(recId) {
    ecoState.resGaleriaRecursoId = null;
    if (recId) {
      ecoState.resEditingRecurso = ecoState.resConfig.recursos.find((x) => x.id === recId) || null;
    } else {
      ecoState.resEditingRecurso = null;
    }
    ecoState.resFormRecursoAbierto = true;
    renderPanelReservasMpMvp();
  }

  function cerrarFormRecursoResMpMvp() {
    ecoState.resFormRecursoAbierto = false;
    ecoState.resEditingRecurso = null;
    renderPanelReservasMpMvp();
  }

  async function guardarRecursoResMpMvp(ev) {
    ev.preventDefault();
    const isEdit = Boolean(ecoState.resEditingRecurso && ecoState.resEditingRecurso.id);
    const dias = [];
    document.querySelectorAll('input[name="chkMpMvpResDia"]:checked').forEach((el) => {
      dias.push(Number(el.value));
    });
    const capRaw = (document.getElementById('inpMpMvpRecCap')?.value || '').trim();
    const tipoVal = document.getElementById('selMpMvpRecTipo')?.value || 'SERVICIO';
    const franjasTxt = (document.getElementById('inpMpMvpRecFranjas')?.value || '').trim();
    let franjasParsed = null;
    if (tipoVal === 'SALON' && franjasTxt) {
      const lineas = franjasTxt.split('\n').map((l) => l.trim()).filter(Boolean);
      const arr = [];
      lineas.forEach((linea, idx) => {
        const parts = linea.split('|').map((s) => s.trim());
        if (parts.length >= 3) {
          arr.push({
            id: `franja_${idx + 1}_${parts[1]}_${parts[2]}`,
            label: parts[0],
            hora_inicio: parts[1],
            hora_fin: parts[2],
            inicio: parts[1],
            fin: parts[2],
          });
        }
      });
      if (arr.length > 0) franjasParsed = arr;
    }
    const payload = {
      tipo: tipoVal,
      nombre: (document.getElementById('inpMpMvpRecNombre')?.value || '').trim(),
      subtitulo: (document.getElementById('inpMpMvpRecSub')?.value || '').trim(),
      descripcion: (document.getElementById('inpMpMvpRecDesc')?.value || '').trim(),
      ubicacion: (document.getElementById('inpMpMvpRecUbic')?.value || '').trim(),
      capacidad: capRaw ? Number(capRaw) : null,
      color_hex: document.getElementById('inpMpMvpRecColor')?.value || '#135596',
      duracion_slot_min: Number(document.getElementById('inpMpMvpRecDur')?.value || 30),
      hora_inicio: document.getElementById('inpMpMvpRecHIni')?.value || '08:30',
      hora_fin: document.getElementById('inpMpMvpRecHFin')?.value || '18:00',
      dias_semana: dias.length > 0 ? dias : [1, 2, 3, 4, 5],
      precio_base: Number(document.getElementById('inpMpMvpRecPrecio')?.value || 0),
      activo: Boolean(document.getElementById('chkMpMvpRecActivo')?.checked),
      orden: Number(document.getElementById('inpMpMvpRecOrden')?.value || 10),
    };
    if (franjasParsed) {
      payload.franjas_salon_json = franjasParsed;
    }
    try {
      if (isEdit) {
        await apiEco(`/admin/reservas/recursos/${encodeURIComponent(ecoState.resEditingRecurso.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiEco('/admin/reservas/recursos', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      ecoState.resFormRecursoAbierto = false;
      ecoState.resEditingRecurso = null;
      toast(isEdit ? '✅ Servicio/Salón actualizado.' : '✅ Servicio/Salón creado.');
      await cargarReservasMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function crearPrestacionResMpMvp(ev) {
    ev.preventDefault();
    const payload = {
      recurso_id: document.getElementById('selMpMvpPrestRec')?.value || '',
      nombre: (document.getElementById('inpMpMvpPrestNom')?.value || '').trim(),
      descripcion: (document.getElementById('inpMpMvpPrestDesc')?.value || '').trim(),
      duracion_min: Number(document.getElementById('inpMpMvpPrestDur')?.value || 30),
      precio: Number(document.getElementById('inpMpMvpPrestPrecio')?.value || 0),
      es_adicional: Boolean(document.getElementById('chkMpMvpPrestAdic')?.checked),
    };
    if (!payload.recurso_id || !payload.nombre) {
      toast('⚠️ Seleccioná recurso y nombre del tratamiento o adicional.');
      return;
    }
    try {
      await apiEco('/admin/reservas/prestaciones', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast('✅ Tratamiento / Servicio adicional agregado.');
      await cargarReservasMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function eliminarPrestacionResMpMvp(prestId) {
    if (!global.confirm('¿Eliminar esta prestación o servicio adicional?')) return;
    try {
      await apiEco(`/admin/reservas/prestaciones/${encodeURIComponent(prestId)}`, { method: 'DELETE' });
      toast('🗑️ Eliminado.');
      await cargarReservasMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function crearProfesionalResMpMvp(ev) {
    ev.preventDefault();
    const payload = {
      recurso_id: document.getElementById('selMpMvpProfRec')?.value || '',
      nombre: (document.getElementById('inpMpMvpProfNom')?.value || '').trim(),
      especialidad: (document.getElementById('inpMpMvpProfEsp')?.value || '').trim(),
      matricula: (document.getElementById('inpMpMvpProfMat')?.value || '').trim(),
      hora_inicio: document.getElementById('inpMpMvpProfHIni')?.value || '08:30',
      hora_fin: document.getElementById('inpMpMvpProfHFin')?.value || '18:00',
    };
    if (!payload.recurso_id || !payload.nombre) {
      toast('⚠️ Completá el servicio y nombre del profesional.');
      return;
    }
    try {
      await apiEco('/admin/reservas/profesionales', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast('✅ Profesional agregado.');
      await cargarReservasMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function eliminarProfesionalResMpMvp(profId) {
    if (!global.confirm('¿Eliminar este profesional?')) return;
    try {
      await apiEco(`/admin/reservas/profesionales/${encodeURIComponent(profId)}`, { method: 'DELETE' });
      toast('🗑️ Profesional eliminado.');
      await cargarReservasMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function crearBloqueoResMpMvp(ev) {
    ev.preventDefault();
    const payload = {
      recurso_id: document.getElementById('selMpMvpBloqRec')?.value || null,
      profesional_id: document.getElementById('selMpMvpBloqProf')?.value || null,
      fecha: document.getElementById('inpMpMvpBloqFecha')?.value || '',
      hora_desde: document.getElementById('inpMpMvpBloqHIni')?.value || null,
      hora_hasta: document.getElementById('inpMpMvpBloqHFin')?.value || null,
      motivo: (document.getElementById('inpMpMvpBloqMotivo')?.value || '').trim() || 'Bloqueado por la Mutual',
    };
    if (!payload.fecha) {
      toast('⚠️ Elegí la fecha del bloqueo.');
      return;
    }
    try {
      await apiEco('/admin/reservas/bloqueos', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast('✅ Bloqueo de agenda registrado.');
      await cargarReservasMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  async function eliminarBloqueoResMpMvp(bloqId) {
    try {
      await apiEco(`/admin/reservas/bloqueos/${encodeURIComponent(bloqId)}`, { method: 'DELETE' });
      toast('🗑️ Bloqueo eliminado.');
      await cargarReservasMpMvp();
    } catch (err) {
      toast(`⚠️ ${err.message}`);
    }
  }

  function renderPanelReservasMpMvp() {
    const panel = document.getElementById('mpMvpPanel_reservas');
    if (!panel) return;
    const isAdmin = esAdminEco();

    if (ecoState.resMigracionPendiente) {
      panel.innerHTML = `
        <div class="mpmvp-card" style="padding:1.5rem;text-align:center;">
          <h4 style="margin:0 0 0.5rem;color:#0f2744;">📅 Módulo de Reservas listo para activar</h4>
          <p style="font-size:0.84rem;color:#475569;max-width:560px;margin:0 auto;">
            Ejecutá el archivo SQL <code>supabase_mp_mvp_ecosistema_completo.sql</code> en Supabase SQL Editor para crear las tablas de Servicios (Odontología, Centro de Estética) y Salones de Eventos (Salón Blanco, Salón Amarillo).
          </p>
        </div>
      `;
      return;
    }

    const k = ecoState.resKpis || { pendientes: 0, confirmadas: 0, servicios: 0, salones: 0 };
    const cfg = ecoState.resConfig || { recursos: [], prestaciones: [], profesionales: [], bloqueos: [] };

    const subBar = `
      <div style="display:flex;gap:0.45rem;flex-wrap:wrap;margin-bottom:0.85rem;">
        <button type="button" class="${ecoState.resSubtab === 'agenda' ? 'mp-btn mp-btn-primary' : 'mpmvp-btn-ghost'}" onclick="window.cambiarReservasSubtabMpMvp('agenda')">📅 Agenda y Turnos (${esc(ecoState.resLista.length)})</button>
        ${isAdmin ? `<button type="button" class="${ecoState.resSubtab === 'recursos' ? 'mp-btn mp-btn-primary' : 'mpmvp-btn-ghost'}" onclick="window.cambiarReservasSubtabMpMvp('recursos')">🏛️ Servicios y Salones (${esc(cfg.recursos.length)})</button>` : ''}
        <button type="button" class="${ecoState.resSubtab === 'profesionales' ? 'mp-btn mp-btn-primary' : 'mpmvp-btn-ghost'}" onclick="window.cambiarReservasSubtabMpMvp('profesionales')">👩‍⚕️ Profesionales y Bloqueos</button>
      </div>
    `;

    let bodyHtml = '';
    if (ecoState.resSubtab === 'agenda') {
      const recOpts = cfg.recursos.map((r) => `<option value="${esc(r.id)}" ${ecoState.resFiltro.recurso_id === r.id ? 'selected' : ''}>${esc(r.nombre)} (${r.tipo === 'SALON' ? 'Salón' : 'Servicio'})</option>`).join('');

      let editCard = '';
      if (ecoState.resEditando) {
        const re = ecoState.resEditando;
        const profsDelRec = cfg.profesionales.filter((p) => p.recurso_id === re.recurso_id);
        editCard = `
          <div class="mpmvp-detail-card" style="border-left-color:#135596;margin-bottom:1rem;">
            <div class="mpmvp-form-head">
              <h4>✏️ Gestionar / Reprogramar Reserva · <span class="mpmvp-mono">${esc(re.codigo_reserva)}</span> (${esc(re.asociado_nombre)})</h4>
              <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarGestionReservaMpMvp()">✖ Cerrar</button>
            </div>
            <form onsubmit="window.guardarGestionReservaMpMvp(event)" class="mpmvp-form-grid">
              <label class="mpmvp-field">
                <span>Estado *</span>
                <select id="selMpMvpResEditEst">
                  ${['PENDIENTE', 'CONFIRMADA', 'REPROGRAMADA', 'COMPLETADA', 'CANCELADA'].map((e) => `<option value="${e}" ${re.estado === e ? 'selected' : ''}>${e}</option>`).join('')}
                </select>
              </label>
              <label class="mpmvp-field">
                <span>Fecha *</span>
                <input type="date" id="inpMpMvpResEditFecha" value="${esc((re.fecha || '').slice(0, 10))}" required />
              </label>
              <label class="mpmvp-field">
                <span>Hora Inicio *</span>
                <input type="time" id="inpMpMvpResEditHIni" value="${esc((re.hora_inicio || '').slice(0, 5))}" required />
              </label>
              <label class="mpmvp-field">
                <span>Hora Fin</span>
                <input type="time" id="inpMpMvpResEditHFin" value="${esc((re.hora_fin || '').slice(0, 5))}" />
              </label>
              ${profsDelRec.length > 0 ? `
                <label class="mpmvp-field">
                  <span>Profesional asignado</span>
                  <select id="selMpMvpResEditProf">
                    <option value="">Sin profesional específico</option>
                    ${profsDelRec.map((p) => `<option value="${esc(p.id)}" ${re.profesional_id === p.id ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}
                  </select>
                </label>
              ` : ''}
              <label class="mpmvp-field">
                <span>Notas de la Mutual (visibles para el asociado)</span>
                <input type="text" id="inpMpMvpResEditNotas" value="${esc(re.notas_mutual || '')}" placeholder="Ej: Traer estudios previos / Confirmar seña..." />
              </label>
              <label class="mpmvp-field">
                <span>Motivo de reprogramación / cancelación</span>
                <input type="text" id="inpMpMvpResEditMotivo" value="${esc(re.motivo_cambio || '')}" placeholder="Opcional" />
              </label>
              <label class="mpmvp-check-pill" style="grid-column:1/-1;align-self:center;">
                <input type="checkbox" id="chkMpMvpResEditNotif" checked />
                📲 Notificar automáticamente al asociado por WhatsApp, Email y Notificación Push
              </label>
              <div class="mpmvp-form-actions">
                <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarGestionReservaMpMvp()">Cancelar</button>
                <button type="submit" class="mp-btn mp-btn-primary">💾 Guardar Cambios y Notificar</button>
              </div>
            </form>
          </div>
        `;
      }

      const rows = ecoState.resLista.length === 0
        ? `<tr><td colspan="6" class="mpmvp-empty-cell">No hay reservas con el filtro actual.</td></tr>`
        : ecoState.resLista.map((r) => {
            const estCls = r.estado === 'CONFIRMADA' || r.estado === 'COMPLETADA'
              ? 'mpmvp-badge--ok'
              : (r.estado === 'CANCELADA' ? 'mpmvp-badge--danger' : (r.estado === 'REPROGRAMADA' ? 'mpmvp-badge--indigo' : 'mpmvp-badge--warn'));
            const adics = Array.isArray(r.adicionales) && r.adicionales.length > 0
              ? `<div class="mpmvp-cell-sub">Adicionales: ${esc(r.adicionales.map((x) => x.nombre).join(', '))}</div>`
              : '';
            const hrs = typeof r.horas_restantes === 'number' ? r.horas_restantes : null;
            const proxBadge = hrs !== null && hrs >= 0 && hrs <= 48 && r.estado !== 'CANCELADA' && r.estado !== 'COMPLETADA'
              ? `<span class="mpmvp-badge mpmvp-badge--warn" style="margin-top:4px;display:inline-block;">⏰ ${hrs < 24 ? `En ${Math.max(1, Math.round(hrs))} hs` : 'Mañana'}</span>`
              : '';
            return `
              <tr>
                <td>
                  <div class="mpmvp-cell-main mpmvp-mono">${esc(r.codigo_reserva)}</div>
                  <span class="mpmvp-badge ${r.tipo === 'SALON' ? 'mpmvp-badge--indigo' : 'mpmvp-badge--info'}">${r.tipo === 'SALON' ? '🏛️ Salón' : '🩺 Servicio'}</span>
                  ${proxBadge}
                </td>
                <td>
                  <div class="mpmvp-cell-main">${esc(r.asociado_nombre)}</div>
                  <div class="mpmvp-cell-sub">DNI ${esc(r.asociado_dni)}${r.asociado_telefono ? ` · 📱 ${esc(r.asociado_telefono)}` : ''}</div>
                </td>
                <td>
                  <div class="mpmvp-cell-main">${esc(r.recurso_nombre)}</div>
                  <div class="mpmvp-cell-sub">
                    ${r.prestacion_nombre ? esc(r.prestacion_nombre) : ''}
                    ${r.profesional_nombre ? ` · ${esc(r.profesional_nombre)}` : ''}
                    ${r.cantidad_personas ? ` · 👥 ${esc(r.cantidad_personas)} pers.` : ''}
                  </div>
                  ${adics}
                  ${r.notas_asociado ? `<div class="mpmvp-cell-sub" style="color:#0f2744;">💬 "${esc(r.notas_asociado)}"</div>` : ''}
                </td>
                <td>
                  <div class="mpmvp-cell-main mpmvp-mono">${esc(r.fecha_ar || r.fecha)}</div>
                  <div class="mpmvp-cell-sub mpmvp-mono">${esc(r.franja_label || `${r.hora_inicio}${r.hora_fin ? ` a ${r.hora_fin}` : ''} hs`)}</div>
                  ${Number(r.monto_estimado || 0) > 0 ? `<div class="mpmvp-cell-sub"><strong>${esc(fmtArs(r.monto_estimado))}</strong></div>` : ''}
                </td>
                <td>
                  <span class="mpmvp-badge ${estCls}">${esc(r.estado)}</span>
                  <div style="display:flex;gap:4px;margin-top:4px;flex-wrap:wrap;font-size:10.5px;">
                    ${r.notif_whatsapp_enviada ? '<span class="mpmvp-badge mpmvp-badge--ok" title="WhatsApp enviado">WA ✓</span>' : ''}
                    ${r.notif_email_enviada ? '<span class="mpmvp-badge mpmvp-badge--info" title="Email enviado">Email ✓</span>' : ''}
                    ${r.notif_push_enviada ? '<span class="mpmvp-badge mpmvp-badge--indigo" title="Push enviada">Push ✓</span>' : ''}
                    ${r.recordatorio_enviado ? '<span class="mpmvp-badge mpmvp-badge--ok" title="Recordatorio de turno enviado">🔔 Recordado</span>' : ''}
                  </div>
                </td>
                <td class="mpmvp-actions-cell">
                  <div class="mpmvp-action-group">
                    ${r.estado === 'PENDIENTE' ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--ok" onclick="window.accionRapidaReservaMpMvp('${esc(r.id)}', 'CONFIRMADA')">✅ Confirmar</button>` : ''}
                    ${(r.estado === 'PENDIENTE' || r.estado === 'CONFIRMADA' || r.estado === 'REPROGRAMADA') ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.enviarRecordatorioReservaMpMvp('${esc(r.id)}')" title="Enviar recordatorio por Push, WhatsApp y Email">🔔 Recordar</button>` : ''}
                    <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.abrirGestionReservaMpMvp('${esc(r.id)}')">✏️ Modificar</button>
                    ${r.estado !== 'CANCELADA' && r.estado !== 'COMPLETADA' ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.accionRapidaReservaMpMvp('${esc(r.id)}', 'CANCELADA')">⛔ Cancelar</button>` : ''}
                  </div>
                </td>
              </tr>
            `;
          }).join('');

      bodyHtml = `
        ${editCard}
        <div class="mpmvp-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:0.6rem;flex-wrap:wrap;padding:0.75rem 1rem;border-bottom:1px solid #e6e1d8;background:#faf8f5;">
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;align-items:center;">
              <span style="font-size:0.75rem;font-weight:800;color:#64748b;margin-right:4px;">Filtros rápidos:</span>
              <button type="button" class="mpmvp-btn-sm" onclick="window.filtroRapidoReservasMpMvp('todos')">Todos</button>
              <button type="button" class="mpmvp-btn-sm" onclick="window.filtroRapidoReservasMpMvp('hoy')">📅 Hoy</button>
              <button type="button" class="mpmvp-btn-sm" onclick="window.filtroRapidoReservasMpMvp('pendientes')">⏳ Pendientes (${esc(k.pendientes || 0)})</button>
              <button type="button" class="mpmvp-btn-sm" onclick="window.filtroRapidoReservasMpMvp('salones')">🏛️ Salones</button>
              <button type="button" class="mpmvp-btn-sm" onclick="window.filtroRapidoReservasMpMvp('servicios')">🩺 Estética / Odontología</button>
            </div>
            <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
              <button type="button" class="mp-btn mp-btn-primary" ${ecoState.resEnviandoRecordatorios ? 'disabled' : ''} onclick="window.enviarRecordatoriosProximosMpMvp(24)" title="Envía recordatorio Push + WhatsApp + Email a todos los turnos de las próximas 24 horas">
                🔔 ${ecoState.resEnviandoRecordatorios ? 'Enviando...' : 'Recordar próximos 24h'}
              </button>
              <button type="button" class="mpmvp-btn-ghost" ${ecoState.resEnviandoRecordatorios ? 'disabled' : ''} onclick="window.enviarRecordatoriosProximosMpMvp(48)" title="Envía recordatorio Push + WhatsApp + Email a los próximos 48 horas">
                🔔 48h
              </button>
            </div>
          </div>
          <div class="mpmvp-toolbar">
            <div class="mpmvp-filters">
              <select id="selMpMvpResTipo" onchange="window.aplicarFiltrosReservasMpMvp()">
                <option value="">Todos los tipos</option>
                <option value="SERVICIO" ${ecoState.resFiltro.tipo === 'SERVICIO' ? 'selected' : ''}>🩺 Servicios (Turnos)</option>
                <option value="SALON" ${ecoState.resFiltro.tipo === 'SALON' ? 'selected' : ''}>🏛️ Salones de Eventos</option>
              </select>
              <select id="selMpMvpResRecurso" onchange="window.aplicarFiltrosReservasMpMvp()">
                <option value="">Todos los servicios / salones</option>
                ${recOpts}
              </select>
              <select id="selMpMvpResEstado" onchange="window.aplicarFiltrosReservasMpMvp()">
                <option value="">Todos los estados</option>
                ${['PENDIENTE', 'CONFIRMADA', 'REPROGRAMADA', 'COMPLETADA', 'CANCELADA'].map((e) => `<option value="${e}" ${ecoState.resFiltro.estado === e ? 'selected' : ''}>${e}</option>`).join('')}
              </select>
              <input type="date" id="inpMpMvpResFecha" value="${esc(ecoState.resFiltro.fecha)}" onchange="window.aplicarFiltrosReservasMpMvp()" />
              <input type="text" id="inpMpMvpResQ" value="${esc(ecoState.resFiltro.q)}" placeholder="Código, DNI, asociado..." onkeydown="if(event.key==='Enter'){window.aplicarFiltrosReservasMpMvp();}" />
              <button type="button" class="mpmvp-btn-ghost" onclick="window.aplicarFiltrosReservasMpMvp()">🔍 Filtrar</button>
            </div>
            <div class="mpmvp-toolbar-actions">
              <button type="button" class="mpmvp-btn-ghost" onclick="window.cargarReservasMpMvp()">🔄 Actualizar</button>
            </div>
          </div>
          <div class="mpmvp-table-wrap">
            <table class="mpmvp-table">
              <thead>
                <tr>
                  <th>Código / Tipo</th>
                  <th>Asociado</th>
                  <th>Servicio / Salón / Detalle</th>
                  <th>Fecha y Horario</th>
                  <th>Estado / Notif.</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </div>
      `;
    } else if (ecoState.resSubtab === 'recursos' && isAdmin) {
      const rEdit = ecoState.resEditingRecurso || {};
      const diasSel = Array.isArray(rEdit.dias_semana) ? rEdit.dias_semana : [1, 2, 3, 4, 5];
      const diasLabels = [[1, 'Lun'], [2, 'Mar'], [3, 'Mié'], [4, 'Jue'], [5, 'Vie'], [6, 'Sáb'], [0, 'Dom']];
      const franjasSalonStr = Array.isArray(rEdit.franjas_salon_json) && rEdit.franjas_salon_json.length > 0
        ? rEdit.franjas_salon_json.map((f) => `${f.label || 'Turno'} | ${f.hora_inicio || f.inicio || '11:00'} | ${f.hora_fin || f.fin || '17:00'}`).join('\n')
        : 'Mediodía (11:00 a 17:00) | 11:00 | 17:00\nNoche (19:00 a 03:00) | 19:00 | 03:00\nJornada Completa | 10:00 | 23:00';

      const formRec = ecoState.resFormRecursoAbierto ? `
        <div class="mpmvp-form-card" style="margin-bottom:1rem;">
          <div class="mpmvp-form-head">
            <h4>${rEdit.id ? `✏️ Editar: ${esc(rEdit.nombre)}` : '➕ Nuevo Servicio o Salón de Eventos'}</h4>
            <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarFormRecursoResMpMvp()">✖ Cerrar</button>
          </div>
          <form onsubmit="window.guardarRecursoResMpMvp(event)" class="mpmvp-form-grid">
            <label class="mpmvp-field">
              <span>Tipo *</span>
              <select id="selMpMvpRecTipo">
                <option value="SERVICIO" ${(rEdit.tipo || 'SERVICIO') === 'SERVICIO' ? 'selected' : ''}>🩺 Servicio / Consultorio (Turnos)</option>
                <option value="SALON" ${rEdit.tipo === 'SALON' ? 'selected' : ''}>🏛️ Salón de Eventos</option>
              </select>
            </label>
            <label class="mpmvp-field">
              <span>Nombre *</span>
              <input type="text" id="inpMpMvpRecNombre" required value="${esc(rEdit.nombre || '')}" placeholder="Ej: Odontología / Salón Blanco" />
            </label>
            <label class="mpmvp-field">
              <span>Subtítulo breve</span>
              <input type="text" id="inpMpMvpRecSub" value="${esc(rEdit.subtitulo || '')}" placeholder="Ej: Consultorios propios AMMER" />
            </label>
            <label class="mpmvp-field">
              <span>Ubicación</span>
              <input type="text" id="inpMpMvpRecUbic" value="${esc(rEdit.ubicacion || '')}" placeholder="Ej: Sede Social · Paraná" />
            </label>
            <label class="mpmvp-field">
              <span>Capacidad (Salones)</span>
              <input type="number" id="inpMpMvpRecCap" min="1" value="${esc(rEdit.capacidad ?? '')}" placeholder="Ej: 120" />
            </label>
            <label class="mpmvp-field">
              <span>Precio base ($)</span>
              <input type="number" step="0.01" min="0" id="inpMpMvpRecPrecio" value="${esc(rEdit.precio_base ?? 0)}" />
            </label>
            <label class="mpmvp-field">
              <span>Hora inicio</span>
              <input type="time" id="inpMpMvpRecHIni" value="${esc((rEdit.hora_inicio || '08:30').slice(0, 5))}" />
            </label>
            <label class="mpmvp-field">
              <span>Hora fin</span>
              <input type="time" id="inpMpMvpRecHFin" value="${esc((rEdit.hora_fin || '18:00').slice(0, 5))}" />
            </label>
            <label class="mpmvp-field">
              <span>Duración turno (min)</span>
              <input type="number" min="10" max="720" id="inpMpMvpRecDur" value="${esc(rEdit.duracion_slot_min ?? 30)}" />
            </label>
            <label class="mpmvp-field">
              <span>Color institucional</span>
              <input type="color" id="inpMpMvpRecColor" value="${esc(rEdit.color_hex || '#135596')}" style="height:38px;" />
            </label>
            <label class="mpmvp-field">
              <span>Orden</span>
              <input type="number" id="inpMpMvpRecOrden" value="${esc(rEdit.orden ?? 10)}" />
            </label>
            <label class="mpmvp-field" style="grid-column:1/-1;">
              <span>Descripción</span>
              <input type="text" id="inpMpMvpRecDesc" value="${esc(rEdit.descripcion || '')}" placeholder="Descripción detallada visible en la App..." />
            </label>
            <label class="mpmvp-field" style="grid-column:1/-1;">
              <span>Franjas horarias de Salón (1 por línea: Etiqueta | HH:MM | HH:MM — solo aplica si es Salón)</span>
              <textarea id="inpMpMvpRecFranjas" rows="3" style="font-family:monospace;font-size:0.78rem;">${esc(franjasSalonStr)}</textarea>
            </label>
            <div class="mpmvp-field" style="grid-column:1/-1;">
              <span>Días habilitados</span>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
                ${diasLabels.map(([num, lbl]) => `
                  <label class="mpmvp-check-pill">
                    <input type="checkbox" name="chkMpMvpResDia" value="${num}" ${diasSel.includes(num) ? 'checked' : ''} /> ${lbl}
                  </label>
                `).join('')}
              </div>
            </div>
            <label class="mpmvp-check-pill">
              <input type="checkbox" id="chkMpMvpRecActivo" ${rEdit.activo !== false ? 'checked' : ''} /> Activo y visible en App
            </label>
            <div class="mpmvp-form-actions">
              <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarFormRecursoResMpMvp()">Cancelar</button>
              <button type="submit" class="mp-btn mp-btn-primary">💾 Guardar</button>
            </div>
          </form>
        </div>
      ` : '';

      // Panel Estudio: Galería Multi-Foto (Drag & Drop), Amenidades y Normas
      let galeriaPanel = '';
      if (ecoState.resGaleriaRecursoId) {
        const recGal = cfg.recursos.find((x) => x.id === ecoState.resGaleriaRecursoId);
        if (recGal) {
          const fotosGal = Array.isArray(recGal.fotos) ? recGal.fotos : [];
          const amenidadesStr = Array.isArray(recGal.amenidades) ? recGal.amenidades.join(', ') : '';
          const restantes = Math.max(0, 12 - fotosGal.length);
          galeriaPanel = `
            <div class="mpmvp-detail-card" style="border-left-color:${esc(recGal.color_hex || '#065F46')};margin-bottom:1rem;">
              <div class="mpmvp-form-head">
                <h4>📷 Galería de Fotos, Amenidades y Normas · ${esc(recGal.nombre)} (${fotosGal.length}/12 fotos)</h4>
                <button type="button" class="mpmvp-btn-ghost" onclick="window.cerrarGaleriaRecursoResMpMvp()">✖ Cerrar</button>
              </div>

              <div style="margin-bottom:1.1rem;">
                ${fotosGal.length === 0 ? `
                  <div style="padding:1rem;border:1px dashed #cbd5e1;border-radius:12px;background:#faf8f5;text-align:center;color:#64748b;font-size:0.84rem;">
                    Todavía no cargaste fotos para <strong>${esc(recGal.nombre)}</strong>. Arrastrá varias fotos juntas en el recuadro de abajo para armar la galería deslizable en la App.
                  </div>
                ` : `
                  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px;">
                    ${fotosGal.map((f) => `
                      <div style="background:#fff;border:1px solid #e2ddd3;border-radius:14px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 2px 8px rgba(15,39,68,0.05);">
                        <div style="height:118px;background:#0f2744;overflow:hidden;">
                          <img src="${esc(resolveFotoUrl(f.url))}" alt="${esc(f.caption || recGal.nombre)}" style="width:100%;height:100%;object-fit:cover;display:block;" />
                        </div>
                        <div style="padding:8px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                          <span style="font-size:0.76rem;font-weight:600;color:#334155;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(f.caption || '')}">${esc(f.caption || 'Sin epígrafe')}</span>
                          <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.eliminarFotoRecursoResMpMvp('${esc(recGal.id)}', '${esc(f.id)}')" title="Eliminar foto">🗑️</button>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                `}
              </div>

              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px;margin-bottom:1.1rem;">
                <!-- Zona Drag & Drop Multi-Foto -->
                <form onsubmit="window.subirFotoRecursoResMpMvp(event, '${esc(recGal.id)}')" style="background:#fff;border:1px solid #e2ddd3;border-radius:14px;padding:1rem;display:flex;flex-direction:column;gap:0.75rem;">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <strong style="font-size:0.86rem;color:#0f2744;">📤 Subir varias fotos (Arrastrar y Soltar)</strong>
                    <span class="mpmvp-badge mpmvp-badge--info">${restantes} disponibles</span>
                  </div>

                  <div
                    id="mpMvpResDropzone"
                    ondragover="window.onDragOverFotosResMpMvp(event)"
                    ondragenter="window.onDragOverFotosResMpMvp(event)"
                    ondragleave="window.onDragLeaveFotosResMpMvp(event)"
                    ondrop="window.onDropFotosResMpMvp(event, '${esc(recGal.id)}')"
                    onclick="document.getElementById('inpMpMvpRecFotoFile')?.click()"
                    style="border:2px dashed #cbd5e1;border-radius:14px;background:#faf8f5;padding:1.35rem 1rem;text-align:center;cursor:pointer;transition:all 0.2s ease;display:flex;flex-direction:column;align-items:center;gap:6px;"
                  >
                    <div style="font-size:1.75rem;line-height:1;">🖼️</div>
                    <div data-dz-status style="font-size:0.84rem;font-weight:800;color:#0f2744;">
                      ${ecoState.resSubiendoFotos ? '⏳ Subiendo imágenes...' : 'Arrastrá y soltá varias fotos acá'}
                    </div>
                    <div style="font-size:0.75rem;color:#64748b;">
                      o hacé clic para elegir múltiples archivos (JPG, PNG o WEBP · hasta 8 MB c/u)
                    </div>
                    <input
                      type="file"
                      id="inpMpMvpRecFotoFile"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      style="display:none;"
                      onchange="window.onSelectFotosResMpMvp(this, '${esc(recGal.id)}')"
                    />
                  </div>

                  <label class="mpmvp-field">
                    <span>Epígrafe opcional (se aplica a las fotos que arrastres o selecciones)</span>
                    <input type="text" id="inpMpMvpRecFotoCaption" placeholder="Ej: Vista principal, Parrillero, Gabinete..." />
                  </label>

                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="mp-btn mp-btn-primary" ${ecoState.resSubiendoFotos ? 'disabled' : ''} onclick="document.getElementById('inpMpMvpRecFotoFile')?.click()">
                      📷 Seleccionar Fotos
                    </button>
                  </div>
                </form>

                <!-- Agregar Foto desde URL externa -->
                <form onsubmit="window.agregarFotoUrlRecursoResMpMvp(event, '${esc(recGal.id)}')" style="background:#fff;border:1px solid #e2ddd3;border-radius:14px;padding:1rem;display:flex;flex-direction:column;justify-content:space-between;gap:0.75rem;">
                  <div style="display:flex;flex-direction:column;gap:0.75rem;">
                    <strong style="font-size:0.86rem;color:#0f2744;">🔗 Agregar foto desde enlace externo (URL)</strong>
                    <label class="mpmvp-field">
                      <span>Enlace directo de la imagen (https://...) *</span>
                      <input type="url" id="inpMpMvpRecFotoUrl" placeholder="https://..." required />
                    </label>
                    <label class="mpmvp-field">
                      <span>Epígrafe opcional</span>
                      <input type="text" id="inpMpMvpRecFotoUrlCap" placeholder="Ej: Fachada del salón, Sector mesas..." />
                    </label>
                  </div>
                  <div style="display:flex;gap:8px;">
                    <button type="submit" class="mp-btn mp-btn-primary">➕ Agregar por URL</button>
                  </div>
                </form>
              </div>

              <form onsubmit="window.guardarExtrasRecursoResMpMvp(event, '${esc(recGal.id)}')" class="mpmvp-form-grid" style="border-top:1px solid #e5dfd3;padding-top:0.95rem;">
                <label class="mpmvp-field" style="grid-column:1/-1;">
                  <span>✨ Amenidades / Destacados (separados por coma — se muestran como chips en la App)</span>
                  <input type="text" id="inpMpMvpRecAmenidades" value="${esc(amenidadesStr)}" placeholder="Ej: Climatización frío/calor, Cocina equipada, Parrillero, Estacionamiento, Mesas y sillas, Wi-Fi" />
                </label>
                <label class="mpmvp-field" style="grid-column:1/-1;">
                  <span>📋 Normas e indicaciones para el asociado (visibles antes de confirmar)</span>
                  <textarea id="inpMpMvpRecNormas" rows="2" placeholder="Ej: Retiro de llaves 24 hs antes en sede. Uso exclusivo para asociados al día con cuota social.">${esc(recGal.normas || '')}</textarea>
                </label>
                <div class="mpmvp-form-actions">
                  <button type="submit" class="mp-btn mp-btn-primary">💾 Guardar Amenidades y Normas</button>
                </div>
              </form>
            </div>
          `;
        }
      }

      const recRows = cfg.recursos.map((r) => {
        const prests = cfg.prestaciones.filter((p) => p.recurso_id === r.id);
        const fotos = Array.isArray(r.fotos) ? r.fotos : [];
        const ams = Array.isArray(r.amenidades) ? r.amenidades : [];
        const firstThumb = fotos[0]?.url ? resolveFotoUrl(fotos[0].url) : '';
        return `
          <tr>
            <td>
              <div style="display:flex;align-items:center;gap:10px;">
                ${firstThumb
                  ? `<img src="${esc(firstThumb)}" alt="${esc(r.nombre)}" style="width:48px;height:38px;border-radius:8px;object-fit:cover;border:1px solid #e2ddd3;flex-shrink:0;" />`
                  : `<span style="width:14px;height:14px;border-radius:999px;background:${esc(r.color_hex || '#135596')};display:inline-block;flex-shrink:0;"></span>`
                }
                <div>
                  <div class="mpmvp-cell-main">${esc(r.nombre)}</div>
                  <div class="mpmvp-cell-sub">${esc(r.ubicacion || r.subtitulo || '')}</div>
                  <div style="display:flex;gap:4px;margin-top:3px;flex-wrap:wrap;">
                    <span class="mpmvp-badge ${fotos.length > 0 ? 'mpmvp-badge--ok' : 'mpmvp-badge--neutral'}">📷 ${fotos.length} foto${fotos.length === 1 ? '' : 's'}</span>
                    ${ams.length > 0 ? `<span class="mpmvp-badge mpmvp-badge--info">✨ ${ams.length} amenidad${ams.length === 1 ? '' : 'es'}</span>` : ''}
                  </div>
                </div>
              </div>
            </td>
            <td><span class="mpmvp-badge ${r.tipo === 'SALON' ? 'mpmvp-badge--indigo' : 'mpmvp-badge--info'}">${r.tipo === 'SALON' ? 'Salón' : 'Servicio'}</span></td>
            <td>
              <div class="mpmvp-cell-main">${r.tipo === 'SALON' ? (r.capacidad ? `👥 Hasta ${esc(r.capacidad)} pers.` : 'Sin tope') : `${esc(r.hora_inicio)} a ${esc(r.hora_fin)} (${esc(r.duracion_slot_min)}m)`}</div>
              <div class="mpmvp-cell-sub">Base: ${esc(fmtArs(r.precio_base || 0))}</div>
            </td>
            <td>
              ${prests.length === 0 ? '<span class="mpmvp-cell-sub">Sin ítems</span>' : prests.map((p) => `
                <span class="mpmvp-badge mpmvp-badge--neutral" style="margin:2px;">
                  ${esc(p.nombre)}${Number(p.precio || 0) > 0 ? ` (${esc(fmtArs(p.precio))})` : ''}
                  <button type="button" style="border:none;background:transparent;cursor:pointer;margin-left:4px;color:#b91c1c;font-weight:800;" onclick="window.eliminarPrestacionResMpMvp('${esc(p.id)}')" title="Eliminar">×</button>
                </span>
              `).join('')}
            </td>
            <td><span class="mpmvp-badge ${r.activo ? 'mpmvp-badge--ok' : 'mpmvp-badge--danger'}">${r.activo ? 'ACTIVO' : 'INACTIVO'}</span></td>
            <td class="mpmvp-actions-cell">
              <div class="mpmvp-action-group">
                <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--info" onclick="window.abrirGaleriaRecursoResMpMvp('${esc(r.id)}')">📷 Fotos y Detalles</button>
                <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.abrirFormRecursoResMpMvp('${esc(r.id)}')">✏️ Editar</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');

      bodyHtml = `
        ${galeriaPanel}
        ${formRec}
        <div class="mpmvp-card" style="margin-bottom:1rem;">
          <div class="mpmvp-toolbar">
            <h4 style="margin:0;color:#0f2744;">🏛️ Catálogo de Servicios y Salones de Eventos</h4>
            <button type="button" class="mp-btn mp-btn-primary" onclick="window.abrirFormRecursoResMpMvp('')">➕ Nuevo Servicio / Salón</button>
          </div>
          <div class="mpmvp-table-wrap">
            <table class="mpmvp-table">
              <thead>
                <tr>
                  <th>Nombre / Galería</th>
                  <th>Tipo</th>
                  <th>Capacidad / Horario</th>
                  <th>Tratamientos / Servicios Adicionales</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>${recRows}</tbody>
            </table>
          </div>
        </div>

        <div class="mpmvp-card">
          <h4 style="margin:0 0 0.7rem;color:#0f2744;">➕ Agregar Tratamiento o Servicio Adicional</h4>
          <form onsubmit="window.crearPrestacionResMpMvp(event)" class="mpmvp-form-grid">
            <label class="mpmvp-field">
              <span>Servicio o Salón *</span>
              <select id="selMpMvpPrestRec" required>
                <option value="">Seleccioná...</option>
                ${cfg.recursos.map((r) => `<option value="${esc(r.id)}">${esc(r.nombre)} (${r.tipo})</option>`).join('')}
              </select>
            </label>
            <label class="mpmvp-field">
              <span>Nombre *</span>
              <input type="text" id="inpMpMvpPrestNom" required placeholder="Ej: Limpieza dental / Sonido e iluminación" />
            </label>
            <label class="mpmvp-field">
              <span>Precio ($)</span>
              <input type="number" step="0.01" min="0" id="inpMpMvpPrestPrecio" value="0" />
            </label>
            <label class="mpmvp-field">
              <span>Duración (min)</span>
              <input type="number" min="0" id="inpMpMvpPrestDur" value="30" />
            </label>
            <label class="mpmvp-field">
              <span>Descripción</span>
              <input type="text" id="inpMpMvpPrestDesc" placeholder="Opcional" />
            </label>
            <label class="mpmvp-check-pill" style="align-self:end;">
              <input type="checkbox" id="chkMpMvpPrestAdic" /> Es servicio adicional (para Salones)
            </label>
            <div class="mpmvp-form-actions">
              <button type="submit" class="mp-btn mp-btn-primary">➕ Agregar</button>
            </div>
          </form>
        </div>
      `;
    } else {
      // Profesionales y Bloqueos
      const serviciosRecs = cfg.recursos.filter((r) => r.tipo === 'SERVICIO');
      const recMap = Object.fromEntries(cfg.recursos.map((r) => [r.id, r.nombre]));
      const profMap = Object.fromEntries(cfg.profesionales.map((p) => [p.id, p.nombre]));

      bodyHtml = `
        <div class="mpmvp-card" style="margin-bottom:1rem;">
          <h4 style="margin:0 0 0.7rem;color:#0f2744;">👩‍⚕️ Profesionales Disponibles por Servicio</h4>
          ${isAdmin ? `
            <form onsubmit="window.crearProfesionalResMpMvp(event)" class="mpmvp-form-grid" style="margin-bottom:0.85rem;">
              <label class="mpmvp-field">
                <span>Servicio *</span>
                <select id="selMpMvpProfRec" required>
                  <option value="">Seleccioná servicio...</option>
                  ${serviciosRecs.map((r) => `<option value="${esc(r.id)}">${esc(r.nombre)}</option>`).join('')}
                </select>
              </label>
              <label class="mpmvp-field">
                <span>Nombre y Apellido *</span>
                <input type="text" id="inpMpMvpProfNom" required placeholder="Ingresá nombre del profesional" />
              </label>
              <label class="mpmvp-field">
                <span>Especialidad</span>
                <input type="text" id="inpMpMvpProfEsp" placeholder="Ej: Odontología general / Estética facial" />
              </label>
              <label class="mpmvp-field">
                <span>Matrícula</span>
                <input type="text" id="inpMpMvpProfMat" placeholder="Ej: MP 4521" />
              </label>
              <label class="mpmvp-field">
                <span>Hora inicio</span>
                <input type="time" id="inpMpMvpProfHIni" value="08:30" />
              </label>
              <label class="mpmvp-field">
                <span>Hora fin</span>
                <input type="time" id="inpMpMvpProfHFin" value="18:00" />
              </label>
              <div class="mpmvp-form-actions">
                <button type="submit" class="mp-btn mp-btn-primary">➕ Agregar Profesional</button>
              </div>
            </form>
          ` : ''}
          <div class="mpmvp-table-wrap">
            <table class="mpmvp-table">
              <thead>
                <tr>
                  <th>Profesional</th>
                  <th>Servicio</th>
                  <th>Especialidad / Matrícula</th>
                  <th>Horario</th>
                  ${isAdmin ? '<th>Acciones</th>' : ''}
                </tr>
              </thead>
              <tbody>
                ${cfg.profesionales.length === 0
                  ? `<tr><td colspan="${isAdmin ? 5 : 4}" class="mpmvp-empty-cell">No hay profesionales cargados todavía.</td></tr>`
                  : cfg.profesionales.map((p) => `
                    <tr>
                      <td><strong>${esc(p.nombre)}</strong></td>
                      <td>${esc(recMap[p.recurso_id] || '—')}</td>
                      <td>${esc(p.especialidad || '—')}${p.matricula ? ` · ${esc(p.matricula)}` : ''}</td>
                      <td class="mpmvp-mono">${esc(p.hora_inicio || '08:30')} a ${esc(p.hora_fin || '18:00')}</td>
                      ${isAdmin ? `<td class="mpmvp-actions-cell"><button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.eliminarProfesionalResMpMvp('${esc(p.id)}')">🗑️ Quitar</button></td>` : ''}
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="mpmvp-card">
          <h4 style="margin:0 0 0.7rem;color:#0f2744;">🚫 Bloqueos de Agenda (Feriados, Licencias o Mantenimiento)</h4>
          <form onsubmit="window.crearBloqueoResMpMvp(event)" class="mpmvp-form-grid" style="margin-bottom:0.85rem;">
            <label class="mpmvp-field">
              <span>Servicio / Salón (vacío = todos)</span>
              <select id="selMpMvpBloqRec">
                <option value="">Todos los servicios y salones</option>
                ${cfg.recursos.map((r) => `<option value="${esc(r.id)}">${esc(r.nombre)}</option>`).join('')}
              </select>
            </label>
            <label class="mpmvp-field">
              <span>Profesional (opcional)</span>
              <select id="selMpMvpBloqProf">
                <option value="">Todo el recurso</option>
                ${cfg.profesionales.map((p) => `<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join('')}
              </select>
            </label>
            <label class="mpmvp-field">
              <span>Fecha *</span>
              <input type="date" id="inpMpMvpBloqFecha" required />
            </label>
            <label class="mpmvp-field">
              <span>Desde (vacío = día completo)</span>
              <input type="time" id="inpMpMvpBloqHIni" />
            </label>
            <label class="mpmvp-field">
              <span>Hasta</span>
              <input type="time" id="inpMpMvpBloqHFin" />
            </label>
            <label class="mpmvp-field">
              <span>Motivo</span>
              <input type="text" id="inpMpMvpBloqMotivo" placeholder="Ej: Feriado nacional / Licencia" />
            </label>
            <div class="mpmvp-form-actions">
              <button type="submit" class="mp-btn mp-btn-primary">🚫 Registrar Bloqueo</button>
            </div>
          </form>
          <div class="mpmvp-table-wrap">
            <table class="mpmvp-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Alcance</th>
                  <th>Horario</th>
                  <th>Motivo</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                ${cfg.bloqueos.length === 0
                  ? `<tr><td colspan="5" class="mpmvp-empty-cell">Sin bloqueos activos.</td></tr>`
                  : cfg.bloqueos.map((b) => `
                    <tr>
                      <td class="mpmvp-mono"><strong>${esc(b.fecha)}</strong></td>
                      <td>${esc(b.recurso_id ? (recMap[b.recurso_id] || 'Recurso') : 'Todos')}${b.profesional_id ? ` · ${esc(profMap[b.profesional_id] || '')}` : ''}</td>
                      <td class="mpmvp-mono">${b.hora_desde ? `${esc(b.hora_desde)} a ${esc(b.hora_hasta || '23:59')}` : 'Día completo'}</td>
                      <td>${esc(b.motivo || '—')}</td>
                      <td class="mpmvp-actions-cell"><button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.eliminarBloqueoResMpMvp('${esc(b.id)}')">🗑️ Quitar</button></td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    panel.innerHTML = `
      <div class="mpmvp-kpi-grid" style="margin-bottom:0.85rem;">
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Reservas Pendientes</span>
          <strong class="mpmvp-kpi-val" style="color:${Number(k.pendientes || 0) > 0 ? '#b45309' : '#0f2744'};">${esc(k.pendientes || 0)}</strong>
          <span class="mpmvp-kpi-sub">Por confirmar o gestionar</span>
        </div>
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Confirmadas</span>
          <strong class="mpmvp-kpi-val" style="color:#15803d;">${esc(k.confirmadas || 0)}</strong>
          <span class="mpmvp-kpi-sub">Notificadas al asociado</span>
        </div>
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Turnos Servicios</span>
          <strong class="mpmvp-kpi-val">${esc(k.servicios || 0)}</strong>
          <span class="mpmvp-kpi-sub">Odontología, Estética, etc.</span>
        </div>
        <div class="mpmvp-kpi-card">
          <span class="mpmvp-kpi-lbl">Salones de Eventos</span>
          <strong class="mpmvp-kpi-val">${esc(k.salones || 0)}</strong>
          <span class="mpmvp-kpi-sub">Salón Blanco, Amarillo, etc.</span>
        </div>
      </div>
      ${subBar}
      ${bodyHtml}
    `;
  }

  // Exponer funciones al scope global para handlers inline del Backoffice
  global.renderBoxGestionesHijasVentaMpMvp = renderBoxGestionesHijasVenta;
  global.abrirGestionesHijasVentaMpMvp = abrirGestionesHijasVentaMpMvp;
  global.cerrarGestionesHijasVentaMpMvp = cerrarGestionesHijasVentaMpMvp;
  global.agregarGestionHijaMpMvp = agregarGestionHijaMpMvp;
  global.eliminarGestionHijaMpMvp = eliminarGestionHijaMpMvp;

  global.getCtacteModoMpMvp = getCtacteModoMpMvp;
  global.cambiarModoCtacteMpMvp = cambiarModoCtacteMpMvp;
  global.cargarCtaCteOrdenMadreMpMvp = cargarCtaCteOrdenMadreMpMvp;
  global.filtrarCtaCteOrdenMadreMpMvp = filtrarCtaCteOrdenMadreMpMvp;
  global.renderCtaCteOrdenMadreEnMpMvp = renderCtaCteOrdenMadreEn;
  global.toggleAcordeonOrdenMadreMpMvp = toggleAcordeonOrdenMadreMpMvp;
  global.toggleAcordeonVentaCtacteMpMvp = toggleAcordeonVentaCtacteMpMvp;
  global.editarOrdenMadreAsociadoMpMvp = editarOrdenMadreAsociadoMpMvp;

  global.cargarReservasMpMvp = cargarReservasMpMvp;
  global.renderPanelReservasMpMvp = renderPanelReservasMpMvp;
  global.cambiarReservasSubtabMpMvp = cambiarReservasSubtabMpMvp;
  global.aplicarFiltrosReservasMpMvp = aplicarFiltrosReservasMpMvp;
  global.filtroRapidoReservasMpMvp = filtroRapidoReservasMpMvp;
  global.enviarRecordatorioReservaMpMvp = enviarRecordatorioReservaMpMvp;
  global.enviarRecordatoriosProximosMpMvp = enviarRecordatoriosProximosMpMvp;
  global.abrirGaleriaRecursoResMpMvp = abrirGaleriaRecursoResMpMvp;
  global.cerrarGaleriaRecursoResMpMvp = cerrarGaleriaRecursoResMpMvp;
  global.subirFotoRecursoResMpMvp = subirFotoRecursoResMpMvp;
  global.onDragOverFotosResMpMvp = onDragOverFotosResMpMvp;
  global.onDragLeaveFotosResMpMvp = onDragLeaveFotosResMpMvp;
  global.onDropFotosResMpMvp = onDropFotosResMpMvp;
  global.onSelectFotosResMpMvp = onSelectFotosResMpMvp;
  global.agregarFotoUrlRecursoResMpMvp = agregarFotoUrlRecursoResMpMvp;
  global.eliminarFotoRecursoResMpMvp = eliminarFotoRecursoResMpMvp;
  global.guardarExtrasRecursoResMpMvp = guardarExtrasRecursoResMpMvp;
  global.abrirGestionReservaMpMvp = abrirGestionReservaMpMvp;
  global.cerrarGestionReservaMpMvp = cerrarGestionReservaMpMvp;
  global.accionRapidaReservaMpMvp = accionRapidaReservaMpMvp;
  global.guardarGestionReservaMpMvp = guardarGestionReservaMpMvp;
  global.abrirFormRecursoResMpMvp = abrirFormRecursoResMpMvp;
  global.cerrarFormRecursoResMpMvp = cerrarFormRecursoResMpMvp;
  global.guardarRecursoResMpMvp = guardarRecursoResMpMvp;
  global.crearPrestacionResMpMvp = crearPrestacionResMpMvp;
  global.eliminarPrestacionResMpMvp = eliminarPrestacionResMpMvp;
  global.crearProfesionalResMpMvp = crearProfesionalResMpMvp;
  global.eliminarProfesionalResMpMvp = eliminarProfesionalResMpMvp;
  global.crearBloqueoResMpMvp = crearBloqueoResMpMvp;
  global.eliminarBloqueoResMpMvp = eliminarBloqueoResMpMvp;
})(window);
