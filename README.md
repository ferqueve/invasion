# Invasion 2.1 — Arcade de Aprobalo

Prototipo de monetización de Fernando Quevedo. Se conserva el aspecto de Invasion 2.0 y los seis PNG originales. No se modifica invasionjap ni otro repositorio. Esta versión utiliza cinco fases, no una meta fija de 1000 puntos.

## Probar en Windows
Descomprimir el ZIP, abrir PowerShell en la carpeta que contiene index.html y ejecutar:

```powershell
python -m http.server 8000
```

Abrir http://localhost:8000. Phaser 3.55.2 está incluido localmente con su licencia MIT: no requiere un CDN para jugar. Los archivos gráficos también son locales.

- Flechas / WASD: movimiento.
- Espacio: disparo en la última dirección.
- Enter: pausar, continuar o avanzar; Escape: menú.
- Móvil: cruceta y botón de disparo.
- Corazones: +20 salud. Al pasar de fase, +15 salud.
- El récord se guarda localmente, con una clave nueva porque cambió el sistema de puntuación.

## Fases
| Fase | Enemigos a eliminar | Tipos disponibles | Vida del jefe |
|---|---:|---|---:|
| Patrulla | 8 | Soldado | 5 |
| La emboscada | 12 | Soldado, bronce | 8 |
| La avanzada | 15 | Soldado, bronce, plata | 11 |
| La fortaleza | 18 | Los tres | 14 |
| La última resistencia | 22 | Los tres | 18 |

Los enemigos normales usan el sprite existente con tamaños y tintes diferentes. Tienen 1, 2 y 3 puntos de vida, respectivamente, y diferentes velocidades, valores y daño. Los jefes atraviesan obstáculos para no quedar atrapados, pero los disparos no atraviesan obstáculos. Los valores son provisionales para el balance. Todavía no son personajes de Guerreros del Olimpo.

## Publicidad: tres modos

Configurar `settings.js`. La versión entregada está en modo DEMO: no carga publicidad real, no requiere credenciales, no genera ingresos.

- `edition: "own", adMode: "demo"`: simulación claramente identificada. Al terminar las fases pares (2 y 4), si pasaron 60 segundos de juego desde el inicio / último anuncio, aparece una prueba de tres segundos. En la derrota, se puede simular un anuncio voluntario para revivir una vez con 50 de salud. Cancelar no revive; cancelar un intersticial deja continuar.
- Para comprobar rápidamente intersticiales, ajustar temporalmente `adEveryPhases: 1` y `adMinGameplayMs: 0`.
- `edition: "own", adMode: "off"`: versión pública propia sin anuncios simulados. En esta edición puede configurarse `projectUrl` con la URL HTTPS del futuro RPG y un endpoint GoatCounter exclusivo del minijuego. Luego se puede evaluar una solución de anuncios aprobada para el sitio propio.
- `edition: "portal", adMode: "gd", gameId: "ID_REAL"`: perfil de distribución, únicamente después de la aprobación y de registrar el juego. Oculta enlaces externos y desactiva GoatCounter. Si el SDK no está disponible, no ofrece reanimación y permite avanzar normalmente. En modo portal la simulación queda deshabilitada.

El adaptador ads.js separa la gestión del anuncio de las reglas de juego. La integración candidata de GameDistribution usa GD_OPTIONS, SDK_READY, SDK_GAME_START, SDK_ERROR, SDK_REWARDED_WATCH_COMPLETE y showAd("interstitial"/"rewarded"). El flujo de recompensa requiere confirmación explícita del SDK, nunca solo el cierre del anuncio. El juego queda detenido mientras espera. Falta verificar el comportamiento real, la gestión de consentimiento, la configuración de la cuenta y las condiciones de la revisión con el SDK y el ID que proporcione GameDistribution. No enviar el modo demo a revisión.

Documentación: https://github.com/GameDistribution/GD-HTML5 y https://gamedistribution.com/developers/faq/

## Publicar la edición propia
1. Usar un repositorio nuevo o el repo independiente de Invasion; preservar invasionjap y el CNAME existente.
2. Copiar el contenido del ZIP a la raíz, incluidos img/ y vendor/.
3. Cambiar a modo off si no se trata de una prueba.
4. Configurar el dominio en GitHub Pages y DNS. Editar productionHost con el hostname final. No se inventa todavía el subdominio definitivo de Guerreros del Olimpo.
5. Confirmar los términos del alojamiento antes de usar publicidad comercial.

## Pendientes
Aprobación de la cuenta de GameDistribution, ID del juego, integración/validación real de anuncios, derechos comerciales de recursos gráficos, balance mediante partidas completas, localización inglés/portugués y eventual rediseño original mitológico.

## Pruebas realizadas
`node tests/smoke.cjs`: pruebas de lógica con Phaser, DOM y SDK simulados (cinco fases, jefes, pausa, publicidad cancelada, recompensa, victoria y fallos de SDK). Se verificó la sintaxis JavaScript y la integridad de los PNG. El navegador disponible en el entorno no pudo iniciarse; aún falta una prueba visual y una partida real en Chrome/Edge, así como probar táctil en un móvil.
