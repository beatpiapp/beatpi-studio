// El generador del juego con la profundidad comprimida: cada estrato ocupa unos cientos de
// píxeles en vez de cientos de metros, y detrás de uno siempre viene otro.
import { Generator as Game } from '@juego/world/generator';
import { M } from '@juego/world/materials';
import { Stratum, stratumByIndex, stratumTopM } from '@juego/world/strata';
import { hash2 } from '@juego/util/rng';
import type { Chunk } from '@juego/world/chunk';

export * from '@juego/world/generator';
/** fila donde empieza el recorrido: ya bajo tierra, donde el juego mete estructuras */
export const START_Y = 2400;
/** alto de cada estrato */
export const THICK = 300;

const at = (y: number) => Math.max(0, (y - START_Y) / THICK);
export const indexAt = (y: number) => Math.floor(at(y));
/** los metros que marcaría el juego en ese estrato */
export function depthAt(y: number): number {
  const f = at(y), i = Math.floor(f), a = stratumTopM(i);
  return a + (stratumTopM(i + 1) - a) * (f - i);
}

export class Generator extends Game {
  override stratumAt(x: number, y: number): Stratum {
    const n = (this as any).nBound;
    // la misma frontera ondulada del juego: olas grandes, rugosidad y grano
    const j = n.fbm(x * 0.006, y * 0.006, 2) * 90 + n.noise(x * 0.045 + 77.7, y * 0.045 - 3.3) * 9 + ((hash2(x, y, this.seed ^ 0x57a7) & 15) - 7.5) * 0.9;
    return stratumByIndex(indexAt(y + j));
  }
  override generate(ch: Chunk) {
    super.generate(ch);
    // el blindaje de las estructuras selladas pararía el taladro: aquí es acero
    const m = ch.mat;
    for (let i = 0; i < m.length; i++) if (m[i] === M.ARMOR) m[i] = M.STEEL;
  }
}
