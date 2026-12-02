/* ==========================================================================
   Catálogo compartido AMMER v4.0
   Variables clicables, campos Ficha AMMER, tipos de paso, plantillas y tema
   ========================================================================== */
(function (root) {
  "use strict";

  const VARIABLES = [
    { token: "{DNI}", label: "DNI", ejemplo: "32456789" },
    { token: "{CUIL}", label: "CUIL", ejemplo: "20324567894" },
    { token: "{NOMBRE}", label: "Nombre", ejemplo: "RAMIREZ JUAN CARLOS" },
    { token: "{FECHA_NAC}", label: "Fecha Nac.", ejemplo: "15/08/1986" },
    { token: "{SEXO}", label: "Sexo", ejemplo: "M" },
    { token: "{CBU}", label: "CBU", ejemplo: "0110599520000012345678" },
    { token: "{MONTO}", label: "Monto", ejemplo: "450000" },
    { token: "{CUOTA}", label: "Cuota", ejemplo: "52300" },
    { token: "{TARJETA_SIDECREER}", label: "N° Sidecreer", ejemplo: "5895620012345678" },
    { token: "{TITULAR_SIDECREER}", label: "Titular Sidecreer", ejemplo: "RAMIREZ JUAN" },
    { token: "{LEGAJO}", label: "Legajo", ejemplo: "10452" },
    { token: "{ID_EXPEDIENTE}", label: "ID Expediente", ejemplo: "SOL-575776" },
  ];

  const CAMPOS_FICHA = [
    { path: "solicitante.dni", label: "DNI del Solicitante", dir: "salida", tokenSugerido: "{DNI}" },
    { path: "solicitante.cuil", label: "CUIL del Solicitante", dir: "salida", tokenSugerido: "{CUIL}" },
    { path: "solicitante.nombre", label: "Nombre y Apellido", dir: "salida", tokenSugerido: "{NOMBRE}" },
    { path: "solicitante.fechaNacimiento", label: "Fecha de Nacimiento", dir: "salida", tokenSugerido: "{FECHA_NAC}" },
    { path: "solicitante.sexo", label: "Sexo (M / F / X)", dir: "salida", tokenSugerido: "{SEXO}" },
    { path: "solicitante.cbu", label: "CBU Bancario", dir: "salida", tokenSugerido: "{CBU}" },
    { path: "solicitante.tarjetaSidecreerNumero", label: "N° Tarjeta Sidecreer", dir: "salida", tokenSugerido: "{TARJETA_SIDECREER}" },
    { path: "solicitante.tarjetaSidecreerTitular", label: "Titular Tarjeta Sidecreer", dir: "salida", tokenSugerido: "{TITULAR_SIDECREER}" },
    { path: "solicitante.legajo", label: "Legajo Municipal / Laboral", dir: "salida", tokenSugerido: "{LEGAJO}" },
    { path: "prestamo.monto", label: "Monto Solicitado", dir: "salida", tokenSugerido: "{MONTO}" },
    { path: "prestamo.cuota", label: "Valor de Cuota", dir: "salida", tokenSugerido: "{CUOTA}" },
    { path: "ekyc.ejemplar_renaper", label: "Ejemplar Vigente RENAPER", dir: "retorno", tokenSugerido: "ejemplar_vigente" },
    { path: "ekyc.estado_renaper", label: "Estado Dictamen RENAPER", dir: "retorno", tokenSugerido: "estado_renaper" },
    { path: "prestamo.disponible_externo", label: "Disponible Sidecreer / Externo", dir: "retorno", tokenSugerido: "disponible_sidecreer" },
    { path: "auditoria.score_externo", label: "Scoring / Situación BCRA", dir: "retorno", tokenSugerido: "score_bcra" },
    { path: "auditoria.tabla_movimientos", label: "Tabla de Movimientos / Cuotas", dir: "retorno", tokenSugerido: "tabla_datos" },
    { path: "auditoria.observacion_portal", label: "Observación Capturada del Portal", dir: "retorno", tokenSugerido: "observacion" },
  ];

  const TIPOS_PASO = {
    abrir_split: {
      grupo: "Navegación",
      icono: "🪟",
      label: "Abrir página en Vista Dividida",
      ayuda: "Abre un portal externo al lado de AMMER sin perder tu pestaña.",
      needsUrl: true,
    },
    abrir_url: {
      grupo: "Navegación",
      icono: "🌐",
      label: "Ir a una URL en esta pestaña",
      ayuda: "Navega a una dirección web en la pestaña actual (acepta variables como {DNI}).",
      needsUrl: true,
    },
    input: {
      grupo: "Interacción",
      icono: "⌨️",
      label: "Escribir un dato en un campo",
      ayuda: "Completa un campo de texto con un dato del expediente activo.",
      needsTarget: true,
      needsValue: true,
      needsVariableChips: true,
      valueLabel: "Texto o variable a escribir",
      valuePlaceholder: "Ej: {DNI}",
    },
    click: {
      grupo: "Interacción",
      icono: "🖱️",
      label: "Hacer clic en un botón o enlace",
      ayuda: "Presiona el elemento elegido en la página.",
      needsTarget: true,
    },
    tecla_enter: {
      grupo: "Interacción",
      icono: "↵",
      label: "Presionar tecla Enter",
      ayuda: "Envía el formulario o ejecuta la búsqueda con Enter.",
      needsTarget: true,
      targetOptional: true,
    },
    wait_for_element: {
      grupo: "Control inteligente",
      icono: "👁️",
      label: "Esperar a que aparezca un elemento",
      ayuda: "Espera automáticamente hasta que la página cargue el elemento (mejor que una pausa fija).",
      needsTarget: true,
      needsTimeout: true,
    },
    if_exists: {
      grupo: "Control inteligente",
      icono: "🔀",
      label: "Condición: si existe un elemento",
      ayuda: "Permite saltar el siguiente paso o detener el flujo según aparezca un cartel o botón.",
      needsTarget: true,
      needsCondition: true,
    },
    esperar: {
      grupo: "Control inteligente",
      icono: "⏱️",
      label: "Esperar unos milisegundos",
      ayuda: "Pausa fija breve (ej: 1000 ms = 1 segundo).",
      needsValue: true,
      valueLabel: "Tiempo de espera (ms)",
      valuePlaceholder: "1000",
    },
    extraer_valor: {
      grupo: "Extracción a AMMER",
      icono: "🧲",
      label: "Leer un texto o número de pantalla",
      ayuda: "Captura un dato de la web para enviarlo luego a la ficha de AMMER.",
      needsTarget: true,
      needsAmmerField: true,
    },
    extraer_tabla: {
      grupo: "Extracción a AMMER",
      icono: "📊",
      label: "Leer una tabla completa",
      ayuda: "Captura filas y columnas de una tabla del portal externo.",
      needsTarget: true,
      needsAmmerField: true,
    },
    enviar_a_ammer: {
      grupo: "Extracción a AMMER",
      icono: "📡",
      label: "Enviar datos capturados a AMMER",
      ayuda: "Envía todos los datos leídos en pasos anteriores a la Ficha abierta en Simulador-Office.",
    },
    seleccionar_todo: {
      grupo: "Portapapeles",
      icono: "📐",
      label: "Seleccionar todo el campo",
      ayuda: "Selecciona el contenido completo del campo elegido.",
      needsTarget: true,
    },
    copiar: {
      grupo: "Portapapeles",
      icono: "📋",
      label: "Copiar valor del campo",
      ayuda: "Copia el contenido en memoria del flujo.",
      needsTarget: true,
    },
    pegar: {
      grupo: "Portapapeles",
      icono: "📥",
      label: "Pegar valor en un campo",
      ayuda: "Pega lo copiado previamente o una variable elegida.",
      needsTarget: true,
      needsValue: true,
      needsVariableChips: true,
      valueLabel: "Valor opcional (vacío = pega lo copiado)",
      valuePlaceholder: "Dejar vacío para pegar memoria o usar {DNI}",
    },
  };

  const PLANTILLAS_OFICIALES = [
    {
      id: "tpl_renaper_ejemplar",
      nombre: "Validar DNI en RENAPER (Mi Ejemplar)",
      descripcion: "Abre RENAPER en Vista Dividida y completa el DNI del expediente activo para consultar el ejemplar vigente.",
      sitio: "tramites.renaper.gob.ar",
      ambito: "plantilla",
      esPlantilla: true,
      pasos: [
        { tipo: "abrir_split", valor: "https://tramites.renaper.gob.ar/mi_ejemplar/", label: "Portal RENAPER Mi Ejemplar" },
        { tipo: "wait_for_element", selector: 'input[name*="dni"], input[id*="dni"], input[type="number"]', timeoutMs: 8000, label: "Campo DNI RENAPER" },
        { tipo: "input", selector: 'input[name*="dni"], input[id*="dni"], input[type="number"]', valor: "{DNI}", label: "Escribir DNI del socio" },
      ],
    },
    {
      id: "tpl_datuar_consulta",
      nombre: "Consultar Socio en Datuar",
      descripcion: "Abre Datuar en Vista Dividida, espera el buscador y escribe el DNI o CUIL del expediente activo.",
      sitio: "datuar.com",
      ambito: "plantilla",
      esPlantilla: true,
      pasos: [
        { tipo: "abrir_split", valor: "https://datuar.com/", label: "Portal Datuar" },
        { tipo: "wait_for_element", selector: 'input[type="search"], input[name*="dni"], input[placeholder*="DNI"], input[placeholder*="Buscar"]', timeoutMs: 8000, label: "Buscador Datuar" },
        { tipo: "input", selector: 'input[type="search"], input[name*="dni"], input[placeholder*="DNI"], input[placeholder*="Buscar"]', valor: "{DNI}", label: "Buscar por DNI" },
        { tipo: "tecla_enter", selector: 'input[type="search"], input[name*="dni"], input[placeholder*="DNI"], input[placeholder*="Buscar"]', label: "Ejecutar búsqueda" },
      ],
    },
    {
      id: "tpl_extraer_disponible",
      nombre: "Capturar Disponible y Enviar a AMMER",
      descripcion: "Plantilla base para leer un importe disponible de cualquier portal y enviarlo a la ficha de AMMER. Solo re-vinculá el elemento en pantalla.",
      sitio: "",
      ambito: "plantilla",
      esPlantilla: true,
      pasos: [
        { tipo: "extraer_valor", selector: "", valor: "disponible_sidecreer", campoAmmer: "prestamo.disponible_externo", label: "Dato Disponible (elegir en pantalla)" },
        { tipo: "enviar_a_ammer", label: "Enviar captura a Ficha AMMER" },
      ],
    },
  ];

  const PERFILES_OFICIALES = {
    auditoria: {
      nombre: "Auditoría / Riesgo",
      descripcion: "Respaldo completo silencioso incluyendo scoring y verificación documental.",
      config: {
        docs: { recibo: true, dni: true, mutuo: true, pagare: true, transferencia: true, scoring: true },
        fuentePrioritaria: "supabase",
        modoDescarga: "automatico_silencioso",
        notifWindows: true,
        forzarMayusculas: true,
        carpetaRaiz: "AMMER_LEGAJOS_AUDITORIA",
        patronCarpetas: "{CARPETA_RAIZ}/{MES_ANIO}/{ID_EXPEDIENTE} {NOMBRE_COMPLETO}",
        patronNombreArchivo: "{ID_EXPEDIENTE} {TIPO_DOC}.{EXT}",
      },
    },
    mesa_entradas: {
      nombre: "Mesa de Entradas",
      descripcion: "Guarda Recibo y DNI ordenados por mes y socio para recepción ágil.",
      config: {
        docs: { recibo: true, dni: true, mutuo: false, pagare: false, transferencia: false, scoring: false },
        fuentePrioritaria: "supabase",
        modoDescarga: "automatico_silencioso",
        notifWindows: true,
        forzarMayusculas: true,
        carpetaRaiz: "AMMER_MESA_ENTRADAS",
        patronCarpetas: "{CARPETA_RAIZ}/{MES_ANIO}/{NOMBRE_COMPLETO} - {DNI}",
        patronNombreArchivo: "{TIPO_DOC}_{DNI}.{EXT}",
      },
    },
    tesoreria: {
      nombre: "Tesorería / Liquidación",
      descripcion: "Descarga al liquidar con Mutuo, Pagaré y Comprobante de Transferencia.",
      config: {
        docs: { recibo: true, dni: true, mutuo: true, pagare: true, transferencia: true, scoring: false },
        fuentePrioritaria: "supabase",
        modoDescarga: "solo_al_liquidar",
        notifWindows: true,
        forzarMayusculas: true,
        carpetaRaiz: "AMMER_TESORERIA",
        patronCarpetas: "{CARPETA_RAIZ}/{MES_ANIO}/{ORGANIZACION}/{ID_EXPEDIENTE} {NOMBRE_COMPLETO}",
        patronNombreArchivo: "{ID_EXPEDIENTE} {TIPO_DOC}.{EXT}",
      },
    },
  };

  function resumirPaso(paso) {
    if (!paso || typeof paso !== "object") return "Paso sin configurar";
    const meta = TIPOS_PASO[paso.tipo] || { icono: "⚙️", label: paso.tipo || "Acción" };
    const destino = paso.label || paso.selector || "(sin elemento elegido)";
    switch (paso.tipo) {
      case "abrir_split":
        return `Abrir en Vista Dividida: ${paso.valor || "(sin URL)"}`;
      case "abrir_url":
        return `Ir a URL: ${paso.valor || "(sin URL)"}`;
      case "input":
        return `Escribir "${paso.valor || ""}" en ${destino}`;
      case "click":
        return `Clic en ${destino}`;
      case "tecla_enter":
        return `Presionar Enter${paso.selector ? " en " + destino : ""}`;
      case "wait_for_element":
        return `Esperar hasta ${Math.round((Number(paso.timeoutMs || paso.valor || 8000)) / 1000)}s por ${destino}`;
      case "if_exists": {
        const condTxt = paso.condicion === "no_existe" ? "Si NO existe" : "Si existe";
        const accMap = { continuar: "continuar", saltar_siguiente: "saltar siguiente paso", detener: "detener flujo" };
        return `${condTxt} ${destino} → ${accMap[paso.accionSi] || "continuar"}`;
      }
      case "esperar":
        return `Esperar ${Number(paso.valor || 1000)} ms`;
      case "extraer_valor":
        return `Leer dato "${paso.valor || "dato"}" de ${destino}`;
      case "extraer_tabla":
        return `Leer tabla "${paso.valor || "tabla"}" de ${destino}`;
      case "enviar_a_ammer":
        return "Enviar datos capturados a la Ficha AMMER";
      case "seleccionar_todo":
        return `Seleccionar todo en ${destino}`;
      case "copiar":
        return `Copiar desde ${destino}`;
      case "pegar":
        return `Pegar ${paso.valor ? '"' + paso.valor + '"' : "memoria"} en ${destino}`;
      default:
        return `${meta.label}${paso.selector ? " (" + destino + ")" : ""}`;
    }
  }

  const AmmerTheme = {
    current: "light",
    apply(theme) {
      const mode = theme === "dark" ? "dark" : "light";
      this.current = mode;
      document.documentElement.setAttribute("data-theme", mode);
      const btn = document.getElementById("btn_toggle_theme");
      if (btn) {
        btn.textContent = mode === "dark" ? "☀️" : "🌙";
        btn.title = mode === "dark" ? "Cambiar a Papel Blanco Mate" : "Cambiar a Papel Carbón Mate";
      }
      return mode;
    },
    init() {
      let fallback = "light";
      try {
        const ls = localStorage.getItem("ammer_paper_theme");
        if (ls === "dark" || ls === "light") fallback = ls;
      } catch (_e) {}
      this.apply(fallback);
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get({ ammerTheme: fallback }, (st) => {
          if (st && (st.ammerTheme === "dark" || st.ammerTheme === "light")) {
            this.apply(st.ammerTheme);
          }
        });
        if (chrome.storage.onChanged) {
          chrome.storage.onChanged.addListener((changes, area) => {
            if (area === "local" && changes.ammerTheme && changes.ammerTheme.newValue) {
              this.apply(changes.ammerTheme.newValue);
            }
          });
        }
      }
    },
    toggle() {
      const next = this.current === "dark" ? "light" : "dark";
      this.apply(next);
      try { localStorage.setItem("ammer_paper_theme", next); } catch (_e) {}
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ ammerTheme: next });
      }
      return next;
    },
  };

  root.AmmerCatalog = {
    VERSION: "4.0.0",
    VARIABLES,
    CAMPOS_FICHA,
    TIPOS_PASO,
    PLANTILLAS_OFICIALES,
    PERFILES_OFICIALES,
    resumirPaso,
    AmmerTheme,
  };
})(typeof window !== "undefined" ? window : globalThis);
