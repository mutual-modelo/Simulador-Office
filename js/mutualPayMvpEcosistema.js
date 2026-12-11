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
    const baseHeaders = (typeof getAuthHeaders === 'function' ? getAuthHeaders() : {}) || {};
    const headers = Object.assign({}, baseHeaders, opts.headers || {});
    if (opts.body && !isFormData && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const reqOpts = Object.assign({}, opts, { headers });
    const resp = typeof fetchConTimeout === 'function'
      ? await fetchConTimeout(url, reqOpts, 45000)
      : await fetch(url, reqOpts);
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.detail || data.error || `Error HTTP ${resp.status}`);
    }
    return data;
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
    const payload = {
      tipo: document.getElementById('selMpMvpRecTipo')?.value || 'SERVICIO',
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
            return `
              <tr>
                <td>
                  <div class="mpmvp-cell-main mpmvp-mono">${esc(r.codigo_reserva)}</div>
                  <span class="mpmvp-badge ${r.tipo === 'SALON' ? 'mpmvp-badge--indigo' : 'mpmvp-badge--info'}">${r.tipo === 'SALON' ? '🏛️ Salón' : '🩺 Servicio'}</span>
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
                  </div>
                </td>
                <td class="mpmvp-actions-cell">
                  <div class="mpmvp-action-group">
                    ${r.estado === 'PENDIENTE' ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--ok" onclick="window.accionRapidaReservaMpMvp('${esc(r.id)}', 'CONFIRMADA')">✅ Confirmar</button>` : ''}
                    <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.abrirGestionReservaMpMvp('${esc(r.id)}')">✏️ Modificar / Reprog.</button>
                    ${r.estado !== 'CANCELADA' && r.estado !== 'COMPLETADA' ? `<button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--danger" onclick="window.accionRapidaReservaMpMvp('${esc(r.id)}', 'CANCELADA')">⛔ Cancelar</button>` : ''}
                  </div>
                </td>
              </tr>
            `;
          }).join('');

      bodyHtml = `
        ${editCard}
        <div class="mpmvp-card">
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
              <input type="text" id="inpMpMvpRecUbic" value="${esc(rEdit.ubicacion || '')}" placeholder="Ej: Sede Central · Paraná" />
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

      const recRows = cfg.recursos.map((r) => {
        const prests = cfg.prestaciones.filter((p) => p.recurso_id === r.id);
        return `
          <tr>
            <td>
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="width:12px;height:12px;border-radius:999px;background:${esc(r.color_hex || '#135596')};display:inline-block;"></span>
                <div>
                  <div class="mpmvp-cell-main">${esc(r.nombre)}</div>
                  <div class="mpmvp-cell-sub">${esc(r.ubicacion || r.subtitulo || '')}</div>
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
              <button type="button" class="mpmvp-btn-sm mpmvp-btn-sm--primary" onclick="window.abrirFormRecursoResMpMvp('${esc(r.id)}')">✏️ Editar</button>
            </td>
          </tr>
        `;
      }).join('');

      bodyHtml = `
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
                  <th>Nombre / Ubicación</th>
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
                <input type="text" id="inpMpMvpProfNom" required placeholder="Ej: Dra. María Gómez" />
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
