# Asteroids

Clon del clásico arcade **Asteroids** implementado en canvas HTML5 puro, sin dependencias ni bundler.

## Descripción

Nave espacial en un campo de asteroides con envolvimiento de bordes (el espacio es toroidal). Destruye asteroides para sumar puntos: los grandes se parten en medianos, los medianos en pequeños. Aparecen también cazas enemigos que disparan a la nave; al destruirlos suelen soltar un escudo que protege a la nave durante 6 segundos: absorbe los proyectiles y destruye al contacto cualquier asteroide, estrella fugaz o caza. Los asteroides pueden soltar power-ups que duplican el empuje durante 5 s, activan un escudo de 6 s o permiten una ráfaga de triple disparo durante 5 s. La nave también puede cambiar de skin. De vez en cuando cruza el campo una estrella fugaz: va mucho más rápido que un asteroide normal y se desvanece sola.

## Tecnologías

- **HTML5 Canvas** — renderizado 2D
- **JavaScript (ES6+)** — lógica del juego en un solo archivo `game.js`
- Sin frameworks, sin bundler, sin dependencias

## Cómo correr

Abre `index.html` directamente en el navegador (doble clic), o usa un servidor local:

```bash
npx serve .
```

Luego visita `http://localhost:3000`.

## Controles

| Tecla     | Acción     |
| --------- | ---------- |
| `←` `→`   | Rotar nave |
| `↑`       | Propulsar  |
| `Espacio` | Disparar   |
| `S`       | Cambiar skin de la nave |

## Puntuación

| Asteroide | Puntos |
| --------- | ------ |
| Grande    | 20     |
| Mediano   | 50     |
| Pequeño   | 100    |
| Caza      | 150    |

Con la skin **Triple Punto** estas cantidades se multiplican por tres.

## Características

- 3 vidas con invencibilidad temporal al reaparecer (parpadeo)
- Asteroides se parten en fragmentos más pequeños al ser destruidos
- Partículas de explosión al destruir asteroides
- Power-ups: al destruir un asteroide hay un 15 % de probabilidad de que aparezca un ítem; su tipo se elige al azar entre velocidad (cian), escudo (verde) y triple disparo (naranja). Recoger otro del mismo tipo reinicia su temporizador; morir cancela todos los efectos. El HUD muestra una barra por cada efecto activo.
- Power-up de velocidad: al recogerlo el empuje se duplica durante 5 s y la nave se tiñe de cian.
- Triple disparo: mientras está activo, cada disparo lanza una bala central y dos laterales a ±45°; al recogerlo se dispara una ráfaga inmediata. Dura 5 s y la nave se tiñe de naranja.
- Estrella fugaz: aparece con un 80 % de probabilidad en cada nivel. Es un asteroide mediano que se mueve 2,5 veces más rápido y desaparece a los 5 s. Tiene una cabecera destellante con halo y rayos, y una cola que combina un trazo afinado con chispas cálidas que se dispersan como fuegos artificiales. Todo se apaga gradualmente al expirar. Si la destruyen suma 50 puntos y se parte en dos asteroides pequeños; si expira, no da puntos ni fragmentos. Mientras está viva puede destruir a la nave igual que un asteroide normal, salvo que el escudo esté activo: entonces se destruye al chocar.
- Cazas enemigos: uno por nivel (dos a partir del cuarto). Se mueven por el campo y disparan balas rojas hacia la nave cada 1,8 s; su núcleo se enciende antes de disparar. Un disparo los destruye (150 puntos) y pueden soltar un escudo. Sin escudo, chocar contra ellos mata a la nave.
- Skins de nave: pulsa `S` para alternar entre **Clásica**, **Caza**, **Diamante**, **Fantasma** y **Triple Punto**. Las cuatro primeras cambian color, silueta y llama del propulsor, sin afectar a la física ni a las colisiones. Funciona en cualquier momento (también en GAME OVER) y la elección se guarda en el navegador para la próxima partida.
- Skin **Triple Punto**: nave dorada sólida, tres veces más grande que la original (también en radio de colisión y alcance del cañón) que otorga el **triple de puntos** por asteroide, estrella fugaz y caza. El multiplicador se aplica al destruir cada objetivo, así que cambiar de skin con `S` cambia los puntos de los disparos posteriores.
- Escudo: power-up verde que cae al destruir un caza (50 % de probabilidad) o entre los power-ups de los asteroides. Al recogerlo la nave queda protegida 6 s: un anillo verde pulsante y una barra en el HUD muestran el tiempo restante. Absorbe todos los proyectiles enemigos y **destruye al contacto** asteroides, estrellas fugaces y cazas, sin sumar puntos ni generar fragmentos. El escudo no se gasta: sigue activo hasta que se agote el temporizador. Recoger otro lo reinicia y morir cancela el efecto.
