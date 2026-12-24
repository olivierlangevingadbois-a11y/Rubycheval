// Modelage du cheval « en pâte à modeler » : on additionne des formes arrondies
// (champ de distance), puis on en tire un seul maillage lisse.

export type V3 = [number, number, number];

/** Capsule dont les deux bouts peuvent avoir un rayon différent. */
export interface Piece {
  os: string;
  a: V3;
  b: V3;
  ra: number;
  rb: number;
  /** Douceur du raccord avec les pièces précédentes. */
  k: number;
  /** Vrai pour creuser au lieu d'ajouter. */
  creuse?: boolean;
}

export type Champ = (x: number, y: number, z: number) => number;

export const ajouter = (a: V3, b: V3, t = 1): V3 => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
export const melanger = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Distance signée d'un point à une pièce. */
export function distance(p: Piece, x: number, y: number, z: number): number {
  const bx = p.b[0] - p.a[0], by = p.b[1] - p.a[1], bz = p.b[2] - p.a[2];
  const px = x - p.a[0], py = y - p.a[1], pz = z - p.a[2];
  const l2 = bx * bx + by * by + bz * bz;
  if (l2 < 1e-9) return Math.sqrt(px * px + py * py + pz * pz) - p.ra;
  const rr = p.ra - p.rb;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const yy = px * bx + py * by + pz * bz;
  const zz = yy - l2;
  const qx = px * l2 - bx * yy, qy = py * l2 - by * yy, qz = pz * l2 - bz * yy;
  const x2 = qx * qx + qy * qy + qz * qz;
  const y2 = yy * yy * l2;
  const z2 = zz * zz * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - p.rb;
  if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - p.ra;
  return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - p.ra;
}

/** Réunit toutes les pièces, avec des raccords doux. `sol` coupe à plat sous y = 0. */
export function fondre(pieces: Piece[], sol = false): Champ {
  return (x, y, z) => {
    let d = 1e3;
    for (const p of pieces) {
      const e = distance(p, x, y, z);
      if (p.creuse) {
        const h = Math.max(p.k - Math.abs(d + e), 0) / p.k;
        d = Math.max(d, -e) + h * h * p.k * 0.25;
      } else {
        const h = Math.max(p.k - Math.abs(d - e), 0) / p.k;
        d = Math.min(d, e) - h * h * p.k * 0.25;
      }
    }
    return sol ? Math.max(d, -y) : d;
  };
}

export function gradient(f: Champ, x: number, y: number, z: number, e = 0.004): V3 {
  const gx = f(x + e, y, z) - f(x - e, y, z);
  const gy = f(x, y + e, z) - f(x, y - e, z);
  const gz = f(x, y, z + e) - f(x, y, z - e);
  const n = Math.hypot(gx, gy, gz) || 1;
  return [gx / n, gy / n, gz / n];
}

/** Déplace un point pour qu'il soit à la distance voulue de la surface. */
export function poser(f: Champ, p: V3, ecart = 0): V3 {
  let q = p;
  for (let i = 0; i < 6; i++) q = ajouter(q, gradient(f, ...q), ecart - f(...q));
  return q;
}

export interface Maillage {
  positions: Float32Array;
  normales: Float32Array;
  indices: Uint32Array;
}

/** Transforme un champ en maillage (« surface nets »), avec des mailles de taille `h`. */
export function mailler(f: Champ, min: V3, max: V3, h: number): Maillage {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1;
  const ny = Math.ceil((max[1] - min[1]) / h) + 1;
  const nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const v = new Float32Array(nx * ny * nz);
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k);

  // Par blocs : loin de la surface, une seule mesure suffit pour tout le bloc.
  const B = 4;
  const marge = h * B * 0.87 + h;
  for (let k0 = 0; k0 < nz; k0 += B)
    for (let j0 = 0; j0 < ny; j0 += B)
      for (let i0 = 0; i0 < nx; i0 += B) {
        const c = f(min[0] + (i0 + B / 2) * h, min[1] + (j0 + B / 2) * h, min[2] + (k0 + B / 2) * h);
        const loin = Math.abs(c) > marge;
        for (let k = k0; k < Math.min(k0 + B, nz); k++)
          for (let j = j0; j < Math.min(j0 + B, ny); j++)
            for (let i = i0; i < Math.min(i0 + B, nx); i++)
              v[id(i, j, k)] = loin ? c : f(min[0] + i * h, min[1] + j * h, min[2] + k * h);
      }

  const sommet = new Int32Array(v.length).fill(-1);
  const pos: number[] = [];
  const nor: number[] = [];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let sx = 0, sy = 0, sz = 0, n = 0;
        for (let c = 0; c < 8; c++) {
          const x = c & 1, y = (c >> 1) & 1, z = c >> 2;
          const v0 = v[id(i + x, j + y, k + z)];
          for (let axe = 0; axe < 3; axe++) {
            if ((c >> axe) & 1) continue;
            const v1 = v[id(i + x + +(axe === 0), j + y + +(axe === 1), k + z + +(axe === 2))];
            if (v0 < 0 === v1 < 0) continue;
            const t = v0 / (v0 - v1);
            sx += x + (axe === 0 ? t : 0);
            sy += y + (axe === 1 ? t : 0);
            sz += z + (axe === 2 ? t : 0);
            n++;
          }
        }
        if (!n) continue;
        let p: V3 = [min[0] + (i + sx / n) * h, min[1] + (j + sy / n) * h, min[2] + (k + sz / n) * h];
        let g = gradient(f, ...p);
        const d = f(...p);
        if (Math.abs(d) < h) p = ajouter(p, g, -d);
        g = gradient(f, ...p);
        sommet[id(i, j, k)] = pos.length / 3;
        pos.push(...p);
        nor.push(...g);
      }

  const ind: number[] = [];
  const face = (a: number, b: number, c: number, d: number, sens: boolean) =>
    sens ? ind.push(a, b, c, a, c, d) : ind.push(a, c, b, a, d, c);
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const dedans = v[id(i, j, k)] < 0;
        const s = (di: number, dj: number, dk: number) => sommet[id(i - di, j - dj, k - dk)];
        if (dedans !== v[id(i + 1, j, k)] < 0) face(s(0, 1, 1), s(0, 0, 1), s(0, 0, 0), s(0, 1, 0), dedans);
        if (dedans !== v[id(i, j + 1, k)] < 0) face(s(1, 0, 1), s(1, 0, 0), s(0, 0, 0), s(0, 0, 1), dedans);
        if (dedans !== v[id(i, j, k + 1)] < 0) face(s(1, 1, 0), s(0, 1, 0), s(0, 0, 0), s(1, 0, 0), dedans);
      }
  return { positions: new Float32Array(pos), normales: new Float32Array(nor), indices: new Uint32Array(ind) };
}
