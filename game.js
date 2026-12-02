'use strict';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = 800;
const H = 600;

// ── Input ─────────────────────────────────────────────────────────────────────
const keys = {};
const justPressed = {};

window.addEventListener('keydown', e => {
  justPressed[e.code] = !keys[e.code];
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
    e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function pressed(code) {
  const val = justPressed[code];
  justPressed[code] = false;
  return val;
}

// ── Utils ─────────────────────────────────────────────────────────────────────
const wrap  = (v, max) => ((v % max) + max) % max;
const dist  = (a, b)   => Math.hypot(a.x - b.x, a.y - b.y);
const rand  = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));

const POWERUP_DROP_CHANCE = 0.15;  // probabilidad de que un asteroide suelte un power-up
const BOOST_DURATION      = 5;     // segundos de empuje doble

const SHIELD_DURATION     = 6;     // segundos que dura el escudo
const SHIELD_DROP_CHANCE  = 0.5;   // probabilidad de que un caza suelte el escudo

const SHOOTER_FIRE_INTERVAL = 1.8; // segundos entre disparos del caza
const SHOOTER_BULLET_SPEED  = 210; // px/s de las balas enemigas
const SHOOTER_BULLET_TTL    = 4;   // segundos de vida de las balas enemigas
const SHOOTER_POINTS        = 150; // puntos por derribar un caza

const SHOOTING_STAR_CHANCE = 0.8;  // probabilidad de que aparezca una estrella fugaz por nivel
const SHOOTING_STAR_SPEED  = 2.5;  // multiplicador de velocidad sobre un asteroide mediano
const SHOOTING_STAR_TTL    = 5;    // segundos antes de que se desvanezca
const SPARK_LIFE           = 0.45; // vida máxima de una chispa de la estrella fugaz
const SPARK_MAX            = 50;   // tope de chispas vivas por estrella

// ── Bullet ────────────────────────────────────────────────────────────────────
class Bullet {
  constructor(x, y, angle, hostile = false) {
    this.x = x;
    this.y = y;
    this.hostile = hostile;
    const SPEED = hostile ? SHOOTER_BULLET_SPEED : 520;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
    this.ttl  = hostile ? SHOOTER_BULLET_TTL : 1.1;
    this.radius = hostile ? 3 : 2;
    this.dead = false;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    ctx.fillStyle = this.hostile ? '#f66' : '#fff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Asteroid ──────────────────────────────────────────────────────────────────
const RADII  = [0, 16, 30, 50];   // por tamaño 1, 2, 3
const SPEEDS = [0, 85, 55, 32];   // velocidad base por tamaño
const POINTS = [0, 100, 50, 20];  // puntos por tamaño

class Asteroid {
  constructor(x, y, size = 3) {
    this.x    = x;
    this.y    = y;
    this.size = size;
    this.radius = RADII[size];
    this.dead = false;

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    // Polígono irregular
    const n = randInt(8, 13);
    this.verts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt) {
    this.x   = wrap(this.x + this.vx * dt, W);
    this.y   = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split() {
    if (this.size <= 1) return [];
    return [
      new Asteroid(this.x, this.y, this.size - 1),
      new Asteroid(this.x, this.y, this.size - 1),
    ];
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';
    ctx.beginPath();
    ctx.moveTo(this.verts[0][0], this.verts[0][1]);
    for (let i = 1; i < this.verts.length; i++)
      ctx.lineTo(this.verts[i][0], this.verts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

// ── Caza enemigo: dispara a la nave ───────────────────────────────────────────
class Shooter {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 14;
    this.dead = false;

    const angle = rand(0, Math.PI * 2);
    const speed = rand(50, 80);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.angle = angle;
    this.fireTimer = rand(0.5, SHOOTER_FIRE_INTERVAL); // primer disparo escalonado
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    if (ship.dead) return [];

    this.angle = Math.atan2(ship.y - this.y, ship.x - this.x);
    this.fireTimer -= dt;
    if (this.fireTimer > 0) return [];

    this.fireTimer += SHOOTER_FIRE_INTERVAL;
    const NOSE = this.radius + 2;
    return [new Bullet(
      this.x + Math.cos(this.angle) * NOSE,
      this.y + Math.sin(this.angle) * NOSE,
      this.angle,
      true,
    )];
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.strokeStyle = '#f66';
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';

    // Silueta similar a la nave, pero roja
    ctx.beginPath();
    ctx.moveTo( 14,  0);
    ctx.lineTo(-10, -10);
    ctx.lineTo( -5,  0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.stroke();

    // El núcleo se enciende justo antes de disparar
    const carga = 1 - Math.max(0, Math.min(1, this.fireTimer / SHOOTER_FIRE_INTERVAL));
    ctx.fillStyle = `rgba(255, 102, 102, ${(0.4 + 0.6 * carga).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 2 + carga * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ── Chispa de la estrella fugaz ───────────────────────────────────────────────
class Spark {
  constructor(x, y, vx, vy) {
    this.x = x;
    this.y = y;
    // Sale hacia atrás respecto a la estrella y se dispersa lateralmente
    this.vx = vx * rand(0.15, 0.45) + rand(-30, 30);
    this.vy = vy * rand(0.15, 0.45) + rand(-30, 30);
    this.life = rand(0.2, SPARK_LIFE);
    this.ttl = this.life;
    this.radius = rand(0.8, 2);
    this.dead = false;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.96;   // la chispa se frena al dispersarse
    this.vy *= 0.96;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(alpha) {
    const t = Math.max(0, this.ttl / this.life);
    const g = Math.round(120 + 110 * t);
    const b = Math.round(40 + 140 * t);   // blanco amarillento → naranja al apagarse
    ctx.fillStyle = `rgba(255, ${g}, ${b}, ${(t * alpha).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius * t, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Estrella fugaz ────────────────────────────────────────────────────────────
class ShootingStar extends Asteroid {
  constructor(x, y) {
    super(x, y, 2);
    const angle = rand(0, Math.PI * 2);
    const speed = (SPEEDS[this.size] + rand(-15, 15)) * SHOOTING_STAR_SPEED;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.ttl = SHOOTING_STAR_TTL;
    this.trail = [];
    this.sparks = [];
  }

  update(dt) {
    const px = this.x, py = this.y;
    super.update(dt);
    // Al envolver un borde se descarta la estela para no rayar toda la pantalla
    if (Math.abs(this.x - px) > W / 2 || Math.abs(this.y - py) > H / 2)
      this.trail = [];
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 18) this.trail.shift();

    // Lluvia de chispas hacia atrás, como una cola de fuegos artificiales
    if (this.sparks.length < SPARK_MAX) {
      const n = randInt(1, 3);
      for (let i = 0; i < n; i++)
        this.sparks.push(new Spark(this.x, this.y, this.vx, this.vy));
    }
    this.sparks.forEach(s => s.update(dt));
    this.sparks = this.sparks.filter(s => !s.dead);

    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    // Se desvanece durante el último segundo antes de expirar
    const alpha = Math.max(0, Math.min(1, this.ttl));

    // Cola afinada: más gruesa y brillante junto a la cabecera
    ctx.save();
    ctx.lineCap    = 'round';
    ctx.lineJoin   = 'round';
    for (let i = 1; i < this.trail.length; i++) {
      const t = i / this.trail.length;
      const g = Math.round(150 + 80 * t);
      const a = (t * 0.85 * alpha).toFixed(2);
      ctx.strokeStyle = `rgba(255, ${g}, 90, ${a})`;
      ctx.lineWidth   = 0.5 + 3 * t;
      ctx.beginPath();
      ctx.moveTo(this.trail[i - 1].x, this.trail[i - 1].y);
      ctx.lineTo(this.trail[i].x, this.trail[i].y);
      ctx.stroke();
    }
    ctx.restore();

    this.sparks.forEach(s => s.draw(alpha));

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.strokeStyle = `rgba(255, 232, 170, ${alpha.toFixed(2)})`;
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';
    ctx.beginPath();
    ctx.moveTo(this.verts[0][0], this.verts[0][1]);
    for (let i = 1; i < this.verts.length; i++)
      ctx.lineTo(this.verts[i][0], this.verts[i][1]);
    ctx.closePath();
    ctx.stroke();

    // Cabecera destellante: ocho rayos, núcleo blanco y halo cálido
    ctx.globalAlpha = alpha * (0.8 + Math.random() * 0.2);
    ctx.shadowBlur  = 14;
    ctx.shadowColor = '#ffcf66';
    ctx.strokeStyle = '#fff6d0';
    ctx.lineWidth   = 1.2;
    const R = this.radius * 0.55;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * R * 0.45, Math.sin(a) * R * 0.45);
      ctx.lineTo(Math.cos(a) * R,        Math.sin(a) * R);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ── Power-ups: velocidad y escudo ─────────────────────────────────────────────
class PowerUp {
  constructor(x, y, type = 'speed') {
    this.x     = x;
    this.y     = y;
    this.type  = type; // 'speed' | 'shield'
    this.radius = 14;
    this.ttl   = 10;   // desaparece si no se recoge a tiempo
    this.pulse = rand(0, Math.PI * 2);
    this.dead  = false;
  }

  update(dt) {
    this.ttl   -= dt;
    this.pulse += dt * 4;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    // Se desvanece durante el último segundo antes de expirar
    const alpha = Math.min(1, this.ttl).toFixed(2);
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.strokeStyle = this.type === 'shield'
      ? `rgba(102, 255, 153, ${alpha})`
      : `rgba(102, 204, 255, ${alpha})`;
    ctx.lineWidth   = 2;
    ctx.lineJoin    = 'round';
    const r = this.radius + Math.sin(this.pulse) * 1.5;

    if (this.type === 'shield') {
      // Hexágono con un arco interior que sugiere una barrera
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r * 0.5, Math.PI * 0.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      // Rombo con una flecha doble que sugiere velocidad
      ctx.beginPath();
      ctx.moveTo( 0, -r);
      ctx.lineTo( r,  0);
      ctx.lineTo( 0,  r);
      ctx.lineTo(-r,  0);
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-6, -5); ctx.lineTo(-1, 0); ctx.lineTo(-6, 5);
      ctx.moveTo( 1, -5); ctx.lineTo( 6, 0); ctx.lineTo( 1, 5);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ── Ship ──────────────────────────────────────────────────────────────────────
class Ship {
  constructor() { this.reset(); }

  reset() {
    this.x      = W / 2;
    this.y      = H / 2;
    this.angle  = -Math.PI / 2;
    this.vx     = 0;
    this.vy     = 0;
    this.radius = 12;
    this.thrusting     = false;
    this.invincible    = 3;
    this.shootCooldown = 0;
    this.speedTimer    = 0;
    this.shieldTimer   = 0;
    this.shieldPulse   = 0;
    this.dead          = false;
  }

  update(dt) {
    if (this.dead) return;
    if (this.invincible    > 0) this.invincible    -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.speedTimer    > 0) this.speedTimer    -= dt;
    if (this.shieldTimer   > 0) {
      this.shieldTimer -= dt;
      this.shieldPulse += dt * 6;
    }

    const ROT  = 3.5;    // rad/s
    const DRAG = 0.987;
    // Empuje doble mientras esté activo el power-up de velocidad
    const THRUST = 260 * (this.speedTimer > 0 ? 2 : 1);  // px/s²

    if (keys['ArrowLeft'])  this.angle -= ROT * dt;
    if (keys['ArrowRight']) this.angle += ROT * dt;

    this.thrusting = !!keys['ArrowUp'];
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    this.vx *= DRAG;
    this.vy *= DRAG;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot() {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21;
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    return [new Bullet(ox, oy, this.angle)];
  }

  draw() {
    if (this.dead) return;

    // Anillo pulsante mientras el escudo esté activo
    if (this.shieldTimer > 0) {
      const alpha = 0.35 + 0.25 * Math.sin(this.shieldPulse);
      ctx.strokeStyle = `rgba(102, 255, 153, ${alpha.toFixed(2)})`;
      ctx.lineWidth   = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.strokeStyle = this.speedTimer > 0 ? '#6cf' : '#fff';
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';

    // Silueta clásica: triángulo con muesca trasera
    ctx.beginPath();
    ctx.moveTo( 20,  0);   // nariz
    ctx.lineTo(-12, -9);   // ala izquierda
    ctx.lineTo( -7,  0);   // muesca trasera
    ctx.lineTo(-12,  9);   // ala derecha
    ctx.closePath();
    ctx.stroke();

    // Llama del propulsor
    if (this.thrusting && Math.random() > 0.35) {
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8 - rand(6, 14), 0);
      ctx.lineTo(-8,  4);
      ctx.strokeStyle = 'rgba(255, 130, 0, 0.85)';
      ctx.stroke();
    }

    ctx.restore();
  }
}

// ── Partículas (explosión) ────────────────────────────────────────────────────
class Particle {
  constructor(x, y) {
    this.x  = x;
    this.y  = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx   = Math.cos(angle) * speed;
    this.vy   = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl  = this.life;
    this.dead = false;
  }

  update(dt) {
    this.x  += this.vx * dt;
    this.y  += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    const alpha = this.ttl / this.life;
    ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}

// ── Estado del juego ──────────────────────────────────────────────────────────
let ship, bullets, asteroids, particles, powerups, shooters;
let score, lives, level;
let state;      // 'playing' | 'dead' | 'gameover'
let deadTimer;

function spawnAsteroids(count) {
  const SAFE_DIST = 130;
  for (let i = 0; i < count; i++) {
    let x, y;
    do {
      x = rand(0, W);
      y = rand(0, H);
    } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
    asteroids.push(new Asteroid(x, y, 3));
  }

  // Una estrella fugaz por nivel, como máximo, lejos del punto de aparición
  if (Math.random() < SHOOTING_STAR_CHANCE) {
    let x, y;
    do {
      x = rand(0, W);
      y = rand(0, H);
    } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
    asteroids.push(new ShootingStar(x, y));
  }

  // Cazas: uno por nivel, dos a partir del cuarto
  const shooterCount = level >= 4 ? 2 : 1;
  for (let i = 0; i < shooterCount; i++) {
    let x, y;
    do {
      x = rand(0, W);
      y = rand(0, H);
    } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
    shooters.push(new Shooter(x, y));
  }
}

function initGame() {
  ship          = new Ship();
  bullets   = [];
  asteroids = [];
  particles = [];
  powerups  = [];
  shooters  = [];
  score  = 0;
  lives  = 3;
  level  = 1;
  state  = 'playing';
  spawnAsteroids(4);
}

function nextLevel() {
  level++;
  bullets   = [];
  particles = [];
  powerups  = [];
  shooters  = [];
  ship.reset();
  spawnAsteroids(3 + level);
}

function explode(x, y, count = 8) {
  for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
}

function updatePowerUps(dt) {
  powerups.forEach(p => p.update(dt));
  powerups = powerups.filter(p => !p.dead);
}

function killShip() {
  explode(ship.x, ship.y, 14);
  ship.speedTimer = 0;   // la muerte cancela el boost
  ship.shieldTimer = 0;  // y también el escudo
  bullets = bullets.filter(b => !b.hostile); // no matan al reaparecer
  ship.dead = true;
  lives--;
  if (lives <= 0) {
    state = 'gameover';
  } else {
    state     = 'dead';
    deadTimer = 2;
  }
}

// ── Update ────────────────────────────────────────────────────────────────────
function update(dt) {
  if (state === 'gameover') {
    if (pressed('Space')) initGame();
    updatePowerUps(dt);
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    return;
  }

  if (state === 'dead') {
    deadTimer -= dt;
    updatePowerUps(dt);
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    asteroids.forEach(a => a.update(dt));
    asteroids = asteroids.filter(a => !a.dead);
    if (deadTimer <= 0) { state = 'playing'; ship.reset(); }
    return;
  }

  // Disparar
  if (pressed('Space')) {
    bullets.push(...ship.tryShoot());
  }

  ship.update(dt);
  bullets.forEach(b => b.update(dt));
  for (const s of shooters) bullets.push(...s.update(dt));
  asteroids.forEach(a => a.update(dt));
  particles.forEach(p => p.update(dt));
  updatePowerUps(dt);

  bullets   = bullets.filter(b => !b.dead);
  particles = particles.filter(p => !p.dead);

  // Bala del jugador vs asteroide / caza
  const newAsteroids = [];
  for (const b of bullets) {
    if (b.hostile || b.dead) continue;
    for (const a of asteroids) {
      if (!a.dead && !b.dead && dist(b, a) < a.radius) {
        b.dead = true;
        a.dead = true;
        score += POINTS[a.size];
        explode(a.x, a.y, a.size * 5);
        if (Math.random() < POWERUP_DROP_CHANCE)
          powerups.push(new PowerUp(a.x, a.y, Math.random() < 0.5 ? 'shield' : 'speed'));
        newAsteroids.push(...a.split());
      }
    }
    for (const s of shooters) {
      if (!s.dead && !b.dead && dist(b, s) < s.radius) {
        b.dead = true;
        s.dead = true;
        score += SHOOTER_POINTS;
        explode(s.x, s.y, 12);
        if (Math.random() < SHIELD_DROP_CHANCE)
          powerups.push(new PowerUp(s.x, s.y, 'shield'));
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead).concat(newAsteroids);
  shooters  = shooters.filter(s => !s.dead);
  bullets   = bullets.filter(b => !b.dead);

  // Bala enemiga vs nave: con escudo se absorbe, sin escudo mata
  for (const b of bullets) {
    if (!b.hostile || b.dead || ship.dead) continue;
    if (dist(ship, b) < ship.radius + b.radius) {
      b.dead = true;
      if (ship.shieldTimer > 0) {
        explode(b.x, b.y, 3);
      } else if (ship.invincible <= 0) {
        killShip();
        break;
      }
    }
  }
  bullets = bullets.filter(b => !b.dead);

  // Nave vs asteroide / estrella fugaz / caza: el escudo los destruye al contacto
  if (!ship.dead) {
    for (const a of asteroids) {
      if (a.dead || dist(ship, a) >= ship.radius + a.radius * 0.82) continue;
      if (ship.shieldTimer > 0) {
        a.dead = true;
        explode(a.x, a.y, a.size * 5);
      } else if (ship.invincible <= 0) {
        killShip();
        break;
      }
    }
    for (const s of shooters) {
      if (ship.dead || s.dead || dist(ship, s) >= ship.radius + s.radius * 0.82) continue;
      if (ship.shieldTimer > 0) {
        s.dead = true;
        explode(s.x, s.y, 12);
      } else if (ship.invincible <= 0) {
        killShip();
        break;
      }
    }
    asteroids = asteroids.filter(a => !a.dead);
    shooters  = shooters.filter(s => !s.dead);
  }

  // Nave vs power-up: recoger otro reinicia el timer, no lo acumula
  if (!ship.dead) {
    for (const p of powerups) {
      if (!p.dead && dist(ship, p) < ship.radius + p.radius) {
        p.dead = true;
        if (p.type === 'shield') ship.shieldTimer = SHIELD_DURATION;
        else ship.speedTimer = BOOST_DURATION;
        explode(p.x, p.y, 6);
      }
    }
    powerups = powerups.filter(p => !p.dead);
  }

  // Nivel completado
  if (asteroids.length === 0) nextLevel();
}

// ── Draw ──────────────────────────────────────────────────────────────────────
function drawLifeIcon(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth   = 1.2;
  ctx.lineJoin    = 'round';
  ctx.beginPath();
  ctx.moveTo( 9,  0);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-3,  0);
  ctx.lineTo(-6,  5);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawHUD() {
  ctx.fillStyle = '#fff';
  ctx.font = '15px monospace';

  ctx.textAlign = 'left';
  ctx.fillText(`SCORE  ${score}`, 14, 26);

  ctx.textAlign = 'center';
  ctx.fillText(`NIVEL ${level}`, W / 2, 26);

  for (let i = 0; i < lives; i++)
    drawLifeIcon(W - 16 - i * 22, 18);

  // Indicador del power-up de velocidad: barra + tiempo restante
  if (ship.speedTimer > 0) {
    const x = 14, y = 38, w = 100, h = 8;
    ctx.fillStyle = 'rgba(102, 204, 255, 0.25)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#6cf';
    ctx.fillRect(x, y, w * Math.min(1, ship.speedTimer / BOOST_DURATION), h);
    ctx.textAlign = 'left';
    ctx.fillText(`VELOCIDAD ${ship.speedTimer.toFixed(1)}s`, x, y + h + 14);
  }

  // Indicador del escudo: barra + tiempo restante
  if (ship.shieldTimer > 0) {
    const x = 14, y = ship.speedTimer > 0 ? 74 : 38, w = 100, h = 8;
    ctx.fillStyle = 'rgba(102, 255, 153, 0.25)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#6f9';
    ctx.fillRect(x, y, w * Math.min(1, ship.shieldTimer / SHIELD_DURATION), h);
    ctx.textAlign = 'left';
    ctx.fillText(`ESCUDO ${ship.shieldTimer.toFixed(1)}s`, x, y + h + 14);
  }

  ctx.fillStyle = '#fff';
}

function drawOverlay(title, sub) {
  ctx.textAlign   = 'center';
  ctx.fillStyle   = '#fff';
  ctx.font        = 'bold 46px monospace';
  ctx.fillText(title, W / 2, H / 2 - 18);
  ctx.font        = '18px monospace';
  ctx.fillStyle   = 'rgba(255,255,255,0.65)';
  ctx.fillText(sub, W / 2, H / 2 + 22);
}

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  particles.forEach(p => p.draw());
  asteroids.forEach(a => a.draw());
  shooters.forEach(s => s.draw());
  powerups.forEach(p => p.draw());
  bullets.forEach(b => b.draw());
  ship.draw();

  drawHUD();

  if (state === 'gameover')
    drawOverlay('GAME OVER', `PUNTAJE: ${score}   —   ESPACIO PARA REINICIAR`);
}

// ── Loop principal ────────────────────────────────────────────────────────────
let lastTime = null;

function loop(ts) {
  const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

initGame();
requestAnimationFrame(loop);
