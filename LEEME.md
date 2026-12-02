# Mi Salón – App de citas para salón de belleza

App web instalable (PWA): en Android se instala desde Chrome y queda con ícono propio, pantalla completa y funciona sin internet. No necesita servidor ni base de datos; los datos se guardan en el teléfono.

## Qué hace
- **Hoy**: citas del día, próxima cita con cuenta regresiva, ingresos estimados y avisos de citas sin marcar.
- **Nueva cita (botón ＋)**: elegir cliente (o crear uno nuevo ahí mismo), servicios y productos, fecha y hora. Los horarios ocupados se tachan solos según la duración de los servicios. Calcula el total y la duración.
- **Detalle de cita**: marcar como atendida o cancelada, editar, enviar recordatorio por **WhatsApp** al cliente, llamar y **agregar a Google Calendar**.
- **Agenda**: tira de días con puntos donde hay citas y el porcentaje de ocupación del día.
- **Clientes**: buscador, historial, total gastado, días sin venir y un botón de WhatsApp. Si el cliente lleva más de 25 días sin venir, el mensaje es de "te extrañamos".
- **Servicios / Productos**: catálogo editable con precio, duración e ícono.
- **Avisos 🔔**: notificación X minutos antes de cada cita y un resumen al abrir la app cada día.
- **Ajustes**: nombre del salón, logo, color, horario, intervalo de citas, minutos del aviso, respaldo y restauración de datos.

Para enseñarla a posibles clientes, cambia el nombre, el logo y el color en **Ajustes** y la app queda con la marca de su salón.

## Cómo probarla en la computadora
Abre `index.html` con doble clic en Chrome. Los avisos y la instalación solo funcionan cuando la app está publicada (ver abajo).

## Cómo instalarla en Android (gratis)
Para que Android la deje instalar, la app tiene que estar en internet con **https**. Lo más fácil es GitHub Pages:

1. Crea una cuenta gratis en github.com.
2. Crea un repositorio nuevo, por ejemplo `mi-salon`, de tipo público.
3. Toca **"uploading an existing file"** y arrastra **todo el contenido** de esta carpeta, incluida la carpeta `icons`. Luego toca **Commit**.
4. Ve a **Settings → Pages**, en *Branch* elige `main` y la carpeta `/ (root)`, y guarda.
5. En 1 o 2 minutos aparece el enlace: `https://TU-USUARIO.github.io/mi-salon/`.
6. Abre ese enlace en **Chrome en el teléfono**, toca el menú ⋮ y elige **"Instalar app"** (o "Agregar a pantalla principal").
7. Abre la app, toca **Activar** avisos y acepta el permiso.

### Si se quiere un APK (para Play Store o para pasarlo por WhatsApp)
Con la app ya publicada, entra a **pwabuilder.com**, pega el enlace y elige **Android → Generate**. Te da un APK gratis.

## Importante sobre los avisos
- Los avisos salen mientras la app está abierta o se usó hace poco. Si el teléfono la cierra por completo, Android puede no avisar a tiempo.
- Para un aviso **seguro** aunque la app esté cerrada, usa el botón **"Agregar a Google Calendar"** en cada cita.
- Los datos viven en ese teléfono. Usa **Ajustes → Respaldar** de vez en cuando.

## Archivos
- `index.html`: estructura de la app
- `styles.css`: diseño
- `app.js`: toda la lógica (citas, clientes, avisos)
- `manifest.json`: datos para instalarla como app
- `sw.js`: funcionamiento sin internet y notificaciones
- `icons/`: íconos de la app
