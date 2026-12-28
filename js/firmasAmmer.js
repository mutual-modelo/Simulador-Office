(function (global) {
  'use strict';

  const PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  const PDFJS_WORKER_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const QR_LIB_CDN = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
  const LS_SELLO_KEY = 'AMMER_SELLO_OFICIAL_PNG';
  const LS_ENLACES_KEY = 'AMMER_ENLACES_FIRMA_CACHE';

  const ORIGENES_CAMPO = [
    { group: 'Solicitante', value: 'solicitante.nombre', label: 'Solicitante: Apellido y Nombre' },
    { group: 'Solicitante', value: 'solicitante.dni', label: 'Solicitante: DNI' },
    { group: 'Solicitante', value: 'solicitante.cuil', label: 'Solicitante: CUIL / CUIT' },
    { group: 'Solicitante', value: 'solicitante.domicilio', label: 'Solicitante: Domicilio' },
    { group: 'Solicitante', value: 'solicitante.localidad', label: 'Solicitante: Localidad' },
    { group: 'Solicitante', value: 'solicitante.telefono', label: 'Solicitante: Teléfono / WhatsApp' },
    { group: 'Solicitante', value: 'solicitante.email', label: 'Solicitante: Email' },
    { group: 'Solicitante', value: 'solicitante.cbu', label: 'Solicitante: CBU / CVU (22 dígitos)' },
    { group: 'Solicitante', value: 'solicitante.alias', label: 'Solicitante: Alias CBU' },
    { group: 'Solicitante', value: 'solicitante.banco', label: 'Solicitante: Banco / Entidad' },
    { group: 'Solicitante', value: 'solicitante.tipoCuenta', label: 'Solicitante: Tipo de Cuenta' },
    { group: 'Solicitante', value: 'solicitante.nroCuenta', label: 'Solicitante: N° de Cuenta' },
    { group: 'Solicitante', value: 'solicitante.tarjetaSidecreerNumero', label: 'Solicitante: Tarjeta Sidecreer - N° de Tarjeta' },
    { group: 'Solicitante', value: 'solicitante.tarjetaSidecreerVencimiento', label: 'Solicitante: Tarjeta Sidecreer - Vencimiento' },
    { group: 'Solicitante', value: 'solicitante.tarjetaSidecreerCvv', label: 'Solicitante: Tarjeta Sidecreer - Código de Seguridad' },
    { group: 'Solicitante', value: 'solicitante.tarjetaSidecreerTitular', label: 'Solicitante: Tarjeta Sidecreer - Titular' },
    { group: 'Solicitante', value: 'solicitante.organismo', label: 'Solicitante: Organismo / Repartición' },
    { group: 'Solicitante', value: 'solicitante.legajo', label: 'Solicitante: N° Legajo' },
    { group: 'Solicitante', value: 'solicitante.estadoCivil', label: 'Solicitante: Estado Civil' },
    { group: 'Solicitante', value: 'solicitante.sexo', label: 'Solicitante: Sexo / Género' },
    { group: 'Solicitante', value: 'solicitante.fechaNacimiento', label: 'Solicitante: Fecha Nacimiento' },
    { group: 'Solicitante', value: 'solicitante.domicilio_historico', label: 'Solicitante: Domicilio Histórico' },
    { group: 'Solicitante', value: 'solicitante.condicion', label: 'Solicitante: Condición Laboral' },
    { group: 'Solicitante', value: 'solicitante.dependencia', label: 'Solicitante: Dependencia / Ministerio' },
    { group: 'Solicitante', value: 'solicitante.cargo', label: 'Solicitante: Cargo / Puesto' },
    { group: 'Solicitante', value: 'solicitante.categoriaMunicipal', label: 'Solicitante: Categoría Municipal' },
    { group: 'Solicitante', value: 'solicitante.situacionRevista', label: 'Solicitante: Situación de Revista' },
    { group: 'Solicitante', value: 'solicitante.fechaIngresoLaboral', label: 'Solicitante: Fecha Ingreso Laboral' },
    { group: 'Solicitante', value: 'solicitante.antiguedad', label: 'Solicitante: Antigüedad Laboral' },
    { group: 'Solicitante', value: 'solicitante.parejaNombre', label: 'Pareja / Cónyuge: Apellido y Nombre' },
    { group: 'Solicitante', value: 'solicitante.parejaDni', label: 'Pareja / Cónyuge: DNI' },
    { group: 'Solicitante', value: 'solicitante.parejaEmail', label: 'Pareja / Cónyuge: Email' },
    { group: 'Solicitante', value: 'solicitante.parejaTelefono', label: 'Pareja / Cónyuge: Teléfono' },
    { group: 'Préstamo', value: 'prestamo.lineaNombre', label: 'Préstamo: Línea de Ayuda' },
    { group: 'Préstamo', value: 'prestamo.capitalBruto', label: 'Préstamo: Importe Solicitado / Capital Bruto ($)' },
    { group: 'Préstamo', value: 'prestamo.monto', label: 'Préstamo: Monto a Percibir / Neto ($)' },
    { group: 'Préstamo', value: 'prestamo.cuotas', label: 'Préstamo: Cantidad de Cuotas' },
    { group: 'Préstamo', value: 'prestamo.valorCuota', label: 'Préstamo: Valor de Cuota ($)' },
    { group: 'Préstamo', value: 'prestamo.totalDevolver', label: 'Préstamo: Total a Reintegrar ($)' },
    { group: 'Préstamo', value: 'prestamo.gastosAdmin', label: 'Préstamo: Gastos Administrativos ($)' },
    { group: 'Préstamo', value: 'prestamo.gastosPct', label: 'Préstamo: Gastos Administrativos (%)' },
    { group: 'Préstamo', value: 'prestamo.interesesFinancieros', label: 'Préstamo: Intereses Compensatorios ($)' },
    { group: 'Préstamo', value: 'prestamo.seguroMensual', label: 'Préstamo: Seguro Mensual ($)' },
    { group: 'Préstamo', value: 'prestamo.seguroPct', label: 'Préstamo: Seguro (%)' },
    { group: 'Préstamo', value: 'prestamo.tna', label: 'Préstamo: TNA (%)' },
    { group: 'Préstamo', value: 'prestamo.tem', label: 'Préstamo: TEM (%)' },
    { group: 'Préstamo', value: 'prestamo.tea', label: 'Préstamo: TEA (%)' },
    { group: 'Préstamo', value: 'prestamo.cft', label: 'Préstamo: CFT (%)' },
    { group: 'Préstamo', value: 'prestamo.tipoTasa', label: 'Préstamo: Tipo de Tasa' },
    { group: 'Préstamo', value: 'prestamo.cancelacionAnticipadaSaldo', label: 'Préstamo: Cancelación Anticipada - Saldo' },
    { group: 'Préstamo', value: 'prestamo.cancelacionAnticipadaCapital', label: 'Préstamo: Cancelación Anticipada - Capital e Intereses' },
    { group: 'Préstamo', value: 'prestamo.cancelacionAnticipadaCuotas', label: 'Préstamo: Cancelación Anticipada - Cuotas Impagas' },
    { group: 'Expediente y Fecha', value: 'expediente.id', label: 'Expediente: N° Definitivo / Provisorio' },
    { group: 'Expediente y Fecha', value: 'fecha.hoy', label: 'Fecha Hoy (DD/MM/AAAA)' },
    { group: 'Expediente y Fecha', value: 'fecha.dia', label: 'Fecha Hoy: Día (DD)' },
    { group: 'Expediente y Fecha', value: 'fecha.mes', label: 'Fecha Hoy: Mes numérico (MM)' },
    { group: 'Expediente y Fecha', value: 'fecha.mesNombre', label: 'Fecha Hoy: Mes en letras' },
    { group: 'Expediente y Fecha', value: 'fecha.anio', label: 'Fecha Hoy: Año (AAAA)' },
    { group: 'Otros', value: 'manual', label: 'Texto Manual / Fijo o a Completar al Emitir' },
    { group: 'Otros', value: 'campo_vacio', label: '🧹 Limpiar / Dejar Campo Vacío (Borra texto previo del PDF)' },
    { group: 'Otros', value: 'firma', label: 'Caja de Firma Ológrafa Manuscrita' },
    { group: 'Otros', value: 'sello_institucional', label: 'Caja de Sello Oficial Institucional (PNG)' },
  ];

  const FIRMANTES_DISPONIBLES = [
    { clave: 'firmante_1', label: 'Firmante 1 (Principal / Asociado / Comercio)' },
    { clave: 'firmante_2', label: 'Firmante 2 (Co-titular / Representante AMMER)' },
    { clave: 'firmante_3', label: 'Firmante 3 (Tercero / Garante / Testigo)' },
    { clave: 'firmante_4', label: 'Firmante 4 (Adicional)' },
  ];

  const state = {
    initialized: false,
    pdfjsPromise: null,
    qrLibPromise: null,
    plantillas: [],
    solicitudesFirma: [],
    bandejaEstadoFiltro: 'TODOS',
    selectedPlantillaGenerar: null,
    selectedPlantillasPaqueteIds: [],
    filtroExpedienteGenerar: '',
    asignacionCamposGenerar: {},
    selloPngBase64: '',
    firmantesGenerar: [
      { clave: 'firmante_1', etiqueta: 'Titular / Asociado', nombre: '', dni: '', telefono: '' },
    ],
    canalEntregaAnalista: 'link', // 'link' | 'whatsapp' | 'email'
    _lastAutoExpId: '',
    ultimoPdfPreviewB64: '',
    editor: {
      plantillaId: null,
      pdfDirty: false,
      pdfBase64: '',
      pdfDoc: null,
      _loadedB64: '',
      _renderTask: null,
      _baseViewportW: 0,
      zoom: 1.0,
      vistaLimpia: false,
      grillaSnap: false,
      archivoNombre: '',
      totalPages: 1,
      currentPage: 1,
      campos: [],
      history: [],
      selectedFieldId: null,
      pdfEdits: [], // [{ id, kind: 'texto'|'imagen'|'rect'|'linea', pagina, x_pct, y_pct, w_pct, h_pct, ... }]
      selectedEditId: null,
      pdfUndoStack: [], // [{ pdfBase64, campos, pdfEdits, currentPage }]
      pdfTextBlocksCache: {},
      addModeTipo: null, // 'texto' | 'borrador' | 'firma' | 'sello' | 'pan' | 'pdf_texto' | 'pdf_texto_nuevo' | 'pdf_forma' | null
      sourcePdfParts: [], // [{ id, name, base64, pages, pageStart, pageEnd }]
    },
    canvasFirmaPrueba: {
      drawing: false,
      points: 0,
      hasInk: false,
    },
  };

  function getApiBase() {
    if (typeof RENDER_API_URL === 'string' && RENDER_API_URL.startsWith('http')) {
      return RENDER_API_URL.replace(/\/$/, '');
    }
    if (global.AMMER_CONFIG && global.AMMER_CONFIG.RENDER_API_URL) {
      return String(global.AMMER_CONFIG.RENDER_API_URL).replace(/\/$/, '');
    }
    return 'https://ammer-auditor-api.onrender.com';
  }

  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function notify(msg, tipo) {
    if (typeof mostrarToast === 'function') {
      mostrarToast(msg, tipo || 'info');
    } else if (typeof showToast === 'function') {
      showToast(msg, tipo || 'info');
    } else {
      console.log('[Firmas AMMER]', msg);
    }
  }

  function _obtenerRolActualFirmas() {
    try {
      const sess = (typeof global.getSession === 'function') ? global.getSession() : null;
      return String((sess && (sess.rol || sess.role)) || '').trim().toLowerCase();
    } catch (_) {
      return '';
    }
  }

  function esRolAdminFirmas() {
    const rol = _obtenerRolActualFirmas();
    return rol === 'admin' || rol === 'administrador';
  }

  function esRolSoloAnalistaFirmas() {
    const rol = _obtenerRolActualFirmas();
    return rol === 'analista';
  }

  function esAdminOAnalista() {
    if (typeof tieneAccesoFirmasAmmer === 'function') {
      return !!tieneAccesoFirmasAmmer();
    }
    return esRolAdminFirmas() || esRolSoloAnalistaFirmas();
  }

  function asegurarPdfJs() {
    if (global.pdfjsLib) {
      if (!global.pdfjsLib.GlobalWorkerOptions.workerSrc) {
        global.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
      }
      return Promise.resolve(global.pdfjsLib);
    }
    if (state.pdfjsPromise) return state.pdfjsPromise;
    state.pdfjsPromise = new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = PDFJS_CDN;
      sc.async = true;
      sc.onload = function () {
        if (global.pdfjsLib) {
          global.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
          resolve(global.pdfjsLib);
        } else {
          reject(new Error('No se pudo inicializar pdf.js'));
        }
      };
      sc.onerror = () => reject(new Error('Error cargando librería pdf.js desde CDN'));
      document.head.appendChild(sc);
    });
    return state.pdfjsPromise;
  }

  async function cargarDocumentoPdfJs(bytes) {
    const pdfjs = await asegurarPdfJs();
    // disableWorker: true evita fallos por política Same-Origin al cargar workers desde CDN en GitHub Pages
    return pdfjs.getDocument({ data: bytes, disableWorker: true }).promise;
  }

  function asegurarQrLib() {
    if (typeof global.qrcode === 'function') {
      return Promise.resolve(global.qrcode);
    }
    if (state.qrLibPromise) return state.qrLibPromise;
    state.qrLibPromise = new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = QR_LIB_CDN;
      sc.async = true;
      sc.onload = function () {
        if (typeof global.qrcode === 'function') resolve(global.qrcode);
        else reject(new Error('No se pudo inicializar qrcode'));
      };
      sc.onerror = () => reject(new Error('Error cargando generador QR'));
      document.head.appendChild(sc);
    });
    return state.qrLibPromise;
  }

  async function renderQrEnElemento(elId, url, titulo) {
    const box = document.getElementById(elId);
    if (!box || !url) return;
    try {
      const qrFn = await asegurarQrLib();
      const qr = qrFn(0, 'M');
      qr.addData(String(url));
      qr.make();
      box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
      box.title = 'Clic para ampliar código QR en pantalla completa';
      box.onclick = () => ampliarQrModal(url, titulo || 'Escanear para Firmar');
    } catch (_e) {
      box.innerHTML = '<span style="font-size:0.68rem;color:#64748b;text-align:center;">QR no disponible</span>';
    }
  }

  async function ampliarQrModal(url, titulo) {
    if (!url) return;
    let svgHtml = '';
    try {
      const qrFn = await asegurarQrLib();
      const qr = qrFn(0, 'M');
      qr.addData(String(url));
      qr.make();
      svgHtml = qr.createSvgTag({ cellSize: 8, margin: 3, scalable: true });
    } catch (_e) {
      notify('No se pudo renderizar el código QR ampliado.', 'warning');
      return;
    }
    ensureModalFase4Firmas(`📱 ${escHtml(titulo || 'Código QR de Firma')}`, `
      <div style="text-align:center;">
        <div style="font-size:0.84rem;color:#475569;margin-bottom:0.85rem;">Mostrá este código al asociado para que lo escanee con la cámara de su celular e ingrese directo al portal de firma:</div>
        <div style="width:min(300px,78vw);height:min(300px,78vw);margin:0 auto 0.9rem;background:#ffffff;border:2px solid #cbd5e1;border-radius:16px;padding:12px;box-shadow:0 8px 24px rgba(15,23,42,0.1);display:flex;align-items:center;justify-content:center;">
          ${svgHtml.replace('<svg ', '<svg style="width:100%;height:100%;display:block;" ')}
        </div>
        <div class="font-mono" style="font-size:0.72rem;color:#475569;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:0.5rem;word-break:break-all;margin-bottom:0.75rem;">${escHtml(url)}</div>
        <button type="button" class="firmas-btn firmas-btn--sm firmas-btn-soft-blue js-firmas-copy-url" data-copy-url="${escHtml(url)}">Copiar Enlace</button>
      </div>
    `);
    const btnCopyQr = document.querySelector('#modalFase4FirmasOverlay .js-firmas-copy-url');
    if (btnCopyQr) {
      btnCopyQr.addEventListener('click', () => {
        const u = btnCopyQr.getAttribute('data-copy-url') || '';
        if (navigator.clipboard && u) {
          navigator.clipboard.writeText(u).then(() => window.notificarSistema && window.notificarSistema('Enlace copiado', 'success'));
        }
      });
    }
  }

  function guardarEnlaceCacheado_(solId, info) {
    if (!solId || !info || !info.url_firma) return;
    try {
      const raw = JSON.parse(localStorage.getItem(LS_ENLACES_KEY) || '{}');
      raw[String(solId)] = {
        url_firma: String(info.url_firma),
        pin_otp: info.pin_otp ? String(info.pin_otp) : '',
        expira_en: info.expira_en || null,
        ts: Date.now(),
      };
      const keys = Object.keys(raw);
      if (keys.length > 90) {
        keys.sort((a, b) => (raw[a].ts || 0) - (raw[b].ts || 0))
          .slice(0, keys.length - 90)
          .forEach((k) => { delete raw[k]; });
      }
      localStorage.setItem(LS_ENLACES_KEY, JSON.stringify(raw));
    } catch (_e) {}
  }

  function obtenerEnlaceCacheadoSolicitud_(solId) {
    if (!solId) return null;
    try {
      const raw = JSON.parse(localStorage.getItem(LS_ENLACES_KEY) || '{}');
      const item = raw[String(solId)];
      if (!item || !item.url_firma) return null;
      if (item.expira_en) {
        const exp = new Date(item.expira_en).getTime();
        if (!Number.isNaN(exp) && exp <= Date.now()) return null;
      } else if (item.ts && (Date.now() - item.ts) > 23.5 * 3600 * 1000) {
        return null;
      }
      return item;
    } catch (_e) {
      return null;
    }
  }

  function obtenerAuthHeaders() {
    if (typeof global.getAuthHeaders === 'function') {
      const h = global.getAuthHeaders();
      if (h && (h.Authorization || h.authorization)) return h;
    }
    let tok = '';
    if (typeof global.getApiAuthToken === 'function') {
      tok = global.getApiAuthToken() || '';
    }
    if (!tok) {
      try { tok = sessionStorage.getItem('AMMER_API_TOKEN') || ''; } catch (_e) {}
    }
    if (!tok) {
      try { tok = localStorage.getItem('AMMER_API_TOKEN') || ''; } catch (_e) {}
    }
    return tok ? { Authorization: `Bearer ${tok}` } : {};
  }

  async function apiFetchJson(path, opts) {
    const apiBase = getApiBase();
    const url = apiBase + path;
    const headers = Object.assign(
      { 'Content-Type': 'application/json' },
      obtenerAuthHeaders(),
      (opts && opts.headers) || {}
    );
    const timeoutMs = (opts && Number.isFinite(Number(opts.timeoutMs))) ? Math.max(1000, Number(opts.timeoutMs)) : 60000;
    const ctrl = (typeof AbortController !== 'undefined' && !(opts && opts.signal)) ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (_e) {} }, timeoutMs) : null;
    let resp;
    try {
      const fetchOpts = Object.assign({}, opts || {}, { headers });
      delete fetchOpts.timeoutMs;
      if (ctrl) fetchOpts.signal = ctrl.signal;
      resp = await fetch(url, fetchOpts);
    } catch (netErr) {
      const isAbort = netErr && (netErr.name === 'AbortError' || /aborted|timeout/i.test(String(netErr.message || '')));
      if (isAbort) {
        throw new Error(`Tiempo de espera agotado (${Math.round(timeoutMs / 1000)}s) al contactar ${apiBase}. Verificá tu conexión o reintentá en unos segundos.`);
      }
      throw new Error(`Error de conexión o DNS al contactar ${apiBase}. Verificá tu conexión a internet o que el dominio no esté bloqueado.`);
    } finally {
      if (timer) clearTimeout(timer);
    }
    let data = null;
    try {
      data = await resp.json();
    } catch (_e) {
      data = null;
    }
    if (!resp.ok) {
      if (resp.status === 401 && typeof global.setApiAuthToken === 'function') {
        // Limpiar token inválido/expirado si existía para forzar re-login limpio
        const tokActual = obtenerAuthHeaders().Authorization;
        if (tokActual) global.setApiAuthToken(null);
      }
      const httpErr = new Error((data && (data.detail || data.message)) || `Error HTTP ${resp.status}`);
      httpErr.status = resp.status;
      throw httpErr;
    }
    return data;
  }

  function base64ToUint8Array(b64) {
    const clean = String(b64 || '').replace(/^data:[^;]+;base64,/, '');
    const bin = atob(clean);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function descargarBase64Pdf(b64, nombreArchivo) {
    const bytes = base64ToUint8Array(b64);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombreArchivo || 'Documento_AMMER.pdf';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 1000);
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
      reader.readAsDataURL(file);
    });
  }

  function setEstadoEditorPdf(msg, tipo) {
    const el = document.getElementById('lblEditorEstadoPdf');
    if (!el) return;
    if (!msg) {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'block';
    el.textContent = msg;
    if (tipo === 'ok') {
      el.style.background = '#dcfce7';
      el.style.borderColor = '#86efac';
      el.style.color = '#166534';
    } else if (tipo === 'warn') {
      el.style.background = '#fffbeb';
      el.style.borderColor = '#fde68a';
      el.style.color = '#92400e';
    } else if (tipo === 'err') {
      el.style.background = '#fef2f2';
      el.style.borderColor = '#fecaca';
      el.style.color = '#b91c1c';
    } else {
      el.style.background = '#eff6ff';
      el.style.borderColor = '#bfdbfe';
      el.style.color = '#1e3a8a';
    }
  }

  function getExpedientesLocales() {
    if (typeof getStoredSolicitudes === 'function') {
      const arr = getStoredSolicitudes();
      if (Array.isArray(arr)) return arr;
    }
    return [];
  }

  function _parseJsonObjFirmas(v) {
    if (!v) return {};
    if (typeof v === 'object') return v;
    if (typeof v === 'string') {
      try { const p = JSON.parse(v); return (p && typeof p === 'object') ? p : {}; } catch (_e) { return {}; }
    }
    return {};
  }

  function _pickFirstStrFirmas() {
    for (let i = 0; i < arguments.length; i++) {
      const v = arguments[i];
      if (v === null || v === undefined) continue;
      const s = String(v).trim();
      if (s && s !== 'undefined' && s !== 'null' && s !== 'SIN_ESPECIFICAR') return s;
    }
    return '';
  }

  function _pickFirstNumFirmas() {
    for (let i = 0; i < arguments.length; i++) {
      const v = arguments[i];
      if (v === null || v === undefined || v === '') continue;
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) return v;
      if (typeof v === 'string' && /[\d]/.test(v)) return v;
    }
    return undefined;
  }

  function construirContextoDesdeExpediente(expObj) {
    const e = expObj || {};
    const sol = e.solicitante || {};
    const dc = Object.assign({}, _parseJsonObjFirmas(e.Datos_Contacto_JSON), _parseJsonObjFirmas(e.datosContacto));
    const dl = Object.assign({}, _parseJsonObjFirmas(e.Datos_Laborales_JSON), _parseJsonObjFirmas(e.datosLaborales));
    const db = _parseJsonObjFirmas(e.datosBancarios);
    const propMutualAct = (e.propuestaMutual && e.propuestaMutual.activa && Number(e.propuestaMutual.monto) > 0) ? e.propuestaMutual : {};
    const prop = Object.assign({}, _parseJsonObjFirmas(e.propuestaOficial || e.ofertaMutual || e.Propuesta_Oficial_JSON), propMutualAct);
    const prest = _parseJsonObjFirmas(e.prestamo);
    const dniClean = String(sol.dni || e.dni || e.DNI || e.DNI_Asociado || '').replace(/\D/g, '');
    const cacheMap = state._fichaAsociadoCacheByDni || {};
    const fa = (dniClean && cacheMap[dniClean]) ? cacheMap[dniClean] : {};

    const expId = String(e.id_definitivo || e.ID_Definitivo_Expediente || e.Nro_Definitivo || e.id_provisorio || e.id || '');

    const chkVinc = document.getElementById('chkFirmaMostrarVerValidacion');
    const mostrarValidacionExp = Boolean(e && (e.id || expId)) && (chkVinc ? Boolean(chkVinc.checked) : true);

    const cuotasVal = _pickFirstNumFirmas(prop.cuotas, prest.cuotas, e.cuotas_pactadas, e.Cantidad_Cuotas, e.cuotas);
    const montoVal = _pickFirstNumFirmas(prop.monto, prop.montoNeto, prest.monto, e.monto_solicitado, e.Monto_Solicitado_Neto, e.monto);
    const cuotaVal = _pickFirstNumFirmas(prop.valorCuota, prop.cuotaEstimada, prop.cuota, prest.valorCuota, prest.cuotaEstimada, prest.valor_cuota, e.valorCuota, e.cuotaEstimada, e.Monto_Cuota, e.Cuota_Estimada);
    let totalVal = _pickFirstNumFirmas(prop.totalDevolver, prop.totalADevolver, prop.totalAPagar, prest.totalDevolver, prest.totalADevolver, prest.total_devolver, e.totalDevolver, e.totalADevolver, e.Total_A_Devolver);
    if (totalVal === undefined && cuotaVal !== undefined && cuotasVal !== undefined) {
      const cNum = Number(String(cuotaVal).replace(/[^\d.-]/g, ''));
      const qNum = Number(cuotasVal);
      if (Number.isFinite(cNum) && cNum > 0 && Number.isFinite(qNum) && qNum > 0) {
        totalVal = Number((cNum * qNum).toFixed(2));
      }
    }

    const _fmtPctCtx = (val) => {
      if (val == null || val === '') return '';
      if (typeof val === 'string' && val.includes('%')) return val.trim();
      const num = Number(val);
      if (!Number.isFinite(num) || num <= 0) return '';
      const pct = num <= 5 ? (num * 100) : num;
      return pct.toFixed(2).replace('.', ',') + '%';
    };

    const lineaRef = String(_pickFirstStrFirmas(prop.linea, prop.lineaNombre, prest.linea, prest.lineaNombre, e.lineaNombre, e.Linea_Ayuda, e.linea_ayuda, e.linea) || 'fedem').toLowerCase();
    const lineaKeyCtx = (lineaRef.includes('muni') || lineaRef.includes('quad') || lineaRef.includes('vikingo'))
      ? 'muni'
      : (lineaRef.includes('sidecreer') ? 'sidecreer' : 'fedem');
    const montoNetoCtx = Number(String(montoVal || 0).replace(/[^\d.-]/g, '')) || 0;
    const cuotasCtx = Math.max(1, parseInt(cuotasVal, 10) || 12);

    let simCtx = null;
    if (montoNetoCtx > 0 && typeof global.MOTOR_FINANCIERO_EXACTO !== 'undefined') {
      const m = global.MOTOR_FINANCIERO_EXACTO;
      let rawSim = null;
      if (lineaKeyCtx === 'fedem' && m.fedem[cuotasCtx]) rawSim = m.calcularFEDEM(montoNetoCtx, cuotasCtx);
      else if (lineaKeyCtx === 'sidecreer' && m.sidecreer[cuotasCtx]) rawSim = m.calcularSidecreer(montoNetoCtx, cuotasCtx);
      else if (lineaKeyCtx === 'muni' && m.municipales[cuotasCtx]) rawSim = m.calcularMunicipales(montoNetoCtx, cuotasCtx);
      if (rawSim) {
        const tasasCtx = typeof m.calcularTasasCompletas === 'function'
          ? m.calcularTasasCompletas(lineaKeyCtx, cuotasCtx, montoNetoCtx, rawSim.cuotaFinal)
          : {};
        simCtx = {
          capitalBruto: Number((rawSim.capitalBruto || 0).toFixed(2)),
          cuotaFinal: Number((rawSim.cuotaFinal || 0).toFixed(2)),
          totalPagar: Number((rawSim.totalPagar || 0).toFixed(2)),
          gastosAdmin: Number((rawSim.gastosAdmin || 0).toFixed(2)),
          gastosPct: tasasCtx.gastosPct || 0,
          seguroMensual: Number((rawSim.seguroMensual || 0).toFixed(2)),
          seguroPct: tasasCtx.seguroPct || 0,
          interesesFinancieros: Number((rawSim.interesesFinancieros || Math.max(0, rawSim.totalPagar - rawSim.capitalBruto - (rawSim.seguroMensual || 0) * cuotasCtx)).toFixed(2)),
          tna: tasasCtx.tna || 0,
          tem: tasasCtx.tem || 0,
          tea: tasasCtx.tea || 0,
          cft: tasasCtx.cft || 0
        };
      }
    }

    const cancelTxtDefault = 'Capital adeudado + intereses devengados a la fecha';

    const ctx = {
      expediente: { id: expId },
      expediente_uid: e.id ? String(e.id) : null,
      expediente_provisorio: (e.id_provisorio || e.idProvisorio) ? String(e.id_provisorio || e.idProvisorio) : null,
      expediente_definitivo: (e.id_definitivo || e.ID_Definitivo_Expediente || e.Nro_Definitivo) ? String(e.id_definitivo || e.ID_Definitivo_Expediente || e.Nro_Definitivo) : null,
      mostrar_validacion_expediente: mostrarValidacionExp,
      solicitante: {
        nombre: _pickFirstStrFirmas(sol.nombre, e.Apellido_Nombre, e.apellidoNombre, e.nombre, fa.nombre),
        dni: dniClean || String(fa.dni || '').replace(/\D/g, ''),
        cuil: _pickFirstStrFirmas(sol.cuil, dc.cuil, dl.cuil, e.cuil, e.CUIL, fa.cuil),
        domicilio: _pickFirstStrFirmas(sol.domicilio, dc.domicilio, e.domicilio, e.Domicilio, e.domicilio_historico, fa.domicilio),
        domicilio_historico: _pickFirstStrFirmas(sol.domicilio_historico, e.domicilio_historico, e.Domicilio_Historico_Solicitud, sol.domicilio, dc.domicilio, fa.domicilio),
        localidad: _pickFirstStrFirmas(sol.localidad, dc.localidad, e.localidad, e.Localidad, fa.localidad),
        telefono: _pickFirstStrFirmas(sol.telefono, sol.celular, dc.celular, dc.telefono, e.telefono, e.celular, e.Celular, fa.telefono, fa.celular),
        email: _pickFirstStrFirmas(sol.email, sol.Email, sol.correo, dc.email, e.email, e.Email, e.correo, fa.email),
        cbu: _pickFirstStrFirmas(sol.cbu, dc.cbu, db.cbu, e.cbu, e.CBU, fa.cbu),
        alias: _pickFirstStrFirmas(sol.alias, dc.alias, db.alias, e.alias, e.Alias_CBU, fa.alias),
        banco: _pickFirstStrFirmas(sol.banco, dc.banco, db.banco, e.banco, e.Banco, fa.banco),
        tipoCuenta: _pickFirstStrFirmas(sol.tipoCuenta, dc.tipoCuenta, db.tipoCuenta, e.tipoCuenta, e.Tipo_Cuenta, fa.tipoCuenta),
        nroCuenta: _pickFirstStrFirmas(sol.nroCuenta, dc.nroCuenta, db.nroCuenta, e.nroCuenta, e.Nro_Cuenta, fa.nroCuenta),
        tarjetaSidecreerNumero: _pickFirstStrFirmas(sol.tarjetaSidecreerNumero, dc.tarjetaSidecreerNumero, db.tarjetaSidecreerNumero, e.tarjetaSidecreerNumero, e.Tarjeta_Sidecreer_Numero, fa.tarjetaSidecreerNumero),
        tarjetaSidecreerVencimiento: _pickFirstStrFirmas(sol.tarjetaSidecreerVencimiento, dc.tarjetaSidecreerVencimiento, db.tarjetaSidecreerVencimiento, e.tarjetaSidecreerVencimiento, e.Tarjeta_Sidecreer_Vencimiento, fa.tarjetaSidecreerVencimiento),
        tarjetaSidecreerCvv: _pickFirstStrFirmas(sol.tarjetaSidecreerCvv, dc.tarjetaSidecreerCvv, db.tarjetaSidecreerCvv, e.tarjetaSidecreerCvv, e.Tarjeta_Sidecreer_CVV, fa.tarjetaSidecreerCvv),
        tarjetaSidecreerTitular: _pickFirstStrFirmas(sol.tarjetaSidecreerTitular, dc.tarjetaSidecreerTitular, db.tarjetaSidecreerTitular, e.tarjetaSidecreerTitular, e.Tarjeta_Sidecreer_Titular, fa.tarjetaSidecreerTitular, fa.tarjeta_sidecreer_titular),
        parejaNombre: _pickFirstStrFirmas(sol.parejaNombre, dc.parejaNombre, e.parejaNombre, e.Pareja_Nombre, fa.parejaNombre),
        parejaDni: _pickFirstStrFirmas(sol.parejaDni, dc.parejaDni, e.parejaDni, e.Pareja_DNI, fa.parejaDni),
        parejaEmail: _pickFirstStrFirmas(sol.parejaEmail, dc.parejaEmail, e.parejaEmail, e.Pareja_Email, fa.parejaEmail),
        parejaTelefono: _pickFirstStrFirmas(sol.parejaTelefono, dc.parejaTelefono, e.parejaTelefono, e.Pareja_Telefono, fa.parejaTelefono),
        organismo: _pickFirstStrFirmas(sol.organismo, dl.organismo, e.organismo, e.reparticion, e.Organismo, fa.organismo),
        dependencia: _pickFirstStrFirmas(sol.dependencia, dl.dependencia, e.dependencia, e.Dependencia, fa.dependencia),
        condicion: _pickFirstStrFirmas(sol.condicion, dl.condicion, e.condicion, e.Condicion, fa.condicion),
        cargo: _pickFirstStrFirmas(sol.cargo, dl.cargo, e.cargo, e.Cargo, fa.cargo),
        legajo: _pickFirstStrFirmas(sol.legajo, dl.legajo, e.legajo, e.Legajo_Municipal, e.Legajo, fa.legajo),
        categoriaMunicipal: _pickFirstStrFirmas(sol.categoriaMunicipal, dl.categoriaMunicipal, dl.Categoria_Municipal, e.categoriaMunicipal, e.Categoria_Municipal, fa.categoriaMunicipal),
        situacionRevista: _pickFirstStrFirmas(sol.situacionRevista, dl.situacionRevista, e.situacionRevista, e.Situacion_Revista, fa.situacionRevista),
        fechaIngresoLaboral: _pickFirstStrFirmas(sol.fechaIngresoLaboral, sol.Fecha_Ingreso_Laboral, dl.fechaIngresoLaboral, dl.Fecha_Ingreso_Laboral, e.fechaIngresoLaboral, e.Fecha_Ingreso_Laboral, fa.fechaIngresoLaboral),
        antiguedad: _pickFirstStrFirmas(sol.antiguedad, dl.antiguedad, e.antiguedad, e.Antiguedad, fa.antiguedad),
        estadoCivil: _pickFirstStrFirmas(sol.estadoCivil, dc.estadoCivil, e.estadoCivil, e.Estado_Civil, fa.estadoCivil),
        sexo: _pickFirstStrFirmas(sol.sexo, dc.sexo, e.sexo, e.Sexo, fa.sexo),
        fechaNacimiento: _pickFirstStrFirmas(sol.fechaNacimiento, sol.fechaNac, sol.fecha_nacimiento, dc.fechaNacimiento, dc.fechaNac, e.fechaNacimiento, e.fechaNac, e.fecha_nacimiento, e.Fecha_Nacimiento, fa.fechaNacimiento),
      },
      prestamo: {
        lineaNombre: _pickFirstStrFirmas(prop.lineaNombre, prest.lineaNombre, e.lineaNombre, e.Linea_Ayuda, e.linea_ayuda, e.linea),
        monto: montoVal,
        capitalBruto: _pickFirstNumFirmas(prop.capitalBruto, prop.capitalComputable, prest.capitalBruto) || (simCtx ? simCtx.capitalBruto : ''),
        cuotas: cuotasVal,
        valorCuota: cuotaVal !== undefined ? cuotaVal : (simCtx ? simCtx.cuotaFinal : ''),
        totalDevolver: totalVal !== undefined ? totalVal : (simCtx ? simCtx.totalPagar : ''),
        gastosAdmin: _pickFirstNumFirmas(prop.gastosAdmin, prest.gastosAdmin) || (simCtx ? simCtx.gastosAdmin : ''),
        gastosPct: _fmtPctCtx(prop.gastosPct || prest.gastosPct || (simCtx ? simCtx.gastosPct : '')),
        interesesFinancieros: _pickFirstNumFirmas(prop.interesesFinancieros, prest.interesesFinancieros) || (simCtx ? simCtx.interesesFinancieros : ''),
        seguroMensual: _pickFirstNumFirmas(prop.seguroMensual, prest.seguroMensual) || (simCtx ? simCtx.seguroMensual : ''),
        seguroPct: _fmtPctCtx(prop.seguroPct || prest.seguroPct || (simCtx ? simCtx.seguroPct : '')),
        tna: _fmtPctCtx(_pickFirstStrFirmas(prop.tna, prest.tna, prest.tnaRef, e.tna, e.TNA) || (simCtx ? simCtx.tna : '')),
        tem: _fmtPctCtx(prop.tem || prest.tem || e.tem || (simCtx ? simCtx.tem : '')),
        tea: _fmtPctCtx(prop.tea || prest.tea || e.tea || (simCtx ? simCtx.tea : '')),
        cft: _fmtPctCtx(prop.cft || prest.cft || e.cft || (simCtx ? simCtx.cft : '')),
        tipoTasa: _pickFirstStrFirmas(prop.tipoTasa, prest.tipoTasa, e.tipoTasa) || 'TASA FIJA',
        cancelacionAnticipadaSaldo: prop.cancelacionAnticipadaSaldo || prest.cancelacionAnticipadaSaldo || cancelTxtDefault,
        cancelacionAnticipadaCapital: prop.cancelacionAnticipadaCapital || prest.cancelacionAnticipadaCapital || cancelTxtDefault,
        cancelacionAnticipadaCuotas: prop.cancelacionAnticipadaCuotas || prest.cancelacionAnticipadaCuotas || cancelTxtDefault,
      },
      manuales: {},
    };

    const manualInputs = document.querySelectorAll('[data-firma-campo-valor]');
    manualInputs.forEach((inp) => {
      const cid = inp.getAttribute('data-firma-campo-valor');
      if (!cid) return;
      ctx.manuales[cid] = inp.value;
      if (inp.dataset && inp.dataset.userEdited === '1' && String(inp.value || '').trim() === '') {
        ctx.manuales['__vacio__:' + cid] = true;
      }
    });
    const origenInputs = document.querySelectorAll('[data-firma-origen-valor]');
    origenInputs.forEach((inp) => {
      const org = inp.getAttribute('data-firma-origen-valor');
      if (!org) return;
      ctx.manuales['origen:' + org] = inp.value;
      if (inp.dataset && inp.dataset.userEdited === '1' && String(inp.value || '').trim() === '') {
        ctx.manuales['__vacio__:origen:' + org] = true;
      }
    });
    return ctx;
  }

  function resolverPreviewLocal(campo, ctx) {
    if (!campo) return '';
    if (campo.tipo === 'borrador' || campo.origen_campo === 'campo_vacio') return '';
    if (campo.tipo === 'firma') return '[Firma manuscrita]';
    if (campo.tipo === 'sello') return '[Sello Oficial PNG]';
    const origen = String(campo.origen_campo || 'manual');
    const now = new Date();
    const arParts = {};
    try {
      new Intl.DateTimeFormat('es-AR', {
        timeZone: 'America/Argentina/Buenos_Aires',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).formatToParts(now).forEach((p) => { arParts[p.type] = p.value; });
    } catch (_) {}
    const diaAr = arParts.day || String(now.getDate()).padStart(2, '0');
    const mesAr = arParts.month || String(now.getMonth() + 1).padStart(2, '0');
    const anioAr = arParts.year || String(now.getFullYear());
    if (origen === 'fecha.hoy') return `${diaAr}/${mesAr}/${anioAr}`;
    if (origen === 'fecha.dia') return diaAr;
    if (origen === 'fecha.mes') return mesAr;
    if (origen === 'fecha.mesNombre') {
      const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
      return meses[(parseInt(mesAr, 10) || 1) - 1] || '';
    }
    if (origen === 'fecha.anio') return anioAr;
    if (origen === 'manual') return campo.valor_manual || '';
    const partes = origen.split('.');
    let cur = ctx;
    for (const p of partes) {
      if (cur && Object.prototype.hasOwnProperty.call(cur, p)) cur = cur[p];
      else return campo.valor_manual || '';
    }
    return cur != null ? String(cur) : (campo.valor_manual || '');
  }

  // ==================== MODO SIMPLIFICADO POR ROL & CAMBIO DE SUBTABS ====================
  function setCanalEntregaAnalistaFirma(canal) {
    const raw = String(canal || '').toLowerCase();
    const selVal = (raw === 'whatsapp' || raw === 'email') ? raw : 'manual';
    state.canalEntregaAnalista = selVal;
    const sel = document.getElementById('selFirmaCanalPin');
    if (sel && sel.value !== selVal) {
      sel.value = selVal;
    }
    if (typeof global.onToggleCanalPinGenerador === 'function') {
      global.onToggleCanalPinGenerador();
    }
  }

  function aplicarModoGeneradorPorRol_() {
    const soloAnalista = esRolSoloAnalistaFirmas();
    const setVis = (id, show, disp = '') => {
      const el = document.getElementById(id);
      if (el) el.style.display = show ? disp : 'none';
    };

    setVis('firmasBreadcrumb', !soloAnalista);
    setVis('firmasHeroBanner', !soloAnalista);

    const lblTabGen = document.getElementById('lblTabFirmaGenerar');
    if (lblTabGen) {
      lblTabGen.textContent = soloAnalista ? 'Generar Firma' : 'Generar y Enviar a Firma';
    }
    const lblTabBand = document.getElementById('lblTabFirmaBandeja');
    if (lblTabBand) {
      lblTabBand.textContent = soloAnalista ? 'Bandeja de Firmas' : 'Bandeja de Documentos y Evidencia';
    }
    const lblHeroTit = document.getElementById('lblGenerarHeroTitle');
    if (lblHeroTit) {
      lblHeroTit.textContent = soloAnalista ? 'Generar Firma Electrónica' : 'Generación y Envío de Solicitud de Firma';
    }
    const lblHeroSub = document.getElementById('lblGenerarHeroSub');
    if (lblHeroSub) {
      lblHeroSub.textContent = soloAnalista
        ? 'Elegí el documento, vinculalo a un expediente y elegí cómo enviar la firma.'
        : 'Completá los datos faltantes, verificá las validaciones requeridas y generá el enlace seguro.';
    }

    setVis('firmasModalidadAccordion', true);
    setVis('firmaModalidadSeguridadBox', true);
    setVis('firmasPersonalizarValidacionesAccordion', true);
    setVis('selFirmaPlantilla', !soloAnalista);
    setVis('firmaPlantillaRadioList', soloAnalista, 'flex');
    setVis('btnEditarPlantillaDesdeGenerar', !soloAnalista, 'inline-flex');
    setVis('btnLegajoZipFirmas', !soloAnalista, 'inline-flex');
    if (soloAnalista) setVis('wrapChkFirmaMostrarVerValidacion', false);
    setVis('firmaStepCardWhatsapp', true);
    setVis('badgeEstadoBotWaFirmas', !soloAnalista, 'inline-flex');
    if (soloAnalista) setVis('wrapFirmaEmailPin', false);
    setVis('firmaPaqueteAccordion', !soloAnalista);
    setVis('firmaValidacionesResumen', !soloAnalista, 'flex');
    if (soloAnalista) setVis('firmaSelloInstitucionalWrap', false);
    setVis('accFirmasPruebaPresencial', !soloAnalista);
    setVis('btnGenerarPreviewPdfFirma', true, 'inline-flex');
    setVis('btnGenerarDescargarPdfFirma', !soloAnalista, 'inline-flex');
    setVis('firmaFirmantesHeaderAdmin', !soloAnalista, 'flex');
    setVis('firmaCamposSectionHead', !soloAnalista, 'flex');
    if (soloAnalista) setVis('firmaCamposModoBar', false);

    const lblCamposTit = document.getElementById('lblAccFirmasCamposTitulo');
    if (lblCamposTit) {
      lblCamposTit.textContent = soloAnalista
        ? '📝 Completar campos faltantes del documento'
        : '3. Datos del documento y campos faltantes';
    }

    if (soloAnalista) {
      if (!state._accordionsInitializedAnalista) {
        const chkPdf = document.getElementById('chkGenReqPdf');
        if (chkPdf) chkPdf.checked = true;
      }
      if (typeof global.onToggleCanalPinGenerador === 'function') {
        global.onToggleCanalPinGenerador();
      }
    } else {
      const lblBtn = document.getElementById('lblBtnGenerarFirmaPrincipal');
      if (lblBtn) lblBtn.textContent = 'Generar Enlace(s) de Firma (24 h)';
    }

    const accPers = document.getElementById('firmasPersonalizarValidacionesAccordion');
    if (accPers) {
      accPers.classList.toggle('firmas-accordion--analista-box', soloAnalista);
      if (!state._accordionsInitializedPers) {
        accPers.open = false;
        state._accordionsInitializedPers = true;
      }
    }

    const accFirm = document.getElementById('accFirmasFirmantes');
    const accCamp = document.getElementById('firmasCamposDocAccordion');
    const firmBox = document.getElementById('firmaFirmantesBox');
    if (accFirm) {
      accFirm.classList.toggle('firmas-accordion--admin-flat', !soloAnalista);
      accFirm.classList.toggle('firmas-accordion--analista-box', soloAnalista);
      if (soloAnalista) {
        if (!state._accordionsInitializedAnalista) accFirm.open = false;
      } else {
        accFirm.open = true;
      }
    }
    if (firmBox) {
      firmBox.style.marginTop = soloAnalista ? '0.65rem' : '0';
      if (soloAnalista) {
        firmBox.style.background = 'transparent';
        firmBox.style.border = 'none';
        firmBox.style.padding = '0';
      } else {
        firmBox.style.background = '';
        firmBox.style.border = '';
        firmBox.style.padding = '';
      }
    }
    if (accCamp) {
      accCamp.classList.toggle('firmas-accordion--analista-box', soloAnalista);
      if (soloAnalista && !state._accordionsInitializedAnalista) {
        accCamp.open = false;
      }
    }
    if (soloAnalista) {
      state._accordionsInitializedAnalista = true;
    }
  }

  function aplicarModoBandejaPorRol_() {
    const soloAnalista = esRolSoloAnalistaFirmas();
    const esAdmin = esRolAdminFirmas();
    const setVis = (id, show, disp = 'inline-flex') => {
      const el = document.getElementById(id);
      if (el) el.style.display = show ? disp : 'none';
    };
    setVis('btnExportarBandejaFirmasCsv', !soloAnalista, 'inline-flex');
    setVis('btnCertificadoPadesFirmas', !soloAnalista, 'inline-flex');
    setVis('btnRepararPdfsFirmasBandeja', esAdmin, 'inline-flex');

    const thEv = document.getElementById('thBandejaFirmaEvidencia');
    if (thEv) {
      thEv.style.display = soloAnalista ? 'none' : '';
    }
    const thAcc = document.getElementById('thBandejaFirmaAcciones');
    if (thAcc) {
      thAcc.textContent = 'Acciones';
    }
    if (state.metricasFirmas) {
      renderMetricasFirmas(state.metricasFirmas);
    }
  }

  function cambiarTabFirmas(tabKey) {
    const soloAnalista = esRolSoloAnalistaFirmas();
    const esAdmin = esRolAdminFirmas();
    const puedeVerEliminados = esAdminOAnalistaFirma();
    let targetTab = tabKey || 'generar';
    if (!esAdmin && (targetTab === 'editor' || targetTab === 'regenerar')) {
      targetTab = 'generar';
    }
    if (!puedeVerEliminados && targetTab === 'eliminados') {
      targetTab = 'generar';
    }
    aplicarModoGeneradorPorRol_();
    aplicarModoBandejaPorRol_();

    const tabs = ['generar', 'bandeja', 'eliminados', 'editor', 'regenerar'];
    tabs.forEach((k) => {
      const btn = document.getElementById('btnTabFirma_' + k);
      const pnl = document.getElementById('panelFirmas_' + k);
      if (btn) {
        if ((k === 'editor' || k === 'regenerar') && !esAdmin) {
          btn.style.display = 'none';
        } else if (k === 'eliminados' && !puedeVerEliminados) {
          btn.style.display = 'none';
        } else {
          btn.style.display = 'inline-flex';
        }
        btn.classList.toggle('active', k === targetTab);
        btn.style.background = '';
        btn.style.color = '';
        btn.style.borderColor = '';
        btn.style.boxShadow = '';
      }
      if (pnl) pnl.style.display = k === targetTab ? 'block' : 'none';
    });
    if (targetTab === 'bandeja' || (targetTab === 'eliminados' && puedeVerEliminados)) cargarBandejaFirmas();
    if (targetTab === 'regenerar' && typeof cargarPantallaRegenerarModelo === 'function') cargarPantallaRegenerarModelo();
  }

  // ==================== SELLO PNG OFICIAL ====================
  function cargarSelloGuardado() {
    try {
      const saved = localStorage.getItem(LS_SELLO_KEY) || '';
      if (saved) state.selloPngBase64 = saved;
    } catch (_e) {}
    renderPreviewSelloPng();
  }

  function renderPreviewSelloPng() {
    const box = document.getElementById('previewSelloPngBox');
    if (!box) return;
    if (state.selloPngBase64) {
      const src = state.selloPngBase64.startsWith('data:')
        ? state.selloPngBase64
        : ('data:image/png;base64,' + state.selloPngBase64);
      box.innerHTML = `<img src="${src}" alt="Sello Oficial AMMER" style="max-width:100%;max-height:100%;object-fit:contain;"/>`;
    } else {
      box.textContent = 'Sin sello';
    }
  }

  async function onArchivoSelloPngSeleccionado(ev) {
    const file = ev.target && ev.target.files && ev.target.files[0];
    if (!file) return;
    try {
      const b64 = await fileToBase64(file);
      state.selloPngBase64 = b64;
      const chk = document.getElementById('chkRecordarSelloOficial');
      if (chk && chk.checked) {
        try { localStorage.setItem(LS_SELLO_KEY, b64); } catch (_e) {}
      }
      renderPreviewSelloPng();
      notify('Sello oficial PNG cargado correctamente.', 'success');
    } catch (err) {
      notify('Error leyendo imagen de sello: ' + err.message, 'error');
    }
  }

  function limpiarSelloPngOficial() {
    state.selloPngBase64 = '';
    try { localStorage.removeItem(LS_SELLO_KEY); } catch (_e) {}
    const inp = document.getElementById('inpFirmaSelloPngFile');
    if (inp) inp.value = '';
    renderPreviewSelloPng();
  }

  function renderSelectorPaquetePlantillas() {
    const cont = document.getElementById('firmaPaquetePlantillasContainer');
    if (!cont) return;
    if (state.plantillas.length === 0) {
      cont.innerHTML = '<span style="font-size:0.75rem;color:#64748b;">No hay plantillas disponibles aún.</span>';
      return;
    }
    cont.innerHTML = state.plantillas.map((p) => {
      const checked = state.selectedPlantillasPaqueteIds.includes(p.id);
      return `
        <label class="firmas-check-pill firmas-check-pill--compact">
          <input type="checkbox" ${checked ? 'checked' : ''} onchange="window.togglePlantillaEnPaquete('${escHtml(p.id)}', this.checked)"/>
          <span>${escHtml(p.nombre)}</span>
          <span style="font-weight:600;color:#64748b;font-size:0.7rem;">(${p.paginas || 1} pág.)</span>
        </label>
      `;
    }).join('');
  }

  function obtenerPlantillasSeleccionadasGenerador() {
    if (Array.isArray(state.selectedPlantillasPaqueteIds) && state.selectedPlantillasPaqueteIds.length > 0) {
      const list = state.selectedPlantillasPaqueteIds
        .map((id) => state.plantillas.find((p) => p.id === id))
        .filter(Boolean);
      if (list.length > 0) return list;
    }
    return state.selectedPlantillaGenerar ? [state.selectedPlantillaGenerar] : [];
  }

  function togglePlantillaEnPaquete(plantillaId, checked) {
    const idx = state.selectedPlantillasPaqueteIds.indexOf(plantillaId);
    if (checked && idx === -1) {
      state.selectedPlantillasPaqueteIds.push(plantillaId);
    } else if (!checked && idx !== -1) {
      state.selectedPlantillasPaqueteIds.splice(idx, 1);
    }
    renderSelectorPaquetePlantillas();
    const activas = obtenerPlantillasSeleccionadasGenerador();
    state.firmantesGenerar = derivarFirmantesDePlantillas(activas);
    renderCamposCompletarFormulario();
  }

  async function cargarPlantillas() {
    const selGen = document.getElementById('selFirmaPlantilla');
    const selEdit = document.getElementById('selEditarPlantillaExistente');
    try {
      const data = await apiFetchJson('/api/firmas/plantillas', { method: 'GET' });
      state.plantillas = Array.isArray(data.plantillas) ? data.plantillas : [];
    } catch (err) {
      console.warn('Error cargando plantillas de firma:', err);
      state.plantillas = [];
      if (String(err && err.message || '').toLowerCase().includes('autentic') || String(err && err.message || '').toLowerCase().includes('sesi')) {
        notify(err.message, 'warning');
      }
    }

    if (selGen) {
      const prev = selGen.value;
      const soloAnalista = esRolSoloAnalistaFirmas();
      selGen.innerHTML = '<option value="">-- Seleccionar documento --</option>' +
        state.plantillas.map((p) => {
          const label = soloAnalista
            ? escHtml(p.nombre)
            : `${escHtml(p.nombre)} (${escHtml(p.categoria || 'GENERAL')} · ${(p.campos_json || []).length} campos)`;
          return `<option value="${escHtml(p.id)}">${label}</option>`;
        }).join('');
      if (prev && state.plantillas.some((p) => p.id === prev)) selGen.value = prev;
      else if (state.plantillas.length > 0 && !selGen.value) selGen.value = state.plantillas[0].id;
      const radioList = document.getElementById('firmaPlantillaRadioList');
      if (radioList) {
        if (state.plantillas.length === 0) {
          radioList.innerHTML = '<div style="font-size:0.78rem;color:#64748b;padding:0.4rem;">No hay documentos disponibles.</div>';
        } else {
          radioList.innerHTML = state.plantillas.map((p) => {
            const checked = selGen.value === p.id;
            return `<label class="firmas-radio-option${checked ? ' is-selected' : ''}">
              <input type="radio" name="radFirmaPlantilla" value="${escHtml(p.id)}" ${checked ? 'checked' : ''} />
              <span>${escHtml(p.nombre)}</span>
            </label>`;
          }).join('');
          radioList.querySelectorAll('input[name="radFirmaPlantilla"]').forEach((rad) => {
            rad.addEventListener('change', () => {
              selGen.value = rad.value;
              radioList.querySelectorAll('.firmas-radio-option').forEach((lbl) => {
                lbl.classList.toggle('is-selected', lbl.contains(rad));
              });
              onPlantillaGenerarChange();
            });
          });
        }
      }
      renderSelectorPaquetePlantillas();
      onPlantillaGenerarChange();
    } else {
      renderSelectorPaquetePlantillas();
    }

    if (selEdit) {
      selEdit.innerHTML = '<option value="">-- Cargar plantilla guardada para editar --</option>' +
        state.plantillas.map((p) => `<option value="${escHtml(p.id)}">${escHtml(p.nombre)} (${p.paginas || 1} pág.)</option>`).join('');
    }
  }

  function normalizarTextoBusquedaExp_(v) {
    return String(v || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function extraerMetaExpediente_(s) {
    const nom = (s && s.solicitante && s.solicitante.nombre) || (s && (s.Apellido_Nombre || s.nombre)) || 'Socio';
    const dni = String((s && s.solicitante && s.solicitante.dni) || (s && (s.dni || s.DNI)) || '').trim();
    const cuil = String((s && s.solicitante && s.solicitante.cuil) || (s && s.cuil) || '').trim();
    const cod = String((s && (s.id_definitivo || s.id_provisorio || s.id)) || '');
    const linea = (s && s.prestamo && s.prestamo.lineaNombre) || (s && (s.lineaNombre || s.linea)) || '';
    return { nom: String(nom), dni, cuil, cod, linea: String(linea || '') };
  }

  function filtrarListaExpedientes_(list, queryRaw) {
    const q = normalizarTextoBusquedaExp_(queryRaw);
    if (!q) return list;
    const qNum = q.replace(/\D/g, '');
    const tokens = q.split(/\s+/).filter(Boolean);
    return list.filter((s) => {
      const m = extraerMetaExpediente_(s);
      const hay = normalizarTextoBusquedaExp_(`${m.cod} ${m.nom} ${m.dni} ${m.cuil} ${m.linea} ${s.id || ''}`);
      const dniClean = m.dni.replace(/\D/g, '');
      const cuilClean = m.cuil.replace(/\D/g, '');
      if (qNum && qNum.length >= 3 && (dniClean.includes(qNum) || cuilClean.includes(qNum))) {
        return true;
      }
      return tokens.every((tk) => hay.includes(tk));
    });
  }

  function renderSugerenciasExpediente_(matches, queryRaw, mostrarLista) {
    const box = document.getElementById('listaSugerenciasExpFirma');
    const lblCount = document.getElementById('lblCountExpFirma');
    const btnClr = document.getElementById('btnLimpiarBuscarExpFirma');
    const allList = getExpedientesLocales();
    const qTrim = String(queryRaw || '').trim();

    if (btnClr) btnClr.style.display = qTrim ? 'inline-flex' : 'none';
    if (lblCount) {
      lblCount.textContent = qTrim
        ? `${matches.length} de ${allList.length}`
        : (allList.length ? `${allList.length} exp.` : '');
    }
    if (!box) return;
    if (!mostrarLista || (!qTrim && matches.length === allList.length)) {
      box.style.display = 'none';
      box.innerHTML = '';
      return;
    }

    if (matches.length === 0) {
      box.innerHTML = `<div style="padding:0.65rem 0.8rem;font-size:0.78rem;color:#64748b;text-align:center;">Sin coincidencias para "<strong>${escHtml(qTrim)}</strong>"</div>`;
      box.style.display = 'block';
      return;
    }

    const top = matches.slice(0, 25);
    box.innerHTML = top.map((s) => {
      const m = extraerMetaExpediente_(s);
      const selId = String((document.getElementById('selFirmaExpediente') || {}).value || '');
      const isAct = selId && String(s.id) === selId;
      return `
        <button type="button" onclick="window.seleccionarExpedienteDesdeBusquedaFirma('${escHtml(String(s.id))}')" style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;text-align:left;padding:0.52rem 0.72rem;border:none;border-bottom:1px solid #f1f5f9;background:${isAct ? '#eff6ff' : '#ffffff'};cursor:pointer;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:0.8rem;font-weight:800;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(m.nom)}</div>
            <div style="font-size:0.71rem;color:#475569;margin-top:1px;">
              <span class="font-mono">DNI ${escHtml(m.dni || '-')}</span> · Exp: <strong>${escHtml(m.cod)}</strong>${m.linea ? ' · ' + escHtml(m.linea) : ''}
            </div>
          </div>
          <span style="font-size:0.7rem;font-weight:800;color:${isAct ? '#1d4ed8' : '#0f2744'};background:${isAct ? '#dbeafe' : '#f1f5f9'};padding:2px 8px;border-radius:9999px;flex-shrink:0;">${isAct ? '✓ Activo' : 'Elegir'}</span>
        </button>
      `;
    }).join('') + (matches.length > 25 ? `<div style="padding:0.4rem 0.7rem;font-size:0.7rem;color:#64748b;background:#f8fafc;text-align:center;">Mostrando 25 de ${matches.length} coincidencias. Afiná la búsqueda.</div>` : '');
    box.style.display = 'block';
  }

  function poblarSelectorExpedientes(mostrarSugerencias = false) {
    const sel = document.getElementById('selFirmaExpediente');
    if (!sel) return;
    const prev = sel.value;
    const allList = getExpedientesLocales();
    const queryRaw = state.filtroExpedienteGenerar || '';
    const matches = filtrarListaExpedientes_(allList, queryRaw);

    let optionsList = matches.slice();
    if (prev && !optionsList.some((s) => String(s.id) === String(prev))) {
      const prevObj = allList.find((s) => String(s.id) === String(prev));
      if (prevObj) optionsList.unshift(prevObj);
    }

    sel.innerHTML = '<option value="">Carga manual (sin expediente)</option>' +
      optionsList.map((s) => {
        const m = extraerMetaExpediente_(s);
        return `<option value="${escHtml(s.id)}">${escHtml(m.cod)} — ${escHtml(m.nom)} (DNI ${escHtml(m.dni)})</option>`;
      }).join('');
    if (prev && optionsList.some((s) => String(s.id) === String(prev))) {
      sel.value = prev;
    }
    renderSugerenciasExpediente_(matches, queryRaw, Boolean(mostrarSugerencias));
    renderCamposCompletarFormulario();
  }

  function filtrarExpedientesGenerador(query, desdeFocus) {
    state.filtroExpedienteGenerar = String(query || '');
    const allList = getExpedientesLocales();
    const matches = filtrarListaExpedientes_(allList, state.filtroExpedienteGenerar);
    const sel = document.getElementById('selFirmaExpediente');
    const prev = sel ? sel.value : '';
    let optionsList = matches.slice();
    if (prev && !optionsList.some((s) => String(s.id) === String(prev))) {
      const prevObj = allList.find((s) => String(s.id) === String(prev));
      if (prevObj) optionsList.unshift(prevObj);
    }
    if (sel) {
      sel.innerHTML = '<option value="">Carga manual (sin expediente)</option>' +
        optionsList.map((s) => {
          const m = extraerMetaExpediente_(s);
          return `<option value="${escHtml(s.id)}">${escHtml(m.cod)} — ${escHtml(m.nom)} (DNI ${escHtml(m.dni)})</option>`;
        }).join('');
      if (prev && optionsList.some((s) => String(s.id) === String(prev))) {
        sel.value = prev;
      }
    }
    const debeMostrar = Boolean(String(query || '').trim()) || Boolean(desdeFocus && String(query || '').trim());
    renderSugerenciasExpediente_(matches, state.filtroExpedienteGenerar, debeMostrar);
  }

  async function enriquecerExpedienteDesdeFichaAsociado_(exp) {
    if (!exp) return;
    const sol = exp.solicitante || {};
    const dni = String(sol.dni || exp.dni || exp.DNI || exp.DNI_Asociado || '').replace(/\D/g, '').trim();
    if (!dni || dni.length < 7) return;
    state._fichaAsociadoCacheByDni = state._fichaAsociadoCacheByDni || {};
    state._fichaAsociadoPromises = state._fichaAsociadoPromises || {};
    if (state._fichaAsociadoCacheByDni[dni]) return;
    if (state._fichaAsociadoPromises[dni]) {
      await state._fichaAsociadoPromises[dni];
      return;
    }

    const p = (async () => {
      const combinado = { dni };
      const mergeObj = (src) => {
        if (!src || typeof src !== 'object') return;
        const mapPair = (targetKey, keys) => {
          if (combinado[targetKey]) return;
          for (const k of keys) {
            const val = src[k];
            if (val !== null && val !== undefined) {
              const s = String(val).trim();
              if (s && s !== 'undefined' && s !== 'null' && s !== 'SIN_ESPECIFICAR') {
                combinado[targetKey] = s;
                return;
              }
            }
          }
        };
        mapPair('nombre', ['apellido_nombres', 'nombreCompleto', 'Apellido_Nombre', 'nombre']);
        if (!combinado.nombre && src.apellido && src.nombres) combinado.nombre = `${src.apellido} ${src.nombres}`.trim();
        mapPair('cuil', ['cuil', 'CUIL']);
        mapPair('domicilio', ['domicilio', 'domicilio_dni', 'domicilio_completo', 'servicio_domicilio', 'Domicilio']);
        mapPair('localidad', ['localidad', 'Localidad']);
        mapPair('telefono', ['telefono', 'celular', 'Celular', 'Telefono']);
        mapPair('email', ['email', 'Email', 'correo']);
        mapPair('banco', ['banco', 'Banco']);
        mapPair('tipoCuenta', ['tipoCuenta', 'Tipo_Cuenta']);
        mapPair('nroCuenta', ['nroCuenta', 'Nro_Cuenta']);
        mapPair('cbu', ['cbu', 'CBU']);
        mapPair('alias', ['alias', 'Alias_CBU']);
        mapPair('tarjetaSidecreerNumero', ['tarjetaSidecreerNumero', 'Tarjeta_Sidecreer_Numero']);
        mapPair('tarjetaSidecreerVencimiento', ['tarjetaSidecreerVencimiento', 'Tarjeta_Sidecreer_Vencimiento']);
        mapPair('tarjetaSidecreerCvv', ['tarjetaSidecreerCvv', 'Tarjeta_Sidecreer_CVV']);
        mapPair('tarjetaSidecreerTitular', ['tarjetaSidecreerTitular', 'Tarjeta_Sidecreer_Titular', 'tarjeta_sidecreer_titular']);
        mapPair('parejaNombre', ['parejaNombre', 'Pareja_Nombre']);
        mapPair('parejaDni', ['parejaDni', 'Pareja_DNI']);
        mapPair('parejaEmail', ['parejaEmail', 'Pareja_Email']);
        mapPair('parejaTelefono', ['parejaTelefono', 'Pareja_Telefono']);
        mapPair('organismo', ['organismo', 'Organismo']);
        mapPair('dependencia', ['dependencia', 'Dependencia']);
        mapPair('condicion', ['condicion', 'Condicion']);
        mapPair('cargo', ['cargo', 'Cargo']);
        mapPair('legajo', ['legajo', 'Legajo_Municipal', 'Legajo']);
        mapPair('categoriaMunicipal', ['categoriaMunicipal', 'Categoria_Municipal']);
        mapPair('situacionRevista', ['situacionRevista', 'Situacion_Revista']);
        mapPair('fechaIngresoLaboral', ['fechaIngresoLaboral', 'Fecha_Ingreso_Laboral', 'fechaIngreso', 'fecha_ingreso']);
        mapPair('antiguedad', ['antiguedad', 'Antiguedad']);
        mapPair('estadoCivil', ['estadoCivil', 'Estado_Civil']);
        mapPair('sexo', ['sexo', 'Sexo']);
        mapPair('fechaNacimiento', ['fechaNacimiento', 'fechaNac', 'fecha_nacimiento', 'Fecha_Nacimiento']);
      };

      const tareas = [];
      if (typeof global.callApi === 'function') {
        tareas.push(
          global.callApi({ action: 'buscarAsociadoPorDNI', dni })
            .then((res) => {
              const asoc = res && res.ok && res.data && (res.data.asociado || (res.data.encontrado ? res.data : null));
              if (asoc) mergeObj(asoc);
            })
            .catch(() => {})
        );
      }
      if (typeof global.fetchConTimeout === 'function') {
        tareas.push(
          global.fetchConTimeout(`${getApiBase()}/api/asociados/${encodeURIComponent(dni)}/ficha`, { method: 'GET' }, 10000)
            .then((r) => (r && r.ok ? r.json() : null))
            .then((data) => {
              if (!data || !data.encontrado) return;
              if (data.asociado) mergeObj(data.asociado);
              const vig = data.vigentes_por_tipo || {};
              ['RECIBO', 'DNI', 'SERVICIO'].forEach((k) => {
                const ext = vig[k] && vig[k].datos_extraidos_json;
                if (ext) mergeObj(ext);
              });
            })
            .catch(() => {})
        );
      }

      await Promise.all(tareas);
      state._fichaAsociadoCacheByDni[dni] = combinado;
      delete state._fichaAsociadoPromises[dni];

      // Si el mismo expediente sigue seleccionado, rellenar campos que hayan quedado vacíos sin pisar ediciones manuales
      const expActual = getExpedienteSeleccionadoEnGenerador();
      const dniActual = expActual
        ? String((expActual.solicitante && expActual.solicitante.dni) || expActual.dni || expActual.DNI || expActual.DNI_Asociado || '').replace(/\D/g, '').trim()
        : '';
      if (dniActual !== dni) return;

      const ctxNuevo = construirContextoDesdeExpediente(expActual);
      document.querySelectorAll('[data-firma-origen-valor]').forEach((inp) => {
        if (inp.dataset && inp.dataset.userEdited === '1') return;
        if (String(inp.value || '').trim() !== '') return;
        const org = inp.getAttribute('data-firma-origen-valor');
        const valNuevo = resolverPreviewLocal({ origen_campo: org }, ctxNuevo);
        if (valNuevo) inp.value = valNuevo;
      });

      const inpWa = document.getElementById('inpFirmaTelefonoWa');
      if (inpWa && (!inpWa.dataset || inpWa.dataset.userEdited !== '1') && !String(inpWa.value || '').trim() && ctxNuevo.solicitante.telefono) {
        inpWa.value = ctxNuevo.solicitante.telefono;
      }
      const inpEm = document.getElementById('inpFirmaEmailPin');
      if (inpEm && (!inpEm.dataset || inpEm.dataset.userEdited !== '1') && !String(inpEm.value || '').trim() && ctxNuevo.solicitante.email) {
        inpEm.value = ctxNuevo.solicitante.email;
      }
      if (state.firmantesGenerar[0]) {
        let cambioFirmante = false;
        if (!state.firmantesGenerar[0].nombre && ctxNuevo.solicitante.nombre) { state.firmantesGenerar[0].nombre = ctxNuevo.solicitante.nombre; cambioFirmante = true; }
        if (!state.firmantesGenerar[0].dni && ctxNuevo.solicitante.dni) { state.firmantesGenerar[0].dni = ctxNuevo.solicitante.dni; cambioFirmante = true; }
        if (!state.firmantesGenerar[0].telefono && ctxNuevo.solicitante.telefono) { state.firmantesGenerar[0].telefono = ctxNuevo.solicitante.telefono; cambioFirmante = true; }
        if (cambioFirmante) renderFirmantesGenerar(ctxNuevo);
      }
    })();

    state._fichaAsociadoPromises[dni] = p;
    await p;
  }

  function aplicarCambioExpedienteGenerador_() {
    const exp = getExpedienteSeleccionadoEnGenerador();
    const nuevoId = exp ? String(exp.id || '') : '';
    if (nuevoId !== state._ultimoExpIdFirmas) {
      state._ultimoExpIdFirmas = nuevoId;
      state._valoresTempCamposGenerar = null;
      if (state.firmantesGenerar && state.firmantesGenerar[0]) {
        state.firmantesGenerar[0].nombre = '';
        state.firmantesGenerar[0].dni = '';
        state.firmantesGenerar[0].telefono = '';
      }
      const inpWa = document.getElementById('inpFirmaTelefonoWa');
      if (inpWa) {
        inpWa.value = '';
        if (inpWa.dataset) inpWa.dataset.userEdited = '';
      }
      const inpEm = document.getElementById('inpFirmaEmailPin');
      if (inpEm) {
        inpEm.value = '';
        if (inpEm.dataset) inpEm.dataset.userEdited = '';
      }
    }
    renderCamposCompletarFormulario();
    if (exp) {
      enriquecerExpedienteDesdeFichaAsociado_(exp);
    }
  }

  function seleccionarExpedienteDesdeBusquedaFirma(expId) {
    const sel = document.getElementById('selFirmaExpediente');
    if (!sel) return;
    const allList = getExpedientesLocales();
    const elegido = allList.find((s) => String(s.id) === String(expId));
    if (!Array.from(sel.options).some((o) => String(o.value) === String(expId)) && elegido) {
      const m = extraerMetaExpediente_(elegido);
      const opt = document.createElement('option');
      opt.value = String(elegido.id);
      opt.textContent = `${m.cod} — ${m.nom} (DNI ${m.dni})`;
      sel.appendChild(opt);
    }
    sel.value = String(expId || '');
    const box = document.getElementById('listaSugerenciasExpFirma');
    if (box) box.style.display = 'none';
    if (elegido) {
      const m = extraerMetaExpediente_(elegido);
      const inp = document.getElementById('inpBuscarExpedienteFirma');
      if (inp) inp.value = `${m.nom} (${m.dni})`;
      state.filtroExpedienteGenerar = `${m.nom} (${m.dni})`;
      const btnClr = document.getElementById('btnLimpiarBuscarExpFirma');
      if (btnClr) btnClr.style.display = 'inline-flex';
    }
    aplicarCambioExpedienteGenerador_();
  }

  function limpiarBusquedaExpedienteFirma() {
    state.filtroExpedienteGenerar = '';
    const inp = document.getElementById('inpBuscarExpedienteFirma');
    if (inp) inp.value = '';
    const box = document.getElementById('listaSugerenciasExpFirma');
    if (box) box.style.display = 'none';
    poblarSelectorExpedientes(false);
    if (inp) inp.focus();
  }

  function onKeyDownBuscarExpedienteFirma(ev) {
    if (!ev) return;
    if (ev.key === 'Escape') {
      const box = document.getElementById('listaSugerenciasExpFirma');
      if (box) box.style.display = 'none';
      return;
    }
    if (ev.key === 'Enter') {
      ev.preventDefault();
      const allList = getExpedientesLocales();
      const matches = filtrarListaExpedientes_(allList, state.filtroExpedienteGenerar);
      if (matches.length > 0) {
        seleccionarExpedienteDesdeBusquedaFirma(matches[0].id);
      }
    }
  }

  function onExpedienteGenerarSeleccionado() {
    const box = document.getElementById('listaSugerenciasExpFirma');
    if (box) box.style.display = 'none';
    aplicarCambioExpedienteGenerador_();
  }

  function editarPlantillaSeleccionadaEnGenerador() {
    const sel = document.getElementById('selFirmaPlantilla');
    const pid = sel ? sel.value : '';
    if (!pid) {
      notify('Seleccioná una plantilla PDF primero para editarla.', 'warning');
      return;
    }
    cambiarTabFirmas('editor');
    const selEdit = document.getElementById('selEditarPlantillaExistente');
    if (selEdit) selEdit.value = pid;
    cargarPlantillaEnEditor(pid);
  }

  function esCampoFechaAutomatico_(campo) {
    if (!campo) return false;
    const tipo = String(campo.tipo || '').trim().toLowerCase();
    const org = String(campo.origen_campo || '').trim().toLowerCase();
    return org.startsWith('fecha.') || (tipo === 'fecha' && (!org || org === 'manual' || org.startsWith('fecha.')));
  }

  function esCampoNoEditableGenerador_(campo) {
    if (!campo) return true;
    const tipo = String(campo.tipo || '').trim().toLowerCase();
    const org = String(campo.origen_campo || '').trim().toLowerCase();
    return tipo === 'firma' || tipo === 'sello' || tipo === 'borrador' || org === 'campo_vacio' || esCampoFechaAutomatico_(campo);
  }

  function obtenerClaveAsignacionCampo_(campo) {
    const org = String((campo && campo.origen_campo) || 'manual').trim();
    if (org && org !== 'manual') return `origen:${org}`;
    return `id:${String((campo && campo.id) || '')}`;
  }

  function sincronizarAsignacionCamposDesdePlantillas_(tplsList, resetearPrevios) {
    if (resetearPrevios) state.asignacionCamposGenerar = {};
    const mapa = state.asignacionCamposGenerar || {};
    (tplsList || []).forEach((tpl) => {
      const campos = (tpl && Array.isArray(tpl.campos_json)) ? tpl.campos_json : [];
      campos.forEach((c) => {
        if (esCampoNoEditableGenerador_(c)) return;
        const key = obtenerClaveAsignacionCampo_(c);
        if (!Object.prototype.hasOwnProperty.call(mapa, key)) {
          mapa[key] = String(c.completar_por || 'analista').toLowerCase() === 'asociado' ? 'asociado' : 'analista';
        }
      });
    });
    state.asignacionCamposGenerar = mapa;
  }

  function derivarFirmantesDePlantillas(tplsList) {
    const encontrados = [];
    const vistos = new Set();
    (tplsList || []).forEach((tpl) => {
      const campos = (tpl && Array.isArray(tpl.campos_json)) ? tpl.campos_json : [];
      campos.forEach((c) => {
        if (String(c.tipo || '').toLowerCase() !== 'firma') return;
        const clave = String(c.firmante_clave || 'firmante_1');
        if (vistos.has(clave)) return;
        vistos.add(clave);
        encontrados.push({
          clave,
          etiqueta: c.firmante_etiqueta || c.etiqueta || (clave === 'firmante_1' ? 'Titular / Asociado' : `Firmante ${encontrados.length + 1}`),
          nombre: '',
          dni: '',
          telefono: '',
          orden: encontrados.length + 1,
        });
      });
    });
    if (encontrados.length === 0) {
      encontrados.push({ clave: 'firmante_1', etiqueta: 'Titular / Asociado', nombre: '', dni: '', telefono: '', orden: 1 });
    }
    return encontrados;
  }

  function onPlantillaGenerarChange() {
    const sel = document.getElementById('selFirmaPlantilla');
    const pid = sel ? sel.value : '';
    state.selectedPlantillaGenerar = state.plantillas.find((p) => p.id === pid) || null;
    if (state.selectedPlantillasPaqueteIds.length <= 1) {
      state.selectedPlantillasPaqueteIds = state.selectedPlantillaGenerar ? [state.selectedPlantillaGenerar.id] : [];
      renderSelectorPaquetePlantillas();
    }
    const activas = obtenerPlantillasSeleccionadasGenerador();
    const valsTpl = combinarValidacionesPaquete(activas);
    const setC = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(v);
    };
    setC('chkGenReqUif', valsTpl.declaracion_uif);
    setC('chkGenReqDni', valsTpl.dni_frente_dorso);
    const tplSelfieSimple = Boolean(valsTpl.selfie_simple) && !valsTpl.selfie_voz_consentimiento;
    setC('chkGenReqSelfieSimple', tplSelfieSimple);
    setC('chkGenReqSelfie', !tplSelfieSimple && Boolean(valsTpl.selfie_liveness || valsTpl.selfie_voz_consentimiento));
    setC('chkGenReqVoz', valsTpl.selfie_voz_consentimiento);
    setC('chkGenReqFirma', valsTpl.firma_olografa !== false);
    setC('chkGenReqGps', valsTpl.gps_obligatorio);
    setC('chkGenReqMetamap', valsTpl.metamap_habilitado);
    const tplPinEmail = Boolean(valsTpl.requiere_pin_email);
    const tplPinWa = Object.prototype.hasOwnProperty.call(valsTpl, 'requiere_pin_whatsapp')
      ? Boolean(valsTpl.requiere_pin_whatsapp)
      : (Boolean(valsTpl.requiere_pin_otp) && !tplPinEmail);
    setC('chkGenReqPin', tplPinWa);
    setC('chkGenReqPinEmail', tplPinEmail);
    const selCanalTpl = document.getElementById('selFirmaCanalPin');
    if (selCanalTpl) {
      if (tplPinEmail && tplPinWa) {
        selCanalTpl.value = 'wa_link_email_pin';
      } else if (tplPinEmail) {
        if (selCanalTpl.value !== 'wa_link_email_pin') selCanalTpl.value = 'email';
      } else if (tplPinWa) {
        if (selCanalTpl.value === 'manual' || selCanalTpl.value === 'email') {
          selCanalTpl.value = 'whatsapp';
        }
      } else if (selCanalTpl.value === 'email') {
        selCanalTpl.value = 'manual';
      }
      if (typeof global.onToggleCanalPinGenerador === 'function') {
        global.onToggleCanalPinGenerador();
      }
    }
    sincronizarAsignacionCamposDesdePlantillas_(activas, true);
    state.firmantesGenerar = derivarFirmantesDePlantillas(activas);
    aplicarCambioExpedienteGenerador_();
  }

  function getExpedienteSeleccionadoEnGenerador() {
    const sel = document.getElementById('selFirmaExpediente');
    const id = sel ? sel.value : '';
    if (!id) return null;
    return getExpedientesLocales().find((s) => String(s.id) === String(id)) || null;
  }

  function agregarFirmanteGenerador() {
    const idx = state.firmantesGenerar.length + 1;
    state.firmantesGenerar.push({
      clave: `firmante_${idx}`,
      etiqueta: `Firmante ${idx}`,
      nombre: '',
      dni: '',
      telefono: '',
      orden: idx,
    });
    renderFirmantesGenerar();
  }

  function eliminarFirmanteGenerador(idx) {
    if (state.firmantesGenerar.length <= 1) return;
    state.firmantesGenerar.splice(idx, 1);
    state.firmantesGenerar.forEach((f, i) => { f.orden = i + 1; });
    renderFirmantesGenerar();
  }

  function moverOrdenFirmanteGenerador(idx, delta) {
    const target = idx + delta;
    if (target < 0 || target >= state.firmantesGenerar.length) return;
    const tmp = state.firmantesGenerar[idx];
    state.firmantesGenerar[idx] = state.firmantesGenerar[target];
    state.firmantesGenerar[target] = tmp;
    state.firmantesGenerar.forEach((f, i) => { f.orden = i + 1; });
    renderFirmantesGenerar();
  }

  function actualizarResumenAcordeonFirmantes_() {
    const lbl = document.getElementById('lblAccFirmasFirmantesResumen');
    if (!lbl) return;
    const f1 = state.firmantesGenerar[0] || {};
    const partes = [];
    if (f1.nombre) partes.push(f1.nombre);
    if (f1.dni) partes.push(`DNI ${f1.dni}`);
    if (f1.telefono) partes.push(`WA ${f1.telefono}`);
    if (partes.length > 0) {
      lbl.textContent = partes.join(' · ');
      lbl.className = 'firmas-analista-summary-pill firmas-analista-summary-pill--ok';
    } else {
      lbl.textContent = 'Sin datos aún (vincular expediente o completar)';
      lbl.className = 'firmas-analista-summary-pill firmas-analista-summary-pill--warn';
    }
  }

  function actualizarDatoFirmanteGenerador(idx, prop, val) {
    if (state.firmantesGenerar[idx]) {
      state.firmantesGenerar[idx][prop] = val;
      if (idx === 0 && (prop === 'nombre' || prop === 'dni')) {
        actualizarPreviewFraseVozGenerador();
      }
      if (idx === 0 && prop === 'telefono') {
        const inpWa = document.getElementById('inpFirmaTelefonoWa');
        if (inpWa) {
          inpWa.value = val;
          if (inpWa.dataset) inpWa.dataset.userEdited = '1';
        }
      }
      actualizarResumenAcordeonFirmantes_();
    }
  }

  function renderFirmantesGenerar(ctxOpt) {
    const cont = document.getElementById('firmaMultifirmantesContainer');
    if (!cont) return;
    const expSel = getExpedienteSeleccionadoEnGenerador();
    const ctx = ctxOpt || construirContextoDesdeExpediente(expSel);
    const mpCtx = global._mpContextoParaFirmas;
    if (mpCtx && state.firmantesGenerar[0]) {
      if (mpCtx.fullName && (mpCtx._forceApply || !state.firmantesGenerar[0].nombre)) {
        state.firmantesGenerar[0].nombre = mpCtx.fullName;
      }
      if (mpCtx.dni && (mpCtx._forceApply || !state.firmantesGenerar[0].dni)) {
        state.firmantesGenerar[0].dni = mpCtx.dni;
      }
      if (mpCtx.phone && (mpCtx._forceApply || !state.firmantesGenerar[0].telefono)) {
        state.firmantesGenerar[0].telefono = mpCtx.phone;
      }
      mpCtx._forceApply = false;
    }
    if (state.firmantesGenerar[0]) {
      if (!state.firmantesGenerar[0].nombre && ctx.solicitante.nombre) state.firmantesGenerar[0].nombre = ctx.solicitante.nombre;
      if (!state.firmantesGenerar[0].dni && ctx.solicitante.dni) state.firmantesGenerar[0].dni = ctx.solicitante.dni;
      if (!state.firmantesGenerar[0].telefono && ctx.solicitante.telefono) state.firmantesGenerar[0].telefono = ctx.solicitante.telefono;
    }

    actualizarResumenAcordeonFirmantes_();

    if (esRolSoloAnalistaFirmas()) {
      cont.innerHTML = state.firmantesGenerar.map((f, idx) => `
        <div class="firmas-multifirmante-row firmas-multifirmante-row--simple">
          <div>
            <label class="firmas-label" style="margin-bottom:4px;">Apellido y Nombre${state.firmantesGenerar.length > 1 ? ` (Firmante #${idx + 1})` : ''}</label>
            <input type="text" class="firmas-input firmas-input--sm" value="${escHtml(f.nombre)}" oninput="window.actualizarDatoFirmanteGenerador(${idx}, 'nombre', this.value)" placeholder="Apellido y Nombre"/>
          </div>
          <div>
            <label class="firmas-label" style="margin-bottom:4px;">DNI</label>
            <input type="text" class="firmas-input firmas-input--sm font-mono tabular-nums" value="${escHtml(f.dni)}" oninput="window.actualizarDatoFirmanteGenerador(${idx}, 'dni', this.value)" placeholder="Sin puntos"/>
          </div>
          <div>
            <label class="firmas-label" style="margin-bottom:4px;">WhatsApp</label>
            <input type="text" class="firmas-input firmas-input--sm font-mono tabular-nums" value="${escHtml(f.telefono)}" oninput="window.actualizarDatoFirmanteGenerador(${idx}, 'telefono', this.value)" placeholder="Sin 0 ni 15"/>
          </div>
        </div>
      `).join('');
      return;
    }

    cont.innerHTML = state.firmantesGenerar.map((f, idx) => `
      <div class="firmas-multifirmante-row">
        <div>
          <label class="firmas-label" style="margin-bottom:4px;">Turno #${idx + 1} · ${escHtml(f.clave)}</label>
          <input type="text" class="firmas-input firmas-input--sm" value="${escHtml(f.etiqueta)}" oninput="window.actualizarDatoFirmanteGenerador(${idx}, 'etiqueta', this.value)"/>
        </div>
        <div>
          <label class="firmas-label" style="margin-bottom:4px;">Nombre completo</label>
          <input type="text" class="firmas-input firmas-input--sm" value="${escHtml(f.nombre)}" oninput="window.actualizarDatoFirmanteGenerador(${idx}, 'nombre', this.value)" placeholder="Nombre y Apellido"/>
        </div>
        <div>
          <label class="firmas-label" style="margin-bottom:4px;">DNI</label>
          <input type="text" class="firmas-input firmas-input--sm font-mono" value="${escHtml(f.dni)}" oninput="window.actualizarDatoFirmanteGenerador(${idx}, 'dni', this.value)" placeholder="Sin puntos"/>
        </div>
        <div>
          <label class="firmas-label" style="margin-bottom:4px;">WhatsApp</label>
          <input type="text" class="firmas-input firmas-input--sm font-mono" value="${escHtml(f.telefono)}" oninput="window.actualizarDatoFirmanteGenerador(${idx}, 'telefono', this.value)" placeholder="Sin 0 ni 15"/>
        </div>
        <div style="display:flex;gap:4px;align-items:center;padding-bottom:1px;">
          ${state.firmantesGenerar.length > 1 ? `
            <button type="button" class="firmas-btn firmas-btn--sm firmas-btn-icon" onclick="window.moverOrdenFirmanteGenerador(${idx}, -1)" title="Subir orden">▲</button>
            <button type="button" class="firmas-btn firmas-btn--sm firmas-btn-icon" onclick="window.moverOrdenFirmanteGenerador(${idx}, 1)" title="Bajar orden">▼</button>
            <button type="button" class="firmas-btn firmas-btn--sm firmas-btn-icon firmas-btn-danger" onclick="window.eliminarFirmanteGenerador(${idx})" title="Quitar firmante">Eliminar</button>
          ` : '<span style="display:inline-flex;align-items:center;justify-content:center;height:36px;padding:0 10px;border-radius:8px;background:#f1f5f9;border:1px solid #e2e8f0;font-size:0.74rem;font-weight:800;color:#475569;">#1</span>'}
        </div>
      </div>
    `).join('');
  }

  function combinarValidacionesPaquete(tplsList) {
    const res = { firma_olografa: true, declaracion_uif: true, tapar_resaltados: true };
    (tplsList || []).forEach((t) => {
      const v = t.validaciones_json || {};
      ['dni_frente_dorso', 'selfie_liveness', 'selfie_simple', 'selfie_voz_consentimiento', 'metamap_habilitado', 'gps_obligatorio', 'requiere_sello_png', 'requiere_pin_otp', 'requiere_pin_whatsapp', 'requiere_pin_email'].forEach((k) => {
        if (v[k]) res[k] = true;
      });
      if (v.declaracion_uif === false) res.declaracion_uif = false;
      if (v.firma_olografa === false) res.firma_olografa = false;
      if (v.tapar_resaltados === false) res.tapar_resaltados = false;
    });
    if (res.selfie_voz_consentimiento) { res.selfie_liveness = true; res.selfie_simple = false; }
    if (res.selfie_simple) res.selfie_liveness = true;
    if (res.requiere_pin_email || res.requiere_pin_whatsapp) res.requiere_pin_otp = true;
    return res;
  }

  const FIRMA_PRESETS_MODULARES = {
    pdf_std: { requiere_pdf: true, declaracion_uif: true, dni_frente_dorso: false, selfie_liveness: false, selfie_voz_consentimiento: false, metamap_habilitado: false, firma_olografa: true, gps_obligatorio: false, requiere_pin_otp: false, requiere_pin_email: true, tituloSinPdf: 'Documento AMMER' },
    pdf_voz: { requiere_pdf: true, declaracion_uif: true, dni_frente_dorso: true, selfie_liveness: true, selfie_voz_consentimiento: true, metamap_habilitado: false, firma_olografa: true, gps_obligatorio: true, requiere_pin_otp: false, tituloSinPdf: 'Ayuda Económica con Validación Reforzada' },
    legajo_metamap: { requiere_pdf: true, declaracion_uif: true, dni_frente_dorso: true, selfie_liveness: true, selfie_simple: true, selfie_voz_consentimiento: false, metamap_habilitado: true, metamap_modo: 'HEADLESS_API', metamap_flow_clave: 'AUTO', metamap_check_aml: true, firma_olografa: true, gps_obligatorio: true, requiere_pin_otp: false, requiere_pin_email: true, tituloSinPdf: 'Legajo Digital Completo AMMER + MetaMap (Headless)' },
    legajo_metamap_sdk: { requiere_pdf: true, declaracion_uif: true, dni_frente_dorso: false, selfie_liveness: false, selfie_voz_consentimiento: false, metamap_habilitado: true, metamap_modo: 'SDK_EMBEBIDO', metamap_flow_clave: 'AUTO', metamap_check_aml: true, firma_olografa: true, gps_obligatorio: true, requiere_pin_otp: false, requiere_pin_email: true, tituloSinPdf: 'Legajo Digital Completo AMMER + MetaMap (SDK)' },
    solo_dni: { requiere_pdf: false, declaracion_uif: false, dni_frente_dorso: true, selfie_liveness: false, selfie_voz_consentimiento: false, metamap_habilitado: false, firma_olografa: false, gps_obligatorio: false, requiere_pin_otp: false, tituloSinPdf: 'Validación Documental (Solo DNI)' },
    id_voz: { requiere_pdf: false, declaracion_uif: false, dni_frente_dorso: true, selfie_liveness: true, selfie_voz_consentimiento: true, metamap_habilitado: false, firma_olografa: false, gps_obligatorio: false, requiere_pin_otp: false, tituloSinPdf: 'Validación Biométrica de Identidad y Voz' },
    dni_firma: { requiere_pdf: false, declaracion_uif: false, dni_frente_dorso: true, selfie_liveness: false, selfie_voz_consentimiento: false, metamap_habilitado: false, firma_olografa: true, gps_obligatorio: false, requiere_pin_otp: false, tituloSinPdf: 'Validación DNI y Firma de Conformidad' },
  };

  function _sincronizarBotonesPresetFirmas(activeId) {
    Object.keys(FIRMA_PRESETS_MODULARES).forEach((pid) => {
      const btn = document.getElementById(`btnPresetFirma_${pid}`);
      if (!btn) return;
      btn.classList.remove('firmas-btn-navy', 'firmas-btn-soft-blue');
      btn.classList.add(pid === activeId ? 'firmas-btn-navy' : 'firmas-btn-soft-blue');
    });
  }

  function formatearMontoTextoSimpleEs(montoRaw) {
    if (montoRaw === null || montoRaw === undefined || montoRaw === '') return '';
    const num = Number(String(montoRaw).replace(/[^\d.-]/g, ''));
    if (!Number.isFinite(num) || num <= 0) return '';
    const val = Math.round(num);
    if (val >= 1000000) {
      const m = Math.floor(val / 1000000);
      const rm = Math.floor((val % 1000000) / 1000);
      const pref = m === 1 ? '1 millón' : `${m} millones`;
      return rm > 0 ? `${pref} ${rm} mil pesos` : `${pref} de pesos`;
    }
    if (val >= 1000) {
      const k = Math.floor(val / 1000);
      const r = val % 1000;
      return r >= 50 ? `${k} mil ${r} pesos` : `${k} mil pesos`;
    }
    return `${val} pesos`;
  }

  function actualizarPreviewFraseVozGenerador() {
    const lbl = document.getElementById('lblPreviewFraseVoz');
    if (!lbl) return;
    const customEl = document.getElementById('inpFirmaVozCustom');
    const customTxt = customEl ? String(customEl.value || '').trim() : '';
    if (customTxt) {
      lbl.textContent = `"${customTxt}"`;
      return;
    }
    const exp = getExpedienteSeleccionadoEnGenerador();
    const ctx = construirContextoDesdeExpediente(exp);
    const f1 = state.firmantesGenerar[0] || {};
    const nombre = String(f1.nombre || ctx.solicitante.nombre || 'Nombre y Apellido').trim() || 'Nombre y Apellido';
    const dniDigits = String(f1.dni || ctx.solicitante.dni || '').replace(/\D/g, '');
    const cod3 = dniDigits.length >= 3 ? dniDigits.slice(-3) : (dniDigits ? dniDigits.padStart(3, '0') : '000');
    const entEl = document.getElementById('selFirmaVozEntidad');
    const entidad = (entEl && entEl.value) ? entEl.value : 'FEDEM / Mutual Modelo';
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const hoy = new Date();
    const fechaTxt = `${hoy.getDate()} de ${meses[hoy.getMonth()]} de ${hoy.getFullYear()}`;
    const prest = ctx.prestamo || {};
    const montoTxt = formatearMontoTextoSimpleEs(prest.monto);
    const cuotasNum = Math.round(Number(prest.cuotas || 0));
    if (montoTxt && cuotasNum > 0) {
      const cTxt = cuotasNum === 1 ? '1 cuota' : `${cuotasNum} cuotas`;
      lbl.textContent = `"Soy ${nombre}, hoy ${fechaTxt}, confirmo y acepto ante ${entidad} esta solicitud de ayuda económica por ${montoTxt} en ${cTxt}. Código ${cod3}."`;
    } else {
      lbl.textContent = `"Soy ${nombre}, hoy ${fechaTxt}, confirmo mi identidad y autorizo este trámite ante ${entidad}. Código ${cod3}."`;
    }
  }

  function aplicarPresetValidacionFirmas(presetId) {
    const p = FIRMA_PRESETS_MODULARES[presetId] || FIRMA_PRESETS_MODULARES.pdf_std;
    state.genPresetId = presetId;
    const setC = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
    setC('chkGenReqPdf', p.requiere_pdf);
    setC('chkGenReqUif', p.declaracion_uif);
    setC('chkGenReqDni', p.dni_frente_dorso);
    setC('chkGenReqSelfie', p.selfie_liveness || p.selfie_voz_consentimiento);
    setC('chkGenReqVoz', p.selfie_voz_consentimiento);
    setC('chkGenReqMetamap', p.metamap_habilitado);
    if (p.metamap_habilitado) {
      const selM = document.getElementById('selFirmaMetamapModo');
      if (selM && p.metamap_modo) selM.value = p.metamap_modo;
      const selF = document.getElementById('selFirmaMetamapFlujo');
      if (selF && p.metamap_flow_clave) selF.value = p.metamap_flow_clave;
      setC('chkFirmaMmAml', p.metamap_check_aml !== false);
      setC('chkFirmaMmEmail', Boolean(p.metamap_check_email));
      setC('chkFirmaMmPhone', Boolean(p.metamap_check_phone));
    }
    setC('chkGenReqFirma', p.firma_olografa);
    setC('chkGenReqGps', p.gps_obligatorio);
    setC('chkGenReqPin', p.requiere_pin_otp);
    setC('chkGenReqPinEmail', Boolean(p.requiere_pin_email));
    const inpTit = document.getElementById('inpFirmaTituloSinPdf');
    if (inpTit && !p.requiere_pdf) inpTit.value = p.tituloSinPdf || 'Validación de Identidad AMMER';
    _sincronizarBotonesPresetFirmas(presetId);
    renderCamposCompletarFormulario();
  }

  const STORAGE_PERFILES_EQUIPO_FIRMAS = 'ammer_firmas_perfiles_v1';

  function actualizarVistaPreviaRutaFirma_(valsOpt) {
    const bar = document.getElementById('firmaRutaPreviewBar');
    if (!bar) return;
    const vals = valsOpt || obtenerValidacionesGenerador();
    const pasos = [];
    if (vals.requiere_pdf) pasos.push('Documento PDF');
    if (vals.declaracion_uif) pasos.push('DDJJ UIF');
    if (vals.dni_frente_dorso) pasos.push('Fotos DNI');
    if (vals.selfie_liveness) pasos.push('Selfie Liveness');
    if (vals.selfie_voz_consentimiento) pasos.push('Voz Dinámica');
    if (vals.firma_olografa) pasos.push('Firma Ológrafa');
    if (vals.gps_obligatorio) pasos.push('GPS');
    if (vals.requiere_pin_email && vals.requiere_pin_whatsapp) pasos.push('PIN Email + WhatsApp');
    else if (vals.requiere_pin_email) pasos.push('PIN Email');
    else if (vals.requiere_pin_whatsapp || vals.requiere_pin_otp) pasos.push('PIN WhatsApp');

    const rutaTxt = pasos.length ? pasos.join(' → ') : 'Constancia básica de identidad';
    let mmBadge = '';
    if (vals.metamap_habilitado) {
      const modoMap = {
        HEADLESS_API: 'Automático con capturas (Headless)',
        SDK_EMBEBIDO: 'SDK embebido en firmar.html',
        STANDALONE_AML: 'Solo Checks AML / Riesgo',
      };
      const modoTxt = modoMap[vals.metamap_modo] || 'Automático (Headless)';
      const checks = [];
      if (vals.metamap_check_aml !== false) checks.push('AML');
      if (vals.metamap_check_email) checks.push('Email');
      if (vals.metamap_check_phone) checks.push('Tel');
      const chkTxt = checks.length ? ` · ${checks.join('/')}` : '';
      mmBadge = `<span style="padding:2px 8px;border-radius:6px;background:#E8F1FA;border:1px solid #C8DDF2;color:#135596;font-weight:700;font-size:0.72rem;">MetaMap: ${escHtml(modoTxt)}${escHtml(chkTxt)}</span>`;
    }
    bar.innerHTML = `<span><strong>Ruta del firmante:</strong> ${escHtml(rutaTxt)}</span>${mmBadge}`;
  }

  function _leerCachePerfilesEquipoFirmas() {
    try {
      const raw = localStorage.getItem(STORAGE_PERFILES_EQUIPO_FIRMAS);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function _guardarCachePerfilesEquipoFirmas(lista) {
    try {
      localStorage.setItem(STORAGE_PERFILES_EQUIPO_FIRMAS, JSON.stringify(Array.isArray(lista) ? lista : []));
    } catch (_) {}
  }

  function _renderPerfilesEquipoFirmas(perfiles) {
    const bar = document.getElementById('firmaPerfilesEquipoBar');
    if (!bar) return;
    const lista = Array.isArray(perfiles) ? perfiles : [];
    state.perfilesEquipoFirmas = lista;
    if (!lista.length) {
      bar.style.display = 'none';
      bar.innerHTML = '';
      return;
    }
    bar.style.display = 'flex';
    const itemsHtml = lista.map((p) => {
      const pid = escHtml(p.id || '');
      const nom = escHtml(p.nombre || 'Perfil');
      const nPdfs = Array.isArray(p.plantilla_ids) ? p.plantilla_ids.length : 0;
      const pdfTag = nPdfs > 0 ? ` <span style="font-size:0.65rem;color:#135596;font-weight:700;">(${nPdfs} PDF${nPdfs > 1 ? 's' : ''})</span>` : '';
      const autor = p.creado_por ? ` · ${escHtml(p.creado_por)}` : '';
      return `<span style="display:inline-flex;align-items:center;gap:2px;background:#FFFFFF;border:1px solid #C8DDF2;border-radius:8px;padding:2px 4px 2px 8px;">
        <button type="button" class="firmas-btn firmas-btn--xs" style="border:none;background:transparent;color:#0F2744;padding:2px 4px;font-weight:600;" title="Aplicar flujo/perfil del equipo${autor}" onclick="window.aplicarPerfilEquipoFirmas('${pid}')">${nom}${pdfTag}</button>
        <button type="button" class="firmas-btn firmas-btn--xs" style="border:none;background:transparent;color:#9B2C2C;padding:2px 5px;font-weight:700;" aria-label="Eliminar perfil ${nom}" title="Eliminar perfil del equipo" onclick="window.eliminarPerfilEquipoFirmas('${pid}')">×</button>
      </span>`;
    }).join('');
    bar.innerHTML = `<span style="font-size:0.72rem;font-weight:700;color:#475569;margin-right:4px;">Flujos del equipo:</span>${itemsHtml}`;
  }

  async function cargarPerfilesValidacionEquipo() {
    const cached = _leerCachePerfilesEquipoFirmas();
    if (cached.length) _renderPerfilesEquipoFirmas(cached);
    try {
      const res = await apiFetchJson('/api/firmas/perfiles-validacion');
      if (res && Array.isArray(res.perfiles)) {
        _guardarCachePerfilesEquipoFirmas(res.perfiles);
        _renderPerfilesEquipoFirmas(res.perfiles);
      }
    } catch (_) {
      // Fallback silencioso a cache local si el backend aún no respondió
    }
  }

  async function guardarPerfilValidacionEquipo() {
    const tplsSel = obtenerPlantillasSeleccionadasGenerador();
    const plantillaIds = tplsSel.map((t) => String(t.id || '')).filter(Boolean);
    const hintDocs = plantillaIds.length ? ` (incluye ${plantillaIds.length} plantilla/s PDF seleccionada/s)` : '';
    const nombreRaw = window.prompt(`Nombre para este flujo/perfil compartido del equipo${hintDocs}:`, '');
    if (nombreRaw === null) return;
    const nombre = String(nombreRaw || '').trim();
    if (!nombre) {
      notify('Ingresá un nombre para guardar el flujo del equipo.', 'warning');
      return;
    }
    const vals = obtenerValidacionesGenerador();
    const inpTit = document.getElementById('inpFirmaTituloSinPdf');
    const tituloSinPdf = inpTit ? String(inpTit.value || '').trim() : '';
    const btn = document.getElementById('btnGuardarPerfilEquipoFirma');
    const prevTxt = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Guardando...';
    }
    try {
      const res = await apiFetchJson('/api/firmas/perfiles-validacion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre,
          validaciones: vals,
          plantilla_ids: vals.requiere_pdf ? plantillaIds : [],
          titulo_sin_pdf: tituloSinPdf,
        }),
      });
      const lista = (res && Array.isArray(res.perfiles)) ? res.perfiles : _leerCachePerfilesEquipoFirmas();
      _guardarCachePerfilesEquipoFirmas(lista);
      _renderPerfilesEquipoFirmas(lista);
      notify(`Flujo "${nombre}" guardado y compartido con todo el equipo.`, 'success');
    } catch (err) {
      notify(`No se pudo guardar el perfil del equipo: ${err?.message || err}`, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = prevTxt || '+ Guardar perfil del equipo';
      }
    }
  }

  function aplicarPerfilEquipoFirmas(perfilId) {
    const lista = Array.isArray(state.perfilesEquipoFirmas) && state.perfilesEquipoFirmas.length
      ? state.perfilesEquipoFirmas
      : _leerCachePerfilesEquipoFirmas();
    const perfil = lista.find((x) => String(x.id) === String(perfilId));
    if (!perfil || !perfil.validaciones) {
      notify('No se encontró la configuración de este perfil.', 'warning');
      return;
    }
    const v = perfil.validaciones;
    const setC = (id, val) => { const el = document.getElementById(id); if (el) el.checked = Boolean(val); };
    setC('chkGenReqPdf', v.requiere_pdf !== false);
    setC('chkGenReqUif', Boolean(v.declaracion_uif));
    setC('chkGenReqDni', Boolean(v.dni_frente_dorso));
    setC('chkGenReqSelfie', Boolean(v.selfie_liveness || v.selfie_voz_consentimiento));
    setC('chkGenReqVoz', Boolean(v.selfie_voz_consentimiento));
    setC('chkGenReqFirma', Boolean(v.firma_olografa));
    setC('chkGenReqGps', Boolean(v.gps_obligatorio));
    setC('chkGenReqPinEmail', Boolean(v.requiere_pin_email));
    setC('chkGenReqPin', Boolean(v.requiere_pin_whatsapp || (v.requiere_pin_otp && !v.requiere_pin_email)));
    setC('chkGenReqMetamap', Boolean(v.metamap_habilitado));
    const selM = document.getElementById('selFirmaMetamapModo');
    if (selM && v.metamap_modo) selM.value = v.metamap_modo;
    const selF = document.getElementById('selFirmaMetamapFlujo');
    if (selF && v.metamap_flow_clave) selF.value = v.metamap_flow_clave;
    setC('chkFirmaMmAml', v.metamap_check_aml !== false);
    setC('chkFirmaMmEmail', Boolean(v.metamap_check_email));
    setC('chkFirmaMmPhone', Boolean(v.metamap_check_phone));
    const inpTit = document.getElementById('inpFirmaTituloSinPdf');
    if (inpTit && perfil.titulo_sin_pdf) inpTit.value = perfil.titulo_sin_pdf;
    if (Array.isArray(perfil.plantilla_ids) && perfil.plantilla_ids.length > 0 && Array.isArray(state.plantillas)) {
      const validIds = perfil.plantilla_ids.filter((tid) => state.plantillas.some((t) => String(t.id) === String(tid)));
      if (validIds.length > 0) {
        state.selectedPlantillasPaqueteIds = validIds;
        const firstTpl = state.plantillas.find((t) => String(t.id) === String(validIds[0])) || null;
        state.selectedPlantillaGenerar = firstTpl;
        const selTpl = document.getElementById('selFirmaPlantillaGenerar');
        if (selTpl && firstTpl) selTpl.value = firstTpl.id;
        renderSelectorPaquetePlantillas();
        const activas = obtenerPlantillasSeleccionadasGenerador();
        sincronizarAsignacionCamposDesdePlantillas_(activas, true);
        state.firmantesGenerar = derivarFirmantesDePlantillas(activas);
      }
    }
    onToggleValidacionGenerador();
    notify(`Flujo "${perfil.nombre}" aplicado.`, 'info');
  }

  async function eliminarPerfilEquipoFirmas(perfilId) {
    if (!perfilId) return;
    if (!window.confirm('¿Eliminar este perfil compartido para todo el equipo?')) return;
    try {
      const res = await apiFetchJson(`/api/firmas/perfiles-validacion/${encodeURIComponent(perfilId)}`, {
        method: 'DELETE',
      });
      const lista = (res && Array.isArray(res.perfiles)) ? res.perfiles : [];
      _guardarCachePerfilesEquipoFirmas(lista);
      _renderPerfilesEquipoFirmas(lista);
      notify('Perfil eliminado.', 'success');
    } catch (err) {
      notify(`Error al eliminar perfil: ${err?.message || err}`, 'error');
    }
  }

  function onToggleValidacionGenerador() {
    const elVoz = document.getElementById('chkGenReqVoz');
    const elSelfie = document.getElementById('chkGenReqSelfie');
    const elSelfieSimple = document.getElementById('chkGenReqSelfieSimple');
    const elDni = document.getElementById('chkGenReqDni');
    const elMm = document.getElementById('chkGenReqMetamap');
    const elMmModo = document.getElementById('selFirmaMetamapModo');
    if (elVoz && elVoz.checked && elSelfie && !elSelfie.checked) {
      elSelfie.checked = true;
      if (elSelfieSimple) elSelfieSimple.checked = false;
    }
    const tieneAlgunaSelfie = Boolean((elSelfie && elSelfie.checked) || (elSelfieSimple && elSelfieSimple.checked));
    if (elMm && elMm.checked && (!elMmModo || elMmModo.value === 'HEADLESS_API')) {
      if (elDni && !elDni.checked) elDni.checked = true;
      if (!tieneAlgunaSelfie && elSelfieSimple) elSelfieSimple.checked = true;
      else if (!tieneAlgunaSelfie && elSelfie) elSelfie.checked = true;
    }
    const elPinWa = document.getElementById('chkGenReqPin');
    const elPinEmail = document.getElementById('chkGenReqPinEmail');
    const selCanal = document.getElementById('selFirmaCanalPin');
    if (selCanal && (elPinWa || elPinEmail)) {
      const emOn = Boolean(elPinEmail && elPinEmail.checked);
      const waOn = Boolean(elPinWa && elPinWa.checked);
      if (emOn && waOn) selCanal.value = 'wa_link_email_pin';
      else if (emOn && selCanal.value !== 'wa_link_email_pin') selCanal.value = 'email';
      else if (!emOn && (selCanal.value === 'email' || selCanal.value === 'wa_link_email_pin')) selCanal.value = waOn ? 'whatsapp' : 'manual';
      if (typeof window.onToggleCanalPinGenerador === 'function') {
        window.onToggleCanalPinGenerador();
      }
    }
    state.genPresetId = 'custom';
    _sincronizarBotonesPresetFirmas('');
    renderCamposCompletarFormulario();
  }

  function obtenerValidacionesGenerador(tplsOpt) {
    const getC = (id, def) => {
      const el = document.getElementById(id);
      return el ? Boolean(el.checked) : def;
    };
    const reqPdf = getC('chkGenReqPdf', true);
    const tpls = reqPdf ? (tplsOpt || obtenerPlantillasSeleccionadasGenerador()) : [];
    const baseTpl = reqPdf ? combinarValidacionesPaquete(tpls) : { tapar_resaltados: true };

    const reqVoz = getC('chkGenReqVoz', false) || Boolean(baseTpl.selfie_voz_consentimiento);
    const reqSelfieSimple = !reqVoz && getC('chkGenReqSelfieSimple', false);
    const reqSelfieDesafio = getC('chkGenReqSelfie', false) || reqVoz;
    const reqSelfie = reqSelfieDesafio || reqSelfieSimple || Boolean(baseTpl.selfie_liveness);
    const esSelfieSimple = reqSelfieSimple || (!reqSelfieDesafio && Boolean(baseTpl.selfie_simple));
    const reqMm = getC('chkGenReqMetamap', false) || Boolean(baseTpl.metamap_habilitado);
    const mmModoEl = document.getElementById('selFirmaMetamapModo');
    const mmFlujoEl = document.getElementById('selFirmaMetamapFlujo');
    const entEl = document.getElementById('selFirmaVozEntidad');
    const custEl = document.getElementById('inpFirmaVozCustom');

    const res = {
      modo_tramite: reqPdf ? 'firma_pdf' : 'solo_identidad',
      requiere_pdf: reqPdf,
      declaracion_uif: getC('chkGenReqUif', reqPdf),
      dni_frente_dorso: getC('chkGenReqDni', false) || Boolean(baseTpl.dni_frente_dorso),
      selfie_liveness: reqSelfie,
      selfie_simple: Boolean(reqSelfie && esSelfieSimple),
      selfie_modo: reqSelfie ? (esSelfieSimple ? 'simple' : 'desafio') : '',
      selfie_voz_consentimiento: reqVoz,
      metamap_habilitado: reqMm,
      metamap_modo: (mmModoEl && mmModoEl.value) ? mmModoEl.value : 'HEADLESS_API',
      metamap_flow_clave: (mmFlujoEl && mmFlujoEl.value) ? mmFlujoEl.value : 'AUTO',
      metamap_check_aml: getC('chkFirmaMmAml', true),
      metamap_check_email: getC('chkFirmaMmEmail', false),
      metamap_check_phone: getC('chkFirmaMmPhone', false),
      firma_olografa: getC('chkGenReqFirma', reqPdf),
      gps_obligatorio: getC('chkGenReqGps', false) || Boolean(baseTpl.gps_obligatorio),
      requiere_pin_whatsapp: getC('chkGenReqPin', false),
      requiere_pin_email: getC('chkGenReqPinEmail', false),
      requiere_pin_otp: getC('chkGenReqPin', false) || getC('chkGenReqPinEmail', false) || Boolean(baseTpl.requiere_pin_otp),
      requiere_sello_png: reqPdf ? Boolean(baseTpl.requiere_sello_png) : false,
      tapar_resaltados: reqPdf ? (baseTpl.tapar_resaltados !== false) : true,
    };
    if (reqVoz) {
      res.entidad_voz = (entEl && entEl.value) ? entEl.value : 'FEDEM / Mutual Modelo';
      const cTxt = custEl ? String(custEl.value || '').trim() : '';
      if (cTxt) res.frase_voz_personalizada = cTxt;
    }
    return res;
  }

  function renderCamposCompletarFormulario() {
    const cont = document.getElementById('firmaCamposGenerarContainer');
    const badgeVal = document.getElementById('firmaValidacionesResumen');
    const selloWrap = document.getElementById('firmaSelloInstitucionalWrap');
    if (!cont) return;

    const reqPdfChk = document.getElementById('chkGenReqPdf');
    const reqPdfFlag = reqPdfChk ? Boolean(reqPdfChk.checked) : true;
    const tpls = reqPdfFlag ? obtenerPlantillasSeleccionadasGenerador() : [];
    const vals = obtenerValidacionesGenerador(tpls);

    const cardTpl = document.getElementById('firmaStepCardPlantilla');
    const accPaq = document.getElementById('firmaPaqueteAccordion');
    const wrapTitSinPdf = document.getElementById('firmaTituloSinPdfWrap');
    const wrapVoz = document.getElementById('firmaVozConfigBox');
    const wrapMm = document.getElementById('firmaMetamapConfigBox');
    if (cardTpl) {
      cardTpl.style.opacity = vals.requiere_pdf ? '1' : '0.45';
      cardTpl.style.pointerEvents = vals.requiere_pdf ? '' : 'none';
    }
    const soloAnalista = esRolSoloAnalistaFirmas();
    if (accPaq) accPaq.style.display = (!soloAnalista && vals.requiere_pdf) ? '' : 'none';
    if (wrapTitSinPdf) wrapTitSinPdf.style.display = vals.requiere_pdf ? 'none' : 'block';
    if (wrapVoz) wrapVoz.style.display = vals.selfie_voz_consentimiento ? 'block' : 'none';
    if (wrapMm) wrapMm.style.display = vals.metamap_habilitado ? 'block' : 'none';
    actualizarVistaPreviaRutaFirma_(vals);

    const exp = getExpedienteSeleccionadoEnGenerador();
    const wrapVinc = document.getElementById('wrapChkFirmaMostrarVerValidacion');
    if (wrapVinc) {
      wrapVinc.style.display = exp ? 'flex' : 'none';
    }
    const ctx = construirContextoDesdeExpediente(exp);
    renderFirmantesGenerar(ctx);
    if (vals.selfie_voz_consentimiento) {
      actualizarPreviewFraseVozGenerador();
    }

    const todosCampos = [];
    tpls.forEach((tpl) => {
      (Array.isArray(tpl.campos_json) ? tpl.campos_json : []).forEach((c) => {
        todosCampos.push({ campo: c, docNombre: tpl.nombre || 'PDF' });
      });
    });

    const lblAccCampos = document.getElementById('lblAccFirmasCamposResumen');
    const actualizarBadgeCamposAcc = (txt, cls) => {
      if (!lblAccCampos) return;
      lblAccCampos.textContent = txt;
      lblAccCampos.className = 'firmas-analista-summary-pill ' + (cls || '');
    };

    const usaSello = Boolean(vals.requiere_sello_png) || todosCampos.some(({ campo }) => String(campo.tipo || '').toLowerCase() === 'sello');
    if (selloWrap) selloWrap.style.display = (!soloAnalista && vals.requiere_pdf && usaSello) ? 'block' : 'none';
    renderPreviewSelloPng();

    if (badgeVal) {
      const chips = [];
      if (!vals.requiere_pdf) chips.push('📄 Trámite sin PDF previo (Constancia AMMER)');
      else if (tpls.length > 1) chips.push(`📦 Paquete unificado: ${tpls.length} PDFs`);
      chips.push(`👥 ${state.firmantesGenerar.length} ${state.firmantesGenerar.length === 1 ? 'firmante' : 'firmantes requeridos'}`);
      if (vals.declaracion_uif) chips.push('📋 DDJJ UIF');
      if (vals.dni_frente_dorso) chips.push('🪪 DNI Frente y Dorso');
      if (vals.selfie_liveness) chips.push('🤳 Selfie Liveness');
      if (vals.selfie_voz_consentimiento) chips.push('🎙️ Voz + Frase Dinámica');
      if (vals.firma_olografa) chips.push('✍️ Firma manuscrita');
      if (vals.gps_obligatorio) chips.push('📍 GPS');
      if (vals.requiere_pin_email && vals.requiere_pin_whatsapp) {
        chips.push('🔐📧 PIN WhatsApp + Email');
      } else if (vals.requiere_pin_email) {
        chips.push('📧 PIN Email');
      } else if (vals.requiere_pin_otp) {
        chips.push('🔐 PIN 2FA');
      }
      if (vals.requiere_pdf && usaSello) chips.push('🏛️ Sello Institucional PNG');
      if (vals.requiere_pdf && vals.tapar_resaltados !== false) chips.push('🧹 Limpia resaltados');
      badgeVal.innerHTML = chips.map((c) => `<span style="display:inline-flex;align-items:center;gap:4px;font-size:0.72rem;font-weight:700;padding:4px 10px;border-radius:9999px;background:#eff6ff;color:#0f2744;border:1px solid #bfdbfe;">${escHtml(c)}</span>`).join(' ');
    }

    const inpWa = document.getElementById('inpFirmaTelefonoWa');
    if (inpWa && (!inpWa.dataset || inpWa.dataset.userEdited !== '1') && !String(inpWa.value || '').trim() && ctx.solicitante.telefono) {
      inpWa.value = ctx.solicitante.telefono;
    }
    const inpEmail = document.getElementById('inpFirmaEmailPin');
    if (inpEmail && (!inpEmail.dataset || inpEmail.dataset.userEdited !== '1') && !String(inpEmail.value || '').trim() && ctx.solicitante.email) {
      inpEmail.value = ctx.solicitante.email;
    }

    const modoBar = document.getElementById('firmaCamposModoBar');
    const lblModoResumen = document.getElementById('lblResumenModoCamposFirma');

    if (!vals.requiere_pdf) {
      if (modoBar) modoBar.style.display = 'none';
      actualizarBadgeCamposAcc('Sin documento PDF', '');
      cont.innerHTML = '<div style="padding:1.15rem;text-align:center;color:#0f2744;font-size:0.84rem;background:#f0fdf4;border-radius:12px;border:1.5px solid #86efac;">✅ <strong>Validación modular sin PDF previo:</strong> no necesitás elegir plantilla. Al emitir el enlace, se generará una Constancia Probatoria A4 AMMER con las validaciones marcadas arriba.</div>';
      return;
    }

    if (tpls.length === 0) {
      if (modoBar) modoBar.style.display = 'none';
      actualizarBadgeCamposAcc('Elegí un documento arriba', '');
      cont.innerHTML = '<div style="padding:1.4rem;text-align:center;color:#64748b;font-size:0.84rem;background:#f8fafc;border-radius:12px;border:1.5px dashed #cbd5e1;">Seleccioná una plantilla arriba (o desmarcá <strong>Con documento PDF</strong> para solicitar solo identidad).</div>';
      return;
    }

    const camposFechaAuto = [];
    const seenFechaKey = new Set();
    todosCampos.forEach(({ campo }) => {
      if (!esCampoFechaAutomatico_(campo)) return;
      const keyF = String(campo.origen_campo || campo.etiqueta || campo.id || '');
      if (seenFechaKey.has(keyF)) return;
      seenFechaKey.add(keyF);
      camposFechaAuto.push(campo);
    });

    const camposEditables = todosCampos.filter(({ campo }) => !esCampoNoEditableGenerador_(campo));
    if (camposEditables.length === 0) {
      if (modoBar) modoBar.style.display = 'none';
      actualizarBadgeCamposAcc('Sin campos faltantes', 'firmas-analista-summary-pill--ok');
      const autoFechaNote = camposFechaAuto.length > 0
        ? ` Además, los campos de fecha automática (${camposFechaAuto.map((f) => escHtml(f.etiqueta || f.origen_campo) + ': ' + escHtml(resolverPreviewLocal(f, ctx))).join(' · ')}) se completan automáticamente al generar/firmar.`
        : '';
      cont.innerHTML = `<div style="padding:1rem;background:#f8fafc;border:1px solid #e2e8f0;border-radius:11px;font-size:0.82rem;color:#475569;">Estas plantillas no tienen campos de texto editables manualmente (solo zonas limpiadas, firma, sello o fecha automática).${autoFechaNote}</div>`;
      return;
    }

    sincronizarAsignacionCamposDesdePlantillas_(tpls, false);

    // Deduplicar por origen_campo compartido (si es distinto de 'manual') para completar una sola vez para todo el paquete
    const itemsUnificados = [];
    const mapOrigen = new Map();
    camposEditables.forEach(({ campo, docNombre }) => {
      const org = String(campo.origen_campo || 'manual');
      if (org !== 'manual') {
        if (!mapOrigen.has(org)) {
          const obj = { campo, docs: new Set([docNombre]), sharedOrigen: org };
          mapOrigen.set(org, obj);
          itemsUnificados.push(obj);
        } else {
          mapOrigen.get(org).docs.add(docNombre);
        }
      } else {
        itemsUnificados.push({ campo, docs: new Set([docNombre]), sharedOrigen: null });
      }
    });

    let cantAsociado = 0;
    let cantAnalista = 0;
    const prevValsMap = state._valoresTempCamposGenerar || {};

    const fechaAutoStripHtml = camposFechaAuto.length > 0
      ? `<div style="margin-top:0.6rem;padding:0.48rem 0.72rem;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;font-size:0.74rem;color:#166534;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
           <span><strong>Campos automáticos (se completan solos):</strong></span>
           ${camposFechaAuto.map((f) => `<span style="background:#ffffff;border:1px solid #86efac;padding:1px 7px;border-radius:9999px;font-weight:700;">${escHtml(f.etiqueta || f.origen_campo)}: ${escHtml(resolverPreviewLocal(f, ctx))}</span>`).join('')}
         </div>`
      : '';

    const itemsPreparados = itemsUnificados.map(({ campo: c, docs, sharedOrigen }) => {
      const asigKey = obtenerClaveAsignacionCampo_(c);
      let val = resolverPreviewLocal(c, ctx);
      if (Object.prototype.hasOwnProperty.call(prevValsMap, asigKey)) {
        val = prevValsMap[asigKey];
      }
      return { c, docs, sharedOrigen, asigKey, val, vacio: !String(val || '').trim() };
    });

    const cantFaltantes = itemsPreparados.filter((x) => x.vacio).length;
    if (cantFaltantes > 0) {
      actualizarBadgeCamposAcc(`${cantFaltantes} faltante(s) de ${itemsPreparados.length}`, 'firmas-analista-summary-pill--warn');
    } else {
      actualizarBadgeCamposAcc(`Todos completos (${itemsPreparados.length})`, 'firmas-analista-summary-pill--ok');
    }

    const itemsOrdenados = soloAnalista
      ? [...itemsPreparados].sort((a, b) => Number(b.vacio) - Number(a.vacio))
      : itemsPreparados;

    cont.innerHTML = '<div class="firmas-campos-grid">' +
      itemsOrdenados.map(({ c, docs, sharedOrigen, asigKey, val, vacio }) => {
        const modoCampo = state.asignacionCamposGenerar[asigKey] === 'asociado' ? 'asociado' : 'analista';
        if (modoCampo === 'asociado') cantAsociado += 1;
        else cantAnalista += 1;

        const attr = sharedOrigen
          ? `data-firma-origen-valor="${escHtml(sharedOrigen)}"`
          : `data-firma-campo-valor="${escHtml(c.id)}"`;
        const alcance = docs.size > 1
          ? `<span style="font-weight:700;color:#1d4ed8;background:#dbeafe;padding:2px 8px;border-radius:9999px;font-size:0.68rem;">${docs.size} PDFs</span>`
          : `<span style="font-weight:600;color:#475569;background:#f8fafc;border:1px solid #cbd5e1;padding:2px 8px;border-radius:9999px;font-size:0.68rem;">${tpls.length > 1 ? escHtml([...docs][0].slice(0, 22)) : 'Pág. ' + (c.pagina || 1)}</span>`;
        const esAsoc = modoCampo === 'asociado';
        const cardStyle = esAsoc
          ? 'border:1.5px solid #0284c7;background:#f0f9ff;border-radius:12px;padding:0.75rem 0.85rem;display:flex;flex-direction:column;gap:0.45rem;'
          : (vacio && soloAnalista
            ? 'border:1.5px solid #fcd34d;background:#fffbeb;border-radius:12px;padding:0.75rem 0.85rem;display:flex;flex-direction:column;gap:0.45rem;'
            : 'border:1px solid #cbd5e1;background:#ffffff;border-radius:12px;padding:0.75rem 0.85rem;display:flex;flex-direction:column;gap:0.45rem;');
        const ph = esAsoc ? 'Opcional: valor sugerido para el asociado' : 'Ingresá el valor o dejá vacío...';
        return `
          <div class="firmas-field-card" style="${cardStyle}">
            <label class="firmas-label" style="margin:0;font-size:0.82rem;font-weight:700;color:#0f172a;line-height:1.3;white-space:normal;word-break:break-word;">
              ${escHtml(c.etiqueta || c.id)}
            </label>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              ${alcance}
              <div style="display:inline-flex;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;background:#f8fafc;">
                <button type="button" onclick="window.toggleAsignacionCampoGenerador('${escHtml(asigKey)}','analista')" style="border:none;padding:3px 9px;font-size:0.69rem;font-weight:800;cursor:pointer;background:${!esAsoc ? '#0f2744' : 'transparent'};color:${!esAsoc ? '#ffffff' : '#475569'};" title="Lo completa el analista antes de generar">‍Analista</button>
                <button type="button" onclick="window.toggleAsignacionCampoGenerador('${escHtml(asigKey)}','asociado')" style="border:none;border-left:1px solid #cbd5e1;padding:3px 9px;font-size:0.69rem;font-weight:800;cursor:pointer;background:${esAsoc ? '#0284c7' : 'transparent'};color:${esAsoc ? '#ffffff' : '#475569'};" title="Lo completa el asociado antes de leer y firmar">Asociado</button>
              </div>
            </div>
            ${esAsoc ? '<div style="font-size:0.71rem;font-weight:700;color:#0369a1;">El asociado completará este campo al abrir el enlace</div>' : ''}
            <div style="display:flex;gap:6px;align-items:center;">
              <input type="text" class="firmas-input firmas-input--sm" ${attr} value="${escHtml(val)}" oninput="this.dataset.userEdited='1'" placeholder="${escHtml(ph)}" style="flex:1;min-width:0;height:36px;font-size:0.82rem;"/>
              <button type="button" class="firmas-btn firmas-btn--sm firmas-btn-icon firmas-btn-soft-blue" onclick="window.limpiarInputGenerarCampo(this)" title="Vaciar texto" style="height:36px;">×</button>
            </div>
          </div>
        `;
      }).join('') +
      '</div>' + fechaAutoStripHtml;

    if (modoBar) {
      modoBar.style.display = soloAnalista ? 'none' : 'flex';
      if (lblModoResumen) {
        lblModoResumen.textContent = cantAsociado > 0
          ? `👨‍💼 ${cantAnalista} Analista · 🧑 ${cantAsociado} Asociado (Paso 1)`
          : `👨‍💼 ${cantAnalista} campo(s) · Todos Analista`;
        lblModoResumen.style.background = cantAsociado > 0 ? '#e0f2fe' : '#eff6ff';
        lblModoResumen.style.borderColor = cantAsociado > 0 ? '#7dd3fc' : '#bfdbfe';
        lblModoResumen.style.color = cantAsociado > 0 ? '#0369a1' : '#1e3a8a';
      }
    }
  }

  function capturarValoresTempInputsGenerar_() {
    const out = {};
    document.querySelectorAll('[data-firma-campo-valor]').forEach((inp) => {
      const cid = inp.getAttribute('data-firma-campo-valor');
      if (cid) out['id:' + cid] = inp.value;
    });
    document.querySelectorAll('[data-firma-origen-valor]').forEach((inp) => {
      const org = inp.getAttribute('data-firma-origen-valor');
      if (org) out['origen:' + org] = inp.value;
    });
    state._valoresTempCamposGenerar = out;
    return out;
  }

  function toggleAsignacionCampoGenerador(asigKey, modo) {
    if (!asigKey) return;
    capturarValoresTempInputsGenerar_();
    state.asignacionCamposGenerar = state.asignacionCamposGenerar || {};
    state.asignacionCamposGenerar[asigKey] = modo === 'asociado' ? 'asociado' : 'analista';
    renderCamposCompletarFormulario();
    state._valoresTempCamposGenerar = null;
  }

  function aplicarModoCamposGenerador(accion) {
    const tpls = obtenerPlantillasSeleccionadasGenerador();
    if (!tpls.length) return;
    const valsSnapshot = capturarValoresTempInputsGenerar_();
    state.asignacionCamposGenerar = state.asignacionCamposGenerar || {};

    tpls.forEach((tpl) => {
      (Array.isArray(tpl.campos_json) ? tpl.campos_json : []).forEach((c) => {
        if (esCampoNoEditableGenerador_(c)) return;
        const key = obtenerClaveAsignacionCampo_(c);
        if (accion === 'todos_analista') {
          state.asignacionCamposGenerar[key] = 'analista';
        } else if (accion === 'todos_asociado') {
          state.asignacionCamposGenerar[key] = 'asociado';
        } else if (accion === 'vacios_asociado') {
          const curVal = String(valsSnapshot[key] || '').trim();
          state.asignacionCamposGenerar[key] = curVal ? 'analista' : 'asociado';
        }
      });
    });
    renderCamposCompletarFormulario();
    state._valoresTempCamposGenerar = null;
  }

  function obtenerMapaAsignacionCamposGenerador() {
    const tpls = obtenerPlantillasSeleccionadasGenerador();
    sincronizarAsignacionCamposDesdePlantillas_(tpls, false);
    return { ...(state.asignacionCamposGenerar || {}) };
  }

  function limpiarInputGenerarCampo(btn) {
    const wrap = btn && btn.parentElement;
    const inp = wrap ? wrap.querySelector('input') : null;
    if (!inp) return;
    inp.value = '';
    inp.dataset.userEdited = '1';
    inp.focus();
  }

  async function previsualizarPdfGenerado(usarFirmaPrueba) {
    const valsPre = obtenerValidacionesGenerador();
    if (valsPre.requiere_pdf === false) {
      notify('Las validaciones sin PDF previo generan su Constancia Probatoria A4 automáticamente al emitir el enlace.', 'info');
      return;
    }
    const tpls = obtenerPlantillasSeleccionadasGenerador();
    if (tpls.length === 0) {
      notify('Seleccioná al menos una plantilla PDF primero.', 'warning');
      return;
    }
    const tpl = tpls[0];
    const exp = getExpedienteSeleccionadoEnGenerador();
    const ctx = construirContextoDesdeExpediente(exp);
    const firmaPrueba = usarFirmaPrueba && state.canvasFirmaPrueba.hasInk
      ? document.getElementById('canvasFirmaPruebaPresencial').toDataURL('image/png')
      : null;
    const vals = obtenerValidacionesGenerador(tpls);
    const camposAsig = obtenerMapaAsignacionCamposGenerador();

    notify(tpls.length > 1 ? `Generando vista previa consolidada del paquete (${tpls.length} PDFs)...` : 'Generando vista previa del PDF estampado...', 'info');
    try {
      const res = await apiFetchJson('/api/firmas/generar-preview', {
        method: 'POST',
        body: JSON.stringify({
          plantilla_id: tpl.id,
          plantillas_ids: tpls.map((t) => t.id),
          campos_asignacion: camposAsig,
          contexto: ctx,
          firmaPngBase64: firmaPrueba,
          selloPngBase64: state.selloPngBase64 || null,
          incluir_hoja_evidencia: Boolean(firmaPrueba),
          quitar_resaltados: vals.tapar_resaltados !== false,
        }),
      });
      state.ultimoPdfPreviewB64 = res.pdfBase64;
      await renderizarPreviewPdfEnPanel(res.pdfBase64);
      const wrap = document.getElementById('firmaPreviewPdfWrap');
      if (wrap) {
        wrap.style.display = 'block';
        try {
          wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } catch (_) {}
      }
      notify('Vista previa generada correctamente.', 'success');
    } catch (err) {
      notify('Error al previsualizar PDF: ' + err.message, 'error');
    }
  }

  async function renderizarPreviewPdfEnPanel(b64) {
    const cont = document.getElementById('firmaPreviewPaginasContainer');
    if (!cont) return;
    cont.innerHTML = '<div style="padding:1rem;text-align:center;color:#64748b;font-size:0.82rem;">Renderizando páginas PDF...</div>';
    try {
      const doc = await cargarDocumentoPdfJs(base64ToUint8Array(b64));
      cont.innerHTML = '';
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale: 1.2 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        canvas.style.width = '100%';
        canvas.style.maxWidth = '660px';
        canvas.style.display = 'block';
        canvas.style.margin = '0 auto 0.75rem auto';
        canvas.style.borderRadius = '8px';
        canvas.style.boxShadow = '0 2px 10px rgba(15,23,42,0.12)';
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
        cont.appendChild(canvas);
      }
    } catch (err) {
      cont.innerHTML = `<div style="color:#b91c1c;font-size:0.8rem;">No se pudo renderizar vista previa en pantalla (${escHtml(err.message)}), pero podés descargar el PDF con el botón superior.</div>`;
    }
  }

  window.limpiarPantallaGeneradorFirmas = function () {
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = Boolean(val); };

    setVal('selFirmaExpediente', '');
    setVal('inpBuscarExpedienteFirma', '');
    setVal('inpFirmaTelefonoWa', '');
    setVal('inpFirmaEmailPin', '');
    const inpWaClr = document.getElementById('inpFirmaTelefonoWa');
    if (inpWaClr && inpWaClr.dataset) inpWaClr.dataset.userEdited = '';
    const inpEmClr = document.getElementById('inpFirmaEmailPin');
    if (inpEmClr && inpEmClr.dataset) inpEmClr.dataset.userEdited = '';
    setVal('selFirmaCanalPin', 'wa_link_email_pin');
    setVal('selFirmaEmailProvider', 'smtp');
    setChk('chkOrdenSecuencialFirma', false);
    if (typeof window.onToggleCanalPinGenerador === 'function') window.onToggleCanalPinGenerador();

    state._valoresTempCamposGenerar = {};
    state.asignacionCamposGenerar = {};
    state.ultimoPdfPreviewB64 = '';
    state.filtroExpedienteGenerar = '';
    state._ultimaIntencionCreacionFirma = null;
    state.firmantesGenerar = [
      { clave: 'firmante_1', etiqueta: 'Titular / Asociado', nombre: '', dni: '', telefono: '' },
    ];

    const box = document.getElementById('firmaEnlaceGeneradoBox');
    if (box) box.style.display = 'none';
    const listCont = document.getElementById('firmaEnlacesListaContainer');
    if (listCont) listCont.innerHTML = '';
    const lblHash = document.getElementById('lblFirmaHashOriginal');
    if (lblHash) lblHash.textContent = '-';
    const prevBox = document.getElementById('firmaPdfPreviewBox');
    if (prevBox) prevBox.style.display = 'none';

    if (typeof onPlantillaGenerarChange === 'function') onPlantillaGenerarChange();
    if (typeof renderListaFirmantesGenerar === 'function') renderListaFirmantesGenerar();
    notify('🧹 Pantalla limpia. Lista para una nueva gestión.', 'info');
  };

  window.onToggleCanalPinGenerador = function () {
    const soloAnalista = esRolSoloAnalistaFirmas();
    const sel = document.getElementById('selFirmaCanalPin');
    const inpWa = document.getElementById('inpFirmaTelefonoWa');
    const inpEm = document.getElementById('inpFirmaEmailPin');
    const lbl = document.getElementById('lblFirmaStep3Contacto');
    const wrap = document.getElementById('wrapFirmaEmailPin');
    const hint = document.getElementById('txtAyudaCanalPinFirmas');
    const btnTestSmtp = document.getElementById('btnProbarEmailSmtpFirma');
    const val = String((sel && sel.value) || 'manual').toLowerCase();
    const isCombo = (val === 'wa_link_email_pin' || val === 'ambos');
    const isSoloEmail = (val === 'email');
    const isPresencial = (val === 'manual');
    const usaEmail = isSoloEmail || isCombo || isPresencial;
    const usaWa = (val === 'whatsapp' || isCombo);
    if (inpWa) inpWa.style.display = usaWa ? '' : 'none';
    if (inpEm) inpEm.style.display = usaEmail ? '' : 'none';
    if (lbl) lbl.setAttribute('for', (isSoloEmail || isPresencial) ? 'inpFirmaEmailPin' : 'inpFirmaTelefonoWa');
    if (wrap) wrap.style.display = (usaEmail && !soloAnalista) ? 'flex' : 'none';
    if (btnTestSmtp) btnTestSmtp.style.display = esRolAdminFirmas() ? 'inline-flex' : 'none';
    if (hint) {
      if (val === 'whatsapp') {
        hint.textContent = 'Envía automáticamente el link y el PIN 2FA al WhatsApp indicado arriba al generar y al finalizar se envia el PDF firmado por el mismo medio.';
      } else if (val === 'email') {
        hint.textContent = 'Envía automáticamente el link y el Token 2FA al email indicado arriba al generar y al finalizar se envia el PDF firmado por el mismo medio.';
      } else if (isCombo) {
        hint.textContent = 'Envía automáticamente el link por Whatsapp y el Token 2FA al email indicado arriba al generar y al finalizar se envia el PDF firmado por email.';
      } else {
        hint.textContent = 'Genera el link para copiar o compartir QR y se envia al email el PDF firmado.';
      }
    }
    const lblBtn = document.getElementById('lblBtnGenerarFirmaPrincipal');
    if (lblBtn && soloAnalista) {
      if (val === 'whatsapp') lblBtn.textContent = 'Generar Firma (Canal Whatsapp)';
      else if (val === 'email') lblBtn.textContent = 'Generar Firma (Canal Email)';
      else if (isCombo) lblBtn.textContent = 'Generar Firma (Canal Hibrido)';
      else lblBtn.textContent = 'Generar Firma (Canal Presencial)';
    }
  };

  async function generarEnlaceFirmaMovil() {
    if (state._generandoEnlaceFirma) {
      return;
    }
    const valsBase = obtenerValidacionesGenerador();
    const esSinPdf = valsBase.requiere_pdf === false;
    const tpls = esSinPdf ? [] : obtenerPlantillasSeleccionadasGenerador();
    if (!esSinPdf && tpls.length === 0) {
      notify('Seleccioná al menos una plantilla PDF primero (o desmarcá "Con documento PDF" para trámite modular).', 'warning');
      return;
    }
    const vals = obtenerValidacionesGenerador(tpls);
    if (esSinPdf && !vals.dni_frente_dorso && !vals.selfie_liveness && !vals.selfie_voz_consentimiento && !vals.declaracion_uif && !vals.firma_olografa) {
      notify('Activá al menos una validación (DNI, Selfie, Voz, UIF o Firma) para generar la solicitud sin PDF.', 'warning');
      return;
    }
    const tpl = tpls[0] || null;
    if (!esSinPdf && vals.requiere_sello_png && !state.selloPngBase64) {
      notify('Esta plantilla/paquete requiere subir la imagen PNG del Sello Oficial Institucional antes de generar el enlace.', 'warning');
      return;
    }

    const exp = getExpedienteSeleccionadoEnGenerador();
    const ctx = construirContextoDesdeExpediente(exp);
    const inpWa = document.getElementById('inpFirmaTelefonoWa');
    const telWaInput = String((inpWa && inpWa.value) || '').trim();
    const telWa = telWaInput || ctx.solicitante.telefono || '';
    const selCanalPin = document.getElementById('selFirmaCanalPin');
    const canalSeleccionado = String((selCanalPin && selCanalPin.value) || 'wa_link_email_pin').trim().toLowerCase();
    const isSoloEmail = canalSeleccionado === 'email';
    const isPresencial = canalSeleccionado === 'manual';
    const isComboWaEmail = canalSeleccionado === 'wa_link_email_pin' || canalSeleccionado === 'ambos';
    const canalPin = (isSoloEmail || isPresencial || canalSeleccionado === 'wa_link_email_pin')
      ? 'email'
      : (canalSeleccionado === 'ambos' ? 'ambos' : 'whatsapp');
    const enviarWaAuto = (canalSeleccionado === 'whatsapp' || isComboWaEmail);
    const enviarEmailAuto = (isSoloEmail || isComboWaEmail);
    if (isSoloEmail || isComboWaEmail) {
      vals.requiere_pin_otp = true;
      vals.requiere_pin_email = true;
      if (canalSeleccionado === 'ambos') vals.requiere_pin_whatsapp = true;
    } else if (canalSeleccionado === 'whatsapp') {
      vals.requiere_pin_otp = true;
      vals.requiere_pin_whatsapp = true;
    }
    const inpEmailPin = document.getElementById('inpFirmaEmailPin');
    const emailPinInput = String((inpEmailPin && inpEmailPin.value) || '').trim().toLowerCase();
    const emailPin = emailPinInput || String((ctx.solicitante && (ctx.solicitante.email || ctx.solicitante.correo)) || '').trim().toLowerCase();
    const selEmailProv = document.getElementById('selFirmaEmailProvider');
    if (selEmailProv && selEmailProv.value !== 'smtp') selEmailProv.value = 'smtp';
    const emailProvider = 'smtp';
    if (enviarWaAuto && !telWa) {
      notify('Para enviar el enlace por WhatsApp, ingresá el número de WhatsApp de contacto.', 'warning');
      if (inpWa) inpWa.focus();
      return;
    }
    if (enviarEmailAuto && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailPin)) {
      notify('Para enviar por Email, ingresá un correo electrónico válido del firmante.', 'warning');
      if (inpEmailPin) inpEmailPin.focus();
      return;
    }
    const baseFirma = new URL('firmar.html', window.location.href).href.split('?')[0];
    const ordenSecuencial = Boolean((document.getElementById('chkOrdenSecuencialFirma') || {}).checked);

    const firmantesPayload = state.firmantesGenerar.map((f, idx) => ({
      clave: f.clave || `firmante_${idx + 1}`,
      etiqueta: f.etiqueta || `Firmante ${idx + 1}`,
      nombre: f.nombre || (idx === 0 ? (ctx.solicitante.nombre || 'Asociado/a') : `Firmante ${idx + 1}`),
      dni: f.dni || (idx === 0 ? (ctx.solicitante.dni || '') : ''),
      telefono: idx === 0 ? (telWaInput || f.telefono || ctx.solicitante.telefono || '') : (f.telefono || ''),
      email: idx === 0 ? (emailPinInput || f.email || (ctx.solicitante && (ctx.solicitante.email || ctx.solicitante.correo)) || '') : (f.email || ''),
      canal_pin: f.canal_pin || canalPin,
      orden: idx + 1,
    }));

    const inpTitSinPdf = document.getElementById('inpFirmaTituloSinPdf');
    const tituloSinPdf = (inpTitSinPdf && inpTitSinPdf.value.trim()) || 'Validación de Identidad AMMER';
    const nombreDocLabel = esSinPdf
      ? tituloSinPdf
      : (tpls.length > 1
        ? `Paquete (${tpls.length} docs): ${tpls.map((t) => t.nombre).slice(0, 3).join(' + ')}`
        : tpl.nombre);
    const camposAsig = esSinPdf ? {} : obtenerMapaAsignacionCamposGenerador();

    state._generandoEnlaceFirma = true;
    const btnGen = document.getElementById('btnGenerarFirmaPrincipal');
    const lblBtnGen = document.getElementById('lblBtnGenerarFirmaPrincipal');
    const prevLblTxt = lblBtnGen ? lblBtnGen.textContent : '';
    if (btnGen) {
      btnGen.disabled = true;
      btnGen.setAttribute('aria-busy', 'true');
    }
    if (lblBtnGen) lblBtnGen.textContent = '⏳ Generando y enviando...';

    const payloadCrear = {
      plantilla_id: tpl ? tpl.id : null,
      plantillas_ids: tpls.map((t) => t.id),
      plantilla_nombre: nombreDocLabel,
      campos_asignacion: camposAsig,
      validaciones: vals,
      expediente_id: exp ? String(exp.id_definitivo || exp.id_provisorio || exp.id) : null,
      dni_solicitante: firmantesPayload[0].dni || ctx.solicitante.dni || '',
      nombre_solicitante: firmantesPayload[0].nombre || ctx.solicitante.nombre || 'Asociado/a',
      telefono_whatsapp: firmantesPayload[0].telefono || telWa,
      email_solicitante: firmantesPayload[0].email || emailPin || null,
      canal_pin: canalPin,
      email_provider: emailProvider,
      contexto: ctx,
      selloPngBase64: (!esSinPdf && state.selloPngBase64) ? state.selloPngBase64 : null,
      firmantes: firmantesPayload,
      orden_secuencial: ordenSecuencial,
      enviar_whatsapp_auto: enviarWaAuto,
      enviar_email_auto: enviarEmailAuto,
      quitar_resaltados: vals.tapar_resaltados !== false,
      base_url_firma: baseFirma,
    };
    const fingerprintCreacion = JSON.stringify({
      p: payloadCrear.plantilla_id,
      ps: payloadCrear.plantillas_ids,
      pn: payloadCrear.plantilla_nombre,
      ex: payloadCrear.expediente_id,
      dni: payloadCrear.dni_solicitante,
      tel: payloadCrear.telefono_whatsapp,
      em: payloadCrear.email_solicitante,
      cp: payloadCrear.canal_pin,
      v: payloadCrear.validaciones,
      f: payloadCrear.firmantes,
      os: payloadCrear.orden_secuencial,
    });
    let idemKey = '';
    if (
      state._ultimaIntencionCreacionFirma
      && state._ultimaIntencionCreacionFirma.fingerprint === fingerprintCreacion
      && state._ultimaIntencionCreacionFirma.key
    ) {
      idemKey = state._ultimaIntencionCreacionFirma.key;
    } else {
      const randPart = (global.crypto && typeof global.crypto.randomUUID === 'function')
        ? global.crypto.randomUUID()
        : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      idemKey = `fsol_${randPart}`;
      state._ultimaIntencionCreacionFirma = { fingerprint: fingerprintCreacion, key: idemKey };
    }
    payloadCrear.idempotency_key = idemKey;

    notify(
      esSinPdf
        ? 'Generando enlace seguro de validación modular (24hs)...'
        : (tpls.length > 1 ? `Generando paquete unificado (${tpls.length} PDFs)...` : 'Generando enlace(s) seguro(s) de firma 24hs...'),
      'info'
    );
    try {
      let res = null;
      const bodyStr = JSON.stringify(payloadCrear);
      for (let intento = 0; intento < 2; intento++) {
        try {
          res = await apiFetchJson('/api/firmas/solicitudes', {
            method: 'POST',
            headers: { 'X-Idempotency-Key': idemKey },
            body: bodyStr,
          });
          break;
        } catch (errReq) {
          const st = Number(errReq && errReq.status);
          const msgReq = String((errReq && errReq.message) || '');
          const esTransitorio = (st >= 500 && st < 600)
            || /error interno del servidor|error http 5\d\d|tiempo de espera agotado|error de conexi[oó]n|failed to fetch|load failed/i.test(msgReq);
          if (intento === 0 && esTransitorio) {
            await new Promise((r) => setTimeout(r, 700));
            continue;
          }
          throw errReq;
        }
      }
      state._ultimaIntencionCreacionFirma = null;

      state.ultimoPdfPreviewB64 = res.pdfBase64 || '';
      const box = document.getElementById('firmaEnlaceGeneradoBox');
      const lblHash = document.getElementById('lblFirmaHashOriginal');
      const listCont = document.getElementById('firmaEnlacesListaContainer');
      if (lblHash) lblHash.textContent = res.hash_sha256_original || '-';

      const enlaces = Array.isArray(res.enlaces_firmantes) && res.enlaces_firmantes.length > 0
        ? res.enlaces_firmantes
        : [{ solicitud_id: res.solicitud_id, etiqueta: 'Firmante 1', nombre: firmantesPayload[0].nombre, telefono: telWa, email_enmascarado: res.email_enmascarado, canal_pin: res.canal_pin || canalPin, url_firma: res.url_firma, pin_otp: res.pin_otp, email_auto: res.email_auto, orden: 1 }];

      enlaces.forEach((item, idx) => {
        const sId = item.solicitud_id || (idx === 0 ? res.solicitud_id : null);
        if (sId && item.url_firma) {
          guardarEnlaceCacheado_(sId, {
            url_firma: item.url_firma,
            pin_otp: item.pin_otp || '',
            expira_en: res.expira_en || null,
          });
        }
      });

      const soloAnalista = esRolSoloAnalistaFirmas();
      const wrapHashGen = document.getElementById('wrapFirmaHashOriginalGen');
      if (wrapHashGen) wrapHashGen.style.display = soloAnalista ? 'none' : '';

      if (listCont) {
        const emailExpDef = (ctx.solicitante && ctx.solicitante.email) || '';
        listCont.innerHTML = enlaces.map((item, idx) => {
          const sId = item.solicitud_id || (idx === 0 ? res.solicitud_id : '');
          const itemCanalPin = String(item.canal_pin || canalPin || 'whatsapp').toLowerCase();
          const pinNote = (item.pin_otp && itemCanalPin !== 'email')
            ? `\n\n🔐 Tu código PIN de seguridad para confirmar la firma es: *${item.pin_otp}*`
            : (item.pin_otp && itemCanalPin === 'email'
              ? `\n\n📧 Tu código PIN de seguridad fue enviado a tu correo electrónico (${item.email_enmascarado || 'registrado'}) para validar tu domicilio electrónico.`
              : '');
          const msg = `Hola ${item.nombre || 'Estimado/a'}, te compartimos desde Asociación Mutual Modelo de Entre Ríos (AMMER) el enlace seguro para revisar y firmar "${nombreDocLabel}" (${item.etiqueta || 'Firmante'}):\n\n${item.url_firma}${pinNote}\n\nEste enlace es personal y tiene vigencia de 24 horas.`;
          const pinBadge = item.pin_otp
            ? `<div style="display:inline-flex;align-items:center;gap:6px;margin-bottom:0.55rem;padding:0.35rem 0.72rem;border-radius:9px;background:#f5f3ff;border:1px solid #ddd6fe;color:#5b21b6;font-size:0.78rem;font-weight:800;">🔐 PIN 2FA (${itemCanalPin === 'email' ? 'Email' : (itemCanalPin === 'ambos' ? 'WA + Email' : (canalSeleccionado === 'manual' ? 'Manual / QR' : 'WhatsApp'))}): <span class="font-mono" style="font-size:0.92rem;letter-spacing:2px;">${escHtml(item.pin_otp)}</span></div>`
            : '';
          const emailAutoBadge = item.email_auto && item.email_auto.ok
            ? `<span style="display:inline-flex;align-items:center;margin-left:6px;padding:2px 8px;border-radius:9999px;background:#e0f2fe;border:1px solid #7dd3fc;color:#0369a1;font-size:0.68rem;font-weight:800;">Email (${escHtml(item.email_auto.provider || 'auto')}) → ${escHtml(item.email_enmascarado || '')}</span>`
            : (item.email_auto && item.email_auto.ok === false
              ? `<span style="display:inline-flex;align-items:center;margin-left:6px;padding:2px 8px;border-radius:9999px;background:#fee2e2;border:1px solid #fca5a5;color:#991b1b;font-size:0.68rem;font-weight:800;" title="${escHtml(item.email_auto.error || 'Error enviando email')}">Email falló</span>`
              : '');
          const emailErrorBox = (item.email_auto && item.email_auto.ok === false && item.email_auto.error)
            ? `<div style="margin-bottom:0.55rem;padding:0.48rem 0.7rem;border-radius:9px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:0.74rem;line-height:1.35;"><strong>Error al enviar correo automático:</strong> ${escHtml(item.email_auto.error)}</div>`
            : '';
          const waAutoBadge = item.whatsapp_auto && item.whatsapp_auto.ok
            ? '<span style="display:inline-flex;align-items:center;margin-left:6px;padding:2px 8px;border-radius:9999px;background:#dcfce7;border:1px solid #86efac;color:#166534;font-size:0.68rem;font-weight:800;">Enviado por Bot WA</span>'
            : (ordenSecuencial && (item.orden || idx + 1) > 1
              ? '<span style="display:inline-flex;align-items:center;margin-left:6px;padding:2px 8px;border-radius:9999px;background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;font-size:0.68rem;font-weight:700;">Se habilita al firmar turno previo</span>'
              : '');
          const botSendBtn = sId
            ? `<button type="button" class="firmas-btn firmas-btn--sm firmas-btn-navy" onclick="window.enviarDirectoBotWaGenerado('${escHtml(sId)}', ${idx})" title="Enviar el enlace y PIN automáticamente desde el Bot WhatsApp institucional">Enviar por Bot WA</button>`
            : '';
          const emailVal = idx === 0 ? (emailPin || emailExpDef) : (item.email || '');
          return `
            <div style="background:#ffffff;border:1px solid #a7f3d0;border-radius:12px;padding:0.95rem 1.05rem;box-shadow:0 2px 8px rgba(5,150,105,0.06);display:flex;gap:0.95rem;flex-wrap:wrap;align-items:stretch;">
              <div style="flex:1 1 320px;min-width:0;">
                <div style="font-size:0.84rem;font-weight:800;color:#065f46;margin-bottom:0.5rem;display:flex;align-items:center;flex-wrap:wrap;gap:6px;">
                  <span>${ordenSecuencial ? `[Turno #${item.orden || idx + 1}] ` : ''}${escHtml(item.etiqueta || `Firmante ${idx + 1}`)}: ${escHtml(item.nombre || '-')}</span>
                  ${item.dni ? `<span class="font-mono" style="font-weight:600;color:#047857;font-size:0.77rem;">(DNI ${escHtml(item.dni)})</span>` : ''}
                  ${waAutoBadge}${emailAutoBadge}
                </div>
                ${pinBadge}
                ${emailErrorBox}
                <div style="display:flex;gap:0.45rem;flex-wrap:wrap;margin-bottom:0.55rem;">
                  <input type="text" id="txtEnlaceFirmante_${idx}" class="firmas-input firmas-input--sm font-mono" readonly value="${escHtml(item.url_firma)}" style="flex:1;min-width:210px;border-color:#6ee7b7;background:#f8fafc;"/>
                  <button type="button" class="firmas-btn firmas-btn--sm" onclick="window.copiarInputPorId('txtEnlaceFirmante_${idx}', 'Enlace de firma')" style="border-color:#059669;color:#047857;">Copiar Enlace</button>
                  <button type="button" class="firmas-btn firmas-btn--sm firmas-btn-soft-blue js-firmas-share-link" data-share-url="${escHtml(item.url_firma)}" data-share-msg="txtMsgWaFirmante_${idx}" data-share-nombre="${escHtml(item.nombre || 'Firmante')}">Compartir</button>
                </div>
                <textarea id="txtMsgWaFirmante_${idx}" class="firmas-textarea" rows="3" style="border-color:#6ee7b7;font-size:0.78rem;margin-bottom:0.55rem;">${escHtml(msg)}</textarea>
                <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;">
                  <button type="button" class="firmas-btn firmas-btn--sm" onclick="window.copiarInputPorId('txtMsgWaFirmante_${idx}', 'Mensaje')" style="border-color:#059669;color:#047857;">Copiar Mensaje</button>
                  ${!soloAnalista ? botSendBtn : ''}
                  <button type="button" class="firmas-btn firmas-btn--sm firmas-btn-emerald js-firmas-wa-open" data-wa-tel="${escHtml(item.telefono || telWa)}" data-wa-input="txtMsgWaFirmante_${idx}" data-sol-id="${escHtml(sId)}" data-idx="${idx}">Enviar por WhatsApp</button>
                  <div style="display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;">
                    <input type="email" id="txtEmailFirmante_${idx}" class="firmas-input firmas-input--sm" value="${escHtml(emailVal)}" placeholder="email@asociado.com" style="width:185px;height:33px;font-size:0.76rem;"/>
                    <button type="button" class="firmas-btn firmas-btn--sm firmas-btn-soft-blue js-firmas-email-open" data-email-input="txtEmailFirmante_${idx}" data-msg-input="txtMsgWaFirmante_${idx}" data-doc-nombre="${escHtml(nombreDocLabel)}" data-sol-id="${escHtml(sId)}" data-url-firma="${escHtml(item.url_firma || '')}" data-pin-otp="${escHtml(item.pin_otp || '')}" title="Enviar enlace y token de seguridad directamente por correo (DonWeb SMTP / Auto)">Enviar por Email</button>
                  </div>
                </div>
              </div>
              ${!soloAnalista ? `
              <div class="firmas-qr-card">
                <div id="qrFirmaGenBox_${idx}" class="firmas-qr-svg" title="Generando QR...">
                  <span style="font-size:0.68rem;color:#64748b;">QR...</span>
                </div>
                <span style="font-size:0.69rem;font-weight:800;color:#065f46;text-align:center;">Escanear en persona</span>
                <div style="display:flex;flex-direction:column;gap:4px;width:100%;">
                  <button type="button" class="firmas-btn firmas-btn--xs js-firmas-qr-zoom" style="width:100%;" data-qr-url="${escHtml(item.url_firma)}" data-qr-nombre="${escHtml(item.nombre || 'Firmante')}">Ampliar QR</button>
                  <button type="button" class="firmas-btn firmas-btn--xs firmas-btn-soft-blue js-firmas-share-link" style="width:100%;" data-share-url="${escHtml(item.url_firma)}" data-share-msg="txtMsgWaFirmante_${idx}" data-share-nombre="${escHtml(item.nombre || 'Firmante')}">Compartir</button>
                </div>
              </div>` : ''}
            </div>
          `;
        }).join('');
        if (!soloAnalista) {
          enlaces.forEach((item, idx) => {
            if (item.url_firma) {
              renderQrEnElemento(`qrFirmaGenBox_${idx}`, item.url_firma, `${item.nombre || 'Firmante'} — Firma AMMER`);
            }
          });
        }
        if (listCont) {
          listCont.querySelectorAll('.js-firmas-wa-open').forEach((btn) => {
            btn.addEventListener('click', () => {
              const sIdBtn = btn.getAttribute('data-sol-id') || '';
              const idxBtn = Number(btn.getAttribute('data-idx') || 0);
              if (soloAnalista && sIdBtn) {
                notificarWhatsappSolicitud(sIdBtn, 'envio', { url_firma: (document.getElementById('txtEnlaceFirmante_' + idxBtn) || {}).value || '' });
              } else {
                abrirWhatsAppFirmante(btn.getAttribute('data-wa-tel') || '', btn.getAttribute('data-wa-input') || '');
              }
            });
          });
          listCont.querySelectorAll('.js-firmas-email-open').forEach((btn) => {
            btn.addEventListener('click', () => {
              enviarEmailSolicitudBackend({
                solId: btn.getAttribute('data-sol-id') || '',
                emailInputId: btn.getAttribute('data-email-input') || '',
                textareaId: btn.getAttribute('data-msg-input') || '',
                docNombre: btn.getAttribute('data-doc-nombre') || 'Documento AMMER',
                urlFirma: btn.getAttribute('data-url-firma') || '',
                pinOtp: btn.getAttribute('data-pin-otp') || '',
                btnEl: btn,
              });
            });
          });
          listCont.querySelectorAll('.js-firmas-qr-zoom').forEach((btn) => {
            btn.addEventListener('click', () => {
              ampliarQrModal(btn.getAttribute('data-qr-url') || '', btn.getAttribute('data-qr-nombre') || 'Firmante');
            });
          });
          listCont.querySelectorAll('.js-firmas-share-link').forEach((btn) => {
            btn.addEventListener('click', async () => {
              const url = btn.getAttribute('data-share-url') || '';
              const msgId = btn.getAttribute('data-share-msg') || '';
              const msgText = (document.getElementById(msgId) || {}).value || url;
              const nombre = btn.getAttribute('data-share-nombre') || 'Firmante';
              if (navigator.share) {
                try {
                  await navigator.share({ title: `Firma Electrónica AMMER — ${nombre}`, text: msgText, url });
                  return;
                } catch (errShare) {
                  if (errShare && errShare.name === 'AbortError') return;
                }
              }
              copiarTextoSeguro(url, 'Enlace para compartir');
            });
          });
        }
      }
      if (box) {
        box.style.display = 'block';
        try { box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
      }
      const emailErr = enlaces.find((x) => x.email_auto && x.email_auto.ok === false);
      if (emailErr && emailErr.email_auto.error) {
        notify(`⚠️ Enlace generado, pero falló el email automático: ${emailErr.email_auto.error}`, 'warning');
      } else {
        notify(`Se generaron ${enlaces.length} enlace(s) de firma correctamente.`, 'success');
      }
      if (soloAnalista && enlaces.length > 0) {
        const canal = state.canalEntregaAnalista || 'link';
        const firstId = enlaces[0].solicitud_id || res.solicitud_id || '';
        if (canal === 'link' && enlaces[0].url_firma) {
          copiarTextoSeguro(enlaces[0].url_firma, 'Link manual de firma');
        } else if (canal === 'whatsapp' && firstId) {
          notificarWhatsappSolicitud(firstId, 'envio', { url_firma: enlaces[0].url_firma, pin_otp: enlaces[0].pin_otp });
        } else if (canal === 'email') {
          if (enlaces[0].email_auto && enlaces[0].email_auto.ok) {
            notify(`📧 Enlace y token enviados por email (${enlaces[0].email_auto.provider || 'smtp'}).`, 'success');
          } else {
            abrirEmailFirmante('txtEmailFirmante_0', 'txtMsgWaFirmante_0', nombreDocLabel);
          }
        }
      }
      if (exp && typeof cargarIndiceFirmasPorExpediente === 'function') {
        cargarIndiceFirmasPorExpediente(true);
      }
    } catch (err) {
      notify('Error al generar enlace de firma: ' + err.message, 'error');
    } finally {
      state._generandoEnlaceFirma = false;
      if (btnGen) {
        btnGen.disabled = false;
        if (typeof btnGen.removeAttribute === 'function') btnGen.removeAttribute('aria-busy');
      }
      if (lblBtnGen && prevLblTxt) lblBtnGen.textContent = prevLblTxt;
    }
  }

  function copiarTextoSeguro(texto, desc) {
    if (!texto) return;
    navigator.clipboard.writeText(texto).then(
      () => notify(`${desc} copiado al portapapeles.`, 'success'),
      () => notify('No se pudo copiar automáticamente. Seleccionalo manualmente.', 'warning')
    );
  }

  function copiarInputPorId(elId, desc) {
    const el = document.getElementById(elId);
    if (el) copiarTextoSeguro(el.value, desc || 'Texto');
  }

  function abrirWhatsAppFirmante(telRaw, textareaId) {
    const msg = (document.getElementById(textareaId) || {}).value || '';
    let tel = String(telRaw || '').replace(/\D/g, '');
    if (tel && !tel.startsWith('54')) {
      tel = '549' + tel.replace(/^0+/, '');
    }
    const base = tel ? `https://wa.me/${tel}?text=` : 'https://wa.me/?text=';
    window.open(base + encodeURIComponent(msg), '_blank', 'noopener');
  }

  function abrirEmailFirmante(emailInputId, textareaId, docNombre) {
    const emailEl = document.getElementById(emailInputId);
    const email = emailEl ? String(emailEl.value || '').trim() : '';
    const msg = (document.getElementById(textareaId) || {}).value || '';
    const subject = `AMMER — Enlace seguro para firmar: ${docNombre || 'Documento'}`;
    const mailtoUrl = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msg)}`;
    window.open(mailtoUrl, '_blank', 'noopener');
  }

  async function enviarEmailSolicitudBackend(opts) {
    const o = opts || {};
    const emailEl = o.emailInputId ? document.getElementById(o.emailInputId) : null;
    const email = String((emailEl && emailEl.value) || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      notify('Ingresá un correo electrónico válido para enviar el enlace/token.', 'warning');
      if (emailEl) emailEl.focus();
      return;
    }
    if (!o.solId) {
      abrirEmailFirmante(o.emailInputId, o.textareaId, o.docNombre);
      return;
    }
    const selProv = document.getElementById('selFirmaEmailProvider');
    if (selProv && selProv.value !== 'smtp') selProv.value = 'smtp';
    const prov = 'smtp';
    const btn = o.btnEl || null;
    const origTxt = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Enviando...';
    }
    try {
      const d = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(o.solId)}/reenviar-pin`, {
        method: 'POST',
        body: JSON.stringify({
          canal_pin: 'email',
          email,
          email_provider: prov,
          regenerar_pin: false,
          url_firma: o.urlFirma || undefined,
          pin_otp: o.pinOtp || undefined,
        }),
      });
      if (d && d.email_res && d.email_res.ok) {
        notify(`📧 Correo enviado por ${d.email_res.provider || prov} a ${d.email_enmascarado || email}.`, 'success');
        if (btn) btn.textContent = '✅ Email enviado';
        setTimeout(() => { if (btn) btn.textContent = origTxt || '✉️ Enviar por Email'; }, 2400);
      } else {
        const errTxt = (d && d.email_res && d.email_res.error) || 'No se pudo enviar por el servidor';
        notify(`⚠️ ${errTxt}. Abriendo cliente de correo local como respaldo...`, 'warning');
        abrirEmailFirmante(o.emailInputId, o.textareaId, o.docNombre);
        if (btn) btn.textContent = origTxt || '✉️ Enviar por Email';
      }
    } catch (err) {
      notify(`⚠️ Error enviando por backend (${err.message}). Abriendo correo local...`, 'warning');
      abrirEmailFirmante(o.emailInputId, o.textareaId, o.docNombre);
      if (btn) btn.textContent = origTxt || '✉️ Enviar por Email';
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // ==================== BANDEJA DE FIRMAS, MÉTRICAS & BOT WA ====================
  async function cargarEstadoEmailFirmas() {
    const badge = document.getElementById('badgeEstadoEmailFirmas');
    if (!badge) return;
    try {
      const d = await apiFetchJson('/api/firmas/email/estado', { method: 'GET' });
      const smtp = d && d.providers && d.providers.smtp;
      if (smtp && smtp.configured) {
        badge.style.background = '#dcfce7';
        badge.style.color = '#166534';
        badge.textContent = smtp.relay_configured
          ? `🟢 SMTP DonWeb (${smtp.host ? smtp.host + ' · ' : ''}Relay HTTPS)`
          : `🟢 SMTP DonWeb (${smtp.host}:${smtp.port || 465})`;
      } else {
        badge.style.background = '#fee2e2';
        badge.style.color = '#991b1b';
        badge.textContent = '🔴 SMTP DonWeb no configurado';
      }
    } catch (_e) {
      badge.style.background = '#f1f5f9';
      badge.style.color = '#64748b';
      badge.textContent = '📧 Estado Email no disponible';
    }
  }

  async function probarEnvioEmailSmtpFirma() {
    const inpEm = document.getElementById('inpFirmaEmailPin');
    const selProv = document.getElementById('selFirmaEmailProvider');
    if (selProv && selProv.value !== 'smtp') selProv.value = 'smtp';
    const prov = 'smtp';
    const sess = typeof getSession === 'function' ? getSession() : null;
    const defEmail = (inpEm && inpEm.value.trim()) || (sess && sess.email) || '';
    const dest = window.prompt('Ingresá el correo destino para probar el envío (' + prov.toUpperCase() + '):', defEmail);
    if (!dest) return;
    const btn = document.getElementById('btnProbarEmailSmtpFirma');
    const orig = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Probando...';
    }
    try {
      const r = await apiFetchJson('/api/firmas/email/probar', {
        method: 'POST',
        body: JSON.stringify({ email: dest.trim(), provider: prov }),
      });
      if (r && r.ok) {
        notify(`✅ Correo de prueba enviado correctamente vía ${r.provider || prov} (${r.host || 'OK'}).`, 'success');
      } else {
        notify(`⛔ Falló la prueba de correo: ${(r && r.error) || 'Error desconocido'}`, 'error');
      }
    } catch (err) {
      notify('⛔ Error ejecutando prueba de email: ' + err.message, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = orig || '🧪 Probar Email';
      }
    }
  }

  async function cargarEstadoBotWhatsappFirmas() {
    const badge = document.getElementById('badgeEstadoBotWaFirmas');
    if (!badge) return;
    try {
      const d = await apiFetchJson('/api/firmas/whatsapp/estado', { method: 'GET' });
      if (d && d.connected) {
        badge.style.background = '#dcfce7';
        badge.style.color = '#166534';
        badge.textContent = `🟢 Bot WA Conectado${d.phoneMasked ? ' (' + d.phoneMasked + ')' : ''}`;
      } else {
        badge.style.background = '#fef3c7';
        badge.style.color = '#92400e';
        badge.textContent = '🟡 Manual (wa.me)';
      }
    } catch (_e) {
      badge.style.background = '#f1f5f9';
      badge.style.color = '#64748b';
      badge.textContent = '🟡 Manual (wa.me)';
    }
  }

  function renderMetricasFirmas(m) {
    state.metricasFirmas = m || null;
    const bar = document.getElementById('firmaMetricasBar');
    if (!bar) return;
    if (!m || !m.ok) {
      bar.innerHTML = '';
      return;
    }
    const card = (lbl, val, accent, col) => `
      <div class="firmas-kpi-card" style="--kpi-accent:${accent};--kpi-val-color:${col};">
        <div class="firmas-kpi-lbl">${escHtml(lbl)}</div>
        <div class="firmas-kpi-val">${escHtml(val)}</div>
      </div>
    `;
    if (esRolSoloAnalistaFirmas()) {
      bar.innerHTML = [
        card('Total Solicitudes', m.total, '#0f2744', '#0f172a'),
        card('Firmadas', `${m.firmadas} (${m.tasa_completitud_pct || 0}%)`, '#16a34a', '#166534'),
        card('Pendientes / En Espera', (m.pendientes || 0) + (m.parciales || 0), '#d97706', '#b45309'),
      ].join('');
      return;
    }
    const promTxt = m.tiempo_promedio_firma_min != null
      ? (m.tiempo_promedio_firma_min >= 60 ? `${(m.tiempo_promedio_firma_min / 60).toFixed(1)} h` : `${m.tiempo_promedio_firma_min} min`)
      : '-';
    bar.innerHTML = [
      card('Total Solicitudes', m.total, '#0f2744', '#0f172a'),
      card('Completadas', `${m.firmadas} (${m.tasa_completitud_pct || 0}%)`, '#16a34a', '#166534').replace('<div class="firmas-kpi-card"', `<div class="firmas-kpi-card" title="Tiempo promedio de firma: ${promTxt} · Paquetes multi-PDF: ${m.paquetes_multidoc || 0}"`),
      card('En Espera / Parciales', (m.pendientes || 0) + (m.parciales || 0), '#d97706', '#b45309'),
      card('Alertas Identidad', m.alertas_ekyc_o_cruce || 0, (m.alertas_ekyc_o_cruce > 0 ? '#dc2626' : '#64748b'), (m.alertas_ekyc_o_cruce > 0 ? '#b91c1c' : '#334155')),
    ].join('');
  }

  async function cargarMetricasFirmas() {
    try {
      const m = await apiFetchJson('/api/firmas/metricas', { method: 'GET' });
      renderMetricasFirmas(m);
    } catch (_e) {
      // Silencioso si el rol o endpoint no aplica
    }
  }

  async function notificarWhatsappSolicitud(solId, tipo, opts) {
    try {
      notify('Enviando notificación por WhatsApp...', 'info');
      const cached = obtenerEnlaceCacheadoSolicitud_(solId) || {};
      const solObj = (Array.isArray(state.solicitudesFirma) ? state.solicitudesFirma : []).find((s) => String(s.id) === String(solId)) || null;
      const esPinEmail = solObj && String(solObj.canal_pin || '').toLowerCase() === 'email';
      const bodyPayload = {
        tipo: tipo || 'recordatorio',
        url_firma: (opts && opts.url_firma) || cached.url_firma || null,
        pin_otp: esPinEmail ? null : ((opts && opts.pin_otp) || cached.pin_otp || null),
      };
      const res = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/notificar-whatsapp`, {
        method: 'POST',
        body: JSON.stringify(bodyPayload),
      });
      if (res.enviado_por_bot) {
        notify(tipo === 'envio' ? 'Enlace enviado automáticamente por el Bot WhatsApp AMMER.' : 'Recordatorio enviado automáticamente por el Bot WhatsApp AMMER.', 'success');
      } else if (res.disabled) {
        notify(res.motivo || 'El envío de WhatsApp está desactivado para esta acción en Bot WhatsApp.', 'info');
      } else if (res.wa_link) {
        notify(res.unassigned ? 'Sin línea WhatsApp asignada; abriendo chat manual en WhatsApp Web...' : 'Bot WA desconectado; abriendo chat manual en WhatsApp Web...', 'warning');
        window.open(res.wa_link, '_blank', 'noopener');
      } else {
        notify(res.motivo || 'No se pudo enviar por WhatsApp.', 'warning');
      }
    } catch (err) {
      notify('Error enviando notificación WA: ' + err.message, 'error');
    }
  }

  async function enviarDirectoBotWaGenerado(solId, idx) {
    const inp = document.getElementById('txtEnlaceFirmante_' + idx);
    const urlVal = inp ? inp.value : null;
    await notificarWhatsappSolicitud(solId, 'envio', { url_firma: urlVal });
  }

  async function copiarORenovarEnlaceFila(solId) {
    const cached = obtenerEnlaceCacheadoSolicitud_(solId);
    if (cached && cached.url_firma) {
      copiarTextoSeguro(cached.url_firma, 'Enlace de firma activo');
      return;
    }
    if (!global.confirm('El enlace original está cifrado por seguridad y no está en caché local de este navegador.\n\n¿Querés generar un nuevo enlace válido por 24 horas (invalida el anterior)?')) {
      return;
    }
    await renovarEnlaceSolicitudFirma(solId);
  }

  async function cargarBandejaFirmas() {
    const tbody = document.getElementById('tbodyBandejaFirmas');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="6" style="padding:1.5rem;text-align:center;color:#64748b;font-weight:600;">Cargando solicitudes de firma...</td></tr>';
    let lastErr = null;
    for (let intento = 0; intento < 2; intento++) {
      try {
        const data = await apiFetchJson('/api/firmas/solicitudes', { method: 'GET' });
        state.solicitudesFirma = Array.isArray(data.solicitudes) ? data.solicitudes : [];
        _reconstruirIndiceFirmasPorExpediente();
        renderBandejaFirmas();
        cargarMetricasFirmas();
        return;
      } catch (err) {
        lastErr = err;
        const msg = String((err && err.message) || '');
        const esTransitorio = /failed to fetch|network|502|503|504|load failed/i.test(msg);
        if (intento === 0 && esTransitorio) {
          await new Promise((r) => setTimeout(r, 700));
          continue;
        }
        break;
      }
    }
    tbody.innerHTML = `<tr><td colspan="6" style="padding:1.5rem;text-align:center;color:#b91c1c;font-weight:600;">Error cargando bandeja: ${escHtml((lastErr && lastErr.message) || 'Error de red')}</td></tr>`;
  }

  const ESTADOS_BAJA_FIRMA = ['ANULADO', 'CANCELADO', 'DESESTIMADO', 'ELIMINADO'];

  function esSolicitudEnBaja(r) {
    const est = String((r && r.estado) || '').trim().toUpperCase();
    return ESTADOS_BAJA_FIRMA.includes(est);
  }

  function solicitudTieneAlertaFirma_(r) {
    const ek = (r && r.ekyc_resumen) || {};
    const bo = ek.boletin_oficial_er || {};
    const cj = ek.cajajper || {};
    const ej = (r && r.validacion_ejemplar_manual) || {};
    return Boolean(
      ek.estado_ekyc === 'REVISION_REQUERIDA'
      || bo.tiene_alerta_critica
      || cj.nivel_alerta === 'ALTO'
      || Number(cj.cantidad_expedientes || 0) > 0
      || ej.valido === false
    );
  }

  function setFiltroEstadoBandejaFirmas(estado) {
    state.bandejaEstadoFiltro = estado || 'TODOS';
    if (typeof window.resetearPaginacionTabla_ === 'function') window.resetearPaginacionTabla_('firmasBandeja');
    renderBandejaFirmas();
  }

  function obtenerSolicitudesFiltradasBandeja_() {
    const activasAll = state.solicitudesFirma.filter((r) => !esSolicitudEnBaja(r));
    const q = String((document.getElementById('inpFiltroBandejaFirmas') || {}).value || '').trim().toLowerCase();
    const estFiltro = String(state.bandejaEstadoFiltro || 'TODOS').toUpperCase();
    return activasAll.filter((r) => {
      const est = String(r.estado || 'PENDIENTE').toUpperCase();
      if (estFiltro === 'ALERTAS') {
        if (!solicitudTieneAlertaFirma_(r)) return false;
      } else if (estFiltro !== 'TODOS' && est !== estFiltro) {
        return false;
      }
      if (!q) return true;
      return `${r.nombre_solicitante || ''} ${r.dni_solicitante || ''} ${r.expediente_id || ''} ${r.plantilla_nombre || ''} ${r.estado || ''}`.toLowerCase().includes(q);
    });
  }

  function exportarBandejaFirmasCsv() {
    const filas = obtenerSolicitudesFiltradasBandeja_();
    if (!filas || filas.length === 0) {
      notify('No hay solicitudes en la vista actual para exportar.', 'warning');
      return;
    }
    const escCsv = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const headers = [
      'ID', 'Asociado', 'DNI', 'WhatsApp', 'Expediente', 'Documento', 'Estado',
      'Fecha Creacion (AR)', 'Fecha Lectura (AR)', 'Fecha Firma (AR)', 'IP',
      'GPS Lat', 'GPS Lng', 'SHA256', 'eKYC', 'Face Match %', 'Boletin ER',
      'CajaJPER', 'TSA RFC3161', 'PAdES'
    ];
    const rows = filas.map((r) => {
      const ek = r.ekyc_resumen || {};
      const bo = ek.boletin_oficial_er || {};
      const cj = ek.cajajper || {};
      const tsa = r.tsa_resumen || {};
      const pades = r.pades_resumen || {};
      return [
        r.id || '',
        r.nombre_solicitante || '',
        r.dni_solicitante || '',
        r.telefono_whatsapp || '',
        r.expediente_id || '',
        r.plantilla_nombre || '',
        r.estado || 'PENDIENTE',
        r.created_at ? formatearFechaHoraAr(r.created_at) : '',
        r.leido_en ? formatearFechaHoraAr(r.leido_en) : '',
        r.firmado_en ? formatearFechaHoraAr(r.firmado_en) : '',
        r.ip_origen || '',
        r.geo_latitud != null ? r.geo_latitud : '',
        r.geo_longitud != null ? r.geo_longitud : '',
        r.hash_sha256_firmado || r.hash_sha256_original || '',
        ek.estado_ekyc || '',
        ek.face_match_pct != null ? ek.face_match_pct : '',
        bo.consultado ? (bo.tiene_alerta_critica ? `ALERTA (${bo.total_resultados || 0})` : 'OK') : '',
        cj.consultado ? `${cj.cantidad_expedientes || 0} exp.` : '',
        tsa.ok ? 'OK' : '',
        pades.ok ? 'OK' : '',
      ].map(escCsv).join(';');
    });
    const csvContent = '\uFEFF' + [headers.map(escCsv).join(';'), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bandeja_firmas_ammer_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(`Exportadas ${filas.length} solicitud(es) a CSV correctamente.`, 'success');
  }

  function formatearFechaHoraAr(isoStr) {
    if (!isoStr) return '-';
    let raw = String(isoStr).trim();
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(raw)) {
      raw = raw.replace(' ', 'T') + 'Z';
    }
    const dt = new Date(raw);
    if (Number.isNaN(dt.getTime())) return String(isoStr);
    try {
      return dt.toLocaleString('es-AR', {
        timeZone: 'America/Argentina/Buenos_Aires',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }) + ' hs';
    } catch (_) {
      return String(isoStr).slice(0, 16).replace('T', ' ');
    }
  }

  window.posicionarMenuFilaFirmas_ = function (det) {
    try {
      if (!det || !det.open) return;
      document.querySelectorAll('details.firmas-row-menu[open]').forEach((d) => { if (d !== det) d.open = false; });
      const sm = det.querySelector('summary');
      const list = det.querySelector('.firmas-row-menu-list');
      if (!sm || !list) return;
      const rc = sm.getBoundingClientRect();
      const lh = list.offsetHeight || 200;
      const abajo = rc.bottom + 6 + lh <= window.innerHeight;
      list.style.top = (abajo ? rc.bottom + 6 : Math.max(8, rc.top - lh - 6)) + 'px';
      list.style.left = Math.max(8, rc.right - (list.offsetWidth || 200)) + 'px';
    } catch (_) {}
  };
  if (!window.__firmasRowMenuCloser) {
    window.__firmasRowMenuCloser = true;
    document.addEventListener('click', (e) => {
      document.querySelectorAll('details.firmas-row-menu[open]').forEach((d) => { if (!d.contains(e.target) || e.target.closest('.firmas-row-menu-list button, .firmas-row-menu-list a')) d.open = false; });
    });
    window.addEventListener('scroll', () => {
      document.querySelectorAll('details.firmas-row-menu[open]').forEach((d) => { d.open = false; });
    }, true);
  }

  function renderBandejaFirmas() {
    const tbody = document.getElementById('tbodyBandejaFirmas');
    const tbodyElim = document.getElementById('tbodyFirmasEliminadas');
    const badgeElim = document.getElementById('badgeTabFirmasEliminadas');
    const chipsCont = document.getElementById('firmaBandejaEstadoChips');

    const activasAll = state.solicitudesFirma.filter((r) => !esSolicitudEnBaja(r));
    const eliminadasAll = state.solicitudesFirma.filter((r) => esSolicitudEnBaja(r));

    if (badgeElim) {
      badgeElim.textContent = String(eliminadasAll.length);
      badgeElim.style.display = eliminadasAll.length > 0 ? 'inline-flex' : 'none';
    }

    if (chipsCont) {
      const counts = {
        TODOS: activasAll.length,
        PENDIENTE: activasAll.filter((r) => String(r.estado || 'PENDIENTE').toUpperCase() === 'PENDIENTE').length,
        LEIDO: activasAll.filter((r) => String(r.estado || '').toUpperCase() === 'LEIDO').length,
        PARCIAL: activasAll.filter((r) => String(r.estado || '').toUpperCase() === 'PARCIAL').length,
        FIRMADO: activasAll.filter((r) => String(r.estado || '').toUpperCase() === 'FIRMADO').length,
        ALERTAS: activasAll.filter((r) => solicitudTieneAlertaFirma_(r)).length,
      };
      const defs = [
        { k: 'TODOS', lbl: 'Todos' },
        { k: 'PENDIENTE', lbl: 'Pendientes' },
        { k: 'LEIDO', lbl: 'Leídos' },
        { k: 'PARCIAL', lbl: 'Parciales' },
        { k: 'FIRMADO', lbl: 'Firmados' },
        { k: 'ALERTAS', lbl: 'Con Alertas', warn: true },
      ];
      chipsCont.innerHTML = defs.map((d) => {
        const act = String(state.bandejaEstadoFiltro || 'TODOS').toUpperCase() === d.k;
        return `<button type="button" class="firmas-status-chip ${d.warn ? 'firmas-status-chip--warn' : ''} ${act ? 'active' : ''}" onclick="window.setFiltroEstadoBandejaFirmas('${d.k}')"><span>${escHtml(d.lbl)}</span><span class="firmas-status-chip-count tabular-nums">${counts[d.k]}</span></button>`;
      }).join('');
    }

    const pillarChip = (lbl, tone, tip) => {
      const cols = { ok: '#16A34A', warn: '#D97706', err: '#DC2626', info: '#2563EB', muted: '#CBD5E1' };
      return `<span class="firmas-row-dot" title="${escHtml(tip || lbl)}"><i style="background:${cols[tone] || cols.muted};"></i>${escHtml(lbl)}</span>`;
    };

    const soloAnalista = esRolSoloAnalistaFirmas();
    aplicarModoBandejaPorRol_();

    if (tbody) {
      const filtradas = obtenerSolicitudesFiltradasBandeja_();
      const pageItems = (typeof window.paginarYRenderizarBarra_ === 'function')
        ? window.paginarYRenderizarBarra_('firmasBandeja', filtradas, 'paginacionBandejaFirmas', () => renderBandejaFirmas())
        : filtradas;
      if (filtradas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="${soloAnalista ? 5 : 6}" style="padding:2rem;text-align:center;color:#64748b;font-size:0.84rem;">No hay solicitudes que coincidan con el filtro seleccionado.</td></tr>`;
      } else {
        tbody.innerHTML = pageItems.map((r) => {
          const est = String(r.estado || 'PENDIENTE').toUpperCase();
          const ek = r.ekyc_resumen || null;
          const mm = r.metamap_resumen || (ek && ek.metamap_resumen) || null;
          const scBand = r.score_riesgo_consolidado || (ek && ek.score_riesgo_consolidado) || null;
          const tieneAlerta = solicitudTieneAlertaFirma_(r);

          let estLbl = est;
          let bg = '#FFFBEB', col = '#92400E', bd = '#FDE68A';
          if (est === 'FIRMADO' && !tieneAlerta) { estLbl = 'FIRMADO'; bg = '#ECFDF5'; col = '#065F46'; bd = '#A7F3D0'; }
          else if (est === 'FIRMADO' && tieneAlerta) { estLbl = 'REVISIÓN'; bg = '#FFFBEB'; col = '#92400E'; bd = '#FDE68A'; }
          else if (est === 'PARCIAL') { estLbl = 'PARCIAL'; bg = '#FFF7ED'; col = '#9A3412'; bd = '#FED7AA'; }
          else if (est === 'LEIDO') { estLbl = 'LEÍDO'; bg = '#E8F1FA'; col = '#135596'; bd = '#C8DDF2'; }
          else if (est === 'ANULADO' || est === 'RECHAZADO') { estLbl = est; bg = '#FEF2F2'; col = '#9B2C2C'; bd = '#FCA5A5'; }

          const scoreHtml = (scBand && scBand.confianza_pct != null)
            ? (() => {
                const cVal = Math.max(0, Math.min(100, Number(scBand.confianza_pct)));
                const barCol = cVal >= 85 ? '#065F46' : (cVal >= 65 ? '#B45309' : '#9B2C2C');
                return `<div style="margin-top:5px;min-width:90px;" title="Score de Confianza AMMER: ${cVal}/100">
                  <div style="display:flex;justify-content:space-between;font-size:0.66rem;font-weight:700;color:#475569;margin-bottom:2px;"><span>Score</span><span class="font-mono tabular-nums" style="color:${barCol};">${cVal}/100</span></div>
                  <div style="height:4px;background:#E5DFD3;border-radius:999px;overflow:hidden;"><div style="width:${cVal}%;height:100%;background:${barCol};"></div></div>
                </div>`;
              })()
            : '';

          // Matriz de 4 pilares estilo MetaMap (DNI, Selfie, MetaMap, Firma/2FA)
          const dniTone = !ek ? 'muted' : (ek.estado_ekyc === 'APROBADO' ? 'ok' : (ek.pdf417_ok || ek.qr_ok ? 'warn' : 'err'));
          const dniTip = ek ? `eKYC: ${ek.estado_ekyc || '-'}${ek.pdf417_ok ? ' · PDF417 OK' : ''}` : 'DNI no requerido o pendiente';
          const selfieTone = !ek ? 'muted' : (ek.face_match_pct != null ? (Number(ek.face_match_pct) >= 75 ? 'ok' : (Number(ek.face_match_pct) >= 55 ? 'warn' : 'err')) : (ek.liveness_ok ? 'ok' : 'muted'));
          const selfieLbl = (ek && ek.face_match_pct != null) ? `Rostro ${ek.face_match_pct}%` : 'Selfie';
          const mmSt = mm ? String(mm.estado || '').toUpperCase() : '';
          const mmTone = !mm ? 'muted' : (mmSt === 'APROBADO' || mmSt === 'VERIFIED' ? 'ok' : (mmSt === 'RECHAZADO' || mmSt === 'ERROR_API' ? 'err' : 'info'));
          const mmLbl = mm ? (mmSt === 'APROBADO' || mmSt === 'VERIFIED' ? 'MetaMap OK' : (mm.verification_id ? 'MetaMap' : 'MetaMap Link')) : 'MetaMap';
          const segTone = est === 'FIRMADO' ? 'ok' : (r.pin_otp_verificado ? 'info' : 'muted');
          const segLbl = r.pin_otp_verificado ? '2FA OK' : (est === 'FIRMADO' ? 'Firmado' : 'Pend.');

          const pilaresHtml = [
            pillarChip('DNI', dniTone, dniTip),
            pillarChip(selfieLbl, selfieTone, ek && ek.face_match_pct != null ? `Coincidencia facial ${ek.face_match_pct}%` : 'Prueba de vida'),
            pillarChip(mmLbl, mmTone, mm ? `MetaMap: ${mmSt || 'En proceso'}` : 'Sin validación MetaMap'),
            pillarChip(segLbl, segTone, `${r.pades_resumen && r.pades_resumen.ok ? 'PAdES OK · ' : ''}${r.tsa_resumen && r.tsa_resumen.ok ? 'TSA RFC3161 OK' : 'Firma electrónica'}`),
          ].join('');

          const extraTags = [];
          if (r.es_paquete) extraTags.push(`Paquete (${r.paquete_cantidad || 2})`);
          if (r.orden_secuencial) extraTags.push(`Turno ${r.orden_firma || 1}/${r.firmantes_total || 2}`);

          const tipoDescarga = (est === 'FIRMADO' || est === 'PARCIAL') ? 'firmado' : 'original';
          const labelDescarga = est === 'FIRMADO' ? 'Descargar PDF Firmado' : (est === 'PARCIAL' ? 'Descargar PDF Parcial' : 'Descargar PDF Original');

          // Una sola fecha: firmada si existe, si no creada
          const fechaPrincipalTxt = r.firmado_en ? formatearFechaHoraAr(r.firmado_en) : formatearFechaHoraAr(r.created_at);
          const fechaPrincipalLbl = r.firmado_en ? 'Firmada' : 'Creada';
          const fechaTitle = `Creada: ${formatearFechaHoraAr(r.created_at)}${r.firmado_en ? ' · Firmada: ' + formatearFechaHoraAr(r.firmado_en) : ''}${r.ip_origen ? ' · IP ' + r.ip_origen : ''}`;

          const tdEvidenciaHtml = soloAnalista
            ? ''
            : `<td data-label="Validaciones" style="padding:0.6rem 0.65rem;">
                <div class="firmas-row-dots">${pilaresHtml}</div>
              </td>`;

          const cachedLinkRow = obtenerEnlaceCacheadoSolicitud_(r.id) || {};
          const pinCodigoRow = String(r.pin_otp_codigo || cachedLinkRow.pin_otp || '').trim();
          const idJs = escHtml(r.id);
          const esPendienteFila = est !== 'FIRMADO' && est !== 'PARCIAL' && est !== 'ANULADO' && est !== 'RECHAZADO';

          const accionPrimariaHtml = esPendienteFila
            ? `<button type="button" class="firmas-btn firmas-btn--xs btn-primary" onclick="window.copiarORenovarEnlaceFila('${idJs}')" title="Copiar enlace activo de firma">Copiar enlace</button>`
            : `<button type="button" class="firmas-btn firmas-btn--xs btn-primary" onclick="window.abrirFichaSolicitudFirma('${idJs}')" title="Abrir ficha completa de validación">Ver ficha</button>`;
          const accionSecundariaHtml = esPendienteFila
            ? `<button type="button" class="firmas-btn firmas-btn--xs v6-btn-normal" onclick="window.abrirFichaSolicitudFirma('${idJs}')" title="Abrir ficha">Ficha</button>`
            : `<button type="button" class="firmas-btn firmas-btn--xs v6-btn-normal" onclick="window.descargarPdfSolicitudFirma('${idJs}', '${tipoDescarga}')" title="${escHtml(labelDescarga)}">PDF</button>`;

          const menuItems = [];
          if (esPendienteFila) menuItems.push(`<button type="button" class="firmas-btn firmas-btn--xs v6-btn-normal" onclick="window.descargarPdfSolicitudFirma('${idJs}', '${tipoDescarga}')">PDF original</button>`);
          if (est !== 'FIRMADO' && r.telefono_whatsapp) menuItems.push(`<button type="button" class="firmas-btn firmas-btn--xs v6-btn-normal" onclick="window.notificarWhatsappSolicitud('${idJs}', 'recordatorio')">Recordar por WhatsApp</button>`);
          if (pinCodigoRow) menuItems.push(`<button type="button" class="firmas-btn firmas-btn--xs v6-btn-normal" onclick="window.copiarTextoSeguro('${escHtml(pinCodigoRow)}', 'PIN 2FA')">Copiar PIN 2FA</button>`);
          if (!esPendienteFila) menuItems.push(`<button type="button" class="firmas-btn firmas-btn--xs v6-btn-normal" onclick="window.descargarZipSolicitudFirma('${idJs}', this)">Descargar ZIP completo</button>`);
          if (r.drive_file_url) menuItems.push(`<a class="firmas-btn firmas-btn--xs v6-btn-normal" href="${escHtml(r.drive_file_url)}" target="_blank" rel="noopener">Abrir en Drive</a>`);
          if (r.geo_latitud != null && r.geo_longitud != null) menuItems.push(`<a class="firmas-btn firmas-btn--xs v6-btn-normal" href="https://maps.google.com/?q=${r.geo_latitud},${r.geo_longitud}" target="_blank" rel="noopener">Ver ubicación GPS</a>`);
          if (esAdminOAnalistaFirma()) menuItems.push(`<button type="button" class="firmas-btn firmas-btn--xs firmas-btn-danger" onclick="window.abrirModalBajaSolicitudFirma('${idJs}')">Eliminar…</button>`);
          const menuHtml = menuItems.length
            ? `<details class="firmas-row-menu" ontoggle="window.posicionarMenuFilaFirmas_(this)"><summary class="firmas-btn firmas-btn--xs v6-btn-normal" title="Más acciones" aria-label="Más acciones">⋯</summary><div class="firmas-row-menu-list">${menuItems.join('')}</div></details>`
            : '';

          return `
            <tr>
              <td data-label="Asociado / Exp." style="padding:0.6rem 0.65rem;font-size:0.82rem;">
                <div style="font-weight:800;color:#0F2744;">${escHtml(r.nombre_solicitante || '-')}</div>
                <div style="font-size:0.7rem;color:#64748B;margin-top:1px;">
                  <span class="font-mono">DNI ${escHtml(r.dni_solicitante || '-')}</span> · Exp: <strong>${escHtml(r.expediente_id || '-')}</strong>${extraTags.length ? ` · ${escHtml(extraTags.join(' · '))}` : ''}
                </div>
              </td>
              <td data-label="Documento" style="padding:0.6rem 0.65rem;font-size:0.78rem;color:#0F2744;max-width:220px;line-height:1.3;font-weight:600;">${escHtml(r.plantilla_nombre || '-')}</td>
              <td data-label="Estado" style="padding:0.6rem 0.65rem;text-align:center;">
                <span style="display:inline-flex;align-items:center;padding:2px 9px;border-radius:6px;font-family:'JetBrains Mono',monospace;font-size:0.67rem;font-weight:700;background:${bg};color:${col};border:1px solid ${bd};white-space:nowrap;">${escHtml(estLbl)}</span>
                ${scoreHtml}
              </td>
              ${tdEvidenciaHtml}
              <td data-label="Fecha (AR)" title="${escHtml(fechaTitle)}" style="padding:0.6rem 0.65rem;font-size:0.72rem;color:#475569;white-space:nowrap;line-height:1.4;">
                <div style="font-size:0.64rem;text-transform:uppercase;letter-spacing:.04em;${r.firmado_en ? 'color:#065F46;font-weight:700;' : ''}">${fechaPrincipalLbl}</div>
                <strong class="font-mono tabular-nums">${escHtml(fechaPrincipalTxt)}</strong>
              </td>
              <td class="firmas-td-actions" style="padding:0.6rem 0.65rem;">
                <div class="firmas-td-actions-inner">
                  ${accionPrimariaHtml}
                  ${accionSecundariaHtml}
                  ${menuHtml}
                </div>
              </td>
            </tr>
          `;
        }).join('');
      }
    }

    if (tbodyElim) {
      const qE = String((document.getElementById('inpFiltroFirmasEliminadas') || {}).value || '').trim().toLowerCase();
      const elimFiltradas = eliminadasAll.filter((r) => {
        if (!qE) return true;
        const br = r.baja_registro || {};
        return `${r.nombre_solicitante || ''} ${r.dni_solicitante || ''} ${r.expediente_id || ''} ${r.plantilla_nombre || ''} ${r.estado || ''} ${br.eliminado_por_nombre || ''} ${br.eliminado_por_usuario || ''} ${br.motivo || ''}`.toLowerCase().includes(qE);
      });
      const pageElim = (typeof window.paginarYRenderizarBarra_ === 'function')
        ? window.paginarYRenderizarBarra_('firmasEliminadas', elimFiltradas, 'paginacionFirmasEliminadas', () => renderBandejaFirmas())
        : elimFiltradas;
      if (elimFiltradas.length === 0) {
        tbodyElim.innerHTML = '<tr><td colspan="6" style="padding:2rem;text-align:center;color:#64748b;font-size:0.84rem;">No hay fichas eliminadas, canceladas o desestimadas.</td></tr>';
      } else {
        tbodyElim.innerHTML = pageElim.map((r) => {
          const est = String(r.estado || 'DESESTIMADO').toUpperCase();
          const br = r.baja_registro || {};
          const nomResp = br.eliminado_por_nombre || '-';
          const usrResp = br.eliminado_por_usuario ? `@${br.eliminado_por_usuario}` : '';
          const fechaBajaTxt = br.fecha_baja ? formatearFechaHoraAr(br.fecha_baja) : (br.fecha_baja_ar || formatearFechaHoraAr(r.created_at));
          const motivoTxt = br.motivo ? `<div style="font-size:0.72rem;color:#475569;margin-top:4px;max-width:220px;white-space:normal;">${escHtml(br.motivo)}</div>` : '';
          const waMask = br.telefono_validacion ? `<div style="font-size:0.7rem;color:#047857;margin-top:3px;font-weight:600;">📲 WA validado: ${escHtml(br.telefono_validacion)}</div>` : '';
          return `
            <tr class="firmas-row-elim" style="background:#fffafa;">
              <td data-label="Asociado / Exp." style="padding:0.82rem 0.78rem;font-size:0.83rem;">
                <div style="font-weight:800;color:#0f172a;">${escHtml(r.nombre_solicitante || '-')}</div>
                <div style="font-size:0.72rem;color:#64748b;margin-top:3px;"><span class="font-mono">DNI ${escHtml(r.dni_solicitante || '-')}</span> · Exp: <strong>${escHtml(r.expediente_id || '-')}</strong></div>
              </td>
              <td data-label="Documento" style="padding:0.82rem 0.78rem;font-size:0.8rem;color:#334155;max-width:240px;line-height:1.38;font-weight:600;">${escHtml(r.plantilla_nombre || '-')}</td>
              <td data-label="Estado / Motivo" style="padding:0.82rem 0.78rem;text-align:center;">
                <span style="display:inline-flex;padding:3px 10px;border-radius:9999px;font-size:0.7rem;font-weight:800;background:#fee2e2;color:#991b1b;border:1px solid #fecaca;white-space:nowrap;">${escHtml(est)}</span>
                ${motivoTxt}
              </td>
              <td data-label="Responsable" style="padding:0.82rem 0.78rem;font-size:0.79rem;color:#0f172a;">
                <div style="font-weight:800;">${escHtml(nomResp)}</div>
                ${usrResp ? `<div style="font-size:0.72rem;color:#475569;font-weight:700;">Usuario: ${escHtml(usrResp)}</div>` : ''}
                ${waMask}
              </td>
              <td data-label="Fecha y Hora" style="padding:0.82rem 0.78rem;font-size:0.76rem;color:#334155;white-space:nowrap;font-weight:700;">
                <span class="font-mono">${escHtml(fechaBajaTxt)}</span>
              </td>
              <td class="firmas-td-actions" style="padding:0.82rem 0.78rem;">
                <div class="firmas-td-actions-inner">
                  <button type="button" class="firmas-btn firmas-btn--sm" onclick="window.abrirFichaSolicitudFirma('${escHtml(r.id)}')">Ver Ficha
                  </button>
                </div>
              </td>
            </tr>
          `;
        }).join('');
      }
    }
  }

  const fichaModalState = {
    solId: null,
    tab: 'pdf',
    pdfB64: '',
    pdfZoom: 1.0,
    data: null,
    videoBlobUrl: null,
  };

  function revocarVideoLivenessBlobUrl_() {
    if (fichaModalState.videoBlobUrl) {
      try {
        URL.revokeObjectURL(fichaModalState.videoBlobUrl);
      } catch (_e) {}
      fichaModalState.videoBlobUrl = null;
    }
  }

  function extraerDriveFileId_(vidMeta) {
    if (!vidMeta || typeof vidMeta !== 'object') return '';
    if (vidMeta.drive_file_id && /^[a-zA-Z0-9_-]{10,120}$/.test(String(vidMeta.drive_file_id).trim())) {
      return String(vidMeta.drive_file_id).trim();
    }
    const candidates = [vidMeta.drive_preview_url, vidMeta.drive_url].filter(Boolean);
    for (const u of candidates) {
      const s = String(u).trim();
      const m = s.match(/\/d\/([a-zA-Z0-9_-]{10,120})/) || s.match(/[?&]id=([a-zA-Z0-9_-]{10,120})/);
      if (m && m[1]) return m[1];
    }
    return '';
  }

  function dataUriVideoABlobUrl_(dataUri, fallbackMime) {
    try {
      if (!dataUri || typeof dataUri !== 'string' || !dataUri.startsWith('data:')) return '';
      const commaIdx = dataUri.indexOf(',');
      if (commaIdx < 0) return '';
      const header = dataUri.slice(5, commaIdx);
      const mime = (header.split(';')[0] || fallbackMime || 'video/webm').trim();
      const b64 = dataUri.slice(commaIdx + 1);
      const binStr = atob(b64);
      const len = binStr.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = binStr.charCodeAt(i);
      const blob = new Blob([bytes], { type: mime });
      revocarVideoLivenessBlobUrl_();
      const objUrl = URL.createObjectURL(blob);
      fichaModalState.videoBlobUrl = objUrl;
      return objUrl;
    } catch (_e) {
      return '';
    }
  }

  function mostrarErrorVideoLiveness_(vidDomId, errMsg, driveUrlFallback) {
    const loadEl = document.getElementById(`vidLoad_${vidDomId}`);
    if (!loadEl) return;
    loadEl.style.display = 'flex';
    const linkBtn = driveUrlFallback
      ? `<a href="${escHtml(driveUrlFallback)}" target="_blank" rel="noopener" class="firmas-btn firmas-btn--xs" style="margin-top:8px;border-color:#86efac;background:#f0fdf4;color:#15803d;">▶️ Abrir video directo en Google Drive ↗</a>`
      : '';
    loadEl.innerHTML = `
      <div style="text-align:center;padding:0.9rem;color:#e2e8f0;font-size:0.78rem;line-height:1.45;">
        <div style="font-weight:800;color:#fca5a5;margin-bottom:4px;">No se pudo reproducir inline (${escHtml(errMsg || 'formato o acceso restringido')})</div>
        <div style="color:#94a3b8;font-size:0.72rem;">Podés descargarlo o abrirlo directamente en Google Drive.</div>
        ${linkBtn}
      </div>
    `;
  }

  window.mostrarErrorVideoLiveness_ = mostrarErrorVideoLiveness_;

  async function cargarVideoPruebaVidaDesdeDrive_(vidDomId, driveFileId, dlName, vidMime, driveUrlFallback) {
    const vidEl = document.getElementById(vidDomId);
    const loadEl = document.getElementById(`vidLoad_${vidDomId}`);
    const dlEl = document.getElementById(`dlVid_${vidDomId}`);
    if (!vidEl || !driveFileId) return;

    try {
      const headers = obtenerAuthHeaders();
      const resp = await fetch(`${getApiBase()}/api/drive/archivo/${encodeURIComponent(driveFileId)}`, {
        method: 'GET',
        headers,
      });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const rawBlob = await resp.blob();
      if (!rawBlob || rawBlob.size === 0) {
        throw new Error('Archivo vacío');
      }
      const typedBlob = rawBlob.type && rawBlob.type.startsWith('video/')
        ? rawBlob
        : new Blob([rawBlob], { type: vidMime || 'video/webm' });

      revocarVideoLivenessBlobUrl_();
      const objUrl = URL.createObjectURL(typedBlob);
      fichaModalState.videoBlobUrl = objUrl;

      vidEl.onerror = () => mostrarErrorVideoLiveness_(vidDomId, 'codec no soportado por el navegador', driveUrlFallback);
      vidEl.src = objUrl;
      vidEl.load();
      if (loadEl) loadEl.style.display = 'none';
      if (dlEl) {
        dlEl.href = objUrl;
        dlEl.download = dlName || 'prueba_vida.webm';
        dlEl.style.display = 'inline-flex';
      }
    } catch (err) {
      mostrarErrorVideoLiveness_(vidDomId, err.message || 'acceso restringido', driveUrlFallback);
    }
  }

  function ensureModalFichaSolicitudShell() {
    let ov = document.getElementById('modalFichaSolicitudFirmaOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'modalFichaSolicitudFirmaOverlay';
      ov.style.cssText = 'position:fixed;inset:0;z-index:99997;background:rgba(15,23,42,0.6);backdrop-filter:blur(2px);display:none;align-items:center;justify-content:center;padding:1rem;';
      ov.addEventListener('click', (ev) => {
        if (ev.target === ov) {
          revocarVideoLivenessBlobUrl_();
          ov.style.display = 'none';
        }
      });
      document.body.appendChild(ov);
    }
    return ov;
  }

  function ampliarFotoFichaModal(src, titulo) {
    let vis = document.getElementById('modalZoomFotoFichaFirma');
    if (!vis) {
      vis = document.createElement('div');
      vis.id = 'modalZoomFotoFichaFirma';
      vis.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.86);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:1.25rem;';
      vis.addEventListener('click', () => { vis.style.display = 'none'; });
      document.body.appendChild(vis);
    }
    vis.innerHTML = `
      <div style="color:#ffffff;font-weight:800;font-size:0.95rem;margin-bottom:0.65rem;">${escHtml(titulo || 'Imagen de evidencia')}</div>
      <img class="firmas-signature-light-img" src="${src}" alt="${escHtml(titulo || 'Captura')}" style="max-width:92vw;max-height:80vh;border-radius:10px;box-shadow:0 20px 45px rgba(0,0,0,0.45);object-fit:contain;"/>
      <div style="color:#cbd5e1;font-size:0.76rem;margin-top:0.65rem;">Hacé clic en cualquier lugar para cerrar</div>
    `;
    vis.style.display = 'flex';
  }

  async function renderizarPdfEnFichaModal() {
    const cont = document.getElementById('fichaModalPdfPagesWrap');
    const lblZoom = document.getElementById('lblFichaModalPdfZoom');
    if (!cont) return;
    if (lblZoom) lblZoom.textContent = `${Math.round((fichaModalState.pdfZoom || 1) * 100)}%`;

    if (!fichaModalState.pdfB64) {
      cont.innerHTML = '<div style="padding:2rem;text-align:center;color:#475569;font-size:0.84rem;">No se encontró PDF disponible para previsualizar en esta solicitud.</div>';
      return;
    }

    cont.innerHTML = '<div style="padding:1.5rem;text-align:center;color:#475569;font-size:0.84rem;">Renderizando páginas del documento PDF...</div>';
    try {
      const pdfDoc = await cargarDocumentoPdfJs(base64ToUint8Array(fichaModalState.pdfB64));
      cont.innerHTML = '';
      const scale = 1.2 * Math.max(0.5, Math.min(2.4, Number(fichaModalState.pdfZoom || 1.0)));
      const dpr = Math.min(global.devicePixelRatio || 1, 2);

      for (let i = 1; i <= pdfDoc.numPages; i++) {
        const page = await pdfDoc.getPage(i);
        const vpCss = page.getViewport({ scale });
        const vpRender = page.getViewport({ scale: scale * dpr });

        const wrap = document.createElement('div');
        wrap.style.cssText = 'margin:0 auto 1rem auto;width:fit-content;background:#ffffff;border-radius:8px;box-shadow:0 3px 12px rgba(15,23,42,0.18);overflow:hidden;';

        const tag = document.createElement('div');
        tag.style.cssText = 'background:#f1f5f9;color:#475569;font-size:0.7rem;font-weight:700;padding:3px 10px;border-bottom:1px solid #cbd5e1;';
        tag.textContent = `Página ${i} de ${pdfDoc.numPages}`;
        wrap.appendChild(tag);

        const canvas = document.createElement('canvas');
        canvas.width = Math.round(vpRender.width);
        canvas.height = Math.round(vpRender.height);
        canvas.style.width = `${Math.round(vpCss.width)}px`;
        canvas.style.height = `${Math.round(vpCss.height)}px`;
        canvas.style.display = 'block';
        wrap.appendChild(canvas);
        cont.appendChild(wrap);

        await page.render({ canvasContext: canvas.getContext('2d'), viewport: vpRender }).promise;
      }
    } catch (err) {
      cont.innerHTML = `<div style="padding:1.5rem;text-align:center;color:#b91c1c;font-size:0.84rem;">No se pudo previsualizar el PDF (${escHtml(err.message)}). Podés descargarlo desde el botón superior.</div>`;
    }
  }

  function zoomFichaPdfModal(delta) {
    const cur = Number(fichaModalState.pdfZoom || 1.0);
    fichaModalState.pdfZoom = Math.max(0.5, Math.min(2.2, Number((cur + Number(delta || 0)).toFixed(2))));
    renderizarPdfEnFichaModal();
  }

  function cambiarSeccionFichaMM(key) {
    ['resumen', 'documento', 'biometria', 'ubicacion', 'firma', 'auditoria'].forEach((k) => {
      const btn = document.getElementById('btnFichaSec_' + k);
      const pnl = document.getElementById('pnlFichaSec_' + k);
      const act = k === key;
      if (btn) btn.classList.toggle('active', act);
      if (pnl) pnl.style.display = act ? 'flex' : 'none';
    });
    fichaModalState.tab = key === 'firma' ? 'pdf' : key;
    if (key === 'firma') {
      const wrap = document.getElementById('fichaModalPdfPagesWrap');
      if (wrap && !wrap.querySelector('canvas')) renderizarPdfEnFichaModal();
    }
  }
  window.cambiarSeccionFichaMM = cambiarSeccionFichaMM;

  function cambiarTabFichaSolicitudModal(tabKey) {
    if (document.getElementById('pnlFichaSec_resumen')) {
      const map = { pdf: 'firma', evidencias: 'documento', tecnico: 'auditoria', review: 'auditoria', ekyc: 'resumen', evidencia: 'firma', eventos: 'auditoria' };
      cambiarSeccionFichaMM(map[tabKey] || 'resumen');
      return;
    }
    fichaModalState.tab = tabKey || 'pdf';
    ['pdf', 'evidencias', 'tecnico', 'review', 'ekyc', 'evidencia', 'eventos'].forEach((k) => {
      const btn = document.getElementById('btnFichaModalTab_' + k);
      const pnl = document.getElementById('pnlFichaModalTab_' + k);
      const act = k === fichaModalState.tab;
      if (btn) {
        btn.classList.toggle('btn-primary', act);
        btn.classList.toggle('firmas-btn-navy', act);
        btn.classList.toggle('v6-btn-normal', !act);
      }
      if (pnl) pnl.style.display = act ? 'block' : 'none';
    });
    if (fichaModalState.tab === 'pdf' || fichaModalState.tab === 'review') {
      const wrap = document.getElementById('fichaModalPdfPagesWrap');
      if (wrap && !wrap.querySelector('canvas')) {
        renderizarPdfEnFichaModal();
      }
    }
  }

  let _reviewImgZoom = 1;
  let _reviewImgRot = 0;

  window.seleccionarEvidenciaReviewMode = function seleccionarEvidenciaReviewMode(srcData, titulo) {
    const img = document.getElementById('reviewSplitImg');
    const lbl = document.getElementById('reviewSplitImgTitle');
    if (img) {
      img.src = srcData || '';
      _reviewImgZoom = 1;
      _reviewImgRot = 0;
      img.style.transform = 'scale(1) rotate(0deg)';
    }
    if (lbl) lbl.textContent = titulo || 'Evidencia visual';
  };

  window.alternarModoFotoDniFirmas = function alternarModoFotoDniFirmas(btn, modo) {
    if (!btn) return;
    const card = btn.closest('[data-firmas-foto-card]');
    if (!card) return;
    const img = card.querySelector('img[data-firmas-foto-img]');
    const zoomBtn = card.querySelector('button[data-firmas-zoom-btn]');
    const srcOrig = card.getAttribute('data-src-orig') || '';
    const srcEnh = card.getAttribute('data-src-enh') || '';
    const usarEnh = modo === 'mejorada' && Boolean(srcEnh);
    const nextSrc = usarEnh ? srcEnh : srcOrig;
    const nextTitle = usarEnh ? '🖼️ Foto Aislada del DNI (✨ Iluminación Mejorada)' : '🖼️ Foto Aislada del DNI (Original)';
    if (img && nextSrc) {
      img.src = nextSrc;
      img.setAttribute('data-ampliar-foto', nextSrc);
      img.setAttribute('data-ampliar-titulo', nextTitle);
    }
    if (zoomBtn && nextSrc) {
      zoomBtn.setAttribute('data-ampliar-foto', nextSrc);
      zoomBtn.setAttribute('data-ampliar-titulo', nextTitle);
    }
    card.querySelectorAll('button[data-firmas-foto-mode]').forEach((b) => {
      const m = b.getAttribute('data-firmas-foto-mode');
      const active = (usarEnh && m === 'mejorada') || (!usarEnh && m === 'original');
      b.style.background = active ? '#0f2744' : '#f1f5f9';
      b.style.color = active ? '#ffffff' : '#334155';
      b.style.borderColor = active ? '#0f2744' : '#cbd5e1';
    });
  };

  window.alternarModoFirmaDniFirmas = function alternarModoFirmaDniFirmas(btn, modo) {
    if (!btn) return;
    const card = btn.closest('[data-firmas-firma-card]');
    if (!card) return;
    const img = card.querySelector('img[data-firmas-firma-img]');
    const zoomBtn = card.querySelector('button[data-firmas-zoom-btn]');
    const srcOrig = card.getAttribute('data-src-orig') || '';
    const srcAisl = card.getAttribute('data-src-aislada') || '';
    const usarOrig = (modo === 'original' && Boolean(srcOrig)) || !srcAisl;
    const nextSrc = usarOrig ? srcOrig : srcAisl;
    const nextTitle = usarOrig ? '✒️ Firma del DNI (📷 Modo Original)' : '✒️ Firma del DNI (✒️ Modo Firma Aislada)';
    if (img && nextSrc) {
      img.src = nextSrc;
      img.setAttribute('data-ampliar-foto', nextSrc);
      img.setAttribute('data-ampliar-titulo', nextTitle);
    }
    if (zoomBtn && nextSrc) {
      zoomBtn.setAttribute('data-ampliar-foto', nextSrc);
      zoomBtn.setAttribute('data-ampliar-titulo', nextTitle);
    }
    card.querySelectorAll('button[data-firmas-firma-mode]').forEach((b) => {
      const m = b.getAttribute('data-firmas-firma-mode');
      const active = (usarOrig && m === 'original') || (!usarOrig && m === 'aislada');
      b.style.background = active ? '#0f2744' : '#f1f5f9';
      b.style.color = active ? '#ffffff' : '#334155';
      b.style.borderColor = active ? '#0f2744' : '#cbd5e1';
    });
  };

  window.ajustarEvidenciaReviewMode = function ajustarEvidenciaReviewMode(dz, drot, reset) {
    const img = document.getElementById('reviewSplitImg');
    if (!img) return;
    if (reset) {
      _reviewImgZoom = 1;
      _reviewImgRot = 0;
    } else {
      _reviewImgZoom = Math.max(0.75, Math.min(3.0, Number((_reviewImgZoom + (dz || 0)).toFixed(2))));
      _reviewImgRot = (_reviewImgRot + (drot || 0)) % 360;
    }
    img.style.transform = `scale(${_reviewImgZoom}) rotate(${_reviewImgRot}deg)`;
  };

  window.actualizarEstadoNotaAuditoriaFirma = function actualizarEstadoNotaAuditoriaFirma(el) {
    const n = String((el && el.value) || '').trim().length;
    const ok = n >= 5;
    const box = el && el.closest ? el.closest('.firmas-review-audit-note') : document;
    (box || document).querySelectorAll('[data-nota-accion]').forEach((b) => { b.disabled = !ok; });
    const c = document.getElementById('lblNotaAuditoriaContador');
    if (c) c.textContent = ok ? '(OK)' : `(${n}/5 mín.)`;
  };

  window.enviarDecisionRevisionManualFirma = async function enviarDecisionRevisionManualFirma(solId, decision) {
    const txtEl = document.getElementById('txtReviewNotaObligatoria');
    const nota = String((txtEl && txtEl.value) || '').trim();
    if (nota.length < 5) {
      notify('Debés ingresar una nota de auditoría obligatoria (mínimo 5 caracteres) para registrar la decisión.', 'warning');
      if (txtEl) txtEl.focus();
      return;
    }
    if (decision === 'RECHAZAR' && !confirm('¿Confirmás RECHAZAR y anular esta solicitud con la nota ingresada?')) {
      return;
    }
    try {
      const usr = (typeof getSession === 'function' && getSession()) || {};
      const res = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/revision-manual`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          nota,
          analistaUsuario: usr.usuario || usr.username || '',
          analistaNombre: usr.nombre || usr.usuario || 'Analista',
        }),
      });
      notify(`Decisión "${decision}" registrada en el Audit Trail.`, 'success');
      await abrirFichaSolicitudFirma(solId);
      if (typeof cargarBandejaFirmas === 'function') cargarBandejaFirmas();
      return res;
    } catch (e) {
      notify('Error al registrar revisión manual: ' + (e.message || e), 'error');
    }
  };

  async function abrirFichaSolicitudFirma(solId) {
    const ov = ensureModalFichaSolicitudShell();
    const soloAnalista = esRolSoloAnalistaFirmas();
    fichaModalState.solId = solId;
    fichaModalState.tab = soloAnalista ? 'review' : 'pdf';
    fichaModalState.pdfB64 = '';
    fichaModalState.pdfZoom = 1.0;

    ov.innerHTML = `
      <div class="firmas-ficha-dialog" style="max-width:1080px;">
        <div class="firmas-ficha-header" style="align-items:center;">
          <div style="font-weight:800;font-size:1rem;">Cargando Ficha Completa de Firma y Evidencia...</div>
          <button type="button" class="wiki-btn-close" style="width:32px;height:32px;font-size:0.95rem;" onclick="document.getElementById('modalFichaSolicitudFirmaOverlay').style.display='none'">×</button>
        </div>
        <div style="padding:2.5rem;text-align:center;color:#475569;font-size:0.9rem;">Recuperando PDF, capturas biométricas, validaciones e historial forense...</div>
      </div>
    `;
    ov.style.display = 'flex';

    const filaLocal = state.solicitudesFirma.find((x) => String(x.id) === String(solId)) || {};
    const estLocal = String(filaLocal.estado || 'PENDIENTE').toUpperCase();
    const tipoPdfPref = (estLocal === 'FIRMADO' || estLocal === 'PARCIAL') ? 'firmado' : 'original';

    let fichaRes = null;
    let pdfRes = null;
    try {
      const [rF, rP] = await Promise.allSettled([
        apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/ficha`, { method: 'GET' }),
        apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/pdf?tipo=${tipoPdfPref}`, { method: 'GET' }),
      ]);
      if (rF.status === 'fulfilled' && rF.value && rF.value.ok) {
        fichaRes = rF.value;
      } else {
        // Fallback si el endpoint /ficha aún está desplegándose: armar desde listado + eventos
        let evsFallback = [];
        try {
          const evR = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/eventos`, { method: 'GET' });
          evsFallback = evR.eventos || [];
        } catch (_e2) {}
        fichaRes = { ok: true, solicitud: filaLocal, ekyc: filaLocal.ekyc_resumen || null, imagenes: {}, eventos: evsFallback };
      }
      if (rP.status === 'fulfilled' && rP.value && rP.value.pdfBase64) {
        pdfRes = rP.value;
      }
    } catch (err) {
      ov.innerHTML = `
        <div style="background:#ffffff;border-radius:16px;max-width:520px;width:94vw;padding:1.5rem;text-align:center;box-shadow:0 20px 50px rgba(15,23,42,0.3);">
          <div style="font-weight:800;color:#b91c1c;margin-bottom:0.5rem;">Error cargando Ficha</div>
          <div style="font-size:0.84rem;color:#475569;margin-bottom:1rem;">${escHtml(err.message)}</div>
          <button type="button" class="firmas-btn" onclick="document.getElementById('modalFichaSolicitudFirmaOverlay').style.display='none'">Cerrar</button>
        </div>
      `;
      return;
    }

    const r = fichaRes.solicitud || filaLocal;
    const ek = fichaRes.ekyc || r.ekyc_resumen || {};
    const imgs = fichaRes.imagenes || {};
    const evs = Array.isArray(fichaRes.eventos) ? fichaRes.eventos : [];
    fichaModalState.data = fichaRes;
    fichaModalState.pdfB64 = pdfRes ? pdfRes.pdfBase64 : '';

    const est = String(r.estado || 'PENDIENTE').toUpperCase();
    let bg = '#fef3c7', col = '#92400e';
    if (est === 'FIRMADO') { bg = '#dcfce7'; col = '#166534'; }
    else if (est === 'PARCIAL') { bg = '#ffedd5'; col = '#9a3412'; }
    else if (est === 'LEIDO') { bg = '#dbeafe'; col = '#1e40af'; }
    else if (est === 'ANULADO') { bg = '#fee2e2'; col = '#b91c1c'; }

    const tipoDescarga = (est === 'FIRMADO' || est === 'PARCIAL') ? 'firmado' : 'original';
    const labelDescarga = est === 'FIRMADO' ? 'Descargar PDF Firmado' : (est === 'PARCIAL' ? 'Descargar PDF Parcial' : 'Descargar PDF Original');
    const verifyUrl = `verificar.html?id=${encodeURIComponent(r.id)}&h=${encodeURIComponent((r.hash_sha256_original || '').slice(0, 16))}`;

    const vidMetaTop = (ek && ek.video_prueba_vida) || {};
    const driveCarpetaUrl = r.drive_carpeta_url || vidMetaTop.carpeta_url || '';
    const tieneEvidenciasParaDrive = Boolean(
      (vidMetaTop && vidMetaTop.presente)
      || imgs.dni_frente_b64 || imgs.dni_dorso_b64 || imgs.selfie_b64 || imgs.selfie_video_b64 || imgs.firma_png_b64
      || est === 'FIRMADO'
    );
    const driveBtn = r.drive_file_url
      ? `<a href="${escHtml(r.drive_file_url)}" target="_blank" rel="noopener" class="firmas-btn firmas-btn--sm" style="border-color:#86efac;background:#f0fdf4;color:#15803d;">Abrir PDF Drive</a>`
      : (est === 'FIRMADO'
        ? `<button type="button" class="firmas-btn firmas-btn--sm firmas-btn-soft-blue" onclick="window.respaldarSolicitudEnDrive('${escHtml(r.id)}').then(()=>window.abrirFichaSolicitudFirma('${escHtml(r.id)}'))">Respaldar Drive</button>`
        : '');
    const driveCarpetaBtn = driveCarpetaUrl
      ? `<a href="${escHtml(driveCarpetaUrl)}" target="_blank" rel="noopener" title="Abrir carpeta en Google Drive con fotos, PDF, video y archivos de validación" class="firmas-btn firmas-btn--sm" style="border-color:#15803d;background:#ecfdf5;color:#065f46;font-weight:800;">Carpeta Drive</a>`
      : (tieneEvidenciasParaDrive
        ? `<button type="button" class="firmas-btn firmas-btn--sm firmas-btn-soft-blue" onclick="window.migrarVideoPruebaVidaDrive('${escHtml(r.id)}').then(()=>window.abrirFichaSolicitudFirma('${escHtml(r.id)}'))" title="Subir / migrar fotos, PDF y video de prueba de vida a su carpeta en Google Drive" style="font-weight:800;">Enviar a Carpeta Drive</button>`
        : '');
    const tsrBtn = r.tiene_tsr
      ? `<button type="button" class="firmas-btn firmas-btn--sm firmas-btn-indigo" onclick="window.descargarTsrSolicitudFirma('${escHtml(r.id)}')">Sello Hora (.tsr)</button>`
      : '';
    const recordarWaBtn = (r.telefono_whatsapp && !esSolicitudEnBaja(r) && est !== 'FIRMADO')
      ? `<button type="button" class="firmas-btn firmas-btn--sm" onclick="window.notificarWhatsappSolicitud('${escHtml(r.id)}', 'recordatorio')" style="border-color:#86efac;background:#f0fdf4;color:#15803d;">Recordar WhatsApp</button>`
      : '';
    const renovarBtn = (est !== 'FIRMADO' && !esSolicitudEnBaja(r))
      ? `<button type="button" class="firmas-btn firmas-btn--sm" onclick="window.renovarEnlaceSolicitudFirma('${escHtml(r.id)}')" style="border-color:#fcd34d;background:#fffbeb;color:#b45309;">Renovar Enlace</button>`
      : '';
    const regenerarPdfBtn = ((est === 'FIRMADO' || est === 'PARCIAL') && esRolAdminFirmas())
      ? `<button type="button" class="firmas-btn firmas-btn--sm firmas-btn-soft-blue" onclick="window.regenerarPdfSolicitudFirma('${escHtml(r.id)}')" title="Regenerar PDF firmado con fuentes embebidas, firma normalizada y fechas en hora Argentina">Regenerar PDF</button>`
      : '';
    const cambiarModeloBtn = ((est === 'FIRMADO' || est === 'PARCIAL' || est === 'PENDIENTE' || est === 'ENVIADO') && !esSolicitudEnBaja(r) && esRolAdminFirmas())
      ? `<button type="button" class="firmas-btn firmas-btn--sm firmas-btn-indigo" onclick="window.abrirPantallaRegenerarModelo('${escHtml(r.id)}')" title="Regenerar documento con un nuevo modelo PDF y editar campos sin volver a hacer firmar">Cambiar Modelo</button>`
      : '';
    const revocarBtn = (esAdminOAnalistaFirma() && !esSolicitudEnBaja(r))
      ? `<button type="button" class="firmas-btn firmas-btn--sm firmas-btn-danger" style="margin-left:auto;font-weight:800;" onclick="window.abrirModalBajaSolicitudFirma('${escHtml(r.id)}')">Cancelar / Desestimar / Borrar</button>`
      : '';

    const renGuia = r.datos_renaper_guia || {};
    const dniExPre = (ek && ek.dni_extraido) || {};
    const ejManual = r.validacion_ejemplar_manual || null;
    const renArgs = JSON.stringify({
      solicitudId: r.id,
      nombre: r.nombre_solicitante || '-',
      dni: renGuia.dni || dniExPre.dni || r.dni_solicitante || '',
      sexo: renGuia.sexo || dniExPre.sexo || '',
      fecha_nacimiento: renGuia.fecha_nacimiento || dniExPre.fecha_nacimiento || '',
      ejemplar: renGuia.ejemplar || dniExPre.ejemplar || '',
      fecha_emision: renGuia.fecha_emision || dniExPre.fecha_emision || '',
      nro_tramite: renGuia.nro_tramite || dniExPre.nro_tramite || '',
      validacion_ejemplar_manual: ejManual,
      origen: 'firmas',
    }).replace(/"/g, '&quot;');

    // Fotos y firma
    const fotoCard = (titulo, b64, mimeDef, sinMsg) => {
      if (!b64) {
        return `
          <div style="background:#f8fafc;border:1.5px dashed #cbd5e1;border-radius:12px;padding:1rem;text-align:center;">
            <div style="font-size:0.76rem;font-weight:800;color:#334155;margin-bottom:0.35rem;">${escHtml(titulo)}</div>
            <div style="font-size:0.74rem;color:#94a3b8;padding:1.2rem 0;">${escHtml(sinMsg || 'No requerida / No capturada')}</div>
          </div>
        `;
      }
      const src = b64.startsWith('data:') ? b64 : `data:${mimeDef};base64,${b64}`;
      return `
        <div class="firmas-foto-card" style="background:var(--bg-elevated);border:1px solid var(--border-color);border-radius:12px;padding:0.75rem;display:flex;flex-direction:column;gap:0.5rem;box-shadow:0 2px 6px var(--shadow-color);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span style="font-size:0.77rem;font-weight:800;color:var(--color-primary);">${escHtml(titulo)}</span>
            <button type="button" class="firmas-btn firmas-btn--xs" data-ampliar-foto="${escHtml(src)}" data-ampliar-titulo="${escHtml(titulo)}">Ampliar</button>
          </div>
          <img class="firmas-signature-light-img" src="${src}" alt="${escHtml(titulo)}" style="width:100%;height:175px;object-fit:contain;border-radius:9px;border:1px solid #cbd5e1;cursor:pointer;" data-ampliar-foto="${escHtml(src)}" data-ampliar-titulo="${escHtml(titulo)}"/>
        </div>
      `;
    };

    const dniEx = (ek && ek.dni_extraido) || {};
    const bo = (ek && ek.boletin_oficial_er) || {};
    const cj = (ek && ek.cajajper) || {};
    const p417 = (ek && ek.pdf417) || {};
    const qrDni = (ek && ek.qr) || {};
    const codDni = (ek && ek.codigo_dni) || (p417.ok ? p417 : (qrDni.ok ? qrDni : {}));
    const codKpiTxt = codDni.ok
      ? `Válido (${codDni.tipo_codigo || 'CÓDIGO'} · ${codDni.formato || '-'}) · Ejemplar ${codDni.ejemplar || dniEx.ejemplar || '-'}`
      : 'Sin lectura automática (PDF417/QR)';
    const mmResKpi = (fichaRes && fichaRes.metamap_resumen) || r.metamap_resumen || (ek && ek.metamap_resumen) || null;
    const mmSenKpi = (mmResKpi && (mmResKpi.senales_riesgo_json || mmResKpi.senales)) || {};
    const ejManKpi = mmSenKpi.renaper_ok === true
      ? '✅ Válido (MetaMap RENAPER)'
      : (mmSenKpi.renaper_ok === false
        ? '⛔ Observado (MetaMap RENAPER)'
        : (ejManual
          ? (ejManual.valido
            ? `✅ VÁLIDO (${ejManual.analista_nombre || 'Asesor'})`
            : `⛔ NO VÁLIDO (${ejManual.analista_nombre || 'Asesor'})`)
          : 'Pendiente (MetaMap)'));
    const ejManBg = mmSenKpi.renaper_ok === true
      ? '#dcfce7'
      : (mmSenKpi.renaper_ok === false
        ? '#fef2f2'
        : (ejManual ? (ejManual.valido ? '#dcfce7' : '#fef2f2') : '#fffbeb'));
    const ejManCol = mmSenKpi.renaper_ok === true
      ? '#166534'
      : (mmSenKpi.renaper_ok === false
        ? '#b91c1c'
        : (ejManual ? (ejManual.valido ? '#166534' : '#b91c1c') : '#92400e'));
    const tsa = r.tsa_resumen || {};
    const pades = r.pades_resumen || {};
    const gpsLink = (r.geo_latitud != null && r.geo_longitud != null)
      ? `<a href="https://maps.google.com/?q=${r.geo_latitud},${r.geo_longitud}" target="_blank" rel="noopener" style="color:#135596;font-weight:700;text-decoration:underline;">📍 ${r.geo_latitud}, ${r.geo_longitud} (Abrir en Google Maps)</a>`
      : 'No informada / Denegada';

    const kpiItem = (lbl, val, bgK, colK) => `
      <div style="background:${bgK || '#f8fafc'};border:1px solid #e2e8f0;border-radius:11px;padding:0.62rem 0.82rem;">
        <div style="font-size:0.66rem;font-weight:800;color:#64748b;text-transform:uppercase;letter-spacing:0.03em;">${escHtml(lbl)}</div>
        <div style="font-size:0.86rem;font-weight:800;color:${colK || '#0f172a'};margin-top:3px;word-break:break-word;">${escHtml(val || '-')}</div>
      </div>
    `;

    const esAdminFirmas = esRolAdminFirmas();
    const evHtml = evs.length === 0
      ? '<div style="padding:1.5rem;text-align:center;color:#64748b;font-size:0.84rem;">No hay eventos registrados aún para esta solicitud.</div>'
      : evs.map((ev) => `
        <div style="border-left:3.5px solid #135596;background:#f8fafc;border-top:1px solid #e2e8f0;border-right:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;border-radius:10px;padding:0.7rem 0.95rem;margin-bottom:0.6rem;">
          <div style="display:flex;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
            <strong style="color:#0f2744;font-size:0.83rem;">${escHtml(ev.evento || '-')}</strong>
            <span class="font-mono" style="font-size:0.72rem;color:#475569;">${escHtml(formatearFechaHoraAr(ev.created_at))}</span>
          </div>
          ${esAdminFirmas ? `<div style="font-size:0.72rem;color:#64748b;margin-top:3px;">IP: <span class="font-mono">${escHtml(ev.ip_origen || '-')}</span> · Navegador: ${escHtml((ev.user_agent || '-').slice(0, 90))}</div>` : ''}
          ${(esAdminFirmas && ev.detalle_json) ? `<details style="margin-top:0.35rem;"><summary style="cursor:pointer;font-size:0.72rem;color:#135596;font-weight:700;">Ver detalle técnico</summary><pre class="font-mono" style="margin:0.4rem 0 0;padding:0.55rem;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;font-size:0.69rem;overflow-x:auto;color:#334155;">${escHtml(JSON.stringify(ev.detalle_json, null, 2))}</pre></details>` : ''}
        </div>
      `).join('');

    const verifyTechBtn = esAdminFirmas
      ? `<a href="${verifyUrl}&modo=tecnico" target="_blank" rel="noopener" class="firmas-btn firmas-btn--sm firmas-btn-indigo">Validación Técnica (Admin)</a>`
      : '';

    const brInfo = r.baja_registro || null;
    const bajaBannerHtml = (esSolicitudEnBaja(r) && brInfo)
      ? `<div style="padding:0.72rem 1.35rem;background:#fef2f2;border-bottom:1px solid #fecaca;color:#991b1b;font-size:0.8rem;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
          <div>
            <strong>🗑️ Ficha ${escHtml(brInfo.accion || est)}:</strong>
            Por <strong>${escHtml(brInfo.eliminado_por_nombre || '-')}</strong> (@${escHtml(brInfo.eliminado_por_usuario || '-')})
            · Fecha/hora: <strong>${escHtml(brInfo.fecha_baja ? formatearFechaHoraAr(brInfo.fecha_baja) : (brInfo.fecha_baja_ar || '-'))}</strong>
            ${brInfo.motivo ? ` · Motivo: <em>${escHtml(brInfo.motivo)}</em>` : ''}
          </div>
          ${brInfo.telefono_validacion ? `<span style="font-size:0.73rem;font-weight:700;background:#ffffff;border:1px solid #fecaca;padding:2px 9px;border-radius:9999px;">Validado WA ${escHtml(brInfo.telefono_validacion)}</span>` : ''}
        </div>`
      : '';

    const cfObj = (ek && ek.cotejo_firma) || r.cotejo_firma || {};
    const cfPct = cfObj && cfObj.firma_match_pct;
    const cfMotor = cfObj.motor_usado === 'hibrido_gemini_y_local' ? 'IA + Local' : (cfObj.motor_usado === 'gemini_vision' ? 'Gemini IA' : 'Motor Local');
    const cfTxt = cfPct != null ? `${cfPct}% coincidencia · ${cfMotor}` : (cfObj && cfObj.observaciones ? 'Revisión visual' : 'No ejecutado');
    const cfBg = cfPct == null ? '#f8fafc' : (cfPct >= 62 ? '#f0fdf4' : (cfPct >= 48 ? '#fffbeb' : '#fef2f2'));
    const cfCol = cfPct == null ? '#475569' : (cfPct >= 62 ? '#166534' : (cfPct >= 48 ? '#92400e' : '#b91c1c'));

    const vvObj = (ek && ek.voz_validacion) || null;
    const reqVoz = Boolean((r.validaciones_requeridas_json || {}).selfie_voz_consentimiento || vvObj);
    let vozKpiHtml = '';
    if (reqVoz) {
      if (!vvObj) {
        vozKpiHtml = kpiItem('Voz + Frase Dinámica', 'Solicitada (pendiente)', '#fffbeb', '#92400e');
      } else {
        const pctV = vvObj.coincidencia_frase_pct;
        const okV = vvObj.audio_presente !== false && !vvObj.posible_coaccion_o_spoofing && vvObj.lipsync_coherente !== false && vvObj.codigo_dicho_ok !== false && (pctV == null || pctV >= 60);
        const txtV = vvObj.audio_presente === false
          ? 'Sin audio (revisión)'
          : (pctV != null ? `${pctV}% frase · ${vvObj.codigo_dicho_ok === false ? 'Cód. obs.' : 'Cód. OK'}` : 'Resguardada');
        vozKpiHtml = kpiItem('Voz + Frase Dinámica', txtV, okV ? '#f0fdf4' : '#fef2f2', okV ? '#166534' : '#b91c1c');
      }
    }

    const ekycKpisGridHtml = `
      <div class="firmas-ficha-kpis">
        ${kpiItem('Dictamen eKYC', (ek && ek.estado_ekyc) || 'Sin captura eKYC', (ek && ek.estado_ekyc === 'APROBADO') ? '#f0fdf4' : ((ek && ek.estado_ekyc === 'REVISION_REQUERIDA') ? '#fef2f2' : '#fffbeb'), (ek && ek.estado_ekyc === 'APROBADO') ? '#166534' : ((ek && ek.estado_ekyc === 'REVISION_REQUERIDA') ? '#b91c1c' : '#92400e'))}
        ${kpiItem('Cotejo Facial (Selfie vs DNI)', ek && ek.face_match_pct != null ? `${ek.face_match_pct}% coincidencia${ek.motor_biometria === 'biometria_local_offline' ? ' · Motor Local' : (ek.motor_biometria === 'gemini_vision' ? ' · Gemini IA' : '')}` : 'No ejecutado', '#eff6ff', '#135596')}
        ${kpiItem('Cotejo Firma (DNI vs Trazo)', cfTxt, cfBg, cfCol)}
        ${kpiItem('Prueba de Vida (Liveness)', ek && ek.liveness_ok === true ? 'Aprobada' : (ek && ek.liveness_ok === false ? 'Observada' : 'No ejecutada'))}
        ${vozKpiHtml}
        ${kpiItem('Código DNI (PDF417 / QR)', codKpiTxt)}
        ${kpiItem('Validación RENAPER', ejManKpi, ejManBg, ejManCol)}
        ${kpiItem('Boletín Oficial Entre Ríos', bo.consultado ? (bo.tiene_alerta_critica ? `⚠️ ${bo.total_resultados || 0} alerta(s)` : `Limpio (${bo.total_resultados || 0} menc.)`) : 'No consultado', bo.tiene_alerta_critica ? '#fef2f2' : '#f0fdf4', bo.tiene_alerta_critica ? '#b91c1c' : '#166534')}
        ${kpiItem('CajaJPER Entre Ríos', cj.consultado ? `${cj.cantidad_expedientes || 0} expediente(s)` : 'No consultado')}
      </div>
    `;

    const scoreRiesgoHtml = (() => {
      const sc = r.score_riesgo_consolidado || (ek && ek.score_riesgo_consolidado) || null;
      if (!sc || sc.confianza_pct == null) return '';
      const conf = Number(sc.confianza_pct);
      const nivel = String(sc.nivel_riesgo || 'BAJO').toUpperCase();
      const scBg = nivel === 'BAJO' ? '#f0fdf4' : (nivel === 'MEDIO' ? '#fffbeb' : '#fef2f2');
      const scBorder = nivel === 'BAJO' ? '#86efac' : (nivel === 'MEDIO' ? '#fde68a' : '#fecaca');
      const scCol = nivel === 'BAJO' ? '#166534' : (nivel === 'MEDIO' ? '#92400e' : '#b91c1c');
      const dup = (ek && ek.duplicado_facial_1n) || sc.duplicado_facial_1n || {};
      const red = sc.riesgo_red || (ek && ek.riesgo_red) || {};
      const facs = Array.isArray(sc.factores) ? sc.factores : [];
      return `
        <div style="margin-bottom:0.85rem;background:${scBg};border:1.5px solid ${scBorder};border-radius:12px;padding:0.8rem 1rem;color:${scCol};">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.45rem;">
            <div style="font-size:0.84rem;font-weight:800;">🛡️ Score de Confianza AMMER (Estilo MetaMap/Didit): ${conf}/100 · Riesgo ${escHtml(nivel)}</div>
            <div style="display:flex;gap:0.4rem;flex-wrap:wrap;font-size:0.71rem;font-weight:700;">
              ${dup.duplicado_detectado ? `<span style="background:#fee2e2;border:1px solid #fca5a5;color:#991b1b;padding:2px 8px;border-radius:999px;">Rostro duplicado 1:N</span>` : (dup.ejecutado ? `<span style="background:#ffffff;border:1px solid ${scBorder};padding:2px 8px;border-radius:999px;">✅ 1:N sin duplicados (${dup.total_comparados || 0})</span>` : '')}
              ${(red.posible_vpn_proxy || red.ua_automatizado) ? `<span style="background:#fef3c7;border:1px solid #fcd34d;color:#92400e;padding:2px 8px;border-radius:999px;">Alerta IP/VPN</span>` : (red.ip ? `<span style="background:#ffffff;border:1px solid ${scBorder};padding:2px 8px;border-radius:999px;">Red OK (${escHtml(red.ip)})</span>` : '')}
            </div>
          </div>
          ${facs.length ? `
            <div style="display:flex;flex-wrap:wrap;gap:0.35rem;font-size:0.73rem;">
              ${facs.map((f) => {
                const fTone = f.estado === 'CRITICO' ? 'is-critico' : (f.estado === 'ALERTA' ? 'is-alerta' : 'is-ok');
                const fIco = f.estado === 'CRITICO' ? '⛔' : (f.estado === 'ALERTA' ? '⚠️' : '✅');
                return `<span class="firmas-score-factor-pill ${fTone}">${fIco} ${escHtml(f.detalle || f.clave)}</span>`;
              }).join('')}
            </div>
          ` : ''}
        </div>
      `;
    })();

    const valsR = r.validaciones_requeridas_json || {};
    const modularBannerHtml = (valsR.requiere_pdf === false || valsR.firma_olografa === false)
      ? `<div style="margin-bottom:0.85rem;background:#eff6ff;border:1px solid #bfdbfe;border-radius:11px;padding:0.6rem 0.9rem;font-size:0.77rem;color:#1e3a8a;display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;">
          <strong>Trámite modular:</strong>
          ${valsR.requiere_pdf === false ? '<span style="background:#ffffff;border:1px solid #bfdbfe;padding:2px 8px;border-radius:999px;font-weight:700;">Constancia generada sin PDF previo</span>' : ''}
          ${valsR.firma_olografa === false ? '<span style="background:#ffffff;border:1px solid #bfdbfe;padding:2px 8px;border-radius:999px;font-weight:700;">Validación sin firma ológrafa requerida</span>' : ''}
          ${valsR.declaracion_uif === false ? '<span style="background:#ffffff;border:1px solid #bfdbfe;padding:2px 8px;border-radius:999px;font-weight:700;">Sin DDJJ UIF</span>' : ''}
        </div>`
      : '';

    let vozBoxHtml = '';
    if (vvObj) {
      const pctV = vvObj.coincidencia_frase_pct;
      const lsTxt = vvObj.lipsync_coherente === true ? '✅ Coherente' : (vvObj.lipsync_coherente === false ? '⛔ Desincronizado' : '—');
      const codTxtV = vvObj.codigo_dicho_ok === true ? '✅ Verificado' : (vvObj.codigo_dicho_ok === false ? '⛔ No coincide' : '—');
      const spoTxt = vvObj.posible_coaccion_o_spoofing ? '⛔ Alerta coacción / playback' : '✅ Sin señales';
      vozBoxHtml = `
        <div class="firmas-section-box" style="margin-bottom:0.85rem;background:#f0fdf4;border-color:#86efac;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.45rem;">
            <strong style="font-size:0.83rem;color:#065f46;">Validación Extra por Voz + Sincronización Labial (Lip-Sync)</strong>
            ${pctV != null ? `<span style="font-size:0.72rem;font-weight:800;padding:2px 9px;border-radius:999px;background:#ffffff;border:1px solid #86efac;color:${pctV >= 65 ? '#166534' : '#b91c1c'};">Coincidencia: ${pctV}%</span>` : ''}
          </div>
          <div style="font-size:0.77rem;color:#1e293b;display:flex;flex-direction:column;gap:0.35rem;">
            ${vvObj.frase_esperada ? `<div><strong>Frase esperada:</strong> <em>"${escHtml(vvObj.frase_esperada)}"</em></div>` : ''}
            <div><strong>Transcripción detectada:</strong> ${vvObj.transcripcion ? `"${escHtml(vvObj.transcripcion)}"` : '<span style="color:#64748b;">(No transcripta / sin audio)</span>'}</div>
            <div style="display:flex;gap:0.8rem;flex-wrap:wrap;font-size:0.75rem;margin-top:2px;">
              <span><strong>Código DNI:</strong> ${codTxtV}</span>
              <span><strong>Lip-Sync:</strong> ${lsTxt}</span>
              <span><strong>Integridad audio:</strong> ${spoTxt}</span>
            </div>
            ${vvObj.observaciones ? `<div style="font-size:0.74rem;color:#475569;"><strong>Obs.:</strong> ${escHtml(vvObj.observaciones)}</div>` : ''}
          </div>
        </div>
      `;
    }

    const hayObsBio = Boolean((ek && ek.observaciones_biometria) || cfObj.observaciones || (ek && Array.isArray(ek.alertas) && ek.alertas.length));
    const obsBiometriaHtml = hayObsBio
      ? `<div class="firmas-section-box" style="margin-bottom:0.85rem;font-size:0.78rem;color:#334155;">
          ${(ek && ek.observaciones_biometria) ? `<div><strong>Detalle biométrico facial:</strong> ${escHtml(ek.observaciones_biometria)}</div>` : ''}
          ${cfObj.observaciones ? `<div style="margin-top:4px;"><strong>Análisis biométrico de firma:</strong> ${escHtml(cfObj.observaciones)}</div>` : ''}
          ${(ek && Array.isArray(ek.alertas) && ek.alertas.length) ? `<div style="margin-top:4px;color:#b45309;"><strong>Alertas eKYC:</strong> ${ek.alertas.map(a => escHtml(a)).join(' · ')}</div>` : ''}
        </div>`
      : '';

    const renaperBoxHtml = ejManual
      ? `<div style="background:${ejManBg};border:1px solid ${ejManual.valido ? '#86efac' : '#fecaca'};border-radius:12px;padding:0.75rem 0.95rem;margin-bottom:0.85rem;font-size:0.79rem;color:${ejManCol};display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
          <div>
            <strong>${ejManual.valido ? '✅ Ejemplar validado manualmente contra RENAPER' : '⛔ Ejemplar marcado NO VÁLIDO contra RENAPER'}</strong><br/>
            <span>DNI: Ejemplar <strong>${escHtml(ejManual.ejemplar_dni || dniEx.ejemplar || '-')}</strong> · Emisión <strong>${escHtml(ejManual.fecha_emision_dni || dniEx.fecha_emision || '-')}</strong></span>
            ${(ejManual.ejemplar_renaper || ejManual.fecha_emision_renaper) ? ` · <span>RENAPER: Ejemplar <strong>${escHtml(ejManual.ejemplar_renaper || '-')}</strong> · Emisión <strong>${escHtml(ejManual.fecha_emision_renaper || '-')}</strong></span>` : ''}
            ${ejManual.observaciones ? `<div style="margin-top:2px;">Obs.: <em>${escHtml(ejManual.observaciones)}</em></div>` : ''}
          </div>
          <button type="button" class="firmas-btn firmas-btn--sm firmas-btn-soft-blue" onclick="window.abrirAsistenteRenaperMiEjemplar(${renArgs})">Editar comparación</button>
        </div>`
      : '';

    const ladosDniEx = dniEx.lados_detectados || (ek && ek.lados_dni_detectados) || null;
    const recorteFotoDni = (ek && ek.recorte_foto_dni_b64) || r.recorte_foto_dni_b64 || '';
    const recorteFotoDniEnh = (ek && ek.recorte_foto_dni_mejorada_b64) || r.recorte_foto_dni_mejorada_b64 || '';
    const recorteFotoMeta = (ek && ek.recorte_foto_meta) || r.recorte_foto_meta || {};
    const recorteFirmaDni = cfObj.recorte_firma_dni_b64 || (ek && ek.recorte_firma_dni_b64) || '';
    const recorteFirmaDniOrig = cfObj.recorte_firma_dni_original_b64 || (ek && ek.recorte_firma_dni_original_b64) || '';
    const mrzChecksDni = (dniEx.mrz_checks && typeof dniEx.mrz_checks === 'object') ? dniEx.mrz_checks : {};
    const mrzChecksKeys = Object.keys(mrzChecksDni);
    const estDniUp = String(dniEx.estado_dni || '').toUpperCase();
    const estDniBadge = estDniUp
      ? `<span style="font-size:0.69rem;font-weight:800;padding:2px 9px;border-radius:9999px;background:${estDniUp === 'APROBADO' ? '#dcfce7' : (estDniUp === 'RECHAZADO' ? '#fee2e2' : '#fef3c7')};color:${estDniUp === 'APROBADO' ? '#166534' : (estDniUp === 'RECHAZADO' ? '#b91c1c' : '#92400e')};">${estDniUp === 'APROBADO' ? '✅ ' : (estDniUp === 'RECHAZADO' ? '⛔ ' : '⚠️ ')}${escHtml(estDniUp.replace(/_/g, ' '))}</span>`
      : '';
    const mrzBadgesFirmasHtml = mrzChecksKeys.length > 0
      ? `<div style="margin-top:0.55rem;padding-top:0.5rem;border-top:1px dashed #cbd5e1;display:flex;flex-wrap:wrap;align-items:center;gap:0.35rem;">
          <span style="font-size:0.71rem;font-weight:800;color:#475569;margin-right:4px;">MRZ ICAO 9303:</span>
          ${mrzChecksKeys.map((k) => {
            const v = Boolean(mrzChecksDni[k]);
            return `<span style="display:inline-flex;align-items:center;gap:3px;padding:2px 8px;border-radius:9999px;font-size:0.69rem;font-weight:700;background:${v ? '#ecfdf5' : '#fff1f2'};color:${v ? '#065f46' : '#9f1239'};border:1px solid ${v ? '#a7f3d0' : '#fecdd3'};">${v ? '✔' : '✖'} ${escHtml(k)}</span>`;
          }).join('')}
        </div>`
      : '';
    const motivosDniArr = Array.isArray(dniEx.motivos_dni) ? dniEx.motivos_dni.filter(Boolean) : [];
    const motivosDniHtml = (motivosDniArr.length && estDniUp !== 'APROBADO')
      ? `<ul style="margin:0.45rem 0 0 1.1rem;padding:0;font-size:0.73rem;color:${estDniUp === 'RECHAZADO' ? '#9f1239' : '#92400e'};">${motivosDniArr.map((m) => `<li>${escHtml(m)}</li>`).join('')}</ul>`
      : '';

    const dniExtraidoBoxHtml = (dniEx.dni || dniEx.nombre || dniEx.fecha_nacimiento || dniEx.ejemplar || dniEx.fecha_emision)
      ? `<div class="firmas-section-box" style="margin-bottom:0.85rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.65rem;">
            <strong style="font-size:0.83rem;color:#0f2744;">Datos completos extraídos del DNI (Análisis conjunto Frente + Dorso)</strong>
            <div style="display:flex;align-items:center;gap:0.35rem;flex-wrap:wrap;">
              ${estDniBadge}
              ${dniEx.discrepancia_ia_vs_reglas ? '<span style="font-size:0.69rem;font-weight:800;padding:2px 8px;border-radius:9999px;background:#7f1d1d;color:#ffffff;">Revisión manual sugerida</span>' : ''}
              ${(ladosDniEx && ladosDniEx.swap_aplicado) ? '<span style="font-size:0.69rem;font-weight:800;padding:2px 8px;border-radius:9999px;background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;">Frente/Dorso auto-ordenados</span>' : ''}
              ${dniEx.formato_dni ? `<span style="font-size:0.69rem;font-weight:800;padding:2px 9px;border-radius:9999px;background:#e0f2fe;color:#0369a1;">${escHtml(dniEx.formato_dni)}</span>` : ''}
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.6rem;font-size:0.78rem;color:#334155;">
            <div><span style="color:#64748b;font-size:0.68rem;font-weight:700;text-transform:uppercase;">Apellido y Nombre</span><div style="font-weight:800;color:#0f172a;">${escHtml(dniEx.nombre || '-')}</div></div>
            <div><span style="color:#64748b;font-size:0.68rem;font-weight:700;text-transform:uppercase;">DNI / CUIL</span><div class="font-mono" style="font-weight:800;color:#0f172a;">${escHtml(dniEx.dni || '-')}${dniEx.cuil ? ` · ${escHtml(dniEx.cuil)}` : ''}</div></div>
            <div><span style="color:#64748b;font-size:0.68rem;font-weight:700;text-transform:uppercase;">Ejemplar / Sexo</span><div style="font-weight:800;color:#0f172a;">Ejemplar ${escHtml(dniEx.ejemplar || '-')} · ${escHtml(dniEx.sexo || '-')}</div></div>
            <div><span style="color:#64748b;font-size:0.68rem;font-weight:700;text-transform:uppercase;">Fecha de Emisión</span><div class="font-mono" style="font-weight:800;color:#135596;">${escHtml(dniEx.fecha_emision || 'No detectada')}</div></div>
            <div><span style="color:#64748b;font-size:0.68rem;font-weight:700;text-transform:uppercase;">Fecha de Vencimiento</span><div class="font-mono" style="font-weight:800;color:#0f172a;">${escHtml(dniEx.fecha_vencimiento || '-')}</div></div>
            <div><span style="color:#64748b;font-size:0.68rem;font-weight:700;text-transform:uppercase;">Fecha de Nacimiento</span><div class="font-mono" style="font-weight:800;color:#0f172a;">${escHtml(dniEx.fecha_nacimiento || '-')}</div></div>
            <div><span style="color:#64748b;font-size:0.68rem;font-weight:700;text-transform:uppercase;">Trámite N° / Of. Ident.</span><div style="font-weight:700;color:#0f172a;">${escHtml(dniEx.nro_tramite || '-')}${dniEx.oficina_identificadora ? ` · Of. ${escHtml(dniEx.oficina_identificadora)}` : ''}${dniEx.nro_serie ? ` · Serie ${escHtml(dniEx.nro_serie)}` : ''}</div></div>
            <div><span style="color:#64748b;font-size:0.68rem;font-weight:700;text-transform:uppercase;">Lugar de Nacimiento / Nac.</span><div style="font-weight:700;color:#0f172a;">${escHtml(dniEx.lugar_nacimiento || '-')}${dniEx.nacionalidad ? ` (${escHtml(dniEx.nacionalidad)})` : ''}</div></div>
            <div style="grid-column:1/-1;"><span style="color:#64748b;font-size:0.68rem;font-weight:700;text-transform:uppercase;">Domicilio en DNI</span><div style="font-weight:700;color:#0f172a;">${escHtml(dniEx.domicilio || 'No detectado')}${dniEx.progenitores ? ` · Hijo/a de: ${escHtml(dniEx.progenitores)}` : ''}</div></div>
          </div>
          ${mrzBadgesFirmasHtml}
          ${motivosDniHtml}
        </div>`
      : '';

    const fotoDniDualCardHtml = (() => {
      if (!recorteFotoDni && !recorteFotoDniEnh) return '';
      const condLuz = String(recorteFotoMeta.condicion_luz || '').toLowerCase();
      const luzTxt = condLuz === 'oscura' ? ' (luz baja)' : (condLuz === 'clara' ? ' (alta luz)' : '');
      return `
        ${fotoCard('✨ Foto DNI · Mejorada' + luzTxt, recorteFotoDniEnh, 'image/jpeg', 'Mejora no disponible')}
        ${fotoCard('🖼️ Foto DNI · Original', recorteFotoDni, 'image/jpeg', 'Recorte original no disponible')}
      `;
    })();

    const firmaDniDualCardHtml = (() => {
      if (!recorteFirmaDni && !recorteFirmaDniOrig) return '';
      return `
        ${fotoCard('✒️ Firma del DNI · Original (recorte)', recorteFirmaDniOrig, 'image/jpeg', 'Recorte original no disponible')}
        ${fotoCard('✒️ Firma del DNI · Aislada', recorteFirmaDni, 'image/png', 'Firma aislada no disponible')}
      `;
    })();

    const fotosGridHtml = `
      <div style="font-size:0.83rem;font-weight:800;color:#0f2744;margin-bottom:0.6rem;">Capturas Documentales, 3 Momentos Biométricos y Cotejo de Firma (clic para ampliar)</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:0.75rem;">
        ${fotoCard('🪪 DNI Frente', imgs.dni_frente_b64, 'image/jpeg', 'Sin foto DNI frente')}
        ${fotoCard('🪪 DNI Dorso', imgs.dni_dorso_b64, 'image/jpeg', 'Sin foto DNI dorso')}
        ${fotoDniDualCardHtml}
        ${fotoCard('🤳 Selfie 1 · Mirada Frontal', imgs.selfie_b64, 'image/jpeg', 'Sin captura de selfie')}
        ${(imgs.selfie_2_b64 || imgs.selfie_desafio_b64) ? fotoCard('🤳 Selfie 2 · Sonrisa', imgs.selfie_2_b64 || imgs.selfie_desafio_b64, 'image/jpeg', '') : ''}
        ${imgs.selfie_3_b64 ? fotoCard('🤳 Selfie 3 · Giro de Cabeza', imgs.selfie_3_b64, 'image/jpeg', '') : ''}
        ${firmaDniDualCardHtml}
        ${fotoCard('✍️ Firma Ológrafa Capturada', imgs.firma_png_b64, 'image/png', 'Aún sin firma manuscrita')}
      </div>
    `;

    const videoLivenessHtml = (() => {
      const vidB64 = imgs.selfie_video_b64 || '';
      const vidMime = imgs.selfie_video_mime || 'video/webm';
      const vidMeta = (ek && ek.video_prueba_vida) || {};
      const ext = vidMime.includes('mp4') ? 'mp4' : 'webm';
      const kbTxt = vidMeta.tamano_bytes ? `${Math.round(vidMeta.tamano_bytes / 1024)} KB` : '';
      const driveFileId = extraerDriveFileId_(vidMeta);
      const migradoDrive = vidMeta.estado_migracion_drive === 'MIGRADO_A_DRIVE' && Boolean(vidMeta.drive_url || vidMeta.drive_preview_url || driveFileId);
      const destTxt = vidMeta.destino_drive === 'expediente' ? 'Carpeta del Expediente' : 'FICHAS DE IDENTIDAD (Drive)';

      if (!vidB64 && !migradoDrive) {
        return `
          <div style="margin-top:0.9rem;background:#f8fafc;border:1.5px dashed #cbd5e1;border-radius:12px;padding:0.85rem 1rem;">
            <div style="font-size:0.82rem;font-weight:800;color:#334155;margin-bottom:0.2rem;">Prueba de Vida (Video en vivo)</div>
            <div style="font-size:0.76rem;color:#64748b;">Sin video grabado adjunto (captura previa o dispositivo sin MediaRecorder).</div>
          </div>
        `;
      }

      const badgeEstado = migradoDrive
        ? `<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:999px;background:#dcfce7;color:#166534;font-size:0.69rem;font-weight:800;">☁️ Migrado a Drive (${escHtml(destTxt)}) · Copia Supabase liberada</span>`
        : `<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:999px;background:#fef3c7;color:#92400e;font-size:0.69rem;font-weight:800;">En Supabase (pendiente migrar a Drive)</span>`;

      const vidSrcRaw = vidB64 ? (vidB64.startsWith('data:') ? vidB64 : `data:${vidMime};base64,${vidB64}`) : '';
      const vidSrc = vidSrcRaw ? (dataUriVideoABlobUrl_(vidSrcRaw, vidMime) || vidSrcRaw) : '';
      const dlName = `prueba_vida_${(r.dni_solicitante || 'firmante').replace(/\W+/g, '')}.${ext}`;
      const vidDomId = `mpVidLiv_${String(r.id || '0').replace(/[^A-Za-z0-9_-]/g, '')}`;
      const puedeReproducirNativo = Boolean(vidSrc || driveFileId);
      return `
        <div style="margin-top:0.9rem;background:#f8fafc;border:1px solid ${migradoDrive ? '#86efac' : '#cbd5e1'};border-radius:13px;padding:0.95rem 1.1rem;" data-vid-dom-id="${escHtml(vidDomId)}" data-vid-drive-id="${escHtml(vidSrc ? '' : driveFileId)}" data-vid-dl-name="${escHtml(dlName)}" data-vid-mime="${escHtml(vidMime)}" data-vid-drive-url="${escHtml(vidMeta.drive_url || '')}">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.65rem;">
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong style="font-size:0.85rem;color:#0f2744;">Prueba de Vida (Video completo de validación facial)</strong>
                ${badgeEstado}
              </div>
              <div style="font-size:0.72rem;color:#475569;margin-top:3px;">
                ${escHtml(vidMime.toUpperCase())}${kbTxt ? ` · ${escHtml(kbTxt)}` : ''}${vidMeta.sha256 ? ` · SHA-256: <span class="font-mono">${escHtml(String(vidMeta.sha256).slice(0, 18))}…</span>` : ''}
              </div>
            </div>
            <div style="display:flex;gap:0.45rem;flex-wrap:wrap;align-items:center;">
              ${vidMeta.drive_url ? `<a href="${escHtml(vidMeta.drive_url)}" target="_blank" rel="noopener" class="firmas-btn firmas-btn--xs" style="border-color:#86efac;background:#f0fdf4;color:#15803d;">▶️ Ver video en Drive</a>` : ''}
              ${vidMeta.carpeta_url ? `<a href="${escHtml(vidMeta.carpeta_url)}" target="_blank" rel="noopener" class="firmas-btn firmas-btn--xs" style="border-color:#15803d;background:#ecfdf5;color:#065f46;">Carpeta Drive</a>` : ''}
              ${vidSrc
                ? `<a id="dlVid_${vidDomId}" href="${escHtml(vidSrc)}" download="${escHtml(dlName)}" class="firmas-btn firmas-btn--xs firmas-btn-navy">Descargar video</a>`
                : (driveFileId ? `<a id="dlVid_${vidDomId}" href="#" download="${escHtml(dlName)}" class="firmas-btn firmas-btn--xs firmas-btn-navy" style="display:none;">Descargar video</a>` : '')}
              ${!migradoDrive ? `<button type="button" class="firmas-btn firmas-btn--xs firmas-btn-soft-blue" onclick="window.migrarVideoPruebaVidaDrive('${escHtml(r.id)}').then(()=>window.abrirFichaSolicitudFirma('${escHtml(r.id)}'))">Migrar a Drive ahora</button>` : ''}
            </div>
          </div>
          ${puedeReproducirNativo
            ? `<div id="wrap_${vidDomId}" style="position:relative;width:100%;max-width:480px;border-radius:12px;overflow:hidden;border:1.5px solid ${migradoDrive ? '#86efac' : '#cbd5e1'};background:#020617;box-shadow:0 4px 12px rgba(15,23,42,0.12);">
                <div id="vidLoad_${vidDomId}" style="position:absolute;inset:0 0 42px 0;display:${!vidSrc ? 'flex' : 'none'};align-items:center;justify-content:center;background:rgba(2,6,23,0.88);color:#e2e8f0;font-size:0.8rem;font-weight:700;z-index:2;">Cargando video seguro desde Drive...</div>
                <video id="${vidDomId}" playsinline preload="metadata" ${vidSrc ? `src="${escHtml(vidSrc)}"` : ''} style="width:100%;height:260px;object-fit:contain;display:block;background:#020617;cursor:pointer;" onclick="window.toggleLivenessVideoPlay('${vidDomId}')" onloadedmetadata="window.syncLivenessVideoMeta('${vidDomId}')" ontimeupdate="window.syncLivenessVideoTime('${vidDomId}')" onended="window.onLivenessVideoEnded('${vidDomId}')" onerror="window.mostrarErrorVideoLiveness_ && window.mostrarErrorVideoLiveness_('${vidDomId}', 'codec no soportado por el navegador', '${escHtml(vidMeta.drive_url || '')}')"></video>
                <div style="background:#0f172a;border-top:1px solid #1e293b;padding:7px 10px;display:flex;align-items:center;gap:8px;color:#f8fafc;">
                  <button type="button" id="btnPlay_${vidDomId}" onclick="window.toggleLivenessVideoPlay('${vidDomId}')" title="Reproducir / Pausar" style="border:none;background:#135596;color:#ffffff;width:30px;height:28px;border-radius:7px;font-size:0.78rem;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">▶</button>
                  <input type="range" id="rng_${vidDomId}" min="0" max="1000" value="0" oninput="window.seekLivenessVideo('${vidDomId}', this.value)" style="flex:1;min-width:80px;accent-color:#38bdf8;cursor:pointer;height:5px;"/>
                  <span id="lblTime_${vidDomId}" style="font-size:0.71rem;color:#cbd5e1;font-variant-numeric:tabular-nums;white-space:nowrap;">00:00 / 00:00</span>
                  <button type="button" id="btnSpd_${vidDomId}" onclick="window.toggleLivenessVideoSpeed('${vidDomId}')" title="Cambiar velocidad (1x / 0.5x)" style="border:1px solid #334155;background:#1e293b;color:#e2e8f0;padding:3px 7px;border-radius:6px;font-size:0.7rem;font-weight:700;cursor:pointer;flex-shrink:0;">1x</button>
                  <button type="button" id="btnMute_${vidDomId}" onclick="window.toggleLivenessVideoMute('${vidDomId}')" title="Silenciar / Activar audio" style="border:1px solid #334155;background:#1e293b;color:#e2e8f0;padding:3px 7px;border-radius:6px;font-size:0.75rem;cursor:pointer;flex-shrink:0;">→</button>
                  <button type="button" onclick="window.fullscreenLivenessVideo('wrap_${vidDomId}')" title="Pantalla completa" style="border:1px solid #334155;background:#1e293b;color:#e2e8f0;padding:3px 7px;border-radius:6px;font-size:0.75rem;cursor:pointer;flex-shrink:0;">→</button>
                </div>
              </div>`
            : `<div style="padding:0.9rem;border-radius:10px;border:1px solid #86efac;background:#f0fdf4;color:#166534;font-size:0.78rem;">Video resguardado de forma privada en Google Drive. Usá el botón <strong>Ver video en Drive</strong> superior para abrirlo con tu sesión autorizada.</div>`}
        </div>
      `;
    })();

    const pdfPreviewToolbarHtml = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.7rem;">
        <div style="font-size:0.8rem;font-weight:700;color:#334155;">
          <strong style="color:#0f2744;">${pdfRes && pdfRes.tipo === 'firmado' ? 'PDF Firmado con Evidencia' : 'PDF Original de la Solicitud'}</strong>
        </div>
        <div style="display:inline-flex;align-items:center;gap:4px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:9px;padding:3px 6px;">
          <button type="button" class="firmas-btn firmas-btn--xs" style="width:26px;padding:0;height:25px;" onclick="window.zoomFichaPdfModal(-0.2)">−</button>
          <span id="lblFichaModalPdfZoom" style="font-size:0.75rem;font-weight:800;min-width:44px;text-align:center;">100%</span>
          <button type="button" class="firmas-btn firmas-btn--xs" style="width:26px;padding:0;height:25px;" onclick="window.zoomFichaPdfModal(0.2)">+</button>
        </div>
      </div>
      <div id="fichaModalPdfPagesWrap" style="background:#94a3b8;border:1px solid #cbd5e1;border-radius:12px;padding:0.9rem;overflow:auto;max-height:${soloAnalista ? '68vh' : '60vh'};"></div>
    `;

    const evidenciaTecnicaGridHtml = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:0.65rem;">
        ${kpiItem('Fecha Creación (AR)', formatearFechaHoraAr(r.created_at))}
        ${kpiItem('Primera Lectura (AR)', r.leido_en ? formatearFechaHoraAr(r.leido_en) : '-')}
        ${kpiItem('Fecha Firma (AR)', r.firmado_en ? formatearFechaHoraAr(r.firmado_en) : 'Pendiente')}
        ${kpiItem('IP Pública del Firmante', r.ip_origen || '-')}
        ${kpiItem('PIN / OTP (2FA)', r.pin_otp_verificado ? (r.domicilio_electronico_validado ? `Verificado · Domicilio electrónico (${r.email_pin_enmascarado || 'Email'})` : 'Verificado correctamente') : (r.pin_otp_requerido ? `Pendiente (${r.canal_pin === 'email' ? 'Email' : (r.canal_pin === 'ambos' ? 'WA + Email' : 'WhatsApp')})` : 'No requerido'))}
        ${kpiItem('Puntos de Trazo Firma', r.puntos_trazo != null ? `${r.puntos_trazo} puntos` : '-')}
        ${kpiItem('Impacto en Padrón / Ficha', (r.impacto_expediente && r.impacto_expediente.ok) ? `Impactado (${r.impacto_expediente.tipo_validacion || 'OK'})` : 'Pendiente / Sin expediente')}
        ${kpiItem('Sello Temporal TSA RFC 3161', tsa.ok ? `${tsa.authority || 'TSA'} (${tsa.timestamp_utc || 'OK'})` : 'No emitido')}
        ${kpiItem('Certificado Criptográfico PAdES (.p12)', pades.ok ? `${pades.subject_cn || 'AMMER'} (Emisor: ${pades.issuer_cn || '-'})` : 'No aplicado')}
      </div>
      <div class="firmas-section-box" style="margin-top:0.85rem;font-size:0.78rem;color:#334155;display:flex;flex-direction:column;gap:0.45rem;">
        <div><strong>Geolocalización GPS:</strong> ${gpsLink}</div>
        <div class="font-mono" style="word-break:break-all;"><strong>SHA-256 Original:</strong> ${escHtml(r.hash_sha256_original || '-')}</div>
        <div class="font-mono" style="word-break:break-all;"><strong>SHA-256 Final Firmado:</strong> ${escHtml(r.hash_sha256_firmado || '-')}</div>
        <div style="word-break:break-word;"><strong>Dispositivo / User-Agent:</strong> ${escHtml(r.user_agent || '-')}</div>
      </div>
    `;

    const reviewModeHtml = (() => {
      const revMan = r.revision_manual || null;
      const cfRev = (ek && ek.cotejo_firma) || r.cotejo_firma || {};
      const scRev = r.score_riesgo_consolidado || (ek && ek.score_riesgo_consolidado) || null;
      const evImgs = [
        { k: 'dni_f', lbl: '🪪 DNI Frente', b64: imgs.dni_frente_b64, mime: 'image/jpeg' },
        { k: 'dni_d', lbl: '🪪 DNI Dorso', b64: imgs.dni_dorso_b64, mime: 'image/jpeg' },
        { k: 'foto_dni', lbl: '🖼️ Foto DNI (Orig)', b64: recorteFotoDni, mime: 'image/jpeg' },
        { k: 'foto_dni_enh', lbl: '✨ Foto DNI (Mej)', b64: recorteFotoDniEnh, mime: 'image/jpeg' },
        { k: 'selfie', lbl: '🤳 Selfie', b64: imgs.selfie_b64, mime: 'image/jpeg' },
        { k: 'firma_dni', lbl: '✒️ Firma DNI', b64: recorteFirmaDni, mime: 'image/png' },
        { k: 'firma_trazo', lbl: '✍️ Trazo Firma', b64: imgs.firma_png_b64, mime: 'image/png' },
      ].filter((it) => Boolean(it.b64));
      const firstImg = evImgs[0] || null;
      const toSrc = (it) => !it ? '' : (String(it.b64).startsWith('data:') ? it.b64 : `data:${it.mime};base64,${it.b64}`);
      return `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:0.9rem;align-items:start;">
          <!-- IZQUIERDA: EVIDENCIA VISUAL CON ZOOM -->
          <div class="firmas-section-box" style="margin-bottom:0;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.6rem;">
              <strong id="reviewSplitImgTitle" style="font-size:0.82rem;color:#0f2744;">${firstImg ? escHtml(firstImg.lbl) : 'Sin imágenes adjuntas'}</strong>
              <div style="display:flex;gap:0.25rem;flex-wrap:wrap;">
                <button type="button" class="firmas-btn firmas-btn--xs" onclick="window.ajustarEvidenciaReviewMode(-0.25, 0, false)">-</button>
                <button type="button" class="firmas-btn firmas-btn--xs" onclick="window.ajustarEvidenciaReviewMode(0.25, 0, false)">+</button>
                <button type="button" class="firmas-btn firmas-btn--xs" onclick="window.ajustarEvidenciaReviewMode(0, 90, false)">↻ 90°</button>
                <button type="button" class="firmas-btn firmas-btn--xs" onclick="window.ajustarEvidenciaReviewMode(0, 0, true)">Reset</button>
              </div>
            </div>
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin-bottom:0.6rem;">
              ${evImgs.map((it) => `<button type="button" class="firmas-btn firmas-btn--xs firmas-btn-soft-blue" onclick="window.seleccionarEvidenciaReviewMode('${escHtml(toSrc(it))}', '${escHtml(it.lbl)}')">${escHtml(it.lbl)}</button>`).join('')}
            </div>
            <div class="firmas-signature-light-box" style="height:310px;border:1px solid #cbd5e1;border-radius:10px;overflow:auto;display:flex;align-items:center;justify-content:center;padding:0.5rem;">
              ${firstImg
                ? `<img id="reviewSplitImg" class="firmas-signature-light-img" src="${escHtml(toSrc(firstImg))}" alt="Evidencia" style="max-width:100%;max-height:100%;object-fit:contain;transition:transform 0.18s ease;transform-origin:center center;"/>`
                : '<span style="color:#64748b;font-size:0.78rem;">No hay capturas de DNI/Selfie/Firma en esta solicitud.</span>'}
            </div>
          </div>

          <!-- DERECHA: DATOS OCR + SCORE + DECISIÓN HÍBRIDA CON NOTA OBLIGATORIA -->
          <div style="display:flex;flex-direction:column;gap:0.75rem;">
            <div class="firmas-section-box" style="margin-bottom:0;font-size:0.77rem;">
              <div style="font-weight:800;color:var(--color-primary);margin-bottom:0.45rem;">Datos Declarados vs. Extraídos (OCR / PDF417)</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.35rem 0.65rem;">
                <div><strong>Titular:</strong> ${escHtml(r.nombre_solicitante || '-')}</div>
                <div><strong>DNI Esperado:</strong> ${escHtml(r.dni_solicitante || '-')}</div>
                <div><strong>Nombre DNI:</strong> ${escHtml(dniEx.nombre || '-')}</div>
                <div><strong>DNI Leído:</strong> ${escHtml(dniEx.dni || '-')}</div>
                <div><strong>Ejemplar / Trámite:</strong> ${escHtml((dniEx.ejemplar || '-') + ' / ' + (dniEx.nro_tramite || '-'))}</div>
                <div><strong>Vencimiento DNI:</strong> ${escHtml(dniEx.fecha_vencimiento || '-')}</div>
              </div>
              ${scRev && scRev.confianza_pct != null ? `<div style="margin-top:0.5rem;font-weight:800;color:${scRev.confianza_pct >= 85 ? 'var(--cuota-color)' : (scRev.confianza_pct >= 65 ? 'var(--capital-color)' : '#ef4444')};">🛡️ Score Confianza AMMER: ${scRev.confianza_pct}/100 (Riesgo ${escHtml(scRev.nivel_riesgo || '')})</div>` : ''}
            </div>

            <div class="firmas-section-box" style="margin-bottom:0;background:#f8fafc;font-size:0.76rem;color:#475569;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <span>La decisión y la Nota de Auditoría Obligatoria se registran desde la pestaña Resumen.</span>
              <button type="button" class="firmas-btn firmas-btn--xs btn-primary" onclick="window.cambiarSeccionFichaMM('resumen')">Ir a Resumen</button>
            </div>
          </div>
        </div>
      `;
    })();

    const ultimaRevisionHtml = (() => {
      const revMan = r.revision_manual || null;
      return `
            ${revMan ? `
              <div style="padding:0.65rem 0.85rem;border-radius:10px;background:#f0fdf4;border:1px solid #86efac;font-size:0.76rem;color:#166534;">
                <strong>Última revisión manual (${escHtml(revMan.decision || '-')})</strong> · Por <strong>${escHtml(revMan.analista_nombre || '-')}</strong> (${escHtml(revMan.revisado_en ? formatearFechaHoraAr(revMan.revisado_en) : '-')})<br/>
                <em>Nota: "${escHtml(revMan.nota || '')}"</em>
              </div>
            ` : ''}
      `;
    })();

    const notaAuditoriaFormHtml = `
            <div class="firmas-section-box firmas-review-audit-note" style="margin-bottom:0;border-width:2px;position:sticky;bottom:0;z-index:3;box-shadow:0 -4px 14px rgba(146,64,14,.14);background:#fffbeb;border-color:#fde68a;">
              <label for="txtReviewNotaObligatoria" style="display:block;font-size:0.9rem;font-weight:800;color:#92400e;margin-bottom:0.35rem;">Nota de Auditoría Obligatoria (Audit Trail) * <span id="lblNotaAuditoriaContador" style="font-weight:600;color:#b45309;">(0/5 mín.)</span></label>
              <textarea id="txtReviewNotaObligatoria" rows="3" oninput="window.actualizarEstadoNotaAuditoriaFirma && window.actualizarEstadoNotaAuditoriaFirma(this)" placeholder="Explicá el motivo de aprobación, pedido de reenvío o rechazo (mínimo 5 caracteres)..." style="width:100%;box-sizing:border-box;padding:0.5rem 0.65rem;border:1px solid #fcd34d;border-radius:8px;font-size:0.77rem;font-family:inherit;resize:vertical;"></textarea>
              <div style="display:flex;gap:0.45rem;flex-wrap:wrap;margin-top:0.6rem;">
                <button type="button" disabled data-nota-accion="1" style="padding:0.6rem 1.15rem;font-size:0.86rem;font-weight:800;" class="firmas-btn firmas-btn--sm firmas-btn-emerald" onclick="window.enviarDecisionRevisionManualFirma('${escHtml(r.id)}', 'APROBAR')">✅ Aprobar</button>
                <button type="button" disabled data-nota-accion="1" style="padding:0.6rem 1.15rem;font-size:0.86rem;font-weight:800;" class="firmas-btn firmas-btn--sm firmas-btn-soft-blue" onclick="window.enviarDecisionRevisionManualFirma('${escHtml(r.id)}', 'REENVIAR')">Solicitar Reenvío</button>
                <button type="button" disabled data-nota-accion="1" style="padding:0.6rem 1.15rem;font-size:0.86rem;font-weight:800;" class="firmas-btn firmas-btn--sm firmas-btn-danger" onclick="window.enviarDecisionRevisionManualFirma('${escHtml(r.id)}', 'RECHAZAR')">Rechazar</button>
              </div>
            </div>
    `;

    const notaAuditoriaPanelHtml = (() => {
      const decRev = String((r.revision_manual && r.revision_manual.decision) || '').toUpperCase();
      const cerrada = est === 'ANULADO' || decRev === 'APROBAR' || decRev === 'RECHAZAR';
      if (!cerrada) return notaAuditoriaFormHtml;
      const lbl = est === 'ANULADO' ? 'Solicitud anulada' : (decRev === 'APROBAR' ? 'Solicitud aprobada' : 'Solicitud rechazada');
      return `
        <div class="firmas-section-box" style="margin-bottom:0.5rem;background:#f1f5f9;border-color:#cbd5e1;font-size:0.8rem;font-weight:700;color:#334155;">
          🔒 ${escHtml(lbl)}: la decisión ya fue registrada en el Audit Trail.
        </div>
        <details>
          <summary style="cursor:pointer;font-size:0.76rem;font-weight:700;color:#92400e;">Registrar una nueva decisión (corrección)</summary>
          <div style="margin-top:0.5rem;">${notaAuditoriaFormHtml}</div>
        </details>`;
    })();

    const tabsHtml = soloAnalista
      ? `<div class="firmas-ficha-tabs">
          <button type="button" id="btnFichaModalTab_review" class="firmas-btn firmas-btn--sm firmas-btn-navy" onclick="window.cambiarTabFichaSolicitudModal('review')">Identidad, Fotos, Review y PDF</button>
          <button type="button" id="btnFichaModalTab_tecnico" class="firmas-btn firmas-btn--sm" onclick="window.cambiarTabFichaSolicitudModal('tecnico')">Detalle Técnico e Informático (${evs.length})</button>
        </div>`
      : `<div class="firmas-ficha-tabs">
          <button type="button" id="btnFichaModalTab_pdf" class="firmas-btn firmas-btn--sm firmas-btn-navy" onclick="window.cambiarTabFichaSolicitudModal('pdf')">Previsualización PDF</button>
          <button type="button" id="btnFichaModalTab_review" class="firmas-btn firmas-btn--sm" onclick="window.cambiarTabFichaSolicitudModal('review')">Review Mode (Dividido)</button>
          <button type="button" id="btnFichaModalTab_ekyc" class="firmas-btn firmas-btn--sm" onclick="window.cambiarTabFichaSolicitudModal('ekyc')">Identidad, Fotos y Cruces</button>
          <button type="button" id="btnFichaModalTab_evidencia" class="firmas-btn firmas-btn--sm" onclick="window.cambiarTabFichaSolicitudModal('evidencia')">Evidencia Técnica y Legal</button>
          <button type="button" id="btnFichaModalTab_eventos" class="firmas-btn firmas-btn--sm" onclick="window.cambiarTabFichaSolicitudModal('eventos')">Historial (${evs.length})</button>
        </div>`;

    const mmResFicha = fichaRes.metamap_resumen || r.metamap_resumen || (ek && ek.metamap_resumen) || null;
    const metamapBoxHtml = (() => {
      const mm = mmResFicha || {};
      const mmSen = mm.senales || {};
      const mmVid = String(mm.verification_id || '').trim();
      const mmDirectLink = String(mm.direct_link || '').trim();
      const tieneFotos = Boolean(
        (imgs && (imgs.dni_frente_b64 || imgs.dni_dorso_b64 || imgs.selfie_b64))
        || (ek && ek.capturas && (ek.capturas.dni_frente_b64 || ek.capturas.selfie_b64))
      );
      const mmStRaw = String(mm.estado || (mmVid ? 'EN_PROCESO' : (mmDirectLink ? 'ENLACE_GENERADO' : 'SIN_VALIDAR'))).toUpperCase();
      const estadoLabelMap = {
        VERIFICADO: 'Verificado',
        SIN_VALIDAR: 'Sin validar',
        NO_EJECUTADO: 'Sin validar',
        EN_PROCESO: 'En proceso',
        INICIADO: 'Iniciado',
        EN_REVISION: 'En revisión',
        OBSERVADO_API: 'Observado',
        RECHAZADO: 'Rechazado',
        EXPIRADO: 'Expirado',
        ENLACE_GENERADO: 'Enlace enviado',
        ERROR_API: 'Error de conexión',
        SIN_CREDENCIALES: 'Sin credenciales',
      };
      const mmStLabel = estadoLabelMap[mmStRaw] || mmStRaw.replace(/_/g, ' ');
      const mmChecks = Array.isArray(mm.checks_standalone) ? mm.checks_standalone : [];
      const mmListas = Array.isArray(mm.listas_validacion) ? mm.listas_validacion : [];
      const mmDisc = Array.isArray(mm.discrepancias) ? mm.discrepancias : [];
      const solIdEsc = escHtml(r.id);
      const dniEscMm = escHtml(r.dni_solicitante || '');
      const chip = (txt, tone) => {
        const isAlert = tone === 'alert';
        const isOk = tone === 'ok';
        const bg = isAlert ? '#FEF2F2' : (isOk ? '#ECFDF5' : '#FFFFFF');
        const bd = isAlert ? '#FCA5A5' : (isOk ? '#A7F3D0' : '#DDD8CE');
        const col = isAlert ? '#991B1B' : (isOk ? '#065F46' : '#0F2744');
        return `<span style="padding:2px 8px;border-radius:6px;font-family:'JetBrains Mono',monospace;font-size:0.7rem;font-weight:700;background:${bg};border:1px solid ${bd};color:${col};">${escHtml(txt)}</span>`;
      };
      const formatCheckChip = (c) => {
        const tc = String(c.tipo_check || '').toUpperCase();
        if (tc === 'COMPLY_ADVANTAGE') {
          if (!c.ok) return chip('Listas AML / PEP / Sanciones: Sin dato', 'neutral');
          return c.tiene_hits
            ? chip(`Listas AML / PEP / Sanciones: Alerta (${c.hits_count || 1} coincidencia/s)`, 'alert')
            : chip('Listas AML / PEP / Sanciones: Sin alertas', 'ok');
        }
        if (tc === 'EMAIL_RISK') {
          if (!c.ok) return chip('Riesgo de correo: Sin dato', 'neutral');
          const sc = c.riesgo_score != null ? Number(c.riesgo_score) : null;
          return chip(`Riesgo de correo: ${sc != null ? `Score ${sc}` : 'Evaluado'}`, sc != null && sc >= 70 ? 'alert' : 'ok');
        }
        if (tc === 'PHONE_RISK') {
          if (!c.ok) return chip('Riesgo de teléfono: Sin dato', 'neutral');
          const sc = c.riesgo_score != null ? Number(c.riesgo_score) : null;
          return chip(`Riesgo de teléfono: ${sc != null ? `Score ${sc}` : 'Evaluado'}`, sc != null && sc >= 70 ? 'alert' : 'ok');
        }
        return chip(`${tc}: ${c.ok ? (c.resumen || 'OK') : 'Sin dato'}`, Boolean(c.tiene_hits));
      };
      const chips = [
        chip(`Estado: ${mmStLabel}`, (mmStRaw === 'RECHAZADO' || mmStRaw === 'ERROR_API' || mmStRaw === 'EN_REVISION') ? 'alert' : (mmStRaw === 'VERIFICADO' ? 'ok' : 'neutral')),
        mm.flow_nombre ? chip(`Tipo de control: ${mm.flow_nombre}`, 'neutral') : '',
        mm.facematch_score != null ? chip(`Similitud facial MetaMap: ${mm.facematch_score}%`, Number(mm.facematch_score) < 70 ? 'alert' : 'ok') : '',
        mmSen.renaper_ok === true ? chip('RENAPER: Validado', 'ok') : (mmSen.renaper_ok === false ? chip('RENAPER: Observado', 'alert') : ''),
        mmSen.afip_ok === true ? chip('AFIP: Validado', 'ok') : (mmSen.afip_ok === false ? chip('AFIP: Observado', 'alert') : ''),
        mmSen.alteracion_detectada ? chip('Alerta: Posible alteración de DNI', 'alert') : '',
        mmSen.duplicado_facial_mm ? chip('Alerta: Rostro duplicado', 'alert') : '',
        mmSen.watchlist_hit ? chip('Alerta en listas de control (AML)', 'alert') : '',
        ...mmChecks.map(formatCheckChip),
        mm.pdf_metamap_adjuntado || mm.pdf_storage_path ? chip('PDF oficial MetaMap: Adjunto al dictamen', 'ok') : (mm.pdf_request_id ? chip('PDF oficial MetaMap: Solicitado', 'neutral') : ''),
      ].filter(Boolean).join('');

      const accionesHtml = mmVid
        ? `
          <button type="button" class="firmas-btn firmas-btn--xs btn-primary" title="Trae los últimos resultados, fotos y reporte de MetaMap y regenera el PDF de dictamen" onclick="window.sincronizarMetamapSolicitudFirma('${solIdEsc}', '${escHtml(mmVid)}')">Actualizar datos y PDF</button>
          <button type="button" class="firmas-btn firmas-btn--xs v6-btn-normal" title="Verifica antecedentes en listas internacionales (OFAC, ONU, UE, PEP, sanciones), correo y teléfono" onclick="window.ejecutarMetamapSolicitudFirma('${solIdEsc}', 'checks_standalone')">Consultar listas AML / Riesgo</button>
          <button type="button" class="firmas-btn firmas-btn--xs v6-btn-normal" title="Abre el centro de verificaciones MetaMap filtrado por el DNI de este asociado" onclick="(async()=>{if(typeof window.ensureLazyModuleReady==='function'){await window.ensureLazyModuleReady('metamapHub');}if(typeof window.abrirCentroMetamapConDni==='function'){window.abrirCentroMetamapConDni('${dniEscMm}');}})()">Abrir en Legajo Digital</button>`
        : `
          ${tieneFotos ? `<button type="button" class="firmas-btn firmas-btn--xs btn-primary" title="Envía las fotos ya capturadas en esta firma a MetaMap (RENAPER, biometría y listas)" onclick="window.ejecutarMetamapSolicitudFirma('${solIdEsc}', 'headless_capturas')">Validar DNI y selfie en MetaMap</button>` : ''}
          <button type="button" class="firmas-btn firmas-btn--xs ${tieneFotos ? 'v6-btn-normal' : 'btn-primary'}" title="Genera un enlace para que el asociado saque foto de su DNI y selfie desde el celular" onclick="window.ejecutarMetamapSolicitudFirma('${solIdEsc}', 'generar_link')">Enviar enlace de identidad</button>
          <button type="button" class="firmas-btn firmas-btn--xs v6-btn-normal" title="Verifica antecedentes en listas internacionales (OFAC, ONU, UE, PEP, sanciones), correo y teléfono" onclick="window.ejecutarMetamapSolicitudFirma('${solIdEsc}', 'checks_standalone')">Consultar listas AML / Riesgo</button>
          <button type="button" class="firmas-btn firmas-btn--xs v6-btn-normal" title="Abre el centro de verificaciones MetaMap filtrado por el DNI de este asociado" onclick="(async()=>{if(typeof window.ensureLazyModuleReady==='function'){await window.ensureLazyModuleReady('metamapHub');}if(typeof window.abrirCentroMetamapConDni==='function'){window.abrirCentroMetamapConDni('${dniEscMm}');}})()">Abrir en Legajo Digital</button>`;

      const linkBoxHtml = mmDirectLink
        ? `<div style="margin-top:0.5rem;padding:0.5rem 0.65rem;background:#FFFFFF;border:1px solid #C8DDF2;border-radius:8px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:0.74rem;">
            <span style="color:#0F2744;word-break:break-all;"><strong>Enlace de identidad listo:</strong> <code>${escHtml(mmDirectLink.slice(0, 72))}…</code></span>
            <span style="display:inline-flex;gap:6px;">
              <button type="button" class="firmas-btn firmas-btn--xs v6-btn-normal" onclick="window.copiarTextoSeguro('${escHtml(mmDirectLink)}', 'Enlace MetaMap')">Copiar enlace</button>
              ${r.telefono_whatsapp ? `<a class="firmas-btn firmas-btn--xs btn-primary" style="text-decoration:none;display:inline-flex;align-items:center;" target="_blank" rel="noopener" href="https://wa.me/${escHtml(String(r.telefono_whatsapp || '').replace(/\D+/g, ''))}?text=${encodeURIComponent('Hola ' + (r.nombre_solicitante || '') + ', completá tu validación de identidad MetaMap de Mutual Modelo aquí: ' + mmDirectLink)}">Enviar por WhatsApp</a>` : ''}
            </span>
          </div>`
        : '';

      const listasDetalleHtml = mmListas.length
        ? `<details style="margin-top:0.5rem;font-size:0.73rem;color:#334155;">
            <summary style="cursor:pointer;font-weight:700;color:#0F2744;">Ver detalle de listas y controles MetaMap (${mmListas.length})</summary>
            <div style="margin-top:6px;display:flex;flex-direction:column;gap:4px;max-height:190px;overflow:auto;padding-right:2px;">
              ${mmListas.map((it) => {
                const estL = String(it.estado || 'OK').toUpperCase();
                const isAl = estL.includes('ALERTA') || estL.includes('OBSERVAD') || estL.includes('RECHAZ');
                const isOk = estL.includes('LIMPIO') || estL.includes('APROBADO') || estL === 'OK';
                const colL = isAl ? '#991B1B' : (isOk ? '#065F46' : '#64748B');
                return `<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 7px;background:#FFFFFF;border:1px solid #E5E0D6;border-radius:6px;">
                  <span><strong style="color:#0F2744;">${escHtml(it.nombre || it.clave || 'Control')}</strong>${it.detalle ? `<br/><span style="color:#64748B;font-size:0.69rem;">${escHtml(it.detalle)}</span>` : ''}</span>
                  <span style="font-family:'JetBrains Mono',monospace;font-size:0.68rem;font-weight:700;color:${colL};white-space:nowrap;">${escHtml(estL)}</span>
                </div>`;
              }).join('')}
            </div>
          </details>`
        : '';

      const manualVidHtml = `
        <div style="margin-top:0.55rem;padding-top:0.5rem;border-top:1px dashed #DDD8CE;">
          <label for="inpManualVidFirma_${solIdEsc}" style="display:block;font-size:0.73rem;font-weight:700;color:#0F2744;margin-bottom:4px;">
            Número de verificación MetaMap
          </label>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <input type="text" id="inpManualVidFirma_${solIdEsc}" class="firmas-input firmas-input--sm" value="${escHtml(mmVid)}" placeholder="Pegá el código de verificación de MetaMap (ej. 66f1a2b3...)" style="flex:1;min-width:200px;height:32px;"/>
            <button type="button" class="firmas-btn firmas-btn--xs btn-primary" title="Vincula esta verificación, descarga fotos y listas de MetaMap y ejecuta los análisis internos faltantes (rostro, firma, DNI) regenerando el PDF" onclick="window.vincularVidManualMetamapFirma('${solIdEsc}')">Enlazar y analizar</button>
          </div>
          <div style="margin-top:4px;font-size:0.7rem;color:#64748B;">
            Al enlazarlo, traemos automáticamente las fotos, validaciones y reporte de MetaMap, ejecutamos los análisis internos de rostro, firma y DNI, y actualizamos el PDF de dictamen.
          </div>
        </div>`;

      const guiaTexto = mmVid
        ? `<div style="font-size:0.74rem;color:#475569;" class="tabular-nums"><strong>Número vinculado:</strong> <code>${escHtml(mmVid)}</code>${mm.dashboard_url ? ` · <a href="${escHtml(mm.dashboard_url)}" target="_blank" rel="noopener" style="color:#135596;font-weight:700;">Ver reporte en MetaMap ↗</a>` : ''}</div>`
        : `<div style="font-size:0.74rem;color:#64748B;">${tieneFotos
          ? 'Esta firma ya cuenta con fotos de DNI y selfie. Podés enviarlas a MetaMap para validar RENAPER y listas de control, o enlazar abajo un número de verificación existente.'
          : 'Esta firma no incluyó fotos de DNI ni selfie. Podés enviar un enlace al asociado para que valide su identidad, consultar ahora las listas AML/Riesgo o pegar abajo el número de verificación de MetaMap si ya la realizó aparte.'}</div>`;

      const mmProg = (fichaRes && fichaRes.metamap_analisis_progreso) || null;
      const mmBgPend = Boolean(fichaRes && fichaRes.metamap_analisis_bg_pendiente);
      const mmProgPct = mmBgPend ? Math.max(10, Math.min(98, Number(mmProg && mmProg.pct) || 18)) : 0;
      const mmProgTxt = mmBgPend ? String((mmProg && mmProg.paso) || 'Procesando verificación MetaMap, análisis internos y PDF...') : '';
      const mmAvisos = (!mmBgPend && mmProg && Array.isArray(mmProg.avisos)) ? mmProg.avisos : [];
      const mmErrProg = (!mmBgPend && mmProg && mmProg.error) ? String(mmProg.error) : '';

      const progressBoxHtml = `
        <div id="mmProgressBox_${solIdEsc}" style="display:${mmBgPend ? 'block' : 'none'};margin-top:0.55rem;padding:0.55rem 0.7rem;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:0.73rem;color:#1E3A8A;font-weight:700;margin-bottom:5px;">
            <span id="mmProgressText_${solIdEsc}">${escHtml(mmProgTxt || 'Conectando con MetaMap...')}</span>
            <span id="mmProgressPct_${solIdEsc}" class="font-mono tabular-nums">${mmProgPct}%</span>
          </div>
          <div style="width:100%;height:7px;background:#DBEAFE;border-radius:999px;overflow:hidden;">
            <div id="mmProgressBar_${solIdEsc}" style="width:${mmProgPct}%;height:100%;background:linear-gradient(90deg,#1D4ED8,#0EA5E9);border-radius:999px;transition:width 0.45s ease;"></div>
          </div>
        </div>`;

      const avisosProgHtml = (mmAvisos.length || mmErrProg)
        ? `<div style="margin-top:0.4rem;padding:0.45rem 0.65rem;background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;font-size:0.72rem;color:#92400E;">
            ${mmErrProg ? `<div><strong>Aviso del proceso:</strong> ${escHtml(mmErrProg)}</div>` : ''}
            ${mmAvisos.map((a) => `<div>• ${escHtml(a)}</div>`).join('')}
          </div>`
        : '';

      const mmDet = (mm && typeof mm.detalle_completo === 'object' && mm.detalle_completo) ? mm.detalle_completo : {};
      const mmMetaV = mmDet.verificacion_meta || {};
      const mmLoc = mmDet.localizacion || {};
      const mmDisp = mmDet.dispositivo || {};
      const mmDchk = mmDet.documento_checks || {};
      const mmTel = mmDet.telefono || {};
      const mmEsig = Array.isArray(mmDet.firma_electronica) ? mmDet.firma_electronica : [];

      const mmSelfieB64 = (imgs && imgs.selfie_b64) || (ek && ek.capturas && ek.capturas.selfie_b64) || '';
      const mmSelfieSrc = mmSelfieB64
        ? (String(mmSelfieB64).startsWith('data:') ? mmSelfieB64 : `data:image/jpeg;base64,${mmSelfieB64}`)
        : '';

      const bannerEstiloMetaMapHtml = (mmVid || mmStRaw === 'VERIFICADO' || mmStRaw === 'EN_REVISION' || mmStRaw === 'RECHAZADO')
        ? (() => {
            const isOkB = mmStRaw === 'VERIFICADO';
            const isWarnB = mmStRaw === 'EN_REVISION' || mmStRaw === 'OBSERVADO_API';
            const isErrB = mmStRaw === 'RECHAZADO' || mmStRaw === 'ERROR_API';
            const bBg = isOkB ? '#ECFDF5' : (isWarnB ? '#FFFBEB' : (isErrB ? '#FEF2F2' : '#F1F5F9'));
            const bBd = isOkB ? '#A7F3D0' : (isWarnB ? '#FDE68A' : (isErrB ? '#FCA5A5' : '#CBD5E1'));
            const bCol = isOkB ? '#065F46' : (isWarnB ? '#92400E' : (isErrB ? '#991B1B' : '#334155'));
            const bIcon = isOkB ? '✓' : (isWarnB ? '⚠' : (isErrB ? '✕' : '•'));
            const bSub = isOkB
              ? 'Controles aprobados'
              : (isWarnB ? 'Revisión necesaria' : (isErrB ? 'Observado / Rechazado' : mmStLabel));
            const locStr = [mmLoc.ciudad, mmLoc.region, mmLoc.pais || mmLoc.codigo_pais || mmSen.ip_pais].filter(Boolean).join(', ');
            const edadStr = mmDchk.edad ? `${mmDchk.edad} años` : '';
            const durStr = mmMetaV.tiempo_verificacion_seg != null ? `${mmMetaV.tiempo_verificacion_seg} seg` : '';
            const metaLine = [edadStr, locStr, durStr ? `Verificado en ${durStr}` : ''].filter(Boolean).join(' · ');
            return `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:0.55rem 0.7rem;background:${bBg};border:1px solid ${bBd};border-radius:8px;margin-bottom:0.55rem;">
                <div style="display:flex;align-items:center;gap:9px;min-width:0;">
                  ${mmSelfieSrc
                    ? `<img src="${escHtml(mmSelfieSrc)}" alt="Selfie" style="width:38px;height:38px;border-radius:999px;object-fit:cover;border:2px solid #FFFFFF;box-shadow:0 1px 3px rgba(15,39,68,0.18);flex-shrink:0;"/>`
                    : `<div style="width:34px;height:34px;border-radius:999px;background:#FFFFFF;border:1px solid ${bBd};color:${bCol};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:0.9rem;flex-shrink:0;">${bIcon}</div>`}
                  <div style="min-width:0;">
                    <div style="font-size:0.79rem;font-weight:800;color:${bCol};">${bIcon} ${escHtml(mmStLabel)} · ${escHtml(bSub)}</div>
                    ${metaLine ? `<div style="font-size:0.71rem;color:#475569;margin-top:1px;">${escHtml(metaLine)}</div>` : ''}
                  </div>
                </div>
                ${mm.facematch_score != null ? `<span class="font-mono tabular-nums" style="padding:3px 9px;border-radius:999px;background:#FFFFFF;border:1px solid ${bBd};font-size:0.72rem;font-weight:800;color:${bCol};">Facematch ${escHtml(String(mm.facematch_score))}%</span>` : ''}
              </div>`;
          })()
        : '';

      const tieneDocChecks = Boolean(
        mmVid
        || mmDchk.extraccion_campos_ok != null
        || mmDchk.caducidad_ok != null
        || mmDchk.plantilla_ok != null
        || mmDchk.alteracion_ok != null
        || mmDchk.facematch_ok != null
        || mmDchk.edad_suficiente_ok != null
      );
      const docChecksGridHtml = tieneDocChecks
        ? (() => {
            const fmVal = mm.facematch_score != null ? mm.facematch_score : mmDchk.facematch_score;
            const altOk = mmSen.alteracion_detectada ? false : (mmDchk.alteracion_ok != null ? mmDchk.alteracion_ok : true);
            const items6 = [
              { lbl: 'Extracción de campos', val: mmDchk.extraccion_campos_ok, txt: mmDchk.extraccion_campos_ok === false ? 'Observada' : (mmDchk.extraccion_campos_ok === true ? 'OK' : 'Sin dato') },
              { lbl: 'Caducidad del DNI', val: mmDchk.caducidad_ok, txt: mmDchk.caducidad_ok === false ? 'Vencido' : (mmDchk.caducidad_ok === true ? 'Vigente' : 'Sin dato') },
              { lbl: 'Plantilla oficial', val: mmDchk.plantilla_ok != null ? mmDchk.plantilla_ok : mmSen.template_ok, txt: (mmDchk.plantilla_ok === false || mmSen.template_ok === false) ? 'Observada' : ((mmDchk.plantilla_ok === true || mmSen.template_ok === true) ? 'Coincide' : 'Sin dato') },
              { lbl: 'Sin alteración', val: altOk, txt: altOk === false ? 'Alerta' : 'Íntegro' },
              { lbl: 'Facematch selfie', val: fmVal != null ? Number(fmVal) >= 70 : mmDchk.facematch_ok, txt: fmVal != null ? `${fmVal}%` : (mmDchk.facematch_ok === true ? 'OK' : (mmDchk.facematch_ok === false ? 'Bajo' : 'Sin dato')) },
              { lbl: 'Edad suficiente', val: mmDchk.edad_suficiente_ok, txt: mmDchk.edad ? `${mmDchk.edad} años` : (mmDchk.edad_suficiente_ok === true ? 'Mayor 18' : (mmDchk.edad_suficiente_ok === false ? 'Observada' : 'Sin dato')) },
            ];
            return `
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:5px;margin-bottom:0.5rem;">
                ${items6.map((it) => {
                  const ok = it.val === true;
                  const bad = it.val === false;
                  const ic = ok ? '✓' : (bad ? '⚠' : '·');
                  const bg = ok ? '#FFFFFF' : (bad ? '#FEF2F2' : '#FFFFFF');
                  const bd = ok ? '#D1FAE5' : (bad ? '#FCA5A5' : '#E5E0D6');
                  const col = ok ? '#065F46' : (bad ? '#991B1B' : '#64748B');
                  return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 7px;background:${bg};border:1px solid ${bd};border-radius:6px;font-size:0.7rem;">
                    <span style="color:#334155;font-weight:600;">${escHtml(it.lbl)}</span>
                    <span style="font-weight:800;color:${col};white-space:nowrap;">${ic} ${escHtml(it.txt)}</span>
                  </div>`;
                }).join('')}
              </div>`;
          })()
        : '';

      const contextoTecnicoHtml = (() => {
        const cards = [];
        if (mmLoc && (mmLoc.ip || mmLoc.ciudad || mmLoc.pais)) {
          const lugar = [mmLoc.ciudad, mmLoc.region, mmLoc.pais || mmLoc.codigo_pais].filter(Boolean).join(', ');
          const seg = (mmLoc.vpn || mmLoc.proxy || mmLoc.tor || mmLoc.seguro === false) ? '⚠ VPN/Proxy' : '✓ Red segura';
          cards.push({ t: 'Localización IP', v: [lugar, mmLoc.ip ? `IP ${mmLoc.ip}` : '', seg].filter(Boolean).join(' · ') });
        }
        if (mmDisp && (mmDisp.sistema_operativo || mmDisp.navegador || mmDisp.modelo)) {
          const dTxt = [mmDisp.modelo || mmDisp.tipo_dispositivo, mmDisp.sistema_operativo, mmDisp.navegador].filter(Boolean).join(' · ');
          cards.push({ t: 'Dispositivo', v: dTxt });
        }
        if (mmTel && (mmTel.numero || mmTel.estado)) {
          const tTxt = [[mmTel.codigo_pais, mmTel.numero].filter(Boolean).join(' '), mmTel.estado].filter(Boolean).join(' · ');
          cards.push({ t: 'Teléfono', v: tTxt });
        }
        if (mmEsig.length) {
          const tx0 = mmEsig[0] && mmEsig[0].transaction_id ? ` · TX ${String(mmEsig[0].transaction_id).slice(0, 14)}` : '';
          cards.push({ t: 'Firma electrónica MM', v: `${mmEsig.length} documento(s)${tx0}` });
        }
        if (!cards.length) return '';
        return `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:6px;margin-bottom:0.5rem;">
            ${cards.map((c) => `
              <div style="padding:5px 8px;background:#FFFFFF;border:1px solid #E5E0D6;border-radius:7px;font-size:0.7rem;">
                <div style="color:#64748B;font-weight:700;text-transform:uppercase;font-size:0.63rem;letter-spacing:0.02em;">${escHtml(c.t)}</div>
                <div style="color:#0F2744;font-weight:600;margin-top:1px;word-break:break-word;">${escHtml(c.v)}</div>
              </div>`).join('')}
          </div>`;
      })();

      return `
        <div class="firmas-section-box" style="margin-bottom:0.85rem;background:#FAF8F5;border:1px solid #DDD8CE;border-radius:10px;padding:0.85rem 1rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.45rem;margin-bottom:0.5rem;">
            <strong style="font-size:0.84rem;color:#0F2744;">Validación MetaMap (RENAPER · Biometría · AML)</strong>
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">${accionesHtml}</div>
          </div>
          ${bannerEstiloMetaMapHtml}
          ${docChecksGridHtml}
          ${contextoTecnicoHtml}
          <div style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-bottom:0.45rem;">${chips}</div>
          ${guiaTexto}
          ${linkBoxHtml}
          ${progressBoxHtml}
          ${avisosProgHtml}
          ${mmDisc.length ? `<div style="margin-top:0.35rem;font-size:0.74rem;color:#991B1B;font-weight:700;">Diferencias detectadas entre DNI y ficha (${mmDisc.length}): ${mmDisc.map((x) => escHtml(x.detalle || x)).join(' · ')}</div>` : ''}
          ${mm.error ? `<div style="margin-top:0.35rem;font-size:0.73rem;color:#B45309;">Aviso técnico MetaMap: ${escHtml(mm.error)}</div>` : ''}
          ${listasDetalleHtml}
          ${manualVidHtml}
        </div>
      `;
    })();

    const scHeader = r.score_riesgo_consolidado || (ek && ek.score_riesgo_consolidado) || null;
    const scorePillHeaderHtml = (scHeader && scHeader.confianza_pct != null)
      ? (() => {
          const v = Math.max(0, Math.min(100, Number(scHeader.confianza_pct)));
          const sCol = v >= 85 ? '#065F46' : (v >= 65 ? '#92400E' : '#9B2C2C');
          const sBg = v >= 85 ? '#ECFDF5' : (v >= 65 ? '#FFFBEB' : '#FEF2F2');
          const sBd = v >= 85 ? '#A7F3D0' : (v >= 65 ? '#FDE68A' : '#FCA5A5');
          return `<span class="font-mono tabular-nums" style="padding:2px 9px;border-radius:6px;font-size:0.71rem;font-weight:800;background:${sBg};color:${sCol};border:1px solid ${sBd};">Score ${v}/100</span>`;
        })()
      : '';

    const pdfClienteBtn = est === 'FIRMADO'
      ? `<button type="button" class="firmas-btn firmas-btn--sm v6-btn-normal" onclick="window.descargarPdfSolicitudFirma('${escHtml(r.id)}', 'cliente')" title="Descargar copia limpia del documento para el asociado">PDF Cliente</button>`
      : '';

    const masAccionesItems = [
      !soloAnalista ? tsrBtn : '',
      !soloAnalista ? `<a href="${verifyUrl}" target="_blank" rel="noopener" class="firmas-btn firmas-btn--sm v6-btn-normal" style="text-decoration:none;">Validación Pública</a>` : '',
      verifyTechBtn,
      recordarWaBtn,
      regenerarPdfBtn,
      cambiarModeloBtn,
      renovarBtn,
      revocarBtn,
    ].filter(Boolean).join('');

    const evidenciasDescargablesHtml = (() => {
      const listaEv = [
        { lbl: 'DNI Frente', fname: `DNI_Frente_${r.dni_solicitante || 'doc'}.jpg`, b64: imgs.dni_frente_b64, mime: 'image/jpeg' },
        { lbl: 'DNI Dorso', fname: `DNI_Dorso_${r.dni_solicitante || 'doc'}.jpg`, b64: imgs.dni_dorso_b64, mime: 'image/jpeg' },
        { lbl: 'Selfie', fname: `Selfie_${r.dni_solicitante || 'doc'}.jpg`, b64: imgs.selfie_b64, mime: 'image/jpeg' },
        { lbl: 'Firma Ológrafa', fname: `Firma_${r.dni_solicitante || 'doc'}.png`, b64: imgs.firma_png_b64, mime: 'image/png' },
      ].filter((it) => Boolean(it.b64));
      if (!listaEv.length) return '';
      const btns = listaEv.map((it) => {
        const src = String(it.b64).startsWith('data:') ? it.b64 : `data:${it.mime};base64,${it.b64}`;
        return `<button type="button" class="firmas-btn firmas-btn--xs v6-btn-normal" onclick="window.descargarEvidenciaBase64('${escHtml(src)}', '${escHtml(it.fname)}')">Descargar ${escHtml(it.lbl)}</button>`;
      }).join('');
      return `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:0.75rem;padding:0.55rem 0.7rem;background:#FAF8F5;border:1px solid #DDD8CE;border-radius:8px;align-items:center;">
        <span style="font-size:0.72rem;font-weight:700;color:#475569;margin-right:4px;">Descarga individual:</span>${btns}
      </div>`;
    })();

    // ===== Layout MetaMap: panel del asociado + header de veredicto + secciones =====
    const estEk = String((ek && ek.estado_ekyc) || '').toUpperCase();
    const veredicto = est === 'ANULADO' || est === 'RECHAZADO'
      ? { t: est === 'ANULADO' ? 'Anulado' : 'Rechazado', s: 'La solicitud fue dada de baja', bg: '#B91C1C' }
      : (estEk === 'APROBADO'
        ? { t: 'Verificado', s: 'Todos los controles pasaron', bg: '#16A34A' }
        : (estEk === 'REVISION_REQUERIDA'
          ? { t: 'Revisión requerida', s: 'Hay controles para revisar', bg: '#D97706' }
          : { t: est === 'FIRMADO' ? 'Firmado' : (est.charAt(0) + est.slice(1).toLowerCase()), s: estEk ? estEk : 'Sin dictamen eKYC', bg: est === 'FIRMADO' ? '#16A34A' : '#64748B' }));
    const idCorto = String(r.id || '').replace(/-/g, '').slice(0, 20);
    const fechaVerifTxt = formatearFechaHoraAr(r.firmado_en || r.created_at);
    const dniFotoB64Panel = recorteFotoDniEnh || recorteFotoDni || '';
    const dniFotoTituloPanel = recorteFotoDniEnh ? 'Foto DNI mejorada' : 'Foto DNI';
    const dniFotoSrcPanel = dniFotoB64Panel ? (String(dniFotoB64Panel).startsWith('data:') ? dniFotoB64Panel : `data:image/jpeg;base64,${dniFotoB64Panel}`) : '';
    const selfieSrcPanelReal = imgs.selfie_b64 ? (String(imgs.selfie_b64).startsWith('data:') ? imgs.selfie_b64 : `data:image/jpeg;base64,${imgs.selfie_b64}`) : '';
    const tieneAmbasFotosPanel = Boolean(selfieSrcPanelReal && dniFotoSrcPanel);
    const fotoInicialSrc = selfieSrcPanelReal || dniFotoSrcPanel || '';
    const fotoInicialTitulo = selfieSrcPanelReal ? 'Selfie del asociado' : dniFotoTituloPanel;
    const fotoTabsHtml = tieneAmbasFotosPanel
      ? `<div class="firmas-f2-foto-tabs" style="display:flex;gap:4px;margin-bottom:6px;background:#f1f5f9;padding:3px;border-radius:8px;border:1px solid #e2e8f0;">
          <button type="button" data-foto-tab="selfie" onclick="window.cambiarFotoPanelFichaMM(this, 'selfie')" style="flex:1;border:none;border-radius:6px;padding:4px 6px;font-size:0.71rem;font-weight:800;cursor:pointer;background:#0f2744;color:#ffffff;">Selfie</button>
          <button type="button" data-foto-tab="dni" onclick="window.cambiarFotoPanelFichaMM(this, 'dni')" style="flex:1;border:none;border-radius:6px;padding:4px 6px;font-size:0.71rem;font-weight:700;cursor:pointer;background:transparent;color:#475569;">Foto DNI</button>
        </div>`
      : '';
    if (!window.cambiarFotoPanelFichaMM) {
      window.cambiarFotoPanelFichaMM = function (btn, modo) {
        const aside = btn && btn.closest('.firmas-f2-side');
        if (!aside) return;
        const img = aside.querySelector('img[data-foto-selfie]');
        if (!img) return;
        const esSelfie = modo === 'selfie';
        const src = esSelfie ? img.getAttribute('data-foto-selfie') : img.getAttribute('data-foto-dni');
        const tit = esSelfie ? 'Selfie del asociado' : (img.getAttribute('data-titulo-dni') || 'Foto DNI');
        if (src) {
          img.src = src;
          img.alt = tit;
          img.setAttribute('data-ampliar-foto', src);
          img.setAttribute('data-ampliar-titulo', tit);
        }
        aside.querySelectorAll('[data-foto-tab]').forEach((b) => {
          const act = b.getAttribute('data-foto-tab') === modo;
          b.style.background = act ? '#0f2744' : 'transparent';
          b.style.color = act ? '#ffffff' : '#475569';
          b.style.fontWeight = act ? '800' : '700';
        });
      };
    }
    const panelDato = (lbl, val, mono) => `<div class="firmas-f2-dato"><span>${escHtml(lbl)}</span><strong${mono ? ' class="font-mono"' : ''}>${escHtml(val || '-')}</strong></div>`;
    const dniPanel = r.dni_solicitante || dniEx.dni || '-';
    const panelAsociadoHtml = `
      <aside class="firmas-f2-side">
        ${fotoTabsHtml}
        <div class="firmas-f2-foto">${fotoInicialSrc
          ? `<img src="${fotoInicialSrc}" alt="${escHtml(fotoInicialTitulo)}" data-ampliar-foto="${escHtml(fotoInicialSrc)}" data-ampliar-titulo="${escHtml(fotoInicialTitulo)}" data-foto-selfie="${escHtml(selfieSrcPanelReal)}" data-foto-dni="${escHtml(dniFotoSrcPanel)}" data-titulo-dni="${escHtml(dniFotoTituloPanel)}"/>`
          : '<div class="firmas-f2-foto-vacia">Sin selfie</div>'}</div>
        <div class="firmas-f2-lbl">Nombre</div>
        <div class="firmas-f2-nombre">${escHtml(r.nombre_solicitante || '-')}</div>
        ${panelDato('DNI', dniPanel, true)}
        ${panelDato('Fecha de nacimiento', dniEx.fecha_nacimiento || (renGuia && renGuia.fecha_nacimiento) || '-')}
        ${panelDato('Expediente', r.expediente_id || '-', true)}
        ${panelDato('Documento', r.plantilla_nombre || '-')}
        ${panelDato('IP de origen', r.ip_origen || '-', true)}
        <div class="firmas-f2-dato"><span>ID de solicitud</span><strong class="font-mono" style="font-size:.72rem;word-break:break-all;">${escHtml(String(r.id || ''))}</strong></div>
      </aside>`;

    const ubicacionHtml = (() => {
      const lat = Number(r.geo_latitud);
      const lon = Number(r.geo_longitud);
      const tieneGeo = r.geo_latitud != null && r.geo_longitud != null && Number.isFinite(lat) && Number.isFinite(lon);
      const d = 0.012;
      const mapa = tieneGeo
        ? `<iframe class="firmas-f2-mapa" loading="lazy" referrerpolicy="no-referrer" title="Mapa de ubicación" src="https://www.openstreetmap.org/export/embed.html?bbox=${lon - d}%2C${lat - d}%2C${lon + d}%2C${lat + d}&amp;layer=mapnik&amp;marker=${lat}%2C${lon}"></iframe>
           <a href="https://www.openstreetmap.org/?mlat=${lat}&amp;mlon=${lon}#map=16/${lat}/${lon}" target="_blank" rel="noopener" style="font-size:.74rem;color:#135596;font-weight:700;">Abrir mapa completo ↗</a>`
        : '<div class="firmas-f2-vacio">El asociado no compartió su ubicación GPS.</div>';
      return `
        <div class="firmas-f2-grid2">
          <div class="firmas-mm-card">
            <div class="firmas-mm-card-head"><span>Información</span></div>
            ${panelDato('IP de origen', r.ip_origen || '-', true)}
            ${panelDato('Coordenadas GPS', tieneGeo ? `${lat.toFixed(5)}, ${lon.toFixed(5)}` : 'No informada / Denegada', true)}
            ${panelDato('Dispositivo / Navegador', r.user_agent || '-')}
            ${r.drive_file_url ? `<div class="firmas-f2-dato"><span>Respaldo</span><a href="${escHtml(r.drive_file_url)}" target="_blank" rel="noopener" style="font-weight:700;color:#135596;">PDF en Drive ↗</a></div>` : ''}
          </div>
          <div class="firmas-mm-card">
            <div class="firmas-mm-card-head"><span>Mapa</span></div>
            ${mapa}
          </div>
        </div>`;
    })();

    const secciones = [
      { k: 'resumen', lbl: 'Resumen', html: `
          <div class="firmas-mm-card firmas-f2-decision" style="border:2px solid #fcd34d;">
            <div class="firmas-mm-card-head"><span>Decisión de auditoría</span></div>
            ${ultimaRevisionHtml}
            ${notaAuditoriaPanelHtml}
          </div>
          <div class="firmas-mm-card"><div class="firmas-mm-card-head"><span>Identidad, OCR y Score</span></div>
            ${ekycKpisGridHtml}
            ${scoreRiesgoHtml}
          </div>` },
      { k: 'documento', lbl: 'Documento (DNI)', html: `
          ${dniExtraidoBoxHtml}
          <div class="firmas-mm-card"><div class="firmas-mm-card-head"><span>Capturas documentales</span></div>
            ${evidenciasDescargablesHtml}
            ${fotosGridHtml}
          </div>` },
      { k: 'biometria', lbl: 'Biometría', html: `
          <div class="firmas-mm-card"><div class="firmas-mm-card-head"><span>Prueba de vida, cruces y alertas</span></div>
            ${modularBannerHtml}
            ${renaperBoxHtml}
            ${vozBoxHtml}
            ${obsBiometriaHtml}
            ${videoLivenessHtml}
          </div>` },
      { k: 'ubicacion', lbl: 'Ubicación y dispositivo', html: ubicacionHtml },
      { k: 'firma', lbl: 'Firma y documento', html: `
          <div id="pnlFichaModalTab_pdf" style="display:block;">${pdfPreviewToolbarHtml}</div>
          <div class="firmas-mm-card" style="margin-top:.75rem;"><div class="firmas-mm-card-head"><span>Evidencia técnica y criptográfica</span></div>
            ${evidenciaTecnicaGridHtml}
          </div>` },
      { k: 'auditoria', lbl: 'Auditoría', html: `
          ${metamapBoxHtml}
          <div class="firmas-mm-card"><div class="firmas-mm-card-head"><span>Inspección y decisión de auditoría</span></div>${reviewModeHtml}</div>
          <div class="firmas-mm-card"><div class="firmas-mm-card-head"><span>Historial forense (${evs.length})</span></div>${evHtml}</div>` },
    ];
    const navHtml = secciones.map((s, i) => `<button type="button" id="btnFichaSec_${s.k}" class="firmas-f2-navbtn${i === 0 ? ' active' : ''}" onclick="window.cambiarSeccionFichaMM('${s.k}')">${escHtml(s.lbl)}</button>`).join('');
    const panelesHtml = secciones.map((s, i) => `<section id="pnlFichaSec_${s.k}" class="firmas-f2-sec" style="display:${i === 0 ? 'flex' : 'none'};">${s.html}</section>`).join('');

    const bodyHtml = `
      <div class="firmas-f2-layout">
        ${panelAsociadoHtml}
        <div class="firmas-f2-main">
          <div class="firmas-f2-verdict" style="background:${veredicto.bg};">
            <div><div class="firmas-f2-verdict-t">${escHtml(veredicto.t)}</div><div class="firmas-f2-verdict-s">${escHtml(veredicto.s)}</div></div>
          </div>
          <div class="firmas-f2-nav">${navHtml}</div>
          <div class="firmas-f2-secs">${panelesHtml}</div>
        </div>
      </div>
    `;

    const accionesMenuItems = [
      pdfClienteBtn,
      `<button type="button" class="firmas-btn firmas-btn--sm v6-btn-normal" onclick="window.descargarZipSolicitudFirma('${escHtml(r.id)}', this)" title="Legajo completo .ZIP">Descargar ZIP completo</button>`,
      driveBtn,
      driveCarpetaBtn,
      masAccionesItems,
    ].filter(Boolean).join('');

    ov.innerHTML = `
      <div class="firmas-ficha-dialog firmas-ficha-dialog--mm">
        <div class="firmas-ficha-header">
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="font-size:1.05rem;font-weight:800;letter-spacing:-0.01em;color:#0F2744;">${escHtml(r.nombre_solicitante || '-')}</span>
              <span class="font-mono" style="padding:2px 9px;border-radius:6px;font-size:0.69rem;font-weight:800;background:${bg};color:${col};">${escHtml(est)}</span>
              ${scorePillHeaderHtml}
              ${r.es_paquete ? `<span style="padding:2px 8px;border-radius:6px;font-size:0.69rem;font-weight:700;background:#E8F1FA;color:#135596;border:1px solid #C8DDF2;">Paquete (${r.paquete_cantidad} docs)</span>` : ''}
            </div>
            <div style="font-size:0.74rem;color:#64748B;margin-top:4px;">
              ${escHtml(fechaVerifTxt)} · ID <span class="font-mono">${escHtml(idCorto)}</span>
              <button type="button" class="firmas-btn firmas-btn--xs v6-btn-normal" style="padding:0 6px;margin-left:4px;" onclick="window.copiarTextoSeguro('${escHtml(String(r.id || ''))}', 'ID de solicitud')" title="Copiar ID completo">Copiar</button>
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-shrink:0;">
            <button type="button" class="firmas-btn firmas-btn--sm btn-primary" onclick="window.descargarPdfSolicitudFirma('${escHtml(r.id)}', '${tipoDescarga}')">${labelDescarga}</button>
            <details class="firmas-row-menu" ontoggle="window.posicionarMenuFilaFirmas_(this)">
              <summary class="firmas-btn firmas-btn--sm v6-btn-normal" aria-label="Más acciones">Más acciones ▾</summary>
              <div class="firmas-row-menu-list">${accionesMenuItems}</div>
            </details>
            <button type="button" class="wiki-btn-close" style="width:34px;height:34px;font-size:0.95rem;flex-shrink:0;" aria-label="Cerrar ficha" onclick="document.getElementById('modalFichaSolicitudFirmaOverlay').style.display='none'">×</button>
          </div>
        </div>

        ${bajaBannerHtml}

        <div class="firmas-ficha-body">
          ${bodyHtml}
        </div>
      </div>
    `;

    ov.querySelectorAll('[data-ampliar-foto]').forEach((el) => {
      el.addEventListener('click', () => {
        ampliarFotoFichaModal(el.getAttribute('data-ampliar-foto'), el.getAttribute('data-ampliar-titulo'));
      });
    });

    const vidDriveCard = ov.querySelector('[data-vid-drive-id]');
    if (vidDriveCard) {
      const dfId = vidDriveCard.getAttribute('data-vid-drive-id') || '';
      if (dfId) {
        cargarVideoPruebaVidaDesdeDrive_(
          vidDriveCard.getAttribute('data-vid-dom-id') || '',
          dfId,
          vidDriveCard.getAttribute('data-vid-dl-name') || 'prueba_vida.webm',
          vidDriveCard.getAttribute('data-vid-mime') || 'video/webm',
          vidDriveCard.getAttribute('data-vid-drive-url') || ''
        );
      }
    }

    await renderizarPdfEnFichaModal();
  }

  async function descargarPdfSolicitudFirma(solId, tipo) {
    try {
      notify('Descargando documento PDF...', 'info');
      const res = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/pdf?tipo=${encodeURIComponent(tipo || 'firmado')}`, { method: 'GET' });
      const slug = String(res.plantilla_nombre || 'AMMER').replace(/[^a-zA-Z0-9_-]+/g, '_');
      descargarBase64Pdf(res.pdfBase64, `${slug}_${res.tipo || 'doc'}.pdf`);
    } catch (err) {
      notify('Error descargando PDF: ' + err.message, 'error');
    }
  }

  async function descargarTsrSolicitudFirma(solId) {
    try {
      notify('Descargando sello temporal RFC 3161 (.tsr)...', 'info');
      const headers = obtenerAuthHeaders();
      const resp = await fetch(`${getApiBase()}/api/firmas/solicitudes/${encodeURIComponent(solId)}/tsa.tsr`, { headers });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AMMER_TSA_${solId.slice(0, 8)}.tsr`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      notify('Error descargando .tsr: ' + err.message, 'error');
    }
  }

  async function descargarZipSolicitudFirma(solId, btnEl) {
    if (!solId) return;
    const prevTxt = btnEl ? btnEl.textContent : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = 'Empaquetando ZIP...';
    }
    try {
      notify('Armando legajo completo .ZIP (PDFs, evidencias y auditoría)...', 'info');
      const headers = obtenerAuthHeaders();
      const resp = await fetch(`${getApiBase()}/api/firmas/solicitudes/${encodeURIComponent(solId)}/exportar-zip`, { headers });
      if (!resp.ok) {
        let detail = `HTTP ${resp.status}`;
        try { const j = await resp.json(); detail = j.detail || detail; } catch (_) {}
        throw new Error(detail);
      }
      const blob = await resp.blob();
      const disp = resp.headers.get('Content-Disposition') || '';
      const mFn = disp.match(/filename="?([^"]+)"?/i);
      const fname = (mFn && mFn[1]) ? mFn[1] : `Legajo_Firma_AMMER_${String(solId).slice(0, 8)}.zip`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      notify('Legajo completo .ZIP descargado.', 'success');
    } catch (err) {
      notify('Error descargando ZIP: ' + (err?.message || err), 'error');
    } finally {
      if (btnEl && btnEl.isConnected) {
        btnEl.disabled = false;
        btnEl.textContent = prevTxt || 'ZIP';
      }
    }
  }

  function descargarEvidenciaBase64(dataUrl, nombreArchivo) {
    if (!dataUrl) return;
    try {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = nombreArchivo || 'evidencia_ammer.jpg';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      notify('No se pudo descargar el archivo: ' + (err?.message || err), 'error');
    }
  }

  async function respaldarSolicitudEnDrive(solId) {
    try {
      notify('Subiendo PDF, capturas y evidencias a Google Drive...', 'info');
      const res = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/respaldar-drive`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      notify('Evidencias y PDF respaldados correctamente en Google Drive.', 'success');
      if (res && (res.drive_file_url || res.drive_carpeta_url)) {
        const target = state.solicitudesFirma.find((x) => String(x.id) === String(solId));
        if (target) {
          if (res.drive_file_url) target.drive_file_url = res.drive_file_url;
          if (res.drive_carpeta_url) target.drive_carpeta_url = res.drive_carpeta_url;
        }
        renderBandejaFirmas();
      } else {
        await cargarBandejaFirmas();
      }
      return res;
    } catch (err) {
      notify('No se pudo respaldar en Drive: ' + err.message, 'error');
    }
  }

  async function migrarVideoPruebaVidaDrive(solId) {
    try {
      notify('Migrando fotos, video de prueba de vida y evidencias a Google Drive...', 'info');
      const res = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/migrar-video-drive`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      notify('Evidencias y video migrados correctamente a Google Drive.', 'success');
      const target = state.solicitudesFirma.find((x) => String(x.id) === String(solId));
      if (target && res) {
        if (res.drive_file_url) target.drive_file_url = res.drive_file_url;
        if (res.drive_carpeta_url) target.drive_carpeta_url = res.drive_carpeta_url;
      }
      renderBandejaFirmas();
      return res;
    } catch (err) {
      notify('No se pudo migrar a Drive: ' + err.message, 'error');
    }
  }

  // ==================== EDITOR VISUAL DE PLANTILLAS PDF ====================
  async function capturarSnapshotsPaginasPdfJs(pdfDoc, maxPaginas) {
    const out = [];
    if (!pdfDoc) return out;
    const total = Math.min(maxPaginas || 4, pdfDoc.numPages || 1);
    for (let i = 1; i <= total; i++) {
      try {
        const page = await pdfDoc.getPage(i);
        const vp = page.getViewport({ scale: 1.05 });
        const tmpCanvas = document.createElement('canvas');
        tmpCanvas.width = vp.width;
        tmpCanvas.height = vp.height;
        await page.render({ canvasContext: tmpCanvas.getContext('2d'), viewport: vp }).promise;
        const dataUrl = tmpCanvas.toDataURL('image/jpeg', 0.72);
        out.push({ pagina: i, imageBase64: dataUrl });
      } catch (_e) {
        // Ignorar página si falla snapshot y continuar con análisis geométrico
      }
    }
    return out;
  }

  async function ejecutarAnalisisPdfServidor(b64, esManual) {
    const btnIa = document.getElementById('btnAnalizarPdfIaEditor');
    if (btnIa) {
      btnIa.disabled = true;
      btnIa.textContent = '⏳ Analizando PDF...';
    }
    try {
      const imgs = await capturarSnapshotsPaginasPdfJs(state.editor.pdfDoc, 4);
      const analisis = await apiFetchJson('/api/firmas/plantillas/analizar-pdf', {
        method: 'POST',
        body: JSON.stringify({
          pdfBase64: b64,
          usarIa: true,
          paginasImagenesBase64: imgs,
        }),
      });
      const detectados = Array.isArray(analisis.campos_detectados) ? analisis.campos_detectados : [];
      state.editor.totalPages = analisis.paginas || state.editor.totalPages || 1;
      return { analisis, detectados };
    } finally {
      if (btnIa) {
        btnIa.disabled = false;
        btnIa.textContent = '✨ Auto-detectar IA';
      }
    }
  }

  function actualizarBotonDeshacerEditor_() {
    const btn = document.getElementById('btnEditorDeshacer');
    if (!btn) return;
    const n = Array.isArray(state.editor.history) ? state.editor.history.length : 0;
    btn.disabled = n === 0;
    btn.title = n > 0
      ? `Deshacer último cambio (${n} paso(s) guardado(s), Ctrl+Z)`
      : 'Deshacer último cambio o movimiento (Ctrl+Z)';
  }

  function pushUndoEditor_() {
    if (!Array.isArray(state.editor.history)) state.editor.history = [];
    const snap = {
      campos: JSON.parse(JSON.stringify(state.editor.campos || [])),
      selectedFieldId: state.editor.selectedFieldId || null,
    };
    state.editor.history.push(snap);
    if (state.editor.history.length > 35) state.editor.history.shift();
    actualizarBotonDeshacerEditor_();
  }

  function deshacerCambioEditor() {
    if (!Array.isArray(state.editor.history) || state.editor.history.length === 0) {
      notify('No hay cambios previos para deshacer.', 'info');
      actualizarBotonDeshacerEditor_();
      return;
    }
    const snap = state.editor.history.pop();
    state.editor.campos = Array.isArray(snap.campos) ? snap.campos : [];
    state.editor.selectedFieldId = snap.selectedFieldId || (state.editor.campos[0] ? state.editor.campos[0].id : null);
    actualizarBotonDeshacerEditor_();
    renderCajasOverlayEditor();
    renderInspectorCamposEditor();
    notify('Último cambio deshecho.', 'info');
  }

  function snapCoord_(val) {
    if (!state.editor.grillaSnap) return Number(Number(val).toFixed(4));
    const step = 0.005;
    return Number((Math.round(Number(val) / step) * step).toFixed(4));
  }

  function toggleGrillaSnapEditor(checked) {
    state.editor.grillaSnap = !!checked;
    const overlay = document.getElementById('overlayCamposPlantilla');
    if (overlay) {
      overlay.classList.toggle('firmas-editor-grid-bg', state.editor.grillaSnap);
    }
  }

  async function reanalizarPdfConIaEditor() {
    if (!state.editor.pdfBase64) {
      notify('Primero subí o seleccioná una plantilla PDF para analizar.', 'warning');
      return;
    }
    let reemplazar = true;
    if (state.editor.campos.length > 0) {
      reemplazar = global.confirm(
        `Ya tenés ${state.editor.campos.length} campo(s) marcado(s).\n\n` +
        'Aceptar = Reemplazar con los detectados automáticamente.\n' +
        'Cancelar = Mantener los actuales y agregar solo los nuevos sin solapar.'
      );
    }
    setEstadoEditorPdf('⏳ Analizando estructura y campos del PDF con reglas + IA...', 'info');
    try {
      const { analisis, detectados } = await ejecutarAnalisisPdfServidor(state.editor.pdfBase64, true);
      pushUndoEditor_();
      if (reemplazar) {
        state.editor.campos = detectados;
      } else {
        const existentes = state.editor.campos.slice();
        detectados.forEach((n) => {
          const cx = (n.x_pct || 0) + (n.w_pct || 0) * 0.5;
          const cy = (n.y_pct || 0) + (n.h_pct || 0) * 0.5;
          const dup = existentes.some((ex) =>
            Number(ex.pagina || 1) === Number(n.pagina || 1) &&
            Math.abs(((ex.x_pct || 0) + (ex.w_pct || 0) * 0.5) - cx) < 0.045 &&
            Math.abs(((ex.y_pct || 0) + (ex.h_pct || 0) * 0.5) - cy) < 0.035
          );
          if (!dup) {
            n.id = 'cmp_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 1000);
            existentes.push(n);
          }
        });
        state.editor.campos = existentes;
      }
      state.editor.selectedFieldId = state.editor.campos[0] ? state.editor.campos[0].id : null;
      renderCajasOverlayEditor();
      renderInspectorCamposEditor();

      const viaIa = analisis.ia_usada ? ' (incluye análisis visual IA)' : ' (reglas geométricas PDF)';
      if (detectados.length > 0) {
        setEstadoEditorPdf(`✅ Se detectaron ${detectados.length} campos automáticamente${viaIa}. Arrastralos, editalos o quitalos libremente.`, 'ok');
        notify(`Auto-detección completada: ${detectados.length} campo(s).`, 'success');
      } else {
        setEstadoEditorPdf('ℹ️ No se encontraron campos vacíos ni líneas de firma automáticas. Usá los botones superiores para marcarlos manualmente.', 'warn');
      }
    } catch (err) {
      setEstadoEditorPdf(`⚠️ No se pudo ejecutar el análisis automático (${err.message}). Podés marcar los campos manualmente.`, 'warn');
      notify('Error analizando PDF: ' + err.message, 'error');
    }
  }

  function renderMultiPdfQueueEditor_() {
    const wrap = document.getElementById('wrapEditorMultiPdfQueue');
    if (!wrap) return;
    const parts = Array.isArray(state.editor.sourcePdfParts) ? state.editor.sourcePdfParts : [];
    const tieneBaseSinPartes = parts.length === 0 && Boolean(state.editor.pdfBase64);

    if (parts.length === 0 && !tieneBaseSinPartes) {
      wrap.style.display = 'none';
      wrap.innerHTML = '';
      return;
    }

    wrap.style.display = 'block';
    if (tieneBaseSinPartes) {
      wrap.innerHTML =
        `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">` +
          `<div style="font-size:0.75rem;font-weight:700;color:#475569;">` +
            `📄 Documento actual: <strong style="color:#0f172a;">${escHtml(state.editor.archivoNombre || 'plantilla.pdf')}</strong> (${state.editor.totalPages || 1} pág.)` +
          `</div>` +
          `<button type="button" class="firmas-btn firmas-btn-soft-blue" style="padding:0.34rem 0.7rem;font-size:0.74rem;" onclick="document.getElementById('inpPlantillaPdfAgregar')?.click()">Anexar más PDFs a esta plantilla</button>` +
        `</div>`;
      return;
    }

    const totalPags = state.editor.totalPages || parts.reduce((acc, p) => acc + (Number(p.pages) || 0), 0) || 1;
    const rowsHtml = parts.map((p, idx) => {
      const pagLabel = p.pageStart && p.pageEnd
        ? (p.pageStart === p.pageEnd ? `pág. ${p.pageStart}` : `págs. ${p.pageStart}–${p.pageEnd}`)
        : `${p.pages || '?'} pág.`;
      const controlsHtml = parts.length > 1
        ? `<div style="display:inline-flex;align-items:center;gap:4px;">` +
            `<button type="button" class="firmas-btn" style="padding:0.2rem 0.45rem;font-size:0.72rem;" onclick="moverPartePdfEditor(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} title="Subir en el orden">↑</button>` +
            `<button type="button" class="firmas-btn" style="padding:0.2rem 0.45rem;font-size:0.72rem;" onclick="moverPartePdfEditor(${idx}, 1)" ${idx === parts.length - 1 ? 'disabled' : ''} title="Bajar en el orden">↓</button>` +
            `<button type="button" class="firmas-btn firmas-btn-danger" style="padding:0.2rem 0.48rem;font-size:0.72rem;" onclick="quitarPartePdfEditor(${idx})" title="Quitar este PDF">Eliminar</button>` +
          `</div>`
        : '';
      return (
        `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0.38rem 0.58rem;border-radius:8px;background:#ffffff;border:1px solid #e2e8f0;flex-wrap:wrap;">` +
          `<div style="display:flex;align-items:center;gap:6px;min-width:0;flex:1;">` +
            `<span style="display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:9999px;background:#0f2744;color:#ffffff;font-size:0.68rem;font-weight:800;flex-shrink:0;">${idx + 1}</span>` +
            `<span style="font-size:0.76rem;font-weight:700;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(p.name || `PDF ${idx + 1}`)}</span>` +
            `<span style="font-size:0.69rem;font-weight:700;padding:1px 6px;border-radius:9999px;background:#eef2ff;color:#3730a3;flex-shrink:0;">${escHtml(pagLabel)}</span>` +
          `</div>` +
          controlsHtml +
        `</div>`
      );
    }).join('');

    wrap.innerHTML =
      `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:${parts.length > 0 ? '0.45rem' : '0'};">` +
        `<div style="font-size:0.75rem;font-weight:800;color:#0f172a;">` +
          `📑 ${parts.length === 1 ? '1 PDF cargado' : `${parts.length} PDFs unidos en orden`} · ${totalPags} página(s) totales` +
        `</div>` +
        `<button type="button" class="firmas-btn firmas-btn-soft-blue" style="padding:0.34rem 0.7rem;font-size:0.74rem;" onclick="document.getElementById('inpPlantillaPdfAgregar')?.click()">Agregar otro PDF</button>` +
      `</div>` +
      `<div style="display:flex;flex-direction:column;gap:0.35rem;">${rowsHtml}</div>`;
  }

  async function combinarYRenderizarPartesPdfEditor_(opts) {
    const o = opts || {};
    const parts = Array.isArray(state.editor.sourcePdfParts) ? state.editor.sourcePdfParts : [];
    if (parts.length === 0) {
      limpiarEditorPlantillaPdf(true);
      return;
    }

    let finalB64 = '';
    let finalNombre = '';
    const appendFromPage = o.appendFromPage ? Number(o.appendFromPage) : null;

    if (parts.length === 1) {
      finalB64 = parts[0].base64;
      finalNombre = parts[0].name || 'plantilla.pdf';
      setEstadoEditorPdf(`⏳ Cargando vista previa local de "${finalNombre}"...`, 'info');
    } else {
      setEstadoEditorPdf(`⏳ Uniendo ${parts.length} PDFs en orden en una plantilla multipágina...`, 'info');
      try {
        const resMerge = await apiFetchJson('/api/firmas/plantillas/unir-pdfs', {
          method: 'POST',
          body: JSON.stringify({
            archivos: parts.map((p) => ({ nombre: p.name, pdfBase64: p.base64 })),
          }),
        });
        finalB64 = resMerge.pdfBase64;
        finalNombre = resMerge.archivo_nombre || 'plantilla_unificada.pdf';
        const partesRes = Array.isArray(resMerge.partes) ? resMerge.partes : [];
        parts.forEach((p, idx) => {
          const meta = partesRes[idx];
          if (meta) {
            p.pages = meta.paginas || p.pages || 1;
            p.pageStart = meta.pagina_inicio || null;
            p.pageEnd = meta.pagina_fin || null;
          }
        });
        state.editor.totalPages = resMerge.paginas || state.editor.totalPages || 1;
      } catch (errMerge) {
        setEstadoEditorPdf(`❌ No se pudieron unir los PDFs: ${errMerge.message}`, 'err');
        notify('Error uniendo PDFs: ' + errMerge.message, 'error');
        return;
      }
    }

    try {
      const keepId = Boolean(o.preservePlantillaId && state.editor.plantillaId);
      const keepFields = Boolean(o.keepExistingFields);
      state.editor.pdfBase64 = finalB64;
      state.editor._loadedB64 = '';
      state.editor.pdfDoc = null;
      state.editor.pdfDirty = true;
      state.editor.archivoNombre = finalNombre;
      state.editor.pdfEdits = [];
      state.editor.selectedEditId = null;
      state.editor.pdfUndoStack = [];
      state.editor.pdfTextBlocksCache = {};

      if (!appendFromPage) {
        if (!keepId) state.editor.plantillaId = null;
        state.editor.currentPage = 1;
        if (!keepFields) {
          state.editor.campos = [];
          state.editor.history = [];
          state.editor.selectedFieldId = null;
          actualizarBotonDeshacerEditor_();
        } else {
          pushUndoEditor_();
        }
      } else {
        pushUndoEditor_();
      }

      const targetPage = appendFromPage && appendFromPage <= (state.editor.totalPages || 1) ? appendFromPage : 1;
      await cargarPdfEnCanvasEditor(finalB64, targetPage);

      if (parts.length === 1) {
        parts[0].pages = state.editor.totalPages || 1;
        parts[0].pageStart = 1;
        parts[0].pageEnd = state.editor.totalPages || 1;
      }
      renderMultiPdfQueueEditor_();
      actualizarBannerModoEditor_();
      renderInspectorCamposEditor();

      if (keepFields) {
        renderCajasOverlayEditor();
        setEstadoEditorPdf(
          `✅ PDF reemplazado (${state.editor.totalPages} pág.) conservando ${state.editor.campos.length} campo(s). Presioná "💾 Actualizar Plantilla" para guardar.`,
          'ok'
        );
        notify('PDF reemplazado conservando tus campos. Presioná Actualizar Plantilla para guardar.', 'success');
        return;
      }

      setEstadoEditorPdf(
        `📄 PDF multipágina renderizado (${state.editor.totalPages} pág.). Analizando campos, espacios en blanco y firmas...`,
        'info'
      );
    } catch (errRender) {
      setEstadoEditorPdf(`⚠️ No se pudo renderizar vista previa en canvas (${errRender.message}).`, 'err');
      notify('Error renderizando PDF local: ' + errRender.message, 'error');
      return;
    }

    try {
      const { analisis, detectados } = await ejecutarAnalisisPdfServidor(finalB64, false);
      if (appendFromPage) {
        const nuevos = detectados
          .filter((c) => (Number(c.pagina) || 1) >= appendFromPage)
          .map((c, idx) => Object.assign({}, c, { id: `fld_add_${Date.now()}_${idx}` }));
        if (nuevos.length > 0) {
          state.editor.campos = (state.editor.campos || []).concat(nuevos);
          state.editor.selectedFieldId = nuevos[0].id;
        }
        renderCajasOverlayEditor();
        renderInspectorCamposEditor();
        setEstadoEditorPdf(
          `✅ Se anexaron PDFs correctamente (${state.editor.totalPages} pág. totales, ${nuevos.length} campo(s) nuevo(s) detectado(s)).`,
          'ok'
        );
        notify(`Plantilla lista (${state.editor.totalPages} página(s)).`, 'success');
      } else {
        state.editor.campos = detectados;
        state.editor.selectedFieldId = detectados[0] ? detectados[0].id : null;
        renderCajasOverlayEditor();
        renderInspectorCamposEditor();

        const modoTxt = analisis.ia_usada
          ? ' mediante análisis IA + reglas'
          : (analisis.metodo_analisis === 'highlights' ? ' desde resaltados amarillos' : ' por análisis automático de espacios y firmas');
        if (detectados.length > 0) {
          setEstadoEditorPdf(`✅ Se detectaron ${detectados.length} campos en ${state.editor.totalPages} pág.${modoTxt}. Podés arrastrarlos, redimensionarlos, editarlos o quitarlos libremente.`, 'ok');
          notify(`PDF listo (${state.editor.totalPages} pág.): ${detectados.length} campo(s) detectado(s).`, 'success');
        } else {
          setEstadoEditorPdf(`ℹ️ PDF cargado (${state.editor.totalPages} pág.), sin campos auto-detectados. Usá "➕ Marcar Campo Texto", "✍️ Marcar Caja Firma" o "✨ Auto-detectar IA".`, 'warn');
          notify('PDF cargado. Hacé clic en los botones superiores para marcar campos y firmas.', 'info');
        }
      }
    } catch (errAn) {
      setEstadoEditorPdf(`⚠️ PDF cargado en pantalla (${state.editor.totalPages} pág.), pero el analizador automático no pudo responder (${errAn.message}). Podés marcar los campos manualmente sobre el lienzo.`, 'warn');
    }
  }

  function actualizarBannerModoEditor_() {
    const banner = document.getElementById('bannerModoEdicionPlantilla');
    const btnGuardar = document.getElementById('btnGuardarPlantillaEditor');
    const esEdit = Boolean(state.editor.plantillaId);

    if (btnGuardar) {
      btnGuardar.textContent = esEdit ? '💾 Actualizar Plantilla' : '💾 Guardar Plantilla';
    }
    if (!banner) return;

    if (!esEdit && !state.editor.pdfBase64) {
      banner.style.display = 'none';
      banner.innerHTML = '';
      return;
    }

    const nombreCur = String((document.getElementById('inpEditPlantillaNombre') || {}).value || state.editor.archivoNombre || 'Plantilla').trim();
    banner.style.display = 'flex';
    if (esEdit) {
      banner.style.background = 'linear-gradient(135deg,#eff6ff 0%,#f0fdf4 100%)';
      banner.style.borderColor = '#93c5fd';
      banner.innerHTML =
        `<div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">` +
          `<span style="font-size:0.74rem;font-weight:800;padding:3px 9px;border-radius:9999px;background:#1d4ed8;color:#ffffff;flex-shrink:0;">MODO EDICIÓN</span>` +
          `<span style="font-size:0.8rem;font-weight:700;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Editando: <strong>${escHtml(nombreCur)}</strong> · Los cambios actualizarán esta plantilla${state.editor.pdfDirty ? ' (PDF modificado)' : ''}</span>` +
        `</div>` +
        `<div style="display:flex;gap:0.4rem;flex-wrap:wrap;flex-shrink:0;">` +
          `<button type="button" class="firmas-btn firmas-btn--xs firmas-btn-soft-blue" onclick="document.getElementById('inpPlantillaPdfReemplazar')?.click()" title="Subir otro PDF para reemplazar el documento base manteniendo esta plantilla">Reemplazar PDF base</button>` +
          `<button type="button" class="firmas-btn firmas-btn--xs" onclick="window.pasarEdicionANuevaPlantillaEditor()" title="Dejar de editar la existente y guardarlo como plantilla nueva">🆕 Convertir en nueva</button>` +
        `</div>`;
    } else {
      banner.style.background = '#f8fafc';
      banner.style.borderColor = '#cbd5e1';
      banner.innerHTML =
        `<div style="display:flex;align-items:center;gap:8px;">` +
          `<span style="font-size:0.74rem;font-weight:800;padding:3px 9px;border-radius:9999px;background:#0f2744;color:#ffffff;">🆕 NUEVA PLANTILLA</span>` +
          `<span style="font-size:0.78rem;font-weight:600;color:#475569;">Configurá nombre, campos y presioná <strong>Guardar Plantilla</strong>.</span>` +
        `</div>`;
    }
  }

  function pasarEdicionANuevaPlantillaEditor() {
    state.editor.plantillaId = null;
    state.editor.pdfDirty = true;
    const selExist = document.getElementById('selEditarPlantillaExistente');
    if (selExist) selExist.value = '';
    actualizarBannerModoEditor_();
    notify('Ahora se guardará como una plantilla nueva sin modificar la original.', 'info');
  }

  async function onReemplazarPdfPlantillaEditando(ev) {
    const inputEl = ev && ev.target;
    const files = inputEl && inputEl.files;
    if (!files || files.length === 0) return;
    if (files.length > 15) {
      notify('Podés seleccionar hasta 15 PDFs por plantilla.', 'warning');
      return;
    }
    try {
      const nuevasPartes = await leerArchivosPdfSeleccionados_(files);
      if (!nuevasPartes || !nuevasPartes.length) return;
      let keepFields = false;
      if ((state.editor.campos || []).length > 0) {
        keepFields = Boolean(global.confirm(
          `Esta plantilla tiene ${state.editor.campos.length} campo(s) configurado(s).\n\n` +
          `• Aceptar: conservar las posiciones de los campos actuales sobre el nuevo PDF\n` +
          `• Cancelar: volver a detectar campos automáticamente`
        ));
      }
      state.editor.sourcePdfParts = nuevasPartes;
      await combinarYRenderizarPartesPdfEditor_({
        preservePlantillaId: true,
        keepExistingFields: keepFields,
      });
    } catch (errRep) {
      notify('Error reemplazando PDF base: ' + errRep.message, 'error');
    } finally {
      if (inputEl) inputEl.value = '';
    }
  }

  async function leerArchivosPdfSeleccionados_(fileList) {
    const files = Array.from(fileList || []).filter(Boolean);
    if (!files.length) return [];
    const invalidos = files.filter((f) => !String(f.name || '').toLowerCase().endsWith('.pdf') && f.type !== 'application/pdf');
    if (invalidos.length > 0) {
      notify(`Solo se admiten archivos PDF válidos (inválido: "${invalidos[0].name}").`, 'warning');
      return null;
    }
    const partes = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const b64 = await fileToBase64(f);
      partes.push({
        id: `pdf_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
        name: f.name || `documento_${i + 1}.pdf`,
        base64: b64,
        pages: null,
        pageStart: null,
        pageEnd: null,
      });
    }
    return partes;
  }

  async function onArchivoPdfPlantillaSeleccionado(ev) {
    const files = ev.target && ev.target.files;
    if (!files || files.length === 0) return;
    if (files.length > 15) {
      notify('Podés seleccionar hasta 15 PDFs por plantilla.', 'warning');
      return;
    }

    setEstadoEditorPdf(files.length > 1 ? `⏳ Leyendo ${files.length} archivos PDF...` : `⏳ Cargando vista previa local de "${files[0].name}"...`, 'info');
    try {
      const nuevasPartes = await leerArchivosPdfSeleccionados_(files);
      if (!nuevasPartes || !nuevasPartes.length) return;
      state.editor.plantillaId = null;
      state.editor.pdfDirty = true;
      state.editor.sourcePdfParts = nuevasPartes;
      const selExist = document.getElementById('selEditarPlantillaExistente');
      if (selExist) selExist.value = '';

      const inpNom = document.getElementById('inpEditPlantillaNombre');
      if (inpNom && !inpNom.value.trim()) {
        const stem = (n) => String(n || '').replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
        if (nuevasPartes.length === 1) {
          inpNom.value = stem(nuevasPartes[0].name);
        } else {
          const s0 = stem(nuevasPartes[0].name);
          const s1 = stem(nuevasPartes[1].name);
          inpNom.value = `${s0} + ${s1}${nuevasPartes.length > 2 ? ` (+${nuevasPartes.length - 2})` : ''}`;
        }
      }
      await combinarYRenderizarPartesPdfEditor_();
    } catch (errRead) {
      setEstadoEditorPdf(`⚠️ No se pudieron leer los PDFs (${errRead.message}).`, 'err');
      notify('Error leyendo archivos PDF: ' + errRead.message, 'error');
    }
  }

  async function onAgregarPdfsPlantillaSeleccionado(ev) {
    const inputEl = ev && ev.target;
    const files = inputEl && inputEl.files;
    if (!files || files.length === 0) return;
    try {
      const prevPages = state.editor.pdfBase64 ? (state.editor.totalPages || 1) : 0;
      const hadCampos = Array.isArray(state.editor.campos) && state.editor.campos.length > 0;
      if ((!state.editor.sourcePdfParts || state.editor.sourcePdfParts.length === 0) && state.editor.pdfBase64) {
        state.editor.sourcePdfParts = [{
          id: `pdf_base_${Date.now()}`,
          name: state.editor.archivoNombre || 'documento_base.pdf',
          base64: state.editor.pdfBase64,
          pages: prevPages,
          pageStart: 1,
          pageEnd: prevPages,
        }];
      }
      const nuevasPartes = await leerArchivosPdfSeleccionados_(files);
      if (!nuevasPartes || !nuevasPartes.length) return;
      if ((state.editor.sourcePdfParts.length + nuevasPartes.length) > 15) {
        notify('El máximo permitido es 15 PDFs por plantilla.', 'warning');
        return;
      }
      state.editor.sourcePdfParts = (state.editor.sourcePdfParts || []).concat(nuevasPartes);
      await combinarYRenderizarPartesPdfEditor_(
        prevPages > 0 && hadCampos
          ? { appendFromPage: prevPages + 1, preservePlantillaId: true }
          : { preservePlantillaId: Boolean(state.editor.plantillaId) }
      );
    } catch (errAdd) {
      notify('Error agregando PDF: ' + errAdd.message, 'error');
    } finally {
      if (inputEl) inputEl.value = '';
    }
  }

  async function moverPartePdfEditor(idx, delta) {
    const parts = Array.isArray(state.editor.sourcePdfParts) ? state.editor.sourcePdfParts : [];
    const targetIdx = idx + delta;
    if (idx < 0 || idx >= parts.length || targetIdx < 0 || targetIdx >= parts.length) return;
    if ((state.editor.campos || []).length > 0) {
      if (!global.confirm('Al cambiar el orden de los PDFs cambiarán los números de página y se volverán a detectar los campos. ¿Continuar?')) {
        return;
      }
    }
    const next = parts.slice();
    const tmp = next[idx];
    next[idx] = next[targetIdx];
    next[targetIdx] = tmp;
    state.editor.sourcePdfParts = next;
    await combinarYRenderizarPartesPdfEditor_({ preservePlantillaId: Boolean(state.editor.plantillaId) });
  }

  async function quitarPartePdfEditor(idx) {
    const parts = Array.isArray(state.editor.sourcePdfParts) ? state.editor.sourcePdfParts : [];
    if (idx < 0 || idx >= parts.length) return;
    if ((state.editor.campos || []).length > 0 && parts.length > 1) {
      if (!global.confirm('Al quitar este PDF cambiarán las páginas de la plantilla y se volverán a detectar los campos. ¿Continuar?')) {
        return;
      }
    }
    const next = parts.slice();
    next.splice(idx, 1);
    state.editor.sourcePdfParts = next;
    await combinarYRenderizarPartesPdfEditor_({ preservePlantillaId: Boolean(state.editor.plantillaId) });
  }

  async function cargarPlantillaEnEditor(plantillaId) {
    if (!plantillaId) {
      actualizarBannerModoEditor_();
      return;
    }
    setEstadoEditorPdf('⏳ Descargando plantilla guardada...', 'info');
    try {
      const res = await apiFetchJson(`/api/firmas/plantillas/${encodeURIComponent(plantillaId)}/pdf`, { method: 'GET' });
      const tpl = res.plantilla || {};
      state.editor.plantillaId = tpl.id;
      state.editor.pdfDirty = false;
      state.editor.pdfBase64 = res.pdfBase64;
      state.editor._loadedB64 = '';
      state.editor.pdfDoc = null;
      state.editor.sourcePdfParts = [];
      state.editor.archivoNombre = tpl.archivo_nombre || 'plantilla.pdf';
      state.editor.totalPages = tpl.paginas || 1;
      state.editor.currentPage = 1;
      state.editor.campos = Array.isArray(tpl.campos_json) ? JSON.parse(JSON.stringify(tpl.campos_json)) : [];
      state.editor.history = [];
      state.editor.selectedFieldId = state.editor.campos[0] ? state.editor.campos[0].id : null;
      state.editor.pdfEdits = [];
      state.editor.selectedEditId = null;
      state.editor.pdfUndoStack = [];
      state.editor.pdfTextBlocksCache = {};
      actualizarBotonDeshacerEditor_();

      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
      const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
      setVal('inpEditPlantillaNombre', tpl.nombre);
      setVal('selEditPlantillaCategoria', tpl.categoria || 'GENERAL');
      setVal('inpEditPlantillaDesc', tpl.descripcion || '');
      const vals = tpl.validaciones_json || {};
      setChk('chkValFirmaOlografa', vals.firma_olografa !== false);
      setChk('chkValDeclaracionUif', vals.declaracion_uif !== false);
      setChk('chkValTaparResaltados', vals.tapar_resaltados !== false);
      setChk('chkValRequiereSelloPng', vals.requiere_sello_png);
      setChk('chkValGpsObligatorio', vals.gps_obligatorio);
      setChk('chkValDniFrenteDorso', vals.dni_frente_dorso);
      const tplSimpleEd = Boolean(vals.selfie_simple) && !vals.selfie_voz_consentimiento;
      setChk('chkValSelfieSimple', tplSimpleEd);
      setChk('chkValSelfieLiveness', !tplSimpleEd && Boolean(vals.selfie_liveness));
      setChk('chkValSelfieVozConsentimiento', vals.selfie_voz_consentimiento);
      const pinEmail = Boolean(vals.requiere_pin_email);
      const pinWa = Object.prototype.hasOwnProperty.call(vals, 'requiere_pin_whatsapp')
        ? Boolean(vals.requiere_pin_whatsapp)
        : (Boolean(vals.requiere_pin_otp) && !pinEmail);
      setChk('chkValRequierePinOtp', pinWa);
      setChk('chkValRequierePinEmail', pinEmail);
      setChk('chkValMetamapActivo', Boolean(vals.metamap_habilitado));

      await cargarPdfEnCanvasEditor(res.pdfBase64, 1);
      renderMultiPdfQueueEditor_();
      actualizarBannerModoEditor_();
      renderInspectorCamposEditor();
      setEstadoEditorPdf(`✅ Plantilla "${tpl.nombre}" cargada para edición (${state.editor.campos.length} campos). Modificá lo que necesites y tocá "💾 Actualizar Plantilla".`, 'ok');
    } catch (err) {
      setEstadoEditorPdf(`❌ Error cargando plantilla: ${err.message}`, 'err');
      notify('Error cargando plantilla: ' + err.message, 'error');
    }
  }

  function sincronizarSelectZoomEditor() {
    const sel = document.getElementById('selEditorZoomPct');
    if (!sel) return;
    const zVal = Number((state.editor.zoom || 1.0).toFixed(2));
    const optExist = Array.from(sel.options).find((o) => Math.abs(parseFloat(o.value) - zVal) < 0.015);
    if (optExist) {
      sel.value = optExist.value;
    } else {
      let custom = sel.querySelector('option[data-custom-zoom="1"]');
      if (!custom) {
        custom = document.createElement('option');
        custom.setAttribute('data-custom-zoom', '1');
        sel.appendChild(custom);
      }
      custom.value = String(zVal);
      custom.textContent = `${Math.round(zVal * 100)}%`;
      sel.value = custom.value;
    }
  }

  async function cargarPdfEnCanvasEditor(b64, pageNum) {
    const canvas = document.getElementById('canvasEditorPlantillaPdf');
    const lblPag = document.getElementById('lblEditorPaginaActual');
    const frame = document.getElementById('editorPdfPageFrame');
    if (!canvas || !b64) return;
    if (!state.editor.pdfDoc || state.editor._loadedB64 !== b64) {
      state.editor.pdfDoc = await cargarDocumentoPdfJs(base64ToUint8Array(b64));
      state.editor._loadedB64 = b64;
      state.editor.totalPages = state.editor.pdfDoc.numPages || 1;
    }
    const pag = Math.max(1, Math.min(pageNum, state.editor.totalPages));
    state.editor.currentPage = pag;
    if (lblPag) lblPag.textContent = `Página ${pag} de ${state.editor.totalPages}`;

    if (state.editor._renderTask && typeof state.editor._renderTask.cancel === 'function') {
      try { state.editor._renderTask.cancel(); } catch (_e) {}
      state.editor._renderTask = null;
    }

    const page = await state.editor.pdfDoc.getPage(pag);
    const zoom = Math.max(0.4, Math.min(3.0, Number(state.editor.zoom || 1.0)));
    state.editor.zoom = zoom;
    sincronizarSelectZoomEditor();

    const baseVp = page.getViewport({ scale: 1.25 });
    state.editor._baseViewportW = baseVp.width;
    const ptVp = page.getViewport({ scale: 1.0 });
    state.editor._pdfPageWidthPt = ptVp.width || 595.28;

    const cssScale = 1.25 * zoom;
    state.editor._cssScale = cssScale;
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    const vpCss = page.getViewport({ scale: cssScale });
    const vpRender = page.getViewport({ scale: cssScale * dpr });

    const cssW = Math.max(120, Math.round(vpCss.width));
    const cssH = Math.max(120, Math.round(vpCss.height));
    state.editor._canvasCssW = cssW;
    canvas.width = Math.max(120, Math.round(vpRender.width));
    canvas.height = Math.max(120, Math.round(vpRender.height));
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    if (frame) {
      frame.style.width = `${cssW}px`;
      frame.style.height = `${cssH}px`;
    }

    const ctx2d = canvas.getContext('2d');
    const renderTask = page.render({ canvasContext: ctx2d, viewport: vpRender });
    state.editor._renderTask = renderTask;
    try {
      await renderTask.promise;
    } catch (errRender) {
      if (!errRender || errRender.name !== 'RenderingCancelledException') throw errRender;
      return;
    } finally {
      if (state.editor._renderTask === renderTask) state.editor._renderTask = null;
    }
    renderCajasOverlayEditor();
    sincronizarControlesPaginaEditor_();
  }

  function setZoomEditorPdf(newZoom, anchorRatio) {
    const z = Math.max(0.4, Math.min(3.0, Number(newZoom || 1.0)));
    const prevZ = Number(state.editor.zoom || 1.0);
    state.editor.zoom = Number(z.toFixed(2));
    sincronizarSelectZoomEditor();
    if (!state.editor.pdfBase64) return;

    const wrap = document.getElementById('editorPdfScrollWrap');
    let rx = 0.5, ry = 0.5;
    if (wrap && wrap.scrollWidth > 0 && wrap.scrollHeight > 0) {
      if (anchorRatio && typeof anchorRatio.rx === 'number') {
        rx = anchorRatio.rx;
        ry = anchorRatio.ry;
      } else {
        rx = (wrap.scrollLeft + wrap.clientWidth * 0.5) / wrap.scrollWidth;
        ry = (wrap.scrollTop + wrap.clientHeight * 0.5) / wrap.scrollHeight;
      }
    }

    Promise.resolve(cargarPdfEnCanvasEditor(state.editor.pdfBase64, state.editor.currentPage)).then(() => {
      if (wrap && Math.abs(state.editor.zoom - prevZ) > 0.005) {
        wrap.scrollLeft = Math.max(0, Math.round(rx * wrap.scrollWidth - wrap.clientWidth * 0.5));
        wrap.scrollTop = Math.max(0, Math.round(ry * wrap.scrollHeight - wrap.clientHeight * 0.5));
      }
    });
  }

  function zoomEditorPdf(delta) {
    const cur = Number(state.editor.zoom || 1.0);
    setZoomEditorPdf(cur + Number(delta || 0));
  }

  function ajustarZoomEditorPdf() {
    const wrap = document.getElementById('editorPdfScrollWrap');
    const baseW = Number(state.editor._baseViewportW || 0);
    if (!wrap || !baseW) {
      setZoomEditorPdf(1.0);
      return;
    }
    const availW = Math.max(260, wrap.clientWidth - 28);
    setZoomEditorPdf(availW / baseW);
  }

  function toggleVistaLimpiaEditor(checked) {
    state.editor.vistaLimpia = !!checked;
    renderCajasOverlayEditor();
  }

  function toggleVistaEjemploEditor(checked) {
    state.editor.vistaEjemplo = !!checked;
    const chk = document.getElementById('chkEditorVistaEjemplo');
    if (chk && chk.checked !== !!checked) chk.checked = !!checked;
    renderCajasOverlayEditor();
  }

  function obtenerTextoEjemploCampo_(c) {
    if (!c || c.tipo === 'firma' || c.tipo === 'sello' || c.tipo === 'borrador' || c.origen_campo === 'campo_vacio' || c.origen_campo === 'sello_institucional') {
      return '';
    }
    if (String(c.texto_ejemplo || '').trim()) return String(c.texto_ejemplo).trim();
    if (String(c.valor_manual || '').trim()) return String(c.valor_manual).trim();
    const orig = String(c.origen_campo || '').trim();
    const ejemplos = {
      'solicitante.nombre': 'RAMIREZ JUAN CARLOS',
      'solicitante.dni': '32.456.789',
      'solicitante.cuil': '20-32456789-4',
      'solicitante.domicilio': 'AV. RAMIREZ 2450, PARANA',
      'solicitante.localidad': 'PARANA, ENTRE RIOS',
      'solicitante.telefono': '343-4551234',
      'solicitante.email': 'juan.ramirez@ejemplo.com',
      'solicitante.fechaNacimiento': '15/08/1986',
      'solicitante.sexo': 'M',
      'solicitante.cbu': '0110599520000012345678',
      'solicitante.banco': 'BANCO DE LA NACION ARGENTINA',
      'solicitante.legajo': '10452',
      'solicitante.tarjetaSidecreerNumero': '5895 6200 1234 5678',
      'solicitante.tarjetaSidecreerTitular': 'RAMIREZ JUAN CARLOS',
      'solicitante.tarjetaSidecreerVencimiento': '08/29',
      'solicitante.tarjetaSidecreerCodigo': '482',
      'prestamo.monto': '$ 450.000,00',
      'prestamo.monto_letras': 'CUATROCIENTOS CINCUENTA MIL',
      'prestamo.cuotas': '12',
      'prestamo.valor_cuota': '$ 52.300,00',
      'prestamo.tna': '53,69%',
      'prestamo.organizacion': 'FEDEM',
      'prestamo.linea': 'PROVINCIAL',
      'fecha.hoy': '02/12/2026',
      'fecha.dia': '02',
      'fecha.mes': 'DICIEMBRE',
      'fecha.anio': '2026',
    };
    if (ejemplos[orig]) return ejemplos[orig];
    return c.etiqueta ? `${c.etiqueta} (Ejemplo)` : 'Texto de ejemplo';
  }

  function cambiarPaginaEditor(delta) {
    if (!state.editor.pdfBase64) return;
    const next = Math.max(1, Math.min(state.editor.totalPages, state.editor.currentPage + delta));
    if (next !== state.editor.currentPage) {
      cargarPdfEnCanvasEditor(state.editor.pdfBase64, next);
    }
  }

  function bytesToBase64Pdf_(u8) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < u8.length; i += chunk) {
      bin += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function pushPdfUndoEditor_() {
    if (!state.editor.pdfBase64) return;
    if (!Array.isArray(state.editor.pdfUndoStack)) state.editor.pdfUndoStack = [];
    state.editor.pdfUndoStack.push({
      pdfBase64: state.editor.pdfBase64,
      campos: JSON.parse(JSON.stringify(state.editor.campos || [])),
      pdfEdits: JSON.parse(JSON.stringify(state.editor.pdfEdits || [])),
      currentPage: state.editor.currentPage || 1,
    });
    if (state.editor.pdfUndoStack.length > 8) state.editor.pdfUndoStack.shift();
  }

  async function agregarHojaBlancoEditorPdf() {
    if (!state.editor.pdfBase64) return notify('Primero cargá un PDF en el editor.', 'warning');
    if (typeof PDFLib === 'undefined' || !PDFLib.PDFDocument) return notify('Librería PDFLib no disponible.', 'error');
    try {
      pushPdfUndoEditor_();
      const rawB64 = state.editor.pdfBase64.includes(',') ? state.editor.pdfBase64.split(',')[1] : state.editor.pdfBase64;
      const pdfDoc = await PDFLib.PDFDocument.load(Uint8Array.from(atob(rawB64), (c) => c.charCodeAt(0)));
      const insertIdx = Math.min(pdfDoc.getPageCount(), Math.max(0, state.editor.currentPage));
      pdfDoc.insertPage(insertIdx, [595.28, 841.89]);
      (state.editor.campos || []).forEach((c) => {
        if (Number(c.pagina || 1) > state.editor.currentPage) c.pagina = Number(c.pagina) + 1;
      });
      (state.editor.pdfEdits || []).forEach((e) => {
        if (Number(e.pagina || 1) > state.editor.currentPage) e.pagina = Number(e.pagina) + 1;
      });
      const outBytes = await pdfDoc.save();
      const newB64 = 'data:application/pdf;base64,' + bytesToBase64Pdf_(outBytes);
      state.editor.pdfBase64 = newB64;
      state.editor.pdfDirty = true;
      state.editor.pdfTextBlocksCache = {};
      await cargarPdfEnCanvasEditor(newB64, insertIdx + 1);
      renderInspectorCamposEditor();
      notify('Hoja A4 en blanco añadida correctamente.', 'success');
    } catch (e) {
      notify('No se pudo añadir la hoja: ' + (e.message || e), 'error');
    }
  }

  async function insertarHojasDesdePdfEditor(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (inputEl) inputEl.value = '';
    if (!file) return;
    if (!state.editor.pdfBase64) return notify('Primero cargá un PDF base en el editor.', 'warning');
    if (typeof PDFLib === 'undefined' || !PDFLib.PDFDocument) return notify('Librería PDFLib no disponible.', 'error');
    try {
      pushPdfUndoEditor_();
      const rawB64 = state.editor.pdfBase64.includes(',') ? state.editor.pdfBase64.split(',')[1] : state.editor.pdfBase64;
      const pdfDoc = await PDFLib.PDFDocument.load(Uint8Array.from(atob(rawB64), (c) => c.charCodeAt(0)));
      const srcBuf = await file.arrayBuffer();
      const srcDoc = await PDFLib.PDFDocument.load(srcBuf);
      const copied = await pdfDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      const insertIdx = Math.min(pdfDoc.getPageCount(), Math.max(0, state.editor.currentPage));
      copied.forEach((p, idx) => pdfDoc.insertPage(insertIdx + idx, p));
      (state.editor.campos || []).forEach((c) => {
        if (Number(c.pagina || 1) > state.editor.currentPage) c.pagina = Number(c.pagina) + copied.length;
      });
      (state.editor.pdfEdits || []).forEach((e) => {
        if (Number(e.pagina || 1) > state.editor.currentPage) e.pagina = Number(e.pagina) + copied.length;
      });
      const outBytes = await pdfDoc.save();
      const newB64 = 'data:application/pdf;base64,' + bytesToBase64Pdf_(outBytes);
      state.editor.pdfBase64 = newB64;
      state.editor.pdfDirty = true;
      state.editor.pdfTextBlocksCache = {};
      await cargarPdfEnCanvasEditor(newB64, insertIdx + 1);
      renderInspectorCamposEditor();
      notify(`Se insertaron ${copied.length} hoja(s) desde "${file.name}".`, 'success');
    } catch (e) {
      notify('No se pudieron insertar hojas del PDF: ' + (e.message || e), 'error');
    }
  }

  async function eliminarHojaActualEditorPdf() {
    if (!state.editor.pdfBase64) return notify('Primero cargá un PDF en el editor.', 'warning');
    if (state.editor.totalPages <= 1) return notify('El PDF debe conservar al menos 1 página.', 'warning');
    if (!confirm(`¿Eliminar la página ${state.editor.currentPage} de ${state.editor.totalPages}? Los campos y ediciones en esta página también se quitarán.`)) return;
    if (typeof PDFLib === 'undefined' || !PDFLib.PDFDocument) return notify('Librería PDFLib no disponible.', 'error');
    try {
      pushPdfUndoEditor_();
      const rawB64 = state.editor.pdfBase64.includes(',') ? state.editor.pdfBase64.split(',')[1] : state.editor.pdfBase64;
      const pdfDoc = await PDFLib.PDFDocument.load(Uint8Array.from(atob(rawB64), (c) => c.charCodeAt(0)));
      const delPage = state.editor.currentPage;
      pdfDoc.removePage(delPage - 1);
      state.editor.campos = (state.editor.campos || [])
        .filter((c) => Number(c.pagina || 1) !== delPage)
        .map((c) => (Number(c.pagina || 1) > delPage ? Object.assign({}, c, { pagina: Number(c.pagina) - 1 }) : c));
      state.editor.pdfEdits = (state.editor.pdfEdits || [])
        .filter((e) => Number(e.pagina || 1) !== delPage)
        .map((e) => (Number(e.pagina || 1) > delPage ? Object.assign({}, e, { pagina: Number(e.pagina) - 1 }) : e));
      if (state.editor.selectedFieldId && !state.editor.campos.some((c) => c.id === state.editor.selectedFieldId)) {
        state.editor.selectedFieldId = null;
      }
      if (state.editor.selectedEditId && !state.editor.pdfEdits.some((e) => e.id === state.editor.selectedEditId)) {
        state.editor.selectedEditId = null;
      }
      const outBytes = await pdfDoc.save();
      const newB64 = 'data:application/pdf;base64,' + bytesToBase64Pdf_(outBytes);
      state.editor.pdfBase64 = newB64;
      state.editor.pdfDirty = true;
      state.editor.pdfTextBlocksCache = {};
      const nextPage = Math.min(delPage, pdfDoc.getPageCount());
      await cargarPdfEnCanvasEditor(newB64, nextPage);
      renderInspectorCamposEditor();
      notify(`Página ${delPage} eliminada correctamente.`, 'success');
    } catch (e) {
      notify('No se pudo eliminar la página: ' + (e.message || e), 'error');
    }
  }

  function sincronizarControlesPaginaEditor_() {
    const tot = Math.max(1, Number(state.editor.totalPages || 1));
    const cur = Math.max(1, Math.min(tot, Number(state.editor.currentPage || 1)));
    const hasPdf = Boolean(state.editor && state.editor.pdfBase64);
    const sel = document.getElementById('selEditorCambiarNumHoja');
    if (sel) {
      let opts = '';
      for (let i = 1; i <= tot; i += 1) {
        opts += `<option value="${i}" ${i === cur ? 'selected' : ''}>Hoja → Pág. ${i}</option>`;
      }
      sel.innerHTML = opts;
      sel.disabled = !hasPdf || tot <= 1;
    }
    const btnIzq = document.getElementById('btnMoverHojaIzqEditor');
    if (btnIzq) btnIzq.disabled = !hasPdf || tot <= 1 || cur <= 1;
    const btnDer = document.getElementById('btnMoverHojaDerEditor');
    if (btnDer) btnDer.disabled = !hasPdf || tot <= 1 || cur >= tot;
    const btnOrd = document.getElementById('btnOrdenarPaginasEditor');
    if (btnOrd) btnOrd.disabled = !hasPdf || tot <= 1;
    const btnRot = document.getElementById('btnRotarHojaEditor');
    if (btnRot) btnRot.disabled = !hasPdf;
    const btnDup = document.getElementById('btnDuplicarHojaEditor');
    if (btnDup) btnDup.disabled = !hasPdf;

    const pendingCount = (state.editor.pdfEdits || []).length;
    const btnAp = document.getElementById('btnAplicarEdicionesPdf');
    if (btnAp) {
      btnAp.disabled = !hasPdf || pendingCount === 0;
      btnAp.textContent = pendingCount > 0 ? `🧱 Aplicar (${pendingCount}) al PDF` : '🧱 Aplicar al PDF';
    }
    const btnUndoPdf = document.getElementById('btnDeshacerPdfEditor');
    if (btnUndoPdf) {
      const nUndo = (state.editor.pdfUndoStack || []).length;
      btnUndoPdf.disabled = nUndo === 0;
      btnUndoPdf.title = nUndo > 0
        ? `Revertir la última modificación aplicada al PDF (${nUndo} disponible${nUndo === 1 ? '' : 's'})`
        : 'Revertir la última modificación aplicada al PDF base';
    }
  }

  async function aplicarNuevoOrdenPaginasEditorPdf_(newOrderOldPages, focusOldPage) {
    if (!state.editor.pdfBase64) return notify('Primero cargá un PDF en el editor.', 'warning');
    if (typeof PDFLib === 'undefined' || !PDFLib.PDFDocument) return notify('Librería PDFLib no disponible.', 'error');
    const tot = Math.max(1, Number(state.editor.totalPages || 1));
    const orden = Array.isArray(newOrderOldPages) ? newOrderOldPages.map((x) => Number(x)) : [];
    if (orden.length !== tot || new Set(orden).size !== tot || orden.some((p) => p < 1 || p > tot || !Number.isInteger(p))) {
      return notify('El nuevo orden de páginas no es válido.', 'error');
    }
    if (orden.every((p, idx) => p === idx + 1)) {
      return false;
    }
    try {
      pushPdfUndoEditor_();
      const rawB64 = state.editor.pdfBase64.includes(',') ? state.editor.pdfBase64.split(',')[1] : state.editor.pdfBase64;
      const srcDoc = await PDFLib.PDFDocument.load(Uint8Array.from(atob(rawB64), (c) => c.charCodeAt(0)));
      const outDoc = await PDFLib.PDFDocument.create();
      const copied = await outDoc.copyPages(srcDoc, orden.map((p) => p - 1));
      copied.forEach((p) => outDoc.addPage(p));
      const outBytes = await outDoc.save();
      const newB64 = 'data:application/pdf;base64,' + bytesToBase64Pdf_(outBytes);

      const oldToNew = {};
      orden.forEach((oldPag, idx) => {
        oldToNew[oldPag] = idx + 1;
      });
      (state.editor.campos || []).forEach((c) => {
        const oldP = Number(c.pagina || 1);
        if (oldToNew[oldP]) c.pagina = oldToNew[oldP];
      });
      (state.editor.pdfEdits || []).forEach((e) => {
        const oldP = Number(e.pagina || 1);
        if (oldToNew[oldP]) e.pagina = oldToNew[oldP];
      });

      state.editor.pdfBase64 = newB64;
      state.editor._loadedB64 = '';
      state.editor.pdfDoc = null;
      state.editor.pdfDirty = true;
      state.editor.sourcePdfParts = [];
      state.editor.pdfTextBlocksCache = {};
      renderMultiPdfQueueEditor_();

      const nextFocus = oldToNew[Number(focusOldPage || state.editor.currentPage || 1)] || 1;
      await cargarPdfEnCanvasEditor(newB64, nextFocus);
      renderInspectorCamposEditor();
      return true;
    } catch (e) {
      notify('No se pudo reordenar las páginas: ' + (e.message || e), 'error');
      return false;
    }
  }

  async function moverHojaActualAPaginaEditorPdf(targetPageRaw) {
    if (!state.editor.pdfBase64) return notify('Primero cargá un PDF en el editor.', 'warning');
    const tot = Math.max(1, Number(state.editor.totalPages || 1));
    if (tot <= 1) return notify('El PDF tiene una sola página.', 'info');
    const cur = Math.max(1, Math.min(tot, Number(state.editor.currentPage || 1)));
    const target = Math.max(1, Math.min(tot, Number(targetPageRaw) || cur));
    if (target === cur) {
      sincronizarControlesPaginaEditor_();
      return;
    }
    const order = Array.from({ length: tot }, (_, i) => i + 1);
    const [moved] = order.splice(cur - 1, 1);
    order.splice(target - 1, 0, moved);
    const ok = await aplicarNuevoOrdenPaginasEditorPdf_(order, cur);
    if (ok) {
      notify(`Hoja movida de la página ${cur} a la página ${target} (campos actualizados).`, 'success');
    } else {
      sincronizarControlesPaginaEditor_();
    }
  }

  async function moverHojaActualDeltaEditorPdf(delta) {
    const tot = Math.max(1, Number(state.editor.totalPages || 1));
    const cur = Math.max(1, Math.min(tot, Number(state.editor.currentPage || 1)));
    const target = Math.max(1, Math.min(tot, cur + Number(delta || 0)));
    if (target === cur) return;
    await moverHojaActualAPaginaEditorPdf(target);
  }

  async function abrirModalOrdenarPaginasEditorPdf() {
    if (!state.editor.pdfBase64) return notify('Primero cargá un PDF en el editor.', 'warning');
    const tot = Math.max(1, Number(state.editor.totalPages || 1));
    if (tot <= 1) return notify('El documento tiene solo 1 página; agregá más hojas o PDFs para reordenar.', 'info');

    let ov = document.getElementById('modalOrdenarPaginasEditorOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'modalOrdenarPaginasEditorOverlay';
      ov.className = 'firmas-ficha-overlay';
      ov.style.cssText = 'position:fixed;inset:0;z-index:1060;background:rgba(15,23,42,0.68);backdrop-filter:blur(3px);display:none;align-items:center;justify-content:center;padding:1rem;';
      ov.addEventListener('click', (ev) => {
        if (ev.target === ov) ov.style.display = 'none';
      });
      document.body.appendChild(ov);
    }

    if (!state.editor.pdfDoc || state.editor._loadedB64 !== state.editor.pdfBase64) {
      state.editor.pdfDoc = await cargarDocumentoPdfJs(base64ToUint8Array(state.editor.pdfBase64));
      state.editor._loadedB64 = state.editor.pdfBase64;
    }

    let workingOrder = Array.from({ length: tot }, (_, i) => i + 1);
    const thumbCache = {};
    const fieldsPerOldPage = {};
    (state.editor.campos || []).forEach((c) => {
      const p = Number(c.pagina || 1);
      fieldsPerOldPage[p] = (fieldsPerOldPage[p] || 0) + 1;
    });

    const renderThumbs = async () => {
      for (const oldP of workingOrder) {
        if (!thumbCache[oldP] && state.editor.pdfDoc) {
          try {
            const page = await state.editor.pdfDoc.getPage(oldP);
            const vp = page.getViewport({ scale: 0.42 });
            const cv = document.createElement('canvas');
            cv.width = Math.max(60, Math.round(vp.width));
            cv.height = Math.max(80, Math.round(vp.height));
            await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
            thumbCache[oldP] = cv.toDataURL('image/png');
          } catch (_e) {
            thumbCache[oldP] = '';
          }
        }
        const imgEl = ov.querySelector(`[data-thumb-old-page="${oldP}"]`);
        if (imgEl && thumbCache[oldP]) {
          imgEl.src = thumbCache[oldP];
        }
      }
    };

    const renderModal = () => {
      const changed = !workingOrder.every((p, idx) => p === idx + 1);
      const cardsHtml = workingOrder.map((oldP, idx) => {
        const newP = idx + 1;
        const isCurrent = oldP === state.editor.currentPage;
        const cnt = fieldsPerOldPage[oldP] || 0;
        const pageOpts = Array.from({ length: tot }, (_, k) => {
          const pDest = k + 1;
          return `<option value="${pDest}" ${pDest === newP ? 'selected' : ''}>Pág. ${pDest}</option>`;
        }).join('');
        return `
          <div class="firmas-page-order-card${isCurrent ? ' is-current' : ''}" draggable="true" data-card-idx="${idx}" data-old-page="${oldP}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;">
              <span style="font-size:0.78rem;font-weight:800;color:#0f2744;">Pág. ${newP}${oldP !== newP ? ` <span style="color:#0369a1;font-weight:700;">(antes ${oldP})</span>` : ''}</span>
              ${cnt > 0 ? `<span style="font-size:0.66rem;font-weight:700;padding:1px 6px;border-radius:9999px;background:#fef3c7;color:#92400e;">${cnt} campo${cnt === 1 ? '' : 's'}</span>` : '<span style="font-size:0.66rem;color:#64748b;">Sin campos</span>'}
            </div>
            <div class="firmas-page-order-thumb">
              <img data-thumb-old-page="${oldP}" src="${thumbCache[oldP] || ''}" alt="Vista previa hoja ${oldP}" />
            </div>
            <div style="display:flex;align-items:center;gap:4px;justify-content:space-between;">
              <button type="button" class="firmas-btn firmas-btn--xs" data-act="prev" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Mover hoja a página anterior">←</button>
              <select class="firmas-select firmas-select--sm" data-act="jump" data-idx="${idx}" aria-label="Cambiar número de página de la hoja ${oldP}" style="height:28px;padding:0 6px;font-size:0.73rem;font-weight:700;flex:1;min-width:0;">${pageOpts}</select>
              <button type="button" class="firmas-btn firmas-btn--xs" data-act="next" data-idx="${idx}" ${idx === tot - 1 ? 'disabled' : ''} title="Mover hoja a página siguiente">→</button>
            </div>
          </div>
        `;
      }).join('');

      ov.innerHTML = `
        <div class="firmas-ficha-dialog" style="max-width:980px;">
          <div class="firmas-ficha-header">
            <div>
              <div style="font-size:1.02rem;font-weight:800;">Ordenar Páginas y Cambiar Número de Hoja</div>
              <div style="font-size:0.77rem;color:var(--text-muted);margin-top:3px;">Arrastrá las hojas, usá las flechas o elegí el nuevo número de página. Los campos mapeados acompañan automáticamente a su hoja.</div>
            </div>
            <button type="button" id="btnCerrarModalOrdenPaginas" class="wiki-btn-close" aria-label="Cerrar organizador de páginas" style="width:34px;height:34px;font-size:0.95rem;">×</button>
          </div>
          <div class="firmas-ficha-body">
            <div class="firmas-page-order-grid">${cardsHtml}</div>
          </div>
          <div class="firmas-ficha-actions" style="justify-content:space-between;border-top:1px solid #e2e8f0;border-bottom:none;">
            <button type="button" id="btnResetOrdenPaginas" class="firmas-btn firmas-btn--sm" ${!changed ? 'disabled' : ''}>↺ Restablecer orden original</button>
            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
              <button type="button" id="btnCancelarOrdenPaginas" class="firmas-btn firmas-btn--sm">Cancelar</button>
              <button type="button" id="btnAplicarOrdenPaginas" class="firmas-btn firmas-btn--sm firmas-btn-emerald" ${!changed ? 'disabled' : ''}>✅ Aplicar Nuevo Orden</button>
            </div>
          </div>
        </div>
      `;

      const closeBtn = ov.querySelector('#btnCerrarModalOrdenPaginas');
      const cancelBtn = ov.querySelector('#btnCancelarOrdenPaginas');
      const resetBtn = ov.querySelector('#btnResetOrdenPaginas');
      const applyBtn = ov.querySelector('#btnAplicarOrdenPaginas');
      if (closeBtn) closeBtn.onclick = () => { ov.style.display = 'none'; };
      if (cancelBtn) cancelBtn.onclick = () => { ov.style.display = 'none'; };
      if (resetBtn) {
        resetBtn.onclick = () => {
          workingOrder = Array.from({ length: tot }, (_, i) => i + 1);
          renderModal();
        };
      }
      if (applyBtn) {
        applyBtn.onclick = async () => {
          applyBtn.disabled = true;
          applyBtn.textContent = '⏳ Reordenando PDF...';
          const ok = await aplicarNuevoOrdenPaginasEditorPdf_(workingOrder, state.editor.currentPage);
          ov.style.display = 'none';
          if (ok) notify(`Orden de ${tot} páginas actualizado correctamente.`, 'success');
        };
      }

      ov.querySelectorAll('button[data-act]').forEach((b) => {
        b.addEventListener('click', () => {
          const idx = Number(b.getAttribute('data-idx'));
          const act = b.getAttribute('data-act');
          const dest = act === 'prev' ? idx - 1 : idx + 1;
          if (dest < 0 || dest >= tot) return;
          const [item] = workingOrder.splice(idx, 1);
          workingOrder.splice(dest, 0, item);
          renderModal();
        });
      });

      ov.querySelectorAll('select[data-act="jump"]').forEach((selEl) => {
        selEl.addEventListener('change', () => {
          const idx = Number(selEl.getAttribute('data-idx'));
          const destIdx = Math.max(0, Math.min(tot - 1, (Number(selEl.value) || 1) - 1));
          if (destIdx === idx) return;
          const [item] = workingOrder.splice(idx, 1);
          workingOrder.splice(destIdx, 0, item);
          renderModal();
        });
      });

      let dragFromIdx = null;
      ov.querySelectorAll('.firmas-page-order-card').forEach((card) => {
        card.addEventListener('dragstart', (ev) => {
          dragFromIdx = Number(card.getAttribute('data-card-idx'));
          card.classList.add('is-dragging');
          if (ev.dataTransfer) {
            ev.dataTransfer.effectAllowed = 'move';
            ev.dataTransfer.setData('text/plain', String(dragFromIdx));
          }
        });
        card.addEventListener('dragend', () => {
          card.classList.remove('is-dragging');
          ov.querySelectorAll('.firmas-page-order-card').forEach((c2) => c2.classList.remove('is-drop-target'));
        });
        card.addEventListener('dragover', (ev) => {
          ev.preventDefault();
          if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
          card.classList.add('is-drop-target');
        });
        card.addEventListener('dragleave', () => {
          card.classList.remove('is-drop-target');
        });
        card.addEventListener('drop', (ev) => {
          ev.preventDefault();
          card.classList.remove('is-drop-target');
          const toIdx = Number(card.getAttribute('data-card-idx'));
          if (dragFromIdx === null || Number.isNaN(dragFromIdx) || dragFromIdx === toIdx) return;
          const [item] = workingOrder.splice(dragFromIdx, 1);
          workingOrder.splice(toIdx, 0, item);
          dragFromIdx = null;
          renderModal();
        });
      });

      renderThumbs();
    };

    ov.style.display = 'flex';
    renderModal();
  }

  async function moverCampoAPaginaEditor(targetPageRaw) {
    const c = state.editor.campos.find((x) => x.id === state.editor.selectedFieldId);
    if (!c) return;
    const tot = Math.max(1, Number(state.editor.totalPages || 1));
    const dest = Math.max(1, Math.min(tot, Number(targetPageRaw) || 1));
    if (Number(c.pagina || 1) === dest) return;
    pushUndoEditor_();
    c.pagina = dest;
    if (state.editor.pdfBase64 && dest !== state.editor.currentPage) {
      await cargarPdfEnCanvasEditor(state.editor.pdfBase64, dest);
    } else {
      renderCajasOverlayEditor();
    }
    renderInspectorCamposEditor();
    notify(`Campo movido a la página ${dest}.`, 'info');
  }

  async function deshacerEdicionPdfBaseEditor() {
    const stack = state.editor.pdfUndoStack || [];
    if (stack.length === 0) {
      notify('No hay cambios previos al PDF para deshacer.', 'info');
      return;
    }
    const snap = stack.pop();
    if (!snap || !snap.pdfBase64) return;
    state.editor.pdfBase64 = snap.pdfBase64;
    state.editor.campos = Array.isArray(snap.campos) ? snap.campos : [];
    state.editor.pdfEdits = Array.isArray(snap.pdfEdits) ? snap.pdfEdits : [];
    state.editor.selectedEditId = null;
    state.editor.pdfDoc = null;
    state.editor._loadedB64 = '';
    state.editor.pdfDirty = true;
    state.editor.sourcePdfParts = [];
    state.editor.pdfTextBlocksCache = {};
    renderMultiPdfQueueEditor_();
    await cargarPdfEnCanvasEditor(snap.pdfBase64, snap.currentPage || 1);
    renderInspectorCamposEditor();
    notify('Se revirtió la última modificación del PDF.', 'info');
  }

  async function rotarHojaActualEditorPdf(deg) {
    if (!state.editor.pdfBase64) return notify('Primero cargá un PDF en el editor.', 'warning');
    if (typeof PDFLib === 'undefined' || !PDFLib.PDFDocument) return notify('Librería PDFLib no disponible.', 'error');
    try {
      pushPdfUndoEditor_();
      const rawB64 = state.editor.pdfBase64.includes(',') ? state.editor.pdfBase64.split(',')[1] : state.editor.pdfBase64;
      const pdfDoc = await PDFLib.PDFDocument.load(Uint8Array.from(atob(rawB64), (c) => c.charCodeAt(0)));
      const cur = Math.max(1, Math.min(pdfDoc.getPageCount(), Number(state.editor.currentPage || 1)));
      const page = pdfDoc.getPage(cur - 1);
      const curAng = (page.getRotation && page.getRotation().angle) ? Number(page.getRotation().angle) : 0;
      const nextAng = ((curAng + Number(deg || 90)) % 360 + 360) % 360;
      page.setRotation(PDFLib.degrees(nextAng));
      const outBytes = await pdfDoc.save();
      const newB64 = 'data:application/pdf;base64,' + bytesToBase64Pdf_(outBytes);
      state.editor.pdfBase64 = newB64;
      state.editor.pdfDoc = null;
      state.editor._loadedB64 = '';
      state.editor.pdfDirty = true;
      state.editor.pdfTextBlocksCache = {};
      await cargarPdfEnCanvasEditor(newB64, cur);
      notify(`Página ${cur} rotada a ${nextAng}°.`, 'success');
    } catch (e) {
      notify('No se pudo rotar la hoja: ' + (e.message || e), 'error');
    }
  }

  async function duplicarHojaActualEditorPdf() {
    if (!state.editor.pdfBase64) return notify('Primero cargá un PDF en el editor.', 'warning');
    if (typeof PDFLib === 'undefined' || !PDFLib.PDFDocument) return notify('Librería PDFLib no disponible.', 'error');
    try {
      pushPdfUndoEditor_();
      const rawB64 = state.editor.pdfBase64.includes(',') ? state.editor.pdfBase64.split(',')[1] : state.editor.pdfBase64;
      const pdfDoc = await PDFLib.PDFDocument.load(Uint8Array.from(atob(rawB64), (c) => c.charCodeAt(0)));
      const cur = Math.max(1, Math.min(pdfDoc.getPageCount(), Number(state.editor.currentPage || 1)));
      const [copied] = await pdfDoc.copyPages(pdfDoc, [cur - 1]);
      pdfDoc.insertPage(cur, copied);
      (state.editor.campos || []).forEach((c) => {
        if (Number(c.pagina || 1) > cur) c.pagina = Number(c.pagina) + 1;
      });
      (state.editor.pdfEdits || []).forEach((e) => {
        if (Number(e.pagina || 1) > cur) e.pagina = Number(e.pagina) + 1;
      });
      const outBytes = await pdfDoc.save();
      const newB64 = 'data:application/pdf;base64,' + bytesToBase64Pdf_(outBytes);
      state.editor.pdfBase64 = newB64;
      state.editor.pdfDoc = null;
      state.editor._loadedB64 = '';
      state.editor.pdfDirty = true;
      state.editor.sourcePdfParts = [];
      state.editor.pdfTextBlocksCache = {};
      renderMultiPdfQueueEditor_();
      await cargarPdfEnCanvasEditor(newB64, cur + 1);
      renderInspectorCamposEditor();
      notify(`Página ${cur} duplicada como página ${cur + 1}.`, 'success');
    } catch (e) {
      notify('No se pudo duplicar la hoja: ' + (e.message || e), 'error');
    }
  }

  async function extraerBloquesTextoPaginaPdf_(pageNum) {
    if (!state.editor.pdfDoc || !global.pdfjsLib) return [];
    const cacheKey = `${String(state.editor._loadedB64 || '').slice(0, 64)}_${String(state.editor._loadedB64 || '').length}_${pageNum}`;
    if (state.editor.pdfTextBlocksCache && state.editor.pdfTextBlocksCache[cacheKey]) {
      return state.editor.pdfTextBlocksCache[cacheKey];
    }
    try {
      const page = await state.editor.pdfDoc.getPage(pageNum);
      const vp = page.getViewport({ scale: 1.0 });
      const tc = await page.getTextContent();
      const rawItems = [];
      (tc.items || []).forEach((it) => {
        const str = String(it.str || '');
        if (!str.trim() || !Array.isArray(it.transform)) return;
        const tx = global.pdfjsLib.Util.transform(vp.transform, it.transform);
        const fontH = Math.max(6, Math.hypot(tx[2], tx[3]) || Math.hypot(tx[0], tx[1]) || 11);
        const x = tx[4];
        const yBase = tx[5];
        const w = Math.max(fontH * 0.5, Number(it.width || 0) || (str.length * fontH * 0.52));
        rawItems.push({ str, x, yBase, w, fontH });
      });
      rawItems.sort((a, b) => (Math.abs(a.yBase - b.yBase) > 4 ? a.yBase - b.yBase : a.x - b.x));

      const blocks = [];
      rawItems.forEach((it) => {
        const last = blocks[blocks.length - 1];
        if (
          last &&
          Math.abs(it.yBase - last.yBase) <= Math.max(last.fontH, it.fontH) * 0.48 &&
          it.x - (last.x + last.w) <= Math.max(last.fontH, it.fontH) * 1.45 &&
          it.x >= last.x - 4
        ) {
          const gap = it.x - (last.x + last.w);
          const sep = (gap > last.fontH * 0.18 && !last.str.endsWith(' ') && !it.str.startsWith(' ')) ? ' ' : '';
          last.str += sep + it.str;
          last.w = Math.max(last.w, (it.x + it.w) - last.x);
          last.fontH = Math.max(last.fontH, it.fontH);
        } else {
          blocks.push({ ...it });
        }
      });

      const out = blocks.map((b, idx) => {
        const yTop = Math.max(0, b.yBase - b.fontH * 0.88);
        const hBox = b.fontH * 1.18;
        return {
          idx,
          texto: b.str.trim(),
          font_size: Math.max(6, Math.min(36, Number(b.fontH.toFixed(1)))),
          x_pct: Math.max(0, Math.min(0.98, Number(((b.x - 2) / vp.width).toFixed(4)))),
          y_pct: Math.max(0, Math.min(0.98, Number((yTop / vp.height).toFixed(4)))),
          w_pct: Math.max(0.03, Math.min(0.98, Number(((b.w + 4) / vp.width).toFixed(4)))),
          h_pct: Math.max(0.016, Math.min(0.5, Number((hBox / vp.height).toFixed(4)))),
        };
      });
      state.editor.pdfTextBlocksCache = state.editor.pdfTextBlocksCache || {};
      state.editor.pdfTextBlocksCache[cacheKey] = out;
      return out;
    } catch (_e) {
      return [];
    }
  }

  function normalizarImagenParaPdf_(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Formato de imagen no soportado.'));
        img.onload = () => {
          const maxDim = 1800;
          let w = img.naturalWidth || img.width || 300;
          let h = img.naturalHeight || img.height || 150;
          if (w > maxDim || h > maxDim) {
            const sc = Math.min(maxDim / w, maxDim / h);
            w = Math.max(1, Math.round(w * sc));
            h = Math.max(1, Math.round(h * sc));
          }
          const cv = document.createElement('canvas');
          cv.width = w;
          cv.height = h;
          const ctx = cv.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const isJpeg = /jpe?g/i.test(file.type || file.name || '');
          const dataUrl = isJpeg ? cv.toDataURL('image/jpeg', 0.92) : cv.toDataURL('image/png');
          resolve({ dataUrl, width: w, height: h });
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  async function onImagenInsertarPdfEditor(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (inputEl) inputEl.value = '';
    if (!file) return;
    if (!state.editor.pdfBase64) {
      notify('Primero cargá o seleccioná un PDF en el editor.', 'warning');
      return;
    }
    try {
      const norm = await normalizarImagenParaPdf_(file);
      const canvasEl = document.getElementById('canvasEditorPlantillaPdf');
      const pageAspect = (canvasEl && canvasEl.width && canvasEl.height) ? (canvasEl.width / canvasEl.height) : (595.28 / 841.89);
      const imgAspect = norm.width / Math.max(1, norm.height);
      const wPct = 0.28;
      const hPct = Math.max(0.05, Math.min(0.45, Number(((wPct / imgAspect) * pageAspect).toFixed(4))));
      agregarEdicionPdfEnCoords_(0.36, 0.25, 'imagen', {
        w_pct: wPct,
        h_pct: hPct,
        imageDataUrl: norm.dataUrl,
        imageNombre: file.name || 'imagen.png',
        opacity: 1,
      });
      notify(`Imagen "${file.name}" colocada en la página ${state.editor.currentPage}. Ajustá tamaño/posición y tocá "🧱 Aplicar al PDF".`, 'success');
    } catch (e) {
      notify('No se pudo insertar la imagen: ' + (e.message || e), 'error');
    }
  }

  function agregarEdicionPdfEnCoords_(xPct, yPct, kind, extras) {
    if (!Array.isArray(state.editor.pdfEdits)) state.editor.pdfEdits = [];
    const ex = extras || {};
    const id = 'ed_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 1000);
    let item;
    if (kind === 'imagen') {
      item = {
        id,
        kind: 'imagen',
        pagina: state.editor.currentPage || 1,
        x_pct: Math.max(0.01, Math.min(0.85, Number((xPct || 0.2).toFixed(4)))),
        y_pct: Math.max(0.01, Math.min(0.85, Number((yPct || 0.2).toFixed(4)))),
        w_pct: Number(ex.w_pct || 0.25),
        h_pct: Number(ex.h_pct || 0.14),
        imageDataUrl: ex.imageDataUrl || '',
        imageNombre: ex.imageNombre || 'Imagen',
        opacity: ex.opacity != null ? Number(ex.opacity) : 1,
      };
    } else if (kind === 'rect' || kind === 'linea') {
      item = {
        id,
        kind,
        pagina: state.editor.currentPage || 1,
        x_pct: Math.max(0.01, Math.min(0.85, Number((xPct || 0.1).toFixed(4)))),
        y_pct: Math.max(0.01, Math.min(0.94, Number((yPct || 0.2).toFixed(4)))),
        w_pct: Number(ex.w_pct || (kind === 'linea' ? 0.32 : 0.24)),
        h_pct: Number(ex.h_pct || (kind === 'linea' ? 0.016 : 0.04)),
        fill_color: ex.fill_color || '#ffffff',
        stroke_color: ex.stroke_color || (kind === 'linea' ? '#0f172a' : '#cbd5e1'),
        stroke_width: ex.stroke_width != null ? Number(ex.stroke_width) : (kind === 'linea' ? 1.5 : 0),
        filled: ex.filled !== undefined ? Boolean(ex.filled) : (kind === 'rect'),
        opacity: ex.opacity != null ? Number(ex.opacity) : 1,
      };
    } else {
      item = {
        id,
        kind: 'texto',
        pagina: state.editor.currentPage || 1,
        x_pct: Math.max(0.005, Math.min(0.9, Number((xPct || 0.1).toFixed(4)))),
        y_pct: Math.max(0.005, Math.min(0.95, Number((yPct || 0.1).toFixed(4)))),
        w_pct: Number(ex.w_pct || 0.28),
        h_pct: Number(ex.h_pct || 0.032),
        texto: ex.texto != null ? String(ex.texto) : 'Nuevo texto',
        texto_original: ex.texto_original || '',
        font_family: ex.font_family || 'Helvetica',
        bold: Boolean(ex.bold),
        italic: Boolean(ex.italic),
        font_size: Number(ex.font_size || 10.5),
        color: ex.color || '#0f172a',
        bg_color: ex.bg_color || '#ffffff',
        cubrir_fondo: ex.cubrir_fondo !== undefined ? Boolean(ex.cubrir_fondo) : true,
        align: ex.align || 'left',
      };
    }

    if (state.editor.grillaSnap) {
      item.x_pct = Math.max(0, Math.min(1 - item.w_pct, snapCoord_(item.x_pct)));
      item.y_pct = Math.max(0, Math.min(1 - item.h_pct, snapCoord_(item.y_pct)));
    }
    state.editor.pdfEdits.push(item);
    state.editor.selectedEditId = id;
    state.editor.selectedFieldId = null;
    state.editor.addModeTipo = null;
    const overlay = document.getElementById('overlayCamposPlantilla');
    if (overlay) overlay.style.cursor = 'grab';
    actualizarBotonesModoEditor();
    sincronizarControlesPaginaEditor_();
    renderCajasOverlayEditor();
    renderInspectorCamposEditor();

    if (item.kind === 'texto') {
      setTimeout(() => {
        const inp = document.getElementById('editPdfEditTexto');
        if (inp) {
          inp.focus();
          inp.select();
        }
      }, 30);
    }
  }

  function seleccionarEdicionPdfEditor(eid) {
    const ed = (state.editor.pdfEdits || []).find((x) => x.id === eid);
    if (!ed) return;
    state.editor.selectedEditId = eid;
    state.editor.selectedFieldId = null;
    if (Number(ed.pagina || 1) !== state.editor.currentPage && state.editor.pdfBase64) {
      cargarPdfEnCanvasEditor(state.editor.pdfBase64, Number(ed.pagina || 1));
    } else {
      renderCajasOverlayEditor();
    }
    renderInspectorCamposEditor();
  }

  function actualizarPropEdicionPdfEditor(prop, val) {
    const ed = (state.editor.pdfEdits || []).find((x) => x.id === state.editor.selectedEditId);
    if (!ed) return;
    ed[prop] = val;
    renderCajasOverlayEditor();
    if (prop === 'kind' || prop === 'bold' || prop === 'italic' || prop === 'cubrir_fondo' || prop === 'filled' || prop === 'align') {
      renderInspectorCamposEditor();
    } else if (prop === 'texto') {
      const pill = document.querySelector(`#editorListaCamposResumen [data-edit-pill-id="${CSS.escape(ed.id)}"]`);
      if (pill) {
        const preview = String(ed.texto || '').trim().slice(0, 22) || 'Texto';
        pill.textContent = `📝 P${ed.pagina || 1}: ${preview}`;
      }
    }
  }

  function duplicarEdicionPdfEditor(eid) {
    const src = (state.editor.pdfEdits || []).find((x) => x.id === (eid || state.editor.selectedEditId));
    if (!src) return;
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = 'ed_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 1000);
    copy.x_pct = Math.min(0.95 - (copy.w_pct || 0.1), Number(copy.x_pct || 0) + 0.02);
    copy.y_pct = Math.min(0.95 - (copy.h_pct || 0.03), Number(copy.y_pct || 0) + 0.02);
    state.editor.pdfEdits.push(copy);
    state.editor.selectedEditId = copy.id;
    sincronizarControlesPaginaEditor_();
    renderCajasOverlayEditor();
    renderInspectorCamposEditor();
  }

  function eliminarEdicionPdfEditor(eid) {
    const targetId = eid || state.editor.selectedEditId;
    if (!targetId) return;
    state.editor.pdfEdits = (state.editor.pdfEdits || []).filter((x) => x.id !== targetId);
    if (state.editor.selectedEditId === targetId) state.editor.selectedEditId = null;
    sincronizarControlesPaginaEditor_();
    renderCajasOverlayEditor();
    renderInspectorCamposEditor();
  }

  function hexToPdfRgb_(hex) {
    const clean = String(hex || '#000000').replace('#', '').trim();
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
    const n = parseInt(full, 16);
    if (Number.isNaN(n)) return PDFLib.rgb(0, 0, 0);
    return PDFLib.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  }

  function sanitizeWinAnsi_(txt) {
    return String(txt || '')
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(/[—–]/g, '-')
      .replace(/•/g, '*')
      .replace(/…/g, '...')
      .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, ' ');
  }

  async function aplicarEdicionesAlPdfBaseEditor(opts) {
    const o = opts || {};
    const edits = Array.isArray(state.editor.pdfEdits) ? state.editor.pdfEdits : [];
    if (edits.length === 0) {
      if (!o.silent) notify('No hay ediciones pendientes para aplicar al PDF.', 'info');
      return true;
    }
    if (!state.editor.pdfBase64) {
      notify('Cargá primero un PDF en el editor.', 'warning');
      return false;
    }
    if (typeof PDFLib === 'undefined' || !PDFLib.PDFDocument) {
      notify('Librería PDFLib no disponible.', 'error');
      return false;
    }

    try {
      pushPdfUndoEditor_();
      const rawB64 = state.editor.pdfBase64.includes(',') ? state.editor.pdfBase64.split(',')[1] : state.editor.pdfBase64;
      const pdfDoc = await PDFLib.PDFDocument.load(Uint8Array.from(atob(rawB64), (c) => c.charCodeAt(0)));
      const SF = PDFLib.StandardFonts;
      const fontsCache = {};
      const getFont = async (family, bold, italic) => {
        const key = `${family || 'Helvetica'}_${bold ? 'B' : ''}${italic ? 'I' : ''}`;
        if (fontsCache[key]) return fontsCache[key];
        let sfEnum = SF.Helvetica;
        if (family === 'TimesRoman') {
          sfEnum = bold && italic ? SF.TimesRomanBoldItalic : (bold ? SF.TimesRomanBold : (italic ? SF.TimesRomanItalic : SF.TimesRoman));
        } else if (family === 'Courier') {
          sfEnum = bold && italic ? SF.CourierBoldOblique : (bold ? SF.CourierBold : (italic ? SF.CourierOblique : SF.Courier));
        } else {
          sfEnum = bold && italic ? SF.HelveticaBoldOblique : (bold ? SF.HelveticaBold : (italic ? SF.HelveticaOblique : SF.Helvetica));
        }
        fontsCache[key] = await pdfDoc.embedFont(sfEnum);
        return fontsCache[key];
      };
      const imgsCache = {};

      for (const ed of edits) {
        const pIdx = Math.max(0, Math.min(pdfDoc.getPageCount() - 1, Number(ed.pagina || 1) - 1));
        const page = pdfDoc.getPage(pIdx);
        const mb = page.getMediaBox();
        const bx = Number(mb.x || 0);
        const by = Number(mb.y || 0);
        const pw = Number(mb.width || page.getWidth());
        const ph = Number(mb.height || page.getHeight());
        const rot = (page.getRotation && page.getRotation().angle) ? (((Number(page.getRotation().angle) % 360) + 360) % 360) : 0;

        // Map top-left viewport percentages to PDF page coordinates (respecting rotation)
        const xp = Number(ed.x_pct || 0);
        const yp = Number(ed.y_pct || 0);
        const wp = Number(ed.w_pct || 0.1);
        const hp = Number(ed.h_pct || 0.03);
        let rx, ry, rw, rh;
        if (rot === 90) {
          rx = bx + yp * pw;
          ry = by + xp * ph;
          rw = hp * pw;
          rh = wp * ph;
        } else if (rot === 180) {
          rx = bx + (1 - xp - wp) * pw;
          ry = by + yp * ph;
          rw = wp * pw;
          rh = hp * ph;
        } else if (rot === 270) {
          rx = bx + (1 - yp - hp) * pw;
          ry = by + (1 - xp - wp) * ph;
          rw = hp * pw;
          rh = wp * ph;
        } else {
          rx = bx + xp * pw;
          ry = by + (1 - yp - hp) * ph;
          rw = wp * pw;
          rh = hp * ph;
        }

        if (ed.kind === 'rect') {
          const optsRect = {
            x: rx,
            y: ry,
            width: Math.max(1, rw),
            height: Math.max(1, rh),
            opacity: ed.opacity != null ? Number(ed.opacity) : 1,
          };
          if (ed.filled) optsRect.color = hexToPdfRgb_(ed.fill_color || '#ffffff');
          if (Number(ed.stroke_width || 0) > 0) {
            optsRect.borderColor = hexToPdfRgb_(ed.stroke_color || '#0f172a');
            optsRect.borderWidth = Number(ed.stroke_width || 1);
          }
          page.drawRectangle(optsRect);
        } else if (ed.kind === 'linea') {
          const cy = ry + rh / 2;
          page.drawLine({
            start: { x: rx, y: cy },
            end: { x: rx + rw, y: cy },
            thickness: Math.max(0.5, Number(ed.stroke_width || 1.5)),
            color: hexToPdfRgb_(ed.stroke_color || '#0f172a'),
            opacity: ed.opacity != null ? Number(ed.opacity) : 1,
          });
        } else if (ed.kind === 'imagen' && ed.imageDataUrl) {
          if (!imgsCache[ed.imageDataUrl]) {
            const imgB64 = ed.imageDataUrl.includes(',') ? ed.imageDataUrl.split(',')[1] : ed.imageDataUrl;
            const imgBytes = Uint8Array.from(atob(imgB64), (c) => c.charCodeAt(0));
            const isJpg = /^data:image\/jpe?g/i.test(ed.imageDataUrl);
            imgsCache[ed.imageDataUrl] = isJpg ? await pdfDoc.embedJpg(imgBytes) : await pdfDoc.embedPng(imgBytes);
          }
          page.drawImage(imgsCache[ed.imageDataUrl], {
            x: rx,
            y: ry,
            width: Math.max(4, rw),
            height: Math.max(4, rh),
            opacity: ed.opacity != null ? Number(ed.opacity) : 1,
          });
        } else if (ed.kind === 'texto') {
          if (ed.cubrir_fondo !== false) {
            page.drawRectangle({
              x: rx,
              y: ry,
              width: Math.max(2, rw),
              height: Math.max(2, rh),
              color: hexToPdfRgb_(ed.bg_color || '#ffffff'),
            });
          }
          const rawText = sanitizeWinAnsi_(ed.texto || '');
          if (rawText.trim()) {
            const font = await getFont(ed.font_family || 'Helvetica', !!ed.bold, !!ed.italic);
            const fSize = Math.max(5, Math.min(48, Number(ed.font_size || 10.5)));
            const lineH = fSize * 1.18;
            const textColor = hexToPdfRgb_(ed.color || '#0f172a');
            const paras = rawText.split('\n');
            const lines = [];
            paras.forEach((p) => {
              const words = p.split(/\s+/).filter((w) => w.length > 0);
              if (words.length === 0) {
                lines.push('');
                return;
              }
              let curLine = '';
              words.forEach((w) => {
                const candidate = curLine ? `${curLine} ${w}` : w;
                if (font.widthOfTextAtSize(candidate, fSize) <= Math.max(20, rw - 2) || !curLine) {
                  curLine = candidate;
                } else {
                  lines.push(curLine);
                  curLine = w;
                }
              });
              if (curLine) lines.push(curLine);
            });
            const topY = ry + rh;
            lines.forEach((ln, idxL) => {
              const yDraw = topY - (idxL * lineH) - (fSize * 0.92);
              if (yDraw < ry - fSize) return;
              const tw = font.widthOfTextAtSize(ln, fSize);
              let xDraw = rx + 1;
              if (ed.align === 'center') xDraw = rx + Math.max(0, (rw - tw) / 2);
              else if (ed.align === 'right') xDraw = rx + Math.max(0, rw - tw - 1);
              page.drawText(ln, {
                x: xDraw,
                y: yDraw,
                size: fSize,
                font,
                color: textColor,
                rotate: rot ? PDFLib.degrees(rot) : undefined,
              });
            });
          }
        }
      }

      const outBytes = await pdfDoc.save();
      const newB64 = 'data:application/pdf;base64,' + bytesToBase64Pdf_(outBytes);
      state.editor.pdfBase64 = newB64;
      state.editor.pdfEdits = [];
      state.editor.selectedEditId = null;
      state.editor._loadedB64 = '';
      state.editor.pdfDoc = null;
      state.editor.pdfDirty = true;
      state.editor.sourcePdfParts = [];
      state.editor.pdfTextBlocksCache = {};
      renderMultiPdfQueueEditor_();
      await cargarPdfEnCanvasEditor(newB64, state.editor.currentPage || 1);
      renderInspectorCamposEditor();
      if (!o.silent) {
        notify(`Se aplicaron ${edits.length} modificación(es) directamente al PDF. Podés seguir editando o guardar la plantilla.`, 'success');
      }
      return true;
    } catch (e) {
      notify('Error aplicando ediciones al PDF: ' + (e.message || e), 'error');
      return false;
    }
  }

  window.agregarHojaBlancoEditorPdf = agregarHojaBlancoEditorPdf;
  window.insertarHojasDesdePdfEditor = insertarHojasDesdePdfEditor;
  window.eliminarHojaActualEditorPdf = eliminarHojaActualEditorPdf;
  window.moverHojaActualAPaginaEditorPdf = moverHojaActualAPaginaEditorPdf;
  window.moverHojaActualDeltaEditorPdf = moverHojaActualDeltaEditorPdf;
  window.abrirModalOrdenarPaginasEditorPdf = abrirModalOrdenarPaginasEditorPdf;
  window.moverCampoAPaginaEditor = moverCampoAPaginaEditor;
  window.rotarHojaActualEditorPdf = rotarHojaActualEditorPdf;
  window.duplicarHojaActualEditorPdf = duplicarHojaActualEditorPdf;
  window.onImagenInsertarPdfEditor = onImagenInsertarPdfEditor;
  window.seleccionarEdicionPdfEditor = seleccionarEdicionPdfEditor;
  window.actualizarPropEdicionPdfEditor = actualizarPropEdicionPdfEditor;
  window.duplicarEdicionPdfEditor = duplicarEdicionPdfEditor;
  window.eliminarEdicionPdfEditor = eliminarEdicionPdfEditor;
  window.aplicarEdicionesAlPdfBaseEditor = aplicarEdicionesAlPdfBaseEditor;
  window.deshacerEdicionPdfBaseEditor = deshacerEdicionPdfBaseEditor;

  function actualizarBotonesModoEditor() {
    ['texto', 'borrador', 'firma', 'sello', 'pan', 'pdf_texto', 'pdf_texto_nuevo', 'pdf_forma'].forEach((k) => {
      const btn = document.getElementById('btnModoCampo_' + k);
      if (!btn) return;
      const activo = state.editor.addModeTipo === k;
      btn.classList.toggle('is-active', activo);
      btn.style.outline = '';
      btn.style.outlineOffset = '';
      btn.style.transform = '';
    });
  }

  async function activarModoClickAgregarCampo(tipo) {
    if (!state.editor.pdfBase64) {
      notify('Primero subí o seleccioná un PDF plantilla arriba para visualizarlo.', 'warning');
      return;
    }
    state.editor.addModeTipo = state.editor.addModeTipo === tipo ? null : tipo;
    const overlay = document.getElementById('overlayCamposPlantilla');
    if (overlay) {
      overlay.style.cursor = state.editor.addModeTipo === 'pan'
        ? 'grab'
        : (state.editor.addModeTipo ? 'crosshair' : 'grab');
    }
    actualizarBotonesModoEditor();
    if (state.editor.addModeTipo === 'pdf_texto') {
      await renderCajasOverlayEditor();
      notify('Hacé clic sobre cualquier texto detectado en el PDF para editarlo (o en una zona libre para escribir texto nuevo).', 'info');
      return;
    }
    renderCajasOverlayEditor();
    if (state.editor.addModeTipo === 'firma') notify('Hacé clic en el PDF donde querés ubicar la caja de Firma Manuscrita.', 'info');
    else if (state.editor.addModeTipo === 'sello') notify('Hacé clic en el PDF donde querés estampar el Sello Oficial PNG.', 'info');
    else if (state.editor.addModeTipo === 'borrador') notify('Hacé clic sobre el texto precompleto del PDF que querés borrar / dejar vacío.', 'info');
    else if (state.editor.addModeTipo === 'pan') notify('Modo desplazar activo: arrastrá sobre el PDF para moverlo en cualquier dirección.', 'info');
    else if (state.editor.addModeTipo === 'texto') notify('Hacé clic en el PDF donde querés colocar el nuevo campo dinámico.', 'info');
    else if (state.editor.addModeTipo === 'pdf_texto_nuevo') notify('Hacé clic en cualquier parte del PDF para insertar texto fijo nuevo.', 'info');
    else if (state.editor.addModeTipo === 'pdf_forma') notify('Hacé clic en el PDF para agregar un rectángulo, corrector blanco o línea.', 'info');
  }

  function agregarCampoEnCoords(xPct, yPct, tipo) {
    const id = 'cmp_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 100);
    const esFirma = tipo === 'firma';
    const esSello = tipo === 'sello';
    const esBorrador = tipo === 'borrador';
    let nuevo;
    if (esFirma) {
      const firmasExistentes = state.editor.campos.filter((x) => x.tipo === 'firma').length;
      const numF = Math.min(4, firmasExistentes + 1);
      nuevo = {
        id,
        etiqueta: numF === 1 ? 'Firma Solicitante' : `Firma ${numF}`,
        tipo: 'firma',
        origen_campo: 'firma',
        firmante_clave: `firmante_${numF}`,
        firmante_etiqueta: numF === 1 ? 'Titular / Asociado' : `Firmante ${numF}`,
        valor_manual: '',
        pagina: state.editor.currentPage,
        x_pct: Math.max(0.01, Math.min(0.75, Number(xPct.toFixed(4)))),
        y_pct: Math.max(0.01, Math.min(0.90, Number(yPct.toFixed(4)))),
        w_pct: 0.28,
        h_pct: 0.08,
        font_size: 10,
        cubrir_fondo: false,
      };
    } else if (esSello) {
      nuevo = {
        id,
        etiqueta: 'Sello Oficial AMMER',
        tipo: 'sello',
        origen_campo: 'sello_institucional',
        valor_manual: '',
        pagina: state.editor.currentPage,
        x_pct: Math.max(0.01, Math.min(0.80, Number(xPct.toFixed(4)))),
        y_pct: Math.max(0.01, Math.min(0.88, Number(yPct.toFixed(4)))),
        w_pct: 0.18,
        h_pct: 0.11,
        font_size: 10,
        cubrir_fondo: false,
      };
      const chkSello = document.getElementById('chkValRequiereSelloPng');
      if (chkSello) chkSello.checked = true;
    } else if (esBorrador) {
      nuevo = {
        id,
        etiqueta: 'Campo vacío (borra texto)',
        tipo: 'borrador',
        origen_campo: 'campo_vacio',
        valor_manual: '',
        pagina: state.editor.currentPage,
        x_pct: Math.max(0.01, Math.min(0.80, Number(xPct.toFixed(4)))),
        y_pct: Math.max(0.01, Math.min(0.94, Number(yPct.toFixed(4)))),
        w_pct: 0.24,
        h_pct: 0.032,
        font_size: 10,
        cubrir_fondo: true,
      };
    } else {
      nuevo = {
        id,
        etiqueta: 'Campo nuevo',
        tipo: 'texto',
        origen_campo: 'manual',
        valor_manual: '',
        pagina: state.editor.currentPage,
        x_pct: Math.max(0.01, Math.min(0.80, Number(xPct.toFixed(4)))),
        y_pct: Math.max(0.01, Math.min(0.94, Number(yPct.toFixed(4)))),
        w_pct: 0.24,
        h_pct: 0.028,
        font_size: 10,
        cubrir_fondo: true,
      };
    }

    if (state.editor.grillaSnap) {
      nuevo.x_pct = Math.max(0, Math.min(1 - (nuevo.w_pct || 0.2), snapCoord_(nuevo.x_pct)));
      nuevo.y_pct = Math.max(0, Math.min(1 - (nuevo.h_pct || 0.03), snapCoord_(nuevo.y_pct)));
    }
    pushUndoEditor_();
    state.editor.campos.push(nuevo);
    state.editor.selectedFieldId = id;
    state.editor.addModeTipo = null;
    const overlay = document.getElementById('overlayCamposPlantilla');
    if (overlay) overlay.style.cursor = 'grab';
    actualizarBotonesModoEditor();
    renderCajasOverlayEditor();
    renderInspectorCamposEditor();
  }

  function obtenerEstilosCajaCampo(c, selected) {
    const esFirma = c.tipo === 'firma';
    const esSello = c.tipo === 'sello' || c.origen_campo === 'sello_institucional';
    const esBorrador = c.tipo === 'borrador' || c.origen_campo === 'campo_vacio';
    let borderCol = '#d97706', bgCol = 'rgba(245, 158, 11, 0.22)', tagBg = '#b45309';
    if (esBorrador) {
      borderCol = '#0284c7';
      bgCol = 'rgba(255, 255, 255, 0.94)';
      tagBg = '#0369a1';
    } else if (esFirma) {
      borderCol = '#059669'; bgCol = 'rgba(16, 185, 129, 0.16)'; tagBg = '#047857';
    } else if (esSello) {
      borderCol = '#7c3aed'; bgCol = 'rgba(124, 58, 237, 0.16)'; tagBg = '#6d28d9';
    } else if (state.editor.vistaLimpia && c.cubrir_fondo !== false) {
      bgCol = 'rgba(255, 255, 255, 0.94)';
    }
    if (selected) {
      borderCol = '#2563eb';
      tagBg = '#1d4ed8';
      if (!esBorrador && !(state.editor.vistaLimpia && c.cubrir_fondo !== false)) {
        bgCol = 'rgba(37, 99, 235, 0.22)';
      }
    }
    const borderStyle = (esFirma || esSello || esBorrador) ? '2px dashed' : (selected ? '2px solid' : '1.5px solid');
    return { border: `${borderStyle} ${borderCol}`, bgCol, tagBg, esFirma, esSello, esBorrador };
  }

  function obtenerTextoEtiquetaCaja(c) {
    if (c.tipo === 'borrador' || c.origen_campo === 'campo_vacio') {
      return `🧹 ${c.etiqueta || 'Campo vacío'}`;
    }
    if (c.tipo === 'firma') {
      const fc = String(c.firmante_clave || 'firmante_1').replace('firmante_', 'F');
      return `✍️ [${fc}] ${c.etiqueta || 'Firma'}`;
    }
    if (c.tipo === 'sello' || c.origen_campo === 'sello_institucional') {
      return `🏛️ ${c.etiqueta || 'Sello PNG'}`;
    }
    return c.etiqueta || c.origen_campo || 'Campo';
  }

  function actualizarEstiloSeleccionOverlay() {
    const overlay = document.getElementById('overlayCamposPlantilla');
    if (!overlay) return;
    overlay.querySelectorAll('[data-field-id]').forEach((node) => {
      const cid = node.getAttribute('data-field-id');
      const c = state.editor.campos.find((x) => x.id === cid);
      if (!c) return;
      const sel = cid === state.editor.selectedFieldId;
      const st = obtenerEstilosCajaCampo(c, sel);
      node.style.border = st.border;
      node.style.background = st.bgCol;
      node.style.zIndex = sel ? '25' : '10';
      const lbl = node.querySelector('.campo-tag-lbl');
      if (lbl) lbl.style.background = st.tagBg;
    });
    overlay.querySelectorAll('[data-edit-id]').forEach((node) => {
      const eid = node.getAttribute('data-edit-id');
      const sel = eid === state.editor.selectedEditId;
      node.style.outline = sel ? '2px solid #4f46e5' : '1px dashed rgba(99,102,241,0.55)';
      node.style.zIndex = sel ? '28' : '16';
    });
    const lista = document.getElementById('editorListaCamposResumen');
    if (lista) {
      lista.querySelectorAll('[data-pill-id]').forEach((btn) => {
        const act = btn.getAttribute('data-pill-id') === state.editor.selectedFieldId;
        btn.style.borderColor = act ? '#1d4ed8' : '#cbd5e1';
        btn.style.background = act ? '#dbeafe' : '#ffffff';
        btn.style.color = act ? '#1e3a8a' : '#334155';
      });
      lista.querySelectorAll('[data-edit-pill-id]').forEach((btn) => {
        const act = btn.getAttribute('data-edit-pill-id') === state.editor.selectedEditId;
        btn.style.borderColor = act ? '#4338ca' : '#c7d2fe';
        btn.style.background = act ? '#e0e7ff' : '#eef2ff';
        btn.style.color = act ? '#312e81' : '#3730a3';
      });
    }
  }

  function actualizarCoordsBadgeInspector(c) {
    const badge = document.getElementById('lblEditorCampoCoords');
    if (badge && c) {
      badge.textContent = `X: ${(Number(c.x_pct || 0) * 100).toFixed(1)}% · Y: ${(Number(c.y_pct || 0) * 100).toFixed(1)}% · Ancho: ${(Number(c.w_pct || 0) * 100).toFixed(1)}% · Alto: ${(Number(c.h_pct || 0) * 100).toFixed(1)}%`;
    }
    const edBadge = document.getElementById('lblEditorEditCoords');
    if (edBadge && c) {
      edBadge.textContent = `X: ${(Number(c.x_pct || 0) * 100).toFixed(1)}% · Y: ${(Number(c.y_pct || 0) * 100).toFixed(1)}% · Ancho: ${(Number(c.w_pct || 0) * 100).toFixed(1)}% · Alto: ${(Number(c.h_pct || 0) * 100).toFixed(1)}%`;
    }
  }

  async function renderCajasOverlayEditor() {
    const overlay = document.getElementById('overlayCamposPlantilla');
    if (!overlay) return;
    overlay.innerHTML = '';
    overlay.classList.toggle('firmas-editor-grid-bg', !!state.editor.grillaSnap);

    const frag = document.createDocumentFragment();

    if (state.editor.addModeTipo === 'pdf_texto' && state.editor.pdfDoc) {
      const textBlocks = await extraerBloquesTextoPaginaPdf_(state.editor.currentPage || 1);
      if (state.editor.addModeTipo === 'pdf_texto') {
        textBlocks.forEach((blk) => {
          const tBox = document.createElement('div');
          tBox.setAttribute('data-pdf-text-idx', String(blk.idx));
          tBox.style.position = 'absolute';
          tBox.style.left = `${blk.x_pct * 100}%`;
          tBox.style.top = `${blk.y_pct * 100}%`;
          tBox.style.width = `${blk.w_pct * 100}%`;
          tBox.style.height = `${blk.h_pct * 100}%`;
          tBox.style.border = '1px dashed rgba(79,70,229,0.72)';
          tBox.style.background = 'rgba(99,102,241,0.10)';
          tBox.style.borderRadius = '2px';
          tBox.style.cursor = 'pointer';
          tBox.style.boxSizing = 'border-box';
          tBox.style.zIndex = '5';
          tBox.title = `Clic para editar texto: "${blk.texto}"`;
          tBox.addEventListener('pointerdown', (ev) => {
            ev.stopPropagation();
            agregarEdicionPdfEnCoords_(blk.x_pct, blk.y_pct, 'texto', {
              w_pct: Math.max(0.06, blk.w_pct),
              h_pct: Math.max(0.02, blk.h_pct),
              texto: blk.texto,
              texto_original: blk.texto,
              font_size: blk.font_size,
              cubrir_fondo: true,
              bg_color: '#ffffff',
            });
          });
          frag.appendChild(tBox);
        });
      }
    }

    const zoomScale = 1.25 * Number(state.editor.zoom || 1.0);
    const editsPag = (state.editor.pdfEdits || []).filter((e) => Number(e.pagina || 1) === state.editor.currentPage);
    editsPag.forEach((ed) => {
      const el = document.createElement('div');
      el.setAttribute('data-edit-id', ed.id);
      const selected = ed.id === state.editor.selectedEditId;
      el.style.position = 'absolute';
      el.style.left = `${(ed.x_pct || 0) * 100}%`;
      el.style.top = `${(ed.y_pct || 0) * 100}%`;
      el.style.width = `${(ed.w_pct || 0.2) * 100}%`;
      el.style.height = `${(ed.h_pct || 0.03) * 100}%`;
      el.style.outline = selected ? '2px solid #4f46e5' : '1px dashed rgba(99,102,241,0.55)';
      el.style.borderRadius = '2px';
      el.style.cursor = 'grab';
      el.style.boxSizing = 'border-box';
      el.style.userSelect = 'none';
      el.style.touchAction = 'none';
      el.style.zIndex = selected ? '28' : '16';

      if (ed.kind === 'imagen' && ed.imageDataUrl) {
        el.style.opacity = String(ed.opacity != null ? ed.opacity : 1);
        const img = document.createElement('img');
        img.src = ed.imageDataUrl;
        img.alt = ed.imageNombre || 'Imagen PDF';
        img.draggable = false;
        img.style.cssText = 'width:100%;height:100%;object-fit:fill;display:block;pointer-events:none;';
        el.appendChild(img);
      } else if (ed.kind === 'rect') {
        el.style.opacity = String(ed.opacity != null ? ed.opacity : 1);
        el.style.background = ed.filled ? (ed.fill_color || '#ffffff') : 'transparent';
        if (Number(ed.stroke_width || 0) > 0) {
          el.style.border = `${Math.max(1, Number(ed.stroke_width || 1) * zoomScale * 0.8)}px solid ${ed.stroke_color || '#0f172a'}`;
        }
      } else if (ed.kind === 'linea') {
        el.style.opacity = String(ed.opacity != null ? ed.opacity : 1);
        el.style.display = 'flex';
        el.style.alignItems = 'center';
        const lineDiv = document.createElement('div');
        lineDiv.style.width = '100%';
        lineDiv.style.height = `${Math.max(1, Number(ed.stroke_width || 1.5) * zoomScale * 0.85)}px`;
        lineDiv.style.background = ed.stroke_color || '#0f172a';
        lineDiv.style.pointerEvents = 'none';
        el.appendChild(lineDiv);
      } else {
        el.style.background = ed.cubrir_fondo !== false ? (ed.bg_color || '#ffffff') : 'transparent';
        el.style.color = ed.color || '#0f172a';
        el.style.fontFamily = ed.font_family === 'TimesRoman'
          ? 'Georgia, "Times New Roman", serif'
          : (ed.font_family === 'Courier' ? '"Courier New", monospace' : 'Arial, Helvetica, sans-serif');
        el.style.fontWeight = ed.bold ? '700' : '400';
        el.style.fontStyle = ed.italic ? 'italic' : 'normal';
        el.style.fontSize = `${Math.max(6, Number(ed.font_size || 10.5) * zoomScale)}px`;
        el.style.lineHeight = '1.18';
        el.style.textAlign = ed.align || 'left';
        el.style.whiteSpace = 'pre-wrap';
        el.style.wordBreak = 'break-word';
        el.style.overflow = 'hidden';
        el.style.padding = '0 1px';
        el.textContent = ed.texto || '';
      }

      const edHandle = document.createElement('div');
      edHandle.setAttribute('data-resize-handle', '1');
      edHandle.style.cssText = 'position:absolute;right:-5px;bottom:-5px;width:12px;height:12px;background:#4f46e5;border:1.5px solid #ffffff;border-radius:3px;cursor:nwse-resize;touch-action:none;';
      el.appendChild(edHandle);

      el.addEventListener('pointerdown', (ev) => {
        if (ev.button && ev.button !== 0) return;
        ev.stopPropagation();

        const cambioSel = state.editor.selectedEditId !== ed.id || state.editor.selectedFieldId !== null;
        state.editor.selectedEditId = ed.id;
        state.editor.selectedFieldId = null;
        actualizarEstiloSeleccionOverlay();
        if (cambioSel) renderInspectorCamposEditor();

        const rect = overlay.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const isResize = ev.target === edHandle || (ev.target && ev.target.getAttribute('data-resize-handle') === '1');
        const startX = ev.clientX;
        const startY = ev.clientY;
        const origXPct = ed.x_pct;
        const origYPct = ed.y_pct;
        const origWPct = ed.w_pct;
        const origHPct = ed.h_pct;

        el.style.cursor = isResize ? 'nwse-resize' : 'grabbing';
        try { el.setPointerCapture(ev.pointerId); } catch (_e) {}

        let rafId = null;
        let lastMove = null;

        function aplicarEditFrame() {
          rafId = null;
          if (!lastMove) return;
          const dx = (lastMove.clientX - startX) / rect.width;
          const dy = (lastMove.clientY - startY) / rect.height;
          if (isResize) {
            ed.w_pct = Math.max(0.02, Math.min(1 - ed.x_pct, snapCoord_(origWPct + dx)));
            ed.h_pct = Math.max(0.012, Math.min(1 - ed.y_pct, snapCoord_(origHPct + dy)));
            el.style.width = `${ed.w_pct * 100}%`;
            el.style.height = `${ed.h_pct * 100}%`;
          } else {
            ed.x_pct = Math.max(0, Math.min(1 - ed.w_pct, snapCoord_(origXPct + dx)));
            ed.y_pct = Math.max(0, Math.min(1 - ed.h_pct, snapCoord_(origYPct + dy)));
            el.style.left = `${ed.x_pct * 100}%`;
            el.style.top = `${ed.y_pct * 100}%`;
          }
          actualizarCoordsBadgeInspector(ed);
        }

        function onMove(mv) {
          lastMove = { clientX: mv.clientX, clientY: mv.clientY };
          if (rafId === null) rafId = window.requestAnimationFrame(aplicarEditFrame);
        }

        function onUp(upEv) {
          if (rafId !== null) {
            window.cancelAnimationFrame(rafId);
            aplicarEditFrame();
          }
          el.style.cursor = 'grab';
          try { if (upEv && el.hasPointerCapture(upEv.pointerId)) el.releasePointerCapture(upEv.pointerId); } catch (_e) {}
          el.removeEventListener('pointermove', onMove);
          el.removeEventListener('pointerup', onUp);
          el.removeEventListener('pointercancel', onUp);
          actualizarCoordsBadgeInspector(ed);
        }

        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerup', onUp);
        el.addEventListener('pointercancel', onUp);
      });

      frag.appendChild(el);
    });

    const camposPag = state.editor.campos.filter((c) => Number(c.pagina || 1) === state.editor.currentPage);
    camposPag.forEach((c) => {
      const el = document.createElement('div');
      el.setAttribute('data-field-id', c.id);
      const selected = c.id === state.editor.selectedFieldId;
      const st = obtenerEstilosCajaCampo(c, selected);

      el.style.position = 'absolute';
      el.style.left = `${(c.x_pct || 0) * 100}%`;
      el.style.top = `${(c.y_pct || 0) * 100}%`;
      el.style.width = `${(c.w_pct || 0.2) * 100}%`;
      el.style.height = `${(c.h_pct || 0.03) * 100}%`;
      el.style.border = st.border;
      el.style.background = st.bgCol;
      el.style.borderRadius = '3px';
      el.style.cursor = 'grab';
      el.style.boxSizing = 'border-box';
      el.style.userSelect = 'none';
      el.style.touchAction = 'none';
      el.style.zIndex = selected ? '25' : '10';
      el.title = `${c.etiqueta} (${c.origen_campo})`;

      const lbl = document.createElement('span');
      lbl.className = 'campo-tag-lbl';
      lbl.textContent = obtenerTextoEtiquetaCaja(c);
      lbl.style.position = 'absolute';
      lbl.style.top = '-16px';
      lbl.style.left = '0';
      lbl.style.fontSize = '10px';
      lbl.style.fontWeight = '700';
      lbl.style.padding = '1px 4px';
      lbl.style.borderRadius = '3px';
      lbl.style.whiteSpace = 'nowrap';
      lbl.style.background = st.tagBg;
      lbl.style.color = '#ffffff';
      lbl.style.pointerEvents = 'none';
      el.appendChild(lbl);

      const esTextoRellenable = c.tipo !== 'firma' && c.tipo !== 'sello' && c.tipo !== 'borrador'
        && c.origen_campo !== 'campo_vacio' && c.origen_campo !== 'sello_institucional';
      if (esTextoRellenable) {
        const prevDiv = document.createElement('div');
        prevDiv.className = 'campo-sample-preview';
        prevDiv.style.position = 'absolute';
        prevDiv.style.inset = '0';
        prevDiv.style.pointerEvents = 'none';
        prevDiv.style.overflow = 'hidden';
        prevDiv.style.whiteSpace = 'nowrap';
        prevDiv.style.textOverflow = 'ellipsis';
        prevDiv.style.fontFamily = 'Helvetica, Arial, sans-serif';
        prevDiv.style.lineHeight = '1.1';
        el.appendChild(prevDiv);
        aplicarPreviewTextoEnCajaEditor_(el, c);
      }

      const handle = document.createElement('div');
      handle.setAttribute('data-resize-handle', '1');
      handle.style.position = 'absolute';
      handle.style.right = '-5px';
      handle.style.bottom = '-5px';
      handle.style.width = '12px';
      handle.style.height = '12px';
      handle.style.background = '#1d4ed8';
      handle.style.border = '1.5px solid #ffffff';
      handle.style.borderRadius = '3px';
      handle.style.cursor = 'nwse-resize';
      handle.style.touchAction = 'none';
      el.appendChild(handle);

      el.addEventListener('pointerdown', (ev) => {
        if (ev.button && ev.button !== 0) return;
        ev.stopPropagation();

        // Actualizar selección SIN destruir el DOM (mantiene el elemento vivo durante el drag a 60fps)
        const cambioSel = state.editor.selectedFieldId !== c.id || state.editor.selectedEditId !== null;
        state.editor.selectedFieldId = c.id;
        state.editor.selectedEditId = null;
        actualizarEstiloSeleccionOverlay();
        if (cambioSel) renderInspectorCamposEditor();

        const rect = overlay.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        const isResize = ev.target === handle || (ev.target && ev.target.getAttribute('data-resize-handle') === '1');
        const startX = ev.clientX;
        const startY = ev.clientY;
        const origXPct = c.x_pct;
        const origYPct = c.y_pct;
        const origWPct = c.w_pct;
        const origHPct = c.h_pct;
        const preDragCampos = JSON.parse(JSON.stringify(state.editor.campos || []));
        const preDragSelId = state.editor.selectedFieldId || null;

        el.style.cursor = isResize ? 'nwse-resize' : 'grabbing';
        try { el.setPointerCapture(ev.pointerId); } catch (_e) {}

        let rafId = null;
        let lastMove = null;

        function aplicarFrame() {
          rafId = null;
          if (!lastMove) return;
          const dx = (lastMove.clientX - startX) / rect.width;
          const dy = (lastMove.clientY - startY) / rect.height;
          if (isResize) {
            c.w_pct = Math.max(0.03, Math.min(1 - c.x_pct, snapCoord_(origWPct + dx)));
            c.h_pct = Math.max(0.015, Math.min(1 - c.y_pct, snapCoord_(origHPct + dy)));
            el.style.width = `${c.w_pct * 100}%`;
            el.style.height = `${c.h_pct * 100}%`;
          } else {
            c.x_pct = Math.max(0, Math.min(1 - c.w_pct, snapCoord_(origXPct + dx)));
            c.y_pct = Math.max(0, Math.min(1 - c.h_pct, snapCoord_(origYPct + dy)));
            el.style.left = `${c.x_pct * 100}%`;
            el.style.top = `${c.y_pct * 100}%`;
          }
          actualizarCoordsBadgeInspector(c);
        }

        function onMove(mv) {
          lastMove = { clientX: mv.clientX, clientY: mv.clientY };
          if (rafId === null) {
            rafId = window.requestAnimationFrame(aplicarFrame);
          }
        }

        function onUp(upEv) {
          if (rafId !== null) {
            window.cancelAnimationFrame(rafId);
            aplicarFrame();
          }
          el.style.cursor = 'grab';
          try { if (upEv && el.hasPointerCapture(upEv.pointerId)) el.releasePointerCapture(upEv.pointerId); } catch (_e) {}
          el.removeEventListener('pointermove', onMove);
          el.removeEventListener('pointerup', onUp);
          el.removeEventListener('pointercancel', onUp);
          if (c.x_pct !== origXPct || c.y_pct !== origYPct || c.w_pct !== origWPct || c.h_pct !== origHPct) {
            if (!Array.isArray(state.editor.history)) state.editor.history = [];
            state.editor.history.push({ campos: preDragCampos, selectedFieldId: preDragSelId });
            if (state.editor.history.length > 35) state.editor.history.shift();
            actualizarBotonDeshacerEditor_();
          }
          actualizarCoordsBadgeInspector(c);
        }

        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerup', onUp);
        el.addEventListener('pointercancel', onUp);
      });

      frag.appendChild(el);
    });
    overlay.appendChild(frag);
  }

  function setupOverlayClickListener() {
    const overlay = document.getElementById('overlayCamposPlantilla');
    const scrollWrap = document.getElementById('editorPdfScrollWrap');
    if (scrollWrap && !scrollWrap.dataset.boundWheelZoom) {
      scrollWrap.dataset.boundWheelZoom = '1';
      scrollWrap.addEventListener('wheel', (ev) => {
        if (!(ev.ctrlKey || ev.metaKey)) return;
        if (!state.editor.pdfBase64) return;
        ev.preventDefault();
        const rect = scrollWrap.getBoundingClientRect();
        const rx = scrollWrap.scrollWidth > 0
          ? (scrollWrap.scrollLeft + (ev.clientX - rect.left)) / scrollWrap.scrollWidth
          : 0.5;
        const ry = scrollWrap.scrollHeight > 0
          ? (scrollWrap.scrollTop + (ev.clientY - rect.top)) / scrollWrap.scrollHeight
          : 0.5;
        const delta = ev.deltaY < 0 ? 0.15 : -0.15;
        setZoomEditorPdf(Number(state.editor.zoom || 1.0) + delta, { rx, ry });
      }, { passive: false });
    }
    if (!overlay || overlay.dataset.boundClick) return;
    overlay.dataset.boundClick = '1';
    if (!state.editor.addModeTipo) overlay.style.cursor = 'grab';
    overlay.addEventListener('pointerdown', (ev) => {
      if (ev.button && ev.button !== 0 && ev.button !== 1) return;
      const modo = state.editor.addModeTipo;
      if (modo && modo !== 'pan') {
        if (ev.target !== overlay) return;
        const rect = overlay.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const xPct = (ev.clientX - rect.left) / rect.width;
        const yPct = (ev.clientY - rect.top) / rect.height;
        if (modo === 'pdf_texto' || modo === 'pdf_texto_nuevo') {
          agregarEdicionPdfEnCoords_(xPct, yPct, 'texto', { cubrir_fondo: modo === 'pdf_texto', texto: 'Nuevo texto' });
        } else if (modo === 'pdf_forma') {
          agregarEdicionPdfEnCoords_(xPct, yPct, 'rect', { filled: true, fill_color: '#ffffff', stroke_color: '#0f172a', stroke_width: 1 });
        } else {
          agregarCampoEnCoords(xPct, yPct, modo);
        }
        return;
      }
      if (!scrollWrap) return;
      if (modo !== 'pan' && ev.target !== overlay) return;
      ev.preventDefault();
      const startX = ev.clientX;
      const startY = ev.clientY;
      const startLeft = scrollWrap.scrollLeft;
      const startTop = scrollWrap.scrollTop;
      overlay.style.cursor = 'grabbing';
      try { overlay.setPointerCapture(ev.pointerId); } catch (_e) {}

      function onPanMove(mv) {
        scrollWrap.scrollLeft = startLeft - (mv.clientX - startX);
        scrollWrap.scrollTop = startTop - (mv.clientY - startY);
      }

      function onPanUp(upEv) {
        overlay.style.cursor = (state.editor.addModeTipo && state.editor.addModeTipo !== 'pan') ? 'crosshair' : 'grab';
        try { if (upEv && overlay.hasPointerCapture(upEv.pointerId)) overlay.releasePointerCapture(upEv.pointerId); } catch (_e) {}
        overlay.removeEventListener('pointermove', onPanMove);
        overlay.removeEventListener('pointerup', onPanUp);
        overlay.removeEventListener('pointercancel', onPanUp);
      }

      overlay.addEventListener('pointermove', onPanMove);
      overlay.addEventListener('pointerup', onPanUp);
      overlay.addEventListener('pointercancel', onPanUp);
    });

    if (!document.body.dataset.boundEditorKeys) {
      document.body.dataset.boundEditorKeys = '1';
      let lastArrowUndoTs = 0;
      document.addEventListener('keydown', (ev) => {
        const pnl = document.getElementById('panelFirmas_editor');
        if (!pnl || pnl.style.display === 'none') return;
        const tag = (ev.target && ev.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

        if ((ev.ctrlKey || ev.metaKey) && String(ev.key || '').toLowerCase() === 'z' && !ev.shiftKey) {
          ev.preventDefault();
          deshacerCambioEditor();
          return;
        }
        if (ev.key === '+' || ev.key === '=') {
          ev.preventDefault();
          zoomEditorPdf(0.2);
          return;
        }
        if (ev.key === '-' || ev.key === '_') {
          ev.preventDefault();
          zoomEditorPdf(-0.2);
          return;
        }
        if (ev.key === '0' && (ev.ctrlKey || ev.metaKey)) {
          ev.preventDefault();
          setZoomEditorPdf(1.0);
          return;
        }
        if (ev.key === 'Escape' && state.editor.addModeTipo) {
          state.editor.addModeTipo = null;
          overlay.style.cursor = 'grab';
          actualizarBotonesModoEditor();
          renderCajasOverlayEditor();
          return;
        }
        const edSel = (state.editor.pdfEdits || []).find((x) => x.id === state.editor.selectedEditId);
        if (edSel && Number(edSel.pagina || 1) === state.editor.currentPage) {
          if (ev.key === 'Delete' || ev.key === 'Backspace') {
            ev.preventDefault();
            eliminarEdicionPdfEditor(edSel.id);
            return;
          }
          const isArrowEd = ev.key === 'ArrowLeft' || ev.key === 'ArrowRight' || ev.key === 'ArrowUp' || ev.key === 'ArrowDown';
          if (isArrowEd) {
            ev.preventDefault();
            const step = ev.shiftKey ? 0.01 : 0.0025;
            if (ev.key === 'ArrowLeft') edSel.x_pct = Math.max(0, Number((edSel.x_pct - step).toFixed(4)));
            else if (ev.key === 'ArrowRight') edSel.x_pct = Math.min(1 - edSel.w_pct, Number((edSel.x_pct + step).toFixed(4)));
            else if (ev.key === 'ArrowUp') edSel.y_pct = Math.max(0, Number((edSel.y_pct - step).toFixed(4)));
            else if (ev.key === 'ArrowDown') edSel.y_pct = Math.min(1 - edSel.h_pct, Number((edSel.y_pct + step).toFixed(4)));
            const edBox = overlay.querySelector(`[data-edit-id="${CSS.escape(edSel.id)}"]`);
            if (edBox) {
              edBox.style.left = `${edSel.x_pct * 100}%`;
              edBox.style.top = `${edSel.y_pct * 100}%`;
            }
            actualizarCoordsBadgeInspector(edSel);
            return;
          }
        }
        const c = state.editor.campos.find((x) => x.id === state.editor.selectedFieldId);
        if (!c || Number(c.pagina || 1) !== state.editor.currentPage) return;

        if (ev.key === 'Delete' || ev.key === 'Backspace') {
          ev.preventDefault();
          eliminarCampoEditor(c.id);
          return;
        }

        const isArrow = ev.key === 'ArrowLeft' || ev.key === 'ArrowRight' || ev.key === 'ArrowUp' || ev.key === 'ArrowDown';
        if (isArrow) {
          ev.preventDefault();
          const now = Date.now();
          if (now - lastArrowUndoTs > 700) {
            pushUndoEditor_();
          }
          lastArrowUndoTs = now;
          const step = ev.shiftKey ? 0.01 : 0.0025;
          if (ev.key === 'ArrowLeft') c.x_pct = Math.max(0, Number((c.x_pct - step).toFixed(4)));
          else if (ev.key === 'ArrowRight') c.x_pct = Math.min(1 - c.w_pct, Number((c.x_pct + step).toFixed(4)));
          else if (ev.key === 'ArrowUp') c.y_pct = Math.max(0, Number((c.y_pct - step).toFixed(4)));
          else if (ev.key === 'ArrowDown') c.y_pct = Math.min(1 - c.h_pct, Number((c.y_pct + step).toFixed(4)));
          const boxEl = overlay.querySelector(`[data-field-id="${CSS.escape(c.id)}"]`);
          if (boxEl) {
            boxEl.style.left = `${c.x_pct * 100}%`;
            boxEl.style.top = `${c.y_pct * 100}%`;
          }
          actualizarCoordsBadgeInspector(c);
        }
      });
    }
  }

  function renderInspectorCamposEditor() {
    const cont = document.getElementById('editorInspectorCampoContainer');
    const lista = document.getElementById('editorListaCamposResumen');
    const edSel = (state.editor.pdfEdits || []).find((x) => x.id === state.editor.selectedEditId) || null;
    const c = state.editor.campos.find((x) => x.id === state.editor.selectedFieldId) || null;

    if (lista) {
      const qCampo = String((document.getElementById('inpBuscarCampoEditor') || {}).value || '').trim().toLowerCase();
      const editsAll = Array.isArray(state.editor.pdfEdits) ? state.editor.pdfEdits : [];
      const editsFilt = qCampo
        ? editsAll.filter((e) => `p${e.pagina || 1} pag ${e.pagina || 1} ${e.texto || ''} ${e.imageNombre || ''} ${e.kind || ''}`.toLowerCase().includes(qCampo))
        : editsAll;
      const editPillsHtml = editsFilt.map((e) => {
        const act = e.id === state.editor.selectedEditId;
        const ico = e.kind === 'imagen' ? '🖼️ ' : (e.kind === 'rect' ? '▭ ' : (e.kind === 'linea' ? '➖ ' : '📝 '));
        const lblTxt = e.kind === 'imagen'
          ? (e.imageNombre || 'Imagen').slice(0, 18)
          : (e.kind === 'rect' ? 'Rectángulo' : (e.kind === 'linea' ? 'Línea' : (String(e.texto || '').trim().slice(0, 18) || 'Texto')));
        return `<button type="button" data-edit-pill-id="${escHtml(e.id)}" class="firmas-btn firmas-btn--xs" style="border-color:${act ? '#4338ca' : '#c7d2fe'};background:${act ? '#e0e7ff' : '#eef2ff'};color:${act ? '#312e81' : '#3730a3'};" onclick="window.seleccionarEdicionPdfEditor('${escHtml(e.id)}')">${ico}P${e.pagina || 1}: ${escHtml(lblTxt)}</button>`;
      }).join(' ');

      const filtrados = qCampo
        ? state.editor.campos.filter((item) => {
            const hay = `p${item.pagina || 1} pag ${item.pagina || 1} ${item.etiqueta || ''} ${item.id || ''} ${item.origen_campo || ''}`.toLowerCase();
            return hay.includes(qCampo);
          })
        : state.editor.campos;
      const fieldPillsHtml = filtrados.map((item) => {
        const act = item.id === state.editor.selectedFieldId;
        const ico = (item.tipo === 'borrador' || item.origen_campo === 'campo_vacio')
          ? '🧹 '
          : (item.tipo === 'firma' ? '✍️ ' : (item.tipo === 'sello' ? '🏛️ ' : ''));
        return `<button type="button" data-pill-id="${escHtml(item.id)}" class="firmas-btn firmas-btn--xs ${act ? 'firmas-btn-primary' : ''}" onclick="window.seleccionarCampoEditor('${escHtml(item.id)}')">${ico}P${item.pagina || 1}: ${escHtml(item.etiqueta || item.id)}</button>`;
      }).join(' ');

      if (state.editor.campos.length === 0 && editsAll.length === 0) {
        lista.innerHTML = '<span style="font-size:0.76rem;color:#64748b;">Sin campos ni ediciones aún.</span>';
      } else if (!editPillsHtml && !fieldPillsHtml) {
        lista.innerHTML = `<span style="font-size:0.76rem;color:#64748b;">Sin coincidencias para "${escHtml(qCampo)}".</span>`;
      } else {
        lista.innerHTML = [editPillsHtml, fieldPillsHtml].filter(Boolean).join(' ');
      }
    }

    if (!cont) return;
    if (edSel) {
      const kindLbl = edSel.kind === 'imagen'
        ? '🖼️ Imagen en PDF'
        : (edSel.kind === 'rect' ? '▭ Rectángulo / Corrector' : (edSel.kind === 'linea' ? '➖ Línea en PDF' : '📝 Edición de Texto en PDF'));
      let bodyEditHtml = '';
      if (edSel.kind === 'texto') {
        bodyEditHtml = `
          ${edSel.texto_original ? `<div style="font-size:0.72rem;color:#475569;background:#f8fafc;padding:0.4rem 0.6rem;border-radius:8px;border:1px solid #e2e8f0;">Original: <em>"${escHtml(edSel.texto_original)}"</em></div>` : ''}
          <div>
            <label for="editPdfEditTexto" class="firmas-label" style="margin-bottom:4px;">Texto a escribir en el PDF</label>
            <textarea id="editPdfEditTexto" class="firmas-textarea" rows="3" oninput="window.actualizarPropEdicionPdfEditor('texto', this.value)" style="font-size:0.82rem;">${escHtml(edSel.texto || '')}</textarea>
          </div>
          <div style="display:grid;grid-template-columns:1.2fr 0.8fr;gap:0.5rem;">
            <div>
              <label for="editPdfEditFont" class="firmas-label" style="margin-bottom:4px;">Tipografía</label>
              <select id="editPdfEditFont" class="firmas-select firmas-select--sm" onchange="window.actualizarPropEdicionPdfEditor('font_family', this.value)">
                <option value="Helvetica" ${edSel.font_family === 'Helvetica' ? 'selected' : ''}>Helvetica / Arial</option>
                <option value="TimesRoman" ${edSel.font_family === 'TimesRoman' ? 'selected' : ''}>Times New Roman</option>
                <option value="Courier" ${edSel.font_family === 'Courier' ? 'selected' : ''}>Courier Monospace</option>
              </select>
            </div>
            <div>
              <label for="editPdfEditSize" class="firmas-label" style="margin-bottom:4px;">Tamaño (pt)</label>
              <input type="number" id="editPdfEditSize" class="firmas-input firmas-input--sm" min="5" max="48" step="0.5" value="${Number(edSel.font_size || 10.5)}" oninput="window.actualizarPropEdicionPdfEditor('font_size', parseFloat(this.value) || 10.5)"/>
            </div>
          </div>
          <div style="display:flex;gap:0.35rem;flex-wrap:wrap;align-items:center;">
            <button type="button" class="firmas-btn firmas-btn--xs ${edSel.bold ? 'firmas-btn-navy' : ''}" onclick="window.actualizarPropEdicionPdfEditor('bold', ${!edSel.bold})" title="Negrita"><strong>B</strong></button>
            <button type="button" class="firmas-btn firmas-btn--xs ${edSel.italic ? 'firmas-btn-navy' : ''}" onclick="window.actualizarPropEdicionPdfEditor('italic', ${!edSel.italic})" title="Cursiva"><em>I</em></button>
            <button type="button" class="firmas-btn firmas-btn--xs ${(!edSel.align || edSel.align === 'left') ? 'firmas-btn-soft-blue' : ''}" onclick="window.actualizarPropEdicionPdfEditor('align', 'left')" title="Alinear a la izquierda">◧ Izq</button>
            <button type="button" class="firmas-btn firmas-btn--xs ${edSel.align === 'center' ? 'firmas-btn-soft-blue' : ''}" onclick="window.actualizarPropEdicionPdfEditor('align', 'center')" title="Centrar texto">◫ Centro</button>
            <button type="button" class="firmas-btn firmas-btn--xs ${edSel.align === 'right' ? 'firmas-btn-soft-blue' : ''}" onclick="window.actualizarPropEdicionPdfEditor('align', 'right')" title="Alinear a la derecha">◨ Der</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0.5rem;align-items:center;">
            <div>
              <label for="editPdfEditColor" class="firmas-label" style="margin-bottom:4px;">Color texto</label>
              <input type="color" id="editPdfEditColor" value="${escHtml(edSel.color || '#0f172a')}" oninput="window.actualizarPropEdicionPdfEditor('color', this.value)" style="width:100%;height:34px;border:1px solid #cbd5e1;border-radius:8px;padding:2px;background:#fff;cursor:pointer;"/>
            </div>
            <div>
              <label class="firmas-check-pill firmas-check-pill--compact" style="margin-top:16px;justify-content:center;">
                <input type="checkbox" ${edSel.cubrir_fondo !== false ? 'checked' : ''} onchange="window.actualizarPropEdicionPdfEditor('cubrir_fondo', this.checked)"/>
                <span>Tapar fondo</span>
              </label>
            </div>
          </div>
          ${edSel.cubrir_fondo !== false ? `
            <div>
              <label for="editPdfEditBgColor" class="firmas-label" style="margin-bottom:4px;">Color de fondo / corrector</label>
              <input type="color" id="editPdfEditBgColor" value="${escHtml(edSel.bg_color || '#ffffff')}" oninput="window.actualizarPropEdicionPdfEditor('bg_color', this.value)" style="width:100%;height:34px;border:1px solid #cbd5e1;border-radius:8px;padding:2px;background:#fff;cursor:pointer;"/>
            </div>
          ` : ''}
        `;
      } else if (edSel.kind === 'imagen') {
        bodyEditHtml = `
          <div style="font-size:0.76rem;color:#334155;background:#f0fdfa;border:1px solid #99f6e4;border-radius:9px;padding:0.55rem 0.7rem;">
            Archivo: <strong>${escHtml(edSel.imageNombre || 'Imagen')}</strong>. Arrastrá para mover o usá la esquina inferior derecha para cambiar su tamaño.
          </div>
          <div>
            <label for="editPdfEditOpacity" class="firmas-label" style="margin-bottom:4px;">Opacidad (${Math.round((edSel.opacity != null ? edSel.opacity : 1) * 100)}%)</label>
            <input type="range" id="editPdfEditOpacity" min="0.1" max="1" step="0.05" value="${Number(edSel.opacity != null ? edSel.opacity : 1)}" oninput="window.actualizarPropEdicionPdfEditor('opacity', parseFloat(this.value))" style="width:100%;accent-color:#0d9488;"/>
          </div>
        `;
      } else {
        bodyEditHtml = `
          <div>
            <label for="editPdfEditShapeKind" class="firmas-label" style="margin-bottom:4px;">Tipo de forma</label>
            <select id="editPdfEditShapeKind" class="firmas-select firmas-select--sm" onchange="window.actualizarPropEdicionPdfEditor('kind', this.value)">
              <option value="rect" ${edSel.kind === 'rect' ? 'selected' : ''}>▭ Rectángulo / Corrector</option>
              <option value="linea" ${edSel.kind === 'linea' ? 'selected' : ''}>Línea horizontal</option>
            </select>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0.5rem;">
            ${edSel.kind === 'rect' ? `
              <div>
                <label class="firmas-check-pill firmas-check-pill--compact" style="margin-bottom:4px;justify-content:center;">
                  <input type="checkbox" ${edSel.filled !== false ? 'checked' : ''} onchange="window.actualizarPropEdicionPdfEditor('filled', this.checked)"/>
                  <span>Relleno sólido</span>
                </label>
                <input type="color" aria-label="Color de relleno" value="${escHtml(edSel.fill_color || '#ffffff')}" oninput="window.actualizarPropEdicionPdfEditor('fill_color', this.value)" style="width:100%;height:34px;border:1px solid #cbd5e1;border-radius:8px;padding:2px;background:#fff;cursor:pointer;"/>
              </div>
            ` : ''}
            <div>
              <label for="editPdfEditStrokeColor" class="firmas-label" style="margin-bottom:4px;">Color borde / línea</label>
              <input type="color" id="editPdfEditStrokeColor" value="${escHtml(edSel.stroke_color || '#0f172a')}" oninput="window.actualizarPropEdicionPdfEditor('stroke_color', this.value)" style="width:100%;height:34px;border:1px solid #cbd5e1;border-radius:8px;padding:2px;background:#fff;cursor:pointer;"/>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0.5rem;">
            <div>
              <label for="editPdfEditStrokeW" class="firmas-label" style="margin-bottom:4px;">Grosor (pt)</label>
              <input type="number" id="editPdfEditStrokeW" class="firmas-input firmas-input--sm" min="0" max="12" step="0.5" value="${Number(edSel.stroke_width != null ? edSel.stroke_width : 1)}" oninput="window.actualizarPropEdicionPdfEditor('stroke_width', parseFloat(this.value) || 0)"/>
            </div>
            <div>
              <label for="editPdfEditShapeOp" class="firmas-label" style="margin-bottom:4px;">Opacidad (${Math.round((edSel.opacity != null ? edSel.opacity : 1) * 100)}%)</label>
              <input type="range" id="editPdfEditShapeOp" min="0.1" max="1" step="0.05" value="${Number(edSel.opacity != null ? edSel.opacity : 1)}" oninput="window.actualizarPropEdicionPdfEditor('opacity', parseFloat(this.value))" style="width:100%;accent-color:#4f46e5;"/>
            </div>
          </div>
        `;
      }

      cont.innerHTML = `
        <div class="firmas-section-box" style="padding:0.95rem;display:flex;flex-direction:column;gap:0.65rem;border-color:#a5b4fc;background:#f8faff;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;flex-wrap:wrap;">
            <strong style="font-size:0.83rem;color:#312e81;">${kindLbl} (Pág. ${edSel.pagina || 1})</strong>
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
              <button type="button" class="firmas-btn firmas-btn--xs firmas-btn-soft-blue" onclick="window.duplicarEdicionPdfEditor('${escHtml(edSel.id)}')">Duplicar</button>
              <button type="button" class="firmas-btn firmas-btn--xs firmas-btn-danger" onclick="window.eliminarEdicionPdfEditor('${escHtml(edSel.id)}')">Quitar</button>
            </div>
          </div>
          <div id="lblEditorEditCoords" class="font-mono" style="font-size:0.7rem;color:#475569;background:#ffffff;padding:4px 8px;border-radius:7px;border:1px solid #e2e8f0;">
            X: ${(Number(edSel.x_pct || 0) * 100).toFixed(1)}% · Y: ${(Number(edSel.y_pct || 0) * 100).toFixed(1)}% · Ancho: ${(Number(edSel.w_pct || 0) * 100).toFixed(1)}% · Alto: ${(Number(edSel.h_pct || 0) * 100).toFixed(1)}%
          </div>
          ${bodyEditHtml}
          <button type="button" class="firmas-btn firmas-btn--sm firmas-btn-emerald" onclick="window.aplicarEdicionesAlPdfBaseEditor()" style="margin-top:0.2rem;">🧱 Aplicar todas las ediciones al PDF (${(state.editor.pdfEdits || []).length})</button>
        </div>
      `;
      return;
    }
    if (!c) {
      cont.innerHTML = '<div style="padding:1.1rem;background:#f8fafc;border-radius:12px;border:1.5px dashed #cbd5e1;font-size:0.81rem;color:#64748b;line-height:1.5;">Hacé clic sobre un cuadro en el PDF (o usá <strong>Editar Texto</strong>, <strong>Imagen</strong> o <strong>▭ Forma</strong> arriba) para editar completamente el documento. Podés usar las flechas del teclado para ajustar posición con precisión o <strong>Ctrl + rueda</strong> para hacer zoom.</div>';
      return;
    }

    const optHtml = ORIGENES_CAMPO.map((o) =>
      `<option value="${escHtml(o.value)}" ${c.origen_campo === o.value ? 'selected' : ''}>${escHtml(o.label)}</option>`
    ).join('');

    const esBorrador = c.tipo === 'borrador' || c.origen_campo === 'campo_vacio';

    let extraFirmaHtml = '';
    if (c.tipo === 'firma') {
      const fOpts = FIRMANTES_DISPONIBLES.map((f) =>
        `<option value="${escHtml(f.clave)}" ${(c.firmante_clave || 'firmante_1') === f.clave ? 'selected' : ''}>${escHtml(f.label)}</option>`
      ).join('');
      extraFirmaHtml = `
        <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:0.7rem;display:flex;flex-direction:column;gap:0.5rem;">
          <div>
            <label class="firmas-label" style="color:#065f46;margin-bottom:4px;">Persona asignada a esta caja de firma:</label>
            <select class="firmas-select firmas-select--sm" onchange="window.actualizarPropCampoEditor('firmante_clave', this.value)" style="border-color:#6ee7b7;">${fOpts}</select>
          </div>
          <div>
            <label class="firmas-label" style="color:#065f46;margin-bottom:4px;">Etiqueta visible del firmante:</label>
            <input type="text" class="firmas-input firmas-input--sm" value="${escHtml(c.firmante_etiqueta || c.etiqueta || 'Titular / Asociado')}" oninput="window.actualizarPropCampoEditor('firmante_etiqueta', this.value)" style="border-color:#6ee7b7;"/>
          </div>
        </div>
      `;
    }

    const fuenteBadge = c.fuente === 'ia_gemini'
      ? '<span style="font-size:0.66rem;padding:2px 7px;border-radius:9999px;background:#e0e7ff;color:#3730a3;font-weight:800;">IA</span>'
      : (c.fuente === 'regla' ? '<span style="font-size:0.66rem;padding:2px 7px;border-radius:9999px;background:#fef3c7;color:#92400e;font-weight:800;">Regla PDF</span>' : '');

    const textoPrevBox = c.texto_referencia
      ? `<div style="font-size:0.72rem;color:#64748b;background:#fffbeb;padding:0.45rem 0.65rem;border-radius:8px;border:1px solid #fde68a;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
           <span>Texto previo detectado: "${escHtml(c.texto_referencia)}"</span>
           ${!esBorrador ? `<button type="button" class="firmas-btn firmas-btn--xs firmas-btn-soft-blue" onclick="window.convertirCampoSoloBorradorEditor('${escHtml(c.id)}', true)">Borrar y dejar vacío</button>` : ''}
         </div>`
      : '';

    cont.innerHTML = `
      <div class="firmas-section-box" style="padding:0.95rem;display:flex;flex-direction:column;gap:0.65rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;flex-wrap:wrap;">
          <strong style="font-size:0.83rem;color:#0f2744;display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;">Campo: ${escHtml(c.id)} (Pág. ${c.pagina || 1}) ${fuenteBadge}</strong>
          <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
            ${esBorrador
              ? `<button type="button" class="firmas-btn firmas-btn--xs" onclick="window.convertirCampoSoloBorradorEditor('${escHtml(c.id)}', false)" style="border-color:#f59e0b;background:#fffbeb;color:#b45309;">Hacer rellenable</button>`
              : `<button type="button" class="firmas-btn firmas-btn--xs firmas-btn-soft-blue" onclick="window.convertirCampoSoloBorradorEditor('${escHtml(c.id)}', true)" title="Elimina el texto previo del PDF sin pedir texto nuevo">Dejar vacío</button>`}
            <button type="button" class="firmas-btn firmas-btn--xs firmas-btn-soft-blue" onclick="window.duplicarCampoEditor('${escHtml(c.id)}')">Duplicar</button>
            <button type="button" class="firmas-btn firmas-btn--xs firmas-btn-danger" onclick="window.eliminarCampoEditor('${escHtml(c.id)}')">Quitar</button>
          </div>
        </div>
        <div id="lblEditorCampoCoords" class="font-mono" style="font-size:0.7rem;color:#475569;background:#ffffff;padding:4px 8px;border-radius:7px;border:1px solid #e2e8f0;">
          X: ${(Number(c.x_pct || 0) * 100).toFixed(1)}% · Y: ${(Number(c.y_pct || 0) * 100).toFixed(1)}% · Ancho: ${(Number(c.w_pct || 0) * 100).toFixed(1)}% · Alto: ${(Number(c.h_pct || 0) * 100).toFixed(1)}%
        </div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
          <span style="font-size:0.68rem;font-weight:700;color:#64748b;margin-right:2px;">Alinear:</span>
          <button type="button" class="firmas-btn firmas-btn--xs" onclick="window.alinearCampoEditor('izq')" title="Pegar al margen izquierdo (5%)">◧ Izq</button>
          <button type="button" class="firmas-btn firmas-btn--xs" onclick="window.alinearCampoEditor('centro_h')" title="Centrar horizontalmente en la página">◫ Centro</button>
          <button type="button" class="firmas-btn firmas-btn--xs" onclick="window.alinearCampoEditor('der')" title="Pegar al margen derecho (95%)">◨ Der</button>
          <button type="button" class="firmas-btn firmas-btn--xs firmas-btn-soft-blue" onclick="window.alinearCampoEditor('ancho_std')" title="Ajustar ancho estándar (25%)">Ancho 25%</button>
          <button type="button" class="firmas-btn firmas-btn--xs firmas-btn-soft-blue" onclick="window.alinearCampoEditor('alto_std')" title="Ajustar alto estándar según tipo de campo">Alto est.</button>
        </div>
        ${textoPrevBox}
        ${Number(state.editor.totalPages || 1) > 1 ? `
          <div>
            <label for="editCampoPagina" class="firmas-label" style="margin-bottom:4px;">Página donde se estampa</label>
            <select id="editCampoPagina" class="firmas-select firmas-select--sm" onchange="window.moverCampoAPaginaEditor && window.moverCampoAPaginaEditor(this.value)">
              ${Array.from({ length: Number(state.editor.totalPages || 1) }, (_, idxP) => {
                const pNum = idxP + 1;
                return `<option value="${pNum}" ${Number(c.pagina || 1) === pNum ? 'selected' : ''}>Página ${pNum}</option>`;
              }).join('')}
            </select>
          </div>
        ` : ''}
        <div>
          <label for="editCampoEtiqueta" class="firmas-label" style="margin-bottom:4px;">Etiqueta visible</label>
          <input type="text" id="editCampoEtiqueta" class="firmas-input firmas-input--sm" value="${escHtml(c.etiqueta || '')}" oninput="window.actualizarPropCampoEditor('etiqueta', this.value)"/>
        </div>
        <div>
          <label for="editCampoOrigen" class="firmas-label" style="margin-bottom:4px;">Tipo / Dato del expediente a estampar</label>
          <select id="editCampoOrigen" class="firmas-select firmas-select--sm" onchange="window.actualizarOrigenCampoEditor(this.value)">${optHtml}</select>
        </div>
        ${extraFirmaHtml}
        ${esBorrador ? `
          <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;padding:0.65rem 0.78rem;font-size:0.74rem;color:#0369a1;line-height:1.42;">
            <strong>Modo Campo Vacío activo:</strong> al generar o firmar el PDF, todo texto precompleto (o campo previo) cubierto por este recuadro se borrará en blanco sin escribir nada encima. Podés convertirlo en rellenable en cualquier momento.
          </div>
        ` : `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(130px,100%),1fr));gap:0.55rem;align-items:end;">
            <div>
              <label for="editCampoFontSize" class="firmas-label" style="margin-bottom:4px;">Tamaño fuente (pt)</label>
              <div style="display:flex;gap:4px;align-items:center;">
                <button type="button" class="firmas-btn firmas-btn--xs" style="width:26px;padding:0;height:30px;" onclick="window.ajustarFontSizeCampoEditor && window.ajustarFontSizeCampoEditor(-0.5)" title="Disminuir fuente">−</button>
                <input type="number" id="editCampoFontSize" class="firmas-input firmas-input--sm" min="6" max="24" step="0.5" value="${Number(c.font_size || 10)}" oninput="window.actualizarPropCampoEditor('font_size', parseFloat(this.value) || 10)"/>
                <button type="button" class="firmas-btn firmas-btn--xs" style="width:26px;padding:0;height:30px;" onclick="window.ajustarFontSizeCampoEditor && window.ajustarFontSizeCampoEditor(0.5)" title="Aumentar fuente">+</button>
              </div>
            </div>
            <div>
              <label class="firmas-check-pill firmas-check-pill--compact" style="width:100%;justify-content:center;" title="Blanquea el texto previo que hubiera debajo en el PDF base">
                <input type="checkbox" ${c.cubrir_fondo !== false ? 'checked' : ''} onchange="window.actualizarPropCampoEditor('cubrir_fondo', this.checked)"/>
                <span>Fondo blanco</span>
              </label>
            </div>
          </div>
          ${(c.tipo !== 'firma' && c.tipo !== 'sello' && c.origen_campo !== 'sello_institucional') ? (() => {
            const curAlign = String(c.text_align || c.alineacion || 'left').toLowerCase();
            const curValign = String(c.valign || c.alineacion_vertical || 'middle').toLowerCase();
            const curBold = Boolean(c.bold) || String(c.font_weight || '').toLowerCase() === 'bold';
            const curColor = String(c.text_color || '#0f172a');
            const mkBtn = (active) => active
              ? 'firmas-btn firmas-btn--xs firmas-btn-navy'
              : 'firmas-btn firmas-btn--xs';
            return `
          <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:0.65rem 0.75rem;display:flex;flex-direction:column;gap:0.55rem;">
            <div style="font-size:0.74rem;font-weight:800;color:#0f2744;">Vista previa y estilo del texto dentro del campo</div>
            <div>
              <label for="editCampoTextoEjemplo" class="firmas-label" style="margin-bottom:4px;">Texto de ejemplo (solo para probar cómo queda en el PDF)</label>
              <div style="display:flex;gap:4px;align-items:center;">
                <input type="text" id="editCampoTextoEjemplo" class="firmas-input firmas-input--sm" value="${escHtml(c.texto_ejemplo || '')}" oninput="window.actualizarPropCampoEditor('texto_ejemplo', this.value)" placeholder="${escHtml(obtenerTextoEjemploCampo_(c))}"/>
                <button type="button" class="firmas-btn firmas-btn--xs firmas-btn-soft-blue" onclick="window.aplicarEjemploAutoCampoEditor && window.aplicarEjemploAutoCampoEditor()" title="Cargar texto de ejemplo realista según el tipo de campo">Auto</button>
                ${c.texto_ejemplo ? `<button type="button" class="firmas-btn firmas-btn--xs" onclick="window.actualizarPropCampoEditor('texto_ejemplo', '');window.renderInspectorCamposEditor && window.renderInspectorCamposEditor();" title="Limpiar texto de ejemplo">×</button>` : ''}
              </div>
            </div>
            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;justify-content:space-between;">
              <div style="display:flex;gap:3px;align-items:center;">
                <span style="font-size:0.68rem;font-weight:700;color:#64748b;margin-right:2px;">Alineación:</span>
                <button type="button" class="${mkBtn(curAlign === 'left')}" onclick="window.actualizarEstiloTextoCampoEditor('text_align','left')" title="Alinear texto a la izquierda">Izq</button>
                <button type="button" class="${mkBtn(curAlign === 'center')}" onclick="window.actualizarEstiloTextoCampoEditor('text_align','center')" title="Centrar texto horizontalmente">↔ Centro</button>
                <button type="button" class="${mkBtn(curAlign === 'right')}" onclick="window.actualizarEstiloTextoCampoEditor('text_align','right')" title="Alinear texto a la derecha">Der</button>
              </div>
              <div style="display:flex;gap:3px;align-items:center;">
                <span style="font-size:0.68rem;font-weight:700;color:#64748b;margin-right:2px;">Vert.:</span>
                <button type="button" class="${mkBtn(curValign === 'top')}" onclick="window.actualizarEstiloTextoCampoEditor('valign','top')" title="Alinear arriba">↑</button>
                <button type="button" class="${mkBtn(curValign === 'middle')}" onclick="window.actualizarEstiloTextoCampoEditor('valign','middle')" title="Centrar verticalmente">↕</button>
                <button type="button" class="${mkBtn(curValign === 'bottom')}" onclick="window.actualizarEstiloTextoCampoEditor('valign','bottom')" title="Alinear abajo">↓</button>
              </div>
            </div>
            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;">
              <button type="button" class="${mkBtn(curBold)}" onclick="window.actualizarEstiloTextoCampoEditor('bold', ${!curBold})" title="Alternar negrita en el texto estampado"><strong>B</strong> Negrita</button>
              <label style="display:inline-flex;align-items:center;gap:5px;font-size:0.72rem;font-weight:700;color:#334155;">
                <span>Color:</span>
                <input type="color" id="editCampoTextColor" value="${escHtml(curColor)}" oninput="window.actualizarPropCampoEditor('text_color', this.value)" style="width:28px;height:24px;padding:0;border:1px solid #cbd5e1;border-radius:5px;cursor:pointer;background:transparent;"/>
              </label>
            </div>
          </div>
          <div>
            <label for="editCampoCompletarPor" class="firmas-label" style="margin-bottom:4px;">Quién completa por defecto</label>
            <select id="editCampoCompletarPor" class="firmas-select firmas-select--sm" onchange="window.actualizarPropCampoEditor('completar_por', this.value)">
              <option value="analista" ${String(c.completar_por || 'analista').toLowerCase() !== 'asociado' ? 'selected' : ''}>‍Analista (al generar enlace)</option>
              <option value="asociado" ${String(c.completar_por || 'analista').toLowerCase() === 'asociado' ? 'selected' : ''}>Asociado (en el Paso 1)</option>
            </select>
          </div>`;
          })() : ''}
          <div>
            <label for="editCampoValorManual" class="firmas-label" style="margin-bottom:4px;">Valor por defecto / texto fijo (opcional)</label>
            <div style="display:flex;gap:5px;align-items:center;">
              <input type="text" id="editCampoValorManual" class="firmas-input firmas-input--sm" value="${escHtml(c.valor_manual || '')}" oninput="window.actualizarPropCampoEditor('valor_manual', this.value)" placeholder="Se usa si el dato es manual"/>
              <button type="button" class="firmas-btn firmas-btn--sm firmas-btn-soft-blue" onclick="window.vaciarValorCampoEditor('${escHtml(c.id)}')" title="Borrar texto precompleto y dejar este campo vacío para completar">Vaciar</button>
            </div>
          </div>
        `}
      </div>
    `;
  }

  function vaciarValorCampoEditor(cid) {
    const c = state.editor.campos.find((x) => x.id === (cid || state.editor.selectedFieldId));
    if (!c) return;
    pushUndoEditor_();
    c.valor_manual = '';
    c.cubrir_fondo = true;
    if (c.tipo !== 'firma' && c.tipo !== 'sello' && c.tipo !== 'borrador') {
      c.origen_campo = 'manual';
      c.tipo = 'texto';
    }
    renderCajasOverlayEditor();
    renderInspectorCamposEditor();
    notify('Campo vaciado y con fondo blanco activado para reemplazar texto previo.', 'success');
  }

  function convertirCampoSoloBorradorEditor(cid, hacerBorrador) {
    const c = state.editor.campos.find((x) => x.id === (cid || state.editor.selectedFieldId));
    if (!c) return;
    pushUndoEditor_();
    if (hacerBorrador) {
      c.tipo = 'borrador';
      c.origen_campo = 'campo_vacio';
      c.valor_manual = '';
      c.cubrir_fondo = true;
      if (!c.etiqueta || c.etiqueta === 'Campo nuevo') c.etiqueta = 'Campo vacío (borra texto)';
    } else {
      c.tipo = 'texto';
      c.origen_campo = 'manual';
      c.cubrir_fondo = true;
      if (String(c.etiqueta || '').includes('Campo vacío')) c.etiqueta = 'Campo a completar';
    }
    renderCajasOverlayEditor();
    renderInspectorCamposEditor();
  }

  function seleccionarCampoEditor(cid) {
    const c = state.editor.campos.find((x) => x.id === cid);
    if (!c) return;
    state.editor.selectedFieldId = cid;
    state.editor.selectedEditId = null;
    if (Number(c.pagina || 1) !== state.editor.currentPage && state.editor.pdfBase64) {
      cargarPdfEnCanvasEditor(state.editor.pdfBase64, Number(c.pagina || 1));
    } else {
      actualizarEstiloSeleccionOverlay();
    }
    renderInspectorCamposEditor();
  }

  function aplicarPreviewTextoEnCajaEditor_(box, c) {
    if (!box || !c) return;
    const prevDiv = box.querySelector('.campo-sample-preview');
    if (!prevDiv) return;
    const textoEjemploManual = String(c.texto_ejemplo || '').trim();
    const mostrar = Boolean(state.editor.vistaEjemplo) || Boolean(textoEjemploManual);
    if (!mostrar) {
      prevDiv.style.display = 'none';
      prevDiv.textContent = '';
      return;
    }
    const txt = obtenerTextoEjemploCampo_(c);
    if (!txt) {
      prevDiv.style.display = 'none';
      return;
    }
    const cssScale = Number(state.editor._cssScale || (1.25 * Number(state.editor.zoom || 1.0)));
    const fontPt = Math.max(6, Math.min(24, Number(c.font_size || 9.5)));
    const fontPx = Math.max(7, fontPt * cssScale);
    const align = String(c.text_align || c.alineacion || 'left').toLowerCase();
    const valign = String(c.valign || c.alineacion_vertical || 'middle').toLowerCase();
    const isBold = Boolean(c.bold) || String(c.font_weight || '').toLowerCase() === 'bold';
    const color = String(c.text_color || '#0f172a');

    prevDiv.style.display = 'flex';
    prevDiv.style.padding = `1px ${Math.max(2, Math.round(2 * cssScale))}px`;
    prevDiv.style.fontSize = `${fontPx.toFixed(1)}px`;
    prevDiv.style.fontWeight = isBold ? '700' : '400';
    prevDiv.style.color = color;
    prevDiv.style.textAlign = align === 'center' ? 'center' : (align === 'right' ? 'right' : 'left');
    prevDiv.style.justifyContent = align === 'center' ? 'center' : (align === 'right' ? 'flex-end' : 'flex-start');
    prevDiv.style.alignItems = valign === 'top' ? 'flex-start' : (valign === 'bottom' ? 'flex-end' : 'center');
    prevDiv.style.background = c.cubrir_fondo !== false ? 'rgba(255,255,255,0.94)' : 'transparent';
    prevDiv.textContent = txt;
  }

  function actualizarEstiloTextoCampoEditor(prop, val) {
    const c = state.editor.campos.find((x) => x.id === state.editor.selectedFieldId);
    if (!c) return;
    pushUndoEditor_();
    c[prop] = val;
    if (prop === 'bold') c.font_weight = val ? 'bold' : 'normal';
    const overlay = document.getElementById('overlayCamposPlantilla');
    const box = overlay && overlay.querySelector(`[data-field-id="${CSS.escape(c.id)}"]`);
    if (box) aplicarPreviewTextoEnCajaEditor_(box, c);
    renderInspectorCamposEditor();
  }

  function ajustarFontSizeCampoEditor(delta) {
    const c = state.editor.campos.find((x) => x.id === state.editor.selectedFieldId);
    if (!c) return;
    const next = Math.max(6, Math.min(24, Number(((Number(c.font_size || 10)) + Number(delta || 0)).toFixed(1))));
    c.font_size = next;
    const inp = document.getElementById('editCampoFontSize');
    if (inp) inp.value = String(next);
    const overlay = document.getElementById('overlayCamposPlantilla');
    const box = overlay && overlay.querySelector(`[data-field-id="${CSS.escape(c.id)}"]`);
    if (box) aplicarPreviewTextoEnCajaEditor_(box, c);
  }

  function aplicarEjemploAutoCampoEditor() {
    const c = state.editor.campos.find((x) => x.id === state.editor.selectedFieldId);
    if (!c) return;
    c.texto_ejemplo = '';
    const autoTxt = obtenerTextoEjemploCampo_(c);
    c.texto_ejemplo = autoTxt;
    const inp = document.getElementById('editCampoTextoEjemplo');
    if (inp) inp.value = autoTxt;
    const overlay = document.getElementById('overlayCamposPlantilla');
    const box = overlay && overlay.querySelector(`[data-field-id="${CSS.escape(c.id)}"]`);
    if (box) aplicarPreviewTextoEnCajaEditor_(box, c);
    renderInspectorCamposEditor();
  }

  function actualizarPropCampoEditor(prop, val) {
    const c = state.editor.campos.find((x) => x.id === state.editor.selectedFieldId);
    if (!c) return;
    c[prop] = val;
    if (prop === 'cubrir_fondo' && state.editor.vistaLimpia) {
      renderCajasOverlayEditor();
    }

    // Actualización puntual en DOM sin destruir ni reconstruir todo el overlay
    const overlay = document.getElementById('overlayCamposPlantilla');
    if (overlay) {
      const box = overlay.querySelector(`[data-field-id="${CSS.escape(c.id)}"]`);
      if (box) {
        const lbl = box.querySelector('.campo-tag-lbl');
        if (lbl) lbl.textContent = obtenerTextoEtiquetaCaja(c);
        box.title = `${c.etiqueta || ''} (${c.origen_campo || ''})`;
        aplicarPreviewTextoEnCajaEditor_(box, c);
      }
    }
    const pill = document.querySelector(`#editorListaCamposResumen [data-pill-id="${CSS.escape(c.id)}"]`);
    if (pill) {
      const ico = (c.tipo === 'borrador' || c.origen_campo === 'campo_vacio')
        ? '🧹 '
        : (c.tipo === 'firma' ? '✍️ ' : (c.tipo === 'sello' ? '🏛️ ' : ''));
      pill.textContent = `${ico}P${c.pagina || 1}: ${c.etiqueta || c.id}`;
    }
  }

  function actualizarOrigenCampoEditor(origen) {
    const c = state.editor.campos.find((x) => x.id === state.editor.selectedFieldId);
    if (!c) return;
    pushUndoEditor_();
    c.origen_campo = origen;
    if (origen === 'firma') {
      c.tipo = 'firma';
      c.cubrir_fondo = false;
      if (!c.firmante_clave) c.firmante_clave = 'firmante_1';
    } else if (origen === 'sello_institucional') {
      c.tipo = 'sello';
      c.cubrir_fondo = false;
    } else if (origen === 'campo_vacio') {
      c.tipo = 'borrador';
      c.cubrir_fondo = true;
      c.valor_manual = '';
    } else if (origen.startsWith('fecha.')) {
      c.tipo = 'fecha';
      c.cubrir_fondo = true;
    } else {
      c.tipo = 'texto';
      c.cubrir_fondo = true;
    }
    renderCajasOverlayEditor();
    renderInspectorCamposEditor();
  }

  function duplicarCampoEditor(cid) {
    const orig = state.editor.campos.find((x) => x.id === cid);
    if (!orig) return;
    pushUndoEditor_();
    const copia = JSON.parse(JSON.stringify(orig));
    copia.id = 'cmp_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 100);
    copia.x_pct = Math.min(1 - (copia.w_pct || 0.2), Number(((orig.x_pct || 0) + 0.03).toFixed(4)));
    copia.y_pct = Math.min(1 - (copia.h_pct || 0.03), Number(((orig.y_pct || 0) + 0.03).toFixed(4)));
    copia.etiqueta = (orig.etiqueta || 'Campo') + ' (copia)';
    state.editor.campos.push(copia);
    state.editor.selectedFieldId = copia.id;
    renderCajasOverlayEditor();
    renderInspectorCamposEditor();
  }

  function eliminarCampoEditor(cid) {
    pushUndoEditor_();
    state.editor.campos = state.editor.campos.filter((x) => x.id !== cid);
    state.editor.selectedFieldId = state.editor.campos[0] ? state.editor.campos[0].id : null;
    renderCajasOverlayEditor();
    renderInspectorCamposEditor();
  }

  function alinearCampoEditor(modo) {
    const c = state.editor.campos.find((x) => x.id === state.editor.selectedFieldId);
    if (!c) {
      notify('Seleccioná un campo primero para alinearlo.', 'warning');
      return;
    }
    pushUndoEditor_();
    const w = Number(c.w_pct || 0.2);
    if (modo === 'izq') {
      c.x_pct = 0.05;
    } else if (modo === 'centro_h') {
      c.x_pct = Math.max(0, Math.min(1 - w, Number(((1 - w) * 0.5).toFixed(4))));
    } else if (modo === 'der') {
      c.x_pct = Math.max(0, Math.min(1 - w, Number((0.95 - w).toFixed(4))));
    } else if (modo === 'ancho_std') {
      c.w_pct = Math.min(1 - Number(c.x_pct || 0), 0.25);
    } else if (modo === 'alto_std') {
      const hTarget = c.tipo === 'firma' ? 0.08 : (c.tipo === 'sello' ? 0.11 : 0.028);
      c.h_pct = Math.min(1 - Number(c.y_pct || 0), hTarget);
    }
    renderCajasOverlayEditor();
    renderInspectorCamposEditor();
  }

  function limpiarEditorPlantillaPdf(sinConfirmacion) {
    const tieneCambios = Boolean(
      state.editor.pdfBase64 ||
      state.editor.plantillaId ||
      (state.editor.campos && state.editor.campos.length > 0) ||
      (state.editor.pdfEdits && state.editor.pdfEdits.length > 0)
    );
    if (tieneCambios && !sinConfirmacion) {
      if (!global.confirm('¿Querés cancelar la edición actual y limpiar el PDF, los campos y los datos del Editor Visual?')) {
        return;
      }
    }
    if (state.editor._renderTask && typeof state.editor._renderTask.cancel === 'function') {
      try { state.editor._renderTask.cancel(); } catch (_e) {}
    }
    state.editor.plantillaId = null;
    state.editor.pdfDirty = false;
    state.editor.pdfBase64 = '';
    state.editor.pdfDoc = null;
    state.editor._loadedB64 = '';
    state.editor._renderTask = null;
    state.editor._baseViewportW = 0;
    state.editor.zoom = 1.0;
    state.editor.vistaLimpia = false;
    state.editor.grillaSnap = false;
    state.editor.archivoNombre = '';
    state.editor.totalPages = 1;
    state.editor.currentPage = 1;
    state.editor.campos = [];
    state.editor.history = [];
    state.editor.selectedFieldId = null;
    state.editor.pdfEdits = [];
    state.editor.selectedEditId = null;
    state.editor.pdfUndoStack = [];
    state.editor.pdfTextBlocksCache = {};
    state.editor.addModeTipo = null;
    state.editor.sourcePdfParts = [];

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
    setVal('inpPlantillaPdfFile', '');
    setVal('inpPlantillaPdfAgregar', '');
    setVal('inpPlantillaPdfReemplazar', '');
    renderMultiPdfQueueEditor_();
    actualizarBannerModoEditor_();
    setVal('selEditarPlantillaExistente', '');
    setVal('inpEditPlantillaNombre', '');
    setVal('selEditPlantillaCategoria', 'AUTORIZACION');
    setVal('inpEditPlantillaDesc', '');
    setVal('inpBuscarCampoEditor', '');
    setChk('chkValFirmaOlografa', true);
    setChk('chkValDeclaracionUif', true);
    setChk('chkValTaparResaltados', true);
    setChk('chkValRequiereSelloPng', false);
    setChk('chkValGpsObligatorio', false);
    setChk('chkValDniFrenteDorso', false);
    setChk('chkValSelfieLiveness', false);
    setChk('chkValSelfieSimple', false);
    setChk('chkValSelfieVozConsentimiento', false);
    setChk('chkValRequierePinOtp', false);
    setChk('chkValRequierePinEmail', false);
    setChk('chkValMetamapActivo', false);
    setChk('chkEditorVistaLimpia', false);
    setChk('chkEditorGrillaSnap', false);
    sincronizarSelectZoomEditor();

    const lblPag = document.getElementById('lblEditorPaginaActual');
    if (lblPag) lblPag.textContent = 'Página 1 de 1';
    sincronizarControlesPaginaEditor_();
    const estBox = document.getElementById('lblEditorEstadoPdf');
    if (estBox) {
      estBox.style.display = 'none';
      estBox.textContent = '';
    }

    const canvas = document.getElementById('canvasEditorPlantillaPdf');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width || 0, canvas.height || 0);
      canvas.width = 0;
      canvas.height = 0;
      canvas.style.width = '';
      canvas.style.height = '';
    }
    const frame = document.getElementById('editorPdfPageFrame');
    if (frame) {
      frame.style.width = '';
      frame.style.height = '';
    }
    const overlay = document.getElementById('overlayCamposPlantilla');
    if (overlay) {
      overlay.innerHTML = '';
      overlay.style.cursor = 'default';
      overlay.classList.remove('firmas-editor-grid-bg');
    }
    actualizarBotonesModoEditor();
    actualizarBotonDeshacerEditor_();
    renderInspectorCamposEditor();
    notify('Editor visual limpiado. Podés subir otro PDF o seleccionar una plantilla guardada.', 'info');
  }

  async function guardarPlantillaDesdeEditor() {
    const nombre = String((document.getElementById('inpEditPlantillaNombre') || {}).value || '').trim();
    const categoria = String((document.getElementById('selEditPlantillaCategoria') || {}).value || 'GENERAL');
    const descripcion = String((document.getElementById('inpEditPlantillaDesc') || {}).value || '').trim();

    if (!nombre) {
      notify('Ingresá un nombre para identificar la plantilla.', 'warning');
      return;
    }
    const esUpdate = Boolean(state.editor.plantillaId);
    if (!esUpdate && !state.editor.pdfBase64) {
      notify('Subí un archivo PDF antes de guardar.', 'warning');
      return;
    }

    const btnGuardar = document.getElementById('btnGuardarPlantillaEditor');
    if (btnGuardar && btnGuardar.disabled) return;
    if (btnGuardar) {
      btnGuardar.disabled = true;
      btnGuardar.textContent = esUpdate ? '⏳ Actualizando...' : '⏳ Guardando...';
    }

    try {
      if (state.editor.pdfEdits && state.editor.pdfEdits.length > 0) {
        const okBake = await aplicarEdicionesAlPdfBaseEditor({ silent: true });
        if (!okBake) return;
      }

      const chk = (id, def) => {
        const el = document.getElementById(id);
        return el ? !!el.checked : def;
      };

      const reqPinWa = chk('chkValRequierePinOtp', false);
      const reqPinEmail = chk('chkValRequierePinEmail', false);
      const enviarPdf = !esUpdate || Boolean(state.editor.pdfDirty);
      const payload = {
        id: state.editor.plantillaId || null,
        nombre,
        categoria,
        descripcion,
        archivo_nombre: state.editor.archivoNombre || `${nombre}.pdf`,
        paginas: state.editor.totalPages || 1,
        pdfBase64: enviarPdf ? (state.editor.pdfBase64 || null) : null,
        campos: state.editor.campos,
        validaciones: {
          firma_olografa: chk('chkValFirmaOlografa', true),
          declaracion_uif: chk('chkValDeclaracionUif', true),
          tapar_resaltados: chk('chkValTaparResaltados', true),
          requiere_sello_png: chk('chkValRequiereSelloPng', false),
          gps_obligatorio: chk('chkValGpsObligatorio', false),
          dni_frente_dorso: chk('chkValDniFrenteDorso', false),
          selfie_liveness: chk('chkValSelfieLiveness', false) || chk('chkValSelfieSimple', false) || chk('chkValSelfieVozConsentimiento', false),
          selfie_simple: chk('chkValSelfieSimple', false) && !chk('chkValSelfieVozConsentimiento', false),
          selfie_modo: (chk('chkValSelfieSimple', false) && !chk('chkValSelfieVozConsentimiento', false))
            ? 'simple'
            : ((chk('chkValSelfieLiveness', false) || chk('chkValSelfieVozConsentimiento', false)) ? 'desafio' : ''),
          selfie_voz_consentimiento: chk('chkValSelfieVozConsentimiento', false),
          metamap_habilitado: chk('chkValMetamapActivo', false),
          requiere_pin_whatsapp: reqPinWa,
          requiere_pin_email: reqPinEmail,
          requiere_pin_otp: reqPinWa || reqPinEmail,
        },
        activa: true,
      };

      const msgWait = esUpdate ? '⏳ Actualizando plantilla PDF en AMMER...' : '⏳ Guardando plantilla PDF en AMMER...';
      setEstadoEditorPdf(msgWait, 'warn');
      notify(esUpdate ? 'Actualizando plantilla PDF en AMMER...' : 'Guardando plantilla PDF en AMMER...', 'info');

      const url = esUpdate
        ? `/api/firmas/plantillas/${encodeURIComponent(state.editor.plantillaId)}`
        : '/api/firmas/plantillas';
      const res = await apiFetchJson(url, {
        method: esUpdate ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
        timeoutMs: 60000,
      });
      state.editor.plantillaId = res.plantilla.id;
      state.editor.pdfDirty = false;
      await cargarPlantillas();
      const selExist = document.getElementById('selEditarPlantillaExistente');
      if (selExist && state.editor.plantillaId) selExist.value = state.editor.plantillaId;
      const msgOk = esUpdate ? 'Plantilla actualizada correctamente.' : 'Plantilla PDF guardada correctamente.';
      setEstadoEditorPdf(`✅ ${msgOk} ("${nombre}" · ${(state.editor.campos || []).length} campos)`, 'ok');
      notify(msgOk, 'success');
    } catch (err) {
      const msgErr = (err && err.message) ? err.message : String(err || 'Error desconocido');
      setEstadoEditorPdf('❌ Error guardando plantilla: ' + msgErr, 'err');
      notify('Error guardando plantilla: ' + msgErr, 'error');
    } finally {
      if (btnGuardar) btnGuardar.disabled = false;
      actualizarBannerModoEditor_();
    }
  }

  function duplicarPlantillaActualEditor() {
    if (!state.editor.plantillaId && !state.editor.pdfBase64) {
      notify('Cargá o seleccioná una plantilla primero para duplicarla.', 'warning');
      return;
    }
    state.editor.plantillaId = null;
    state.editor.pdfDirty = true;
    state.editor.history = [];
    actualizarBotonDeshacerEditor_();
    actualizarBannerModoEditor_();
    const selExist = document.getElementById('selEditarPlantillaExistente');
    if (selExist) selExist.value = '';
    const inpNom = document.getElementById('inpEditPlantillaNombre');
    if (inpNom) {
      const baseNom = String(inpNom.value || state.editor.archivoNombre || 'Plantilla').trim();
      inpNom.value = /\(Copia\)$/i.test(baseNom) ? baseNom : `${baseNom} (Copia)`;
      inpNom.focus();
    }
    setEstadoEditorPdf('📋 Copia preparada en el editor (nuevo borrador). Ajustá los campos y presioná "💾 Guardar Plantilla" para guardarla aparte.', 'info');
    notify('Plantilla clonada como nueva. Presioná "Guardar Plantilla" para crear la copia.', 'success');
  }

  async function eliminarPlantillaActualEditor() {
    const selEl = document.getElementById('selEditarPlantillaExistente');
    const selId = state.editor.plantillaId || (selEl ? String(selEl.value || '').trim() : '');
    if (!selId) {
      notify('Seleccioná primero una plantilla guardada para eliminar.', 'warning');
      return;
    }
    const tpl = (state.plantillas || []).find((p) => String(p.id) === String(selId));
    const nombreTpl = (tpl && tpl.nombre) || String((document.getElementById('inpEditPlantillaNombre') || {}).value || '').trim() || selId;
    if (!global.confirm(`¿Seguro que querés eliminar la plantilla "${nombreTpl}"?\n\nLas solicitudes de firma ya enviadas se mantienen intactas, pero esta plantilla dejará de aparecer en el selector.`)) {
      return;
    }
    try {
      await apiFetchJson(`/api/firmas/plantillas/${encodeURIComponent(selId)}`, { method: 'DELETE' });
      limpiarEditorPlantillaPdf(true);
      await cargarPlantillas();
      notify(`Plantilla "${nombreTpl}" eliminada correctamente.`, 'success');
    } catch (err) {
      notify('Error eliminando plantilla: ' + err.message, 'error');
    }
  }

  async function probarEstampadoEditor() {
    if (!state.editor.pdfBase64) {
      notify('Cargá o abrí una plantilla PDF primero.', 'warning');
      return;
    }
    if (state.editor.pdfEdits && state.editor.pdfEdits.length > 0) {
      const okBake = await aplicarEdicionesAlPdfBaseEditor({ silent: true });
      if (!okBake) return;
    }
    notify('Generando PDF de prueba con datos ficticios...', 'info');
    try {
      const res = await apiFetchJson('/api/firmas/generar-preview', {
        method: 'POST',
        body: JSON.stringify({
          pdfBase64: state.editor.pdfBase64,
          campos: state.editor.campos,
          selloPngBase64: state.selloPngBase64 || null,
          contexto: {
            expediente: { id: 'EXP-PRUEBA-001' },
            solicitante: {
              nombre: 'JUAN CARLOS DEMO AMMER',
              dni: '30123456',
              cuil: '20-30123456-9',
              domicilio: 'Av. Alameda de la Federación 450',
              localidad: 'Paraná, Entre Ríos',
              telefono: '3434123456',
              email: 'socio.demo@ammer.org.ar',
              cbu: '0110099130009998887771',
              alias: 'MUTUAL.MODELO.ER',
              banco: 'Banco Nación Argentina',
              organismo: 'Administración Pública ER',
              legajo: 'LG-4490',
              estadoCivil: 'Soltero/a',
            },
            prestamo: {
              lineaNombre: 'Ayuda Económica Haberes',
              monto: 450000,
              cuotas: 12,
              valorCuota: 56200,
              totalDevolver: 674400,
              tna: 74,
            },
          },
          incluir_hoja_evidencia: true,
          quitar_resaltados: (document.getElementById('chkValTaparResaltados') || {}).checked !== false,
        }),
      });
      descargarBase64Pdf(res.pdfBase64, 'Prueba_Estampado_AMMER.pdf');
      notify('PDF de prueba descargado con éxito.', 'success');
    } catch (err) {
      notify('Error generando prueba: ' + err.message, 'error');
    }
  }

  // ==================== CANVAS FIRMA PRESENCIAL DE PRUEBA ====================
  function setupCanvasFirmaPrueba() {
    const canvas = document.getElementById('canvasFirmaPruebaPresencial');
    if (!canvas || canvas.dataset.boundDraw) return;
    canvas.dataset.boundDraw = '1';

    const CSS_W = 320;
    const CSS_H = 110;
    const DPR = 3;
    canvas.style.width = CSS_W + 'px';
    canvas.style.height = CSS_H + 'px';
    canvas.style.maxWidth = '100%';
    canvas.width = CSS_W * DPR;
    canvas.height = CSS_H * DPR;

    const ctx = canvas.getContext('2d');
    const baseCanvas = document.createElement('canvas');
    baseCanvas.width = canvas.width;
    baseCanvas.height = canvas.height;
    const baseCtx = baseCanvas.getContext('2d');

    const strokes = [];
    let currentStroke = null;
    let activePointerId = null;
    const LINE_W = 2.2;

    function styleCtx(targetCtx) {
      targetCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
      targetCtx.strokeStyle = '#0f172a';
      targetCtx.fillStyle = '#0f172a';
      targetCtx.lineWidth = LINE_W;
      targetCtx.lineCap = 'round';
      targetCtx.lineJoin = 'round';
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.imageSmoothingQuality = 'high';
    }

    function drawSmoothStroke(targetCtx, pts) {
      if (!pts || !pts.length) return;
      if (pts.length === 1) {
        targetCtx.beginPath();
        targetCtx.arc(pts[0].x, pts[0].y, LINE_W * 0.55, 0, Math.PI * 2);
        targetCtx.fill();
        return;
      }
      targetCtx.beginPath();
      targetCtx.moveTo(pts[0].x, pts[0].y);
      if (pts.length === 2) {
        targetCtx.lineTo(pts[1].x, pts[1].y);
        targetCtx.stroke();
        return;
      }
      const mid0 = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
      targetCtx.lineTo(mid0.x, mid0.y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mid = { x: (pts[i].x + pts[i + 1].x) * 0.5, y: (pts[i].y + pts[i + 1].y) * 0.5 };
        targetCtx.quadraticCurveTo(pts[i].x, pts[i].y, mid.x, mid.y);
      }
      const last = pts[pts.length - 1];
      targetCtx.lineTo(last.x, last.y);
      targetCtx.stroke();
    }

    function renderFrame() {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(baseCanvas, 0, 0);
      ctx.restore();
      if (currentStroke && currentStroke.length) {
        styleCtx(ctx);
        drawSmoothStroke(ctx, currentStroke);
      }
    }

    canvas.__resetSignature = () => {
      strokes.length = 0;
      currentStroke = null;
      activePointerId = null;
      state.canvasFirmaPrueba.drawing = false;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
      baseCtx.save();
      baseCtx.setTransform(1, 0, 0, 1, 0, 0);
      baseCtx.clearRect(0, 0, baseCanvas.width, baseCanvas.height);
      baseCtx.restore();
    };

    function getPos(ev) {
      const r = canvas.getBoundingClientRect();
      const src = ev.touches && ev.touches[0] ? ev.touches[0] : ev;
      return {
        x: ((src.clientX - r.left) / (r.width || CSS_W)) * CSS_W,
        y: ((src.clientY - r.top) / (r.height || CSS_H)) * CSS_H,
      };
    }

    function start(ev) {
      if (ev.button !== undefined && ev.button !== 0 && ev.pointerType === 'mouse') return;
      ev.preventDefault();
      if (ev.pointerId !== undefined && canvas.setPointerCapture) {
        activePointerId = ev.pointerId;
        try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
      }
      state.canvasFirmaPrueba.drawing = true;
      currentStroke = [getPos(ev)];
      state.canvasFirmaPrueba.hasInk = true;
      state.canvasFirmaPrueba.points++;
      renderFrame();
    }

    function move(ev) {
      if (!state.canvasFirmaPrueba.drawing || !currentStroke) return;
      if (activePointerId !== null && ev.pointerId !== undefined && ev.pointerId !== activePointerId) return;
      ev.preventDefault();
      const coalesced = (typeof ev.getCoalescedEvents === 'function') ? ev.getCoalescedEvents() : [];
      const samples = coalesced && coalesced.length ? coalesced : [ev];
      let added = false;
      for (const s of samples) {
        const p = getPos(s);
        const prev = currentStroke[currentStroke.length - 1];
        const dx = p.x - prev.x;
        const dy = p.y - prev.y;
        if ((dx * dx + dy * dy) >= 0.49) {
          currentStroke.push(p);
          state.canvasFirmaPrueba.hasInk = true;
          state.canvasFirmaPrueba.points++;
          added = true;
        }
      }
      if (added) renderFrame();
    }

    function stop(ev) {
      if (!state.canvasFirmaPrueba.drawing) return;
      if (activePointerId !== null && ev && ev.pointerId !== undefined && ev.pointerId !== activePointerId) return;
      state.canvasFirmaPrueba.drawing = false;
      if (ev && ev.pointerId !== undefined && canvas.releasePointerCapture) {
        try { canvas.releasePointerCapture(ev.pointerId); } catch (_) {}
      }
      activePointerId = null;
      if (currentStroke && currentStroke.length) {
        strokes.push(currentStroke);
        styleCtx(baseCtx);
        drawSmoothStroke(baseCtx, currentStroke);
        currentStroke = null;
        renderFrame();
      }
    }

    if (window.PointerEvent) {
      canvas.addEventListener('pointerdown', start, { passive: false });
      canvas.addEventListener('pointermove', move, { passive: false });
      canvas.addEventListener('pointerup', stop);
      canvas.addEventListener('pointercancel', stop);
    } else {
      canvas.addEventListener('mousedown', start);
      canvas.addEventListener('mousemove', move);
      window.addEventListener('mouseup', stop);
      canvas.addEventListener('touchstart', start, { passive: false });
      canvas.addEventListener('touchmove', move, { passive: false });
      window.addEventListener('touchend', stop);
    }
  }

  function limpiarCanvasFirmaPrueba() {
    const canvas = document.getElementById('canvasFirmaPruebaPresencial');
    if (!canvas) return;
    if (typeof canvas.__resetSignature === 'function') {
      canvas.__resetSignature();
    } else {
      canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    }
    state.canvasFirmaPrueba.hasInk = false;
    state.canvasFirmaPrueba.points = 0;
  }

  // ==================== EXPORTACIÓN COMPLETA EXPEDIENTE .ZIP ====================
  async function exportarExpedienteCompletoZip(expedienteParam) {
    let exp = expedienteParam || global._fichaExpedienteActivoObj || getExpedienteSeleccionadoEnGenerador();
    if (!exp) {
      const elId = document.getElementById('detalle-id-solicitud');
      const idStr = elId ? elId.getAttribute('data-id') : '';
      if (idStr) {
        exp = getExpedientesLocales().find((s) => String(s.id) === String(idStr)) || null;
      }
    }
    if (!exp) {
      notify('No hay un expediente activo seleccionado para exportar.', 'warning');
      return;
    }

    const docs = [];
    const adj = exp.adjuntos || exp.documentos || {};
    if (Array.isArray(adj)) {
      adj.forEach((d, idx) => docs.push({ nombre: d.nombre || `adjunto_${idx + 1}.pdf`, tipo: d.tipo, url: d.url || d.driveUrl, base64: d.base64 }));
    } else if (adj && typeof adj === 'object') {
      Object.keys(adj).forEach((k) => {
        const val = adj[k];
        if (!val) return;
        if (typeof val === 'string') docs.push({ nombre: k, tipo: k, url: val.startsWith('http') ? val : null, base64: val.startsWith('http') ? null : val });
        else if (typeof val === 'object') docs.push({ nombre: val.nombre || k, tipo: k, url: val.url || val.driveUrl, base64: val.base64 });
      });
    }

    notify('Empaquetando expediente completo en .ZIP...', 'info');
    try {
      const headers = Object.assign(
        { 'Content-Type': 'application/json' },
        obtenerAuthHeaders()
      );
      const resp = await fetch(getApiBase() + '/api/expedientes/exportar-zip', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          expediente: exp,
          documentos: docs,
          validaciones: Array.isArray(exp.validaciones) ? exp.validaciones : [],
          firmas: [],
        }),
      });
      if (!resp.ok) {
        let detail = `Error HTTP ${resp.status}`;
        try { const j = await resp.json(); detail = j.detail || detail; } catch (_e) {}
        throw new Error(detail);
      }
      const blob = await resp.blob();
      const slug = String(exp.id_definitivo || exp.id_provisorio || exp.id || 'Expediente').replace(/[^A-Za-z0-9._-]+/g, '_');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Expediente_AMMER_${slug}.zip`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
        a.remove();
      }, 1200);
      notify('Expediente .ZIP descargado con éxito.', 'success');
    } catch (err) {
      notify('Error exportando expediente ZIP: ' + err.message, 'error');
    }
  }

  // ==================== INICIALIZACIÓN VISTA FIRMAS AMMER ====================
  async function initFirmasAmmerView() {
    const esAdmin = esRolAdminFirmas();
    const btnEditorTab = document.getElementById('btnTabFirma_editor');
    if (btnEditorTab) {
      btnEditorTab.style.display = esAdmin ? 'inline-flex' : 'none';
    }
    const btnRegenTab = document.getElementById('btnTabFirma_regenerar');
    if (btnRegenTab) {
      btnRegenTab.style.display = esAdmin ? 'inline-flex' : 'none';
    }
    const btnRepararPdfs = document.getElementById('btnRepararPdfsFirmasBandeja');
    if (btnRepararPdfs) {
      btnRepararPdfs.style.display = esAdmin ? 'inline-flex' : 'none';
      btnRepararPdfs.onclick = () => repararTodosPdfsFirmasCorruptos();
    }
    const btnElimTab = document.getElementById('btnTabFirma_eliminados');
    if (btnElimTab) {
      btnElimTab.style.display = esAdminOAnalistaFirma() ? 'inline-flex' : 'none';
    }
    const inpWaInit = document.getElementById('inpFirmaTelefonoWa');
    if (inpWaInit && (!inpWaInit.dataset || inpWaInit.dataset.editBound !== '1')) {
      if (inpWaInit.dataset) inpWaInit.dataset.editBound = '1';
      inpWaInit.addEventListener('input', () => {
        if (inpWaInit.dataset) inpWaInit.dataset.userEdited = '1';
        if (state.firmantesGenerar && state.firmantesGenerar[0]) {
          state.firmantesGenerar[0].telefono = inpWaInit.value;
          actualizarResumenAcordeonFirmantes_();
        }
      });
    }
    const inpEmInit = document.getElementById('inpFirmaEmailPin');
    if (inpEmInit && (!inpEmInit.dataset || inpEmInit.dataset.editBound !== '1')) {
      if (inpEmInit.dataset) inpEmInit.dataset.editBound = '1';
      inpEmInit.addEventListener('input', () => {
        if (inpEmInit.dataset) inpEmInit.dataset.userEdited = '1';
      });
    }
    if (typeof window.onToggleCanalPinGenerador === 'function') {
      window.onToggleCanalPinGenerador();
    }
    aplicarModoGeneradorPorRol_();
    aplicarModoBandejaPorRol_();
    cargarSelloGuardado();
    setupOverlayClickListener();
    setupCanvasFirmaPrueba();
    poblarSelectorExpedientes();
    cargarEstadoBotWhatsappFirmas();
    cargarEstadoEmailFirmas();
    cargarPerfilesValidacionEquipo();
    await cargarPlantillas();
    if (!state.initialized) {
      state.initialized = true;
      cambiarTabFirmas('generar');
    } else {
      aplicarModoGeneradorPorRol_();
      aplicarModoBandejaPorRol_();
    }
  }

  // ==================== ASISTENTE RÁPIDO RENAPER MI EJEMPLAR ====================
  function normalizarSexoRenaper(raw) {
    const s = String(raw || '').trim().toUpperCase();
    if (!s) return 'Verificar en DNI';
    if (s.startsWith('M') || s.includes('MASC')) return 'Masculino';
    if (s.startsWith('F') || s.includes('FEM')) return 'Femenino';
    if (s.startsWith('X') || s.includes('BINAR')) return 'No binario';
    return raw;
  }

  function normalizarFechaDdMmAaaa(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    const mIso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (mIso) return `${mIso[3]}/${mIso[2]}/${mIso[1]}`;
    return s;
  }

  const renaperAssistState = {
    winRef: null,
    extTabId: null,
    extSplitUsed: false,
    mode: 'none', // 'extension' | 'popup' | 'none'
    abierta: false,
    pollTimer: null,
    openAckTimer: null,
    pendingRequestId: null,
    listenerBound: false,
    lastDatos: null,
  };

  function actualizarUiEstadoRenaperModal() {
    const stBox = document.getElementById('boxEstadoVentanaRenaper');
    const btnCerrar = document.getElementById('btnCerrarVentanaRenaperModal');
    const btnReabrir = document.getElementById('btnReabrirVentanaRenaperModal');
    if (!stBox) return;

    if (renaperAssistState.abierta) {
      stBox.style.background = '#dcfce7';
      stBox.style.borderColor = '#86efac';
      stBox.style.color = '#166534';
      stBox.innerHTML = renaperAssistState.mode === 'extension'
        ? (renaperAssistState.extSplitUsed
          ? '🟢 <strong>Pestaña dividida Chrome activa</strong> a la derecha (autocompletado habilitado).'
          : '<strong>Pestaña RENAPER abierta</strong> con asistente AMMER.')
        : '<strong>Ventana RENAPER abierta a la derecha</strong>. Al finalizar, cerrala con un clic abajo.';
      if (btnCerrar) btnCerrar.style.display = 'inline-flex';
      if (btnReabrir) btnReabrir.style.display = 'none';
    } else {
      stBox.style.background = '#f1f5f9';
      stBox.style.borderColor = '#cbd5e1';
      stBox.style.color = '#475569';
      stBox.innerHTML = '⚪ Consulta RENAPER cerrada.';
      if (btnCerrar) btnCerrar.style.display = 'none';
      if (btnReabrir) btnReabrir.style.display = 'inline-flex';
    }
  }

  function bindRenaperBridgeListeners() {
    if (renaperAssistState.listenerBound) return;
    renaperAssistState.listenerBound = true;
    global.addEventListener('message', (ev) => {
      if (ev.source !== global || !ev.data || typeof ev.data !== 'object') return;
      if (ev.data.type === 'AMMER_RENAPER_OPENED') {
        const reqIdStr = ev.data.requestId ? String(ev.data.requestId) : '';
        if (reqIdStr.startsWith('drive_') || reqIdStr.startsWith('datuar_')) return;
        if (renaperAssistState.openAckTimer) {
          clearTimeout(renaperAssistState.openAckTimer);
          renaperAssistState.openAckTimer = null;
        }
        renaperAssistState.pendingRequestId = null;
        if (ev.data.ok) {
          renaperAssistState.mode = 'extension';
          renaperAssistState.extTabId = ev.data.tabId || null;
          renaperAssistState.extSplitUsed = !!ev.data.splitUsed;
          renaperAssistState.abierta = true;
          actualizarUiEstadoRenaperModal();
        } else {
          if (ev.data.invalidated) {
            try {
              if (document.documentElement && document.documentElement.dataset) {
                delete document.documentElement.dataset.ammerSplitExt;
              }
            } catch (_e) {}
            notify('La extensión Chrome fue recargada: se abrió RENAPER en ventana auxiliar. Tocá F5 cuando quieras reactivar Split View.', 'info');
          }
          if (renaperAssistState.lastDatos) {
            abrirPopupRenaperDerechaFallback(renaperAssistState.lastDatos);
          }
        }
      } else if (ev.data.type === 'AMMER_RENAPER_CLOSED') {
        renaperAssistState.abierta = false;
        renaperAssistState.extTabId = null;
        actualizarUiEstadoRenaperModal();
      } else if (ev.data.type === 'AMMER_RENAPER_RESULT') {
        const pay = ev.data.payload || {};
        const inpEj = document.getElementById('inpRenaperCompEjemplar');
        const inpEm = document.getElementById('inpRenaperCompEmision');
        const inpObs = document.getElementById('inpRenaperCompObs');
        if (inpEj && pay.ejemplar_renaper) inpEj.value = String(pay.ejemplar_renaper).toUpperCase();
        if (inpEm && pay.fecha_emision_renaper) inpEm.value = String(pay.fecha_emision_renaper);
        if (inpObs && !inpObs.value) {
          inpObs.value = 'Capturado automáticamente desde RENAPER Mi Ejemplar';
        }
        if (pay.valido === true || pay.valido === false) {
          guardarDecisionManualRenaperModal(pay.valido);
        } else {
          notify(`RENAPER leído: Ejemplar ${pay.ejemplar_renaper || '-'}${pay.fecha_emision_renaper ? ' (' + pay.fecha_emision_renaper + ')' : ''}. Confirmá el resultado en el modal.`, 'info');
        }
      } else if (ev.data.type === 'AMMER_CAPTURA_EXTERNA') {
        const cap = ev.data.payload || {};
        global._ultimaCapturaExtensionAmmer = cap;
        const keys = cap.datos ? Object.keys(cap.datos) : [];
        notify(
          `📤 Datos recibidos de "${cap.macro_nombre || 'Extensión AMMER'}"${keys.length ? ': ' + keys.join(', ') : ''}.`,
          'success'
        );
      }
    });
  }

  function abrirPopupRenaperDerechaFallback(payload) {
    const scr = global.screen || {};
    const aLeft = Number(scr.availLeft != null ? scr.availLeft : 0);
    const aTop = Number(scr.availTop != null ? scr.availTop : 0);
    const aW = Number(scr.availWidth || global.innerWidth || 1280);
    const aH = Number(scr.availHeight || global.innerHeight || 760);
    const wPopup = Math.max(390, Math.floor(aW * 0.30));
    const hPopup = Math.max(580, aH - 20);
    const leftPopup = aLeft + Math.max(0, aW - wPopup);
    const features = `popup=yes,left=${leftPopup},top=${aTop},width=${wPopup},height=${hPopup},resizable=yes,scrollbars=yes`;

    let win = null;
    try {
      win = global.open('https://tramites.renaper.gob.ar/mi_ejemplar/', 'renaper_mi_ejemplar', features);
    } catch (_e) {}

    if (win) {
      renaperAssistState.winRef = win;
      renaperAssistState.mode = 'popup';
      renaperAssistState.abierta = true;
      try { win.focus(); } catch (_e) {}

      if (renaperAssistState.pollTimer) clearInterval(renaperAssistState.pollTimer);
      renaperAssistState.pollTimer = setInterval(() => {
        if (!renaperAssistState.winRef || renaperAssistState.winRef.closed) {
          clearInterval(renaperAssistState.pollTimer);
          renaperAssistState.pollTimer = null;
          renaperAssistState.winRef = null;
          renaperAssistState.abierta = false;
          actualizarUiEstadoRenaperModal();
        }
      }, 650);
    } else {
      renaperAssistState.abierta = false;
      notify('El navegador bloqueó la ventana emergente de RENAPER. Permití popups para este sitio o usá la extensión Chrome.', 'warning');
    }
    actualizarUiEstadoRenaperModal();
  }

  function cerrarVentanaRenaperMiEjemplar() {
    if (renaperAssistState.openAckTimer) {
      clearTimeout(renaperAssistState.openAckTimer);
      renaperAssistState.openAckTimer = null;
    }
    renaperAssistState.pendingRequestId = null;
    if (renaperAssistState.pollTimer) {
      clearInterval(renaperAssistState.pollTimer);
      renaperAssistState.pollTimer = null;
    }
    const extActiva = Boolean(
      document.documentElement &&
      document.documentElement.dataset &&
      document.documentElement.dataset.ammerSplitExt
    );
    if (renaperAssistState.mode === 'extension' && extActiva) {
      try {
        global.postMessage(
          { type: 'AMMER_CLOSE_RENAPER_SPLIT', tabId: renaperAssistState.extTabId || null },
          global.location.origin
        );
      } catch (_e) {}
    }
    if (renaperAssistState.winRef && !renaperAssistState.winRef.closed) {
      try { renaperAssistState.winRef.close(); } catch (_e) {}
    }
    renaperAssistState.winRef = null;
    renaperAssistState.extTabId = null;
    renaperAssistState.abierta = false;
    actualizarUiEstadoRenaperModal();
    const modal = document.getElementById('modalGuiaRenaperEjemplar');
    if (modal) modal.style.display = 'none';
  }

  function _obtenerAsesorActualRenaper() {
    const sess = typeof global.getSession === 'function' ? global.getSession() : null;
    const usuario = String((sess && (sess.usuario || sess.username || sess.user)) || '').trim();
    const nombre = String((sess && (sess.nombre || sess.apellido_nombres || sess.name)) || usuario || 'Asesor').trim();
    return { usuario, nombre };
  }

  async function guardarDecisionManualRenaperModal(esValido) {
    const info = global._ultimoPayloadRenaperModal || {};
    const ejRen = String((document.getElementById('inpRenaperCompEjemplar') || {}).value || '').trim().toUpperCase();
    const emRen = String((document.getElementById('inpRenaperCompEmision') || {}).value || '').trim();
    const obsRen = String((document.getElementById('inpRenaperCompObs') || {}).value || '').trim();
    const asesor = _obtenerAsesorActualRenaper();
    const ahoraIso = new Date().toISOString();

    const reg = {
      valido: Boolean(esValido),
      estado: esValido ? 'VALIDO' : 'INVALIDO',
      ejemplar_dni: String(info.ejemplar || '').trim().toUpperCase() || null,
      fecha_emision_dni: String(info.fecha_emision || '').trim() || null,
      ejemplar_renaper: ejRen || null,
      fecha_emision_renaper: emRen || null,
      observaciones: obsRen || null,
      analista_usuario: asesor.usuario || null,
      analista_nombre: asesor.nombre,
      validado_en: ahoraIso,
    };

    const btnOk = document.getElementById('btnRenaperManualValido');
    const btnBad = document.getElementById('btnRenaperManualInvalido');
    if (btnOk) btnOk.disabled = true;
    if (btnBad) btnBad.disabled = true;

    try {
      if (info.solicitudId) {
        const res = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(info.solicitudId)}/validacion-ejemplar`, {
          method: 'POST',
          body: JSON.stringify({
            valido: reg.valido,
            ejemplarDni: reg.ejemplar_dni,
            fechaEmisionDni: reg.fecha_emision_dni,
            ejemplarRenaper: reg.ejemplar_renaper,
            fechaEmisionRenaper: reg.fecha_emision_renaper,
            observaciones: reg.observaciones,
            analistaUsuario: reg.analista_usuario,
            analistaNombre: reg.analista_nombre,
          }),
        });
        const regSaved = res.validacion_ejemplar_manual || reg;
        info.validacion_ejemplar_manual = regSaved;
        const idx = state.solicitudesFirma.findIndex((x) => String(x.id) === String(info.solicitudId));
        if (idx >= 0) {
          state.solicitudesFirma[idx].validacion_ejemplar_manual = regSaved;
          renderBandejaFirmas();
        }
        const ovFicha = document.getElementById('modalFichaSolicitudFirmaOverlay');
        if (ovFicha && ovFicha.style.display !== 'none') {
          abrirFichaSolicitudFirma(info.solicitudId);
        }
      } else if (info.origen === 'auditoria20' && global._auditoria20Estado) {
        if (!global._auditoria20Estado.dni) {
          global._auditoria20Estado.dni = {
            dictamen_final: reg.valido ? 'REVISION_MANUAL' : 'RECHAZADO',
            es_valido: false,
            motivos: [
              reg.valido
                ? 'Validación manual RENAPER Mi Ejemplar marcada VÁLIDA (pendiente lectura de imagen DNI).'
                : 'Validación manual RENAPER Mi Ejemplar marcada NO VÁLIDA.'
            ],
            datos_extraidos: {
              dni: info.dni || null,
              sexo: info.sexo || null,
              fecha_nacimiento: info.fecha_nacimiento || null,
              ejemplar: reg.ejemplar_renaper || info.ejemplar || null,
              fecha_emision: reg.fecha_emision_renaper || info.fecha_emision || null
            },
            validacion_determinista: {
              dni_extraido: info.dni || null,
              ejemplar: reg.ejemplar_renaper || info.ejemplar || null
            }
          };
        }
        global._auditoria20Estado.dni.validacion_ejemplar_manual = reg;
        info.validacion_ejemplar_manual = reg;
        if (info.dni && typeof global._propagarContextoAsociadoAudit20 === 'function') {
          global._propagarContextoAsociadoAudit20({ dni: info.dni, nombre: info.nombre || '' });
        }
        if (typeof global.actualizarEstadoEjemplarManualAudit20 === 'function') {
          global.actualizarEstadoEjemplarManualAudit20(reg);
        }
        if (typeof global.ejecutarAuditoriaIntegralAudit20 === 'function') {
          global.ejecutarAuditoriaIntegralAudit20(true);
        }
      } else if (info.origen === 'expediente' && global._fichaExpedienteActivoObj) {
        global._fichaExpedienteActivoObj.validacion_ejemplar_manual = reg;
        info.validacion_ejemplar_manual = reg;
      }

      const statusBox = document.getElementById('boxEstadoManualEjemplarModal');
      if (statusBox) {
        statusBox.style.display = 'block';
        statusBox.style.background = reg.valido ? '#dcfce7' : '#fef2f2';
        statusBox.style.borderColor = reg.valido ? '#86efac' : '#fecaca';
        statusBox.style.color = reg.valido ? '#166534' : '#b91c1c';
        statusBox.innerHTML = reg.valido
          ? `✅ Marcado como <strong>VÁLIDO</strong> por ${escHtml(reg.analista_nombre)}.`
          : `⛔ Marcado como <strong>NO VÁLIDO</strong> por ${escHtml(reg.analista_nombre)}.`;
      }
      notify(
        reg.valido
          ? 'Validación manual de Ejemplar guardada como VÁLIDA.'
          : 'Validación manual de Ejemplar marcada como NO VÁLIDA.',
        reg.valido ? 'success' : 'warning'
      );
      cerrarVentanaRenaperMiEjemplar();
    } catch (err) {
      notify('Error guardando validación manual: ' + err.message, 'error');
    } finally {
      if (btnOk) btnOk.disabled = false;
      if (btnBad) btnBad.disabled = false;
    }
  }

  function abrirAsistenteRenaperMiEjemplar(datos) {
    bindRenaperBridgeListeners();
    const info = datos || {};
    const dniClean = String(info.dni || '').replace(/\D/g, '');
    const sexoLabel = normalizarSexoRenaper(info.sexo);
    const fechaNac = normalizarFechaDdMmAaaa(info.fecha_nacimiento);
    const ejemplar = String(info.ejemplar || '').trim().toUpperCase();
    const fechaEmisionFmt = normalizarFechaDdMmAaaa(info.fecha_emision) || String(info.fecha_emision || '').trim();
    const nombre = String(info.nombre || 'Asociado').trim();
    const prevManual = info.validacion_ejemplar_manual || null;

    const payloadExt = {
      nombre,
      dni: dniClean,
      sexo: sexoLabel,
      fecha_nacimiento: fechaNac,
      ejemplar,
      fecha_emision: fechaEmisionFmt,
    };
    renaperAssistState.lastDatos = info;

    if (dniClean) {
      copiarTextoSeguro(dniClean, 'DNI sin puntos (listo para pegar en RENAPER)');
    }

    const tieneExt = Boolean(
      document.documentElement &&
      document.documentElement.dataset &&
      document.documentElement.dataset.ammerSplitExt
    );

    if (renaperAssistState.openAckTimer) {
      clearTimeout(renaperAssistState.openAckTimer);
      renaperAssistState.openAckTimer = null;
    }
    if (tieneExt) {
      const reqId = 'renaper_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      renaperAssistState.pendingRequestId = reqId;
      renaperAssistState.mode = 'extension';
      renaperAssistState.abierta = true;
      renaperAssistState.openAckTimer = setTimeout(() => {
        if (renaperAssistState.pendingRequestId !== reqId) return;
        renaperAssistState.pendingRequestId = null;
        renaperAssistState.openAckTimer = null;
        try {
          if (document.documentElement && document.documentElement.dataset) {
            delete document.documentElement.dataset.ammerSplitExt;
          }
        } catch (_e) {}
        abrirPopupRenaperDerechaFallback(payloadExt);
        notify('La extensión Chrome fue actualizada o no respondió; se abrió RENAPER en ventana auxiliar. Tocá F5 para reactivar Split View.', 'info');
      }, 650);
      global.postMessage(
        { type: 'AMMER_OPEN_RENAPER_SPLIT', payload: payloadExt, requestId: reqId },
        global.location.origin
      );
    } else {
      abrirPopupRenaperDerechaFallback(payloadExt);
    }

    let modal = document.getElementById('modalGuiaRenaperEjemplar');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'modalGuiaRenaperEjemplar';
      modal.className = 'renaper-assist-modal';
      document.body.appendChild(modal);
    } else {
      modal.className = 'renaper-assist-modal';
    }

    const rowFn = (lbl, val, copyId, copiedAuto) => `
      <div class="renaper-assist-cell">
        <div style="min-width:0;">
          <div class="renaper-assist-lbl">${escHtml(lbl)}</div>
          <div class="renaper-assist-val">${escHtml(val || 'No informado')}${copiedAuto ? ' <span style="font-size:0.62rem;color:#059669;">✓</span>' : ''}</div>
        </div>
        ${copyId && val ? `<button type="button" class="firmas-btn firmas-btn--xs firmas-btn-soft-blue" style="height:24px;padding:0 0.42rem;font-size:0.66rem;flex-shrink:0;" data-copy-renaper="${escHtml(val)}">Copiar</button>` : ''}
      </div>
    `;

    const extHintHtml = tieneExt
      ? ''
      : `
        <details class="firmas-accordion" style="margin-top:0.42rem;padding:0.42rem 0.6rem;font-size:0.68rem;color:#334155;">
          <summary style="font-size:0.69rem;">Pestaña Dividida Chrome + Autocompletado</summary>
          <div style="margin-top:0.35rem;line-height:1.4;">
            1. <a href="downloads/ammer-extension-v4.1.0.zip" download style="color:#135596;font-weight:700;text-decoration:underline;">Descargá la extensión (.zip)</a> y descomprimila.<br/>
            2. En <code>chrome://extensions</code> activá <strong>Modo desarrollador</strong> y <strong>Cargar descomprimida</strong>.<br/>
            3. Recargá (<code>F5</code>) para usar Split View automático.
          </div>
        </details>
      `;

    const estadoPrevDisplay = prevManual ? 'block' : 'none';
    const estadoPrevBg = prevManual ? (prevManual.valido ? '#dcfce7' : '#fef2f2') : '#f8fafc';
    const estadoPrevBd = prevManual ? (prevManual.valido ? '#86efac' : '#fecaca') : '#e2e8f0';
    const estadoPrevCol = prevManual ? (prevManual.valido ? '#166534' : '#b91c1c') : '#334155';
    const estadoPrevTxt = prevManual
      ? (prevManual.valido
        ? `✅ Marcado <strong>VÁLIDO</strong> por ${escHtml(prevManual.analista_nombre || 'Asesor')}.`
        : `⛔ Marcado <strong>NO VÁLIDO</strong> por ${escHtml(prevManual.analista_nombre || 'Asesor')}.`)
      : '';

    modal.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;margin-bottom:0.4rem;padding-bottom:0.35rem;border-bottom:1px solid #e2e8f0;">
        <div style="font-size:0.82rem;font-weight:800;color:#0f2744;">Asistente RENAPER Mi Ejemplar</div>
        <button type="button" class="firmas-btn firmas-btn--xs" style="width:24px;height:24px;padding:0;" onclick="document.getElementById('modalGuiaRenaperEjemplar').style.display='none'" title="Ocultar asistente">×</button>
      </div>
      <div id="boxEstadoVentanaRenaper" style="font-size:0.68rem;border:1px solid #86efac;border-radius:7px;padding:0.32rem 0.5rem;margin-bottom:0.38rem;line-height:1.3;"></div>
      <div style="font-size:0.71rem;color:#475569;margin-bottom:0.35rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Titular: <strong style="color:#0f172a;">${escHtml(nombre)}</strong></div>
      <div style="display:flex;flex-direction:column;gap:0.32rem;margin-bottom:0.42rem;">
        ${rowFn('1. DNI (solo dígitos)', dniClean, true, Boolean(dniClean))}
        <div class="renaper-assist-grid-2">
          ${rowFn('2. Sexo en DNI', sexoLabel, false, false)}
          ${rowFn('3. F. Nacimiento', fechaNac, Boolean(fechaNac), false)}
        </div>
      </div>

      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:9px;padding:0.45rem 0.55rem;margin-bottom:0.42rem;">
        <div style="font-size:0.63rem;font-weight:800;color:#135596;text-transform:uppercase;margin-bottom:0.3rem;">Datos del DNI para comparar</div>
        <div class="renaper-assist-grid-2">
          <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:7px;padding:0.3rem 0.45rem;">
            <div style="font-size:0.58rem;font-weight:700;color:#64748b;text-transform:uppercase;">Ejemplar</div>
            <div style="font-size:0.79rem;font-weight:800;color:#0f172a;">${escHtml(ejemplar ? ('Ejemplar ' + ejemplar) : 'No leído')}</div>
          </div>
          <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:7px;padding:0.3rem 0.45rem;">
            <div style="font-size:0.58rem;font-weight:700;color:#64748b;text-transform:uppercase;">Emisión</div>
            <div class="font-mono" style="font-size:0.79rem;font-weight:800;color:#135596;">${escHtml(fechaEmisionFmt || 'No leída')}</div>
          </div>
        </div>
      </div>

      <div class="firmas-section-box" style="padding:0.5rem 0.58rem;margin-bottom:0.4rem;">
        <div style="font-size:0.69rem;font-weight:800;color:#0f2744;margin-bottom:0.32rem;">Validación Manual del Asesor</div>
        <div class="renaper-assist-grid-2" style="margin-bottom:0.32rem;">
          <div>
            <label class="firmas-label" style="font-size:0.61rem;margin-bottom:2px;">Ejemplar RENAPER</label>
            <input type="text" id="inpRenaperCompEjemplar" class="firmas-input firmas-input--sm" maxlength="4" value="${escHtml((prevManual && prevManual.ejemplar_renaper) || ejemplar || '')}" placeholder="Ej: A / B / C" style="height:29px;font-size:0.74rem;font-weight:700;text-transform:uppercase;"/>
          </div>
          <div>
            <label class="firmas-label" style="font-size:0.61rem;margin-bottom:2px;">Emisión RENAPER</label>
            <input type="text" id="inpRenaperCompEmision" class="firmas-input firmas-input--sm font-mono" value="${escHtml((prevManual && prevManual.fecha_emision_renaper) || fechaEmisionFmt || '')}" placeholder="DD/MM/AAAA" style="height:29px;font-size:0.74rem;font-weight:700;"/>
          </div>
        </div>
        <input type="text" id="inpRenaperCompObs" class="firmas-input firmas-input--sm" value="${escHtml((prevManual && prevManual.observaciones) || '')}" placeholder="Observaciones (opcional)..." style="height:29px;font-size:0.72rem;margin-bottom:0.35rem;"/>
        <div id="boxEstadoManualEjemplarModal" style="display:${estadoPrevDisplay};background:${estadoPrevBg};border:1px solid ${estadoPrevBd};color:${estadoPrevCol};border-radius:7px;padding:0.3rem 0.45rem;font-size:0.69rem;margin-bottom:0.35rem;">${estadoPrevTxt}</div>
        <div style="display:flex;gap:0.35rem;">
          <button type="button" id="btnRenaperManualValido" class="firmas-btn firmas-btn--xs firmas-btn-emerald" style="flex:1;height:30px;" onclick="window.guardarDecisionManualRenaperModal(true)">✅ Marcar Válido</button>
          <button type="button" id="btnRenaperManualInvalido" class="firmas-btn firmas-btn--xs firmas-btn-danger-solid" style="flex:1;height:30px;" onclick="window.guardarDecisionManualRenaperModal(false)">No Válido</button>
        </div>
      </div>

      <div style="display:flex;gap:0.35rem;margin-top:0.3rem;flex-wrap:wrap;">
        ${(info.solicitudId || dniClean) ? `<button type="button" id="btnValidarRenaperWorkerAuto" class="firmas-btn firmas-btn--xs firmas-btn-soft-blue" style="flex:1;height:28px;" onclick="window.validarEjemplarRenaperAuto('${escHtml(info.solicitudId || '')}')">Validar Auto</button>` : ''}
        <button type="button" id="btnCerrarVentanaRenaperModal" class="firmas-btn firmas-btn--xs" style="flex:1;height:28px;" onclick="window.cerrarVentanaRenaperMiEjemplar()">Cerrar RENAPER</button>
        <button type="button" id="btnReabrirVentanaRenaperModal" class="firmas-btn firmas-btn--xs firmas-btn-primary" style="display:none;flex:1;height:28px;" onclick="window.abrirAsistenteRenaperMiEjemplar(window._ultimoPayloadRenaperModal)">↗️ Reabrir</button>
      </div>
      ${extHintHtml}
    `;
    global._ultimoPayloadRenaperModal = info;
    modal.style.display = 'block';
    actualizarUiEstadoRenaperModal();
    modal.querySelectorAll('[data-copy-renaper]').forEach((btn) => {
      btn.addEventListener('click', () => {
        copiarTextoSeguro(btn.getAttribute('data-copy-renaper') || '', 'Dato RENAPER');
      });
    });
  }

  function abrirAsistenteRenaperPorId(solId) {
    const r = state.solicitudesFirma.find((x) => String(x.id) === String(solId));
    if (!r) return;
    const guia = r.datos_renaper_guia || {};
    abrirAsistenteRenaperMiEjemplar({
      solicitudId: r.id,
      nombre: r.nombre_solicitante || '-',
      dni: guia.dni || r.dni_solicitante || '',
      sexo: guia.sexo || '',
      fecha_nacimiento: guia.fecha_nacimiento || '',
      ejemplar: guia.ejemplar || '',
      fecha_emision: guia.fecha_emision || '',
      validacion_ejemplar_manual: r.validacion_ejemplar_manual || null,
      origen: 'firmas',
    });
  }

  function abrirAsistenteRenaperDesdeFicha() {
    const s = global._fichaExpedienteActivoObj;
    if (!s) {
      notify('No hay ningún expediente activo seleccionado.', 'warning');
      return;
    }
    const sol = s.solicitante || {};
    abrirAsistenteRenaperMiEjemplar({
      nombre: sol.nombre || s.Apellido_Nombre || s.nombre || 'Asociado',
      dni: sol.dni || s.dni || '',
      sexo: sol.sexo || s.sexo || '',
      fecha_nacimiento: sol.fechaNacimiento || sol.fecha_nacimiento || s.fechaNacimiento || '',
      ejemplar: sol.ejemplar || '',
      fecha_emision: sol.fechaEmision || sol.fecha_emision || '',
      validacion_ejemplar_manual: s.validacion_ejemplar_manual || null,
      origen: 'expediente',
    });
  }

  // ==================== FASE 4: BITÁCORA, RENOVAR, REVOCAR, FICHA & PADES ====================
  function ensureModalFase4Firmas(titleHtml, bodyHtml) {
    let ov = document.getElementById('modalFase4FirmasOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'modalFase4FirmasOverlay';
      ov.style.cssText = 'position:fixed;inset:0;z-index:99998;background:rgba(15,23,42,0.58);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:1rem;';
      document.body.appendChild(ov);
    }
    ov.innerHTML = `
      <div style="background:#ffffff;border-radius:16px;max-width:660px;width:100%;max-height:86vh;display:flex;flex-direction:column;box-shadow:0 24px 55px rgba(15,23,42,0.34);overflow:hidden;border:1px solid #cbd5e1;">
        <div style="padding:0.95rem 1.2rem;background:linear-gradient(135deg,#0c2340 0%,#135596 100%);color:#ffffff;display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
          <div style="font-weight:800;font-size:0.96rem;">${titleHtml}</div>
          <button type="button" onclick="document.getElementById('modalFase4FirmasOverlay').style.display='none'" style="border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.14);color:#ffffff;border-radius:8px;width:30px;height:30px;font-weight:800;cursor:pointer;">×</button>
        </div>
        <div style="padding:1.1rem 1.2rem;overflow-y:auto;">${bodyHtml}</div>
      </div>
    `;
    ov.style.display = 'flex';
  }

  async function verBitacoraEventosFirma(solId) {
    try {
      notify('Cargando bitácora forense...', 'info');
      const data = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/eventos`, { method: 'GET' });
      const evs = Array.isArray(data.eventos) ? data.eventos : [];
      const esAdminBit = esRolAdminFirmas();
      const rowsHtml = evs.length === 0
        ? '<div style="padding:1rem;text-align:center;color:#64748b;">No hay eventos registrados todavía para esta solicitud.</div>'
        : evs.map((ev) => `
          <div style="border-left:3.5px solid #135596;background:#f8fafc;border-top:1px solid #e2e8f0;border-right:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;border-radius:9px;padding:0.6rem 0.8rem;margin-bottom:0.55rem;">
            <div style="display:flex;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
              <strong style="color:#0f2744;font-size:0.82rem;">${escHtml(ev.evento || '-')}</strong>
              <span class="font-mono" style="font-size:0.72rem;color:#475569;">${escHtml(formatearFechaHoraAr(ev.created_at))}</span>
            </div>
            ${esAdminBit ? `<div style="font-size:0.72rem;color:#64748b;margin-top:2px;">IP: <span class="font-mono">${escHtml(ev.ip_origen || '-')}</span> · UA: ${escHtml((ev.user_agent || '-').slice(0, 75))}</div>` : ''}
            ${(esAdminBit && ev.detalle_json) ? `<pre class="font-mono" style="margin:0.35rem 0 0;padding:0.45rem;background:#ffffff;border:1px solid #e2e8f0;border-radius:6px;font-size:0.68rem;overflow-x:auto;color:#334155;">${escHtml(JSON.stringify(ev.detalle_json, null, 2))}</pre>` : ''}
          </div>
        `).join('');
      ensureModalFase4Firmas(`🕵️ Bitácora Forense (${escHtml(solId.slice(0, 8))})`, rowsHtml);
    } catch (err) {
      notify('Error consultando bitácora: ' + err.message, 'error');
    }
  }

  async function renovarEnlaceSolicitudFirma(solId) {
    try {
      notify('Generando nuevo enlace válido por 24 horas...', 'info');
      const res = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/renovar`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      guardarEnlaceCacheado_(solId, {
        url_firma: res.url_firma,
        pin_otp: res.pin_otp,
        expira_en: res.expira_en,
      });
      const pinNote = res.pin_otp ? `\n\n🔐 Tu nuevo PIN de seguridad para confirmar la firma es: *${res.pin_otp}*` : '';
      const msg = `Hola ${res.nombre_solicitante || 'Estimado/a'}, te reenviamos desde Asociación Mutual Modelo de Entre Ríos (AMMER) el nuevo enlace seguro para firmar "${res.plantilla_nombre || 'Documento'}":\n\n${res.url_firma}${pinNote}\n\nVigencia: 24 horas.`;
      ensureModalFase4Firmas('🔄 Enlace Renovado (24hs)', `
        <div style="font-size:0.82rem;color:#166534;background:#dcfce7;border:1px solid #86efac;border-radius:10px;padding:0.65rem 0.85rem;margin-bottom:0.75rem;font-weight:700;">
          ✅ Enlace anterior invalidado. Ya podés compartir el nuevo link o mostrar el QR presencial.
        </div>
        ${res.pin_otp ? `<div style="margin-bottom:0.65rem;padding:0.48rem 0.75rem;border-radius:9px;background:#f5f3ff;border:1px solid #ddd6fe;color:#5b21b6;font-weight:800;font-size:0.84rem;">Nuevo PIN 2FA: <span class="font-mono">${escHtml(res.pin_otp)}</span></div>` : ''}
        <div class="firmas-qr-card" style="margin-bottom:0.65rem;">
          <div id="qrFirmaRenovadoBox" class="firmas-qr-svg" title="Clic para ampliar código QR">
            <span style="font-size:0.7rem;color:#64748b;">Generando QR...</span>
          </div>
          <div style="flex:1;min-width:210px;display:flex;flex-direction:column;gap:0.5rem;">
            <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
              <input type="text" id="txtEnlaceRenovadoModal" class="firmas-input firmas-input--sm font-mono" readonly value="${escHtml(res.url_firma)}" style="flex:1;min-width:180px;"/>
              <button type="button" class="firmas-btn firmas-btn--sm" onclick="window.copiarInputPorId('txtEnlaceRenovadoModal', 'Nuevo enlace')" style="border-color:#059669;color:#047857;">Copiar</button>
            </div>
            <div style="font-size:0.72rem;color:#475569;">Hacé clic sobre el código QR para ampliarlo en pantalla si el asociado está presente.</div>
          </div>
        </div>
        <textarea id="txtMsgWaRenovadoModal" class="firmas-textarea" rows="4" style="font-size:0.79rem;margin-bottom:0.65rem;">${escHtml(msg)}</textarea>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          <button type="button" class="firmas-btn firmas-btn--sm" onclick="window.copiarInputPorId('txtMsgWaRenovadoModal', 'Mensaje WhatsApp')">Copiar Mensaje</button>
          <button type="button" class="firmas-btn firmas-btn--sm firmas-btn-emerald" onclick="window.abrirWhatsAppFirmante('${escHtml(res.telefono_whatsapp || '')}', 'txtMsgWaRenovadoModal')">Abrir WhatsApp</button>
          <button type="button" class="firmas-btn firmas-btn--sm firmas-btn-soft-blue" onclick="window.notificarWhatsappSolicitud('${escHtml(solId)}', 'recordatorio')">Enviar por Bot WA</button>
        </div>
      `);
      renderQrEnElemento('qrFirmaRenovadoBox', res.url_firma, `Enlace Renovado · ${res.nombre_solicitante || 'Firmante'}`);
      await cargarBandejaFirmas();
    } catch (err) {
      notify('Error renovando enlace: ' + err.message, 'error');
    }
  }

  async function revocarSolicitudFirma(solId) {
    if (!global.confirm('¿Seguro que querés ANULAR esta solicitud de firma? El enlace actual dejará de funcionar inmediatamente.')) return;
    try {
      await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/revocar`, { method: 'POST' });
      notify('Solicitud de firma anulada correctamente.', 'success');
      await cargarBandejaFirmas();
    } catch (err) {
      notify('Error anulando solicitud: ' + err.message, 'error');
    }
  }

  function obtenerOperadorActualBaja_() {
    const sess = (typeof global.getSession === 'function')
      ? global.getSession()
      : (global.estadoApp && global.estadoApp.usuarioActual ? global.estadoApp.usuarioActual : null);
    const nombre = String((sess && (sess.nombre || sess.nombreCompleto)) || 'Operador AMMER').trim() || 'Operador AMMER';
    const usuario = String((sess && (sess.usuario || sess.username || sess.id)) || 'operador').trim() || 'operador';
    return { nombre, usuario };
  }

  function abrirModalBajaSolicitudFirma(solId) {
    const row = state.solicitudesFirma.find((x) => String(x.id) === String(solId)) || {};
    if (esSolicitudEnBaja(row)) {
      notify('Esta ficha ya se encuentra en la pestaña de Eliminados / Cancelados.', 'warning');
      return;
    }

    let ov = document.getElementById('modalBajaSolicitudFirmaOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'modalBajaSolicitudFirmaOverlay';
      ov.style.cssText = 'position:fixed;inset:0;z-index:99998;background:rgba(15,23,42,0.65);backdrop-filter:blur(4px);display:none;align-items:center;justify-content:center;padding:1rem;';
      ov.addEventListener('click', (ev) => {
        if (ev.target === ov) ov.style.display = 'none';
      });
      document.body.appendChild(ov);
    }

    const op = obtenerOperadorActualBaja_();
    let lastWa = '';
    try { lastWa = localStorage.getItem('AMMER_LAST_WA_BAJA_NUM') || ''; } catch (_) {}

    ov.innerHTML = `
      <div style="background:#ffffff;border-radius:16px;max-width:490px;width:96vw;box-shadow:0 24px 60px rgba(15,23,42,0.38);border:1px solid #fecaca;overflow:hidden;">
        <div style="padding:0.95rem 1.25rem;background:linear-gradient(135deg,#7f1d1d 0%,#991b1b 100%);color:#ffffff;display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
          <div style="font-weight:800;font-size:0.98rem;">Cancelar / Desestimar / Borrar Ficha</div>
          <button type="button" onclick="document.getElementById('modalBajaSolicitudFirmaOverlay').style.display='none'" style="border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.16);color:#ffffff;border-radius:8px;width:30px;height:30px;font-weight:800;cursor:pointer;">×</button>
        </div>
        <div style="padding:1.2rem 1.3rem;">
          <div class="firmas-section-box" style="padding:0.75rem 0.9rem;margin-bottom:0.95rem;font-size:0.8rem;">
            <div style="font-weight:800;color:#0f172a;">${escHtml(row.nombre_solicitante || 'Ficha seleccionada')}</div>
            <div style="color:#475569;margin-top:2px;">DNI ${escHtml(row.dni_solicitante || '-')} · ${escHtml(row.plantilla_nombre || '-')} (${escHtml(row.estado || '-')})</div>
            <div style="color:#0f2744;margin-top:4px;font-weight:700;">👤 Responsable que quedará registrado: ${escHtml(op.nombre)} (@${escHtml(op.usuario)})</div>
          </div>

          <div id="bajaStep1Wrap">
            <div style="margin-bottom:0.75rem;">
              <label for="selBajaAccionTipo" class="firmas-label">Tipo de baja / acción *</label>
              <select id="selBajaAccionTipo" class="firmas-select" style="font-weight:700;">
                <option value="DESESTIMADO">Desestimar ficha (sin curso)</option>
                <option value="CANCELADO">Cancelar solicitud</option>
                <option value="ELIMINADO">Eliminar / Borrar ficha</option>
              </select>
            </div>
            <div style="margin-bottom:0.75rem;">
              <label for="inpBajaWaTelefono" class="firmas-label">Número de WhatsApp para enviar código de validación *</label>
              <input type="tel" id="inpBajaWaTelefono" class="firmas-input" value="${escHtml(lastWa)}" placeholder="Cod. área + número (sin 0 ni 15)"/>
              <div style="font-size:0.71rem;color:#64748b;margin-top:4px;">Se generará un código automático de 6 dígitos y se enviará a este WhatsApp para autorizar la baja.</div>
            </div>
            <div style="margin-bottom:0.95rem;">
              <label for="inpBajaMotivo" class="firmas-label">Motivo / Observación (opcional)</label>
              <input type="text" id="inpBajaMotivo" class="firmas-input" maxlength="250" placeholder="Ej: Datos erróneos, operación desistida por asociado..."/>
            </div>
            <div id="bajaErrBox1" style="display:none;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;border-radius:10px;padding:0.6rem 0.8rem;font-size:0.79rem;font-weight:600;margin-bottom:0.8rem;"></div>
            <div style="display:flex;gap:0.55rem;justify-content:flex-end;">
              <button type="button" class="firmas-btn" onclick="document.getElementById('modalBajaSolicitudFirmaOverlay').style.display='none'">Cancelar</button>
              <button type="button" id="btnBajaEnviarOtpWa" class="firmas-btn firmas-btn-emerald">Enviar Código por WhatsApp</button>
            </div>
          </div>

          <div id="bajaStep2Wrap" style="display:none;">
            <div id="bajaOtpInfoBanner" style="background:#ecfdf5;border:1px solid #86efac;color:#166534;border-radius:11px;padding:0.7rem 0.9rem;font-size:0.8rem;font-weight:700;margin-bottom:0.85rem;"></div>
            <div id="bajaWaFallbackWrap" style="display:none;margin-bottom:0.85rem;">
              <a id="lnkBajaWaManual" href="#" target="_blank" rel="noopener" class="firmas-btn firmas-btn-emerald">Abrir WhatsApp Web para enviar código</a>
            </div>
            <div style="margin-bottom:0.85rem;">
              <label for="inpBajaOtpCodigo" class="firmas-label">Ingresá el código de 6 dígitos enviado por WhatsApp *</label>
              <input type="text" id="inpBajaOtpCodigo" class="firmas-input font-mono" inputmode="numeric" maxlength="6" placeholder="000000" style="height:48px;border:2px solid #0f2744;font-size:1.35rem;font-weight:800;letter-spacing:8px;text-align:center;"/>
            </div>
            <div id="bajaErrBox2" style="display:none;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;border-radius:10px;padding:0.6rem 0.8rem;font-size:0.79rem;font-weight:600;margin-bottom:0.8rem;"></div>
            <div style="display:flex;gap:0.55rem;justify-content:space-between;flex-wrap:wrap;">
              <button type="button" id="btnBajaVolverStep1" class="firmas-btn">← Reenviar / Cambiar WA</button>
              <button type="button" id="btnBajaConfirmarFinal" class="firmas-btn firmas-btn-danger-solid">✅ Validar Código y Confirmar Baja</button>
            </div>
          </div>
        </div>
      </div>
    `;

    ov.style.display = 'flex';

    const btnEnviar = document.getElementById('btnBajaEnviarOtpWa');
    const btnConfirmar = document.getElementById('btnBajaConfirmarFinal');
    const btnVolver = document.getElementById('btnBajaVolverStep1');

    if (btnEnviar) {
      btnEnviar.addEventListener('click', async () => {
        const tel = String((document.getElementById('inpBajaWaTelefono') || {}).value || '').trim();
        const accion = String((document.getElementById('selBajaAccionTipo') || {}).value || 'DESESTIMADO').trim();
        const motivo = String((document.getElementById('inpBajaMotivo') || {}).value || '').trim();
        const err1 = document.getElementById('bajaErrBox1');
        err1.style.display = 'none';

        if (tel.replace(/\D/g, '').length < 8) {
          err1.textContent = 'Ingresá un número de WhatsApp válido (mínimo 8 dígitos).';
          err1.style.display = 'block';
          return;
        }

        try { localStorage.setItem('AMMER_LAST_WA_BAJA_NUM', tel); } catch (_) {}

        btnEnviar.disabled = true;
        btnEnviar.textContent = '⏳ Generando y enviando código...';
        try {
          const res = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/baja/solicitar-codigo`, {
            method: 'POST',
            body: JSON.stringify({
              telefono_whatsapp: tel,
              accion,
              motivo,
              operador_nombre: op.nombre,
              operador_usuario: op.usuario,
            }),
          });
          document.getElementById('bajaStep1Wrap').style.display = 'none';
          document.getElementById('bajaStep2Wrap').style.display = 'block';
          const infoEl = document.getElementById('bajaOtpInfoBanner');
          const fbWrap = document.getElementById('bajaWaFallbackWrap');
          const lnkWa = document.getElementById('lnkBajaWaManual');
          if (res.enviado_por_bot) {
            infoEl.textContent = `✓ Código de 6 dígitos enviado por el Bot WhatsApp AMMER al ${res.telefono_enmascarado || tel}. Vence en ${res.expira_minutos || 10} min.`;
            fbWrap.style.display = 'none';
          } else {
            infoEl.textContent = `⚠️ Bot WhatsApp desconectado (${res.motivo || 'envío manual'}). Usá el botón verde de abajo para enviarte el código por WhatsApp Web al ${res.telefono_enmascarado || tel}:`;
            if (res.wa_link && lnkWa) {
              lnkWa.href = res.wa_link;
              fbWrap.style.display = 'block';
            }
          }
          setTimeout(() => {
            const cEl = document.getElementById('inpBajaOtpCodigo');
            if (cEl) cEl.focus();
          }, 80);
        } catch (err) {
          err1.textContent = err.message || 'No se pudo generar el código por WhatsApp.';
          err1.style.display = 'block';
        } finally {
          btnEnviar.disabled = false;
          btnEnviar.textContent = '📲 Enviar Código por WhatsApp';
        }
      });
    }

    if (btnVolver) {
      btnVolver.addEventListener('click', () => {
        document.getElementById('bajaErrBox2').style.display = 'none';
        document.getElementById('bajaStep2Wrap').style.display = 'none';
        document.getElementById('bajaStep1Wrap').style.display = 'block';
      });
    }

    if (btnConfirmar) {
      btnConfirmar.addEventListener('click', async () => {
        const codigo = String((document.getElementById('inpBajaOtpCodigo') || {}).value || '').replace(/\D/g, '');
        const accion = String((document.getElementById('selBajaAccionTipo') || {}).value || 'DESESTIMADO').trim();
        const motivo = String((document.getElementById('inpBajaMotivo') || {}).value || '').trim();
        const err2 = document.getElementById('bajaErrBox2');
        err2.style.display = 'none';

        if (codigo.length !== 6) {
          err2.textContent = 'Ingresá el código de 6 dígitos recibido en tu WhatsApp.';
          err2.style.display = 'block';
          return;
        }

        btnConfirmar.disabled = true;
        btnConfirmar.textContent = '⏳ Validando código...';
        try {
          const res = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/baja/confirmar`, {
            method: 'POST',
            body: JSON.stringify({
              codigo,
              accion,
              motivo,
              operador_nombre: op.nombre,
              operador_usuario: op.usuario,
            }),
          });
          ov.style.display = 'none';
          const fichaOv = document.getElementById('modalFichaSolicitudFirmaOverlay');
          if (fichaOv) fichaOv.style.display = 'none';
          const idxSol = Array.isArray(state.solicitudesFirma)
            ? state.solicitudesFirma.findIndex((x) => String(x.id) === String(solId))
            : -1;
          if (idxSol >= 0) {
            state.solicitudesFirma[idxSol].estado = res.estado;
            if (res.baja_registro) state.solicitudesFirma[idxSol].baja_registro = res.baja_registro;
            renderBandejaFirmas();
          }
          notify(`Ficha movida a Eliminados / Cancelados (${res.estado}) por ${op.nombre} (@${op.usuario}).`, 'success');
          await cargarBandejaFirmas();
        } catch (err) {
          err2.textContent = err.message || 'Código inválido o vencido.';
          err2.style.display = 'block';
        } finally {
          btnConfirmar.disabled = false;
          btnConfirmar.textContent = '✅ Validar Código y Confirmar Baja';
        }
      });
    }
  }

  async function enviarAFirmaDesdeFicha() {
    const expId = global._fichaExpedienteActivoId || (global._fichaExpedienteActivoObj && global._fichaExpedienteActivoObj.id);
    if (typeof global.cerrarModal === 'function') global.cerrarModal('modalFichaCompleta');
    if (typeof global.cambiarVistaPrincipal === 'function') global.cambiarVistaPrincipal('firmas-ammer');
    else if (typeof global.cambiarPestana === 'function') global.cambiarPestana('vistaFirmasAMMER');
    await initFirmasAmmerView();
    cambiarTabFirmas('generar');
    if (expId) {
      const sel = document.getElementById('selFirmaExpediente');
      if (sel) {
        sel.value = String(expId);
        aplicarCambioExpedienteGenerador_();
      }
    }
  }

  async function abrirModalCertificadoPades() {
    try {
      notify('Consultando estado de certificado PAdES (.p12)...', 'info');
      const st = await apiFetchJson('/api/firmas/pades/estado', { method: 'GET' });
      const c = st.certificado || {};
      const body = `
        <div style="font-size:0.83rem;color:#334155;margin-bottom:0.9rem;line-height:1.48;">
          Cada documento completado recibe un sello criptográfico <strong>PAdES (.p12)</strong> embebido dentro del PDF para detectar alteraciones en Adobe Reader.
          Hoy está operando en modo: <strong style="color:#3730a3;">${escHtml(st.modo || '-')}</strong>
        </div>
        <div class="firmas-section-box" style="padding:0.85rem;font-size:0.79rem;margin-bottom:0.9rem;display:flex;flex-direction:column;gap:4px;">
          <div><strong>Titular (CN):</strong> ${escHtml(c.subject_cn || '-')}</div>
          <div><strong>Emisor:</strong> ${escHtml(c.issuer_cn || '-')}</div>
          <div><strong>Tipo:</strong> ${c.autofirmado ? 'Autofirmado institucional gratuito' : 'Certificado externo / Autoridad Certificante'}</div>
          <div class="font-mono" style="margin-top:4px;word-break:break-all;"><strong>Huella SHA-256:</strong> ${escHtml(c.fingerprint_sha256 || '-')}</div>
        </div>
        <div style="background:#eef2ff;border:1px solid #c7d2fe;border-radius:12px;padding:0.9rem;">
          <div style="font-size:0.82rem;font-weight:800;color:#3730a3;margin-bottom:4px;">Generar .p12 autofirmado estable para fijar en Render</div>
          <div style="font-size:0.74rem;color:#4338ca;margin-bottom:0.65rem;line-height:1.42;">Si querés mantener exactamente la misma huella entre reinicios o cuando contrates un certificado AATL/licenciado, configurá <code>PADES_P12_BASE64</code> y <code>PADES_P12_PASSWORD</code> en Render.</div>
          <button type="button" id="btnGenerarP12Modal" class="firmas-btn firmas-btn--sm" style="border-color:#4338ca;background:#4338ca;color:#ffffff;">Generar y Descargar .p12 + Base64</button>
          <div id="boxResultadoGenP12" style="display:none;margin-top:0.7rem;"></div>
        </div>
      `;
      ensureModalFase4Firmas('🔐 Certificado Criptográfico PDF PAdES (.p12)', body);
      const btnGen = document.getElementById('btnGenerarP12Modal');
      if (btnGen) {
        btnGen.addEventListener('click', async () => {
          btnGen.disabled = true;
          btnGen.textContent = '⏳ Generando RSA-2048 PKCS#12...';
          try {
            const g = await apiFetchJson('/api/firmas/pades/generar-p12', { method: 'POST', body: JSON.stringify({}) });
            const rawBin = atob(g.p12Base64);
            const arr = new Uint8Array(rawBin.length);
            for (let i = 0; i < rawBin.length; i++) arr[i] = rawBin.charCodeAt(i);
            const url = URL.createObjectURL(new Blob([arr], { type: 'application/x-pkcs12' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = 'AMMER_PAdES_Institucional.p12';
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            const outBox = document.getElementById('boxResultadoGenP12');
            if (outBox) {
              outBox.style.display = 'block';
              outBox.innerHTML = `
                <div style="font-size:0.75rem;color:#166534;font-weight:700;margin-bottom:5px;">✅ Descargado AMMER_PAdES_Institucional.p12 (cargá su clave propia en <code>PADES_P12_PASSWORD</code> en Render)</div>
                <textarea id="txtP12Base64Out" class="firmas-textarea font-mono" rows="3" readonly style="font-size:0.69rem;margin-bottom:5px;">${escHtml(g.p12Base64)}</textarea>
                <button type="button" class="firmas-btn firmas-btn--xs" onclick="window.copiarInputPorId('txtP12Base64Out', 'PADES_P12_BASE64')">Copiar PADES_P12_BASE64</button>
              `;
            }
          } catch (e) {
            notify('Error generando .p12: ' + e.message, 'error');
          } finally {
            btnGen.disabled = false;
            btnGen.textContent = '🔐 Generar y Descargar .p12 + Base64';
          }
        });
      }
    } catch (err) {
      notify('Error consultando PAdES: ' + err.message, 'error');
    }
  }

  let _firmasExpIndexPromise = null;
  let _firmasExpIndexLoaded = false;
  let _firmasPorExpMap = new Map();

  function esAdminOAnalistaFirma() {
    try {
      const sess = (typeof global.getSession === 'function') ? global.getSession() : null;
      const rol = String((sess && (sess.rol || sess.role)) || '').trim().toLowerCase();
      return rol === 'admin' || rol === 'administrador' || rol === 'analista';
    } catch (_) {
      return false;
    }
  }

  function _prioridadEstadoFirma(estRaw) {
    const e = String(estRaw || '').trim().toUpperCase();
    if (e === 'FIRMADO') return 4;
    if (e === 'PARCIAL') return 3;
    if (e === 'LEIDO') return 2;
    return 1;
  }

  function _reconstruirIndiceFirmasPorExpediente() {
    const mapa = new Map();
    const lista = Array.isArray(state.solicitudesFirma) ? state.solicitudesFirma : [];
    for (const r of lista) {
      if (!r || esSolicitudEnBaja(r)) continue;
      if (r.mostrar_validacion_expediente === false) continue;
      const keys = [
        r.expediente_id,
        r.expediente_uid,
        r.expediente_provisorio,
        r.expediente_definitivo,
      ]
        .map((k) => String(k || '').trim().toUpperCase())
        .filter(Boolean);
      if (keys.length === 0) continue;

      for (const k of keys) {
        const prev = mapa.get(k);
        if (!prev) {
          mapa.set(k, r);
          continue;
        }
        const pNew = _prioridadEstadoFirma(r.estado);
        const pOld = _prioridadEstadoFirma(prev.estado);
        if (pNew > pOld || (pNew === pOld && String(r.created_at || '') > String(prev.created_at || ''))) {
          mapa.set(k, r);
        }
      }
    }
    _firmasPorExpMap = mapa;
    _firmasExpIndexLoaded = true;
  }

  async function cargarIndiceFirmasPorExpediente(force = false) {
    if (!esAdminOAnalistaFirma()) return _firmasPorExpMap;
    if (!force && _firmasExpIndexLoaded) return _firmasPorExpMap;
    if (_firmasExpIndexPromise && !force) return _firmasExpIndexPromise;

    _firmasExpIndexPromise = (async () => {
      try {
        const data = await apiFetchJson('/api/firmas/solicitudes', { method: 'GET' });
        if (data && Array.isArray(data.solicitudes)) {
          state.solicitudesFirma = data.solicitudes;
          _reconstruirIndiceFirmasPorExpediente();
          if (typeof global.renderModuloMutualPropias === 'function') {
            global.renderModuloMutualPropias();
          }
          if (typeof global.renderModuloMutual === 'function') {
            global.renderModuloMutual();
          }
        }
      } catch (_) {
        // Silencioso si no hay sesión lista aún
      } finally {
        _firmasExpIndexPromise = null;
      }
      return _firmasPorExpMap;
    })();

    return _firmasExpIndexPromise;
  }

  function obtenerFirmaVinculadaAExpediente(solicitudObj) {
    if (!esAdminOAnalistaFirma() || !solicitudObj) return null;
    if (!_firmasExpIndexLoaded) {
      cargarIndiceFirmasPorExpediente(false);
      return null;
    }
    const candidates = [
      solicitudObj.id_definitivo,
      solicitudObj.ID_Definitivo_Expediente,
      solicitudObj.Nro_Definitivo,
      solicitudObj.id_provisorio,
      solicitudObj.idProvisorio,
      solicitudObj.id,
    ]
      .map((k) => String(k || '').trim().toUpperCase())
      .filter(Boolean);

    for (const k of candidates) {
      if (_firmasPorExpMap.has(k)) {
        return _firmasPorExpMap.get(k);
      }
    }
    return null;
  }

  async function abrirValidacionFirmaExpediente(solicitudId) {
    if (!esAdminOAnalistaFirma()) {
      notify('⛔ Solo usuarios Admin o Analista pueden ver la validación de firma.', 'error');
      return;
    }
    const all = (typeof global.getStoredSolicitudes === 'function') ? global.getStoredSolicitudes() : [];
    const sol = all.find((x) => String(x.id) === String(solicitudId) || String(x.id_provisorio) === String(solicitudId) || String(x.id_definitivo) === String(solicitudId));
    let firma = sol ? obtenerFirmaVinculadaAExpediente(sol) : null;
    if (!firma) {
      await cargarIndiceFirmasPorExpediente(true);
      firma = sol ? obtenerFirmaVinculadaAExpediente(sol) : null;
    }
    if (!firma || !firma.id) {
      notify('No se encontró una firma electrónica vinculada a este expediente.', 'warning');
      return;
    }
    return abrirFichaSolicitudFirma(firma.id);
  }

  // Exportar API global
  global.initFirmasAmmerView = initFirmasAmmerView;
  global.cambiarTabFirmas = cambiarTabFirmas;
  global.onPlantillaGenerarChange = onPlantillaGenerarChange;
  global.togglePlantillaEnPaquete = togglePlantillaEnPaquete;
  global.renderCamposCompletarFormulario = renderCamposCompletarFormulario;
  global.limpiarInputGenerarCampo = limpiarInputGenerarCampo;
  global.agregarFirmanteGenerador = agregarFirmanteGenerador;
  global.eliminarFirmanteGenerador = eliminarFirmanteGenerador;
  global.moverOrdenFirmanteGenerador = moverOrdenFirmanteGenerador;
  global.actualizarDatoFirmanteGenerador = actualizarDatoFirmanteGenerador;
  global.onArchivoSelloPngSeleccionado = onArchivoSelloPngSeleccionado;
  global.limpiarSelloPngOficial = limpiarSelloPngOficial;
  global.previsualizarPdfGenerado = previsualizarPdfGenerado;
  global.generarEnlaceFirmaMovil = generarEnlaceFirmaMovil;
  global.notificarWhatsappSolicitud = notificarWhatsappSolicitud;
  global.enviarDirectoBotWaGenerado = enviarDirectoBotWaGenerado;
  global.ampliarQrModal = ampliarQrModal;
  global.copiarInputPorId = copiarInputPorId;
  global.copiarTextoSeguro = copiarTextoSeguro;
  global.abrirWhatsAppFirmante = abrirWhatsAppFirmante;
  global.descargarUltimoPreviewPdfFirma = () => {
    if (!state.ultimoPdfPreviewB64) { notify('Generá una vista previa primero.', 'warning'); return; }
    descargarBase64Pdf(state.ultimoPdfPreviewB64, 'Documento_AMMER_Completado.pdf');
  };
  global.limpiarCanvasFirmaPrueba = limpiarCanvasFirmaPrueba;
  global.cargarBandejaFirmas = cargarBandejaFirmas;
  global.renderBandejaFirmas = renderBandejaFirmas;
  global.setFiltroEstadoBandejaFirmas = setFiltroEstadoBandejaFirmas;
  global.exportarBandejaFirmasCsv = exportarBandejaFirmasCsv;
  global.copiarORenovarEnlaceFila = copiarORenovarEnlaceFila;
  global.descargarPdfSolicitudFirma = descargarPdfSolicitudFirma;
  global.descargarTsrSolicitudFirma = descargarTsrSolicitudFirma;
  global.descargarZipSolicitudFirma = descargarZipSolicitudFirma;
  global.descargarEvidenciaBase64 = descargarEvidenciaBase64;
  global.respaldarSolicitudEnDrive = respaldarSolicitudEnDrive;
  global.migrarVideoPruebaVidaDrive = migrarVideoPruebaVidaDrive;
  global.verBitacoraEventosFirma = verBitacoraEventosFirma;
  async function repararTodosPdfsFirmasCorruptos() {
    const btn = document.getElementById('btnRepararPdfsFirmasBandeja');
    const prevHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Encolando reparación...';
    }
    try {
      let res = await apiFetchJson('/api/firmas/solicitudes/reparar-pdfs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ solo_corruptos: true, actualizar_drive: true, limite: 25, en_cola: true }),
      });

      if (res && res.en_cola && res.job_id) {
        const jobId = res.job_id;
        for (let intento = 0; intento < 180; intento += 1) {
          const est = String(res?.estado || '');
          const proc = Number(res?.analizados || 0);
          const tot = Number(res?.total || 0);
          if (btn) {
            btn.textContent = tot > 0 ? `⏳ En cola (${proc}/${tot})...` : '⏳ Procesando cola...';
          }
          if (est === 'completado' || est === 'error') break;
          await new Promise((r) => setTimeout(r, 2000));
          res = await apiFetchJson(`/api/firmas/solicitudes/reparar-pdfs/estado/${encodeURIComponent(jobId)}`);
        }
        if (String(res?.estado || '') === 'error') {
          throw new Error(res?.detalle_error || 'Error procesando cola de reparación');
        }
      }

      const reparados = Number(res?.reparados || 0);
      const omitidos = Number(res?.omitidos || 0);
      const errores = Array.isArray(res?.errores) ? res.errores.length : Number(res?.errores || 0);
      notify(
        `Reparación finalizada — Reparados: ${reparados} · Ya correctos/omitidos: ${omitidos} · Errores: ${errores}`,
        errores > 0 ? 'warning' : 'success'
      );
      await cargarBandejaFirmas();
    } catch (err) {
      notify(`Error al reparar PDFs: ${err?.message || err}`, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prevHtml;
      }
    }
  }

  async function regenerarPdfSolicitudFirma(solId) {
    if (!solId) return;
    const btn = document.querySelector('.firmas-ficha-actions button[onclick*="regenerarPdfSolicitudFirma"]');
    const prevHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Regenerando...';
    }
    try {
      await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/regenerar-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actualizar_drive: true }),
      });
      notify('PDF regenerado con fuentes embebidas y fechas AR.', 'success');
      await abrirFichaSolicitudFirma(solId);
      cargarBandejaFirmas();
    } catch (err) {
      notify(`Error al regenerar PDF: ${err?.message || err}`, 'error');
    } finally {
      if (btn && btn.isConnected) {
        btn.disabled = false;
        btn.innerHTML = prevHtml;
      }
    }
  }

  function _actualizarBarraProgresoMetamap(solId, pct, texto, visible = true) {
    const box = document.getElementById(`mmProgressBox_${solId}`);
    const bar = document.getElementById(`mmProgressBar_${solId}`);
    const txt = document.getElementById(`mmProgressText_${solId}`);
    const pctEl = document.getElementById(`mmProgressPct_${solId}`);
    if (!box) return false;
    box.style.display = visible ? 'block' : 'none';
    const pVal = Math.max(0, Math.min(100, Number(pct) || 0));
    if (bar) {
      bar.style.width = `${pVal}%`;
      bar.style.background = pVal >= 100
        ? 'linear-gradient(90deg,#059669,#10B981)'
        : 'linear-gradient(90deg,#1D4ED8,#0EA5E9)';
    }
    if (txt && texto) txt.textContent = texto;
    if (pctEl) pctEl.textContent = `${pVal}%`;
    return true;
  }

  async function _esperarFinAnalisisMetamapBg(solId) {
    const maxIntentos = 36; // ~90 segundos
    for (let i = 0; i < maxIntentos; i += 1) {
      await new Promise((r) => setTimeout(r, 2500));
      const box = document.getElementById(`mmProgressBox_${solId}`);
      if (!box || !box.isConnected) return null; // usuario cerró el modal
      try {
        const ficha = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/ficha`);
        const prog = (ficha && ficha.metamap_analisis_progreso) || {};
        const pend = Boolean(ficha && ficha.metamap_analisis_bg_pendiente);
        const pct = pend
          ? Math.max(18, Math.min(95, Number(prog.pct) || (20 + Math.min(70, i * 4))))
          : 100;
        const paso = prog.paso || (pend ? 'Ejecutando análisis internos y regenerando PDF...' : '¡Análisis completos y PDF actualizado!');
        _actualizarBarraProgresoMetamap(solId, pct, paso, true);
        if (!pend) {
          return ficha;
        }
      } catch (_) {
        // continuar reintentando en silencio
      }
    }
    return null;
  }

  async function sincronizarMetamapSolicitudFirma(solId, vidActual) {
    if (!solId) return;
    const vidUse = String(vidActual || '').trim();
    if (!vidUse) {
      notify('Pegá primero el número de verificación de MetaMap en el campo correspondiente.', 'warning');
      return;
    }
    const btnSync = document.querySelector('button[onclick*="sincronizarMetamapSolicitudFirma"]');
    const btnLink = document.querySelector(`button[onclick*="vincularVidManualMetamapFirma('${solId}')"]`);
    const prevSyncHtml = btnSync ? btnSync.innerHTML : '';
    const prevLinkHtml = btnLink ? btnLink.innerHTML : '';
    if (btnSync) {
      btnSync.disabled = true;
      btnSync.textContent = 'Analizando...';
    }
    if (btnLink) {
      btnLink.disabled = true;
      btnLink.textContent = 'Enlazando...';
    }
    _actualizarBarraProgresoMetamap(solId, 10, 'Conectando con MetaMap y validando número de verificación...', true);
    try {
      const res = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/sincronizar-metamap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verification_id: vidUse,
          regenerar_pdf: true,
        }),
      });
      const mm = (res && res.metamap_resumen) || {};
      const st = mm.status_normalizado || mm.estado || 'SINCRONIZADO';
      const scObj = mm.score_hibrido;
      const scVal = scObj && typeof scObj === 'object' ? scObj.score_confianza : scObj;
      const scoreTxt = scVal != null ? ` · Score ${scVal}/100` : '';
      if (res && res.en_proceso_bg) {
        const pInit = res.metamap_analisis_progreso || {};
        _actualizarBarraProgresoMetamap(
          solId,
          pInit.pct || 18,
          pInit.paso || 'Verificación enlazada. Descargando fotos y ejecutando análisis internos...',
          true,
        );
        const fichaFin = await _esperarFinAnalisisMetamapBg(solId);
        if (fichaFin) {
          const an = fichaFin.metamap_ultimo_analisis || {};
          const extras = [];
          if (Array.isArray(an.capturas_importadas) && an.capturas_importadas.length) {
            extras.push(`${an.capturas_importadas.length} foto(s) importada(s)`);
          }
          if (an.face_match_pct != null) extras.push(`Rostro ${an.face_match_pct}%`);
          if (an.cotejo_firma_pct != null) extras.push(`Firma ${an.cotejo_firma_pct}%`);
          if (an.checks_aml_ejecutados) extras.push('Listas AML consultadas');
          if (an.pdf_regenerado) extras.push('PDF de dictamen actualizado');
          const extraTxt = extras.length ? ` · ${extras.join(' · ')}` : '';
          notify(`MetaMap vinculado y analizado (${st}${scoreTxt})${extraTxt}.`, 'success');
        } else {
          notify(`Verificación MetaMap enlazada (${st}${scoreTxt}). Los análisis continúan en segundo plano; podés reabrir la ficha en unos segundos.`, 'info');
        }
        await abrirFichaSolicitudFirma(solId);
        cargarBandejaFirmas();
      } else {
        _actualizarBarraProgresoMetamap(solId, 100, '¡Listo!', true);
        const an = (res && res.analisis_ejecutados) || {};
        const extras = [];
        if (Array.isArray(an.capturas_importadas) && an.capturas_importadas.length) {
          extras.push(`${an.capturas_importadas.length} foto(s) importada(s)`);
        }
        if (an.face_match_pct != null) extras.push(`Rostro ${an.face_match_pct}%`);
        if (an.cotejo_firma_pct != null) extras.push(`Firma ${an.cotejo_firma_pct}%`);
        if (an.checks_aml_ejecutados) extras.push('Listas AML consultadas');
        if (res && res.pdf_regenerado) extras.push('PDF de dictamen actualizado');
        const extraTxt = extras.length ? ` · ${extras.join(' · ')}` : '';
        notify(`Verificación MetaMap enlazada (${st}${scoreTxt})${extraTxt}.`, 'success');
        await abrirFichaSolicitudFirma(solId);
        cargarBandejaFirmas();
      }
    } catch (err) {
      _actualizarBarraProgresoMetamap(solId, 0, '', false);
      notify(`No se pudo enlazar/actualizar MetaMap: ${err?.message || err}`, 'error');
    } finally {
      if (btnSync && btnSync.isConnected) {
        btnSync.disabled = false;
        btnSync.innerHTML = prevSyncHtml;
      }
      if (btnLink && btnLink.isConnected) {
        btnLink.disabled = false;
        btnLink.innerHTML = prevLinkHtml;
      }
    }
  }

  async function ejecutarMetamapSolicitudFirma(solId, accion) {
    if (!solId) return;
    const accNorm = String(accion || 'headless_capturas').trim().toLowerCase();
    const selBtn = `button[onclick*="ejecutarMetamapSolicitudFirma('${solId}', '${accNorm}')"]`;
    const btn = document.querySelector(selBtn);
    const prevHtml = btn ? btn.innerHTML : '';
    const labelsCargando = {
      headless_capturas: 'Creando y validando...',
      generar_link: 'Generando enlace...',
      checks_standalone: 'Ejecutando checks...',
    };
    if (btn) {
      btn.disabled = true;
      btn.textContent = labelsCargando[accNorm] || 'Procesando MetaMap...';
    }
    try {
      const res = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(solId)}/ejecutar-metamap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accion: accNorm,
          check_aml: true,
          check_email: true,
          check_phone: true,
          regenerar_pdf: true,
        }),
      });
      const mm = (res && res.metamap_resumen) || {};
      if (accNorm === 'generar_link' && (res.direct_link || mm.direct_link)) {
        const link = res.direct_link || mm.direct_link;
        copiarTextoSeguro(link, 'Enlace MetaMap');
        notify('Enlace MetaMap generado y copiado al portapapeles. Cuando el asociado lo complete, se vinculará automáticamente a esta firma.', 'success');
      } else if (accNorm === 'checks_standalone') {
        const nChecks = Array.isArray(mm.checks_standalone) ? mm.checks_standalone.length : 0;
        notify(`Checks automáticos MetaMap completados (${nChecks} controles ejecutados).`, 'success');
      } else {
        const st = mm.estado || 'EN_PROCESO';
        const vidTxt = mm.verification_id ? ` · VID ${mm.verification_id}` : '';
        notify(`Validación MetaMap creada (${st}${vidTxt}).`, 'success');
      }
      await abrirFichaSolicitudFirma(solId);
      cargarBandejaFirmas();
    } catch (err) {
      notify(`Error al ejecutar MetaMap: ${err?.message || err}`, 'error');
    } finally {
      if (btn && btn.isConnected) {
        btn.disabled = false;
        btn.innerHTML = prevHtml;
      }
    }
  }

  async function vincularVidManualMetamapFirma(solId) {
    if (!solId) return;
    const inp = document.getElementById(`inpManualVidFirma_${solId}`);
    const vid = inp ? String(inp.value || '').trim() : '';
    if (!vid) {
      notify('Pegá el Verification ID de MetaMap antes de vincular.', 'warning');
      if (inp) inp.focus();
      return;
    }
    await sincronizarMetamapSolicitudFirma(solId, vid);
  }

  global.renovarEnlaceSolicitudFirma = renovarEnlaceSolicitudFirma;
  global.abrirFichaSolicitudFirma = abrirFichaSolicitudFirma;
  global.repararTodosPdfsFirmasCorruptos = repararTodosPdfsFirmasCorruptos;
  global.regenerarPdfSolicitudFirma = regenerarPdfSolicitudFirma;
  global.sincronizarMetamapSolicitudFirma = sincronizarMetamapSolicitudFirma;
  global.ejecutarMetamapSolicitudFirma = ejecutarMetamapSolicitudFirma;
  global.vincularVidManualMetamapFirma = vincularVidManualMetamapFirma;
  global.cargarPerfilesValidacionEquipo = cargarPerfilesValidacionEquipo;
  global.guardarPerfilValidacionEquipo = guardarPerfilValidacionEquipo;
  global.aplicarPerfilEquipoFirmas = aplicarPerfilEquipoFirmas;
  global.eliminarPerfilEquipoFirmas = eliminarPerfilEquipoFirmas;
  global.cambiarTabFichaSolicitudModal = cambiarTabFichaSolicitudModal;
  global.zoomFichaPdfModal = zoomFichaPdfModal;
  global.revocarSolicitudFirma = revocarSolicitudFirma;
  global.abrirModalBajaSolicitudFirma = abrirModalBajaSolicitudFirma;
  global.enviarAFirmaDesdeFicha = enviarAFirmaDesdeFicha;
  global.abrirModalCertificadoPades = abrirModalCertificadoPades;
  global.abrirAsistenteRenaperMiEjemplar = abrirAsistenteRenaperMiEjemplar;
  global.guardarDecisionManualRenaperModal = guardarDecisionManualRenaperModal;
  global.cerrarVentanaRenaperMiEjemplar = cerrarVentanaRenaperMiEjemplar;
  global.abrirAsistenteRenaperPorId = abrirAsistenteRenaperPorId;
  global.abrirAsistenteRenaperDesdeFicha = abrirAsistenteRenaperDesdeFicha;
  global.onArchivoPdfPlantillaSeleccionado = onArchivoPdfPlantillaSeleccionado;
  global.onAgregarPdfsPlantillaSeleccionado = onAgregarPdfsPlantillaSeleccionado;
  global.moverPartePdfEditor = moverPartePdfEditor;
  global.quitarPartePdfEditor = quitarPartePdfEditor;
  global.reanalizarPdfConIaEditor = reanalizarPdfConIaEditor;
  global.cargarPlantillaEnEditor = cargarPlantillaEnEditor;
  global.duplicarPlantillaActualEditor = duplicarPlantillaActualEditor;
  global.eliminarPlantillaActualEditor = eliminarPlantillaActualEditor;
  global.cambiarPaginaEditor = cambiarPaginaEditor;
  global.setZoomEditorPdf = setZoomEditorPdf;
  global.zoomEditorPdf = zoomEditorPdf;
  global.ajustarZoomEditorPdf = ajustarZoomEditorPdf;
  global.toggleVistaLimpiaEditor = toggleVistaLimpiaEditor;
  global.toggleVistaEjemploEditor = toggleVistaEjemploEditor;
  global.actualizarEstiloTextoCampoEditor = actualizarEstiloTextoCampoEditor;
  global.ajustarFontSizeCampoEditor = ajustarFontSizeCampoEditor;
  global.aplicarEjemploAutoCampoEditor = aplicarEjemploAutoCampoEditor;
  global.toggleGrillaSnapEditor = toggleGrillaSnapEditor;
  global.activarModoClickAgregarCampo = activarModoClickAgregarCampo;
  global.deshacerCambioEditor = deshacerCambioEditor;
  global.renderInspectorCamposEditor = renderInspectorCamposEditor;
  global.seleccionarCampoEditor = seleccionarCampoEditor;
  global.actualizarPropCampoEditor = actualizarPropCampoEditor;
  global.actualizarOrigenCampoEditor = actualizarOrigenCampoEditor;
  global.vaciarValorCampoEditor = vaciarValorCampoEditor;
  global.convertirCampoSoloBorradorEditor = convertirCampoSoloBorradorEditor;
  global.duplicarCampoEditor = duplicarCampoEditor;
  global.eliminarCampoEditor = eliminarCampoEditor;
  global.alinearCampoEditor = alinearCampoEditor;
  global.limpiarEditorPlantillaPdf = limpiarEditorPlantillaPdf;
  global.guardarPlantillaDesdeEditor = guardarPlantillaDesdeEditor;
  global.probarEstampadoEditor = probarEstampadoEditor;
  global.exportarExpedienteCompletoZip = exportarExpedienteCompletoZip;
  function _fmtVidSec(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function syncLivenessVideoTime(vidId) {
    const v = document.getElementById(vidId);
    const rng = document.getElementById(`rng_${vidId}`);
    const lbl = document.getElementById(`lblTime_${vidId}`);
    if (!v) return;
    const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
    const cur = Number.isFinite(v.currentTime) ? v.currentTime : 0;
    if (rng && dur > 0) rng.value = String(Math.min(1000, Math.round((cur / dur) * 1000)));
    if (lbl) lbl.textContent = `${_fmtVidSec(cur)} / ${dur > 0 ? _fmtVidSec(dur) : '--:--'}`;
  }

  function syncLivenessVideoMeta(vidId) {
    syncLivenessVideoTime(vidId);
  }

  function onLivenessVideoEnded(vidId) {
    const btn = document.getElementById(`btnPlay_${vidId}`);
    if (btn) btn.textContent = '▶';
    syncLivenessVideoTime(vidId);
  }

  function toggleLivenessVideoPlay(vidId) {
    const v = document.getElementById(vidId);
    const btn = document.getElementById(`btnPlay_${vidId}`);
    if (!v) return;
    if (v.paused) {
      v.play().then(() => { if (btn) btn.textContent = '⏸'; }).catch(() => {});
    } else {
      v.pause();
      if (btn) btn.textContent = '▶';
    }
  }

  function seekLivenessVideo(vidId, rawVal) {
    const v = document.getElementById(vidId);
    if (!v || !Number.isFinite(v.duration) || v.duration <= 0) return;
    v.currentTime = (Number(rawVal || 0) / 1000) * v.duration;
    syncLivenessVideoTime(vidId);
  }

  function toggleLivenessVideoSpeed(vidId) {
    const v = document.getElementById(vidId);
    const btn = document.getElementById(`btnSpd_${vidId}`);
    if (!v) return;
    v.playbackRate = v.playbackRate === 1 ? 0.5 : 1;
    if (btn) btn.textContent = `${v.playbackRate}x`;
  }

  function toggleLivenessVideoMute(vidId) {
    const v = document.getElementById(vidId);
    const btn = document.getElementById(`btnMute_${vidId}`);
    if (!v) return;
    v.muted = !v.muted;
    if (btn) btn.textContent = v.muted ? '🔇' : '🔊';
  }

  function fullscreenLivenessVideo(wrapId) {
    const el = document.getElementById(wrapId);
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', (ev) => {
      const wrap = document.getElementById('wrapBuscadorExpFirma');
      const box = document.getElementById('listaSugerenciasExpFirma');
      if (wrap && box && box.style.display !== 'none' && !wrap.contains(ev.target)) {
        box.style.display = 'none';
      }
    });
  }

  async function validarEjemplarRenaperAuto(solId) {
    const info = global._ultimoPayloadRenaperModal || {};
    const id = String(solId || info.solicitudId || '').trim();
    const dniModal = String(info.dni || '').replace(/\D/g, '').trim();
    if (!id && !dniModal) {
      notify('No se identificó la solicitud o DNI para consulta automática.', 'warning');
      return;
    }
    const btn = document.getElementById('btnValidarRenaperWorkerAuto');
    const origText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Consultando worker...';
    }
    try {
      const res = id
        ? await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(id)}/validar-ejemplar-auto`, { method: 'POST' })
        : await apiFetchJson('/api/renaper/validar-ejemplar-auto', {
          method: 'POST',
          body: JSON.stringify({
            dni: dniModal,
            fecha_nacimiento: String(info.fecha_nacimiento || ''),
            sexo: String(info.sexo || ''),
            ejemplar_dni: info.ejemplar ? String(info.ejemplar).toUpperCase() : null,
            fecha_emision_dni: info.fecha_emision ? String(info.fecha_emision) : null,
          }),
        });
      if (res && res.ok) {
        const reg = res.validacion_ejemplar_manual || {};
        const inpEj = document.getElementById('inpRenaperCompEjemplar');
        const inpEm = document.getElementById('inpRenaperCompEmision');
        const inpObs = document.getElementById('inpRenaperCompObs');
        if (inpEj && reg.ejemplar_renaper) inpEj.value = reg.ejemplar_renaper;
        if (inpEm && reg.fecha_emision_renaper) inpEm.value = reg.fecha_emision_renaper;
        if (inpObs && reg.observaciones) inpObs.value = reg.observaciones;

        const box = document.getElementById('boxEstadoManualEjemplarModal');
        if (box) {
          box.style.display = 'block';
          box.style.background = reg.valido ? '#ecfdf5' : '#fef2f2';
          box.style.borderColor = reg.valido ? '#6ee7b7' : '#fca5a5';
          box.style.color = reg.valido ? '#065f46' : '#991b1b';
          box.textContent = `${reg.valido ? '✅ VÁLIDO (Worker RPA)' : '⛔ NO VÁLIDO (Worker RPA)'} · Ejemplar ${reg.ejemplar_renaper || '-'}`;
        }

        if (id) {
          const row = (state.solicitudesFirma || []).find((x) => String(x.id) === id);
          if (row) row.validacion_ejemplar_manual = reg;
        }
        if (info.origen === 'auditoria20' && global._auditoria20Estado) {
          if (!global._auditoria20Estado.dni) {
            global._auditoria20Estado.dni = { datos_extraidos: {}, validacion_determinista: {} };
          }
          global._auditoria20Estado.dni.validacion_ejemplar_manual = reg;
          if (typeof global.actualizarEstadoEjemplarManualAudit20 === 'function') {
            global.actualizarEstadoEjemplarManualAudit20(reg);
          }
          if (typeof global.ejecutarAuditoriaIntegralAudit20 === 'function') {
            global.ejecutarAuditoriaIntegralAudit20(true);
          }
        }

        if (global._ultimoPayloadRenaperModal && id && String(global._ultimoPayloadRenaperModal.solicitudId) === id) {
          global._ultimoPayloadRenaperModal.validacionManual = reg;
        }
        if (id) {
          renderBandejaFirmas();
          const modalFicha = document.getElementById('modalFichaSolicitudFirmaOverlay');
          if (modalFicha && modalFicha.style.display && modalFicha.style.display !== 'none') {
            abrirFichaSolicitudFirma(id);
          }
        }
        notify(`RENAPER validado automáticamente: ${reg.valido ? 'Válido' : 'No válido'}.`, reg.valido ? 'success' : 'warning');
        cerrarVentanaRenaperMiEjemplar();
      } else if (res && res.requires_human_captcha) {
        notify(res.motivo || 'El portal requiere validación CAPTCHA humana: completala en Chrome Split View.', 'warning');
      } else {
        notify((res && (res.detail || res.motivo)) || 'No se pudo completar la consulta automática.', 'error');
      }
    } catch (err) {
      notify('Error consultando Worker RPA RENAPER: ' + err.message, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText || '⚡ Validar Automático';
      }
    }
  }

  async function normalizarPdfPlantillaEditor() {
    if (!state.editor || !state.editor.pdfBase64) {
      notify('Cargá primero un PDF en el editor para normalizarlo.', 'warning');
      return;
    }
    const btn = document.getElementById('btnNormalizarPdfEditor');
    const origText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Normalizando...';
    }
    try {
      const res = await apiFetchJson('/api/firmas/plantillas/normalizar-pdf', {
        method: 'POST',
        body: JSON.stringify({
          pdfBase64: state.editor.pdfBase64,
          comprimir: true,
          aplicar_ocr: false,
        }),
      });
      if (!res || !res.ok || !res.pdfBase64) {
        throw new Error((res && res.detail) || 'Respuesta inválida del normalizador PDF.');
      }
      state.editor.pdfBase64 = res.pdfBase64;
      state.editor.pdfDoc = null;
      state.editor._loadedB64 = null;
      state.editor.pdfDirty = true;
      await cargarPdfEnCanvasEditor(res.pdfBase64, state.editor.currentPage || 1);
      const kbIn = Math.max(1, Math.round((Number(res.bytes_entrada) || 0) / 1024));
      const kbOut = Math.max(1, Math.round((Number(res.bytes_salida) || 0) / 1024));
      notify(`PDF normalizado (${res.engine || 'local'}): ${kbIn} KB → ${kbOut} KB.`, 'success');
    } catch (err) {
      notify('Error normalizando PDF: ' + err.message, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText || '🛠️ Normalizar PDF';
      }
    }
  }

  // ==================== REGENERACIÓN CONTROLADA CON NUEVO MODELO PDF ====================
  const _regenCtrlState = {
    solicitudId: '',
    nuevaPlantillaId: '',
    campos: [],
    valoresEditados: {},
  };

  function _recogerValoresEditadosRegen() {
    const out = {};
    document.querySelectorAll('#regenCamposTableContainer [data-regen-campo-id]').forEach((inp) => {
      const cid = inp.getAttribute('data-regen-campo-id');
      if (cid) out[cid] = String(inp.value || '');
    });
    _regenCtrlState.valoresEditados = out;
    return out;
  }

  async function _renderizarPdfEnContenedorRegen(b64, containerId, metaId) {
    const wrap = document.getElementById(containerId);
    const meta = document.getElementById(metaId);
    if (!wrap) return;
    if (!b64) {
      wrap.innerHTML = '<div style="padding:1.25rem;color:#64748b;font-size:0.78rem;text-align:center;">Sin documento PDF disponible.</div>';
      if (meta) meta.textContent = 'Sin PDF';
      return;
    }
    wrap.innerHTML = '<div style="padding:1rem;color:#475569;font-size:0.78rem;">Renderizando PDF...</div>';
    try {
      const pdfDoc = await cargarDocumentoPdfJs(base64ToUint8Array(b64));
      wrap.innerHTML = '';
      if (meta) meta.textContent = `${pdfDoc.numPages} pág(s)`;
      const maxPags = Math.min(pdfDoc.numPages || 1, 15);
      for (let i = 1; i <= maxPags; i++) {
        const page = await pdfDoc.getPage(i);
        const vp = page.getViewport({ scale: 1.05 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        canvas.style.cssText = 'max-width:100%;height:auto;background:#ffffff;border-radius:6px;box-shadow:0 3px 10px rgba(15,23,42,0.12);';
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
        wrap.appendChild(canvas);
      }
    } catch (err) {
      wrap.innerHTML = `<div style="padding:1rem;color:#b91c1c;font-size:0.76rem;">⚠️ No se pudo renderizar vista previa (${escHtml(err.message)}).</div>`;
    }
  }

  function renderCamposEditableRegen(campos) {
    const box = document.getElementById('regenCamposTableContainer');
    if (!box) return;
    const lista = Array.isArray(campos) ? campos : [];
    _regenCtrlState.campos = lista;
    if (!lista.length) {
      box.innerHTML = '<div style="padding:0.9rem;color:#64748b;font-size:0.78rem;text-align:center;">La plantilla destino no tiene campos de texto configurados.</div>';
      return;
    }
    box.innerHTML = `
      <table style="width:100%;border-collapse:collapse;font-size:0.77rem;">
        <thead style="background:#f8fafc;border-bottom:1px solid #e2e8f0;color:#475569;text-align:left;position:sticky;top:0;">
          <tr>
            <th style="padding:0.5rem 0.65rem;">Campo / Etiqueta</th>
            <th style="padding:0.5rem 0.65rem;">Origen Dato</th>
            <th style="padding:0.5rem 0.65rem;text-align:center;">Pág.</th>
            <th style="padding:0.5rem 0.65rem;">Valor que se completará (Editable)</th>
          </tr>
        </thead>
        <tbody>
          ${lista.map((c) => {
            const valShown = Object.prototype.hasOwnProperty.call(_regenCtrlState.valoresEditados, c.id)
              ? _regenCtrlState.valoresEditados[c.id]
              : (c.valor_actual || '');
            const inputHtml = c.es_editable
              ? `<input type="text" class="firmas-input firmas-input--sm" data-regen-campo-id="${escHtml(c.id)}" value="${escHtml(valShown)}" placeholder="Vacío / sin dato" style="height:31px;font-size:0.76rem;"/>`
              : `<span style="font-size:0.74rem;font-weight:700;color:#047857;">${escHtml(c.valor_actual || 'Preservado')}</span>`;
            return `
              <tr style="border-bottom:1px solid #f1f5f9;">
                <td style="padding:0.45rem 0.65rem;font-weight:700;color:#0f172a;">${escHtml(c.etiqueta || c.id)}</td>
                <td style="padding:0.45rem 0.65rem;"><code style="font-size:0.71rem;background:#f1f5f9;padding:2px 5px;border-radius:4px;">${escHtml(c.origen_campo || 'manual')}</code></td>
                <td style="padding:0.45rem 0.65rem;text-align:center;color:#64748b;">${escHtml(String(c.pagina || 1))}</td>
                <td style="padding:0.45rem 0.65rem;">${inputHtml}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;
  }

  function poblarSelectorPlantillasRegen(actualId) {
    const sel = document.getElementById('selRegenNuevaPlantilla');
    if (!sel) return;
    const plts = Array.isArray(state.plantillas) ? state.plantillas : [];
    const curVal = _regenCtrlState.nuevaPlantillaId || sel.value || actualId || '';
    if (!plts.length) {
      sel.innerHTML = '<option value="">-- Sin plantillas PDF cargadas --</option>';
      _regenCtrlState.nuevaPlantillaId = '';
      return;
    }
    sel.innerHTML = plts.map((p) => {
      const esAct = String(p.id) === String(actualId);
      const nom = String(p.nombre || 'Plantilla');
      const arch = p.archivo_nombre && String(p.archivo_nombre).trim() !== nom ? ` · ${p.archivo_nombre}` : '';
      const meta = ` (${p.categoria || 'GENERAL'} · ${p.paginas || 1} pág. · ${(p.campos_json || []).length} campos${arch})`;
      return `<option value="${escHtml(p.id)}">${escHtml(nom)}${escHtml(meta)}${esAct ? ' [Actual]' : ''}</option>`;
    }).join('');
    if (curVal && plts.some((p) => String(p.id) === String(curVal))) {
      sel.value = curVal;
    } else if (plts.length > 0) {
      sel.value = plts[0].id;
    }
    _regenCtrlState.nuevaPlantillaId = sel.value || '';
  }

  function renderListaRegenerarModelo() {
    const box = document.getElementById('regenListaSolicitudes');
    if (!box) return;
    const q = String(document.getElementById('inpFiltroRegenSolicitudes')?.value || '').trim().toLowerCase();
    const lista = (state.solicitudesFirma || []).filter((r) => {
      const est = String(r.estado || '').toUpperCase();
      if (!['FIRMADO', 'PARCIAL', 'PENDIENTE', 'ENVIADO'].includes(est)) return false;
      if (!q) return true;
      const hay = `${r.nombre_solicitante || ''} ${r.dni_solicitante || ''} ${r.expediente_id || ''} ${r.plantilla_nombre || ''} ${est}`.toLowerCase();
      return hay.includes(q);
    });

    if (!lista.length) {
      box.innerHTML = '<div style="padding:1rem;color:#64748b;font-size:0.78rem;text-align:center;">No se encontraron solicitudes/validaciones aptas para regenerar.</div>';
      return;
    }

    box.innerHTML = lista.slice(0, 80).map((r) => {
      const sid = String(r.id || '');
      const sel = sid === _regenCtrlState.solicitudId;
      const est = String(r.estado || 'PENDIENTE').toUpperCase();
      const estBg = est === 'FIRMADO' ? '#dcfce7' : (est === 'PARCIAL' ? '#fef3c7' : '#e0f2fe');
      const estCol = est === 'FIRMADO' ? '#166534' : (est === 'PARCIAL' ? '#92400e' : '#0369a1');
      return `
        <label style="display:flex;align-items:center;justify-content:space-between;gap:0.6rem;padding:0.55rem 0.75rem;border-bottom:1px solid #f1f5f9;cursor:pointer;background:${sel ? '#eff6ff' : '#ffffff'};">
          <span style="display:flex;align-items:center;gap:0.55rem;min-width:0;">
            <input type="radio" name="radRegenSol" value="${escHtml(sid)}" ${sel ? 'checked' : ''} onchange="window.seleccionarSolicitudRegenerar('${escHtml(sid)}')"/>
            <span style="min-width:0;">
              <strong style="font-size:0.79rem;color:#0f172a;">${escHtml(r.nombre_solicitante || 'Solicitante')}</strong>
              <span style="font-size:0.73rem;color:#475569;"> · DNI ${escHtml(r.dni_solicitante || '-')} · Exp. ${escHtml(r.expediente_id || '-')}</span>
              <div style="font-size:0.72rem;color:#64748b;">Modelo actual: <strong>${escHtml(r.plantilla_nombre || 'Sin plantilla')}</strong></div>
            </span>
          </span>
          <span style="padding:2px 8px;border-radius:999px;font-size:0.69rem;font-weight:800;background:${estBg};color:${estCol};white-space:nowrap;">${escHtml(est)}</span>
        </label>
      `;
    }).join('');
  }

  async function cargarPantallaRegenerarModelo(preselectId) {
    if (!esRolAdminFirmas()) {
      notify('Acceso restringido: solo usuarios con rol Admin pueden regenerar documentos con otro modelo.', 'warning');
      return;
    }
    if (!state.solicitudesFirma || !state.solicitudesFirma.length) {
      await cargarBandejaFirmas();
    }
    await cargarPlantillas();
    if (preselectId) {
      _regenCtrlState.solicitudId = String(preselectId);
      _regenCtrlState.valoresEditados = {};
      _regenCtrlState.nuevaPlantillaId = '';
    }
    poblarSelectorPlantillasRegen('');
    renderListaRegenerarModelo();
    if (_regenCtrlState.solicitudId) {
      await seleccionarSolicitudRegenerar(_regenCtrlState.solicitudId);
    }
  }

  async function seleccionarSolicitudRegenerar(solId) {
    const sid = String(solId || '').trim();
    if (!sid) return;
    _regenCtrlState.solicitudId = sid;
    _regenCtrlState.valoresEditados = {};
    const row = (state.solicitudesFirma || []).find((x) => String(x.id) === sid);
    const wrap = document.getElementById('regenWorkspaceWrap');
    if (wrap) wrap.style.display = 'block';
    const lblAct = document.getElementById('lblRegenModeloActual');
    if (lblAct) lblAct.value = row ? `${row.plantilla_nombre || 'Documento AMMER'} (${row.estado || ''})` : sid;
    _regenCtrlState.nuevaPlantillaId = row && row.plantilla_id ? String(row.plantilla_id) : '';
    poblarSelectorPlantillasRegen(row ? row.plantilla_id : '');
    renderListaRegenerarModelo();
    await cargarPreviewRegeneracionPdf(false);
  }

  async function cargarPreviewRegeneracionPdf(conCamposEditados) {
    const sid = _regenCtrlState.solicitudId;
    if (!sid) {
      notify('Seleccioná primero un expediente/solicitud de la lista.', 'warning');
      return;
    }
    const sel = document.getElementById('selRegenNuevaPlantilla');
    const nuevaPlantillaId = sel ? sel.value : _regenCtrlState.nuevaPlantillaId;
    _regenCtrlState.nuevaPlantillaId = nuevaPlantillaId || '';

    const valoresEditados = conCamposEditados ? _recogerValoresEditadosRegen() : _regenCtrlState.valoresEditados;
    const btn = document.getElementById(conCamposEditados ? 'btnRegenRefrescarPreview' : 'btnRegenPrevisualizar');
    const orig = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Generando vista previa...';
    }
    try {
      const res = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(sid)}/preview-regeneracion`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nueva_plantilla_id: nuevaPlantillaId || null,
          valores_editados: Object.keys(valoresEditados || {}).length ? valoresEditados : null,
        }),
      });
      if (!res || !res.ok) {
        throw new Error((res && res.detail) || 'Error previsualizando PDF');
      }
      renderCamposEditableRegen(res.campos_resueltos || []);
      await Promise.all([
        _renderizarPdfEnContenedorRegen(res.pdf_actual_base64, 'regenPreviewActualPages', 'lblRegenActualMeta'),
        _renderizarPdfEnContenedorRegen(res.pdf_nuevo_preview_base64, 'regenPreviewNuevoPages', 'lblRegenNuevoMeta'),
      ]);
    } catch (err) {
      notify('No se pudo previsualizar la regeneración: ' + err.message, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = orig;
      }
    }
  }

  async function confirmarRegeneracionControladaPdf() {
    if (!esRolAdminFirmas()) {
      notify('Acceso restringido: solo usuarios con rol Admin pueden confirmar esta regeneración.', 'warning');
      return;
    }
    const sid = _regenCtrlState.solicitudId;
    if (!sid) {
      notify('Seleccioná una solicitud primero.', 'warning');
      return;
    }
    const sel = document.getElementById('selRegenNuevaPlantilla');
    const nuevaPlantillaId = sel ? sel.value : _regenCtrlState.nuevaPlantillaId;
    const valoresEditados = _recogerValoresEditadosRegen();
    const actDrive = document.getElementById('chkRegenActualizarDrive')?.checked !== false;

    const btn = document.getElementById('btnConfirmarRegenModelo');
    const orig = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Regenerando PDF...';
    }
    try {
      const res = await apiFetchJson(`/api/firmas/solicitudes/${encodeURIComponent(sid)}/regenerar-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actualizar_drive: actDrive,
          nueva_plantilla_id: nuevaPlantillaId || null,
          valores_editados: Object.keys(valoresEditados || {}).length ? valoresEditados : null,
        }),
      });
      if (!res || !res.ok) {
        throw new Error((res && res.detail) || 'No se pudo regenerar el PDF');
      }
      notify(`✅ PDF regenerado correctamente (${res.plantilla_destino_nombre || 'Nuevo Modelo'}) conservando firma original.`, 'success');
      await cargarBandejaFirmas();
      await seleccionarSolicitudRegenerar(sid);
    } catch (err) {
      notify('Error regenerando PDF: ' + err.message, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = orig || '✅ Confirmar y Regenerar PDF (Conservando Firma Original)';
      }
    }
  }

  async function abrirPantallaRegenerarModelo(solId) {
    if (!esRolAdminFirmas()) {
      notify('Acceso restringido: solo usuarios con rol Admin pueden acceder a Regenerar con Nuevo Modelo.', 'warning');
      return;
    }
    const ov = document.getElementById('modalFichaSolicitudFirmaOverlay');
    if (ov) ov.style.display = 'none';
    cambiarTabFirmas('regenerar');
    await cargarPantallaRegenerarModelo(solId);
  }

  global.esAdminOAnalistaFirma = esAdminOAnalistaFirma;
  global.cargarIndiceFirmasPorExpediente = cargarIndiceFirmasPorExpediente;
  global.obtenerFirmaVinculadaAExpediente = obtenerFirmaVinculadaAExpediente;
  global.abrirValidacionFirmaExpediente = abrirValidacionFirmaExpediente;
  global.aplicarPresetValidacionFirmas = aplicarPresetValidacionFirmas;
  global.onToggleValidacionGenerador = onToggleValidacionGenerador;
  global.actualizarPreviewFraseVozGenerador = actualizarPreviewFraseVozGenerador;
  global.filtrarExpedientesGenerador = filtrarExpedientesGenerador;
  global.seleccionarExpedienteDesdeBusquedaFirma = seleccionarExpedienteDesdeBusquedaFirma;
  global.limpiarBusquedaExpedienteFirma = limpiarBusquedaExpedienteFirma;
  global.onKeyDownBuscarExpedienteFirma = onKeyDownBuscarExpedienteFirma;
  global.onExpedienteGenerarSeleccionado = onExpedienteGenerarSeleccionado;
  global.editarPlantillaSeleccionadaEnGenerador = editarPlantillaSeleccionadaEnGenerador;
  global.toggleAsignacionCampoGenerador = toggleAsignacionCampoGenerador;
  global.aplicarModoCamposGenerador = aplicarModoCamposGenerador;
  global.onReemplazarPdfPlantillaEditando = onReemplazarPdfPlantillaEditando;
  global.pasarEdicionANuevaPlantillaEditor = pasarEdicionANuevaPlantillaEditor;
  global.syncLivenessVideoMeta = syncLivenessVideoMeta;
  global.syncLivenessVideoTime = syncLivenessVideoTime;
  global.onLivenessVideoEnded = onLivenessVideoEnded;
  global.toggleLivenessVideoPlay = toggleLivenessVideoPlay;
  global.seekLivenessVideo = seekLivenessVideo;
  global.toggleLivenessVideoSpeed = toggleLivenessVideoSpeed;
  global.toggleLivenessVideoMute = toggleLivenessVideoMute;
  global.fullscreenLivenessVideo = fullscreenLivenessVideo;
  global.validarEjemplarRenaperAuto = validarEjemplarRenaperAuto;
  global.normalizarPdfPlantillaEditor = normalizarPdfPlantillaEditor;
  global.cargarPantallaRegenerarModelo = cargarPantallaRegenerarModelo;
  global.renderListaRegenerarModelo = renderListaRegenerarModelo;
  global.seleccionarSolicitudRegenerar = seleccionarSolicitudRegenerar;
  global.cargarPreviewRegeneracionPdf = cargarPreviewRegeneracionPdf;
  global.confirmarRegeneracionControladaPdf = confirmarRegeneracionControladaPdf;
  global.abrirPantallaRegenerarModelo = abrirPantallaRegenerarModelo;
  global.setCanalEntregaAnalistaFirma = setCanalEntregaAnalistaFirma;
  global.abrirEmailFirmante = abrirEmailFirmante;
  global.enviarEmailSolicitudBackend = enviarEmailSolicitudBackend;
  async function abrirFirmasAmmerConDniYMetamap(dni, presetId) {
    const dniClean = String(dni || '').replace(/\D+/g, '');
    if (typeof global.cambiarVistaPrincipal === 'function') {
      global.cambiarVistaPrincipal('firmas');
    }
    try {
      cambiarTabFirmas('generar');
    } catch (_) {}
    setTimeout(() => {
      try {
        aplicarPresetValidacionFirmas(presetId || 'legajo_metamap_sdk');
        if (dniClean) {
          if (Array.isArray(state.firmantesGenerar) && state.firmantesGenerar.length > 0) {
            state.firmantesGenerar[0].dni = dniClean;
            renderFirmantesGenerar();
          }
          const inpExp = document.getElementById('inpBuscarExpedienteFirma');
          if (inpExp) {
            inpExp.value = dniClean;
            filtrarExpedientesGenerador(dniClean, false);
          }
        }
      } catch (_) {}
    }, 220);
  }

  global.abrirFirmasAmmerConDniYMetamap = abrirFirmasAmmerConDniYMetamap;
  global.cargarEstadoEmailFirmas = cargarEstadoEmailFirmas;
  global.probarEnvioEmailSmtpFirma = probarEnvioEmailSmtpFirma;
})(window);
