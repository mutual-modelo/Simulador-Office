# DESIGN.md — Mutual Modelo (Simulador-Office & Ecosistema AMMER)

> Especificación de diseño en texto plano (formato inspirado en `VoltAgent/awesome-design-md`) para garantizar consistencia visual, usabilidad y accesibilidad en toda la interfaz HTML/CSS/JS vanilla de **Mutual Modelo**.

## 1. Identidad Visual y Arquitectura
- **Stack UI:** HTML5 semántico, CSS vanilla (`src/styles/simulador.css`), JavaScript modular sin frameworks pesados (`js/*.js`).
- **Personalidad:** Fintech institucional confiable, limpia, de alta legibilidad financiera y baja carga cognitiva.
- **Regla de Color 60–30–10:**
  - **60% Neutros / Superficies:** `--bg-body: #f4f6f9`, `--bg-surface: #ffffff`, `--bg-subtle: #f8fafc`.
  - **30% Estructura / Secundario:** `--color-primary: #0f2744`, `--border-color: #cbd5e1`, `--text-main: #0f172a`, `--text-muted: #475569`.
  - **10% Acento / Acción:** `--color-brand-blue: #135596`, `--color-brand-blue-dark: #0c3966`.

## 2. Tokens de Diseño (`:root` en `src/styles/simulador.css`)
- **Tipografía:**
  - UI / Cuerpo: `--font-sans: 'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
  - Importes / Códigos / DNI / CBU: `--font-mono: 'JetBrains Mono', monospace` + clase `.tabular-nums` (`font-variant-numeric: tabular-nums`) **obligatoria** en todo valor numérico financiero o identificatorio.
- **Semántica Financiera y WhatsApp:**
  - Cuota / Éxito: `--cuota-color: #059669`, `--cuota-bg: #ecfdf5`, `--cuota-border: #10b981`
  - Neto / Informativo: `--neto-color: #135596`, `--neto-bg: #eff6ff`, `--neto-border: #3b82f6`
  - Capital / Advertencia: `--capital-color: #d97706`, `--capital-bg: #fffbeb`, `--capital-border: #f59e0b`
  - Total / Neutro: `--total-color: #1e293b`, `--total-bg: #f8fafc`, `--total-border: #cbd5e1`
  - WhatsApp ARM: `--wa-header-bg: #075e54`, `--wa-accent: #25d366`, `--wa-bubble: #dcf8c6`
- **Semántica Única de 4 Estados (`.badge-status`):**
  1. **Verde:** Aprobado / Válido / Acreditado / Resuelto / Liquidado.
  2. **Ámbar:** En análisis / Observado / Por vencer / Pendiente.
  3. **Rojo:** Rechazado / Mora / Inválido / Vencido.
  4. **Azul / Neutro:** Informativo / Borrador / En curso.

## 3. Reglas de Layout y Anti-Saturación (3–5–1)
- **Retícula de 8px:** márgenes, paddings y gaps en múltiplos de `8px` (`8px`, `12px`, `16px`, `24px`).
- **Máximo 3 KPIs** visibles arriba por tarjeta o vista.
- **1 CTA primario claro** por fila o tarjeta (`Ver Ficha` + menú `⋮` para acciones secundarias en tablas CRM).
- **Progressive Disclosure:** detalles técnicos, filtros avanzados o configuraciones secundarias dentro de acordeones `<details class="ui-accordion">` cerrados por defecto.
- **Responsive + Split View:** soportar escritorio (`1280px–1440px`), móvil y **ventanas divididas (Split View)** sin scroll horizontal (`overflow-x: clip`).

## 4. Principios UX y Accesibilidad (WCAG 2.1 AA)
- **Contraste mínimo:** `>= 4.5:1` en texto normal y `>= 3:1` en texto grande/iconos activos.
- **Semántica HTML y ARIA:**
  - Un único `<h1>` principal visible o accesible por vista, jerarquía de headings sin saltos abruptos.
  - Todo `<input>`, `<select>` y `<textarea>` con `<label for="...">` o `aria-label` explícito.
  - Todo botón solo-icono con `aria-label` y `title` descriptivo.
  - Modales con `role="dialog"`, `aria-modal="true"` y soporte de cierre con `Esc`.
- **Feedback y Estados Vacíos:** usar `.ui-skeleton` durante cargas y *empty states* con explicación + CTA directo.
- **Auditoría automatizada:** ejecutar `node --test tests/a11y_axe.test.mjs` (`axe-core`) antes de cada merge.

## 5. Reglas Operativas e Invariantes Legales
- **Google Drive en MAYÚSCULAS:** normalizar todo nombre de archivo a `.toUpperCase()` (`normalizarNombreArchivoDrive`).
- **Simulador (`#view-simulador`):**
  - Preservar textuales e íntegros los avisos legales (INAES, Sidecreer decimales, Municipales 12/24c).
  - La tabla *Planes y Alternativas de Cuotas Disponibles* mantiene **3 columnas** (`Monto a Entregar`, `Cantidad de Cuotas`, `Monto de Cuota`), sin exponer `TNA Ref.` ni `TEM` a roles no-Admin.
- **Confirmación en 2 pasos:** nunca ejecutar bajas o cambios críticos irreversibles en un solo clic.

## 6. Reglas Anti-Slop y Patrones UX/UI v3 (Curaduría)
- **Anti-Slop (`ui-skills` / `impeccable`):**
  - Prohibido *glow* decorativo innecesario en botones o tarjetas, degradados oscuros pesados en cabeceras de módulos o copias de relleno (*lorem ipsum*).
  - **Estabilidad de layout (Ley de Fitts):** los botones y barras de herramientas nunca deben cambiar de ancho ni desplazar controles vecinos al pasar el cursor.
  - Respetar `prefers-reduced-motion: reduce` en toda transición.
- **Arquitectura de Navegación (5 Dominios + Topbar Compacta):**
  - Sidebar agrupado por dominio (*Inicio*, *Operaciones*, *Asociados y Legajos*, *Evaluaciones y Cartera*, *Ecosistema y Canales*, *Soporte*).
  - Topbar con máximo 4 controles visibles (`Buscar Ctrl+K` solo Admin, `? Guía rápida`, `Notificaciones` y popover `⚙️ Herramientas` que agrupa Extensión, PWA, Tema y Centro de Ayuda).
  - Evaluaciones (`CUAD`, `FEDEM`, `SIDECREER`) abren en **modo enfocado** sin doble sidebar redundante.
- **Patrones Aprobados de Acompañamiento:**
  - **Inicio · Centro de Mando (`#view-inicio`, inspiración Mandate + Relay):** 3 KPIs ejecutivos, hasta 4 chips de acción rápida por rol, cola *«Esperando tu acción»* con 1 CTA directo por fila y tarjeta de *«Siguiente paso sugerido»*.
  - **Drawer Lateral 360° (inspiración Vela):** vista rápida con avatar determinístico estilo **Inkfolk** (`renderAvatarInkfolkSvg`), copia de DNI en 1 clic y mini-timeline sin perder el scroll de la tabla.
  - **Barra de Acción Sugerida (inspiración Tally):** resumen accionable encima de lotes/evaluaciones.
  - **Guía Rápida Contextual (`abrirGuiaRapidaContextual`):** botón `?` en topbar con 3 pasos operativos específicos de la pantalla activa.

