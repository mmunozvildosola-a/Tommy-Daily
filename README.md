# Daily Bois

Clasificación pública en español para Daily Orbs, Krillion, MapTap y Magnitudle (Size It Up). Next.js + Supabase + Vercel, sin unificar puntajes.

## Funciones
- Tablas independientes: diaria e histórica por puntaje original acumulado, mensual y anual por puntos de liga. Récord individual del mes, año e histórico, partidas y promedio informativos.
- Orbs: solo orbes ganados (0–12), sin corazones perdidos. Krillion y MapTap: puntaje original. Size It Up: 0–500. Connections excluido.
- Un resultado por jugador, juego y fecha/puzzle. Duplicado idéntico no se repite; conflicto no sobrescribe el original.
- Texto compartido u OCR local en el gateway de WhatsApp. Solo se persiste puntaje y metadatos, no el mensaje o imagen.
- Lectura pública sin cuenta. Escritura autenticada y limitada a jugadores habilitados; todos los identificadores reales son privados. Solo alias aprobados aparecen en clasificaciones públicas y reportes.

## Desarrollo
Node.js 22 o posterior, npm. Ejecuta `npm ci`, `npm test`, `npm run dev`. Sin variables de entorno se usa demo ficticia y temporal. `npm run build` genera la versión de producción. El worker y modelo inglés de OCR se copian desde dependencias fijadas al compilar, sin CDN en ejecución. No se requiere Puppeteer.

## Supabase
Proyecto existente: la migración inicial `supabase/schema.sql` fue aplicada al proyecto Tommy & Daily. No volver a ejecutarla sobre el proyecto existente. Las tres tablas tienen RLS, sin políticas directas para anon/authenticated deliberadamente. Solo el backend puede leer o modificar datos usando credenciales de servidor.

En Authentication, deshabilita altas públicas; crea cuentas de jugadores manualmente. En players, asigna un alias (name), auth_user_id cuando corresponda y whatsapp_id al vincular el transporte. No uses teléfonos o correos como alias. Marca published=true solo cuando el jugador haya consentido la publicación de su alias y estadísticas. Los UUID internos, identificadores de WhatsApp y auth nunca se incluyen en la API pública; public_id es un UUID distinto y aleatorio. No se crean registros de jugadores ficticios en producción.

Verifica los números de puzzle y sus fechas reales antes de comenzar. Los anclajes existentes son Krillion #162 y Magnitudle #137 el 24-12-2026 (configurables); la aplicación presupone un puzzle diario. Se aceptan resultados de hasta 30 días antes, no futuros.

## Vercel Hobby (gratis)
Importa el repositorio en https://vercel.com/new en el plan Hobby personal. Configura Next.js, Node.js 22+, y comandos por defecto. No actives planes de pago. Usa las variables de .env.example como guía en Environment Variables, no en Git:
- NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: URL y clave publicable del proyecto.
- SUPABASE_SECRET_KEY: clave privada del servidor (nunca NEXT_PUBLIC ni en un repositorio).
- GATEWAY_TOKEN: secreto aleatorio de al menos 32 caracteres, y WHATSAPP_GROUP_ID: grupo permitido. Mantener vacíos hasta conectar WhatsApp.

Sin las claves de Supabase se muestra demo; no es un despliegue real. El dashboard público es de solo lectura y no muestra acceso de jugadores. No almacenes datos personales o secretos en el repositorio.

## WhatsApp: interfaz de transporte
La API POST /api/gateway acepta {groupId,senderId,text,ocr} con Authorization: Bearer GATEWAY_TOKEN. Requiere identificador exacto del grupo y del jugador autorizado. El transporte debe descartar mensajes ajenos al grupo y efectuar OCR si recibe imagen, antes de llamar al endpoint. No se guarda el texto original.

El módulo lib/report.js exporta reportTick para un transporte persistente. Proporciona baseUrl, token, groupId y sendText(groupId,text); llama una vez por segundo entre 23:56 y 23:59:30 hora de Santiago, sin llamadas concurrentes del mismo proceso. El servidor elige y persiste un instante aleatorio entre 23:57:00 y 23:59:30 inclusive (America/Santiago, horario de verano incluido). POST /api/gateway/report con {action:"claim",groupId} obtiene el reporte solo si ha llegado su hora. Envía el texto por WhatsApp y confirma con {action:"ack",groupId,claimId}. El reporte contiene top tres de cada juego para el día; empates en tercer lugar se incluyen. Se omiten alias no publicados. El claim es atómico y no se reintenta automáticamente: si falla el envío o la confirmación, revisar el estado y verificar manualmente en el grupo antes de cualquier reenvío. No enviará deliberadamente después de la ventana; latencia de red y entrega por WhatsApp impiden prometer precisión absoluta.

El gateway local con el SIM dedicado se ejecuta en un PC siempre encendido; se han probado los cuatro juegos en el grupo de prueba. Las reacciones nuevas y el reporte automático requieren validación en vivo. Vercel Hobby no debe usarse como proceso de WhatsApp permanente ni como temporizador de segundos. No activar un servicio pagado; probar primero con transporte local o una opción gratuita confirmada. Nunca compartir QR, credenciales ni archivos de sesión.

## Registro automático por WhatsApp
Aplica `supabase/whatsapp_registration.sql` después del esquema inicial. En el grupo autorizado, activa WHATSAPP_AUTO_REGISTER=true en el servidor solo tras informar a los participantes sobre la tabla pública y obtener su acuerdo. El primer resultado válido crea un jugador con su nombre de perfil si es apto como alias; en caso contrario asigna un alias aleatorio. `!register Nombre` o `!registro Nombre` crea o cambia el alias de ese remitente sin borrar puntajes. El nombre de perfil no reemplaza un alias existente. Los IDs privados y variantes LID se vinculan en la tabla privada whatsapp_identities.

### Reacciones de WhatsApp
- ✅ Resultado nuevo guardado o registro/cambio de alias exitoso.
- 🌀 Resultado reconocible pero ilegible o error temporal.
- ❌ Resultado duplicado, en conflicto o rechazado; alias rechazado.
- Sin reacción a conversaciones normales ni imágenes que no se puedan identificar como resultados.

## Comandos del grupo
`!help`, `!daily` (top 3), `!monthly` y `!yearly` (clasificaciones completas), `!stats` (estadísticas propias del mes y año), `!records` (récords de esos tres períodos) y `!web` (dashboard). Los comandos responden en el grupo autorizado, sin modificar puntajes ni crear perfiles. !stats solo resuelve la identidad privada del remitente; si no está vinculado, pide registro o ayuda del administrador. No altera el reporte automático. Los comandos de registro siguen reaccionando con ✅ al completarse.

## Puntos de liga
Las clasificaciones mensuales y anuales suman 10 puntos por partida válida y 10 por cada jugador con puntaje original estrictamente inferior en el mismo juego y fecha de Santiago. Los empates no cuentan como victorias; jugar solo da 10 puntos. Los resultados históricos se recalculan sin modificarlos. Los registros diarios conservan los puntajes originales; el Histórico se ordena por primeros lugares y podios. Promedio, mejor puntaje y récords siempre usan la escala original. `!stats` muestra solo mes y año, partidas, Avg y mejor puntaje. Aplica `supabase/league_points.sql` al proyecto existente antes de desplegar; agrega una función de lectura exclusiva del servidor y no modifica datos.

## Perfiles y estadísticas avanzadas
Aplica `supabase/player_stats.sql` después de las migraciones anteriores. La página de inicio abre Hoy; los alias publicados enlazan a su perfil mediante public_id. El perfil muestra resumen histórico y estadísticas por juego (mes, año, histórico), gráficos de puntaje original y duelos directos. Las victorias y podios incluyen empates, pero excluyen partidas sin rivales. Las rachas cuentan días consecutivos, no partidas. Las estadísticas originales no usan puntos de liga.
MapTap y Size It Up guardan cinco puntuaciones de ronda opcionales solo cuando coinciden con el resultado original; no sobrescriben datos previos. MapTap consulta el archivo público de días anteriores para clasificar las rondas por continente. Las ubicaciones ambiguas se omiten y se indica cobertura; no se guardan respuestas, historias ni texto original. La consulta se realiza en segundo plano tras registros de MapTap o la confirmación del reporte; si falla, se reintenta a partir del día siguiente. Las categorías de Daily Orbs no se calculan sin datos fiables.

## Promedios de Daily Orbs por color
Aplica `supabase/orbs_color_stats.sql` después de `player_stats.sql`. Los textos compartidos y capturas con cuatro filas verificadas pueden guardar cuatro valores de 0 a 3 (naranja, verde, azul, morado), cuyo total debe coincidir con el puntaje original. Los resultados sin desglose quedan fuera del promedio por color; no se consideran ceros. Un duplicado exacto puede completar el desglose que falta, pero no modificar datos previos. Para obtener colores de imágenes, actualiza también el gateway local.

## Clasificación histórica
Aplica `supabase/historical_rankings.sql` después del esquema inicial. El Histórico ordena por primeros lugares (🥇) y, en empate, por podios (🏅). Solo cuentan días con al menos dos participantes publicados del mismo juego; las posiciones empatadas comparten el logro y los primeros lugares también cuentan como podios. No se modifica ningún resultado original. Mes y Año conservan los puntos de liga; Hoy y los récords conservan los puntajes originales.
