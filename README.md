# Asteroids

Clon del clásico arcade **Asteroids** implementado en canvas HTML5 puro, sin dependencias ni bundler.

## Descripción

Nave espacial en un campo de asteroides con envolvimiento de bordes (el espacio es toroidal). Destruye asteroides para sumar puntos: los grandes se parten en medianos, los medianos en pequeños. Aparecen también cazas enemigos que disparan a la nave; al destruirlos suelen soltar un escudo que protege a la nave durante 6 segundos: absorbe los proyectiles y destruye al contacto cualquier asteroide, estrella fugaz o caza. Los asteroides pueden soltar un power-up de velocidad que duplica el empuje de la nave durante 5 segundos. De vez en cuando cruza el campo una estrella fugaz: va mucho más rápido que un asteroide normal y se desvanece sola.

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

## Puntuación

| Asteroide | Puntos |
| --------- | ------ |
| Grande    | 20     |
| Mediano   | 50     |
| Pequeño   | 100    |
| Caza      | 150    |

## Características

- 3 vidas con invencibilidad temporal al reaparecer (parpadeo)
- Asteroides se parten en fragmentos más pequeños al ser destruidos
- Partículas de explosión al destruir asteroides
- Power-up de velocidad: al destruir un asteroide puede aparecer un ítem cian; al recogerlo el empuje se duplica durante 5 s. Recoger otro reinicia el temporizador y morir cancela el efecto. El HUD muestra una barra con el tiempo restante.
- Estrella fugaz: aparece con un 80 % de probabilidad en cada nivel. Es un asteroide mediano que se mueve 2,5 veces más rápido y desaparece a los 5 s. Tiene una cabecera destellante con halo y rayos, y una cola que combina un trazo afinado con chispas cálidas que se dispersan como fuegos artificiales. Todo se apaga gradualmente al expirar. Si la destruyen suma 50 puntos y se parte en dos asteroides pequeños; si expira, no da puntos ni fragmentos. Mientras está viva puede destruir a la nave igual que un asteroide normal, salvo que el escudo esté activo: entonces se destruye al chocar.
- Cazas enemigos: uno por nivel (dos a partir del cuarto). Se mueven por el campo y disparan balas rojas hacia la nave cada 1,8 s; su núcleo se enciende antes de disparar. Un disparo los destruye (150 puntos) y pueden soltar un escudo. Sin escudo, chocar contra ellos mata a la nave.
- Escudo: power-up verde que cae al destruir un caza (50 % de probabilidad) o un asteroide (50 % de los power-ups que sueltan). Al recogerlo la nave queda protegida 6 s: un anillo verde pulsante y una barra en el HUD muestran el tiempo restante. Absorbe todos los proyectiles enemigos y **destruye al contacto** asteroides, estrellas fugaces y cazas, sin sumar puntos ni generar fragmentos. El escudo no se gasta: sigue activo hasta que se agote el temporizador. Recoger otro lo reinicia y morir cancela el efecto.
