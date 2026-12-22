# Registro de cambios

## 2026-12-22 — Nueva portada de inicio
- index.html rehecho según el diseño, con barras superior e inferior fijas.

## 2026-12-22 — Cómics: viñetas redimensionables
- En «Seleccionar» se arrastra la raya entre viñetas. Botón «Igualar viñetas».
- Corregido el error de «Eliminar objeto» sin nada seleccionado.
- Probado en Chromium (ratón y táctil emulado). No probado en iPhone.

## 2026-12-21 — Revisión GRAFFITI WORLD
- Separada la clave de preferencias de GRAFFITI WORLD de la del editor 3D.
- Añadida apertura y reproducción de vídeo local en REAL WORLD, sin fingir
  que forma parte de una biblioteca validada o que dispone de tracking.
- Añadida edición de parámetros de cámara: nombre, posición, yaw, pitch, FOV,
  duración y velocidad.
- Añadida previsualización animada interpolada entre cámaras y control para
  detenerla. No genera vídeo final.
- Ampliado el guardado local del mundo para incluir la escena, cámaras,
  cámara activa y PNG del graffiti cuando está guardado.
- Actualizados LEEME.txt y PROMPT_CONTINUACION.txt con estado y limitaciones.
- No se ha añadido motor 3D externo, API de IA, vídeos de catálogo ni tracking.


## 2026-12-21 — Continuación de 3D WORLD y REAL WORLD
- Añadida duplicación y giro incremental de objetos; posición X/Z editable.
- Añadida aplicación y retirada del PNG guardado en GRAFFITI LAB sobre la cara
  frontal de edificios y muros, mediante dos triángulos con transformación
  afín en Canvas 2D.
- El export JSON incluye escena, cámaras, cámara activa y PNG del graffiti para
  facilitar el traslado del proyecto.
- La ficha de vídeo local muestra resolución y duración obtenidas del elemento
  de vídeo una vez cargados sus metadatos.
- No se declara textura UV, tracking, render 3D WebGL ni exportación de vídeo.

## 2026-12-21 · Iteración WebGL de GRAFFITI WORLD
- Añadido `motor/gw-three.js`, adaptador Three.js r160.1 para renderizar
  geometría 3D real mediante WebGL, con profundidad, perspectiva, iluminación
  hemisférica/direccional, sombras y suelo.
- Migrada la visualización de edificios, muros y calles a mallas 3D. Las
  vistas de 3D WORLD y CAMERA STUDIO utilizan la misma escena compartida y
  diferentes cámaras.
- Añadida selección de objetos mediante raycasting WebGL. Se mantiene la
  interacción táctil de órbita existente.
- El PNG de GRAFFITI LAB se aplica como textura transparente sobre una malla
  frontal asociada al objeto, en lugar de dibujarse mediante triángulos Canvas.
- Se conserva el visor Canvas anterior como fallback explícito si no carga
  Three.js o WebGL no está disponible.
- Dependencia Three.js r160.1 cargada desde jsDelivr; requiere conexión a
  internet para el motor WebGL. No se ha incluido el paquete vendorizado.
- Verificación: `node --check` sobre `gw-three.js`, `graffiti-world.js`,
  `core.js` y `universal.js`. La prueba headless de Chromium no pudo completar
  la inicialización de GPU/WebGL en el entorno de ejecución; no se declara
  prueba visual ni compatibilidad física verificada.
