/* ============================================================================
 * js/dashboardInicio.js
 * Mutual Modelo — Inicio · Centro de Mando, Avatares Inkfolk y Guía Contextual
 * Patrones inspirados en Mandate (cola human-in-the-loop), Relay (acciones
 * rápidas por rol), Vela (avatares y drawer) y regla 3–5–1 de DESIGN.md.
 * ============================================================================ */
(function (global) {
  'use strict';

  const AVATAR_PALETTES = [
    { bg: '#e6eff8', fg: '#0f2744', accent: '#135596' },
    { bg: '#e6f4ee', fg: '#064e3b', accent: '#047857' },
    { bg: '#f6efe0', fg: '#713f12', accent: '#9a6b2f' },
    { bg: '#eceae4', fg: '#2c2a29', accent: '#524e4a' },
    { bg: '#e5f2f1', fg: '#134e4a', accent: '#0f766e' },
    { bg: '#f7e9ea', fg: '#7f1d1d', accent: '#991b1b' },
  ];

  function _ico(name, size) {
    if (typeof global.uiIcon === 'function') return global.uiIcon(name, { size: size || 15 });
    return '';
  }

  function _esc(v) {
    if (typeof global.sanitizeHTML === 'function') return global.sanitizeHTML(String(v ?? ''));
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function _hashStr(str) {
    const s = String(str || 'Mutual Modelo');
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function _iniciales(nombre) {
    const parts = String(nombre || 'M')
      .trim()
      .replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    if (!parts.length) return 'M';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  /**
   * Genera un avatar SVG liviano y determinístico por nombre (estilo Inkfolk)
   * sin dependencias externas ni solicitudes de red.
   */
  function renderAvatarInkfolkSvg(nombre, size) {
    const px = Math.max(24, Number(size) || 36);
    const h = _hashStr(nombre);
    const pal = AVATAR_PALETTES[h % AVATAR_PALETTES.length];
    const variant = h % 3;
    const ini = _esc(_iniciales(nombre));
    const decor =
      variant === 0
        ? `<circle cx="32" cy="8" r="9" fill="${pal.accent}" opacity="0.22"/><circle cx="7" cy="34" r="7" fill="${pal.accent}" opacity="0.16"/>`
        : variant === 1
          ? `<path d="M0 30 Q20 20 40 32 L40 40 L0 40 Z" fill="${pal.accent}" opacity="0.2"/>`
          : `<rect x="25" y="-4" width="18" height="18" rx="5" transform="rotate(18 34 5)" fill="${pal.accent}" opacity="0.2"/>`;

    return (
      `<svg class="inkfolk-avatar-svg" width="${px}" height="${px}" viewBox="0 0 40 40" role="img" aria-label="Avatar de ${_esc(nombre || 'Usuario')}" style="border-radius:50%;flex-shrink:0;display:block;">` +
      `<rect width="40" height="40" rx="20" fill="${pal.bg}"/>` +
      decor +
      `<text x="20" y="21.5" text-anchor="middle" dominant-baseline="central" fill="${pal.fg}" font-family="'Plus Jakarta Sans',system-ui,sans-serif" font-size="14" font-weight="800" letter-spacing="-0.02em">${ini}</text>` +
      `</svg>`
    );
  }
  global.renderAvatarInkfolkSvg = renderAvatarInkfolkSvg;

  /* --------------------------------------------------------------------------
   * GUÍA RÁPIDA CONTEXTUAL POR VISTA (Acompañamiento al usuario)
   * -------------------------------------------------------------------------- */
  const GUIAS_POR_VISTA = {
    'view-inicio': {
      titulo: 'Inicio · Centro de Mando',
      objetivo: 'Tu punto de partida diario: concentra en una sola pantalla lo que requiere atención hoy y el estado de las integraciones.',
      pasos: [
        'Revisá la cola «Esperando tu acción» y hacé clic en el botón directo de cada fila para resolver sin buscar entre menús.',
        'Usá los accesos rápidos superiores para iniciar una simulación, cargar una gestión o ir al padrón de asociados.',
        'Controlá el estado del Agente Silencioso Sidecreer y del Bot de WhatsApp desde la tarjeta de Integraciones.'
      ],
      tip: 'Si sos Admin podés pulsar Ctrl+K en cualquier momento para saltar a cualquier vista o buscar un expediente por DNI.'
    },
    'view-simulador': {
      titulo: 'Simulador Oficial de Ayudas Económicas',
      objetivo: 'Calculá planes y cuotas oficiales (FEDEM, Sidecreer y Municipales) cumpliendo las reglas vigentes de Mutual Modelo.',
      pasos: [
        'Elegí la línea de ayuda económica y definí si calculás por monto deseado o por cuota objetivo.',
        'Ajustá el monto con el deslizador o escribí el importe exacto y seleccioná el plan de la tabla de 3 columnas.',
        'Presioná «+ Nueva Solicitud» para precargar el expediente con los datos simulados o copiá el resumen para WhatsApp.'
      ],
      tip: 'En línea Tarjeta Sidecreer podés consultar el disponible directamente desde la tarjeta antes de simular.'
    },
    'view-mutual-propias': {
      titulo: 'Mis Gestiones (Sede Social)',
      objetivo: 'Seguimiento de expedientes originados por Sede Social y control ágil de legajos.',
      pasos: [
        'Alterná entre Tabla, Kanban o Calendario según cómo prefieras organizar tu día.',
        'Hacé clic en el menú ⋮ → «Vista Rápida (Drawer)» para revisar datos y copiar el DNI sin perder tu lugar en la tabla.',
        'Usá «Ver Ficha» cuando necesites editar documentación, cargar recibos o enviar a firma electrónica.'
      ],
      tip: 'Podés guardar tus filtros frecuentes como chips en la barra de vistas guardadas.'
    },
    'view-mutual': {
      titulo: 'Red Comercial & Auditoría',
      objetivo: 'Revisión, control documental y dictamen de expedientes originados por comercializadores externos.',
      pasos: [
        'Filtrá por estado «Pendiente» u «Observado» para priorizar los casos que requieren devolución.',
        'Usá «Vista Rápida (Drawer)» desde el menú ⋮ para una inspección veloz antes de abrir la ficha completa.',
        'Al aprobar u observar un expediente, dejá siempre una observación clara para guiar al comercializador.'
      ],
      tip: 'Los archivos subidos a Google Drive se normalizan automáticamente en MAYÚSCULAS según reglamentación interna.'
    },
    'view-comercializador': {
      titulo: 'Mis Gestiones (Comercializador)',
      objetivo: 'Cargá nuevas solicitudes y hacé el seguimiento en tiempo real del estado de tus trámites.',
      pasos: [
        'Simulá primero la ayuda económica y presioná «+ Nueva Solicitud» para evitar errores de carga.',
        'Subí la documentación completa arrastrando los archivos en la zona de carga.',
        'Revisá las solicitudes en estado «Observado» para subsanar rápido cualquier faltante.'
      ],
      tip: 'Ante dudas sobre políticas por organismo, abrí el Centro de Ayuda desde el menú ⚙️ Herramientas.'
    },
    'view-ficha-asociado': {
      titulo: 'Fichas y Validaciones · Padrón 360°',
      objetivo: 'Consultá el historial completo de cada asociado, su documentación, validaciones y vínculo Sidecreer.',
      pasos: [
        'Escribí DNI, CUIL o apellido en el buscador superior y elegí al asociado desde las sugerencias.',
        'Navegá por las pestañas superiores para pasar de Ficha 360° a Auditoría IA o Firmas AMMER sin cambiar de dominio.',
        'Mantené actualizados los datos de contacto para que funcionen correctamente el PIN por WhatsApp y la App.'
      ],
      tip: 'Todo cambio crítico solicita confirmación en 2 pasos para evitar modificaciones accidentales.'
    },
    'vistaAuditoriaIA': {
      titulo: 'Auditoría IA Documental y Crediticia',
      objetivo: 'Validá recibos de sueldo, DNI, domicilios, Caja JPER y Boletín Oficial asistido por IA.',
      pasos: [
        'Seleccioná la pestaña del documento a auditar (Recibo, DNI, Domicilio, Caja, Boletín o Integral).',
        'Cargá el archivo o PDF y esperá el dictamen estructurado con alertas semánticas.',
        'Guardá el resultado en la ficha del asociado para dejar trazabilidad.'
      ],
      tip: 'Los detalles técnicos forenses están visibles exclusivamente para el rol Admin.'
    },
    'vistaFirmasAMMER': {
      titulo: 'Firmas AMMER · Legajos y eKYC',
      objetivo: 'Generá solicitudes de firma electrónica con validación de identidad, sello SHA-256 y descarga de legajo ZIP.',
      pasos: [
        'En «Generar» elegí la plantilla PDF y completá o importá los datos del firmante.',
        'Seguí el avance en «Bandeja» (Pendiente → En curso → Firmado) y reenviá el enlace por WhatsApp si hace falta.',
        'Una vez firmado, validá y descargá el certificado y legajo completo.'
      ],
      tip: 'Nunca presiones dos veces el botón de envío: el sistema bloquea duplicados mientras procesa.'
    },
    'view-mutual-pay': {
      titulo: 'Mutual Modelo APP · Backoffice',
      objetivo: 'Administrá la app de asociados y comercios: pendientes, ventas QR, reservas, cupos y tesorería.',
      pasos: [
        'Entrá por «Resumen Operativo» o «Pendientes» para atender solicitudes de alta, aumentos o KYC.',
        'Usá la barra de filtros rápidos y abrí los filtros avanzados solo cuando necesites cruces específicos.',
        'Para liquidaciones o cambios de configuración QR (Admin), revisá siempre la confirmación antes de aplicar.'
      ],
      tip: 'Podés saltar directo a Evaluaciones CUAD, FEDEM o SIDECREER desde el menú lateral izquierdo.'
    },
    'view-puntos-mutual': {
      titulo: 'Puntos Mutual Modelo (Panel Exclusivo)',
      objetivo: 'Definí de forma centralizada las tasas por origen (QR, Ayudas Económicas y Mostrador), el catálogo de productos/servicios/beneficios y la activación manual de puntos.',
      pasos: [
        'En «Reglas y Tasas» configurá cuántos pesos equivalen a 1 punto y habilitá comercios adheridos o multiplicadores.',
        'En «Catálogo de Canjes» cargá productos, servicios mutuales, vouchers o cortesías con foto y lugar de retiro (Sede Social o Comercio).',
        'En «Enviar / Activar Puntos» acreditá puntos o cortesías Raspa y Gana a DNIs específicos con motivo trazable y aviso Push.'
      ],
      tip: 'Los comercios adheridos nunca pueden alterar tasas ni catálogo; solo operan el mostrador y entregan canjes.'
    },
    'evaluaciones_cuad': {
      titulo: 'Evaluaciones CUAD (Municipalidad de Paraná)',
      objetivo: 'Consultá disponibles puntuales o por lote CSV y gestioná altas municipales.',
      pasos: [
        'Elegí consulta puntual o carga masiva por archivo CSV.',
        'Usá la barra de resumen superior para filtrar rápido los casos con disponible aprobado.',
        'Exportá o avanzá a solicitud desde las acciones de cada fila.'
      ],
      tip: 'Los filtros secundarios se encuentran en el acordeón colapsable para mantener la tabla despejada.'
    },
    'evaluaciones_fedem': {
      titulo: 'Evaluaciones FEDEM',
      objetivo: 'Controlá disponibles provinciales, lotes masivos y seguimiento de operaciones FEDEM.',
      pasos: [
        'Cargá o actualizá el lote y revisá los indicadores principales arriba de la tabla.',
        'Priorizá los registros con estado favorable desde los filtros rápidos.',
        'Registrá comentarios operativos en cada caso para coordinar con tesorería.'
      ],
      tip: 'Recordá verificar la fecha de corte vigente antes de cerrar un lote mensual.'
    },
    'evaluaciones_sidecreer': {
      titulo: 'Evaluaciones SIDECREER & Agente Silencioso',
      objetivo: 'Consultá disponibles de Tarjeta Sidecreer, conciliá operaciones y coordiná el Agente Silencioso en las PCs de oficina.',
      pasos: [
        'Verificá arriba si hay al menos un «Agente Silencioso» conectado en verde para sincronizaciones automáticas en segundo plano.',
        'Usá modo Sandbox para pruebas y cambiá a Modo Real solo cuando vayas a operar sobre registros productivos.',
        'Descargá el instalador del Agente Silencioso en 1 o más PCs Windows de oficina para tener redundancia.'
      ],
      tip: 'Si una PC de la oficina se apaga, otro Agente Silencioso instalado en otra PC toma el relevo automáticamente.'
    },
    'vistaAnalisisCarteras': {
      titulo: 'Análisis de Carteras',
      objetivo: 'Auditá padrones y cruces masivos de cartera para detectar oportunidades o desvíos.',
      pasos: [
        'Abrí el acordeón de carga para importar un nuevo padrón o archivo.',
        'Revisá el resumen de métricas y descargá los resultados procesados.',
        'Consultá el historial de auditorías previas en la tabla inferior.'
      ],
      tip: 'Mantené el acordeón de carga cerrado mientras analizás los resultados para aprovechar mejor la pantalla.'
    },
    'view-whatsapp-bot': {
      titulo: 'Whatsapp Bot (Admin)',
      objetivo: 'Monitoreá líneas conectadas, conversaciones asistidas, pipeline y métricas del bot institucional.',
      pasos: [
        'Controlá en la pestaña «Líneas» que las sesiones QR estén activas y sincronizadas.',
        'Supervisá el flujo de consultas desde «Mensajería» y «Pipeline».',
        'Ajustá reglas del agente con precaución y verificá las métricas de respuesta.'
      ],
      tip: 'El punto de color en el menú lateral te avisa el estado de conexión sin tener que entrar a esta vista.'
    },
    'view-historial-teleprom': {
      titulo: 'Historial Teleprom (WhatsApp)',
      objetivo: 'Consultá el archivo histórico de conversaciones WhatsApp de MutualModelo2 para auditoría o seguimiento.',
      pasos: [
        'Buscá por teléfono, nombre o palabra clave en la columna izquierda.',
        'Seleccioná una conversación para leer el hilo cronológico completo.',
        'Usá las palabras resaltadas para ubicar rápido acuerdos o comprobantes.'
      ],
      tip: 'Esta vista es de solo consulta histórica; para mensajería activa usá Whatsapp Bot.'
    }
  };

  function detectarClaveVistaActual_() {
    const active = document.querySelector('.app-view.active');
    const id = active ? active.id : 'view-inicio';
    if (id === 'view-evaluaciones-cuad') return 'evaluaciones_cuad';
    if (id === 'view-evaluaciones-fedem') return 'evaluaciones_fedem';
    if (id === 'view-evaluaciones-sidecreer') return 'evaluaciones_sidecreer';
    if (id === 'view-mutual-pay') {
      const sub = (global._mpMvpActiveSubtab || '');
      if (sub === 'evaluaciones_cuad' || sub === 'evaluaciones_fedem' || sub === 'evaluaciones_sidecreer') {
        return sub;
      }
    }
    return id;
  }

  function abrirGuiaRapidaContextual(claveForzada) {
    const key = claveForzada || detectarClaveVistaActual_();
    const info = GUIAS_POR_VISTA[key] || GUIAS_POR_VISTA['view-inicio'];

    let modal = document.getElementById('ammerQuickGuideModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ammerQuickGuideModal';
      modal.className = 'cmd-k-backdrop';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'ammerQuickGuideTitle');
      modal.addEventListener('click', (ev) => {
        if (ev.target === modal) modal.classList.remove('is-open');
      });
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="cmd-k-modal quick-guide-modal" style="max-width:520px;padding:1.25rem 1.35rem;">
        <div class="quick-guide-head">
          <div>
            <span class="quick-guide-kicker">Guía rápida de esta pantalla</span>
            <h2 id="ammerQuickGuideTitle" class="quick-guide-title">${_esc(info.titulo)}</h2>
          </div>
          <button type="button" class="btn-outline quick-guide-close" aria-label="Cerrar guía rápida" onclick="document.getElementById('ammerQuickGuideModal').classList.remove('is-open')">×</button>
        </div>
        <p class="quick-guide-desc">${_esc(info.objetivo)}</p>
        <ol class="quick-guide-steps">
          ${info.pasos.map((p, idx) => `
            <li>
              <span class="quick-guide-step-num">${idx + 1}</span>
              <span>${_esc(p)}</span>
            </li>
          `).join('')}
        </ol>
        <div class="quick-guide-tip">
          <span aria-hidden="true"></span>
          <span>${_esc(info.tip)}</span>
        </div>
        <div class="quick-guide-footer">
          <button type="button" class="btn-outline" onclick="document.getElementById('ammerQuickGuideModal').classList.remove('is-open'); if(typeof abrirModalFaqWiki==='function') abrirModalFaqWiki();">Abrir Centro de Ayuda completo</button>
          <button type="button" class="btn-action-primary" onclick="document.getElementById('ammerQuickGuideModal').classList.remove('is-open')">Entendido</button>
        </div>
      </div>
    `;
    modal.classList.add('is-open');
  }
  global.abrirGuiaRapidaContextual = abrirGuiaRapidaContextual;

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      const m = document.getElementById('ammerQuickGuideModal');
      if (m && m.classList.contains('is-open')) m.classList.remove('is-open');
    }
  });

  /* --------------------------------------------------------------------------
   * INICIO · CENTRO DE MANDO (#view-inicio)
   * -------------------------------------------------------------------------- */
  const _homeState = {
    loadingIntegrations: false,
    agentesSidecreer: null,
    appPendientes: null,
    waConectado: null,
    lastFetchTs: 0,
    checklistOculto: false,
  };

  try {
    _homeState.checklistOculto = localStorage.getItem('AMMER_HOME_GUIDE_DISMISSED') === '1';
  } catch (_) {}

  function _saludoHorario() {
    const h = new Date().getHours();
    if (h >= 6 && h < 12) return 'Buen día';
    if (h >= 12 && h < 20) return 'Buenas tardes';
    return 'Buenas noches';
  }

  function _fechaLargaEs() {
    try {
      const fmt = new Intl.DateTimeFormat('es-AR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }).format(new Date());
      return fmt.charAt(0).toUpperCase() + fmt.slice(1);
    } catch (_) {
      return 'Jornada operativa';
    }
  }

  function _getApiBase() {
    if (typeof global.AMMER_AUDITOR_API_BASE === 'string' && global.AMMER_AUDITOR_API_BASE) {
      return global.AMMER_AUDITOR_API_BASE.replace(/\/+$/, '');
    }
    return 'https://ammer-auditor-api.onrender.com';
  }

  function _getHeadersApi() {
    if (typeof global.getAuthHeaders === 'function') {
      return Object.assign({}, global.getAuthHeaders());
    }
    const h = {};
    try {
      const tk =
        (typeof sessionStorage !== 'undefined' && (sessionStorage.getItem('AMMER_API_TOKEN') || sessionStorage.getItem('ammer_session_token'))) ||
        (typeof localStorage !== 'undefined' && (localStorage.getItem('AMMER_API_TOKEN') || localStorage.getItem('ammer_session_token'))) ||
        '';
      if (tk) h.Authorization = 'Bearer ' + tk;
    } catch (_) {}
    return h;
  }

  function _recopilarMetricasLocales(sess) {
    const todas = typeof global.getStoredSolicitudes === 'function' ? global.getStoredSolicitudes() : [];
    const normEstado = (s) =>
      typeof global.normalizarEstadoCanonico_ === 'function'
        ? global.normalizarEstadoCanonico_(s && s.estado)
        : String((s && s.estado) || 'Pendiente');

    const propiasYRed = Array.isArray(todas) ? todas : [];
    const pendientesCrm = propiasYRed.filter((s) => {
      const e = normEstado(s).toLowerCase();
      return e === 'pendiente' || e === 'observado' || e.includes('análisis') || e.includes('analisis');
    });
    const observadas = propiasYRed.filter((s) => normEstado(s).toLowerCase() === 'observado');
    const aprobadas = propiasYRed.filter((s) => {
      const e = normEstado(s).toLowerCase();
      return e === 'aprobado' || e === 'liquidado';
    });

    const appBadgeEl = document.getElementById('navMutualPayPendingBadge');
    const appBadgeVal = appBadgeEl && appBadgeEl.style.display !== 'none' ? Number(appBadgeEl.textContent) || 0 : 0;
    const appPendientesCount = _homeState.appPendientes !== null ? _homeState.appPendientes : appBadgeVal;

    const extVer = String(
      (document.documentElement && document.documentElement.dataset && document.documentElement.dataset.ammerSplitExt) || ''
    ).trim();

    const cola = [];
    if (appPendientesCount > 0) {
      cola.push({
        id: 'app-pendientes',
        tag: 'Mutual APP',
        badgeCls: 'badge-Observado',
        titulo: `${appPendientesCount} solicitud${appPendientesCount > 1 ? 'es' : ''} pendiente${appPendientesCount > 1 ? 's' : ''} en Mutual Modelo APP`,
        meta: 'Requiere revisión de alta, cupo o validación KYC',
        ctaLabel: 'Atender',
        ctaOnclick: "cambiarVistaPrincipal('mutual-pay'); setTimeout(function(){ if(window.cambiarSubtabMpMvp) window.cambiarSubtabMpMvp('solicitudes'); }, 350);",
      });
    }

    // Priorizar observados y pendientes del CRM (máx. 5)
    const ordenadas = [...pendientesCrm].sort((a, b) => {
      const ea = normEstado(a).toLowerCase() === 'observado' ? 0 : 1;
      const eb = normEstado(b).toLowerCase() === 'observado' ? 0 : 1;
      if (ea !== eb) return ea - eb;
      return String(b.fecha || b.created_at || '').localeCompare(String(a.fecha || a.created_at || ''));
    });

    ordenadas.slice(0, 5).forEach((s) => {
      const sol = s.solicitante || {};
      const pr = s.prestamo || {};
      const est = normEstado(s);
      const montoTxt = typeof global.formatMoney === 'function' ? global.formatMoney(pr.monto || 0) : '';
      const idEsc = _esc(String(s.id || '')).replace(/'/g, "\\'");
      cola.push({
        id: 'crm-' + s.id,
        tag: est,
        badgeCls: 'badge-' + est.replace(/\s/g, ''),
        titulo: `${sol.nombre || 'Asociado'} · DNI ${sol.dni || '—'}`,
        meta: `${pr.lineaNombre || 'Ayuda Económica'}${montoTxt ? ' · ' + montoTxt : ''} · ${s.nombre_organizacion || 'Sede Social'}`,
        ctaLabel: 'Revisar',
        ctaOnclick: `abrirDrawerResumenCrm('${idEsc}')`,
      });
    });

    const totalAccion = pendientesCrm.length + appPendientesCount;
    return {
      totalExpedientes: propiasYRed.length,
      pendientesCrm: pendientesCrm.length,
      observadas: observadas.length,
      aprobadas: aprobadas.length,
      appPendientesCount,
      totalAccion,
      extVer,
      cola: cola.slice(0, 6),
    };
  }

  async function _cargarEstadoIntegraciones(sess, force) {
    const now = Date.now();
    if (!force && now - _homeState.lastFetchTs < 45000) return;
    const rol = String((sess && sess.rol) || '').trim().toLowerCase();
    const puedeVerAdminAnalista = rol === 'admin' || rol === 'administrador' || rol === 'analista';
    if (!puedeVerAdminAnalista) return;

    const headers = _getHeadersApi();
    if (!headers.Authorization) return;

    _homeState.loadingIntegrations = true;
    _homeState.lastFetchTs = now;
    const base = _getApiBase();

    try {
      const reqs = [
        fetch(base + '/api/sidecreer/agentes', { headers })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ];
      if (rol === 'admin' || rol === 'administrador') {
        reqs.push(
          fetch(base + '/api/admin/whatsapp/panel', { headers })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        );
      }
      const [agRes, waRes] = await Promise.all(reqs);
      if (agRes && Array.isArray(agRes.agentes)) {
        const online = agRes.agentes.filter((a) => a && a.online).length;
        _homeState.agentesSidecreer = { total: agRes.agentes.length, online };
      }
      if (waRes) {
        const list = Array.isArray(waRes.sesiones)
          ? waRes.sesiones
          : (Array.isArray(waRes.sessions) ? waRes.sessions : (Array.isArray(waRes.lineas) ? waRes.lineas : []));
        const activas = list.filter((x) => {
          const st = String((x && (x.status || x.estado)) || '').toLowerCase();
          return st === 'ready' || st === 'connected' || st === 'open' || st === 'conectado' || st === 'activa';
        }).length;
        _homeState.waConectado = { total: list.length, activas };
      }
    } catch (_) {
      // Silencioso: no bloquear el dashboard si una API tarda
    } finally {
      _homeState.loadingIntegrations = false;
      renderDashboardInicio();
    }
  }

  function renderDashboardInicio() {
    const root = document.getElementById('inicioDashboardRoot');
    if (!root) return;
    const sess = typeof global.getSession === 'function' ? global.getSession() : null;
    if (!sess) return;

    const rolRaw = String(sess.rol || '').trim();
    const rolLow = rolRaw.toLowerCase();
    const esAdmin = rolLow.includes('admin');
    const esAnalista = rolLow === 'analista';
    const puedePadron = typeof global.tieneAccesoPadronFichas === 'function' ? global.tieneAccesoPadronFichas(sess) : (esAdmin || esAnalista);
    const puedeApp = esAdmin || esAnalista;
    const primerNombre = String(sess.nombre || 'Usuario').trim().split(/\s+/)[0];
    const m = _recopilarMetricasLocales(sess);

    // Estado de integraciones (KPI #3)
    let intValue = 'Operativo';
    let intSub = 'Extensión y servicios listos';
    let intTone = 'ok';
    if (puedeApp && _homeState.agentesSidecreer) {
      const ag = _homeState.agentesSidecreer;
      if (ag.online > 0) {
        intValue = `${ag.online}/${ag.total} Online`;
        intSub = 'Agente Silencioso Sidecreer activo';
        intTone = 'ok';
      } else if (ag.total > 0) {
        intValue = `0/${ag.total} Offline`;
        intSub = 'Agente Sidecreer desconectado';
        intTone = 'warn';
      } else {
        intValue = 'Sin agente';
        intSub = 'Instalá el Agente Silencioso en 1 PC';
        intTone = 'neutral';
      }
    } else if (_homeState.loadingIntegrations) {
      intValue = 'Verificando…';
      intSub = 'Consultando estado de servicios';
      intTone = 'neutral';
    } else if (m.extVer) {
      intValue = 'Ext. v' + m.extVer;
      intSub = 'Extensión Chrome conectada';
      intTone = 'ok';
    }

    // Acciones rápidas por rol (máx. 4 chips estilo Relay/Dialtone)
    const quickChips = [
      { icon: _ico('calculator', 15), label: 'Simular Ayuda', onclick: "cambiarPestana('view-simulador')", primary: true },
      { icon: _ico('file', 15), label: 'Mis Gestiones', onclick: "cambiarPestana('view-mutual-propias')" },
    ];
    if (puedePadron) {
      quickChips.push({ icon: _ico('pen', 15), label: 'Bandeja de Firmas', onclick: "cambiarSubVistaFichasValidaciones('firmas')" });
      quickChips.push({ icon: _ico('user', 15), label: 'Ficha 360°', onclick: "cambiarVistaPrincipal('ficha-asociado')" });
    } else if (puedeApp) {
      quickChips.push({ icon: _ico('wallet', 15), label: 'Evaluaciones Sidecreer', onclick: "cambiarVistaPrincipal('evaluaciones-sidecreer')" });
    } else {
      quickChips.push({ icon: _ico('upload', 15), label: '3en1 Drive', onclick: 'abrir3en1Drive()' });
    }

    // Accesos rápidos diarios (catálogo completo de herramientas y sub-vistas por rol)
    const accesosDiariosAll = [
      { id: 'simulador', icon: _ico('calculator', 16), label: 'Simulador', desc: 'Cotizar ayuda económica', onclick: "cambiarPestana('view-simulador')" },
      { id: 'mis_gestiones', icon: _ico('file', 16), label: 'Mis Gestiones', desc: 'Seguimiento de trámites', onclick: "cambiarPestana('view-mutual-propias')" },
      { id: 'nueva_solicitud', icon: _ico('plus', 16), label: 'Nueva Solicitud', desc: 'Cargar ayuda económica', onclick: "cambiarPestana('view-simulador');setTimeout(()=>{if(typeof abrirNuevaSolicitudDesdeSimulador==='function')abrirNuevaSolicitudDesdeSimulador();},180);", defaultHidden: true },
    ];
    if (rolLow !== 'comercializador') {
      accesosDiariosAll.push({ id: 'red_comercial', icon: _ico('users', 16), label: 'Red Comercial', desc: 'Tablero y auditoría', onclick: "cambiarPestana('view-mutual')" });
      accesosDiariosAll.push({ id: 'calendario_gestiones', icon: _ico('calendar', 16), label: 'Calendario', desc: 'Agenda de gestiones', onclick: "cambiarPestana('view-mutual-propias');setTimeout(()=>{if(typeof cambiarVistaTablero==='function')cambiarVistaTablero('propias','calendario');},200);", defaultHidden: true });
    }
    if (puedePadron) {
      accesosDiariosAll.push({ id: 'bandeja_firmas', icon: _ico('pen', 16), label: 'Bandeja de Firmas', desc: 'Firmas AMMER y evidencia', onclick: "cambiarSubVistaFichasValidaciones('firmas')" });
      accesosDiariosAll.push({ id: 'generar_firma', icon: _ico('send', 16), label: 'Generar Firma', desc: 'Crear y enviar enlace PDF', onclick: "cambiarSubVistaFichasValidaciones('firmas');setTimeout(()=>{if(typeof window.cambiarTabFirmas==='function')window.cambiarTabFirmas('generar');},260);", defaultHidden: true });
      accesosDiariosAll.push({ id: 'editor_plantillas_pdf', icon: _ico('file', 16), label: 'Editor Plantillas PDF', desc: 'Diseñar modelos de firma', onclick: "cambiarSubVistaFichasValidaciones('firmas');setTimeout(()=>{if(typeof window.cambiarTabFirmas==='function')window.cambiarTabFirmas('editor');},260);", defaultHidden: true });
      accesosDiariosAll.push({ id: 'firmas_eliminadas', icon: _ico('trash', 16), label: 'Firmas Eliminadas', desc: 'Cancelados e historial', onclick: "cambiarSubVistaFichasValidaciones('firmas');setTimeout(()=>{if(typeof window.cambiarTabFirmas==='function')window.cambiarTabFirmas('eliminados');},260);", defaultHidden: true });
      accesosDiariosAll.push({ id: 'asociados_360', icon: _ico('user', 16), label: 'Asociados 360°', desc: 'Ficha unificada por DNI', onclick: "cambiarVistaPrincipal('ficha-asociado')" });
      accesosDiariosAll.push({ id: 'nuevo_asociado', icon: _ico('user', 16), label: 'Nuevo Asociado', desc: 'Alta en padrón general', onclick: "cambiarVistaPrincipal('ficha-asociado');setTimeout(()=>{if(typeof abrirModalAltaAsociado==='function')abrirModalAltaAsociado();},220);", defaultHidden: true });
      accesosDiariosAll.push({ id: 'auditoria_ia', icon: _ico('shield', 16), label: 'Auditoría IA', desc: 'Recibos y dictamen', onclick: "cambiarSubVistaFichasValidaciones('auditoria')" });
    }
    if (puedeApp) {
      accesosDiariosAll.push({ id: 'evaluaciones', icon: _ico('sliders', 16), label: 'Evaluaciones', desc: 'CUAD, FEDEM y Sidecreer', onclick: "cambiarVistaPrincipal('evaluaciones-hub')" });
      accesosDiariosAll.push({ id: 'eval_cuad', icon: _ico('chart', 16), label: 'CUAD Municipales', desc: 'Pre-cierre y alta CUAD', onclick: "cambiarSubVistaEvaluacionesHub('cuad')", defaultHidden: true });
      accesosDiariosAll.push({ id: 'eval_fedem', icon: _ico('building', 16), label: 'FEDEM Provincial', desc: 'Consulta y calculador', onclick: "cambiarSubVistaEvaluacionesHub('fedem')", defaultHidden: true });
      accesosDiariosAll.push({ id: 'eval_sidecreer', icon: _ico('wallet', 16), label: 'SIDECREER', desc: 'Disponible y link de pago', onclick: "cambiarSubVistaEvaluacionesHub('sidecreer')", defaultHidden: true });
      accesosDiariosAll.push({ id: 'analisis_carteras', icon: _ico('folder', 16), label: 'Análisis de Carteras', desc: 'Auditoría de legajos', onclick: "cambiarSubVistaEvaluacionesHub('carteras')", defaultHidden: true });
      accesosDiariosAll.push({ id: 'legajo_digital', icon: _ico('folder', 16), label: 'Legajo Digital', desc: 'Validaciones MetaMap', onclick: "cambiarVistaPrincipal('metamap-hub')" });
      accesosDiariosAll.push({ id: 'checks_aml', icon: _ico('shield', 16), label: 'Checks AML / Riesgo', desc: 'Watchlist y verificaciones', onclick: "cambiarVistaPrincipal('metamap-hub');setTimeout(()=>{if(typeof window.mmHubSetTab==='function')window.mmHubSetTab('standalone');},260);", defaultHidden: true });
      accesosDiariosAll.push({ id: 'whatsapp_bot', icon: _ico('message', 16), label: 'Canales WhatsApp', desc: 'Inbox y seguimiento', onclick: "cambiarPestana('view-whatsapp-bot')" });
      accesosDiariosAll.push({ id: 'historial_teleprom', icon: _ico('clock', 16), label: 'Historial Teleprom', desc: 'Archivo histórico WA', onclick: "cambiarPestana('view-historial-teleprom')", defaultHidden: true });
      accesosDiariosAll.push({ id: 'mutual_app', icon: _ico('wallet', 16), label: 'Mutual Modelo APP', desc: 'Comercios y operación', onclick: "cambiarVistaPrincipal('mutual-pay')" });
      accesosDiariosAll.push({ id: 'puntos_mutual', icon: _ico('star', 16), label: 'Puntos Mutual', desc: 'Catálogo y canjes', onclick: "cambiarVistaPrincipal('puntos-mutual')" });
    }
    // Utilidades y soporte (todos los roles)
    accesosDiariosAll.push({ id: 'drive_3en1', icon: _ico('upload', 16), label: '3en1 Drive', desc: 'Repositorio documental', onclick: 'abrir3en1Drive()', defaultHidden: puedeApp });
    accesosDiariosAll.push({ id: 'buscar_ctrlk', icon: _ico('search', 16), label: 'Buscar (Ctrl+K)', desc: 'Buscador global rápido', onclick: "if(typeof abrirCommandMenuAmmer==='function')abrirCommandMenuAmmer()", defaultHidden: true });
    accesosDiariosAll.push({ id: 'soporte_faq', icon: _ico('help', 16), label: 'Centro de Ayuda', desc: 'Preguntas frecuentes (FAQ)', onclick: "if(typeof abrirModalFaqWiki==='function')abrirModalFaqWiki()", defaultHidden: true });
    if (rolLow !== 'comercializador') {
      accesosDiariosAll.push({ id: 'extension_chrome', icon: _ico('sliders', 16), label: 'Extensión Chrome', desc: 'Instalador y versión', onclick: "if(typeof window.abrirModalInstalarExtensionAmmer==='function')window.abrirModalInstalarExtensionAmmer()", defaultHidden: true });
    }

    // Bloque de acompañamiento / próximo paso sugerido
    let nextStepTitle = 'Todo en orden para operar';
    let nextStepDesc = 'Podés iniciar una nueva simulación o revisar expedientes desde tu bandeja.';
    let nextStepCta = { label: 'Ir al Simulador', onclick: "cambiarPestana('view-simulador')" };
    if (m.observadas > 0) {
      nextStepTitle = `Tenés ${m.observadas} expediente${m.observadas > 1 ? 's' : ''} observado${m.observadas > 1 ? 's' : ''}`;
      nextStepDesc = '';
      nextStepCta = { label: 'Ver Red Comercial', onclick: "cambiarPestana('view-mutual')" };
    } else if (puedeApp && _homeState.agentesSidecreer && _homeState.agentesSidecreer.online === 0) {
      nextStepTitle = 'Agente Silencioso Sidecreer sin conexión';
      nextStepDesc = 'Verificá que una PC de oficina esté encendida o instalá un segundo agente para redundancia.';
      nextStepCta = { label: 'Abrir Evaluaciones Sidecreer', onclick: "cambiarVistaPrincipal('evaluaciones-sidecreer')" };
    } else if (!m.extVer && rolLow !== 'comercializador') {
      nextStepTitle = 'Extensión Chrome AMMER disponible';
      nextStepDesc = 'Te permite guardar legajos en carpeta dedicada y agilizar consultas RENAPER/Datuar.';
      nextStepCta = { label: 'Ver instalador', onclick: 'window.abrirModalInstalarExtensionAmmer()' };
    }

    // Dominios directos (widget opcional que el usuario puede activar)
    const dominios = [
      {
        icon: _ico('calculator', 16),
        titulo: 'Operaciones y Simulador',
        desc: 'Simulador oficial, Mis Gestiones y Red Comercial',
        cta: "cambiarPestana('view-simulador')",
      },
    ];
    if (puedePadron) {
      dominios.push({
        icon: _ico('user', 16),
        titulo: 'Asociados y Legajos',
        desc: 'Padrón 360°, Auditoría IA y Firmas AMMER',
        cta: "cambiarVistaPrincipal('ficha-asociado')",
      });
    }
    if (puedeApp) {
      dominios.push({
        icon: _ico('sliders', 16),
        titulo: 'Evaluaciones y Cartera',
        desc: 'CUAD, FEDEM, SIDECREER y Análisis de Carteras',
        cta: "cambiarVistaPrincipal('evaluaciones-sidecreer')",
      });
      dominios.push({
        icon: _ico('wallet', 16),
        titulo: 'Mutual Modelo APP',
        desc: 'Pendientes, Ventas QR, Reservas y Tesorería',
        cta: "cambiarVistaPrincipal('mutual-pay')",
      });
    }

    // Catálogo de widgets personalizables por usuario (cualquier herramienta de la web app)
    const DEFAULT_WIDGETS = [
      { id: 'kpi_accion', title: 'KPI · Esperando tu acción', visible: true, span: 4 },
      { id: 'kpi_expedientes', title: 'KPI · Expedientes sincronizados', visible: true, span: 4 },
      { id: 'kpi_sugerencia', title: 'KPI · Siguiente paso sugerido', visible: true, span: 4 },
      { id: 'accesos_rapidos', title: 'Accesos rápidos diarios', visible: true, span: 12 },
      { id: 'cola_pendientes', title: 'Cola · Esperando tu acción', visible: true, span: 8 },
      { id: 'notificaciones', title: 'Notificaciones', visible: true, span: 4 },
      { id: 'dominios', title: 'Áreas de trabajo', visible: false, span: 12 },
      { id: 'widget_buscador_dni', title: 'Buscador rápido de Asociado', visible: false, span: 6 },
      { id: 'widget_simulador_rapido', title: 'Simulador rápido', visible: false, span: 6 },
      { id: 'widget_mis_gestiones', title: 'Resumen · Mis Gestiones', visible: false, span: 6 },
      ...(rolLow !== 'comercializador' ? [{ id: 'widget_red_comercial', title: 'Resumen · Red Comercial', visible: false, span: 6 }] : []),
      ...(puedePadron ? [
        { id: 'widget_firmas', title: 'Firmas AMMER', visible: false, span: 6 },
        { id: 'widget_auditoria_ia', title: 'Auditoría IA', visible: false, span: 6 },
      ] : []),
      ...(puedeApp ? [
        { id: 'widget_evaluaciones', title: 'Evaluaciones (CUAD · FEDEM · Sidecreer)', visible: false, span: 6 },
        { id: 'widget_legajo_digital', title: 'Legajo Digital (MetaMap)', visible: false, span: 6 },
        { id: 'widget_whatsapp', title: 'Canales WhatsApp y Teleprom', visible: false, span: 6 },
        { id: 'widget_mutual_app', title: 'Mutual Modelo APP', visible: false, span: 6 },
        { id: 'widget_puntos_mutual', title: 'Puntos Mutual', visible: false, span: 6 },
      ] : []),
      { id: 'widget_recursos', title: 'Herramientas y Soporte', visible: false, span: 6 },
    ];

    const userKey = String(sess.email || sess.usuario || sess.username || sess.id || 'default')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_');
    const storageKey = 'AMMER_HOME_LAYOUT_V1_' + userKey;

    const defaultHiddenShortcuts = accesosDiariosAll.filter((a) => a.defaultHidden).map((a) => a.id);

    function _loadLayout() {
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return { editorial: true, widgets: DEFAULT_WIDGETS.map((w) => ({ ...w, offset: w.offset || 'auto' })), hiddenShortcuts: [...defaultHiddenShortcuts] };
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.widgets)) {
          return { editorial: true, widgets: DEFAULT_WIDGETS.map((w) => ({ ...w, offset: w.offset || 'auto' })), hiddenShortcuts: [...defaultHiddenShortcuts] };
        }
        const byId = new Map(DEFAULT_WIDGETS.map((w) => [w.id, w]));
        const seen = new Set();
        const merged = [];
        const isLegacy12 = Number(parsed.version || 1) < 4;
        parsed.widgets.forEach((pw) => {
          if (!pw || !byId.has(pw.id) || seen.has(pw.id)) return;
          const def = byId.get(pw.id);
          const rawSpan = Number(pw.span);
          const scaled = isLegacy12 && rawSpan >= 1 && rawSpan <= 12 ? rawSpan * 2 : rawSpan;
          const span = (scaled >= 4 && scaled <= 24) ? scaled : (def.span * 2);
          const height = ['compact', 'normal', 'mid', 'tall', 'row3', 'row4'].includes(pw.height) ? pw.height : (def.height || 'normal');
          const offset = ['auto', 'up', 'none', 'down', 'deep'].includes(pw.offset) ? pw.offset : (def.offset || 'auto');
          const options = (pw.options && typeof pw.options === 'object') ? { ...pw.options } : {};
          merged.push({
            id: def.id,
            title: def.title,
            visible: pw.visible !== false,
            span,
            height,
            offset,
            options,
          });
          seen.add(def.id);
        });
        DEFAULT_WIDGETS.forEach((def) => {
          if (!seen.has(def.id)) merged.push({ ...def, height: def.height || 'normal', offset: def.offset || 'auto', options: {} });
        });
        const hiddenShortcuts = Array.isArray(parsed.hiddenShortcuts)
          ? parsed.hiddenShortcuts.map(String)
          : [...defaultHiddenShortcuts];
        return { editorial: parsed.editorial !== false, widgets: merged, hiddenShortcuts };
      } catch (_) {
        return { editorial: true, widgets: DEFAULT_WIDGETS.map((w) => ({ ...w, height: w.height || 'normal', offset: w.offset || 'auto', options: {} })), hiddenShortcuts: [...defaultHiddenShortcuts] };
      }
    }

    function _syncLayoutCloud(method, layoutObj) {
      const apiBase = (typeof global.RENDER_API_URL === 'string' && global.RENDER_API_URL)
        ? global.RENDER_API_URL.replace(/\/+$/, '')
        : 'https://ammer-auditor-api.onrender.com';
      const authHeaders = _getHeadersApi();
      if (!authHeaders.Authorization && !authHeaders.authorization) {
        return Promise.resolve(null);
      }
      const headers = Object.assign({ 'Content-Type': 'application/json' }, authHeaders);
      return fetch(apiBase + '/api/usuario/home-layout', {
        method: method,
        headers: headers,
        body: method === 'PUT' ? JSON.stringify({ layout: layoutObj || {} }) : undefined,
      }).then((r) => r.ok ? r.json() : null).catch(() => null);
    }

    if (!_homeState.cloudHydratedFor || _homeState.cloudHydratedFor !== userKey) {
      _homeState.cloudHydratedFor = userKey;
      _syncLayoutCloud('GET').then((data) => {
        if (data && data.layout && Array.isArray(data.layout.widgets)) {
          try {
            localStorage.setItem(storageKey, JSON.stringify(data.layout));
          } catch (_) {}
          if (!_homeState.editMode) renderDashboardInicio();
        }
      });
    }

    const editMode = !!_homeState.editMode;
    const layout = (editMode && _homeState.draftLayout) ? _homeState.draftLayout : _loadLayout();
    const layoutById = new Map(layout.widgets.map((w) => [w.id, w]));
    const _wOpt = (id) => (layoutById.get(id) && layoutById.get(id).options) || {};
    const hiddenShortcutSet = new Set(layout.hiddenShortcuts || []);
    const accesosVisibles = accesosDiariosAll.filter((a) => !hiddenShortcutSet.has(a.id));
    const accesosOpt = _wOpt('accesos_rapidos');
    const colaOpt = _wOpt('cola_pendientes');
    const colaMax = [3, 5, 8].includes(Number(colaOpt.maxItems)) ? Number(colaOpt.maxItems) : 5;
    const colaItems = m.cola.slice(0, colaMax);

    const widgetContent = {
      kpi_accion: `
        <article class="home-kpi-card home-kpi-card--lead home-widget-fill">
          <div class="home-kpi-label">Esperando tu acción</div>
          <div class="home-kpi-value tabular-nums">${m.totalAccion}</div>
          <div class="home-kpi-meta">${m.observadas} observado${m.observadas === 1 ? '' : 's'} · ${m.pendientesCrm} en gestión</div>
        </article>`,
      kpi_expedientes: `
        <article class="home-kpi-card home-widget-fill">
          <div class="home-kpi-label">Expedientes sincronizados</div>
          <div class="home-kpi-value tabular-nums">${m.totalExpedientes}</div>
          <div class="home-kpi-meta">${m.aprobadas} aprobado${m.aprobadas === 1 ? '' : 's'} / liquidado${m.aprobadas === 1 ? '' : 's'}</div>
        </article>`,
      kpi_sugerencia: `
        <article class="home-kpi-card home-kpi-card--suggest home-widget-fill" aria-label="Próximo paso sugerido">
          <div class="home-kpi-label">Siguiente paso sugerido</div>
          <div style="font-weight:700;font-size:.95rem;color:var(--mm-ink,#0F2744);margin:6px 0 4px;">${_esc(nextStepTitle)}</div>
          <div class="home-kpi-meta" style="margin-bottom:10px;">${_esc(nextStepDesc)}</div>
          <button type="button" class="btn-action-primary home-btn-sm" onclick="${nextStepCta.onclick}">${_esc(nextStepCta.label)}</button>
        </article>`,
      accesos_rapidos: `
        <section class="home-panel home-shortcuts-panel home-widget-fill${accesosOpt.compactChips ? ' is-compact-shortcuts' : ''}" aria-label="Accesos rápidos de gestión diaria">
          <div class="home-panel-head" style="margin-bottom:10px;">
            <div>
              <h3 class="home-panel-title">Accesos rápidos</h3>
              ${accesosOpt.showSubtitle === false ? '' : '<p class="home-panel-sub">Herramientas de uso frecuente para la gestión diaria.</p>'}
            </div>
          </div>
          ${accesosVisibles.length
            ? `<div class="home-shortcuts-grid">
                ${accesosVisibles
                  .map(
                    (a) => `
                  <button type="button" class="home-shortcut-tile" onclick="${a.onclick}">
                    <span class="home-shortcut-icon" aria-hidden="true">${a.icon}</span>
                    <span class="home-shortcut-body">
                      <strong>${_esc(a.label)}</strong>
                      ${accesosOpt.compactChips ? '' : `<span>${_esc(a.desc)}</span>`}
                    </span>
                  </button>`
                  )
                  .join('')}
              </div>`
            : `<div style="font-size:.82rem;color:#64748B;padding:8px 0;">No hay accesos seleccionados. Tocá ⚙️ en modo Personalizar para elegirlos.</div>`
          }
        </section>`,
      cola_pendientes: `
        <section class="home-panel home-widget-fill" aria-label="Cola de pendientes prioritarios">
          <div class="home-panel-head">
            <div>
              <h3 class="home-panel-title">Esperando tu acción</h3>
              ${colaOpt.showSubtitle === false ? '' : '<p class="home-panel-sub">Trámites prioritarios que requieren revisión o seguimiento directo.</p>'}
            </div>
            <button type="button" class="btn-outline home-btn-sm" onclick="window.refrescarDashboardInicio()">Actualizar</button>
          </div>
          ${
            colaItems.length
              ? `<div class="home-queue-list">
                  ${colaItems
                    .map(
                      (item) => `
                    <div class="home-queue-row">
                      <div class="home-queue-info">
                        <div class="home-queue-top">
                          <span class="badge-status ${_esc(item.badgeCls)}">${_esc(item.tag)}</span>
                          <strong class="home-queue-title">${_esc(item.titulo)}</strong>
                        </div>
                        <div class="home-queue-meta">${_esc(item.meta)}</div>
                      </div>
                      <button type="button" class="btn-action-primary home-queue-cta" onclick="${item.ctaOnclick}">${_esc(item.ctaLabel)}</button>
                    </div>`
                    )
                    .join('')}
                </div>`
              : `<div class="home-empty-state">
                  <div class="home-empty-icon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#135596" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>
                  <strong>Bandeja despejada</strong>
                  <p>No tenés trámites urgentes pendientes en este momento. Podés iniciar una simulación o sincronizar desde la nube.</p>
                  <button type="button" class="btn-action-primary" onclick="cambiarPestana('view-simulador')">+ Nueva Simulación</button>
                </div>`
          }
        </section>`,
      notificaciones: `
        <section class="home-panel home-notif-panel home-widget-fill" aria-label="Notificaciones recientes">
          <div class="home-panel-head">
            <div>
              <h3 class="home-panel-title">${_ico('bell', 15)} Notificaciones</h3>
              <div class="home-panel-sub" id="homeNotifCount">${_esc((document.getElementById('notifCountLabel')?.textContent) || '0 pendientes')}</div>
            </div>
            <button type="button" class="btn-outline home-btn-xs" onclick="if(typeof marcarTodasNotificacionesLeidas==='function')marcarTodasNotificacionesLeidas();setTimeout(()=>{const el=document.getElementById('homeNotifList');const src=document.getElementById('notifDropdownList');const cnt=document.getElementById('homeNotifCount');const scnt=document.getElementById('notifCountLabel');if(el&&src)el.innerHTML=src.innerHTML||'<div style=&quot;padding:12px 0;font-size:.8rem;color:var(--mm-muted);&quot;>Sin notificaciones pendientes.</div>';if(cnt&&scnt)cnt.textContent=scnt.textContent;},150);">Marcar leídas</button>
          </div>
          <div id="homeNotifList" class="home-notif-list" style="max-height:460px;overflow-y:auto;">${(document.getElementById('notifDropdownList')?.innerHTML || '').trim() || '<div style="padding:12px 0;font-size:.8rem;color:var(--mm-muted);">Sin notificaciones pendientes.</div>'}</div>
        </section>`,
      dominios: `
        <section class="home-panel home-widget-fill" aria-label="Áreas de trabajo">
          <div class="home-panel-head" style="margin-bottom:10px;">
            <h3 class="home-panel-title">Áreas de trabajo</h3>
          </div>
          <div class="home-shortcuts-grid">
            ${dominios
              .map(
                (d) => `
              <button type="button" class="home-shortcut-tile" onclick="${d.cta}">
                <span class="home-shortcut-icon" aria-hidden="true">${d.icon}</span>
                <span class="home-shortcut-body">
                  <strong>${_esc(d.titulo)}</strong>
                  <span>${_esc(d.desc)}</span>
                </span>
              </button>`
              )
              .join('')}
          </div>
        </section>`,
      widget_buscador_dni: `
        <section class="home-panel home-tool-widget home-widget-fill" aria-label="Buscador rápido de asociado">
          <div class="home-panel-head" style="margin-bottom:8px;">
            <div>
              <h3 class="home-panel-title">${_ico('user', 15)} Buscar Asociado</h3>
              <p class="home-panel-sub">Abrí directamente la Ficha 360° por DNI o apellido.</p>
            </div>
          </div>
          <div class="home-widget-form-row">
            <input type="text" id="hwInpDniAsociado" class="home-widget-input" placeholder="Ingresá DNI o apellido" onkeydown="if(event.key==='Enter'){event.preventDefault();window.homeWidgetsApi.buscarAsociado();}" />
            <button type="button" class="btn-primary home-btn-sm" onclick="window.homeWidgetsApi.buscarAsociado()">Abrir Ficha</button>
          </div>
        </section>`,
      widget_simulador_rapido: `
        <section class="home-panel home-tool-widget home-widget-fill" aria-label="Simulador rápido">
          <div class="home-panel-head" style="margin-bottom:8px;">
            <div>
              <h3 class="home-panel-title">${_ico('calculator', 15)} Simulador rápido</h3>
              <p class="home-panel-sub">Ingresá un monto y cuotas para abrir el cotizador precargado.</p>
            </div>
          </div>
          <div class="home-widget-form-row">
            <input type="number" id="hwInpSimMonto" class="home-widget-input tabular-nums" placeholder="Monto a entregar" min="10000" step="10000" />
            <select id="hwSelSimCuotas" class="home-widget-select" aria-label="Cantidad de cuotas">
              <option value="6">6 cuotas</option>
              <option value="12" selected>12 cuotas</option>
              <option value="18">18 cuotas</option>
              <option value="24">24 cuotas</option>
              <option value="36">36 cuotas</option>
              <option value="48">48 cuotas</option>
            </select>
            <button type="button" class="btn-primary home-btn-sm" onclick="window.homeWidgetsApi.simularRapido()">Simular</button>
          </div>
        </section>`,
      widget_mis_gestiones: `
        <section class="home-panel home-tool-widget home-widget-fill" aria-label="Resumen Mis Gestiones">
          <div class="home-panel-head" style="margin-bottom:8px;">
            <div>
              <h3 class="home-panel-title">${_ico('file', 15)} Mis Gestiones</h3>
              <p class="home-panel-sub">Estado resumido de tus expedientes sincronizados.</p>
            </div>
            <button type="button" class="v6-btn-normal home-btn-xs" onclick="cambiarPestana('view-mutual-propias')">Abrir</button>
          </div>
          <div class="home-mini-kpis">
            <div><span>En gestión</span><strong>${m.pendientesCrm}</strong></div>
            <div><span>Observados</span><strong>${m.observadas}</strong></div>
            <div><span>Aprobados</span><strong>${m.aprobadas}</strong></div>
          </div>
          <div class="home-widget-btn-row">
            <button type="button" class="btn-primary home-btn-sm" onclick="cambiarPestana('view-simulador')">+ Nueva Solicitud</button>
            <button type="button" class="v6-btn-normal home-btn-sm" onclick="cambiarPestana('view-mutual-propias')">Ver Tablero</button>
          </div>
        </section>`,
      widget_red_comercial: `
        <section class="home-panel home-tool-widget home-widget-fill" aria-label="Red Comercial">
          <div class="home-panel-head" style="margin-bottom:8px;">
            <div>
              <h3 class="home-panel-title">${_ico('users', 15)} Red Comercial</h3>
              <p class="home-panel-sub">Auditoría, tablero y calendario de comercializadores.</p>
            </div>
          </div>
          <div class="home-mini-kpis">
            <div><span>Total</span><strong>${m.totalExpedientes}</strong></div>
            <div><span>Observados</span><strong>${m.observadas}</strong></div>
            <div><span>Por revisar</span><strong>${m.totalAccion}</strong></div>
          </div>
          <div class="home-widget-btn-row">
            <button type="button" class="btn-primary home-btn-sm" onclick="cambiarPestana('view-mutual')">Abrir Red Comercial</button>
          </div>
        </section>`,
      widget_firmas: `
        <section class="home-panel home-tool-widget home-widget-fill" aria-label="Firmas AMMER">
          <div class="home-panel-head" style="margin-bottom:8px;">
            <div>
              <h3 class="home-panel-title">${_ico('pen', 15)} Firmas AMMER</h3>
              <p class="home-panel-sub">Acciones directas de firma electrónica y plantillas PDF.</p>
            </div>
          </div>
          <div class="home-widget-btn-row">
            <button type="button" class="btn-primary home-btn-sm" onclick="cambiarSubVistaFichasValidaciones('firmas')">Bandeja de Firmas</button>
            <button type="button" class="v6-btn-normal home-btn-sm" onclick="cambiarSubVistaFichasValidaciones('firmas');setTimeout(()=>{if(typeof window.cambiarTabFirmas==='function')window.cambiarTabFirmas('generar');},260);">Generar Enlace</button>
            <button type="button" class="v6-btn-normal home-btn-sm" onclick="cambiarSubVistaFichasValidaciones('firmas');setTimeout(()=>{if(typeof window.cambiarTabFirmas==='function')window.cambiarTabFirmas('editor');},260);">Editor PDF</button>
          </div>
        </section>`,
      widget_auditoria_ia: `
        <section class="home-panel home-tool-widget home-widget-fill" aria-label="Auditoría IA">
          <div class="home-panel-head" style="margin-bottom:8px;">
            <div>
              <h3 class="home-panel-title">${_ico('shield', 15)} Auditoría IA</h3>
              <p class="home-panel-sub">Recibos de haberes, DNI, domicilio, CajaJPER y dictamen final.</p>
            </div>
          </div>
          <div class="home-widget-btn-row">
            <button type="button" class="btn-primary home-btn-sm" onclick="cambiarSubVistaFichasValidaciones('auditoria')">Abrir Auditoría IA</button>
            <button type="button" class="v6-btn-normal home-btn-sm" onclick="cambiarVistaPrincipal('ficha-asociado')">Ver Asociados 360°</button>
          </div>
        </section>`,
      widget_evaluaciones: `
        <section class="home-panel home-tool-widget home-widget-fill" aria-label="Evaluaciones y Carteras">
          <div class="home-panel-head" style="margin-bottom:8px;">
            <div>
              <h3 class="home-panel-title">${_ico('sliders', 15)} Evaluaciones y Carteras</h3>
              <p class="home-panel-sub">Acceso directo a los motores de calificación crediticia.</p>
            </div>
          </div>
          <div class="home-widget-btn-row">
            <button type="button" class="btn-primary home-btn-sm" onclick="cambiarSubVistaEvaluacionesHub('cuad')">CUAD</button>
            <button type="button" class="v6-btn-normal home-btn-sm" onclick="cambiarSubVistaEvaluacionesHub('fedem')">FEDEM</button>
            <button type="button" class="v6-btn-normal home-btn-sm" onclick="cambiarSubVistaEvaluacionesHub('sidecreer')">SIDECREER</button>
            <button type="button" class="v6-btn-normal home-btn-sm" onclick="cambiarSubVistaEvaluacionesHub('carteras')">Carteras</button>
          </div>
        </section>`,
      widget_legajo_digital: `
        <section class="home-panel home-tool-widget home-widget-fill" aria-label="Legajo Digital MetaMap">
          <div class="home-panel-head" style="margin-bottom:8px;">
            <div>
              <h3 class="home-panel-title">${_ico('folder', 15)} Legajo Digital</h3>
              <p class="home-panel-sub">Validaciones biométricas MetaMap, OCR y checks AML.</p>
            </div>
          </div>
          <div class="home-widget-btn-row">
            <button type="button" class="btn-primary home-btn-sm" onclick="cambiarVistaPrincipal('metamap-hub')">Abrir Bandeja KYC</button>
          </div>
        </section>`,
      widget_whatsapp: `
        <section class="home-panel home-tool-widget home-widget-fill" aria-label="Canales WhatsApp y Teleprom">
          <div class="home-panel-head" style="margin-bottom:8px;">
            <div>
              <h3 class="home-panel-title">${_ico('message', 15)} Canales WhatsApp</h3>
              <p class="home-panel-sub">Bot multi-línea en vivo y archivo histórico Teleprom.</p>
            </div>
          </div>
          <div class="home-widget-btn-row">
            <button type="button" class="btn-primary home-btn-sm" onclick="cambiarPestana('view-whatsapp-bot')">WhatsApp Bot</button>
            <button type="button" class="v6-btn-normal home-btn-sm" onclick="cambiarPestana('view-historial-teleprom')">Historial Teleprom</button>
          </div>
        </section>`,
      widget_mutual_app: `
        <section class="home-panel home-tool-widget home-widget-fill" aria-label="Mutual Modelo APP">
          <div class="home-panel-head" style="margin-bottom:8px;">
            <div>
              <h3 class="home-panel-title">${_ico('wallet', 15)} Mutual Modelo APP</h3>
              <p class="home-panel-sub">Gestión de asociados digitales, comercios QR y reservas.</p>
            </div>
          </div>
          <div class="home-widget-btn-row">
            <button type="button" class="btn-primary home-btn-sm" onclick="cambiarVistaPrincipal('mutual-pay')">Abrir Mutual APP</button>
          </div>
        </section>`,
      widget_puntos_mutual: `
        <section class="home-panel home-tool-widget home-widget-fill" aria-label="Puntos Mutual">
          <div class="home-panel-head" style="margin-bottom:8px;">
            <div>
              <h3 class="home-panel-title">${_ico('star', 15)} Puntos Mutual</h3>
              <p class="home-panel-sub">Catálogo de beneficios, canjes y radar de retención.</p>
            </div>
          </div>
          <div class="home-widget-btn-row">
            <button type="button" class="btn-primary home-btn-sm" onclick="cambiarVistaPrincipal('puntos-mutual')">Abrir Puntos Mutual</button>
          </div>
        </section>`,
      widget_recursos: `
        <section class="home-panel home-tool-widget home-widget-fill" aria-label="Herramientas y Soporte">
          <div class="home-panel-head" style="margin-bottom:8px;">
            <div>
              <h3 class="home-panel-title">${_ico('sliders', 15)} Herramientas y Soporte</h3>
              <p class="home-panel-sub">Utilidades rápidas del sistema y documentación interna.</p>
            </div>
          </div>
          <div class="home-widget-btn-row">
            <button type="button" class="v6-btn-normal home-btn-sm" onclick="if(typeof abrirCommandMenuAmmer==='function')abrirCommandMenuAmmer()">Buscar (Ctrl+K)</button>
            <button type="button" class="v6-btn-normal home-btn-sm" onclick="if(typeof abrir3en1Drive==='function')abrir3en1Drive()">3en1 Drive</button>
            <button type="button" class="v6-btn-normal home-btn-sm" onclick="if(typeof abrirModalFaqWiki==='function')abrirModalFaqWiki()">FAQ</button>
            <button type="button" class="v6-btn-normal home-btn-sm" onclick="if(typeof window.abrirModalInstalarExtensionAmmer==='function')window.abrirModalInstalarExtensionAmmer()">Extensión</button>
          </div>
        </section>`,
    };

    const visibleWidgets = layout.widgets.filter((w) => w.visible && widgetContent[w.id]);

    // Exponer API global del personalizador
    global.homeWidgetsApi = {
      buscarAsociado: function () {
        const inp = document.getElementById('hwInpDniAsociado');
        const q = inp ? String(inp.value || '').trim() : '';
        if (typeof global.cambiarVistaPrincipal === 'function') {
          global.cambiarVistaPrincipal('ficha-asociado');
        }
        if (q) {
          setTimeout(function () {
            const target = document.getElementById('inputBuscarFichaPadron');
            if (target) {
              target.value = q;
              target.focus();
              if (typeof global.buscarPadronFichasAsociados === 'function') {
                global.buscarPadronFichasAsociados();
              }
            }
          }, 260);
        }
      },
      simularRapido: function () {
        const montoEl = document.getElementById('hwInpSimMonto');
        const cuotasEl = document.getElementById('hwSelSimCuotas');
        const monto = montoEl ? String(montoEl.value || '').replace(/\D+/g, '') : '';
        const cuotas = cuotasEl ? Number(cuotasEl.value) : 12;
        if (typeof global.cambiarPestana === 'function') {
          global.cambiarPestana('view-simulador');
        }
        setTimeout(function () {
          if (monto) {
            const inpMonto = document.getElementById('inpMonto');
            if (inpMonto) {
              inpMonto.value = monto;
              inpMonto.dispatchEvent(new Event('input', { bubbles: true }));
            }
          }
          if (typeof global.seleccionarPlazo === 'function' && cuotas) {
            try { global.seleccionarPlazo(cuotas); } catch (_) {}
          }
        }, 200);
      },
      toggleEdit: function () {
        if (_homeState.editMode) {
          _homeState.editMode = false;
          _homeState.draftLayout = null;
          _homeState.pickerOpen = false;
          _homeState.openOptionsId = null;
        } else {
          _homeState.editMode = true;
          _homeState.draftLayout = _loadLayout();
          _homeState.pickerOpen = false;
          _homeState.openOptionsId = null;
        }
        renderDashboardInicio();
      },
      togglePicker: function () {
        _homeState.pickerOpen = !_homeState.pickerOpen;
        _homeState.openOptionsId = null;
        renderDashboardInicio();
      },
      toggleOptions: function (id, ev) {
        if (ev) ev.stopPropagation();
        _homeState.openOptionsId = (_homeState.openOptionsId === id) ? null : id;
        renderDashboardInicio();
      },
      save: function () {
        if (_homeState.draftLayout) {
          const payload = {
            version: 4,
            editorial: _homeState.draftLayout.editorial !== false,
            widgets: _homeState.draftLayout.widgets,
            hiddenShortcuts: _homeState.draftLayout.hiddenShortcuts,
          };
          try {
            localStorage.setItem(storageKey, JSON.stringify(payload));
          } catch (_) {}
          _syncLayoutCloud('PUT', payload);
        }
        _homeState.editMode = false;
        _homeState.draftLayout = null;
        _homeState.pickerOpen = false;
        _homeState.openOptionsId = null;
        if (typeof global.showToast === 'function') {
          global.showToast('Diseño de Inicio guardado en tu perfil (sincronizado en todas tus PCs).');
        }
        renderDashboardInicio();
      },
      cancel: function () {
        _homeState.editMode = false;
        _homeState.draftLayout = null;
        _homeState.pickerOpen = false;
        _homeState.openOptionsId = null;
        renderDashboardInicio();
      },
      reset: function () {
        try { localStorage.removeItem(storageKey); } catch (_) {}
        _homeState.draftLayout = {
          editorial: true,
          widgets: DEFAULT_WIDGETS.map((w) => ({ ...w, height: w.height || 'normal', offset: w.offset || 'auto', options: {} })),
          hiddenShortcuts: [...defaultHiddenShortcuts],
        };
        _syncLayoutCloud('PUT', {
          version: 3,
          editorial: true,
          widgets: _homeState.draftLayout.widgets,
          hiddenShortcuts: _homeState.draftLayout.hiddenShortcuts,
        });
        _homeState.openOptionsId = null;
        renderDashboardInicio();
      },
      showAllShortcuts: function () {
        if (!_homeState.draftLayout) return;
        _homeState.draftLayout.hiddenShortcuts = [];
        renderDashboardInicio();
      },
      showDefaultShortcuts: function () {
        if (!_homeState.draftLayout) return;
        _homeState.draftLayout.hiddenShortcuts = [...defaultHiddenShortcuts];
        renderDashboardInicio();
      },
      toggleWidget: function (id, visible) {
        if (!_homeState.draftLayout) return;
        const w = _homeState.draftLayout.widgets.find((x) => x.id === id);
        if (w) w.visible = !!visible;
        if (!visible && _homeState.openOptionsId === id) _homeState.openOptionsId = null;
        renderDashboardInicio();
      },
      setSpan: function (id, span) {
        if (!_homeState.draftLayout) return;
        const w = _homeState.draftLayout.widgets.find((x) => x.id === id);
        if (w && Number(span) >= 4 && Number(span) <= 24) w.span = Number(span);
        renderDashboardInicio();
      },
      setHeight: function (id, h) {
        if (!_homeState.draftLayout) return;
        const w = _homeState.draftLayout.widgets.find((x) => x.id === id);
        if (w && ['compact', 'normal', 'mid', 'tall', 'row3', 'row4'].includes(h)) w.height = h;
        renderDashboardInicio();
      },
      setOffset: function (id, offset) {
        if (!_homeState.draftLayout) return;
        const w = _homeState.draftLayout.widgets.find((x) => x.id === id);
        if (w && ['auto', 'up', 'none', 'down', 'deep'].includes(offset)) w.offset = offset;
        renderDashboardInicio();
      },
      toggleEditorial: function () {
        if (!_homeState.draftLayout) return;
        _homeState.draftLayout.editorial = _homeState.draftLayout.editorial === false;
        renderDashboardInicio();
      },
      setOption: function (id, key, val) {
        if (!_homeState.draftLayout) return;
        const w = _homeState.draftLayout.widgets.find((x) => x.id === id);
        if (!w) return;
        if (!w.options || typeof w.options !== 'object') w.options = {};
        w.options[key] = val;
        renderDashboardInicio();
      },
      toggleShortcut: function (shortcutId, show) {
        if (!_homeState.draftLayout) return;
        const set = new Set(_homeState.draftLayout.hiddenShortcuts || []);
        if (show) set.delete(shortcutId);
        else set.add(shortcutId);
        _homeState.draftLayout.hiddenShortcuts = Array.from(set);
        renderDashboardInicio();
      },
      startDrag: function (ev, id) {
        if (!editMode || !_homeState.draftLayout) return;
        if (ev.button != null && ev.button !== 0) return;
        if (ev.target && ev.target.closest('button, input, select, label, .home-widget-options-popover, .home-resize-handle-x, .home-resize-handle-y')) return;
        ev.preventDefault();
        const slot = ev.currentTarget.closest('.home-widget-slot');
        const grid = document.querySelector('.home-widgets-grid');
        if (!slot || !grid) return;

        const rect = slot.getBoundingClientRect();
        const offsetX = ev.clientX - rect.left;
        const offsetY = ev.clientY - rect.top;

        const ghost = slot.cloneNode(true);
        ghost.className = 'home-widget-drag-ghost';
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${Math.min(rect.height, 260)}px`;
        ghost.style.left = `${rect.left}px`;
        ghost.style.top = `${rect.top}px`;
        document.body.appendChild(ghost);
        slot.classList.add('is-placeholder');
        document.body.classList.add('home-is-dragging-widget');

        let currentDragId = id;

        const onMove = (moveEv) => {
          moveEv.preventDefault();
          ghost.style.left = `${moveEv.clientX - offsetX}px`;
          ghost.style.top = `${moveEv.clientY - offsetY}px`;

          const slots = Array.from(grid.querySelectorAll('.home-widget-slot'));
          for (const s of slots) {
            const targetId = s.getAttribute('data-widget-id');
            if (!targetId || targetId === currentDragId) continue;
            const r = s.getBoundingClientRect();
            if (
              moveEv.clientX >= r.left &&
              moveEv.clientX <= r.right &&
              moveEv.clientY >= r.top &&
              moveEv.clientY <= r.bottom
            ) {
              const arr = _homeState.draftLayout.widgets;
              const from = arr.findIndex((x) => x.id === currentDragId);
              const to = arr.findIndex((x) => x.id === targetId);
              if (from >= 0 && to >= 0 && from !== to) {
                const [moved] = arr.splice(from, 1);
                arr.splice(to, 0, moved);
                // Reordenar nodos DOM en vivo sin perder el gesto
                const activeNode = grid.querySelector(`.home-widget-slot[data-widget-id="${currentDragId}"]`);
                if (activeNode && s.parentNode === grid) {
                  if (from < to) grid.insertBefore(activeNode, s.nextSibling);
                  else grid.insertBefore(activeNode, s);
                }
              }
              break;
            }
          }
        };

        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
          document.body.classList.remove('home-is-dragging-widget');
          renderDashboardInicio();
        };

        window.addEventListener('pointermove', onMove, { passive: false });
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      },
      startResizeX: function (ev, id) {
        if (!editMode || !_homeState.draftLayout) return;
        ev.preventDefault();
        ev.stopPropagation();
        const slot = ev.currentTarget.closest('.home-widget-slot');
        const grid = document.querySelector('.home-widgets-grid');
        const w = _homeState.draftLayout.widgets.find((x) => x.id === id);
        if (!slot || !grid || !w) return;

        const gridRect = grid.getBoundingClientRect();
        const slotRect = slot.getBoundingClientRect();
        const startX = ev.clientX;
        const startWidth = slotRect.width;
        const spanLabels = { 4: '1/3', 6: '1/2', 8: '2/3', 12: 'Completo' };

        const badge = document.createElement('div');
        badge.className = 'home-resize-badge';
        badge.textContent = `Ancho: ${spanLabels[w.span] || w.span}`;
        slot.appendChild(badge);
        slot.classList.add('is-resizing');

        const onMove = (moveEv) => {
          moveEv.preventDefault();
          const newW = Math.max(100, startWidth + (moveEv.clientX - startX));
          const ratio = newW / Math.max(1, gridRect.width);
          const nextSpan = Math.max(4, Math.min(24, Math.round(ratio * 24)));
          if (w.span !== nextSpan) {
            slot.classList.remove(`home-span-${w.span}`);
            w.span = nextSpan;
            slot.classList.add(`home-span-${nextSpan}`);
            badge.textContent = `Ancho: ${nextSpan}/24`;
          }
        };

        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          if (badge && badge.parentNode) badge.parentNode.removeChild(badge);
          slot.classList.remove('is-resizing');
          renderDashboardInicio();
        };

        window.addEventListener('pointermove', onMove, { passive: false });
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      },
      startResizeY: function (ev, id) {
        if (!editMode || !_homeState.draftLayout) return;
        ev.preventDefault();
        ev.stopPropagation();
        const slot = ev.currentTarget.closest('.home-widget-slot');
        const w = _homeState.draftLayout.widgets.find((x) => x.id === id);
        if (!slot || !w) return;

        const startY = ev.clientY;
        const order = ['normal', 'mid', 'tall', 'row3', 'row4'];
        const labels = { compact: 'Chico (2u)', normal: 'Chico (2u)', mid: 'Medio (3u)', tall: 'Alto (4u)', row3: 'Extra (5u)', row4: 'Máx (6u)' };
        const startIdx = Math.max(0, order.indexOf(w.height === 'compact' ? 'normal' : (w.height || 'normal')));

        const badge = document.createElement('div');
        badge.className = 'home-resize-badge';
        badge.textContent = `Alto: ${labels[w.height || 'normal'] || w.height}`;
        slot.appendChild(badge);
        slot.classList.add('is-resizing');

        const onMove = (moveEv) => {
          moveEv.preventDefault();
          const dy = moveEv.clientY - startY;
          const step = Math.round(dy / 56);
          const nextH = order[Math.max(0, Math.min(order.length - 1, startIdx + step))];
          if (w.height !== nextH) {
            slot.classList.remove(`home-height-${w.height || 'normal'}`);
            w.height = nextH;
            slot.classList.add(`home-height-${nextH}`);
            badge.textContent = `Alto: ${labels[nextH]}`;
          }
        };

        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          if (badge && badge.parentNode) badge.parentNode.removeChild(badge);
          slot.classList.remove('is-resizing');
          renderDashboardInicio();
        };

        window.addEventListener('pointermove', onMove, { passive: false });
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      },
    };

    const hiddenWidgets = layout.widgets.filter((w) => !w.visible && widgetContent[w.id]);

    const _renderWidgetOptionsPopover = (w) => {
      if (!editMode || _homeState.openOptionsId !== w.id) return '';
      const opt = w.options || {};
      const spanBtns = Array.from({ length: 21 }, (_, i) => i + 4)
        .map(
          (v) =>
            `<button type="button" class="home-opt-pill${w.span === v ? ' is-active' : ''}" onclick="window.homeWidgetsApi.setSpan('${w.id}', ${v})">${v}/24</button>`
        )
        .join('');
      const hBtns = [
        { v: 'normal', l: 'Chico (2u)' },
        { v: 'mid', l: 'Medio (3u)' },
        { v: 'tall', l: 'Alto (4u)' },
        { v: 'row3', l: 'Extra (5u)' },
        { v: 'row4', l: 'Máx (6u)' },
      ]
        .map(
          (h) =>
            `<button type="button" class="home-opt-pill${(w.height || 'normal') === h.v ? ' is-active' : ''}" onclick="window.homeWidgetsApi.setHeight('${w.id}', '${h.v}')">${h.l}</button>`
        )
        .join('');

      let extraHtml = '';
      if (w.id === 'accesos_rapidos') {
        extraHtml = `
          <div class="home-opt-section">
            <div class="home-opt-label" style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span>Accesos visibles (${accesosVisibles.length}/${accesosDiariosAll.length})</span>
              <span style="display:inline-flex;gap:4px;">
                <button type="button" class="home-opt-pill" onclick="window.homeWidgetsApi.showAllShortcuts()">Todos</button>
                <button type="button" class="home-opt-pill" onclick="window.homeWidgetsApi.showDefaultShortcuts()">Principales</button>
              </span>
            </div>
            <div class="home-opt-chips">
              ${accesosDiariosAll
                .map(
                  (a) =>
                    `<button type="button" class="home-opt-chip${!hiddenShortcutSet.has(a.id) ? ' is-on' : ''}" onclick="window.homeWidgetsApi.toggleShortcut('${a.id}', ${hiddenShortcutSet.has(a.id) ? 'true' : 'false'})">${_esc(a.label)}</button>`
                )
                .join('')}
            </div>
          </div>
          <label class="home-opt-toggle">
            <input type="checkbox" ${opt.compactChips ? 'checked' : ''} onchange="window.homeWidgetsApi.setOption('${w.id}', 'compactChips', this.checked)" />
            <span>Vista compacta (solo título e ícono)</span>
          </label>
          <label class="home-opt-toggle">
            <input type="checkbox" ${opt.showSubtitle !== false ? 'checked' : ''} onchange="window.homeWidgetsApi.setOption('${w.id}', 'showSubtitle', this.checked)" />
            <span>Mostrar subtítulo descriptivo</span>
          </label>`;
      } else if (w.id === 'cola_pendientes') {
        const curMax = [3, 5, 8].includes(Number(opt.maxItems)) ? Number(opt.maxItems) : 5;
        extraHtml = `
          <div class="home-opt-section">
            <div class="home-opt-label">Cantidad de trámites visibles</div>
            <div class="home-opt-pills">
              ${[3, 5, 8]
                .map(
                  (n) =>
                    `<button type="button" class="home-opt-pill${curMax === n ? ' is-active' : ''}" onclick="window.homeWidgetsApi.setOption('${w.id}', 'maxItems', ${n})">${n} ítems</button>`
                )
                .join('')}
            </div>
          </div>
          <label class="home-opt-toggle">
            <input type="checkbox" ${opt.showSubtitle !== false ? 'checked' : ''} onchange="window.homeWidgetsApi.setOption('${w.id}', 'showSubtitle', this.checked)" />
            <span>Mostrar subtítulo descriptivo</span>
          </label>`;
      }

      return `
        <div class="home-widget-options-popover" onclick="event.stopPropagation()">
          <div class="home-opt-head">
            <strong>Opciones · ${_esc(w.title)}</strong>
            <button type="button" class="home-widget-mini-btn" onclick="window.homeWidgetsApi.toggleOptions('${w.id}', event)" aria-label="Cerrar opciones">×</button>
          </div>
          <div class="home-opt-section">
            <div class="home-opt-label">Ancho en pantalla</div>
            <div class="home-opt-pills">${spanBtns}</div>
          </div>
          <div class="home-opt-section">
            <div class="home-opt-label">Alto del widget</div>
            <div class="home-opt-pills">${hBtns}</div>
          </div>
          <div class="home-opt-section">
            <div class="home-opt-label">Desfase vertical (efecto escalonado)</div>
            <div class="home-opt-pills">
              ${[
                { v: 'auto', l: 'Auto' },
                { v: 'up', l: '↑ Arriba' },
                { v: 'none', l: 'Plano' },
                { v: 'down', l: '↓ Bajo' },
                { v: 'deep', l: '↓↓ Collage' },
              ].map((o) => `<button type="button" class="home-opt-pill${(w.offset || 'auto') === o.v ? ' is-active' : ''}" onclick="window.homeWidgetsApi.setOffset('${w.id}', '${o.v}')">${o.l}</button>`).join('')}
            </div>
          </div>
          ${extraHtml}
        </div>`;
    };

    const isEditorial = layout.editorial !== false;
    const editDrawerHtml = editMode
      ? `
        <section class="home-android-edit-bar" aria-label="Barra de edición visual de widgets">
          <div class="home-android-edit-info">
            <strong>Modo edición visual</strong>
            <span>Arrastrá cualquier widget para reordenarlo. En ⚙️ elegí su ancho (1/4 a Completo) y su alto (<strong>Alto</strong> ocupa 2 filas exactas para lograr armonía Bento).</span>
          </div>
          <div class="home-customize-actions">
            <button type="button" class="v6-btn-normal" style="padding:6px 12px;font-size:.78rem;" onclick="window.homeWidgetsApi.toggleEditorial()" title="Alternar entre grilla Bento armónica y grilla rígida">
              ${isEditorial ? '✦ Bento' : '▦ Rígido'}
            </button>
            <button type="button" class="v6-btn-normal home-add-widget-btn" onclick="window.homeWidgetsApi.togglePicker()">
              + Agregar widget ${hiddenWidgets.length ? `(${hiddenWidgets.length})` : ''}
            </button>
            <button type="button" class="v6-btn-normal" style="padding:6px 12px;font-size:.78rem;" onclick="window.homeWidgetsApi.reset()">Restablecer</button>
            <button type="button" class="v6-btn-normal" style="padding:6px 12px;font-size:.78rem;" onclick="window.homeWidgetsApi.cancel()">Cancelar</button>
            <button type="button" class="btn-primary" style="padding:6px 14px;font-size:.78rem;" onclick="window.homeWidgetsApi.save()">Guardar diseño</button>
          </div>
        </section>
        ${
          _homeState.pickerOpen
            ? `<section class="home-widget-picker" aria-label="Catálogo de widgets disponibles">
                <div class="home-widget-picker-head">
                  <strong>Agregar widgets a tu Inicio</strong>
                  <button type="button" class="home-widget-mini-btn" onclick="window.homeWidgetsApi.togglePicker()" aria-label="Cerrar catálogo">×</button>
                </div>
                ${
                  hiddenWidgets.length
                    ? `<div class="home-widget-picker-grid">
                        ${hiddenWidgets
                          .map(
                            (hw) => `
                          <button type="button" class="home-widget-picker-card" onclick="window.homeWidgetsApi.toggleWidget('${hw.id}', true)">
                            <span class="home-widget-picker-plus">+</span>
                            <span class="home-widget-picker-title">${_esc(hw.title)}</span>
                          </button>`
                          )
                          .join('')}
                      </div>`
                    : `<div style="font-size:.8rem;color:#64748B;padding:6px 2px;">Todos los widgets disponibles ya están visibles en tu tablero.</div>`
                }
              </section>`
            : ''
        }`
      : '';

    root.innerHTML = `
      <div class="home-hub-shell">
        <section class="home-hub-hero" aria-label="Bienvenida y personalización">
          <div class="home-hub-hero-main">
            <div class="home-hub-avatar-wrap">${renderAvatarInkfolkSvg(sess.nombre || 'Usuario', 48)}</div>
            <div>
              <div class="home-hub-date">${_esc(_fechaLargaEs())} · ${_esc(rolRaw)}</div>
              <h2 class="home-hub-greeting">${_esc(_saludoHorario())}, ${_esc(primerNombre)}</h2>
            </div>
          </div>
          <div class="home-hero-actions">
            <button type="button" class="v6-btn-normal home-customize-trigger" onclick="window.homeWidgetsApi.toggleEdit()" title="Personalizar widgets, orden y tamaño de tu Inicio">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>
              <span>${editMode ? 'Listo' : 'Personalizar'}</span>
            </button>
          </div>
        </section>

        ${editDrawerHtml}

        <div class="home-widgets-grid${isEditorial ? ' is-editorial' : ''}${editMode ? ' is-editing' : ''}" aria-label="Tablero personalizable de widgets">
          ${visibleWidgets.length
            ? visibleWidgets
                .map((w) => {
                  const spanLbl = { 3: '1/4', 4: '1/3', 5: '5/12', 6: '1/2', 7: '7/12', 8: '2/3', 9: '3/4', 12: 'Completo' }[w.span] || `${w.span}/12`;
                  const toolbar = editMode
                    ? `<div class="home-widget-toolbar">
                        <span class="home-widget-drag-handle" title="Arrastrá para mover" aria-hidden="true">⋮⋮</span>
                        <span class="home-widget-toolbar-title">${_esc(w.title)}</span>
                        <span class="home-widget-size-pill">${spanLbl}</span>
                        <div class="home-widget-toolbar-controls">
                          <button type="button" class="home-widget-mini-btn${_homeState.openOptionsId === w.id ? ' is-active' : ''}" title="Opciones del widget" aria-label="Opciones de ${_esc(w.title)}" onclick="window.homeWidgetsApi.toggleOptions('${w.id}', event)">⚙</button>
                          <button type="button" class="home-widget-mini-btn" title="Quitar widget" aria-label="Quitar ${_esc(w.title)}" onclick="window.homeWidgetsApi.toggleWidget('${w.id}', false)">×</button>
                        </div>
                      </div>`
                    : '';
                  const handles = editMode
                    ? `<div class="home-resize-handle-x" title="Arrastrá horizontalmente para ajustar el ancho" onpointerdown="window.homeWidgetsApi.startResizeX(event,'${w.id}')"></div>
                       <div class="home-resize-handle-y" title="Arrastrá verticalmente para ajustar el alto" onpointerdown="window.homeWidgetsApi.startResizeY(event,'${w.id}')"></div>`
                    : '';
                  const dragAttr = editMode ? ` onpointerdown="window.homeWidgetsApi.startDrag(event,'${w.id}')"` : '';
                  const hCls = `home-height-${w.height || 'normal'}`;
                  const oCls = `home-offset-${w.offset || 'auto'}`;
                  return `<div class="home-widget-slot home-span-${w.span} ${hCls} ${oCls}" data-widget-id="${w.id}"${dragAttr}>${toolbar}${_renderWidgetOptionsPopover(w)}${widgetContent[w.id]}${handles}</div>`;
                })
                .join('')
            : `<div class="home-panel home-span-12" style="text-align:center;padding:28px;">
                <p style="margin:0 0 10px;color:#64748B;">Ocultaste todos los widgets de tu Inicio.</p>
                <button type="button" class="btn-primary" style="padding:7px 14px;" onclick="window.homeWidgetsApi.toggleEdit()">Personalizar widgets</button>
              </div>`
          }
        </div>
      </div>
    `;
  }

  function descartarChecklistInicio() {
    _homeState.checklistOculto = true;
    try {
      localStorage.setItem('AMMER_HOME_GUIDE_DISMISSED', '1');
    } catch (_) {}
    renderDashboardInicio();
  }
  global.descartarChecklistInicio = descartarChecklistInicio;

  function refrescarDashboardInicio() {
    const sess = typeof global.getSession === 'function' ? global.getSession() : null;
    if (typeof global.cargarSolicitudesDesdeNube === 'function') {
      try {
        global.cargarSolicitudesDesdeNube(true);
      } catch (_) {}
    }
    renderDashboardInicio();
    if (sess) _cargarEstadoIntegraciones(sess, true);
  }
  global.refrescarDashboardInicio = refrescarDashboardInicio;

  function initDashboardInicio() {
    const sess = typeof global.getSession === 'function' ? global.getSession() : null;
    renderDashboardInicio();
    if (sess) _cargarEstadoIntegraciones(sess, false);
  }
  global.initDashboardInicio = initDashboardInicio;
  global.renderDashboardInicio = renderDashboardInicio;

  function _hidratarSiYaActivo() {
    const sess = typeof global.getSession === 'function' ? global.getSession() : null;
    if (!sess) return;
    const avatarEl = document.getElementById('sidebarUserAvatar');
    if (avatarEl && !avatarEl.querySelector('.inkfolk-avatar-svg')) {
      avatarEl.innerHTML = renderAvatarInkfolkSvg(sess.nombre || 'Usuario', 34);
      avatarEl.style.background = 'transparent';
      avatarEl.style.padding = '0';
    }
    const inicioEl = document.getElementById('view-inicio');
    if (inicioEl && inicioEl.classList.contains('active')) {
      initDashboardInicio();
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _hidratarSiYaActivo);
  } else {
    _hidratarSiYaActivo();
  }
})(window);
