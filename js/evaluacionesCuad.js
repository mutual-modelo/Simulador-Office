// ============================================================================
// MÓDULO FRONTEND: EVALUACIONES CUAD (MUNICIPALIDAD DE PARANÁ)
// Carga masiva CSV, descarga de plantilla, consulta individual y tabla viva.
// ============================================================================
(function (global) {
  'use strict';

  const LS_CUAD_CACHE_KEY = 'AMMER_EVALUACIONES_CUAD_LOCAL_V1';
  const CHUNK_SIZE_LOTE = 25;
  const CUAD_PAGE_SIZES = [10, 25, 50, 100];
  const LOTE_POLL_INTERVAL_MS = 2500;

  const state = {
    evaluaciones: [],
    colaCsv: [],
    archivoNombre: '',
    procesandoLote: false,
    cancelarLote: false,
    loteActivoId: null,
    loteActivo: null,
    lotePollTimer: null,
    loteLastProcesados: -1,
    lotesTablaPendiente: false,
    tablaPendiente: false,
    origenDatos: 'servidor',
    page: 1,
    pageSize: 25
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
      elegibilidad_plazos: r.elegibilidad_plazos && typeof r.elegibilidad_plazos === 'object' ? r.elegibilidad_plazos : null,
      plazos_habilitados: Array.isArray(r.plazos_habilitados)
        ? r.plazos_habilitados
        : (Array.isArray(r.elegibilidad_plazos?.plazos_habilitados) ? r.elegibilidad_plazos.plazos_habilitados : null),
      elegibilidad_codigo: String(r.elegibilidad_codigo || r.elegibilidad_plazos?.codigo || '').trim(),
      elegibilidad_label: String(r.elegibilidad_label || r.elegibilidad_plazos?.label || '').trim(),
      elegibilidad_motivo: String(r.elegibilidad_motivo || r.elegibilidad_plazos?.motivo || '').trim(),
      ayudas_modelo_previas: r.ayudas_modelo_previas ?? r.elegibilidad_plazos?.ayudas_previas ?? null,
      max_cuotas_modelo: r.max_cuotas_modelo ?? r.elegibilidad_plazos?.max_cuotas_historico ?? null,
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
      if (prev && !norm.elegibilidad_codigo && prev.elegibilidad_codigo) {
        norm.elegibilidad_plazos = prev.elegibilidad_plazos;
        norm.plazos_habilitados = prev.plazos_habilitados;
        norm.elegibilidad_codigo = prev.elegibilidad_codigo;
        norm.elegibilidad_label = prev.elegibilidad_label;
        norm.elegibilidad_motivo = prev.elegibilidad_motivo;
        norm.ayudas_modelo_previas = prev.ayudas_modelo_previas;
        norm.max_cuotas_modelo = prev.max_cuotas_modelo;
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
        'Plazos Ayuda (MODELO)': r.elegibilidad_label || '',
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
        const hay = `${r.apellido_nombre || ''} ${r.dni || ''} ${r.nro_legajo || ''} ${r.sector || ''} ${r.elegibilidad_label || ''}`.toLowerCase();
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

  function _badgePlazosCuadHtml(r) {
    if (!r) return '';
    const cod = String(r.elegibilidad_codigo || r.elegibilidad_plazos?.codigo || '').toUpperCase();
    const plazos = Array.isArray(r.plazos_habilitados)
      ? r.plazos_habilitados
      : (Array.isArray(r.elegibilidad_plazos?.plazos_habilitados) ? r.elegibilidad_plazos.plazos_habilitados : null);
    if (!cod && !plazos) return '';
    const apto24 = cod === '12_Y_24' || (Array.isArray(plazos) && plazos.includes(24));
    const lbl = apto24 ? 'Apto 12 y 24c' : 'Solo 12c';
    const motivo = String(r.elegibilidad_motivo || r.elegibilidad_plazos?.motivo || '');
    const bg = apto24 ? '#eef2ff' : '#f0f9ff';
    const fg = apto24 ? '#3730a3' : '#0369a1';
    const bd = apto24 ? '#c7d2fe' : '#bae6fd';
    return `<span title="${_esc(motivo)}" style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:0.7rem;font-weight:800;background:${bg};color:${fg};border:1px solid ${bd};">📅 ${_esc(lbl)}</span>`;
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

  function paginarEvaluacionesCuadUi(items, page, pageSize) {
    const lista = Array.isArray(items) ? items : [];
    const parsedSize = Number(pageSize);
    const size = CUAD_PAGE_SIZES.includes(parsedSize) ? parsedSize : 25;
    const total = lista.length;
    const totalPages = Math.max(1, Math.ceil(total / size));
    const parsedPage = Number(page);
    const safePage = Math.min(Math.max(1, Number.isFinite(parsedPage) ? Math.floor(parsedPage) : 1), totalPages);
    const startIdx = total ? (safePage - 1) * size : 0;
    const endIdx = Math.min(startIdx + size, total);
    return {
      page: safePage,
      pageSize: size,
      total,
      totalPages,
      startIdx,
      endIdx,
      items: lista.slice(startIdx, endIdx)
    };
  }

  function _renderPaginacionCuad(pag) {
    const cont = document.getElementById('cuadEvaluacionesPaginacion');
    if (!cont) return;
    if (!pag || pag.total === 0) {
      cont.style.display = 'none';
      cont.innerHTML = '';
      return;
    }

    cont.style.display = 'flex';
    const pages = [];
    if (pag.totalPages <= 7) {
      for (let p = 1; p <= pag.totalPages; p++) pages.push(p);
    } else {
      pages.push(1);
      if (pag.page > 3) pages.push('...');
      const pMin = Math.max(2, pag.page - 1);
      const pMax = Math.min(pag.totalPages - 1, pag.page + 1);
      for (let p = pMin; p <= pMax; p++) pages.push(p);
      if (pag.page < pag.totalPages - 2) pages.push('...');
      pages.push(pag.totalPages);
    }

    const sizeOpts = CUAD_PAGE_SIZES.map((sz) =>
      `<option value="${sz}"${pag.pageSize === sz ? ' selected' : ''}>${sz}</option>`
    ).join('');

    const btnsHtml = pages.map((p) => {
      if (p === '...') return '<span class="crm-pagination-ellipsis" aria-hidden="true">…</span>';
      const act = p === pag.page;
      return `<button type="button" class="crm-pagination-btn${act ? ' active' : ''}"${act ? ' aria-current="page"' : ''} onclick="window.cambiarPaginaEvaluacionesCuad && window.cambiarPaginaEvaluacionesCuad(${p})">${p}</button>`;
    }).join('');

    cont.innerHTML = `
      <div class="crm-pagination-left">
        <label class="crm-pagination-size-label">
          <span>Mostrar</span>
          <select id="selCuadPageSize" class="crm-pagination-select" aria-label="Resultados por página en CUAD" onchange="window.cambiarTamanoPaginaEvaluacionesCuad && window.cambiarTamanoPaginaEvaluacionesCuad(this.value)">
            ${sizeOpts}
          </select>
          <span>por pág.</span>
        </label>
        <span class="crm-pagination-info tabular-nums">Mostrando ${pag.startIdx + 1}–${pag.endIdx} de ${pag.total}</span>
      </div>
      <div class="crm-pagination-controls" role="navigation" aria-label="Paginación de asociados evaluados en CUAD">
        <button type="button" class="crm-pagination-btn" ${pag.page <= 1 ? 'disabled ' : ''}onclick="window.cambiarPaginaEvaluacionesCuad && window.cambiarPaginaEvaluacionesCuad(${pag.page - 1})">« Anterior</button>
        ${btnsHtml}
        <button type="button" class="crm-pagination-btn" ${pag.page >= pag.totalPages ? 'disabled ' : ''}onclick="window.cambiarPaginaEvaluacionesCuad && window.cambiarPaginaEvaluacionesCuad(${pag.page + 1})">Siguiente »</button>
      </div>
    `;
  }

  function cambiarPaginaEvaluacionesCuad(newPage) {
    const parsed = Number(newPage);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    state.page = Math.floor(parsed);
    renderTablaEvaluacionesCuad();
    const tablaCard = document.getElementById('cuadEvaluacionesCard');
    if (tablaCard && typeof tablaCard.scrollIntoView === 'function') {
      tablaCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function cambiarTamanoPaginaEvaluacionesCuad(newSize) {
    const parsed = Number(newSize);
    if (!CUAD_PAGE_SIZES.includes(parsed)) return;
    state.pageSize = parsed;
    state.page = 1;
    renderTablaEvaluacionesCuad();
  }

  function filtrarTablaEvaluacionesCuad() {
    state.page = 1;
    renderTablaEvaluacionesCuad();
  }

  function renderTablaEvaluacionesCuad() {
    _renderKpis();
    const tbody = document.getElementById('tbodyEvaluacionesCuad');
    const countEl = document.getElementById('cuadResultadosCount');
    if (!tbody) return;

    const filtradas = _obtenerFilasFiltradas();
    const pag = paginarEvaluacionesCuadUi(filtradas, state.page, state.pageSize);
    state.page = pag.page;
    state.pageSize = pag.pageSize;

    if (countEl) {
      countEl.textContent = pag.total
        ? `${filtradas.length} de ${state.evaluaciones.length} asociados · Mostrando ${pag.startIdx + 1}–${pag.endIdx} (Pág. ${pag.page}/${pag.totalPages})`
        : `${filtradas.length} de ${state.evaluaciones.length} asociados`;
    }

    if (!filtradas.length) {
      const msgVacio = state.evaluaciones.length
        ? 'No hay asociados que coincidan con el filtro aplicado.'
        : 'Todavía no hay evaluaciones CUAD registradas. Cargá una plantilla CSV o realizá una consulta individual arriba.';
      tbody.innerHTML = `<tr><td colspan="5" style="padding:2rem 1rem;text-align:center;color:var(--text-muted,#64748b);font-size:0.86rem;">${_esc(msgVacio)}</td></tr>`;
      _renderPaginacionCuad(pag);
      return;
    }

    const htmlRows = pag.items.map((r) => {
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
      const puedeOp = _puedeOperarCuad();
      return `
        <tr style="border-bottom:1px solid var(--border-color,#e2e8f0);">
          <td style="padding:0.7rem 0.75rem;">
            <div style="font-weight:700;color:var(--text-main,#0f172a);font-size:0.86rem;">${_esc(nombre)}</div>
            ${subMeta ? `<div style="font-size:0.74rem;color:var(--text-muted,#64748b);margin-top:2px;">${_esc(subMeta)}</div>` : ''}
          </td>
          <td class="tabular-nums" style="padding:0.7rem 0.75rem;font-family:var(--font-mono,monospace);font-weight:600;color:var(--text-main,#0f172a);font-size:0.84rem;">${safeDni}</td>
          <td style="padding:0.7rem 0.75rem;">
            ${dispHtml}
            <div style="margin-top:4px;display:flex;gap:5px;flex-wrap:wrap;align-items:center;">${_badgeEstadoHtml(r.estado)}${_badgePlazosCuadHtml(r)}</div>
          </td>
          <td class="tabular-nums" style="padding:0.7rem 0.75rem;font-size:0.8rem;color:var(--text-muted,#475569);">${_esc(_formatFechaAr(r.ultima_consulta_en))}</td>
          <td style="padding:0.7rem 0.75rem;text-align:right;">
            <div style="display:inline-flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
              ${puedeOp ? `<button type="button" onclick="window.abrirModalAltaCuad && window.abrirModalAltaCuad({dni:'${safeDni}',apellidoNombre:'${safeNomAttr}'})" title="Dar de Alta Ayuda Económica / Orden de Compra en CUAD" style="min-height:34px;padding:0.35rem 0.7rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.76rem;font-weight:700;cursor:pointer;">➕ Alta CUAD</button>` : ''}
              ${puedeOp ? `<button type="button" onclick="window.abrirModalOrdenesCuad && window.abrirModalOrdenesCuad('${safeDni}','${safeNomAttr}')" title="Ver órdenes MODELO por Clave y cancelar cuotas en CUAD" style="min-height:34px;padding:0.35rem 0.7rem;border-radius:8px;border:1px solid #cbd5e1;background:var(--bg-subtle,#f8fafc);color:var(--text-main,#0f172a);font-size:0.76rem;font-weight:700;cursor:pointer;">🧾 Órdenes</button>` : ''}
              <button type="button" onclick="window.reconsultarAsociadoCuad('${safeDni}','${safeNomAttr}')" title="Volver a consultar en CUAD" style="min-height:34px;padding:0.35rem 0.7rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.76rem;font-weight:700;cursor:pointer;">↻ Reconsultar</button>
              ${puedeOp ? `<button type="button" onclick="window.eliminarAsociadoEvaluadoCuad && window.eliminarAsociadoEvaluadoCuad('${safeDni}','${safeNomAttr}')" title="Eliminar asociado de la Base de Evaluados CUAD" style="min-height:34px;padding:0.35rem 0.7rem;border-radius:8px;border:1px solid #fecaca;background:#fef2f2;color:#b91c1c;font-size:0.76rem;font-weight:700;cursor:pointer;">🗑️ Eliminar</button>` : ''}
            </div>
          </td>
        </tr>
      `;
    });

    tbody.innerHTML = htmlRows.join('');
    _renderPaginacionCuad(pag);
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
    const safeDni = _esc(r.dni || '');
    const safeNom = _esc(r.apellido_nombre || '');
    const puedeOp = _puedeOperarCuad() && Boolean(r.encontrado);
    box.style.display = 'block';
    box.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding:0.9rem 1rem;border-radius:12px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-subtle,#f8fafc);">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:0.95rem;color:var(--text-main,#0f172a);">${_esc(r.apellido_nombre || 'Asociado sin nombre en CUAD')}</strong>
            ${_badgeEstadoHtml(r.estado)}
            ${_badgePlazosCuadHtml(r)}
          </div>
          <div class="tabular-nums" style="font-size:0.78rem;color:var(--text-muted,#475569);margin-top:4px;">
            DNI: <strong>${_esc(r.dni || '-')}</strong>
            ${r.nro_legajo ? ` · Legajo: <strong>${_esc(r.nro_legajo)}</strong>` : ''}
            ${r.sector ? ` · ${_esc(r.sector)}` : ''}
            · Consultado: ${_esc(_formatFechaAr(r.ultima_consulta_en))}
          </div>
          ${r.elegibilidad_motivo ? `<div style="font-size:0.74rem;color:#3730a3;font-weight:600;margin-top:4px;">📅 ${_esc(r.elegibilidad_motivo)}</div>` : ''}
          ${puedeOp ? `
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
              <button type="button" onclick="window.abrirModalAltaCuad && window.abrirModalAltaCuad({dni:'${safeDni}',apellidoNombre:'${safeNom}'})" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.78rem;font-weight:700;cursor:pointer;">➕ Alta CUAD</button>
              <button type="button" onclick="window.abrirModalOrdenesCuad && window.abrirModalOrdenesCuad('${safeDni}','${safeNom}')" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.78rem;font-weight:700;cursor:pointer;">🧾 Ver Órdenes / Cancelar</button>
            </div>
          ` : ''}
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

  async function eliminarAsociadoEvaluadoCuad(dni, apellidoNombre) {
    const dniClean = _soloDigitos(dni);
    if (!dniClean) return;
    const label = apellidoNombre ? `${apellidoNombre} (DNI ${dniClean})` : `DNI ${dniClean}`;
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      const ok = window.confirm(`¿Eliminar a ${label} de la Base de Asociados Evaluados en CUAD?`);
      if (!ok) return;
    }
    try {
      const resp = await fetchConTimeout(
        `${_apiBase()}/api/cuad/evaluaciones/${encodeURIComponent(dniClean)}`,
        { method: 'DELETE' },
        30000
      );
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        throw new Error(data.detail || data.mensaje || ('HTTP ' + resp.status));
      }
      state.evaluaciones = state.evaluaciones.filter((r) => _soloDigitos(r.dni) !== dniClean);
      _guardarCacheLocal();
      renderTablaEvaluacionesCuad();
      _toast(`🗑️ ${label} eliminado de la base de Evaluaciones CUAD.`);
    } catch (err) {
      _toast('❌ Error eliminando asociado de CUAD: ' + (err && err.message || 'Error de conexión'));
    }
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

  function _detenerPollingLoteCuad() {
    if (state.lotePollTimer) {
      clearInterval(state.lotePollTimer);
      state.lotePollTimer = null;
    }
  }

  function _esLoteActivoEstado(estado) {
    const e = String(estado || '').toUpperCase();
    return e === 'PENDIENTE' || e === 'PROCESANDO';
  }

  function _renderEstadoLoteBg(lote) {
    const btnRun = document.getElementById('btnEjecutarLoteCuad');
    const btnStop = document.getElementById('btnDetenerLoteCuad');
    const progWrap = document.getElementById('cuadLoteProgressWrap');
    const progBar = document.getElementById('cuadLoteProgressBar');
    const progTxt = document.getElementById('cuadLoteProgressText');
    const bgMeta = document.getElementById('cuadLoteBgMeta');

    if (!lote) {
      if (btnRun) {
        btnRun.disabled = false;
        btnRun.textContent = '⚡ Evaluar Lote en CUAD';
      }
      if (btnStop) btnStop.style.display = 'none';
      return;
    }

    const estado = String(lote.estado || 'PENDIENTE').toUpperCase();
    const activo = _esLoteActivoEstado(estado);
    const total = Number(lote.total || 0);
    const procesados = Number(lote.procesados || 0);
    const conDisp = Number(lote.con_disponible || 0);
    const errores = Number(lote.errores || 0);
    const pct = total > 0 ? Math.min(100, Math.round((procesados / total) * 100)) : 0;

    if (lote.tabla_pendiente) {
      state.lotesTablaPendiente = true;
    }

    if (progWrap) progWrap.style.display = 'block';
    if (progBar) {
      progBar.style.width = pct + '%';
      progBar.style.background = estado === 'ERROR'
        ? '#dc2626'
        : estado === 'CANCELADO'
          ? '#d97706'
          : estado === 'COMPLETADO'
            ? '#059669'
            : '#135596';
    }

    const archivoTag = lote.archivo_nombre ? `${lote.archivo_nombre} · ` : '';
    if (progTxt) {
      if (estado === 'PENDIENTE') {
        progTxt.textContent = `⏳ ${archivoTag}En cola en servidor (${procesados}/${total})...`;
      } else if (estado === 'PROCESANDO') {
        progTxt.textContent = `${archivoTag}Procesados ${procesados}/${total} (${pct}%) · Con disponible: ${conDisp}${errores ? ' · Errores: ' + errores : ''}${lote.ultimo_dni ? ' · Último DNI: ' + lote.ultimo_dni : ''}`;
      } else if (estado === 'COMPLETADO') {
        progTxt.textContent = `✅ ${archivoTag}Completado: ${procesados}/${total} evaluados · Con disponible: ${conDisp}${errores ? ' · Errores: ' + errores : ''}`;
      } else if (estado === 'CANCELADO') {
        progTxt.textContent = `⏹️ ${archivoTag}Detenido: ${procesados}/${total} evaluados · Con disponible: ${conDisp}${errores ? ' · Errores: ' + errores : ''}`;
      } else {
        progTxt.textContent = `❌ ${archivoTag}${lote.mensaje || 'Error procesando el lote en servidor.'}`;
      }
    }

    if (bgMeta) {
      if (activo) {
        const avisoSql = state.lotesTablaPendiente
          ? ' <span style="color:#92400e;">(Ejecutá <code>supabase_cuad_lotes.sql</code> para reanudación ante reinicios del servidor)</span>'
          : '';
        bgMeta.style.display = 'block';
        bgMeta.innerHTML = `☁️ <strong>Procesando en servidor:</strong> podés cerrar esta pestaña o cambiar de pantalla sin perder el análisis.${avisoSql}`;
      } else if (estado === 'COMPLETADO' || estado === 'CANCELADO' || estado === 'ERROR') {
        bgMeta.style.display = 'block';
        bgMeta.innerHTML = lote.finalizado_en
          ? `Último lote finalizado: <span class="tabular-nums">${_esc(_formatFechaAr(lote.finalizado_en))}</span>`
          : '';
      } else {
        bgMeta.style.display = 'none';
        bgMeta.innerHTML = '';
      }
    }

    if (btnRun) {
      btnRun.disabled = activo;
      btnRun.textContent = activo ? '☁️ Procesando en servidor...' : '⚡ Evaluar Lote en CUAD';
    }
    if (btnStop) {
      btnStop.style.display = activo ? 'inline-flex' : 'none';
      btnStop.disabled = Boolean(lote.cancelar_solicitado);
      btnStop.textContent = lote.cancelar_solicitado ? '⏳ Deteniendo...' : '⏹️ Detener';
    }
  }

  let _pollInFlight = false;
  async function _consultarProgresoLoteBg(loteId) {
    if (!loteId || _pollInFlight) return;
    _pollInFlight = true;
    try {
      const resp = await fetchConTimeout(
        `${_apiBase()}/api/cuad/lotes/${encodeURIComponent(loteId)}`,
        { method: 'GET' },
        20000
      );
      if (resp.status === 404) {
        _detenerPollingLoteCuad();
        state.procesandoLote = false;
        state.loteActivoId = null;
        return;
      }
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.lote) return;

      const lote = data.lote;
      state.loteActivo = lote;
      _renderEstadoLoteBg(lote);

      const procActual = Number(lote.procesados || 0);
      if (procActual > state.loteLastProcesados) {
        state.loteLastProcesados = procActual;
        cargarEvaluacionesCuad(true);
      }

      if (!_esLoteActivoEstado(lote.estado)) {
        _detenerPollingLoteCuad();
        state.procesandoLote = false;
        state.loteActivoId = null;
        state.cancelarLote = false;
        cargarEvaluacionesCuad(true);

        const est = String(lote.estado || '').toUpperCase();
        if (est === 'COMPLETADO') {
          _toast(`✅ Evaluación masiva completada: ${lote.procesados} asociados procesados (${lote.con_disponible} con disponible).`);
        } else if (est === 'CANCELADO') {
          _toast(`⏹️ Lote detenido: ${lote.procesados}/${lote.total} asociados evaluados.`);
        } else if (est === 'ERROR') {
          _toast('❌ Error en lote CUAD: ' + (lote.mensaje || 'Revisá las credenciales o conexión con CUAD.'));
        }
      }
    } catch (_err) {
      // Error transitorio de red en polling: el lote sigue corriendo en servidor
    } finally {
      _pollInFlight = false;
    }
  }

  function _iniciarPollingLoteCuad(lote) {
    if (!lote || !lote.id) return;
    _detenerPollingLoteCuad();
    state.loteActivoId = lote.id;
    state.loteActivo = lote;
    state.procesandoLote = true;
    state.cancelarLote = Boolean(lote.cancelar_solicitado);
    state.loteLastProcesados = Number(lote.procesados || 0);
    _renderEstadoLoteBg(lote);

    state.lotePollTimer = setInterval(() => {
      if (!state.loteActivoId) {
        _detenerPollingLoteCuad();
        return;
      }
      if (typeof document !== 'undefined' && document.hidden) return;
      _consultarProgresoLoteBg(state.loteActivoId);
    }, LOTE_POLL_INTERVAL_MS);
  }

  async function sincronizarLoteActivoCuad() {
    try {
      const resp = await fetchConTimeout(`${_apiBase()}/api/cuad/lotes/activo`, { method: 'GET' }, 15000);
      if (!resp.ok) return null;
      const data = await resp.json().catch(() => ({}));
      if (data.tabla_pendiente) state.lotesTablaPendiente = true;
      if (data.activo && _esLoteActivoEstado(data.activo.estado)) {
        if (state.loteActivoId !== data.activo.id || !state.lotePollTimer) {
          _iniciarPollingLoteCuad(data.activo);
        } else {
          state.loteActivo = data.activo;
          _renderEstadoLoteBg(data.activo);
        }
        return data.activo;
      }
      if (state.loteActivoId && !data.activo) {
        await _consultarProgresoLoteBg(state.loteActivoId);
      }
      return null;
    } catch (_err) {
      return null;
    }
  }

  async function detenerEvaluacionLoteCuad() {
    state.cancelarLote = true;
    if (state.loteActivoId) {
      const btnStop = document.getElementById('btnDetenerLoteCuad');
      if (btnStop) {
        btnStop.disabled = true;
        btnStop.textContent = '⏳ Deteniendo...';
      }
      try {
        const resp = await fetchConTimeout(
          `${_apiBase()}/api/cuad/lotes/${encodeURIComponent(state.loteActivoId)}/cancelar`,
          { method: 'POST' },
          20000
        );
        const data = await resp.json().catch(() => ({}));
        if (resp.ok && data.lote) {
          state.loteActivo = data.lote;
          _renderEstadoLoteBg(data.lote);
          if (!_esLoteActivoEstado(data.lote.estado)) {
            _detenerPollingLoteCuad();
            state.procesandoLote = false;
            state.loteActivoId = null;
            cargarEvaluacionesCuad(true);
          }
        }
        _toast('⏹️ Cancelación enviada al servidor; deteniendo al finalizar el DNI actual...');
      } catch (err) {
        _toast('⚠️ No se pudo enviar la cancelación: ' + ((err && err.message) || 'Error de conexión'));
      }
      return;
    }
    _toast('⏹️ Deteniendo lote al finalizar el bloque actual...');
  }

  async function _ejecutarLotePorBloquesLegacy(items) {
    const btnRun = document.getElementById('btnEjecutarLoteCuad');
    const btnStop = document.getElementById('btnDetenerLoteCuad');
    const progWrap = document.getElementById('cuadLoteProgressWrap');
    const progBar = document.getElementById('cuadLoteProgressBar');
    const progTxt = document.getElementById('cuadLoteProgressText');

    if (btnRun) {
      btnRun.disabled = true;
      btnRun.textContent = '⏳ Evaluando en CUAD...';
    }
    if (btnStop) {
      btnStop.style.display = 'inline-flex';
      btnStop.disabled = false;
      btnStop.textContent = '⏹️ Detener';
    }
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

  async function ejecutarEvaluacionLoteCuad() {
    if (state.procesandoLote) {
      _toast('Ya hay un lote en proceso en el servidor. Esperá a que termine o detenelo primero.');
      return;
    }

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
    if (btnRun) {
      btnRun.disabled = true;
      btnRun.textContent = '⏳ Enviando lote al servidor...';
    }

    try {
      const resp = await fetchConTimeout(`${_apiBase()}/api/cuad/lotes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          asociados: items,
          archivoNombre: state.archivoNombre || null,
          delayMs: 150,
          guardarEnBase: true
        })
      }, 60000);

      if (resp.status === 404 || resp.status === 405) {
        await _ejecutarLotePorBloquesLegacy(items);
        return;
      }

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.lote) {
        throw new Error(data.detail || data.mensaje || ('HTTP ' + resp.status));
      }
      if (data.persistencia && data.persistencia.tabla_pendiente) {
        state.lotesTablaPendiente = true;
      }

      _iniciarPollingLoteCuad(data.lote);
      _toast(`☁️ Lote de ${data.lote.total} DNIs encolado en servidor. Podés cerrar esta pestaña sin perder el análisis.`);
    } catch (err) {
      state.procesandoLote = false;
      state.cancelarLote = false;
      if (btnRun) {
        btnRun.disabled = false;
        btnRun.textContent = '⚡ Evaluar Lote en CUAD';
      }
      _toast('❌ Error iniciando lote CUAD: ' + ((err && err.message) || 'Error de conexión'));
    }
  }

  function _buildEvaluacionesCuadMarkup() {
    return `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;">
        <div>
          <h3 style="margin:0;font-size:1.12rem;font-weight:800;color:var(--text-main,#0f172a);">Evaluaciones CUAD — Municipalidad de Paraná</h3>
          <p style="margin:4px 0 0;font-size:0.82rem;color:var(--text-muted,#475569);">Consultá el disponible CUAD individual o por lote Excel (.xlsx) / CSV en segundo plano y mantené actualizada la base de asociados evaluados.</p>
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
              <div id="cuadLoteBgMeta" style="display:none;margin-top:4px;font-size:0.73rem;color:var(--text-muted,#475569);"></div>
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

      <div id="cuadEvaluacionesCard" style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:16px;">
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

        <div class="mpmvp-table-wrap">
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
        <div id="cuadEvaluacionesPaginacion" class="crm-pagination-bar" style="display:none;margin-top:10px;border-radius:10px;border:1px solid var(--border-color,#e2e8f0);"></div>
      </div>
    `;
  }

  function _puedeOperarCuad() {
    if (typeof global.getSession !== 'function') return true;
    const s = global.getSession();
    const rol = String((s && (s.rol || s.role)) || '').trim().toLowerCase();
    if (!rol) return true;
    return rol === 'admin' || rol === 'administrador' || rol === 'analista' || rol.includes('analista') || rol.includes('asesor mutual');
  }

  function _round2(n) {
    const num = Number(n);
    if (!Number.isFinite(num)) return 0;
    return Math.round(num * 100) / 100;
  }

  function calcularAperturaCuotasUi(cuotas, importeCuota, capital, gastos) {
    const n = parseInt(cuotas, 10);
    const imp = _round2(importeCuota);
    const cap = _round2(Math.max(0, Number(capital) || 0));
    const gast = _round2(Math.max(0, Number(gastos) || 0));
    if (!Number.isFinite(n) || n < 1 || n > 120 || imp <= 0) return [];

    const totalOp = _round2(imp * n);
    const filas = [];
    if (cap > 0 && cap <= totalOp + 0.05) {
      const capBase = _round2(cap / n);
      let acum = 0;
      for (let i = 1; i <= n; i++) {
        const cI = i < n ? capBase : _round2(Math.max(0, cap - acum));
        if (i < n) acum = _round2(acum + cI);
        const gI = _round2(Math.max(0, imp - cI));
        filas.push({ cuota: i, capital: cI, gastos: gI });
      }
    } else {
      const gPorCuota = gast > 0 ? _round2(gast / n) : 0;
      const cPorCuota = _round2(Math.max(0, imp - gPorCuota));
      for (let i = 1; i <= n; i++) {
        filas.push({ cuota: i, capital: cPorCuota, gastos: gPorCuota });
      }
    }
    return filas;
  }

  const modalState = {
    tipo: null, // 'alta' | 'ordenes'
    ocupado: false,
    alta: {
      prefill: {},
      empleado: null,
      formulario: null,
      pasoConfirmar: false,
      controlRes: null,
      resultado: null,
      aperturaCustom: null
    },
    ordenes: {
      dni: '',
      apellidoNombre: '',
      empleado: null,
      entidadResumen: null,
      orgId: null,
      verTodos: true,
      filtroClave: '',
      lista: [],
      ordenActiva: null,
      cuotas: [],
      cargandoCuotas: false,
      seleccionadas: new Set(),
      pasoConfirmar: false,
      resultadoCancel: null
    }
  };

  function _onEscModalCuad(e) {
    if (e && e.key === 'Escape' && !modalState.ocupado) {
      cerrarModalCuad();
    }
  }

  function _asegurarModalCuad() {
    let overlay = document.getElementById('cuadModalOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'cuadModalOverlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-labelledby', 'cuadModalTitle');
      overlay.style.cssText = [
        'position:fixed', 'inset:0', 'z-index:10050',
        'background:rgba(15,23,42,0.62)', 'backdrop-filter:blur(2px)',
        'display:flex', 'align-items:center', 'justify-content:center',
        'padding:16px', 'overflow-y:auto'
      ].join(';');
      overlay.addEventListener('click', (ev) => {
        if (ev.target === overlay && !modalState.ocupado) cerrarModalCuad();
      });
      document.body.appendChild(overlay);
      document.addEventListener('keydown', _onEscModalCuad);
    }
    return overlay;
  }

  function cerrarModalCuad() {
    if (modalState.ocupado) return;
    const overlay = document.getElementById('cuadModalOverlay');
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    document.removeEventListener('keydown', _onEscModalCuad);
    modalState.tipo = null;
  }

  function _renderModalShell(titulo, subtitulo, bodyHtml) {
    const overlay = _asegurarModalCuad();
    overlay.innerHTML = `
      <div style="width:100%;max-width:860px;max-height:92vh;display:flex;flex-direction:column;border-radius:16px;background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);box-shadow:0 24px 55px rgba(15,23,42,0.28);overflow:hidden;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:16px 20px;border-bottom:1px solid var(--border-color,#e2e8f0);background:var(--bg-subtle,#f8fafc);">
          <div>
            <h3 id="cuadModalTitle" style="margin:0;font-size:1.05rem;font-weight:800;color:var(--text-main,#0f172a);">${_esc(titulo)}</h3>
            ${subtitulo ? `<p style="margin:4px 0 0;font-size:0.8rem;color:var(--text-muted,#475569);">${_esc(subtitulo)}</p>` : ''}
          </div>
          <button type="button" onclick="window.cerrarModalCuad && window.cerrarModalCuad()" aria-label="Cerrar ventana" style="min-height:36px;min-width:36px;border-radius:10px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:1rem;font-weight:700;cursor:pointer;">✕</button>
        </div>
        <div id="cuadModalBody" style="padding:18px 20px;overflow-y:auto;flex:1;">
          ${bodyHtml}
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // MODAL 1: ALTA DE AYUDA ECONÓMICA / ORDEN DE COMPRA EN CUAD
  // --------------------------------------------------------------------------
  function _leerValoresFormAlta() {
    const getVal = (id) => {
      const el = document.getElementById(id);
      return el ? String(el.value || '').trim() : '';
    };
    const selFecha = document.getElementById('cuadAltaFecha');
    const fecha = selFecha ? String(selFecha.value || '').trim() : '';
    const periodoDesc = selFecha && selFecha.selectedOptions && selFecha.selectedOptions[0]
      ? String(selFecha.selectedOptions[0].getAttribute('data-desc') || selFecha.selectedOptions[0].textContent || '').trim()
      : '';
    const selServ = document.getElementById('cuadAltaServicio');
    const svrId = selServ ? String(selServ.value || '1').trim() : '1';
    const svrNombre = selServ && selServ.selectedOptions && selServ.selectedOptions[0]
      ? String(selServ.selectedOptions[0].getAttribute('data-nombre') || selServ.selectedOptions[0].textContent || 'Préstamo P.').trim()
      : 'Préstamo P.';

    const cuotas = parseInt(getVal('cuadAltaCuotas'), 10) || 0;
    const importeCuota = _round2(Number(getVal('cuadAltaImporteCuota')) || 0);
    const capital = _round2(Number(getVal('cuadAltaCapital')) || 0);
    const tasa = _round2(Number(getVal('cuadAltaTasa')) || 0);
    const sellado = _round2(Number(getVal('cuadAltaSellado')) || 0);
    const gastos = _round2(Number(getVal('cuadAltaGastos')) || 0);
    const desembolso = _round2(capital - sellado - gastos);
    const totalFinanciado = _round2(cuotas * importeCuota);
    const conCod = getVal('cuadAltaConCod');
    const observacion = getVal('cuadAltaObservacion');

    // Leer filas editadas de apertura si existen en DOM
    let detalleCuotas = null;
    const tbodyAp = document.getElementById('tbodyCuadAltaApertura');
    if (tbodyAp && cuotas > 0) {
      const trs = tbodyAp.querySelectorAll('tr[data-cuota-idx]');
      if (trs.length === cuotas) {
        detalleCuotas = Array.from(trs).map((tr, i) => {
          const inpC = tr.querySelector('input[data-campo="capital"]');
          const inpG = tr.querySelector('input[data-campo="gastos"]');
          return {
            cuota: i + 1,
            capital: _round2(Number(inpC && inpC.value) || 0),
            gastos: _round2(Number(inpG && inpG.value) || 0)
          };
        });
      }
    }

    return {
      dni: (modalState.alta.empleado && (modalState.alta.empleado.documento || modalState.alta.empleado.dni_consultado)) || _soloDigitos(modalState.alta.prefill.dni),
      empId: modalState.alta.empleado ? modalState.alta.empleado.emp_id : null,
      fecha,
      periodoDesc,
      svrId,
      svrNombre,
      conCod,
      svrCod: conCod,
      cuotas,
      importeCuota,
      capital,
      tasa,
      sellado,
      gastos,
      desembolso,
      totalFinanciado,
      observacion,
      detalleCuotas
    };
  }

  function _renderTablaAperturaAlta(cuotas, importeCuota, capital, gastos) {
    const tbody = document.getElementById('tbodyCuadAltaApertura');
    if (!tbody) return;
    const filas = calcularAperturaCuotasUi(cuotas, importeCuota, capital, gastos);
    if (!filas.length) {
      tbody.innerHTML = '<tr><td colspan="4" style="padding:10px;text-align:center;color:var(--text-muted,#64748b);font-size:0.78rem;">Completá Cuotas e Importe Cuota para generar la apertura.</td></tr>';
      return;
    }
    tbody.innerHTML = filas.map((f) => `
      <tr data-cuota-idx="${f.cuota}" style="border-bottom:1px solid var(--border-color,#e2e8f0);">
        <td class="tabular-nums" style="padding:5px 8px;font-weight:700;font-size:0.78rem;">#${f.cuota}</td>
        <td style="padding:4px 8px;"><input type="number" step="0.01" min="0" data-campo="capital" value="${f.capital.toFixed(2)}" aria-label="Capital cuota ${f.cuota}" class="tabular-nums" style="width:115px;padding:4px 6px;border-radius:6px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.78rem;"/></td>
        <td style="padding:4px 8px;"><input type="number" step="0.01" min="0" data-campo="gastos" value="${f.gastos.toFixed(2)}" aria-label="Gastos cuota ${f.cuota}" class="tabular-nums" style="width:115px;padding:4px 6px;border-radius:6px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.78rem;"/></td>
        <td class="tabular-nums" style="padding:5px 8px;font-size:0.78rem;font-weight:600;color:var(--text-muted,#475569);">${_esc(_formatPesosAr(f.capital + f.gastos))}</td>
      </tr>
    `).join('');
  }

  function cuadAltaRecalcular(regenerarApertura = true) {
    const v = _leerValoresFormAlta();
    const elDes = document.getElementById('cuadAltaDesembolsoVal');
    const elTot = document.getElementById('cuadAltaTotalVal');
    const elWarn = document.getElementById('cuadAltaCupoWarn');
    if (elDes) elDes.textContent = _formatPesosAr(v.desembolso);
    if (elTot) elTot.textContent = _formatPesosAr(v.totalFinanciado);

    const disp = modalState.alta.empleado && modalState.alta.empleado.disponible != null
      ? Number(modalState.alta.empleado.disponible)
      : null;
    if (elWarn) {
      if (disp !== null && v.importeCuota > disp) {
        elWarn.style.display = 'block';
        elWarn.innerHTML = `⚠️ El importe de cuota (<strong class="tabular-nums">${_esc(_formatPesosAr(v.importeCuota))}</strong>) supera el disponible actual en CUAD (<strong class="tabular-nums">${_esc(_formatPesosAr(disp))}</strong>).`;
      } else {
        elWarn.style.display = 'none';
      }
    }
    if (regenerarApertura) {
      _renderTablaAperturaAlta(v.cuotas, v.importeCuota, v.capital, v.gastos);
    }
  }

  function _renderModalAltaBody() {
    const st = modalState.alta;
    const emp = st.empleado;
    const form = st.formulario;
    const pre = st.prefill || {};

    if (!emp || !form) {
      _renderModalShell(
        '➕ Alta de Ayuda Económica / Orden de Compra en CUAD',
        'Cargá el DNI del asociado para obtener períodos, servicio y código correlativo directo desde CUAD.',
        `
          <div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;">
            <div style="flex:1;min-width:180px;">
              <label for="inpCuadAltaBuscarDni" style="display:block;font-size:0.76rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">DNI del Asociado</label>
              <input type="text" id="inpCuadAltaBuscarDni" class="tabular-nums" inputmode="numeric" value="${_esc(_soloDigitos(pre.dni))}" placeholder="Ej: 24399734" style="width:100%;min-height:38px;padding:0.45rem 0.7rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.86rem;"/>
            </div>
            <button type="button" onclick="window.cuadAltaPrepararPorDni && window.cuadAltaPrepararPorDni()" style="min-height:38px;padding:0.5rem 1rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">🔍 Cargar Formulario CUAD</button>
          </div>
          <div id="cuadAltaEstadoCarga" style="margin-top:12px;font-size:0.82rem;color:var(--text-muted,#475569);"></div>
        `
      );
      return;
    }

    if (st.resultado && st.resultado.ok) {
      const r = st.resultado;
      const empAct = r.empleado || emp;
      _renderModalShell(
        '✅ Alta Registrada en Sistema CUAD',
        `${empAct.apellido_nombre || pre.apellidoNombre || ''} · DNI ${empAct.documento || empAct.dni_consultado || pre.dni}`,
        `
          <div style="padding:16px;border-radius:12px;border:1px solid #a7f3d0;background:#ecfdf5;color:#065f46;margin-bottom:14px;">
            <div style="font-weight:800;font-size:0.98rem;">Operación registrada correctamente en CUAD Paraná</div>
            <div class="tabular-nums" style="margin-top:8px;display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;font-size:0.84rem;">
              <div>Comprobante CUAD: <strong>#${_esc(r.trc_id || '—')}</strong></div>
              <div>Clave / Código: <strong>${_esc(r.clave || '—')}</strong></div>
              <div>Plan: <strong>${_esc(r.cuotas)} × ${_esc(_formatPesosAr(r.importe_cuota))}</strong></div>
              <div>Nuevo Disponible: <strong>${_esc(_formatPesosAr(empAct.disponible))}</strong></div>
            </div>
            ${r.auditoria && r.auditoria.tabla_pendiente ? '<div style="margin-top:8px;font-size:0.76rem;color:#92400e;">ℹ️ Ejecutá <code>supabase_cuad_operaciones.sql</code> en Supabase para guardar el historial permanente de operaciones CUAD.</div>' : ''}
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
            <button type="button" onclick="window.abrirModalOrdenesCuad && window.abrirModalOrdenesCuad('${_esc(empAct.documento || empAct.dni_consultado || pre.dni)}','${_esc(empAct.apellido_nombre || '')}')" style="min-height:38px;padding:0.45rem 0.95rem;border-radius:9px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;font-weight:700;cursor:pointer;">🧾 Ver Órdenes MODELO</button>
            <button type="button" onclick="window.cerrarModalCuad && window.cerrarModalCuad()" style="min-height:38px;padding:0.45rem 1.1rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">Listo</button>
          </div>
        `
      );
      return;
    }

    const dispColor = (emp.tiene_disponible && emp.disponible > 0) ? '#059669' : '#b45309';
    const periodosOpts = (form.periodos && form.periodos.length
      ? form.periodos
      : [{ fecha: form.fecha || '', descripcion: form.periodo_desc || form.fecha || 'Período vigente' }]
    ).map((p) => `<option value="${_esc(p.fecha)}" data-desc="${_esc(p.descripcion)}" ${p.fecha === form.fecha ? 'selected' : ''}>${_esc(p.descripcion)} (${_esc(p.fecha)})</option>`).join('');

    const serviciosOpts = (form.servicios && form.servicios.length
      ? form.servicios
      : [{ id: form.svr_id || '1', nombre: form.svr_nombre || 'Préstamo P.' }]
    ).map((s) => `<option value="${_esc(s.id)}" data-nombre="${_esc(s.nombre)}" ${String(s.id) === String(form.svr_id) ? 'selected' : ''}>${_esc(s.nombre)} (ID ${_esc(s.id)})</option>`).join('');

    const cuotasVal = pre.cuotas != null && Number(pre.cuotas) > 0 ? String(parseInt(pre.cuotas, 10)) : '';
    const impVal = pre.importeCuota != null && Number(pre.importeCuota) > 0 ? Number(pre.importeCuota).toFixed(2) : '';
    const capVal = pre.capital != null && Number(pre.capital) >= 0 ? Number(pre.capital).toFixed(2) : '';
    const obsVal = pre.observacion ? String(pre.observacion).slice(0, 250) : '';

    const inpStyle = 'width:100%;min-height:38px;padding:0.42rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.84rem;';
    const lblStyle = 'display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;';

    _renderModalShell(
      '➕ Alta de Ayuda Económica / Orden de Compra en CUAD',
      `${emp.apellido_nombre || pre.apellidoNombre || 'Asociado'} · DNI ${emp.documento || emp.dni_consultado || pre.dni}${emp.nro_legajo ? ' · Legajo ' + emp.nro_legajo : ''}`,
      `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;padding:12px 14px;border-radius:12px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-subtle,#f8fafc);margin-bottom:14px;">
          <div>
            <div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Disponible CUAD</div>
            <div class="tabular-nums" style="font-size:1.15rem;font-weight:800;color:${dispColor};">${_esc(_formatPesosAr(emp.disponible))}</div>
          </div>
          <div>
            <div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Cupo / Afectado</div>
            <div class="tabular-nums" style="font-size:0.84rem;font-weight:700;color:var(--text-main,#0f172a);margin-top:3px;">${_esc(_formatPesosAr(emp.cupo))} / ${_esc(_formatPesosAr(emp.afectado))}</div>
          </div>
          <div>
            <div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Deuda Total</div>
            <div class="tabular-nums" style="font-size:0.84rem;font-weight:700;color:var(--text-main,#0f172a);margin-top:3px;">${_esc(_formatPesosAr(emp.deuda))}</div>
          </div>
          <div>
            <div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Estado CUAD</div>
            <div style="margin-top:3px;">${_badgeEstadoHtml(emp.estado)}</div>
          </div>
        </div>

        ${emp.suspendido ? '<div style="padding:10px 12px;border-radius:10px;border:1px solid #fecaca;background:#fef2f2;color:#991b1b;font-size:0.82rem;font-weight:700;margin-bottom:12px;">⛔ Este asociado figura SUSPENDIDO en CUAD para altas de descuentos.</div>' : ''}

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;">
          <div>
            <label for="cuadAltaFecha" style="${lblStyle}">Período de Inicio</label>
            <select id="cuadAltaFecha" style="${inpStyle}">${periodosOpts}</select>
          </div>
          <div>
            <label for="cuadAltaServicio" style="${lblStyle}">Tipo de Servicio</label>
            <select id="cuadAltaServicio" style="${inpStyle}">${serviciosOpts}</select>
          </div>
          <div>
            <label for="cuadAltaConCod" style="${lblStyle}">Código / Clave Préstamo</label>
            <input type="text" id="cuadAltaConCod" class="tabular-nums" value="${_esc(form.con_cod || '')}" placeholder="Correlativo CUAD" style="${inpStyle}"/>
          </div>
          <div>
            <label for="cuadAltaCuotas" style="${lblStyle}">Cantidad de Cuotas *</label>
            <input type="number" id="cuadAltaCuotas" class="tabular-nums" min="1" max="120" step="1" value="${_esc(cuotasVal)}" oninput="window.cuadAltaRecalcular && window.cuadAltaRecalcular(true)" placeholder="Ej: 12" style="${inpStyle}"/>
          </div>
          <div>
            <label for="cuadAltaImporteCuota" style="${lblStyle}">Importe Cuota ($) *</label>
            <input type="number" id="cuadAltaImporteCuota" class="tabular-nums" min="0.01" step="0.01" value="${_esc(impVal)}" oninput="window.cuadAltaRecalcular && window.cuadAltaRecalcular(true)" placeholder="Ej: 25000.00" style="${inpStyle}"/>
          </div>
          <div>
            <label for="cuadAltaCapital" style="${lblStyle}">Capital ($) *</label>
            <input type="number" id="cuadAltaCapital" class="tabular-nums" min="0" step="0.01" value="${_esc(capVal)}" oninput="window.cuadAltaRecalcular && window.cuadAltaRecalcular(true)" placeholder="Ej: 200000.00" style="${inpStyle}"/>
          </div>
          <div>
            <label for="cuadAltaTasa" style="${lblStyle}">TNA (%)</label>
            <input type="number" id="cuadAltaTasa" class="tabular-nums" min="0" step="0.01" value="${_esc(pre.tasa != null ? pre.tasa : '0')}" style="${inpStyle}"/>
          </div>
          <div>
            <label for="cuadAltaSellado" style="${lblStyle}">Sellado ($)</label>
            <input type="number" id="cuadAltaSellado" class="tabular-nums" min="0" step="0.01" value="${_esc(pre.sellado != null ? pre.sellado : '0')}" oninput="window.cuadAltaRecalcular && window.cuadAltaRecalcular(false)" style="${inpStyle}"/>
          </div>
          <div>
            <label for="cuadAltaGastos" style="${lblStyle}">Gastos ($)</label>
            <input type="number" id="cuadAltaGastos" class="tabular-nums" min="0" step="0.01" value="${_esc(pre.gastos != null ? pre.gastos : '0')}" oninput="window.cuadAltaRecalcular && window.cuadAltaRecalcular(true)" style="${inpStyle}"/>
          </div>
        </div>

        <div style="margin-top:12px;">
          <label for="cuadAltaObservacion" style="${lblStyle}">Observación (opcional, máx. 250 caracteres)</label>
          <input type="text" id="cuadAltaObservacion" maxlength="250" value="${_esc(obsVal)}" placeholder="Ej: Ayuda Económica / Orden de Compra Mutual Modelo" style="${inpStyle}"/>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin-top:12px;padding:10px 14px;border-radius:10px;background:var(--bg-subtle,#f8fafc);border:1px solid var(--border-color,#e2e8f0);">
          <div>
            <div style="font-size:0.72rem;font-weight:700;color:var(--text-muted,#64748b);">DESEMBOLSO NETO (Capital − Sellado − Gastos)</div>
            <div id="cuadAltaDesembolsoVal" class="tabular-nums" style="font-size:1rem;font-weight:800;color:var(--text-main,#0f172a);margin-top:2px;">$ 0,00</div>
          </div>
          <div>
            <div style="font-size:0.72rem;font-weight:700;color:var(--text-muted,#64748b);">TOTAL FINANCIADO (Cuotas × Imp. Cuota)</div>
            <div id="cuadAltaTotalVal" class="tabular-nums" style="font-size:1rem;font-weight:800;color:#135596;margin-top:2px;">$ 0,00</div>
          </div>
        </div>

        <div id="cuadAltaCupoWarn" style="display:none;margin-top:10px;padding:9px 12px;border-radius:9px;border:1px solid #fde68a;background:#fffbeb;color:#92400e;font-size:0.8rem;"></div>

        <details id="cuadAltaAperturaAccordion" class="ui-accordion" style="margin-top:12px;border:1px solid var(--border-color,#cbd5e1);border-radius:10px;padding:8px 12px;">
          <summary style="font-size:0.8rem;font-weight:700;cursor:pointer;color:var(--text-main,#0f172a);">Apertura por cuota (Capital / Gastos — opcional, cálculo automático)</summary>
          <div class="ui-accordion-body" style="margin-top:10px;max-height:220px;overflow-y:auto;">
            <table style="width:100%;border-collapse:collapse;text-align:left;">
              <thead>
                <tr style="border-bottom:1px solid var(--border-color,#cbd5e1);font-size:0.72rem;color:var(--text-muted,#475569);text-transform:uppercase;">
                  <th style="padding:4px 8px;">Cuota</th>
                  <th style="padding:4px 8px;">Capital ($)</th>
                  <th style="padding:4px 8px;">Gastos ($)</th>
                  <th style="padding:4px 8px;">Total Cuota</th>
                </tr>
              </thead>
              <tbody id="tbodyCuadAltaApertura"></tbody>
            </table>
          </div>
        </details>

        <div id="cuadAltaControlFeedback" style="display:none;margin-top:12px;padding:10px 12px;border-radius:10px;font-size:0.82rem;font-weight:600;"></div>

        <div id="cuadAltaConfirmBox" style="display:none;margin-top:14px;padding:14px;border-radius:12px;border:2px solid #f59e0b;background:#fffbeb;color:#78350f;"></div>

        <div id="cuadAltaFooterActions" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:16px;padding-top:12px;border-top:1px solid var(--border-color,#e2e8f0);">
          <button type="button" id="btnCuadAltaControlar" onclick="window.cuadAltaControlarCupo && window.cuadAltaControlarCupo()" style="min-height:38px;padding:0.45rem 0.9rem;border-radius:9px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;font-weight:700;cursor:pointer;">🛡️ Controlar Cupo en CUAD</button>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" onclick="window.cerrarModalCuad && window.cerrarModalCuad()" style="min-height:38px;padding:0.45rem 0.9rem;border-radius:9px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;font-weight:700;cursor:pointer;">Cancelar</button>
            <button type="button" id="btnCuadAltaRevisar" ${emp.suspendido ? 'disabled' : ''} onclick="window.cuadAltaPasoConfirmar && window.cuadAltaPasoConfirmar()" style="min-height:38px;padding:0.45rem 1.05rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;${emp.suspendido ? 'opacity:0.5;cursor:not-allowed;' : ''}">Revisar y Confirmar Alta →</button>
          </div>
        </div>
      `
    );
    cuadAltaRecalcular(true);
  }

  async function cuadAltaPrepararPorDni(dniOverride) {
    const inp = document.getElementById('inpCuadAltaBuscarDni');
    const dni = _soloDigitos(dniOverride !== undefined ? dniOverride : (inp && inp.value));
    if (!dni) {
      _toast('Ingresá un DNI válido para cargar el formulario de Alta CUAD.');
      return;
    }
    modalState.alta.prefill.dni = dni;
    modalState.ocupado = true;
    _renderModalShell(
      '➕ Alta de Ayuda Económica / Orden de Compra en CUAD',
      `Consultando CUAD Paraná para DNI ${dni}...`,
      '<div style="padding:2rem;text-align:center;color:var(--text-muted,#475569);font-size:0.88rem;">⏳ Conectando con Sistema CUAD para obtener disponible, períodos vigentes y código correlativo...</div>'
    );
    try {
      const resp = await fetchConTimeout(`${_apiBase()}/api/cuad/alta/preparar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dni })
      }, 45000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        throw new Error(data.detail || data.mensaje || ('HTTP ' + resp.status));
      }
      modalState.alta.empleado = data.empleado;
      modalState.alta.formulario = data.formulario;
      modalState.alta.resultado = null;
      if (data.empleado && data.empleado.encontrado) {
        _fusionarEnEstado([data.empleado]);
        renderTablaEvaluacionesCuad();
      }
      _renderModalAltaBody();
    } catch (err) {
      modalState.alta.empleado = null;
      modalState.alta.formulario = null;
      _renderModalAltaBody();
      const elEst = document.getElementById('cuadAltaEstadoCarga');
      if (elEst) {
        elEst.innerHTML = `<div style="padding:10px 12px;border-radius:9px;border:1px solid #fecaca;background:#fef2f2;color:#991b1b;">❌ ${_esc((err && err.message) || 'Error conectando con CUAD')}</div>`;
      }
    } finally {
      modalState.ocupado = false;
    }
  }

  function abrirModalAltaCuad(prefill) {
    if (!_puedeOperarCuad()) {
      _toast('⛔ Solo perfiles Admin y Analista pueden operar Altas en CUAD.');
      return;
    }
    const pre = (prefill && typeof prefill === 'object') ? Object.assign({}, prefill) : {};
    modalState.tipo = 'alta';
    modalState.alta = {
      prefill: pre,
      empleado: null,
      formulario: null,
      pasoConfirmar: false,
      controlRes: null,
      resultado: null,
      aperturaCustom: null
    };
    const dniClean = _soloDigitos(pre.dni);
    if (dniClean) {
      cuadAltaPrepararPorDni(dniClean);
    } else {
      _renderModalAltaBody();
    }
  }

  async function cuadAltaControlarCupo() {
    const v = _leerValoresFormAlta();
    const box = document.getElementById('cuadAltaControlFeedback');
    const btn = document.getElementById('btnCuadAltaControlar');
    if (v.cuotas < 1 || v.importeCuota <= 0 || !v.fecha) {
      _toast('Completá Período, Cuotas e Importe Cuota antes de controlar cupo.');
      return;
    }
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Controlando en CUAD...'; }
    try {
      const resp = await fetchConTimeout(`${_apiBase()}/api/cuad/alta/controlar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dni: v.dni,
          fecha: v.fecha,
          cuotas: v.cuotas,
          importeCuota: v.importeCuota,
          empId: v.empId
        })
      }, 45000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.detail || ('HTTP ' + resp.status));
      if (box) {
        box.style.display = 'block';
        if (data.aprobado) {
          box.style.background = '#ecfdf5';
          box.style.border = '1px solid #a7f3d0';
          box.style.color = '#065f46';
          box.textContent = '✅ ' + (data.mensaje || 'Control de cupo aprobado por CUAD.');
        } else {
          box.style.background = '#fef2f2';
          box.style.border = '1px solid #fecaca';
          box.style.color = '#991b1b';
          box.textContent = '⛔ ' + (data.mensaje || 'Control de cupo denegado por CUAD.');
        }
      }
    } catch (err) {
      if (box) {
        box.style.display = 'block';
        box.style.background = '#fef2f2';
        box.style.border = '1px solid #fecaca';
        box.style.color = '#991b1b';
        box.textContent = '❌ Error en control de cupo: ' + ((err && err.message) || 'Error de conexión');
      }
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🛡️ Controlar Cupo en CUAD'; }
    }
  }

  function cuadAltaPasoConfirmar() {
    const v = _leerValoresFormAlta();
    if (!v.fecha) { _toast('Seleccioná el período de inicio.'); return; }
    if (v.cuotas < 1 || v.cuotas > 120) { _toast('La cantidad de cuotas debe estar entre 1 y 120.'); return; }
    if (v.importeCuota <= 0) { _toast('El importe de cuota debe ser mayor a 0.'); return; }
    if (v.capital < 0) { _toast('El capital no puede ser negativo.'); return; }

    const box = document.getElementById('cuadAltaConfirmBox');
    const emp = modalState.alta.empleado || {};
    if (!box) return;
    box.style.display = 'block';
    box.innerHTML = `
      <div style="font-weight:800;font-size:0.9rem;margin-bottom:6px;">⚠️ Paso 2 de 2 — Confirmar Alta Real en Sistema CUAD</div>
      <div class="tabular-nums" style="font-size:0.82rem;line-height:1.55;">
        Estás por registrar un descuento en <strong>CUAD Municipalidad de Paraná</strong> para <strong>${_esc(emp.apellido_nombre || v.dni)}</strong> (DNI <strong>${_esc(v.dni)}</strong>):<br/>
        • Servicio: <strong>${_esc(v.svrNombre)}</strong> · Código/Clave: <strong>${_esc(v.conCod || 'Automático')}</strong> · Inicio: <strong>${_esc(v.periodoDesc)} (${_esc(v.fecha)})</strong><br/>
        • Plan: <strong>${v.cuotas} cuotas de ${_esc(_formatPesosAr(v.importeCuota))}</strong> (Total: <strong>${_esc(_formatPesosAr(v.totalFinanciado))}</strong>)<br/>
        • Capital: <strong>${_esc(_formatPesosAr(v.capital))}</strong> · Desembolso Neto: <strong>${_esc(_formatPesosAr(v.desembolso))}</strong>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;flex-wrap:wrap;">
        <button type="button" onclick="document.getElementById('cuadAltaConfirmBox').style.display='none'" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:1px solid #d97706;background:#ffffff;color:#78350f;font-size:0.8rem;font-weight:700;cursor:pointer;">← Volver a editar</button>
        <button type="button" id="btnCuadAltaConfirmarFinal" onclick="window.cuadAltaConfirmarEnvio && window.cuadAltaConfirmarEnvio()" style="min-height:36px;padding:0.4rem 1.05rem;border-radius:8px;border:none;background:#059669;color:#ffffff;font-size:0.82rem;font-weight:800;cursor:pointer;">✅ Confirmar y Registrar Alta en CUAD</button>
      </div>
    `;
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function cuadAltaConfirmarEnvio() {
    if (modalState.ocupado) return;
    const v = _leerValoresFormAlta();
    const btn = document.getElementById('btnCuadAltaConfirmarFinal');
    modalState.ocupado = true;
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Registrando en CUAD...'; }
    try {
      const resp = await fetchConTimeout(`${_apiBase()}/api/cuad/alta/registrar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dni: v.dni,
          fecha: v.fecha,
          periodoDesc: v.periodoDesc,
          cuotas: v.cuotas,
          importeCuota: v.importeCuota,
          capital: v.capital,
          tasa: v.tasa,
          sellado: v.sellado,
          gastos: v.gastos,
          desembolso: v.desembolso,
          svrId: v.svrId,
          svrNombre: v.svrNombre,
          conCod: v.conCod,
          svrCod: v.svrCod,
          observacion: v.observacion,
          detalleCuotas: v.detalleCuotas,
          confirmado: true
        })
      }, 60000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.detail || data.mensaje || ('HTTP ' + resp.status));

      if (data.ok) {
        modalState.alta.resultado = data;
        if (data.empleado && data.empleado.encontrado) {
          _fusionarEnEstado([data.empleado]);
          renderTablaEvaluacionesCuad();
        }
        _toast(`✅ Alta registrada en CUAD (Comprobante #${data.trc_id || 'OK'}).`);
        modalState.ocupado = false;
        _renderModalAltaBody();
        return;
      }

      const box = document.getElementById('cuadAltaControlFeedback');
      if (box) {
        box.style.display = 'block';
        box.style.background = '#fef2f2';
        box.style.border = '1px solid #fecaca';
        box.style.color = '#991b1b';
        box.textContent = '⛔ CUAD rechazó el alta: ' + (data.mensaje || data.estado || 'Operación denegada');
      }
      _toast('⛔ CUAD rechazó el alta: ' + (data.mensaje || 'Denegado'));
    } catch (err) {
      _toast('❌ Error registrando Alta CUAD: ' + ((err && err.message) || 'Error de conexión'));
    } finally {
      modalState.ocupado = false;
      if (btn) { btn.disabled = false; btn.textContent = '✅ Confirmar y Registrar Alta en CUAD'; }
    }
  }

  // --------------------------------------------------------------------------
  // MODAL 2: ÓRDENES MODELO (POR CLAVE) Y CANCELACIÓN DE CUOTAS
  // --------------------------------------------------------------------------
  function _renderModalOrdenesBody() {
    const st = modalState.ordenes;
    const emp = st.empleado;
    const qClave = String(st.filtroClave || '').trim().toLowerCase();
    const filtradas = (st.lista || []).filter((o) => {
      if (!qClave) return true;
      const hay = `${o.clave || ''} ${o.servicio || ''} ${o.fecha || ''} ${o.con_id || ''}`.toLowerCase();
      return hay.includes(qClave);
    });

    const ordenesRowsHtml = !filtradas.length
      ? `<tr><td colspan="7" style="padding:18px;text-align:center;color:var(--text-muted,#64748b);font-size:0.82rem;">${st.lista.length ? 'Ninguna orden coincide con la Clave buscada.' : 'No se encontraron órdenes de entidad MODELO para este asociado.'}</td></tr>`
      : filtradas.map((o) => {
          const activaRow = st.ordenActiva && Number(st.ordenActiva.con_id) === Number(o.con_id);
          const bgRow = activaRow ? 'background:rgba(19,85,150,0.09);' : '';
          return `
            <tr onclick="window.cuadOrdenesSeleccionarOrden && window.cuadOrdenesSeleccionarOrden(${Number(o.con_id)})" style="cursor:pointer;border-bottom:1px solid var(--border-color,#e2e8f0);${bgRow}">
              <td class="tabular-nums" style="padding:8px;font-family:var(--font-mono,monospace);font-weight:800;color:#135596;font-size:0.84rem;">${_esc(o.clave || ('#' + o.con_id))}</td>
              <td class="tabular-nums" style="padding:8px;font-size:0.8rem;">${_esc(o.fecha || '—')}</td>
              <td style="padding:8px;font-size:0.8rem;">${_esc(o.servicio || '—')}</td>
              <td class="tabular-nums" style="padding:8px;font-size:0.8rem;text-align:center;">${o.cuotas != null ? _esc(o.cuotas) : '—'}</td>
              <td class="tabular-nums" style="padding:8px;font-size:0.8rem;text-align:right;">${_esc(_formatPesosAr(o.importe_cuota))}</td>
              <td class="tabular-nums" style="padding:8px;font-size:0.8rem;font-weight:700;text-align:right;color:${(o.saldo || 0) > 0 ? '#b45309' : '#059669'};">${_esc(_formatPesosAr(o.saldo))}</td>
              <td style="padding:8px;text-align:right;">
                <button type="button" onclick="event.stopPropagation();window.cuadOrdenesSeleccionarOrden && window.cuadOrdenesSeleccionarOrden(${Number(o.con_id)})" style="min-height:32px;padding:0.25rem 0.65rem;border-radius:7px;border:1px solid ${activaRow ? '#135596' : 'var(--border-color,#cbd5e1)'};background:${activaRow ? '#135596' : 'var(--bg-surface,#ffffff)'};color:${activaRow ? '#ffffff' : 'var(--text-main,#0f172a)'};font-size:0.74rem;font-weight:700;cursor:pointer;">${activaRow ? '✓ Cuotas' : 'Ver Cuotas'}</button>
              </td>
            </tr>
          `;
        }).join('');

    let cuotasPanelHtml = '';
    if (st.ordenActiva) {
      const ord = st.ordenActiva;
      if (st.cargandoCuotas) {
        cuotasPanelHtml = '<div style="margin-top:16px;padding:18px;border-radius:12px;border:1px solid var(--border-color,#cbd5e1);text-align:center;color:var(--text-muted,#475569);font-size:0.84rem;">⏳ Cargando cuotas de la orden Clave ' + _esc(ord.clave) + '...</div>';
      } else {
        const cuotasSelObjs = st.cuotas.filter((c) => st.seleccionadas.has(Number(c.cuc_id)));
        const totalSel = _round2(cuotasSelObjs.reduce((acc, c) => acc + (Number(c.saldo) || 0), 0));
        const pendientesCount = st.cuotas.filter((c) => c.cancelable).length;

        const cuotasRows = !st.cuotas.length
          ? '<tr><td colspan="7" style="padding:14px;text-align:center;color:var(--text-muted,#64748b);font-size:0.8rem;">No se encontraron cuotas para esta orden.</td></tr>'
          : st.cuotas.map((c) => {
              const checked = st.seleccionadas.has(Number(c.cuc_id));
              const disabled = !c.cancelable;
              return `
                <tr style="border-bottom:1px solid var(--border-color,#e2e8f0);${disabled ? 'opacity:0.55;' : ''}">
                  <td style="padding:7px 8px;text-align:center;">
                    <input type="checkbox" aria-label="Seleccionar cuota ${ _esc(c.nro_cuota) } período ${ _esc(c.periodo) }" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''} onchange="window.cuadOrdenesToggleCuota && window.cuadOrdenesToggleCuota(${Number(c.cuc_id)}, this.checked)" style="width:16px;height:16px;cursor:${disabled ? 'not-allowed' : 'pointer'};"/>
                  </td>
                  <td class="tabular-nums" style="padding:7px 8px;font-weight:700;font-size:0.8rem;">${_esc(c.nro_cuota)}</td>
                  <td class="tabular-nums" style="padding:7px 8px;font-size:0.8rem;">${_esc(c.periodo)}</td>
                  <td class="tabular-nums" style="padding:7px 8px;font-size:0.8rem;text-align:right;">${_esc(_formatPesosAr(c.importe_cuota))}</td>
                  <td class="tabular-nums" style="padding:7px 8px;font-size:0.8rem;text-align:right;">${_esc(_formatPesosAr(c.importe_pagado))}</td>
                  <td class="tabular-nums" style="padding:7px 8px;font-size:0.8rem;font-weight:700;text-align:right;color:${c.saldo > 0 ? '#b45309' : '#059669'};">${_esc(_formatPesosAr(c.saldo))}</td>
                  <td style="padding:7px 8px;font-size:0.76rem;">
                    <span style="display:inline-block;padding:2px 8px;border-radius:999px;font-weight:700;background:${c.cancelable ? '#fffbeb' : '#ecfdf5'};color:${c.cancelable ? '#92400e' : '#065f46'};border:1px solid ${c.cancelable ? '#fde68a' : '#a7f3d0'};">${_esc(c.estado || (c.cancelable ? 'Pendiente' : 'Cancelada'))}</span>
                  </td>
                </tr>
              `;
            }).join('');

        cuotasPanelHtml = `
          <div style="margin-top:16px;border:1px solid var(--border-color,#cbd5e1);border-radius:12px;padding:14px;background:var(--bg-subtle,#f8fafc);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
              <div>
                <h4 style="margin:0;font-size:0.92rem;font-weight:800;color:var(--text-main,#0f172a);">Cuotas de Orden Clave <span class="tabular-nums" style="color:#135596;">${_esc(ord.clave || ord.con_id)}</span></h4>
                <div class="tabular-nums" style="font-size:0.76rem;color:var(--text-muted,#475569);margin-top:2px;">${_esc(ord.servicio)} · Fecha ${_esc(ord.fecha)} · Pendientes cancelables: <strong>${pendientesCount}</strong> de ${st.cuotas.length}</div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" onclick="window.cuadOrdenesSeleccionarPendientes && window.cuadOrdenesSeleccionarPendientes(true)" style="min-height:34px;padding:0.3rem 0.7rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.75rem;font-weight:700;cursor:pointer;">☑ Seleccionar pendientes</button>
                <button type="button" onclick="window.cuadOrdenesSeleccionarPendientes && window.cuadOrdenesSeleccionarPendientes(false)" style="min-height:34px;padding:0.3rem 0.7rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.75rem;font-weight:700;cursor:pointer;">☐ Limpiar</button>
              </div>
            </div>

            <div style="overflow-x:auto;max-height:240px;overflow-y:auto;background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#e2e8f0);border-radius:9px;">
              <table style="width:100%;border-collapse:collapse;text-align:left;">
                <thead>
                  <tr style="border-bottom:1px solid var(--border-color,#cbd5e1);background:var(--bg-subtle,#f8fafc);font-size:0.72rem;color:var(--text-muted,#475569);text-transform:uppercase;">
                    <th style="padding:7px 8px;text-align:center;">Sel.</th>
                    <th style="padding:7px 8px;">Cuota</th>
                    <th style="padding:7px 8px;">Período</th>
                    <th style="padding:7px 8px;text-align:right;">Imp. Cuota</th>
                    <th style="padding:7px 8px;text-align:right;">Pagado</th>
                    <th style="padding:7px 8px;text-align:right;">Saldo</th>
                    <th style="padding:7px 8px;">Estado</th>
                  </tr>
                </thead>
                <tbody>${cuotasRows}</tbody>
              </table>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-top:12px;">
              <div style="flex:1;min-width:200px;">
                <label for="inpCuadCancelObs" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Motivo / Observación de cancelación (opcional)</label>
                <input type="text" id="inpCuadCancelObs" maxlength="250" placeholder="Ej: Cancelación anticipada solicitada por asociado" style="width:100%;min-height:36px;padding:0.4rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;"/>
              </div>
              <div style="text-align:right;">
                <div class="tabular-nums" style="font-size:0.76rem;color:var(--text-muted,#475569);">Cuotas seleccionadas: <strong>${cuotasSelObjs.length}</strong></div>
                <div class="tabular-nums" style="font-size:1.05rem;font-weight:800;color:#b91c1c;">Total a Cancelar: ${_esc(_formatPesosAr(totalSel))}</div>
              </div>
              <button type="button" id="btnCuadSolicitarCancel" ${cuotasSelObjs.length === 0 ? 'disabled' : ''} onclick="window.cuadOrdenesPasoConfirmarCancel && window.cuadOrdenesPasoConfirmarCancel()" style="min-height:38px;padding:0.45rem 1rem;border-radius:9px;border:none;background:#b91c1c;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;${cuotasSelObjs.length === 0 ? 'opacity:0.45;cursor:not-allowed;' : ''}">🗑️ Solicitar Cancelación →</button>
            </div>

            <div id="cuadCancelConfirmBox" style="display:none;margin-top:12px;padding:14px;border-radius:10px;border:2px solid #dc2626;background:#fef2f2;color:#7f1d1d;"></div>
          </div>
        `;
      }
    }

    const bannerCancelHtml = st.resultadoCancel
      ? `<div style="margin-bottom:12px;padding:12px 14px;border-radius:10px;border:1px solid ${st.resultadoCancel.ok ? '#a7f3d0' : '#fecaca'};background:${st.resultadoCancel.ok ? '#ecfdf5' : '#fef2f2'};color:${st.resultadoCancel.ok ? '#065f46' : '#991b1b'};font-size:0.82rem;font-weight:700;">
          ${st.resultadoCancel.ok
            ? `✅ Cancelación registrada en CUAD · Comprobante #${_esc(st.resultadoCancel.trc_id || 'OK')} · Total cancelado: <span class="tabular-nums">${_esc(_formatPesosAr(st.resultadoCancel.importe_total))}</span>`
            : `⛔ ${_esc(st.resultadoCancel.mensaje || 'No se pudo completar la cancelación')}`}
        </div>`
      : '';

    const elegOrd = st.elegibilidadPlazos || st.empleado?.elegibilidad_plazos || null;
    const bannerElegHtml = elegOrd
      ? (() => {
          const apto24 = elegOrd.codigo === '12_Y_24' || (Array.isArray(elegOrd.plazos_habilitados) && elegOrd.plazos_habilitados.includes(24));
          const bg = apto24 ? '#eef2ff' : '#f0f9ff';
          const fg = apto24 ? '#3730a3' : '#0369a1';
          const bd = apto24 ? '#c7d2fe' : '#bae6fd';
          return `<div style="margin-bottom:12px;padding:10px 14px;border-radius:10px;border:1px solid ${bd};background:${bg};color:${fg};font-size:0.8rem;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div>
              <strong>📅 Elegibilidad Ayudas Económicas (Préstamo P.): ${_esc(elegOrd.label || (apto24 ? '12 y 24 cuotas' : 'Solo 12 cuotas'))}</strong>
              <div style="font-size:0.75rem;opacity:0.9;margin-top:2px;">${_esc(elegOrd.motivo || '')}</div>
            </div>
            <span style="padding:3px 10px;border-radius:999px;background:#ffffff;border:1px solid ${bd};font-weight:800;font-size:0.74rem;white-space:nowrap;">${apto24 ? '12 y 24 cuotas' : 'Solo 12 cuotas'}</span>
          </div>`;
        })()
      : '';

    _renderModalShell(
      '🧾 Órdenes Entidad MODELO y Cancelación de Cuotas',
      emp ? `${emp.apellido_nombre || st.apellidoNombre || 'Asociado'} · DNI ${emp.documento || st.dni} · Disponible: ${_formatPesosAr(emp.disponible)}` : `DNI ${st.dni}`,
      `
        ${bannerCancelHtml}
        ${bannerElegHtml}
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <div style="flex:1;min-width:210px;">
            <label for="inpCuadFiltroClave" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Buscar por Clave (N° Orden / Ayuda Económica)</label>
            <input type="search" id="inpCuadFiltroClave" class="tabular-nums" value="${_esc(st.filtroClave)}" oninput="window.cuadOrdenesFiltrarClave && window.cuadOrdenesFiltrarClave(this.value)" placeholder="Ej: 51854, 46236..." style="width:100%;min-height:36px;padding:0.4rem 0.7rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.84rem;"/>
          </div>
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.8rem;font-weight:600;color:var(--text-main,#0f172a);cursor:pointer;margin-top:18px;">
            <input type="checkbox" ${st.verTodos ? 'checked' : ''} onchange="window.cuadOrdenesToggleVerTodos && window.cuadOrdenesToggleVerTodos(this.checked)"/>
            Ver todos los consumos
          </label>
          <button type="button" onclick="window.cuadOrdenesCargar && window.cuadOrdenesCargar()" style="min-height:36px;margin-top:18px;padding:0.4rem 0.85rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.78rem;font-weight:700;cursor:pointer;">🔄 Recargar</button>
        </div>

        <div style="overflow-x:auto;max-height:230px;overflow-y:auto;border:1px solid var(--border-color,#cbd5e1);border-radius:10px;">
          <table style="width:100%;border-collapse:collapse;text-align:left;">
            <thead>
              <tr style="border-bottom:1px solid var(--border-color,#cbd5e1);background:var(--bg-subtle,#f8fafc);font-size:0.72rem;color:var(--text-muted,#475569);text-transform:uppercase;">
                <th style="padding:8px;">Clave</th>
                <th style="padding:8px;">Fecha</th>
                <th style="padding:8px;">Servicio</th>
                <th style="padding:8px;text-align:center;">Cuotas</th>
                <th style="padding:8px;text-align:right;">Imp. Cuota</th>
                <th style="padding:8px;text-align:right;">Saldo</th>
                <th style="padding:8px;text-align:right;">Acción</th>
              </tr>
            </thead>
            <tbody>${ordenesRowsHtml}</tbody>
          </table>
        </div>

        ${cuotasPanelHtml}
      `
    );
  }

  async function cuadOrdenesCargar() {
    const st = modalState.ordenes;
    if (!st.dni) return;
    modalState.ocupado = true;
    _renderModalShell(
      '🧾 Órdenes Entidad MODELO y Cancelación de Cuotas',
      `Consultando movimientos de entidad MODELO para DNI ${st.dni}...`,
      '<div style="padding:2rem;text-align:center;color:var(--text-muted,#475569);font-size:0.88rem;">⏳ Buscando órdenes en Entidad MODELO en Sistema CUAD...</div>'
    );
    try {
      const resp = await fetchConTimeout(`${_apiBase()}/api/cuad/ordenes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dni: st.dni,
          entidad: 'MODELO',
          verTodos: Boolean(st.verTodos)
        })
      }, 45000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        throw new Error(data.detail || data.mensaje || ('HTTP ' + resp.status));
      }
      st.empleado = data.empleado || st.empleado;
      st.entidadResumen = data.entidad_resumen || null;
      st.orgId = data.org_id || null;
      st.lista = Array.isArray(data.ordenes) ? data.ordenes : [];
      st.elegibilidadPlazos = data.elegibilidad_plazos || null;
      if (st.empleado && st.empleado.encontrado) {
        if (st.elegibilidadPlazos && st.verTodos) {
          st.empleado.elegibilidad_plazos = st.elegibilidadPlazos;
        }
        _fusionarEnEstado([st.empleado]);
        renderTablaEvaluacionesCuad();
      }
      _renderModalOrdenesBody();
    } catch (err) {
      _renderModalShell(
        '🧾 Órdenes Entidad MODELO y Cancelación de Cuotas',
        `DNI ${st.dni}`,
        `<div style="padding:14px;border-radius:10px;border:1px solid #fecaca;background:#fef2f2;color:#991b1b;font-size:0.84rem;">❌ ${_esc((err && err.message) || 'Error consultando órdenes en CUAD')}</div>`
      );
    } finally {
      modalState.ocupado = false;
    }
  }

  function abrirModalOrdenesCuad(dni, apellidoNombre) {
    if (!_puedeOperarCuad()) {
      _toast('⛔ Solo perfiles Admin y Analista pueden consultar órdenes y cancelar cuotas en CUAD.');
      return;
    }
    const dniClean = _soloDigitos(dni);
    if (!dniClean) {
      _toast('DNI inválido para consultar órdenes en CUAD.');
      return;
    }
    modalState.tipo = 'ordenes';
    modalState.ordenes = {
      dni: dniClean,
      apellidoNombre: String(apellidoNombre || '').trim(),
      empleado: null,
      entidadResumen: null,
      orgId: null,
      verTodos: true,
      filtroClave: '',
      lista: [],
      ordenActiva: null,
      cuotas: [],
      cargandoCuotas: false,
      seleccionadas: new Set(),
      pasoConfirmar: false,
      resultadoCancel: null
    };
    cuadOrdenesCargar();
  }

  function cuadOrdenesFiltrarClave(valor) {
    modalState.ordenes.filtroClave = String(valor || '');
    _renderModalOrdenesBody();
    const inp = document.getElementById('inpCuadFiltroClave');
    if (inp) {
      inp.focus();
      const len = inp.value.length;
      try { inp.setSelectionRange(len, len); } catch (_) {}
    }
  }

  function cuadOrdenesToggleVerTodos(checked) {
    modalState.ordenes.verTodos = Boolean(checked);
    modalState.ordenes.ordenActiva = null;
    modalState.ordenes.cuotas = [];
    modalState.ordenes.seleccionadas = new Set();
    cuadOrdenesCargar();
  }

  async function cuadOrdenesSeleccionarOrden(conId) {
    const st = modalState.ordenes;
    const ord = (st.lista || []).find((o) => Number(o.con_id) === Number(conId));
    if (!ord) return;
    st.ordenActiva = ord;
    st.cuotas = [];
    st.seleccionadas = new Set();
    st.cargandoCuotas = true;
    st.resultadoCancel = null;
    _renderModalOrdenesBody();

    try {
      const resp = await fetchConTimeout(`${_apiBase()}/api/cuad/ordenes/cuotas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dni: st.dni,
          conId: Number(ord.con_id),
          empId: st.empleado ? st.empleado.emp_id : null,
          orgId: st.orgId,
          entidad: 'MODELO'
        })
      }, 45000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        throw new Error(data.detail || data.mensaje || ('HTTP ' + resp.status));
      }
      st.cuotas = Array.isArray(data.cuotas) ? data.cuotas : [];
    } catch (err) {
      _toast('❌ Error cargando cuotas de la orden: ' + ((err && err.message) || 'Error de conexión'));
    } finally {
      st.cargandoCuotas = false;
      _renderModalOrdenesBody();
    }
  }

  function cuadOrdenesToggleCuota(cucId, checked) {
    const idNum = Number(cucId);
    if (checked) modalState.ordenes.seleccionadas.add(idNum);
    else modalState.ordenes.seleccionadas.delete(idNum);
    _renderModalOrdenesBody();
  }

  function cuadOrdenesSeleccionarPendientes(seleccionar) {
    modalState.ordenes.seleccionadas = new Set();
    if (seleccionar) {
      for (const c of modalState.ordenes.cuotas) {
        if (c.cancelable) modalState.ordenes.seleccionadas.add(Number(c.cuc_id));
      }
    }
    _renderModalOrdenesBody();
  }

  function cuadOrdenesPasoConfirmarCancel() {
    const st = modalState.ordenes;
    const sel = st.cuotas.filter((c) => st.seleccionadas.has(Number(c.cuc_id)));
    if (!sel.length) {
      _toast('Seleccioná al menos una cuota pendiente para cancelar.');
      return;
    }
    const total = _round2(sel.reduce((acc, c) => acc + (Number(c.saldo) || 0), 0));
    const detalleCuotasTxt = sel.map((c) => `#${c.nro_cuota} (${c.periodo})`).join(', ');
    const box = document.getElementById('cuadCancelConfirmBox');
    if (!box) return;
    box.style.display = 'block';
    box.innerHTML = `
      <div style="font-weight:800;font-size:0.9rem;margin-bottom:6px;">⚠️ Paso 2 de 2 — Confirmar Cancelación Definitiva en CUAD</div>
      <div class="tabular-nums" style="font-size:0.82rem;line-height:1.55;">
        Asociado: <strong>${_esc((st.empleado && st.empleado.apellido_nombre) || st.dni)}</strong> (DNI <strong>${_esc(st.dni)}</strong>)<br/>
        Orden Clave: <strong>${_esc((st.ordenActiva && st.ordenActiva.clave) || '')}</strong> · Cuotas (${sel.length}): <strong>${_esc(detalleCuotasTxt)}</strong><br/>
        Importe estimado a cancelar: <strong>${_esc(_formatPesosAr(total))}</strong> (el monto exacto se valida nuevamente en CUAD antes de confirmar).
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;flex-wrap:wrap;">
        <button type="button" onclick="document.getElementById('cuadCancelConfirmBox').style.display='none'" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:1px solid #dc2626;background:#ffffff;color:#7f1d1d;font-size:0.8rem;font-weight:700;cursor:pointer;">← Volver</button>
        <button type="button" id="btnCuadCancelConfirmarFinal" onclick="window.cuadOrdenesConfirmarCancel && window.cuadOrdenesConfirmarCancel()" style="min-height:36px;padding:0.4rem 1.05rem;border-radius:8px;border:none;background:#b91c1c;color:#ffffff;font-size:0.82rem;font-weight:800;cursor:pointer;">⚠️ Confirmar Cancelación en CUAD</button>
      </div>
    `;
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function cuadOrdenesConfirmarCancel() {
    if (modalState.ocupado) return;
    const st = modalState.ordenes;
    const cucIds = Array.from(st.seleccionadas);
    if (!cucIds.length) return;
    const obsEl = document.getElementById('inpCuadCancelObs');
    const observacion = obsEl ? String(obsEl.value || '').trim() : '';
    const btn = document.getElementById('btnCuadCancelConfirmarFinal');

    modalState.ocupado = true;
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Cancelando en CUAD...'; }
    try {
      const resp = await fetchConTimeout(`${_apiBase()}/api/cuad/cuotas/cancelar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dni: st.dni,
          cucIds,
          clave: st.ordenActiva ? String(st.ordenActiva.clave || '') : null,
          observacion,
          confirmado: true
        })
      }, 60000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.detail || data.mensaje || ('HTTP ' + resp.status));

      st.resultadoCancel = data;
      if (data.empleado && data.empleado.encontrado) {
        st.empleado = data.empleado;
        _fusionarEnEstado([data.empleado]);
        renderTablaEvaluacionesCuad();
      }
      if (data.ok) {
        _toast(`✅ Cancelación registrada en CUAD (Comprobante #${data.trc_id || 'OK'}).`);
        st.seleccionadas = new Set();
        modalState.ocupado = false;
        // Refrescar cuotas de la orden activa para mostrar estado actualizado
        if (st.ordenActiva) {
          const conIdRefresh = st.ordenActiva.con_id;
          const resKeep = data;
          await cuadOrdenesSeleccionarOrden(conIdRefresh);
          st.resultadoCancel = resKeep;
          _renderModalOrdenesBody();
        } else {
          _renderModalOrdenesBody();
        }
        return;
      }
      _toast('⛔ CUAD no pudo cancelar: ' + (data.mensaje || 'Verificá saldo pendiente'));
      modalState.ocupado = false;
      _renderModalOrdenesBody();
    } catch (err) {
      modalState.ocupado = false;
      _toast('❌ Error cancelando cuotas CUAD: ' + ((err && err.message) || 'Error de conexión'));
      if (btn) { btn.disabled = false; btn.textContent = '⚠️ Confirmar Cancelación en CUAD'; }
    }
  }

  function mountEvaluacionesCuadPanel(containerOrId) {
    const el = typeof containerOrId === 'string'
      ? document.getElementById(containerOrId)
      : containerOrId;
    if (!el) return;
    if (!el.querySelector('#tbodyEvaluacionesCuad')) {
      el.innerHTML = _buildEvaluacionesCuadMarkup();
    }
    if (state.loteActivo) {
      _renderEstadoLoteBg(state.loteActivo);
    }
    cargarEvaluacionesCuad(true);
    sincronizarLoteActivoCuad();
  }

  function initEvaluacionesCuadView() {
    const mpPanel = document.getElementById('mpMvpPanel_evaluaciones_cuad');
    if (mpPanel) {
      mountEvaluacionesCuadPanel(mpPanel);
      return;
    }
    cargarEvaluacionesCuad(true);
    sincronizarLoteActivoCuad();
  }

  global.mountEvaluacionesCuadPanel = mountEvaluacionesCuadPanel;
  global.initEvaluacionesCuadView = initEvaluacionesCuadView;
  global.cargarEvaluacionesCuad = cargarEvaluacionesCuad;
  global.sincronizarLoteActivoCuad = sincronizarLoteActivoCuad;
  global.descargarPlantillaCsvCuad = descargarPlantillaCsvCuad;
  global.descargarPlantillaXlsxCuad = descargarPlantillaXlsxCuad;
  global.exportarResultadosCsvCuad = exportarResultadosCsvCuad;
  global.exportarResultadosXlsxCuad = exportarResultadosXlsxCuad;
  global.manejarSeleccionArchivoCsvCuad = manejarSeleccionArchivoCsvCuad;
  global.ejecutarEvaluacionIndividualCuad = ejecutarEvaluacionIndividualCuad;
  global.ejecutarEvaluacionLoteCuad = ejecutarEvaluacionLoteCuad;
  global.detenerEvaluacionLoteCuad = detenerEvaluacionLoteCuad;
  global.reconsultarAsociadoCuad = reconsultarAsociadoCuad;
  global.eliminarAsociadoEvaluadoCuad = eliminarAsociadoEvaluadoCuad;
  global.filtrarTablaEvaluacionesCuad = filtrarTablaEvaluacionesCuad;
  global.paginarEvaluacionesCuadUi = paginarEvaluacionesCuadUi;
  global.cambiarPaginaEvaluacionesCuad = cambiarPaginaEvaluacionesCuad;
  global.cambiarTamanoPaginaEvaluacionesCuad = cambiarTamanoPaginaEvaluacionesCuad;
  global.parsearCsvAsociadosCuad = parsearCsvAsociadosCuad;
  global.parsearFilasMatrizCuad = parsearFilasMatrizCuad;
  global.calcularAperturaCuotasUi = calcularAperturaCuotasUi;
  global.abrirModalAltaCuad = abrirModalAltaCuad;
  global.abrirModalOrdenesCuad = abrirModalOrdenesCuad;
  global.cerrarModalCuad = cerrarModalCuad;
  global.cuadAltaPrepararPorDni = cuadAltaPrepararPorDni;
  global.cuadAltaRecalcular = cuadAltaRecalcular;
  global.cuadAltaControlarCupo = cuadAltaControlarCupo;
  global.cuadAltaPasoConfirmar = cuadAltaPasoConfirmar;
  global.cuadAltaConfirmarEnvio = cuadAltaConfirmarEnvio;
  global.cuadOrdenesCargar = cuadOrdenesCargar;
  global.cuadOrdenesFiltrarClave = cuadOrdenesFiltrarClave;
  global.cuadOrdenesToggleVerTodos = cuadOrdenesToggleVerTodos;
  global.cuadOrdenesSeleccionarOrden = cuadOrdenesSeleccionarOrden;
  global.cuadOrdenesToggleCuota = cuadOrdenesToggleCuota;
  global.cuadOrdenesSeleccionarPendientes = cuadOrdenesSeleccionarPendientes;
  global.cuadOrdenesPasoConfirmarCancel = cuadOrdenesPasoConfirmarCancel;
  global.cuadOrdenesConfirmarCancel = cuadOrdenesConfirmarCancel;
})(typeof window !== 'undefined' ? window : globalThis);

