// El taladro que baja solo: la física, la arena, los fluidos y las partículas son los del juego.
import { Drill } from '@juego/game/drill';
import { P_COLLIDE, P_GLOW, P_GRAVITY, Particles } from '@juego/game/particles';
import { HARD, KIND, Kind, M, MATERIALS } from '@juego/world/materials';
import { Sim } from '@juego/world/sim';
import { stratumByIndex } from '@juego/world/strata';
import { World } from '@juego/world/world';
import { indexAt, START_Y, THICK } from './gen';

const END_Y = 1_900_000; // tras medio día bajando, otro mundo desde arriba (el juego acaba en 2 000 000)

export class Descent {
  world!: World;
  drill!: Drill;
  sim!: Sim;
  parts!: Particles;
  camX = 0;
  camY = 0;
  time = 0;
  private known = -1;
  private stuck = 0;
  private bestY = 0;
  private dodge = 0;
  private side = 1;

  constructor(private seed: number) {
    this.time = seed % 60;
    this.begin();
  }

  private begin() {
    this.world = new World(this.seed);
    this.parts = new Particles(this.world);
    this.sim = new Sim(this.world);
    this.drill = new Drill(this.world, { power: 3, radius: 6, speed: 44, pump: false, pumpRate: 0, swim: 1.6 }, {
      onBreak: (x, y, m) => this.broke(x, y, m),
      onPump: () => false, onLand: () => {}, onHazard: () => {}, onBlocked: () => {}, onJump: () => {},
    });
    const d = this.drill;
    d.x = 40 + (this.seed % 97) * 420;
    d.y = this.bestY = START_Y + THICK * (2.3 + (this.seed % 6)); // cada visita, en un estrato distinto
    this.camX = d.x;
    this.camY = d.y;
    this.known = -1;
    this.learn();
  }

  /** Registra los materiales de los estratos que vienen antes de que lleguen sus chunks. */
  private learn() {
    const i = indexAt(this.drill.y) + 4;
    while (this.known < i) stratumByIndex(++this.known);
  }

  private broke(x: number, y: number, m: number) {
    const def = MATERIALS[m], p = this.parts;
    if (Math.random() < (def?.item ? 0.8 : 0.35)) {
      const c = def ? def.colors[(Math.random() * def.colors.length) | 0] : 0x888888;
      const a = this.drill.angle + Math.PI + (Math.random() - 0.5) * 2.2, sp = 40 + Math.random() * 80;
      p.spawn(x + 0.5, y + 0.5, Math.cos(a) * sp, Math.sin(a) * sp - 30, 0.6 + Math.random() * 0.6, c, P_GRAVITY | P_COLLIDE);
    }
    if (def && def.hardness > 5 && Math.random() < 0.15) p.spawn(x + 0.5, y + 0.5, (Math.random() - 0.5) * 160, (Math.random() - 0.7) * 160, 0.25, 0xfff0a0, P_GLOW | P_GRAVITY);
  }

  /** Un paso de `dt` s. `half`: medio alto y ancho visibles (lo que se simula). */
  step(dt: number, halfW: number, halfH: number) {
    const d = this.drill, w = this.world;
    this.time += dt;
    w.frame++;
    if ((w.frame & 63) === 0) {
      // lo que queda arriba no vuelve: se tira en vez de guardarse
      for (const [k, ch] of w.chunks) if (w.frame - ch.touched > 120) w.chunks.delete(k);
      this.learn();
    }
    w.coolStep(dt);
    // la broca está siempre a la altura de la roca; si se atasca, aprieta
    const here = stratumByIndex(indexAt(d.y));
    d.stats.power = Math.max(1, HARD[here.host]) * (1.3 + Math.min(40, Math.max(0, this.stuck - 1) * 6));
    // baja serpenteando: nunca del todo recto, nunca hacia arriba
    const t = this.time;
    let ang = Math.PI / 2 + Math.sin(t * 0.23) * 0.5 + Math.sin(t * 0.61 + 1.7) * 0.35;
    if (this.dodge > 0) {
      this.dodge -= dt;
      ang = Math.PI / 2 - this.side * 1.25;
    }
    d.ix = Math.cos(ang);
    d.iy = Math.sin(ang);
    d.update(dt, true);
    if (d.y > this.bestY + 4) {
      this.bestY = d.y;
      this.stuck = 0;
    } else if ((this.stuck += dt) > 2.5 && this.dodge <= 0) {
      this.side = -this.side;
      this.dodge = 1.2;
    }
    this.sim.occX = d.x;
    this.sim.occY = d.y;
    this.sim.occR2 = (d.R + 0.5) ** 2;
    if (w.frame & 1) this.sim.step((this.camX - halfW - 32) >> 6, (this.camY - halfH - 32) >> 6, (this.camX + halfW + 32) >> 6, (this.camY + halfH + 32) >> 6);
    this.parts.tx = d.x;
    this.parts.ty = d.y;
    this.parts.update(dt);
    const k = 1 - Math.exp(-dt * 5);
    this.camX += (d.x + d.vx / 5 - this.camX) * k;
    this.camY += (d.y + d.vy / 5 - this.camY) * k;
    if (d.y > END_Y) {
      this.seed++;
      this.begin();
    }
  }
}
export { KIND, Kind, M };
