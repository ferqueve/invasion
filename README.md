# Guerreros del Olimpo: Invasión — 2.16.0

Minijuego de acción y supervivencia desarrollado por **DisenoIT** (Fernando Quevedo). Una nueva identidad mitológica con recursos gráficos originales generados para este proyecto, conservando el motor Phaser 3.55.2 y el sistema de fases y publicidad de la versión anterior.

## Novedades 2.16.0 — Guerreros del Olimpo

- Tres guerreros permanentes desbloqueables al **reclamar** misiones heroicas: Talos (Voluntad inquebrantable, ganar sin revivir; 18% de reducción de daño, más lento), Selene (Azote de la plata, 100 enemigos de plata; alcance 380 en vez de 300), Orion (Guerrero intocable, tres victorias con salud ≥80; 2 de daño, menor velocidad/cadencia y alcance). Valores iniciales sujetos a balance.
- Aster y Nerea siguen disponibles para todos. El desbloqueo pertenece a la identidad del navegador ya existente; no requiere registro. Las recompensas reclamadas antes de esta actualización cuentan. El servidor valida las misiones reclamadas al registrar puntuación y trayectoria. Sin alias, sin conexión inicial al perfil, en local o en edición portal, solo se pueden elegir los guerreros básicos. No se puede recuperar la identidad si se borra el almacenamiento.
- Ocho guerreros (cinco jugables y tres enemigos) con seis fotogramas de marcha dibujados. El jefe tiene 35 posiciones: respiración 4, marcha 8, ataque 6, daño 3, preparación 4, guardia 4 y derrota 6. El resto conserva animaciones procedurales de respiración, ataque e impacto sobre el arte actualizado. Las imágenes han sido generadas para este proyecto; pueden presentar pequeñas diferencias de pose, proporción o diseño respecto del arte previo.
- Atlas WebP adicional y sprites estáticos de los nuevos guerreros; reproducidos con el reloj del juego. El escudo, daño, colisión y la transición conservan su lógica. La derrota es solo visual; el enemigo se elimina inmediatamente. Paseo compartido acepta los nombres y avatares nuevos (la sala social no autentica sus apariencias).
- El ranking conserva una marca por identidad, muestra el personaje que obtuvo el récord y no cambia por una partida de menor puntaje. Se mantiene toda XP, historial y reclamaciones existentes. Se añade una columna de compatibilidad por tabla, sin reconstruirlas.

### Despliegue 2.16.0 (sobre 2.15.0, en orden)

1. Hacer un respaldo de D1 (exportación o Time Travel disponible en Cloudflare). En D1 > olimpo-db > Console, verificar `PRAGMA table_info(invasion_records);` y `PRAGMA table_info(invasion_profile_runs);`. Ejecutar `cloudflare/06_guerreros.sql` **una sola vez**: contiene dos ALTER TABLE aditivos. Si una columna hero_name ya existe, ejecutar solo el ALTER que falte. No ejecutar DROP ni eliminar registros.
2. En Workers & Pages > olimpo-api > Edit code, reemplazar por completo los tres bloques ya desplegados con el contenido de `cloudflare/ranking-v2.js`, `cloudflare/profile-v1.js` y `cloudflare/missions-v1.js`, respectivamente. **No agregarlos duplicados.** Mantener export default, las rutas existentes, presencia y demás handlers. No se agregan rutas ni bindings. Deploy.
3. En olimpo-paseo, actualizar `paseo-worker/src/index.js` (Worker independiente; si se usa Wrangler, desde esa carpeta ejecutar `npx wrangler deploy`). Mantener la configuración y el Durable Object existente; no crear un objeto nuevo.
4. Copiar el contenido del ZIP sobre el repositorio de Invasión y publicar Pages. No se cambia CNAME ni settings.js. No borrar imágenes antiguas.
5. Verificar: ranking anterior intacto, Mi trayectoria y Oráculo; reclamar una de las tres misiones y comprobar que el guerrero se habilita; elegirlo, jugar, comprobar la identidad/nombre y que otro jugador lo vea en el Paseo. Un récord inferior no sustituye al anterior. Confirmar animación del jefe y rendimiento en móvil. Las pruebas automatizadas ejecutadas localmente no sustituyen la prueba de Cloudflare y móvil real.

Commit sugerido: `feat: v2.16.0 - guerreros desbloqueables y animaciones de combate`.

## Novedades 2.15.0 — Las misiones del Oráculo

- Tres desafíos diarios, con tres conjuntos rotativos compartidos por todos los jugadores. Se renuevan a las 00:00 UTC (el panel muestra el horario local). Los desafíos cuentan las partidas registradas durante el día UTC, incluso varias partidas; si una partida se sincroniza tarde, corresponde al día en que el servidor la registra.
- Seis misiones heroicas permanentes: vencer sin revivir, ganar con Aster, ganar con Nerea, derrotar 100 guerreros de plata, ganar tres veces con al menos 80 de salud, y ganar veinte partidas.
- Las misiones se siguen automáticamente; no hay obligación de aceptarlas antes de jugar. El progreso se calcula en el Worker a partir de los registros de partidas de 2.14.0. Las heroicas reconocen el historial guardado. Los desafíos diarios deben reclamarse antes de su renovación; no se pierde XP ya ganada.
- El jugador abre el panel desde Mi trayectoria, en el Oráculo del Paseo libre o con el botón Ver misiones junto a las bendiciones durante el descanso. Las bendiciones y el portal conservan sus reglas. El panel pausa la interacción y no avanza el reloj ni cambia el puntaje.
- Recompensas: 80–150 XP por diaria; 200–700 XP por heroica. La XP se acredita con una reclamación única por identidad, misión y período, mediante trigger SQLite. Los personajes desbloqueables quedan para 2.16.0; los identificadores permanentes de las heroicas permitirán asociarlos posteriormente.
- Se mantiene el modo privado sin alias. Consultar misiones con alias puede crear la identidad antes de iniciar la partida, pero no publica un puntaje. Se guardan la huella de identidad y los registros de recompensas; no se envía la identidad al Paseo.
- Solo se verifica la coherencia de las partidas registradas, no el combate real. No se añaden premios económicos, ventajas de combate ni cambios al ranking.
- La consulta de misiones y las reclamaciones comparten el límite previo de 60 solicitudes por conexión cada diez minutos; no hay sondeo automático del tablero.

### Despliegue 2.15.0 (en orden)

1. Si aún no está instalada la 2.14.0, completar antes sus instrucciones de despliegue. En Cloudflare > D1 > olimpo-db > Console, ejecutar `cloudflare/05_misiones.sql` completo. Es aditivo e idempotente: agrega una tabla, dos índices y un trigger; no borra datos.
2. En Workers & Pages > olimpo-api > Edit code, agregar al inicio del fetch:

   ```js
   if (new URL(request.url).pathname === "/invasion/missions/v1") {
     return handleInvasionMissionsV1(request, env);
   }
   ```

3. Pegar el contenido de `cloudflare/missions-v1.js` al final del Worker, **fuera** de export default. No reemplazar los handlers de ranking, presencia ni perfil. Reutiliza funciones de ranking-v2.js y profile-v1.js. Guardar y Deploy.
4. Copiar los archivos de la actualización al repositorio de Invasión y publicar Pages. No se modifica el Worker olimpo-paseo ni CNAME.
5. Probar desde el sitio oficial: ingresar un alias, abrir Misiones del Oráculo, jugar y finalizar una partida, volver a abrir el tablero, reclamar una misión completa, recargar y verificar que no se pueda reclamar dos veces. Probar también el Oráculo de visita libre y la elección de bendiciones entre fases.
6. Actualizar la política del dominio principal para declarar los registros privados de misiones reclamadas.

Pruebas: `node tests/missions.cjs`, `node tests/missions-worker.cjs`, `node tests/smoke.cjs`. Probado con SQLite real y DOM/Phaser simulados; falta validar en D1 y navegador/móvil reales.

## Novedades 2.14.0 — Mi trayectoria

- Perfil persistente para partidas con alias en el sitio oficial. Usa la identidad aleatoria existente del navegador, sin cuenta ni contraseña. Cambiar el alias no reinicia el perfil; borrar almacenamiento o cambiar de dispositivo sí cambia la identidad. Las partidas privadas, locales y de la edición portal no envían progreso.
- Estadísticas acumuladas: partidas terminadas, victorias, fases completadas, soldados/bronce/plata derrotados por disparo, jefes y mejor puntaje desde esta versión. La experiencia se calcula en el servidor: 2 por enemigo normal, 25 por jefe, 40 por fase completa y 100 adicionales por victoria. Nivel = min(100, 1 + floor(sqrt(XP / 100))). Los rangos son cosméticos; no cambian el combate.
- El menú muestra nivel, barra al siguiente nivel y estadísticas; el Paseo muestra el rango del perfil consultado. El final de partida muestra la XP, pendiente hasta que el servidor confirme. Una muerte con opción de revivir no finaliza el registro hasta que se abandone la pantalla de derrota o se cierre la pestaña sin volver; una reanimación conserva los contadores de la misma partida. Abandonar en mitad de una partida no suma XP.
- Un identificador único por partida y un trigger de SQLite permiten reintentar sin acreditar dos veces. Los envíos pendientes se conservan en el navegador cuando el almacenamiento está disponible; si el navegador termina el proceso sin emitir eventos, puede perderse una partida aún no guardada. La API valida límites y coherencia, no certifica combate ejecutado en el navegador. No hay recompensas competitivas todavía.
- Los registros históricos del ranking no contienen las estadísticas necesarias y no se convierten automáticamente a XP. No se altera el ranking existente ni se modifica el Worker social. Misiones y desbloqueos quedan para versiones siguientes.

### Despliegue 2.14.0 (en este orden)

1. En Cloudflare > Storage & databases > D1 > olimpo-db > Console, ejecutar el SQL completo de `cloudflare/04_perfiles.sql`. Es aditivo e idempotente.
2. En Workers & Pages > olimpo-api > Edit code, al inicio del método fetch existente añadir:

   ```js
   if (new URL(request.url).pathname === "/invasion/profile/v1") {
     return handleInvasionProfileV1(request, env);
   }
   ```

3. Pegar el contenido completo de `cloudflare/profile-v1.js` al final del Worker, **fuera** de export default. Depende de los helpers y constantes de `cloudflare/ranking-v2.js` ya desplegados en 2.12; no duplicar ese bloque ni reemplazar las otras rutas. Guardar y Deploy.
4. Copiar la actualización en el repositorio de Invasión y publicar en Pages como siempre. El frontend nuevo usa el endpoint anterior para el ranking y deriva /invasion/profile/v1 para el perfil.
5. En el sitio oficial, usar un alias, terminar una partida; si hay opción de revivir, elegir volver al menú o jugar de nuevo. Revisar Mi trayectoria y recargar. Probar también una partida privada, reanimación y sincronización después de una desconexión.
6. Actualizar la política de privacidad del dominio principal: registro privado de estadísticas y experiencia por identidad de navegador, límites de solicitudes del perfil y conservación de la huella temporal de IP. El endpoint solo responde al titular de la identidad privada, que funciona como credencial; no publicar ni compartir ese UUID.

Pruebas locales: `node tests/profile.cjs`, `node tests/profile-worker.cjs`, `node tests/ranking.cjs`. La migración está probada en SQLite, pendiente de desplegar y validar en D1 real. El límite de 60 solicitudes cada 10 minutos por conexión es compartido con el ranking.

## Novedades 2.13.0

- Transición de 1,45 s entre combate y Paseo: cartel de fase superada con bonificadores, fundido a negro y entrada al nuevo escenario. El portal usa el mismo fundido al volver al combate. No corre el reloj ni la física durante la transición.
- Fuente, Oráculo, estatua y portal desplazados hacia los extremos del camino; sus zonas de interacción y arte alternativo acompañan las nuevas posiciones.
- Frases originales ocasionales de los enemigos de bronce y de plata al preparar un ataque visible. Una sola frase a la vez, con un mínimo de cinco segundos entre ellas; los jefes mantienen prioridad.
- No cambia la API, el ranking, los bonificadores, las imágenes ni la configuración de publicidad.

## Ejecutar localmente

Descomprimir la actualización y abrir PowerShell en la carpeta de `index.html`:

```powershell
python -m http.server 8000
```

Visitar http://localhost:8000. Phaser y todos los recursos necesarios están incluidos. No se necesita instalar npm, disponer de un backend ni conectarse a un CDN.

- Flechas / WASD: movimiento.
- Espacio: lanzar energía al enemigo más cercano; si no hay enemigos, espera sin disparar.
- Enter: iniciar, pausar, continuar o interactuar durante el paseo.
- Escape: cerrar el Oráculo si está abierto; durante la partida, pausar o continuar; en el fin de partida o la visita libre, volver al menú.
- Móvil: joystick virtual flotante en el panel inferior, con disparo automático mientras se juega con el dedo.
- Cristal verde: +20 salud. Pasar de fase: +15.
- El récord local mantiene la clave de la versión anterior.

## Personajes y progresión

En la pantalla inicial se puede elegir entre **Aster** (más rápido, energía azul) y **Nerea** (mayor cadencia de ataque, energía roja). Las configuraciones de los personajes están en el objeto HEROES de game.js. Los nombres y atributos son propuestas originales y se pueden editar.

| Fase | Enemigos a eliminar | Tipos | Vida del jefe |
|---|---:|---|---:|
| La guardia del templo | 8 | Soldado | 22 |
| La guardia de bronce | 12 | Soldado y bronce | 34 |
| La guardia de plata | 15 | Soldado, bronce y plata | 48 |
| El templo dorado | 18 | Los tres | 66 |
| La defensa del Olimpo | 22 | Los tres | 90 |

Cada categoría usa un sprite diferente. Soldados, bronce y plata tienen 1, 2 y 3 puntos de vida, respectivamente. El jefe dorado tiene cinco variantes de dificultad y comparte el mismo arte, con ligeras variaciones cromáticas. Como en la versión anterior, los jefes pueden atravesar obstáculos para evitar quedar atrapados. Los disparos no atraviesan obstáculos. Una única arena de templo sirve como escenario del prototipo; no se prometen cinco mapas distintos.

## Animaciones de personajes (2.5)

Los seis personajes conservan sus imágenes originales. `motion.js` genera en memoria un atlas de 126 fotogramas a partir de `img/warriors.webp`: reposo (4), marcha (6), ataque (4), daño (3) y carga de energía (4) por personaje. Son poses derivadas por deformación controlada y desplazamientos del arte, no dibujos nuevos de cada postura.

La orientación horizontal se ajusta al desplazamiento y al disparo. Las animaciones usan el tiempo de juego, por lo que se congelan durante las pausas y anuncios. La generación del atlas tiene una alternativa automática con los sprites estáticos si no es posible crear la textura. El atlas por sí solo no modifica la jugabilidad ni los servicios externos.

Pruebas lógicas (Node.js):

```powershell
node tests/motion.cjs
node tests/smoke.cjs
node tests/ranking.cjs
node tests/presence.cjs
```

## Efectos de eliminación e impacto (2.5.1)

- Al eliminar un enemigo, una copia puramente visual cae y se desvanece, con un destello dorado más grande para los jefes. El enemigo real se retira de la física inmediatamente, por lo que no puede volver a recibir daño ni bloquear el avance de fase.
- La energía que choca con rocas, columnas u otros obstáculos produce un anillo breve y chispas orientadas en dirección opuesta al disparo: azul (Aster), rojo (Nerea), violeta (enemigos). Tanto el disparo aliado como el hostil se eliminan en la colisión, igual que antes.
- Los efectos son procedurales, sin nuevas imágenes ni dependencias. Los sprites de efectos no reciben cuerpos físicos ni cambian las reglas de combate. Si falta effects.js, se mantienen las eliminaciones sin los efectos.
- Prueba lógica adicional: `node tests/effects.cjs`.

## Paseo de los Inmortales (2.6)
Después de las fases 1–4 y antes de la siguiente, el jugador entra en un patio tranquilo. No hay enemigos, proyectiles ni tiempo de combate. Se recorre con los mismos controles de movimiento. Acercarse a un lugar habilita la acción contextual (botón o Enter).
- **Fuente:** recuperación de hasta 15 de salud, una sola vez por visita. Si se omite, se aplica automáticamente al salir por el portal, preservando la regla anterior.
- **Oráculo:** tres opciones aleatorias y distintas; se elige una sola gratis. Cada bendición tiene un límite de rangos y se conserva para el resto de esa partida, incluso al revivir. La siguiente partida comienza sin bendiciones.
- **Renovación:** un anuncio recompensado opcional por visita si el adaptador está disponible. Si se completa, se reemplazan las opciones priorizando aquellas que no estaban en la oferta anterior. Si se cancela o falla, se conservan las tres originales. No se repite el intento en esa visita. No hay anuncio obligatorio entre fases.
- **Monumento:** Guardián sin nombre, personaje ficticio del mundo. No representa un donante real.
- **Portal:** habilitado después de elegir una bendición. La quinta fase termina directamente en victoria; no agrega una sexta fase.
- Desde 2.6.1, el patio tiene cinco imágenes propias generadas para el juego: mapa y cuatro objetos separados con transparencia. Si falta alguna, se usa automáticamente el patio procedimental de 2.6. Los elementos decorativos no son obstáculos físicos. Se regeneran obstáculos en la arena al retomar combate.
- Las bendiciones se centralizan en `progression.js`: velocidad +12% por rango (2), cadencia −12% de intervalo por rango (2), doble disparo (1), +1 daño (1), reducción de daño 15% por rango (2), curación inmediata +25 (1), velocidad de proyectil +20% (1).
- Ranking y presencia conservan sus endpoints y formatos. El puntaje histórico se conserva, pero la dificultad cambia con las bendiciones; una futura temporada podría separar los récords.
- Prueba: `node tests/progression.cjs` y `node tests/smoke.cjs`.

## Arte del Paseo (2.6.1)

| Archivo | Resolución | Tamaño de juego |
|---|---|---|
| img/paseo.webp | 1600 × 1200 | 800 × 600 |
| img/fuente.webp | 512 × 512 | 120 × 120 |
| img/oraculo.webp | 512 × 512 | 80 × 80 |
| img/estatua.webp | 512 × 512 | 110 × 110 |
| img/portal.webp | 512 × 512 | 110 × 110 |

Se conservan las coordenadas, los radios de interacción, las bendiciones y los servicios de la versión 2.6. Los objetos del paseo son independientes del mapa y pueden sustituirse o moverse en sanctuary.js. El monumento sigue representando un guardián ficticio del universo, no un colaborador real. Prueba del montaje: node tests/sanctuary-art.cjs.

## Recursos gráficos

Los gráficos son los originales generados para este prototipo, convertidos a WebP (calidad 85). No hay dependencias de franquicias externas.

| Archivo | Dimensiones | Contenido |
|---|---|---|
| img/warriors.webp | 1536 × 1024 | 6 personajes: Aster, soldado, bronce, plata, guardián dorado y Nerea |
| img/props.webp | 1536 × 1024 | 6 objetos: roca, columna, olivo, energía azul, cristal de salud y energía roja |
| img/temple.webp | 1448 × 1086 | Mapa de patio del templo, relación 4:3 |

Los dos atlas contienen 3 columnas × 2 filas de 512 píxeles por celda, con transparencia. Phaser carga cada celda por índice (0 a 5, de izquierda a derecha, de arriba abajo). Los personajes tienen animaciones procedurales; no hay sprites direccionales dibujados por separado. Para agregar nuevos tipos de enemigos, ampliar el objeto TYPES y los pools de PHASES de game.js. No es necesario separar los PNG en archivos individuales.

## Publicidad

La entrega no muestra anuncios ni genera ingresos. Configurar `settings.js`:

- `edition: "own", adMode: "free"` (actual): concede gratis una reanimación por partida y una renovación de bendiciones por visita al Oráculo. Al pasar a anuncios reales basta con cambiar el modo: el resto del código no depende de él.
- `edition: "own", adMode: "demo"`: simula tres segundos para la renovación de opciones o la reanimación voluntaria. No genera ingresos. Ya no se utiliza el intersticial automático ni las opciones de configuración adEveryPhases/adMinGameplayMs. Cancelar no concede recompensas.
- `edition: "own", adMode: "off"`: edición propia pública sin simulación. Configurar opcionalmente projectUrl con la URL HTTPS del RPG.
- `edition: "portal", adMode: "gd", gameId: "ID_REAL"`: edición candidata para GameDistribution; solo tras aprobación y registro del juego. Elimina enlaces externos, desactiva GoatCounter y no habilita simulaciones.

El adaptador mantiene la confirmación de recompensas y distingue los textos de simulación de reanimación y renovación. La integración real y la gestión de consentimiento aún requieren validar el SDK, la cuenta, el identificador, los formatos de anuncios y la revisión de la plataforma. No enviar el modo demo a revisión.

Documentación: https://github.com/GameDistribution/GD-HTML5 y https://gamedistribution.com/developers/faq/

## GitHub Pages

1. Antes de copiar, guardar o hacer commit de las configuraciones propias existentes y preservar cualquier archivo CNAME.
2. Copiar el contenido del ZIP a la raíz del repositorio independiente de Invasión (no al RPG principal ni al proyecto histórico invasionjap).
3. Las seis imágenes antiguas `background.png`, `player.png`, `enemy.png`, `bullet.png`, `heart.png` y `obstacle.png` ya no se utilizan; se pueden retirar de img/ en este repo si se desea.
4. En settings.js, establecer la configuración de anuncios deseada. Para una publicación sin anuncios reales elegir el modo free (recompensas gratis) u off (sin recompensas). El dominio de producción y el endpoint GoatCounter quedan vacíos hasta que se configure un sitio de analítica exclusivo.
5. Hacer commit y push. En Settings → Pages, publicar desde main y raíz.
6. Configurar el subdominio definitivo y HTTPS cuando se decida el hostname. No se incluye CNAME inventado; preservar el real.
7. Antes de la explotación comercial, revisar las condiciones del alojamiento.

## Validación y próximos pasos

Pruebas automatizadas de lógica: `node tests/smoke.cjs` (simulación de Phaser, DOM y SDK, sin red). Validar también con una partida real en el navegador y en móvil. El nivel de dificultad, las animaciones, los mapas adicionales, las traducciones y los anuncios reales quedan pendientes.


## Respuesta visual y control de combate (2.12.1)

- `dialogue.js`: el jefe tiene una barra de salud anclada a su posición y tres canales independientes: bocadillo de diálogo/aviso, número de daño real (amarillo) y aviso de bloqueo (azul). Las señales se recolocan dentro de la cámara y se ocultan al salir de ella. Los avisos de ataques cargados tienen prioridad sobre el diálogo del escudo; el bocadillo no sustituye al número de daño.
- «¡Bloqueado!» aparece una sola vez por activación del escudo, sin prolongarse por impactos repetidos. Los números de daño se sustituyen, no se acumulan unos sobre otros. La barra se mantiene visible aunque no haya impactos recientes.
- Con teclado, ESPACIO permite apuntar al enemigo cubierto más cercano si no hay un enemigo visible dentro del alcance. El proyectil sigue colisionando contra obstáculos (estos se comprueban primero). En móvil, el disparo automático espera a una trayectoria despejada. Ambos modos priorizan al enemigo visible más cercano, conservan el alcance de 300 unidades y las cadencias existentes.
- No cambian los puntos, las bonificaciones, los escudos, el esquema de la base de datos ni los límites del ranking. No hay que desplegar los Workers si la 2.12 ya está publicada.
- Pruebas: `node tests/dialogue.cjs`, `node tests/smoke.cjs`. Validar también la legibilidad sobre los jefes y la prioridad de los obstáculos en una partida real.

## Escudo direccional y bonificaciones (2.12)

- Los cinco jefes activan un arco azul de 90° orientado hacia la procedencia del proyectil cada vez que reciben daño sin morir. Dura hasta 1 segundo de tiempo activo. Los impactos dentro del arco no causan daño ni prolongan la protección; fuera del arco sí causan daño (y reorientan el escudo). Al desplazarse al menos 12 unidades y salir del sector protegido, el escudo cae anticipadamente. Moverse sobre la misma línea no basta. La protección afecta a proyectiles individuales, incluido el doble disparo. No altera la capacidad de los jefes de atravesar obstáculos.
- Mensajes: «¡Ya vi esta técnica!» (máximo una vez cada cinco segundos por jefe) y «¡Bloqueado!». La protección se limpia al revivir, morir el jefe o terminar el combate. La pausa congela su temporizador.
- Al completar cada fase (jefe y enemigos restantes eliminados) se suman hasta 200 puntos de rapidez y 100 de salud restante. Cada fase entrega su bonus una sola vez; la derrota en una fase inconclusa no lo concede. Se muestran los puntos al entrar al paseo y el total desglosado al terminar. La salud se toma antes de curaciones del paseo.
- La rapidez se calcula sobre el tiempo activo de esa fase: 200 puntos hasta el tiempo objetivo, descenso lineal hasta cero al duplicar ese tiempo. Objetivos, en segundos: 35, 50, 65, 80 y 100. El reloj de combate excluye las pausas, anuncios y el paseo; revivir no reinicia la fase.
- Máximo acumulado de bonificaciones: 1.500 puntos. Los nuevos techos de ranking son 750, 1.990, 3.770, 5.680 y 7.810. Mantener la misma tabla y el endpoint v2 conserva los récords previos, aunque las marcas antiguas no son directamente comparables con las nuevas. No hay reinicio de temporada en esta versión.
- **Despliegue:** antes de publicar el frontend, actualizar `INVASION_V2_MAX_SCORE` en el Worker `olimpo-api` (o sustituir exactamente su bloque `cloudflare/ranking-v2.js`). No ejecutar migraciones ni cambiar `olimpo-paseo`, los bindings, el CNAME o las otras rutas. Si la tabla de límites de 2.9 no se creó anteriormente, completar primero esa instalación. La API sigue validando máximos, no verifica el desarrollo real de la partida.
- Pruebas: `node tests/boss-shield.cjs`, `node tests/scoring.cjs`, `node tests/smoke.cjs`, `node tests/ranking-v2-worker.cjs`. Ajustar los tiempos objetivo tras partidas reales en PC y móvil.

## Balance y navegación (2.11)

- Aster: 500 ms entre disparos; Nerea: 350 ms. La bendición de cadencia conserva sus rangos (−12% por rango). Los mismos valores rigen en PC y móvil.
- Adquisición de objetivos hasta 300 unidades de mundo: elige al enemigo visible más cercano. Sin un objetivo visible dentro del alcance, espera. Se conserva el joystick con disparo automático y el teclado con barra espaciadora.
- El campo de navegación nace en celdas libres con aproximación despejada al jugador, incluyendo cuando está cerca de un obstáculo. Los jefes conservan su capacidad de atravesar obstáculos y sus puntos de vida actuales.
- Pruebas ampliadas: `node tests/navigation.cjs` y `node tests/smoke.cjs`. Validar la dificultad con partidas reales en ambos modos.
- Los puntajes por enemigo y los máximos por fase del Worker no cambian. No hay migración ni redeploy de Cloudflare para esta versión si los límites 2.9 ya están desplegados.

## Cámara en teléfonos (2.10)

- En pantallas táctiles chicas la cámara sigue al guerrero con la arena a casi el doble de tamaño (`CLOSE_UP` en camera.js). En computadoras y tabletas grandes se ve la arena completa, como antes. Las reglas son las mismas.
- Flechas en los bordes para lo que queda fuera de la vista: enemigos (crema), jefe (dorada y más grande), ataque en preparación (rosa) y cristales de salud (verde). En el paseo señalan la fuente, el Oráculo, la estatua y el portal.
- Prueba: `node tests/camera.cjs`.

## Navegación, pantalla y límites (2.9)

- `navigation.js`: los soldados rodean los obstáculos para llegar al jugador y el disparo automático prioriza a los enemigos a la vista. Prueba: `node tests/navigation.cjs`.
- Durante la partida solo queda la arena, ajustada al alto de la ventana. En teléfonos apaisados el joystick pasa a la izquierda.
- Originalmente, el Worker rechazaba puntajes superiores a 450, 1.390, 2.870, 4.480 y 6.310; consultar los nuevos techos en la sección 2.12. Si se cambian cuotas, puntos o jefes en game.js, actualizar `INVASION_V2_MAX_SCORE`.
- Hasta 60 envíos cada 10 minutos por dirección IP. Se guarda solo una huella SHA-256 de la IP y el período; las filas vencidas se eliminan con el siguiente envío. Mencionarlo en el aviso de privacidad.
- Orden de publicación: ejecutar `cloudflare/03_limites.sql` en olimpo-db, reemplazar el bloque de ranking-v2.js en `olimpo-api` y subir el frontend. Estos límites frenan abusos simples; no impiden que un cliente modificado envíe un puntaje verosímil.

## Ranking global (2.3)

- `rankingEndpoint` en settings.js apunta al Worker de Cloudflare de Invasión. El ranking se habilita exclusivamente en el hostname de producción y la edición propia.
- El alias público es opcional; un alias vacío significa partida privada sin envío. Se conserva en localStorage. Se informa al jugador que el alias y los resultados son públicos.
- Tras victoria, derrota definitiva o salir de una derrota sin usar la reanimación disponible, se envía una sola solicitud POST por partida. Abandonar una partida todavía en curso no registra puntajes.
- Si el jugador dispone de una reanimación, la primera derrota no es definitiva; se espera su decisión. Si se cierra la pestaña en ese punto, el puntaje se envía al salir o, si falla, en la próxima visita desde ese navegador. Una reanimación exitosa conserva el mismo intento.
- Las consultas y envíos expiran a los seis segundos y no bloquean ni interrumpen el juego. No se realizan reintentos automáticos de POST para evitar duplicados si el servidor aceptó el registro antes de un timeout.
- El récord local conserva su clave anterior. Los nombres y otros valores remotos se renderizan con textContent.
- El Worker debe permitir el origen de producción mediante CORS. CORS no autentica usuarios ni evita manipular puntajes. No ofrecer premios ni competición con dinero sin validaciones de partida en servidor, control de abuso y moderación. No usar nombres reales.
- Revisar el aviso de privacidad del portal principal para incluir el ranking público y el tratamiento de datos de Cloudflare antes de promover el servicio.
- Prueba de JavaScript sin red: `node tests/ranking.cjs`. Verificar en el dominio real una partida con alias (ganar o perder definitivamente), otra sin alias y una con reanimación. El ranking local muestra un aviso: el Worker no admite el origen localhost.
- Esta actualización sustituye solo los archivos incluidos. No modificar CNAME, img ni vendor; ads.js se actualiza para el nuevo propósito de recompensa. Mantener las configuraciones propias que hayan cambiado desde la versión base.


## Presencia en tiempo real (2.4)

- `presenceEndpoint` apunta al POST /invasion/heartbeat del Worker. Solamente se habilita en el dominio de producción y la edición propia.
- Contamos sesiones aproximadas, no personas identificadas. Se usa un UUID aleatorio por pestaña, conservado en sessionStorage durante recargas. No se envía alias ni puntaje. Las pestañas clonadas pueden compartir sessionStorage; el contador no es un indicador exacto de usuarios únicos.
- Heartbeat cada 60 segundos mientras la página está visible; cambio de estado con separación mínima de 5 segundos. El estado "En partida" incluye pausa, transiciones y anuncios entre fases; menú incluye pantalla final. Una reanimación exitosa vuelve a En partida.
- La pestaña oculta deja de enviar y retoma al hacerse visible. Las sesiones expiran en la API después de 120 segundos y las antiguas se eliminan con nuevos heartbeats. No se necesita una petición al cerrar la página.
- Una caída de la API muestra rayas y un mensaje de falta de datos; el juego y ranking son independientes. No se simulan cantidades ni se bloquea la partida.
- Requiere la tabla presence y los endpoints del Worker ya configurados. Revisar el aviso de privacidad del dominio principal para indicar la presencia y el almacenamiento de identificadores anónimos de sesión.
- El contador puede recibir sesiones falsas: no usarlo como medida de facturación, usuarios únicos o competiciones con premios. La API pública todavía requiere protección contra abuso.
- Prueba de presencia sin red: `node tests/presence.cjs`. Validar en producción con dos pestañas independientes, comenzar una partida en una de ellas y constatar la expiración tras cerrar/ocultar una pestaña durante dos minutos.
- Esta actualización conserva ranking.js, presence.js, settings.js, CNAME y todos los recursos existentes.




## Ranking por identidad de navegador (2.7)
- Se crea un UUID aleatorio persistente únicamente cuando se inicia una partida con alias. Se guarda en localStorage. La API recibe el UUID por HTTPS, conserva su SHA-256 y solo publica un código de 12 caracteres derivado de la huella.
- El servidor hace un UPSERT atómico por huella: conserva la mayor puntuación y el personaje y fase de esa marca (en empate, mayor fase); actualiza el alias al último enviado. Dos usuarios llamados igual se distinguen por el código público. El ranking contiene una sola fila por identidad, independientemente del personaje.
- No sustituye una cuenta autenticada ni una validación del juego en servidor. Borrar almacenamiento, usar incógnito o cambiar de navegador genera otra identidad; un cliente modificado puede manipular sus puntajes. El código público no prueba identidad legal.
- Ejecutar primero cloudflare/01_schema.sql en olimpo-db y añadir el handler de cloudflare/ranking-v2.js al Worker. El nuevo endpoint /invasion/scores/v2 no modifica la tabla scores ni el endpoint de presencia. Los resultados anteriores permanecen como histórico. No es seguro asociarlos automáticamente porque carecen del UUID; se puede migrar manualmente una marca cuya pertenencia esté confirmada.
- Después de validar el endpoint nuevo, publicar los archivos de frontend. El ajuste de privacidad del dominio principal debe incluir el identificador persistente y su huella. Las partidas sin alias no generan un UUID ni publican.



## Paseo multijugador (2.8)
- **Visitar el paseo** abre una visita libre desde el menú. No se inicia una partida ni se genera puntaje, bendición o futura ventaja. El portal y el botón de salida regresan al menú. Los descansos entre fases también ingresan en la misma sala, con las reglas de combate y las bendiciones intactas.
- Sala social de hasta 12 conexiones en `olimpo-paseo`, un Worker independiente con un Durable Object SQLite y WebSocket Hibernation. No modifica `olimpo-api`, D1, presencia ni ranking. Los avatares son solo visuales: no tienen físicas ni efectos en combate. No hay chat, ataques, guardado de posiciones ni intercambio de objetos.
- Se transmiten alias (o Visitante), personaje, x/y, movimiento y orientación de los jugadores. El servidor asigna un UUID temporal por conexión, distinto del identificador privado del ranking. Los movimientos se limitan a una actualización cada 160 ms aproximadamente y se interpolan en Phaser. Se valida origen, formato, coordenadas y capacidad en servidor. Esto no autentica personas ni impide clientes abusivos.
- Al abandonar el paseo, perder la conexión o esconder la pestaña, se retiran los avatares. Se reintenta con espera creciente hasta cinco errores consecutivos; para reintentar después, volver a entrar. Si falla la red o se alcanza un límite, el juego individual sigue funcionando.
- URL por defecto: `wss://olimpo-paseo.ferqueve.workers.dev/room`. Opcionalmente definir `roomEndpoint` en settings.js (URL wss válida; cadena vacía desactiva red). Solo se establece conexión en el hostname de producción, nunca en la edición portal ni localhost.
- Desplegar primero el backend separado con Wrangler y comprobar /health. Después copiar los archivos de frontend a GitHub Pages. No copiar el proyecto Wrangler dentro del sitio público. Actualizar el aviso de privacidad. Verificar con dos navegadores, y que ranking/presencia de 2.7 continúen operativos.
- La prueba local usa dobles de API Cloudflare/Phaser. No equivale a validar conexiones reales ni render en navegador.
