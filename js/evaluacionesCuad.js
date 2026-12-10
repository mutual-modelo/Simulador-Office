// ============================================================================
// MÓDULO FRONTEND: EVALUACIONES CUAD (MUNICIPALIDAD DE PARANÁ)
// Carga masiva CSV, descarga de plantilla, consulta individual y tabla viva.
// ============================================================================
(function (global) {
  'use strict';

  const LS_CUAD_CACHE_KEY = 'AMMER_EVALUACIONES_CUAD_LOCAL_V1';
  const CHUNK_SIZE_LOTE = 25;

  const state = {
    evaluaciones: [],
    colaCsv: [],
    archivoNombre: '',
    procesandoLote: false,
    cancelarLote: false,
    tablaPendiente: false,
    origenDatos: 'servidor'
  };

  function _apiBase() {
    return (typeof global.RENDER_API_URL === 'string' && global.RENDER_API_URL)
      ? global.RENDER_API_URL.replace(/\/+$/, '')
      : 'https://ammer-auditor-api.onrender.com';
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
    if (typeof global.showToast === 'function') {
      global.showToast(msg);
    } else {
      console.info('[CUAD]', msg);
    }
  }

  function _soloDigitos(val) {
    return String(val == null ? '' : val).replace(/\D/g, '');
  }

  function _formatPesosAr(val) {
    if (val === null || val === undefined || val === '') return '—';
    const num = Number(val);
    if (!Number.isFinite(num)) return '—';
    return '$ ' + num.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function _formatFechaAr(iso) {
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
        hour12: false
      });
    } catch (_) {
      return d.toISOString().slice(0, 16).replace('T', ' ');
    }
  }

  function _guardarCacheLocal() {
    try {
      localStorage.setItem(LS_CUAD_CACHE_KEY, JSON.stringify(state.evaluaciones.slice(0, 2000)));
    } catch (_) {}
  }

  function _leerCacheLocal() {
    try {
      const raw = localStorage.getItem(LS_CUAD_CACHE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function _normalizarRegistroUi(r) {
    if (!r || typeof r !== 'object') return null;
    const dni = _soloDigitos(r.dni || r.documento || r.dni_consultado);
    if (!dni) return null;
    return {
      dni,
      apellido_nombre: String(r.apellido_nombre || r.nombre || '').trim(),
      encontrado: Boolean(r.encontrado),
      estado: String(r.estado || 'NO_ENCONTRADO').toUpperCase(),
      tiene_disponible: Boolean(r.tiene_disponible),
      disponible: r.disponible !== undefined && r.disponible !== null && r.disponible !== '' ? Number(r.disponible) : null,
      disponible_pct: r.disponible_pct !== undefined && r.disponible_pct !== null && r.disponible_pct !== '' ? Number(r.disponible_pct) : null,
      cupo: r.cupo !== undefined && r.cupo !== null && r.cupo !== '' ? Number(r.cupo) : null,
      afectado: r.afectado !== undefined && r.afectado !== null && r.afectado !== '' ? Number(r.afectado) : null,
      bruto: r.bruto !== undefined && r.bruto !== null && r.bruto !== '' ? Number(r.bruto) : null,
      neto: r.neto !== undefined && r.neto !== null && r.neto !== '' ? Number(r.neto) : null,
      deuda: r.deuda !== undefined && r.deuda !== null && r.deuda !== '' ? Number(r.deuda) : null,
      nro_legajo: String(r.nro_legajo || r.nro_legajo_consultado || '').trim(),
      nro_afiliado: String(r.nro_afiliado || '').trim(),
      entidad: String(r.entidad || '').trim(),
      sector: String(r.sector || '').trim(),
      suspendido: Boolean(r.suspendido),
      mensaje: String(r.mensaje || '').trim(),
      ultima_consulta_en: r.ultima_consulta_en || r.consultado_en || new Date().toISOString()
    };
  }

  function _fusionarEnEstado(nuevos) {
    const mapa = new Map();
    for (const item of state.evaluaciones) {
      if (item && item.dni) mapa.set(item.dni, item);
    }
    for (const raw of nuevos || []) {
      const norm = _normalizarRegistroUi(raw);
      if (!norm) continue;
      const prev = mapa.get(norm.dni);
      if (prev && !norm.apellido_nombre && prev.apellido_nombre) {
        norm.apellido_nombre = prev.apellido_nombre;
      }
      mapa.set(norm.dni, norm);
    }
    state.evaluaciones = Array.from(mapa.values()).sort((a, b) =>
      String(b.ultima_consulta_en || '').localeCompare(String(a.ultima_consulta_en || ''))
    );
    _guardarCacheLocal();
  }

  function cargarSheetJsCuad() {
    if (global.XLSX) return Promise.resolve(global.XLSX);
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
      s.onload = () => resolve(global.XLSX);
      s.onerror = () => reject(new Error('No se pudo cargar el lector de Excel (SheetJS).'));
      document.head.appendChild(s);
    });
  }

  function parsearFilasMatrizCuad(filas) {
    const limpias = (filas || [])
      .map((row) => (Array.isArray(row) ? row : [row]).map((c) => String(c == null ? '' : c).trim()))
      .filter((row) => row.some((c) => c !== ''));
    if (!limpias.length) return [];

    const first = limpias[0].map((c) => c.toLowerCase());
    const idxDniHeader = first.findIndex((c) => c.includes('dni') || c.includes('doc'));
    const idxNomHeader = first.findIndex((c) => c.includes('apellido') || c.includes('nombre') || c.includes('asociado'));
    const primeraFilaTieneDni = first.some((c) => {
      const d = _soloDigitos(c);
      return d.length >= 6 && d.length <= 11;
    });
    const tieneHeader = !primeraFilaTieneDni && (
      idxDniHeader !== -1 ||
      idxNomHeader !== -1 ||
      first.every((c) => !c || /[a-z]{2,}/.test(c))
    );

    const colDni = idxDniHeader !== -1 ? idxDniHeader : 0;
    const colNom = idxNomHeader !== -1 ? idxNomHeader : (first.length > 1 ? 1 : -1);
    const startIdx = tieneHeader ? 1 : 0;

    const vistos = new Set();
    const out = [];
    for (let i = startIdx; i < limpias.length; i++) {
      const cols = limpias[i];
      let dni = _soloDigitos(cols[colDni] || '');
      if (!(dni.length >= 6 && dni.length <= 11)) {
        const found = cols.map(_soloDigitos).find((d) => d.length >= 6 && d.length <= 11);
        dni = found || '';
      }
      if (!dni || vistos.has(dni)) continue;
      vistos.add(dni);
      const nom = (colNom !== -1 && cols[colNom] && _soloDigitos(cols[colNom]) !== dni)
        ? cols[colNom].trim()
        : '';
      out.push({ dni, apellido_nombre: nom });
    }
    return out;
  }

  function parsearCsvAsociadosCuad(texto) {
    const limpio = String(texto || '').replace(/^\uFEFF/, '').trim();
    if (!limpio) return [];
    const lineas = limpio.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lineas.length) return [];

    const first = lineas[0];
    const delim = first.includes(';') ? ';' : (first.includes('\t') ? '\t' : ',');
    const filas = lineas.map((line) => line.split(delim).map((c) => c.trim().replace(/^["']|["']$/g, '')));
    return parsearFilasMatrizCuad(filas);
  }

  function descargarPlantillaCsvCuad() {
    const contenido = [
      '\uFEFFdni;apellido_nombre',
      '24399734;SOSA LIDIA GABRIELA',
      '30111222;PEREZ JUAN CARLOS'
    ].join('\r\n') + '\r\n';
    const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plantilla_evaluaciones_cuad.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    _toast('📥 Plantilla CSV descargada (columnas: dni;apellido_nombre).');
  }

  async function descargarPlantillaXlsxCuad() {
    try {
      const XLSX = await cargarSheetJsCuad();
      const ws = XLSX.utils.aoa_to_sheet([
        ['dni', 'apellido_nombre'],
        ['24399734', 'SOSA LIDIA GABRIELA'],
        ['30111222', 'PEREZ JUAN CARLOS']
      ]);
      ws['!cols'] = [{ wch: 16 }, { wch: 32 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Asociados_CUAD');
      XLSX.writeFile(wb, 'plantilla_evaluaciones_cuad.xlsx');
      _toast('📥 Plantilla Excel (.xlsx) descargada.');
    } catch (err) {
      _toast('⚠️ No se pudo generar el Excel; descargando plantilla CSV...');
      descargarPlantillaCsvCuad();
    }
  }

  function exportarResultadosCsvCuad() {
    const rows = _obtenerFilasFiltradas();
    if (!rows.length) {
      _toast('No hay evaluaciones para exportar.');
      return;
    }
    const headers = [
      'apellido_nombre', 'dni', 'disponible_cuad', 'disponible_pct', 'estado',
      'cupo', 'afectado', 'bruto', 'neto', 'deuda', 'nro_legajo', 'sector', 'ultima_consulta_ar'
    ];
    const escCsv = (v) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = [headers.join(';')];
    for (const r of rows) {
      lines.push([
        r.apellido_nombre || '',
        r.dni || '',
        r.disponible != null ? r.disponible : '',
        r.disponible_pct != null ? r.disponible_pct : '',
        r.estado || '',
        r.cupo != null ? r.cupo : '',
        r.afectado != null ? r.afectado : '',
        r.bruto != null ? r.bruto : '',
        r.neto != null ? r.neto : '',
        r.deuda != null ? r.deuda : '',
        r.nro_legajo || '',
        r.sector || '',
        _formatFechaAr(r.ultima_consulta_en)
      ].map(escCsv).join(';'));
    }
    const blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const fecha = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = url;
    a.download = `evaluaciones_cuad_${fecha}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    _toast(`📤 Exportadas ${rows.length} evaluaciones CUAD a CSV.`);
  }

  async function exportarResultadosXlsxCuad() {
    const rows = _obtenerFilasFiltradas();
    if (!rows.length) {
      _toast('No hay evaluaciones para exportar.');
      return;
    }
    try {
      const XLSX = await cargarSheetJsCuad();
      const data = rows.map((r) => ({
        'Apellido y Nombre': r.apellido_nombre || '',
        'DNI': r.dni || '',
        'Disponible CUAD': r.disponible != null ? r.disponible : '',
        'Disponible %': r.disponible_pct != null ? r.disponible_pct : '',
        'Estado': r.estado || '',
        'Cupo': r.cupo != null ? r.cupo : '',
        'Afectado': r.afectado != null ? r.afectado : '',
        'Bruto': r.bruto != null ? r.bruto : '',
        'Neto': r.neto != null ? r.neto : '',
        'Deuda': r.deuda != null ? r.deuda : '',
        'Legajo': r.nro_legajo || '',
        'Sector': r.sector || '',
        'Última Consulta (AR)': _formatFechaAr(r.ultima_consulta_en)
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Evaluaciones_CUAD');
      const fecha = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `evaluaciones_cuad_${fecha}.xlsx`);
      _toast(`📊 Exportadas ${rows.length} evaluaciones CUAD a Excel (.xlsx).`);
    } catch (err) {
      _toast('⚠️ No se pudo generar el Excel; exportando en CSV...');
      exportarResultadosCsvCuad();
    }
  }

  function _obtenerFilasFiltradas() {
    const inpQ = document.getElementById('inpCuadFiltroTexto');
    const selEst = document.getElementById('selCuadFiltroEstado');
    const q = String((inpQ && inpQ.value) || '').trim().toLowerCase();
    const est = String((selEst && selEst.value) || 'TODOS').trim().toUpperCase();

    return state.evaluaciones.filter((r) => {
      if (est !== 'TODOS' && r.estado !== est) return false;
      if (q) {
        const hay = `${r.apellido_nombre || ''} ${r.dni || ''} ${r.nro_legajo || ''} ${r.sector || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function _badgeEstadoHtml(estado) {
    const map = {
      CON_DISPONIBLE: { txt: 'Con Disponible', bg: '#ecfdf5', fg: '#065f46', bd: '#a7f3d0' },
      SIN_DISPONIBLE: { txt: 'Sin Disponible', bg: '#fffbeb', fg: '#92400e', bd: '#fde68a' },
      SUSPENDIDO: { txt: 'Suspendido', bg: '#fef2f2', fg: '#991b1b', bd: '#fecaca' },
      NO_ENCONTRADO: { txt: 'No Encontrado', bg: '#f1f5f9', fg: '#475569', bd: '#cbd5e1' },
      MULTIPLES_LEGAJOS: { txt: 'Múltiples Legajos', bg: '#eff6ff', fg: '#1e40af', bd: '#bfdbfe' },
      ERROR_CONEXION: { txt: 'Error Consulta', bg: '#fef2f2', fg: '#991b1b', bd: '#fecaca' }
    };
    const cfg = map[estado] || { txt: estado || 'Evaluado', bg: '#f1f5f9', fg: '#334155', bd: '#cbd5e1' };
    return `<span class="badge-status" style="display:inline-flex;align-items:center;padding:2px 9px;border-radius:999px;font-size:0.72rem;font-weight:700;background:${cfg.bg};color:${cfg.fg};border:1px solid ${cfg.bd};">${_esc(cfg.txt)}</span>`;
  }

  function _renderKpis() {
    const total = state.evaluaciones.length;
    const conDisp = state.evaluaciones.filter((r) => r.estado === 'CON_DISPONIBLE' || r.tiene_disponible).length;
    const sinDispOSusp = state.evaluaciones.filter((r) => r.estado === 'SIN_DISPONIBLE' || r.estado === 'SUSPENDIDO').length;

    const elTot = document.getElementById('cuadKpiTotal');
    const elCon = document.getElementById('cuadKpiConDisponible');
    const elSin = document.getElementById('cuadKpiSinDisponible');
    if (elTot) elTot.textContent = String(total);
    if (elCon) elCon.textContent = String(conDisp);
    if (elSin) elSin.textContent = String(sinDispOSusp);

    const nota = document.getElementById('cuadTablaPendienteNotice');
    if (nota) {
      nota.style.display = state.tablaPendiente ? 'block' : 'none';
    }
  }

  function renderTablaEvaluacionesCuad() {
    _renderKpis();
    const tbody = document.getElementById('tbodyEvaluacionesCuad');
    const countEl = document.getElementById('cuadResultadosCount');
    if (!tbody) return;

    const filtradas = _obtenerFilasFiltradas();
    if (countEl) {
      countEl.textContent = `${filtradas.length} de ${state.evaluaciones.length} asociados`;
    }

    if (!filtradas.length) {
      const msgVacio = state.evaluaciones.length
        ? 'No hay asociados que coincidan con el filtro aplicado.'
        : 'Todavía no hay evaluaciones CUAD registradas. Cargá una plantilla CSV o realizá una consulta individual arriba.';
      tbody.innerHTML = `<tr><td colspan="5" style="padding:2rem 1rem;text-align:center;color:var(--text-muted,#64748b);font-size:0.86rem;">${_esc(msgVacio)}</td></tr>`;
      return;
    }

    const htmlRows = filtradas.map((r) => {
      const nombre = r.apellido_nombre || '(Sin nombre registrado)';
      const subMeta = [
        r.nro_legajo ? `Leg. ${r.nro_legajo}` : '',
        r.sector || ''
      ].filter(Boolean).join(' · ');

      let dispHtml = '';
      if (r.disponible !== null && r.disponible !== undefined) {
        const colorMonto = (r.tiene_disponible && r.disponible > 0) ? '#059669' : '#b45309';
        const pctTxt = r.disponible_pct != null ? ` <span style="font-size:0.74rem;color:var(--text-muted,#64748b);">(${r.disponible_pct.toFixed(2)}%)</span>` : '';
        dispHtml = `<div class="tabular-nums" style="font-weight:800;color:${colorMonto};font-size:0.9rem;">${_esc(_formatPesosAr(r.disponible))}${pctTxt}</div>`;
      } else {
        dispHtml = `<div class="tabular-nums" style="color:var(--text-muted,#64748b);font-size:0.84rem;">—</div>`;
      }

      const safeDni = _esc(r.dni);
      const safeNomAttr = _esc(r.apellido_nombre || '');
      return `
        <tr style="border-bottom:1px solid var(--border-color,#e2e8f0);">
          <td style="padding:0.7rem 0.75rem;">
            <div style="font-weight:700;color:var(--text-main,#0f172a);font-size:0.86rem;">${_esc(nombre)}</div>
            ${subMeta ? `<div style="font-size:0.74rem;color:var(--text-muted,#64748b);margin-top:2px;">${_esc(subMeta)}</div>` : ''}
          </td>
          <td class="tabular-nums" style="padding:0.7rem 0.75rem;font-family:var(--font-mono,monospace);font-weight:600;color:var(--text-main,#0f172a);font-size:0.84rem;">${safeDni}</td>
          <td style="padding:0.7rem 0.75rem;">
            ${dispHtml}
            <div style="margin-top:4px;">${_badgeEstadoHtml(r.estado)}</div>
          </td>
          <td class="tabular-nums" style="padding:0.7rem 0.75rem;font-size:0.8rem;color:var(--text-muted,#475569);">${_esc(_formatFechaAr(r.ultima_consulta_en))}</td>
          <td style="padding:0.7rem 0.75rem;text-align:right;white-space:nowrap;">
            <button type="button" onclick="window.reconsultarAsociadoCuad('${safeDni}','${safeNomAttr}')" title="Volver a consultar en CUAD" style="min-height:34px;padding:0.35rem 0.7rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.76rem;font-weight:700;cursor:pointer;">↻ Reconsultar</button>
          </td>
        </tr>
      `;
    });

    tbody.innerHTML = htmlRows.join('');
  }

  async function cargarEvaluacionesCuad(silencioso = false) {
    const tbody = document.getElementById('tbodyEvaluacionesCuad');
    if (tbody && !state.evaluaciones.length) {
      tbody.innerHTML = '<tr><td colspan="5" style="padding:1.5rem;text-align:center;color:var(--text-muted,#64748b);">⏳ Cargando evaluaciones CUAD...</td></tr>';
    }
    try {
      const resp = await fetchConTimeout(`${_apiBase()}/api/cuad/evaluaciones?limit=2000`, { method: 'GET' }, 30000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        throw new Error(data.detail || ('HTTP ' + resp.status));
      }
      state.tablaPendiente = Boolean(data.tabla_pendiente);
      state.origenDatos = data.origen || 'servidor';
      const remotas = (data.evaluaciones || []).map(_normalizarRegistroUi).filter(Boolean);
      const locales = _leerCacheLocal().map(_normalizarRegistroUi).filter(Boolean);

      // Si Supabase tiene datos, prevalecen los más recientes por fecha
      const merged = new Map();
      for (const loc of locales) merged.set(loc.dni, loc);
      for (const rem of remotas) {
        const prev = merged.get(rem.dni);
        if (!prev || String(rem.ultima_consulta_en || '') >= String(prev.ultima_consulta_en || '')) {
          merged.set(rem.dni, rem);
        }
      }
      state.evaluaciones = Array.from(merged.values()).sort((a, b) =>
        String(b.ultima_consulta_en || '').localeCompare(String(a.ultima_consulta_en || ''))
      );
      _guardarCacheLocal();
      renderTablaEvaluacionesCuad();
    } catch (err) {
      state.evaluaciones = _leerCacheLocal().map(_normalizarRegistroUi).filter(Boolean);
      renderTablaEvaluacionesCuad();
      if (!silencioso) {
        _toast('⚠️ No se pudo sincronizar Evaluaciones CUAD con el servidor: ' + (err && err.message || 'Error de red'));
      }
    }
  }

  function _renderResultadoIndividual(r) {
    const box = document.getElementById('cuadResultadoIndividual');
    if (!box) return;
    if (!r) {
      box.style.display = 'none';
      box.innerHTML = '';
      return;
    }
    const colorMonto = (r.tiene_disponible && r.disponible > 0) ? '#059669' : '#b45309';
    box.style.display = 'block';
    box.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding:0.9rem 1rem;border-radius:12px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-subtle,#f8fafc);">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:0.95rem;color:var(--text-main,#0f172a);">${_esc(r.apellido_nombre || 'Asociado sin nombre en CUAD')}</strong>
            ${_badgeEstadoHtml(r.estado)}
          </div>
          <div class="tabular-nums" style="font-size:0.78rem;color:var(--text-muted,#475569);margin-top:4px;">
            DNI: <strong>${_esc(r.dni || '-')}</strong>
            ${r.nro_legajo ? ` · Legajo: <strong>${_esc(r.nro_legajo)}</strong>` : ''}
            ${r.sector ? ` · ${_esc(r.sector)}` : ''}
            · Consultado: ${_esc(_formatFechaAr(r.ultima_consulta_en))}
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:0.72rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Disponible CUAD</div>
          <div class="tabular-nums" style="font-size:1.3rem;font-weight:800;color:${colorMonto};">
            ${_esc(_formatPesosAr(r.disponible))}
            ${r.disponible_pct != null ? `<span style="font-size:0.78rem;font-weight:700;color:var(--text-muted,#64748b);">(${r.disponible_pct.toFixed(2)}%)</span>` : ''}
          </div>
          ${r.encontrado ? `<div class="tabular-nums" style="font-size:0.74rem;color:var(--text-muted,#64748b);margin-top:2px;">Cupo: ${_esc(_formatPesosAr(r.cupo))} · Afectado: ${_esc(_formatPesosAr(r.afectado))} · Deuda: ${_esc(_formatPesosAr(r.deuda))}</div>` : `<div style="font-size:0.75rem;color:var(--text-muted,#64748b);margin-top:2px;">${_esc(r.mensaje || '')}</div>`}
        </div>
      </div>
    `;
  }

  async function ejecutarEvaluacionIndividualCuad(dniOverride, nombreOverride) {
    const inpDni = document.getElementById('inpCuadDniIndividual');
    const inpLeg = document.getElementById('inpCuadLegajoIndividual');
    const btn = document.getElementById('btnConsultarIndividualCuad');

    const dni = _soloDigitos(dniOverride !== undefined ? dniOverride : (inpDni && inpDni.value));
    const nroLegajo = _soloDigitos(dniOverride !== undefined ? '' : (inpLeg && inpLeg.value));
    if (!dni && !nroLegajo) {
      _toast('Ingresá un DNI o número de legajo para consultar en CUAD.');
      if (inpDni) inpDni.focus();
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Consultando CUAD...';
    }
    try {
      const resp = await fetchConTimeout(`${_apiBase()}/api/cuad/consultar-disponible`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dni: dni || null,
          nroLegajo: nroLegajo || null,
          apellidoNombre: nombreOverride || null,
          guardarEnBase: true
        })
      }, 45000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.detail || data.mensaje || ('HTTP ' + resp.status));
      }
      if (data.persistencia && data.persistencia.tabla_pendiente) {
        state.tablaPendiente = true;
      }
      const norm = _normalizarRegistroUi(data);
      if (norm) {
        _fusionarEnEstado([norm]);
        _renderResultadoIndividual(norm);
        renderTablaEvaluacionesCuad();
      }
      _toast(norm && norm.encontrado
        ? `✅ CUAD: ${norm.apellido_nombre || norm.dni} — Disponible ${_formatPesosAr(norm.disponible)}`
        : `ℹ️ CUAD: ${data.mensaje || 'Sin resultados para ese documento.'}`);
    } catch (err) {
      _toast('❌ Error consultando CUAD: ' + (err && err.message || 'Error de conexión'));
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '🔍 Consultar Disponible';
      }
    }
  }

  function reconsultarAsociadoCuad(dni, apellidoNombre) {
    const inpDni = document.getElementById('inpCuadDniIndividual');
    if (inpDni) inpDni.value = dni;
    ejecutarEvaluacionIndividualCuad(dni, apellidoNombre || '');
  }

  async function manejarSeleccionArchivoCsvCuad(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    const infoEl = document.getElementById('cuadCsvPreviewInfo');
    if (!file) {
      state.colaCsv = [];
      state.archivoNombre = '';
      if (infoEl) infoEl.textContent = 'Ningún archivo seleccionado.';
      return;
    }

    const nombreLow = String(file.name || '').toLowerCase();
    const esExcel = nombreLow.endsWith('.xlsx') || nombreLow.endsWith('.xls');

    try {
      let parsed = [];
      if (esExcel) {
        if (infoEl) infoEl.textContent = `⏳ Leyendo planilla Excel ${file.name}...`;
        const XLSX = await cargarSheetJsCuad();
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const sheetName = wb.SheetNames && wb.SheetNames[0];
        if (!sheetName) throw new Error('El libro Excel no contiene hojas.');
        const matriz = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });
        parsed = parsearFilasMatrizCuad(matriz);
      } else {
        const texto = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
          reader.readAsText(file, 'UTF-8');
        });
        parsed = parsearCsvAsociadosCuad(texto);
      }

      state.colaCsv = parsed;
      state.archivoNombre = file.name;
      if (infoEl) {
        infoEl.innerHTML = parsed.length
          ? `${esExcel ? '📊' : '📄'} <strong>${_esc(file.name)}</strong> · <span class="tabular-nums" style="color:#059669;font-weight:700;">${parsed.length} DNIs válidos listos</span>`
          : `⚠️ <strong>${_esc(file.name)}</strong> no contiene DNIs válidos (6 a 11 dígitos).`;
      }
    } catch (err) {
      state.colaCsv = [];
      state.archivoNombre = '';
      if (infoEl) infoEl.textContent = '⚠️ Error al leer el archivo: ' + (err && err.message || 'Formato inválido');
      _toast('⚠️ No se pudo leer el archivo: ' + (err && err.message || 'Error de formato'));
    }
  }

  function detenerEvaluacionLoteCuad() {
    state.cancelarLote = true;
    _toast('⏹️ Deteniendo lote al finalizar el bloque actual...');
  }

  async function ejecutarEvaluacionLoteCuad() {
    if (state.procesandoLote) return;

    const txtManual = document.getElementById('txtCuadDnisManual');
    let items = state.colaCsv.slice();
    if (!items.length && txtManual && txtManual.value.trim()) {
      items = parsearCsvAsociadosCuad(txtManual.value);
    }
    if (!items.length) {
      _toast('Primero cargá un archivo Excel/CSV o pegá DNIs en el cuadro manual.');
      return;
    }

    state.procesandoLote = true;
    state.cancelarLote = false;

    const btnRun = document.getElementById('btnEjecutarLoteCuad');
    const btnStop = document.getElementById('btnDetenerLoteCuad');
    const progWrap = document.getElementById('cuadLoteProgressWrap');
    const progBar = document.getElementById('cuadLoteProgressBar');
    const progTxt = document.getElementById('cuadLoteProgressText');

    if (btnRun) {
      btnRun.disabled = true;
      btnRun.textContent = '⏳ Evaluando en CUAD...';
    }
    if (btnStop) btnStop.style.display = 'inline-flex';
    if (progWrap) progWrap.style.display = 'block';

    const total = items.length;
    const totalBloques = Math.ceil(total / CHUNK_SIZE_LOTE);
    let procesados = 0;
    let conDispAcc = 0;
    let erroresAcc = 0;

    try {
      for (let b = 0; b < totalBloques; b++) {
        if (state.cancelarLote) break;
        const bloque = items.slice(b * CHUNK_SIZE_LOTE, (b + 1) * CHUNK_SIZE_LOTE);
        if (progTxt) {
          progTxt.textContent = `Evaluando bloque ${b + 1}/${totalBloques} (${procesados}/${total} asociados)...`;
        }
        const resp = await fetchConTimeout(`${_apiBase()}/api/cuad/consultar-lote`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            asociados: bloque,
            delayMs: 120,
            formato: 'json',
            guardarEnBase: true
          })
        }, 120000);
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          throw new Error(data.detail || data.mensaje || ('HTTP ' + resp.status));
        }
        if (data.persistencia && data.persistencia.tabla_pendiente) {
          state.tablaPendiente = true;
        }
        const resBloque = Array.isArray(data.resultados) ? data.resultados : [];
        _fusionarEnEstado(resBloque);
        renderTablaEvaluacionesCuad();

        procesados += bloque.length;
        conDispAcc += Number(data.con_disponible || 0);
        erroresAcc += Number(data.errores || 0);

        const pct = Math.min(100, Math.round((procesados / total) * 100));
        if (progBar) progBar.style.width = pct + '%';
        if (progTxt) {
          progTxt.textContent = `Procesados ${procesados}/${total} (${pct}%) · Con disponible: ${conDispAcc}${erroresAcc ? ' · Errores: ' + erroresAcc : ''}`;
        }
      }

      if (state.cancelarLote) {
        _toast(`⏹️ Lote detenido: ${procesados}/${total} asociados evaluados.`);
      } else {
        _toast(`✅ Evaluación masiva completada: ${procesados} asociados procesados (${conDispAcc} con disponible).`);
      }
    } catch (err) {
      _toast('❌ Error en evaluación masiva CUAD: ' + (err && err.message || 'Error de conexión'));
    } finally {
      state.procesandoLote = false;
      state.cancelarLote = false;
      if (btnRun) {
        btnRun.disabled = false;
        btnRun.textContent = '⚡ Evaluar Lote en CUAD';
      }
      if (btnStop) btnStop.style.display = 'none';
    }
  }

  function _buildEvaluacionesCuadMarkup() {
    return `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;">
        <div>
          <h3 style="margin:0;font-size:1.12rem;font-weight:800;color:var(--text-main,#0f172a);">Evaluaciones CUAD — Municipalidad de Paraná</h3>
          <p style="margin:4px 0 0;font-size:0.82rem;color:var(--text-muted,#475569);">Consultá el disponible CUAD individual o por lote Excel (.xlsx) / CSV y mantené actualizada la base de asociados evaluados.</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <button type="button" id="btnDescargarPlantillaXlsxCuad" onclick="window.descargarPlantillaXlsxCuad && window.descargarPlantillaXlsxCuad()" style="min-height:36px;padding:0.45rem 0.9rem;border-radius:10px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;font-weight:700;cursor:pointer;">📥 Plantilla Excel (.xlsx)</button>
          <button type="button" id="btnDescargarPlantillaCuad" onclick="window.descargarPlantillaCsvCuad && window.descargarPlantillaCsvCuad()" style="min-height:36px;padding:0.45rem 0.9rem;border-radius:10px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;font-weight:700;cursor:pointer;">📄 Plantilla CSV</button>
          <button type="button" id="btnExportarXlsxCuad" onclick="window.exportarResultadosXlsxCuad && window.exportarResultadosXlsxCuad()" style="min-height:36px;padding:0.45rem 0.9rem;border-radius:10px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;font-weight:700;cursor:pointer;">📊 Exportar Excel</button>
          <button type="button" id="btnExportarCsvCuad" onclick="window.exportarResultadosCsvCuad && window.exportarResultadosCsvCuad()" style="min-height:36px;padding:0.45rem 0.9rem;border-radius:10px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;font-weight:700;cursor:pointer;">📤 Exportar CSV</button>
          <button type="button" id="btnRefrescarCuad" onclick="window.cargarEvaluacionesCuad && window.cargarEvaluacionesCuad(false)" style="min-height:36px;padding:0.45rem 0.9rem;border-radius:10px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;font-weight:700;cursor:pointer;">🔄 Actualizar</button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin-bottom:16px;">
        <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:12px;padding:14px 16px;">
          <div style="font-size:0.74rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Asociados Evaluados</div>
          <div id="cuadKpiTotal" class="tabular-nums" style="font-size:1.55rem;font-weight:800;color:var(--text-main,#0f172a);margin-top:4px;">0</div>
        </div>
        <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:12px;padding:14px 16px;">
          <div style="font-size:0.74rem;font-weight:700;color:#059669;text-transform:uppercase;">Con Disponible</div>
          <div id="cuadKpiConDisponible" class="tabular-nums" style="font-size:1.55rem;font-weight:800;color:#059669;margin-top:4px;">0</div>
        </div>
        <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:12px;padding:14px 16px;">
          <div style="font-size:0.74rem;font-weight:700;color:#d97706;text-transform:uppercase;">Sin Disponible / Suspendidos</div>
          <div id="cuadKpiSinDisponible" class="tabular-nums" style="font-size:1.55rem;font-weight:800;color:#d97706;margin-top:4px;">0</div>
        </div>
      </div>

      <div id="cuadTablaPendienteNotice" style="display:none;margin-bottom:14px;padding:0.75rem 1rem;border-radius:10px;border:1px solid #fde68a;background:#fffbeb;color:#92400e;font-size:0.8rem;">
        ℹ️ <strong>Base Supabase pendiente:</strong> ejecutá <code>supabase_evaluaciones_cuad.sql</code> en el SQL Editor de Supabase para persistencia compartida entre operadores.
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:16px;margin-bottom:16px;">
        <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:16px;">
          <h4 style="margin:0 0 10px;font-size:0.95rem;font-weight:800;color:var(--text-main,#0f172a);">Consulta Individual</h4>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">
            <div style="flex:1;min-width:150px;">
              <label for="inpCuadDniIndividual" style="display:block;font-size:0.75rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">DNI del Asociado</label>
              <input type="text" id="inpCuadDniIndividual" class="tabular-nums" inputmode="numeric" placeholder="Ej: 24399734" onkeydown="if(event.key==='Enter'){event.preventDefault();window.ejecutarEvaluacionIndividualCuad && window.ejecutarEvaluacionIndividualCuad();}" style="width:100%;min-height:38px;padding:0.45rem 0.7rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.86rem;"/>
            </div>
            <div style="width:120px;">
              <label for="inpCuadLegajoIndividual" style="display:block;font-size:0.75rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Legajo (opc.)</label>
              <input type="text" id="inpCuadLegajoIndividual" class="tabular-nums" inputmode="numeric" placeholder="Opcional" onkeydown="if(event.key==='Enter'){event.preventDefault();window.ejecutarEvaluacionIndividualCuad && window.ejecutarEvaluacionIndividualCuad();}" style="width:100%;min-height:38px;padding:0.45rem 0.7rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.86rem;"/>
            </div>
            <button type="button" id="btnConsultarIndividualCuad" onclick="window.ejecutarEvaluacionIndividualCuad && window.ejecutarEvaluacionIndividualCuad()" style="min-height:38px;padding:0.5rem 1rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">🔍 Consultar Disponible</button>
          </div>
          <div id="cuadResultadoIndividual" style="display:none;margin-top:12px;"></div>
        </div>

        <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:16px;">
          <h4 style="margin:0 0 10px;font-size:0.95rem;font-weight:800;color:var(--text-main,#0f172a);">Evaluación Masiva por Excel (.xlsx) o CSV</h4>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div>
              <label for="inpCuadArchivoCsv" style="display:block;font-size:0.75rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Archivo Excel / CSV / TXT (columnas: <code>dni</code> y <code>apellido_nombre</code>)</label>
              <input type="file" id="inpCuadArchivoCsv" accept=".xlsx,.xls,.csv,.txt,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" onchange="window.manejarSeleccionArchivoCsvCuad && window.manejarSeleccionArchivoCsvCuad(this)" style="width:100%;font-size:0.8rem;padding:0.35rem;border:1px dashed var(--border-color,#94a3b8);border-radius:8px;background:var(--bg-subtle,#f8fafc);color:var(--text-main,#0f172a);"/>
              <div id="cuadCsvPreviewInfo" style="margin-top:6px;font-size:0.76rem;color:var(--text-muted,#64748b);">Ningún archivo seleccionado. Podés descargar la plantilla Excel o CSV arriba.</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <button type="button" id="btnEjecutarLoteCuad" onclick="window.ejecutarEvaluacionLoteCuad && window.ejecutarEvaluacionLoteCuad()" style="min-height:38px;padding:0.5rem 1rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">⚡ Evaluar Lote en CUAD</button>
              <button type="button" id="btnDetenerLoteCuad" onclick="window.detenerEvaluacionLoteCuad && window.detenerEvaluacionLoteCuad()" style="display:none;min-height:38px;padding:0.5rem 0.9rem;border-radius:9px;border:1px solid #ef4444;background:#fef2f2;color:#b91c1c;font-size:0.8rem;font-weight:700;cursor:pointer;">⏹️ Detener</button>
            </div>
            <div id="cuadLoteProgressWrap" style="display:none;">
              <div style="height:8px;width:100%;background:#e2e8f0;border-radius:999px;overflow:hidden;">
                <div id="cuadLoteProgressBar" style="height:100%;width:0%;background:#135596;transition:width 0.25s ease;"></div>
              </div>
              <div id="cuadLoteProgressText" class="tabular-nums" style="margin-top:5px;font-size:0.75rem;color:var(--text-muted,#475569);font-weight:600;">Preparando lote...</div>
            </div>
            <details id="cuadPegadoManualAccordion" class="ui-accordion">
              <summary style="font-size:0.78rem;font-weight:700;cursor:pointer;">O pegar lista manual de DNIs (sin archivo)</summary>
              <div class="ui-accordion-body" style="padding-top:8px;">
                <label for="txtCuadDnisManual" style="display:block;font-size:0.74rem;color:var(--text-muted,#475569);margin-bottom:4px;">Un DNI por línea (opcional: <code>dni;apellido_nombre</code>)</label>
                <textarea id="txtCuadDnisManual" rows="4" placeholder="24399734&#10;30111222;PEREZ JUAN" style="width:100%;padding:0.5rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-family:var(--font-mono,monospace);font-size:0.8rem;"></textarea>
              </div>
            </details>
          </div>
        </div>
      </div>

      <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:16px;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
          <div>
            <h4 style="margin:0;font-size:0.95rem;font-weight:800;color:var(--text-main,#0f172a);">Base de Asociados Evaluados en CUAD</h4>
            <div id="cuadResultadosCount" class="tabular-nums" style="font-size:0.76rem;color:var(--text-muted,#64748b);margin-top:2px;">0 de 0 asociados</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <input type="search" id="inpCuadFiltroTexto" oninput="window.filtrarTablaEvaluacionesCuad && window.filtrarTablaEvaluacionesCuad()" placeholder="Buscar apellido, nombre o DNI..." aria-label="Filtrar evaluaciones CUAD por nombre o DNI" style="min-height:36px;min-width:210px;padding:0.4rem 0.7rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;"/>
            <select id="selCuadFiltroEstado" onchange="window.filtrarTablaEvaluacionesCuad && window.filtrarTablaEvaluacionesCuad()" aria-label="Filtrar por estado CUAD" style="min-height:36px;padding:0.4rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;">
              <option value="TODOS">Todos los estados</option>
              <option value="CON_DISPONIBLE">Con Disponible</option>
              <option value="SIN_DISPONIBLE">Sin Disponible</option>
              <option value="SUSPENDIDO">Suspendido</option>
              <option value="NO_ENCONTRADO">No Encontrado</option>
            </select>
          </div>
        </div>

        <div class="mpmvp-table-wrap" style="overflow-x:auto;">
          <table class="mpmvp-table" style="width:100%;border-collapse:collapse;text-align:left;">
            <thead>
              <tr style="border-bottom:2px solid var(--border-color,#cbd5e1);background:var(--bg-subtle,#f8fafc);">
                <th style="padding:0.65rem 0.75rem;font-size:0.75rem;font-weight:800;color:var(--text-muted,#475569);text-transform:uppercase;">Apellido y Nombre</th>
                <th style="padding:0.65rem 0.75rem;font-size:0.75rem;font-weight:800;color:var(--text-muted,#475569);text-transform:uppercase;">DNI</th>
                <th style="padding:0.65rem 0.75rem;font-size:0.75rem;font-weight:800;color:var(--text-muted,#475569);text-transform:uppercase;">Disponible CUAD</th>
                <th style="padding:0.65rem 0.75rem;font-size:0.75rem;font-weight:800;color:var(--text-muted,#475569);text-transform:uppercase;">Última Consulta</th>
                <th style="padding:0.65rem 0.75rem;font-size:0.75rem;font-weight:800;color:var(--text-muted,#475569);text-transform:uppercase;text-align:right;">Acción</th>
              </tr>
            </thead>
            <tbody id="tbodyEvaluacionesCuad">
              <tr>
                <td colspan="5" style="padding:2rem 1rem;text-align:center;color:var(--text-muted,#64748b);font-size:0.86rem;">Todavía no hay evaluaciones CUAD registradas.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function mountEvaluacionesCuadPanel(containerOrId) {
    const el = typeof containerOrId === 'string'
      ? document.getElementById(containerOrId)
      : containerOrId;
    if (!el) return;
    if (!el.querySelector('#tbodyEvaluacionesCuad')) {
      el.innerHTML = _buildEvaluacionesCuadMarkup();
    }
    cargarEvaluacionesCuad(true);
  }

  function initEvaluacionesCuadView() {
    const mpPanel = document.getElementById('mpMvpPanel_evaluaciones_cuad');
    if (mpPanel) {
      mountEvaluacionesCuadPanel(mpPanel);
      return;
    }
    cargarEvaluacionesCuad(true);
  }

  global.mountEvaluacionesCuadPanel = mountEvaluacionesCuadPanel;
  global.initEvaluacionesCuadView = initEvaluacionesCuadView;
  global.cargarEvaluacionesCuad = cargarEvaluacionesCuad;
  global.descargarPlantillaCsvCuad = descargarPlantillaCsvCuad;
  global.descargarPlantillaXlsxCuad = descargarPlantillaXlsxCuad;
  global.exportarResultadosCsvCuad = exportarResultadosCsvCuad;
  global.exportarResultadosXlsxCuad = exportarResultadosXlsxCuad;
  global.manejarSeleccionArchivoCsvCuad = manejarSeleccionArchivoCsvCuad;
  global.ejecutarEvaluacionIndividualCuad = ejecutarEvaluacionIndividualCuad;
  global.ejecutarEvaluacionLoteCuad = ejecutarEvaluacionLoteCuad;
  global.detenerEvaluacionLoteCuad = detenerEvaluacionLoteCuad;
  global.reconsultarAsociadoCuad = reconsultarAsociadoCuad;
  global.filtrarTablaEvaluacionesCuad = renderTablaEvaluacionesCuad;
  global.parsearCsvAsociadosCuad = parsearCsvAsociadosCuad;
  global.parsearFilasMatrizCuad = parsearFilasMatrizCuad;
})(typeof window !== 'undefined' ? window : globalThis);
