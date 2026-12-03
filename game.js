'use strict';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
let W = 800;
let H = 600;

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

// ── Controles táctiles ────────────────────────────────────────────────────────
// Los botones de pantalla alimentan el mismo mapa de teclas que el teclado.
const touchUI = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
let touchFire = false;
if (touchUI) document.body.classList.add('tactil');

function bindControl(id, code) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    keys[code] = true;
    justPressed[code] = true;
    if (code === 'Space') touchFire = true;
  });
  const soltar = e => {
    e.preventDefault();
    keys[code] = false;
    if (code === 'Space') touchFire = false;
  };
  el.addEventListener('pointerup', soltar);
  el.addEventListener('pointercancel', soltar);
  el.addEventListener('pointerleave', soltar);
  el.addEventListener('contextmenu', e => e.preventDefault());
}
bindControl('btn-izq', 'ArrowLeft');
bindControl('btn-der', 'ArrowRight');
bindControl('btn-empuje', 'ArrowUp');
bindControl('btn-disparo', 'Space');

// ── Pantalla responsive ───────────────────────────────────────────────────────
// El lienzo ocupa toda la ventana; el mundo de juego se mide en píxeles CSS.
function resize() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;

  const dpr = window.devicePixelRatio || 1;
  canvas.width  = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  W = w;
  H = h;

  // Reubica lo que quedó fuera de pantalla al cambiar el tamaño o girar
  const entidades = [ship, ...(bullets || []), ...(asteroids || []),
                     ...(particles || []), ...(powerups || []), ...(shooters || [])];
  for (const e of entidades) {
    if (!e) continue;
    e.x = wrap(e.x, W);
    e.y = wrap(e.y, H);
  }
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 100));

// ── Utils ─────────────────────────────────────────────────────────────────────
const wrap  = (v, max) => ((v % max) + max) % max;
const dist  = (a, b)   => Math.hypot(a.x - b.x, a.y - b.y);
const rand  = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));

const POWERUP_DROP_CHANCE = 0.15;  // probabilidad de que un asteroide suelte un power-up
const BOOST_DURATION      = 5;     // segundos de empuje doble
const TRIPLE_DURATION     = 5;     // segundos de ráfaga triple
const TRIPLE_DROP_SHARE   = 1 / 3; // parte de los power-ups que son de triple disparo
const BURST_SHOTS         = 3;     // balas por ráfaga
const BURST_INTERVAL      = 0.06;  // segundos entre balas de la ráfaga
const BURST_SPREAD        = Math.PI / 4;  // 45° de los disparos laterales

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

// ── Power-ups: velocidad, escudo y triple disparo ─────────────────────────────
class PowerUp {
  constructor(x, y, kind = 'speed') {
    this.x     = x;
    this.y     = y;
    this.kind  = kind; // 'speed' | 'shield' | 'triple'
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
    const color = this.kind === 'triple' ? `rgba(255, 170, 60, ${alpha})`
                : this.kind === 'shield' ? `rgba(102, 255, 153, ${alpha})`
                : `rgba(102, 204, 255, ${alpha})`;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.strokeStyle = color;
    ctx.fillStyle   = color;
    ctx.lineWidth   = 2;
    ctx.lineJoin    = 'round';
    const r = this.radius + Math.sin(this.pulse) * 1.5;

    if (this.kind === 'shield') {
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
      // Rombo común a velocidad y triple disparo
      ctx.beginPath();
      ctx.moveTo( 0, -r);
      ctx.lineTo( r,  0);
      ctx.lineTo( 0,  r);
      ctx.lineTo(-r,  0);
      ctx.closePath();
      ctx.stroke();

      if (this.kind === 'triple') {
        // Tres puntos alineados: icono del triple disparo
        for (const dx of [-6, 0, 6]) {
          ctx.beginPath();
          ctx.arc(dx, 0, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Flecha doble que sugiere velocidad
        ctx.beginPath();
        ctx.moveTo(-6, -5); ctx.lineTo(-1, 0); ctx.lineTo(-6, 5);
        ctx.moveTo( 1, -5); ctx.lineTo( 6, 0); ctx.lineTo( 1, 5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

// ── Skins de la nave ──────────────────────────────────────────────────────────
// Cada skin define el color del trazo, la silueta (puntos en coordenadas locales)
// y el color de la llama. La nariz siempre apunta hacia +x.
const SKINS = [
  {
    nombre: 'CLÁSICA',
    color: '#fff',
    puntos: [[20, 0], [-12, -9], [-7, 0], [-12, 9]],
    llama: 'rgba(255, 130, 0, 0.85)',
  },
  {
    nombre: 'CAZA',
    color: '#ff6b6b',
    puntos: [[22, 0], [4, -5], [-2, -13], [-10, -9], [-6, 0], [-10, 9], [-2, 13], [4, 5]],
    llama: 'rgba(255, 220, 80, 0.9)',
  },
  {
    nombre: 'DIAMANTE',
    color: '#ffcc66',
    puntos: [[20, 0], [0, -11], [-14, 0], [0, 11]],
    llama: 'rgba(255, 90, 40, 0.85)',
  },
  {
    nombre: 'FANTASMA',
    color: '#c9a7ff',
    puntos: [[18, 0], [-10, -8], [-4, 0], [-10, 8]],
    llama: 'rgba(190, 140, 255, 0.85)',
    dash: [5, 3],
  },
  {
    nombre: 'TRIPLE PUNTO',
    color: '#ffd700',
    puntos: [[20, 0], [-12, -9], [-7, 0], [-12, 9]],
    llama: 'rgba(255, 215, 0, 0.9)',
    escala: 3,          // nave tres veces más grande que la original
    multiplicador: 3,   // el jugador recibe el triple de puntos
    solido: true,       // relleno sólido dorado
  },
];

const SKIN_KEY = 'asteroids-skin';
let skinIndex = 0;
let skinAviso = 0;  // segundos que se muestra el nombre de la skin al cambiar

const shipEscala = () => SKINS[skinIndex].escala || 1;
const puntosMultiplicador = () => SKINS[skinIndex].multiplicador || 1;

function loadSkin() {
  try {
    const guardado = localStorage.getItem(SKIN_KEY);
    if (guardado !== null && /^\d+$/.test(guardado)) {
      const i = Number(guardado);
      if (i < SKINS.length) skinIndex = i;
    }
  } catch (e) { /* almacenamiento no disponible */ }
}

function saveSkin() {
  try { localStorage.setItem(SKIN_KEY, String(skinIndex)); }
  catch (e) { /* almacenamiento no disponible */ }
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
    this.applySkin();
    this.thrusting     = false;
    this.invincible    = 3;
    this.shootCooldown = 0;
    this.speedTimer    = 0;
    this.tripleTimer   = 0;
    this.burst         = null;   // ráfaga pendiente de disparo
    this.shieldTimer   = 0;
    this.shieldPulse   = 0;
    this.dead          = false;
  }

  applySkin() {
    this.radius = 12 * shipEscala();
  }

  update(dt) {
    const fired = [];
    if (this.dead) return fired;
    if (this.invincible    > 0) this.invincible    -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.speedTimer    > 0) this.speedTimer    -= dt;
    if (this.tripleTimer   > 0) this.tripleTimer   -= dt;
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

    // Emite las balas restantes de la ráfaga desde el punto capturado
    if (this.burst) {
      this.burst.timer -= dt;
      while (this.burst && this.burst.timer <= 0) {
        fired.push(new Bullet(this.burst.x, this.burst.y,
                              this.burst.angles[this.burst.next++]));
        if (this.burst.next >= BURST_SHOTS)
          this.burst = null;
        else
          this.burst.timer += BURST_INTERVAL;
      }
    }
    return fired;
  }

  fireBurst() {
    // Ráfaga: bala central recta y dos laterales a ±45°, la primera sale ya
    const NOSE = 21 * shipEscala();
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    this.burst = {
      x: ox, y: oy,
      angles: [this.angle, this.angle - BURST_SPREAD, this.angle + BURST_SPREAD],
      next: 1,
      timer: BURST_INTERVAL,
    };
    this.shootCooldown = 0.2;   // evita solapar con un disparo manual
    return [new Bullet(ox, oy, this.angle)];
  }

  tryShoot() {
    if (this.shootCooldown > 0 || this.dead) return [];
    if (this.tripleTimer > 0) return this.fireBurst();
    this.shootCooldown = 0.2;
    const NOSE = 21 * shipEscala();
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
    ctx.scale(shipEscala(), shipEscala());
    const skin = SKINS[skinIndex];
    // Los power-ups tiñen la nave: naranja con triple, cian con velocidad
    const color = this.tripleTimer > 0 ? '#fa6'
                : this.speedTimer  > 0 ? '#6cf' : skin.color;
    ctx.strokeStyle = color;
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';

    // Silueta de la skin activa
    ctx.setLineDash(skin.dash || []);
    ctx.beginPath();
    ctx.moveTo(skin.puntos[0][0], skin.puntos[0][1]);
    for (let i = 1; i < skin.puntos.length; i++)
      ctx.lineTo(skin.puntos[i][0], skin.puntos[i][1]);
    ctx.closePath();
    if (skin.solido) {
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Llama del propulsor
    if (this.thrusting && Math.random() > 0.35) {
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8 - rand(6, 14), 0);
      ctx.lineTo(-8,  4);
      ctx.strokeStyle = skin.llama;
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
let hintTimer;  // segundos que se muestran las instrucciones táctiles

function spawnAsteroids(count) {
  const SAFE_DIST = Math.min(130, Math.min(W, H) / 3);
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
  hintTimer = touchUI ? 6 : 0;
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
  ship.speedTimer  = 0;   // la muerte cancela el boost
  ship.tripleTimer = 0;   // y también la ráfaga triple
  ship.burst       = null;
  ship.shieldTimer = 0;   // y también el escudo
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
  if (hintTimer > 0) hintTimer -= dt;
  // Mantener pulsado el botón de disparo dispara de forma continua en móvil
  if (touchFire && ship && ship.shootCooldown <= 0) justPressed.Space = true;

  // Cambiar de skin funciona en cualquier estado, incluso en game over
  if (skinAviso > 0) skinAviso -= dt;
  if (pressed('KeyS')) {
    skinIndex = (skinIndex + 1) % SKINS.length;
    ship.applySkin();
    skinAviso = 1.6;
    saveSkin();
  }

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

  bullets.push(...ship.update(dt));   // incluye las balas pendientes de la ráfaga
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
        score += POINTS[a.size] * puntosMultiplicador();
        explode(a.x, a.y, a.size * 5);
        if (Math.random() < POWERUP_DROP_CHANCE) {
          const roll = Math.random();
          const kind = roll < TRIPLE_DROP_SHARE ? 'triple'
                     : roll < TRIPLE_DROP_SHARE + 1 / 3 ? 'shield' : 'speed';
          powerups.push(new PowerUp(a.x, a.y, kind));
        }
        newAsteroids.push(...a.split());
      }
    }
    for (const s of shooters) {
      if (!s.dead && !b.dead && dist(b, s) < s.radius) {
        b.dead = true;
        s.dead = true;
        score += SHOOTER_POINTS * puntosMultiplicador();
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
        if (p.kind === 'triple') {
          ship.tripleTimer = TRIPLE_DURATION;
          bullets.push(...ship.fireBurst());   // ráfaga inmediata al recoger
        } else if (p.kind === 'shield') {
          ship.shieldTimer = SHIELD_DURATION;
        } else {
          ship.speedTimer = BOOST_DURATION;
        }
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

  // Indicadores de los power-ups activos: barras apiladas con tiempo restante
  const barras = [
    [ship.speedTimer, BOOST_DURATION, 'rgba(102, 204, 255, 0.25)', '#6cf', 'VELOCIDAD'],
    [ship.shieldTimer, SHIELD_DURATION, 'rgba(102, 255, 153, 0.25)', '#6f9', 'ESCUDO'],
    [ship.tripleTimer, TRIPLE_DURATION, 'rgba(255, 170, 60, 0.25)', '#fa6', 'TRIPLE'],
  ].filter(([timer]) => timer > 0);

  barras.forEach(([timer, duration, bg, fg, label], i) => {
    const x = 14, y = 38 + i * 36, w = 100, h = 8;
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fg;
    ctx.fillRect(x, y, w * Math.min(1, timer / duration), h);
    ctx.textAlign = 'left';
    ctx.fillText(`${label} ${timer.toFixed(1)}s`, x, y + h + 14);
  });

  // Aviso del skin activo al cambiarlo
  if (skinAviso > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255,255,255,${Math.min(1, skinAviso).toFixed(2)})`;
    ctx.font = '16px monospace';
    ctx.fillText(`SKIN: ${SKINS[skinIndex].nombre}`, W / 2, H - 22);
  }

  ctx.fillStyle = '#fff';
}

function drawOverlay(title, sub1, sub2) {
  const s = Math.min(1, W / 600);
  ctx.textAlign   = 'center';
  ctx.fillStyle   = '#fff';
  ctx.font        = `bold ${Math.max(22, Math.round(46 * s))}px monospace`;
  ctx.fillText(title, W / 2, H / 2 - 18 * s);
  ctx.font        = `${Math.max(11, Math.round(18 * s))}px monospace`;
  ctx.fillStyle   = 'rgba(255,255,255,0.65)';
  ctx.fillText(sub1, W / 2, H / 2 + 22 * s);
  if (sub2) ctx.fillText(sub2, W / 2, H / 2 + 46 * s);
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

  if (hintTimer > 0 && state === 'playing') {
    const s = Math.min(1, W / 600);
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255,255,255,${(Math.min(1, hintTimer) * 0.75).toFixed(2)})`;
    ctx.font = `${Math.max(10, Math.round(13 * s))}px monospace`;
    ctx.fillText('◀ ▶ GIRAR   ▲ EMPUJE   ● DISPARO', W / 2, H - 96);
  }

  if (state === 'gameover')
    drawOverlay('GAME OVER', `PUNTAJE: ${score}`,
                touchUI ? 'TOCA DISPARO PARA REINICIAR' : 'ESPACIO PARA REINICIAR');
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

loadSkin();
resize();
initGame();
requestAnimationFrame(loop);
