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
