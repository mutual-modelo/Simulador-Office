# Extensión Chrome AMMER — Panel Lateral, Flujos y Respaldo (v4.0.0)

## Novedades de v4.0.0
- **Panel Lateral persistente (`Side Panel`)**: Al hacer clic en el ícono de AMMER (o presionar `Alt+A`), el asistente permanece abierto junto a la página web para que nunca se cierre mientras grabás flujos o elegís elementos en pantalla.
- **Diseño Papel Mate sincronizado**: Se adapta automáticamente al modo Claro (Papel Blanco Mate) u Oscuro (Papel Carbón Mate) de Simulador-Office, con botón rápido de cambio en el encabezado.
- **Constructor Visual de Flujos y Depurador en vivo**:
  - Grabador Inteligente v2 que detecta automáticamente `{DNI}`, `{CUIL}`, `{NOMBRE}`, `{CBU}` y `{TARJETA_SIDECREER}` mientras trabajás.
  - Selector visual **🎯 Elegir elemento en pantalla** sin ventanas `prompt()` molestas.
  - Pasos inteligentes: **Esperar a que aparezca un elemento (`wait_for_element`)**, **Condición si existe (`if_exists`)**, reintentos automáticos y depuración **Paso a paso** con botón **🎯 Re-vincular elemento** si falla un paso.
  - 3 plantillas oficiales listas de fábrica (RENAPER Mi Ejemplar, Datuar y Captura de Disponible → AMMER).
- **Integraciones de Escritorio en acordeón**: Power Automate Desktop y AutoHotkey (`.ahk`) ordenados dentro del acordeón `Integraciones de Escritorio · Avanzado`.

## Instalación en PC de Oficina (Google Chrome / Edge)
1. Descargá y descomprimí `ammer-extension-v4.0.0.zip` en una carpeta fija de tu PC (ejemplo: `C:\AMMER\extension-ammer`).
2. Abrí Google Chrome y entrá a `chrome://extensions/`.
3. Activá **Modo de desarrollador** (arriba a la derecha).
4. Hacé clic en **Cargar descomprimida** y elegí la carpeta que contiene `manifest.json`.
5. Fijá el ícono **Asistente AMMER** en la barra superior de Chrome.

## Empaquetado `.zip`
```bash
cd extension-ammer && zip -r ../downloads/ammer-extension-v4.0.0.zip .
```
