# Revisión del Gestor UTC V0.7
Las dos carpetas contienen el código publicado el 11 de diciembre de 2026.
- gestor_completo: demo con todos los perfiles. https://gestor-utc-v07.shkestudios.chatgpt.site/
- campus_operaciones: mismo gestor, con selector limitado a Director de campus y Operaciones. https://utc-campus-operaciones.shkestudios.chatgpt.site/

## Por dónde empezar
En cada edición, dist/index.html contiene navegación, asistencia e indicadores. dist/postventa.js contiene el seguimiento por campus y dist/equipo.js las salas, tareas y vista ejecutiva. worker.mjs atiende las solicitudes de sincronización y drizzle/ contiene el esquema D1. build.py genera dist/server/index.js a partir de esas fuentes. Para interactuar con la sala compartida, usar el sitio publicado; abrir el HTML como archivo local no proporciona el servicio de datos.

## Encargo sugerido para Gemini Neon
Revisa ambos perfiles externos y el recorrido completo del supervisor. Contrasta los indicadores con el universo de cada filtro y evento. Evalúa navegación móvil, teclado, asignaciones, persistencia, conflictos entre sesiones y separación de perfiles. Para cada hallazgo entrega pantalla o archivo, pasos reproducibles, impacto y corrección propuesta. Distingue observaciones verificadas de hipótesis. Son prototipos públicos con datos ficticios y perfiles simulados. La edición externa tiene su propio almacenamiento; el paquete contiene código y esquema, sin exportaciones de salas.
