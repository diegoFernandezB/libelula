# Libélula — interfaz inicial · versión 2

Interfaz React + TypeScript + Vite para el proyecto personal Libélula.

## Ejecutar en desarrollo

Desde esta carpeta:

```bash
npm install
npm run dev
```

Comprobar calidad y compilación:

```bash
npm run lint
npm run build
```

## Identidad visual incorporada

- Logotipo vectorial de libélula, basado en la dirección visual «Doble vuelo».
- Paleta de marca: violeta profundo `#65528F`, lavanda `#8D82BC`, turquesa `#70B8B2`, agua `#B6DCD4` y champagne `#D7AD73`.
- Biblioteca oficial de iconos: `lucide-react` (Lucide).
- Tema automático, claro y oscuro.
- Navegación principal: Home, Registrar, Alimentos y Analítica.
- Acceso a Mi espacio desde el perfil en el encabezado y en la parte inferior de la navegación lateral.
- Mi espacio con seis apartados: Mi perfil, Apariencia, Preferencias, Configuración, Datos y respaldo y Acerca de Libélula.

## Alcance conservado de la etapa

- Home con información ficticia claramente identificada.
- Registro de insulina rápida con bolo alimentario y corrección en una misma operación visual.
- Detalle de comida con alta y eliminación de alimentos, confirmación de estimaciones y total de carbohidratos confirmados.
- Diseño responsive con prioridad móvil.

## Limitaciones deliberadas

- Los datos son ficticios y se usan solo para demostrar la interfaz.
- Los cambios se mantienen en memoria durante la sesión; no hay persistencia.
- No se calcula ni recomienda dosis de insulina.
- No se conecta el motor Python, API, base de datos ni servicios externos.
- Mi perfil, preferencias, datos/respaldo y acerca de Libélula se muestran como estructura; sus funciones se desarrollarán posteriormente.
- Las pantallas completas de glucemia, basal, actividad y analítica real quedan pendientes.

Esta carpeta es una entrega independiente. No contiene `node_modules` y no modifica el repositorio original.

> Nota de instalación de esta versión: ejecutar `npm install` la primera vez para incorporar Lucide y actualizar el archivo de bloqueo. En ejecuciones posteriores se podrá utilizar `npm ci`.


## Cambios sobre v1.3 (8 dic 2026)

- **Home = chat.** Sin dashboard: tras la animación de la libélula (según el mood activo), Libélula presenta el resumen del día dentro de la conversación, con accesos rápidos. Los datos que no existen se muestran como «sin registro» o «no calculable», nunca como 0.
- **Navegación en la barra superior** (Home, Alimentos, Registrar, Analítica, Ejercicios) y botón **Volver** en todas las vistas. En móvil se mantiene la barra inferior.
- **Mi espacio** unificado: pestaña *General* (perfil, apariencia, preferencias, configuración, datos) y pestaña *Moods*.
- **Libélula Moods** (Luk, Glik, Gluk): selector completo en Mi espacio y cambio rápido en el chat. Las sugerencias de mood solo se hacen con tu autorización, con 48 h de espera tras rechazar y se suspenden ante alertas críticas.
- **Ejercicios**: catálogo abierto de wger (solo nombres y cómo se hacen; solo se envía lo que buscas).
- **Datos guardados en el dispositivo** (IndexedDB, versión 3): operaciones del chat, lecturas importadas por CSV, ajustes y recordatorios (base, sin interfaz todavía).
- **Correcciones**: 3 nombres con mayúsculas que rompían el build en Linux/CI, y `Chatbot.css` (en v1.3 tenía otros nombres de clase y el chat perdía su estilo).

### Dónde se editan los valores manuales
- `src/config/appRules.ts`: mínimo de lecturas, tendencia, alertas críticas, sugerencias de mood.
- `src/moods/moods.ts`: colores, ritmo y textos de cada mood.
- `src/exercises/wger.ts`: dirección de la API de ejercicios (`WGER_BASE`).

Comandos: `npm ci`, `npm run dev`, `npm run lint`, `npm test`, `npm run build`.
Pendiente conocido: la fecha de la barra superior es un texto fijo.
