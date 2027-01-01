Fix 2.2.1 — cuadro de pausa publicitaria local
Copiar index.html, styles.css y ads.js a la raíz del repositorio de Invasión,
reemplazando los archivos existentes. Mantener settings.js, CNAME, game.js
y las imágenes tal como están.
Renombra el cuadro de simulación local y sus controles para evitar
falsos positivos de filtros cosméticos. Si el cuadro se oculta, se elimina,
se cierra o no responde en 30 segundos, se cancela la simulación: se puede
avanzar de fase, y nunca se obtiene una recompensa sin completar la prueba.
No altera ni evita restricciones del SDK real.
El icono vacío evita la solicitud automática a favicon.ico inexistente.
Pruebas: tests simulados del adaptador; no se reprodujo la extensión del usuario.
