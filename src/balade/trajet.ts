// Comment le cheval se déplace en balade : il va où Ruby touche, contourne les arbres et
// saute tout seul ce qui se trouve sur son chemin.

import { ecart, projeter, type Barriere, type P2, type Terrain } from './relief';

export type Allure = 0 | 1 | 2;
/** Pas, trot, galop, en mètres par seconde. */
export const VITESSES = [1.25, 3, 5.6];
const tourVers = (de: number, vers: number) => {
  const d = (vers - de) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
};

interface Saut { t: number; duree: number; de: P2; vers: P2; capDe: number; capVers: number; haut: number; genre: Barriere['genre'] }

/** Ce qu'il faut savoir d'un lieu pour s'y déplacer. */
export type Sol = Pick<Terrain, 'barrieres' | 'ronds' | 'borner'>;

export class Trajet<T extends Sol = Terrain> {
  constructor(public terrain: T) {}
  x = 0;
  z = 0;
  /** Direction du cheval : 0 regarde vers +z. */
  cap = 0;
  v = 0;
  /** Vitesse à laquelle il tourne, en radians par seconde. */
  tour = 0;
  allure: Allure = 1;
  cible: P2 | null = null;
  saut: Saut | null = null;
  quandSaute: (genre: Barriere['genre']) => void = () => {};
  quandRetombe: () => void = () => {};
  private mieux = Infinity;
  private bloque = 0;

  placer(x: number, z: number, cap: number) {
    Object.assign(this, { x, z, cap, v: 0, tour: 0, cible: null, saut: null });
  }

  /** Avancement du saut de 0 à 1, ou 0 s'il est au sol. */
  get vol() {
    return this.saut ? Math.max(0.001, this.saut.t / this.saut.duree) : 0;
  }
  get enLair() {
    return this.saut ? 4 * this.saut.haut * this.vol * (1 - this.vol) : 0;
  }

  /** Va vers ce point, ou au plus près s'il tombe sur un arbre, un tronc ou hors du pré. */
  aller(x: number, z: number) {
    for (let k = 0; k < 3; k++) {
      for (const s of this.terrain.barrieres) {
        // Toucher un tronc ou le ruisseau veut dire « saute ! » : on vise juste derrière
        const p = projeter(s.a, s.b, x, z), marge = s.demi + 1;
        if (p.d >= marge) continue;
        const [nx, nz] = this.cote(s, this.x, this.z);
        const pres = p.d > s.demi + 0.35 && (x - p.x) * nx + (z - p.z) * nz > 0 ? 1 : -1;
        x = p.x + nx * marge * pres;
        z = p.z + nz * marge * pres;
      }
      for (const c of this.terrain.ronds) {
        const d = ecart(x, z, c.x, c.z), r = c.r + 0.15;
        if (d >= r) continue;
        const a = d > 0.05 ? Math.atan2(x - c.x, z - c.z) : Math.atan2(this.x - c.x, this.z - c.z);
        x = c.x + Math.sin(a) * r;
        z = c.z + Math.cos(a) * r;
      }
      [x, z] = this.terrain.borner(x, z, 0.8);
    }
    if (!this.cible || ecart(x, z, ...this.cible) > 0.5) {
      this.mieux = Infinity;
      this.bloque = 0;
    }
    this.cible = [x, z];
  }

  /** Normale d'un segment, du côté du point donné. */
  private cote(s: Barriere, x: number, z: number): P2 {
    const l = ecart(...s.a, ...s.b), nx = -(s.b[1] - s.a[1]) / l, nz = (s.b[0] - s.a[0]) / l;
    return (x - s.a[0]) * nx + (z - s.a[1]) * nz > 0 ? [nx, nz] : [-nx, -nz];
  }

  avancer(dt: number) {
    for (let reste = dt; reste > 1e-6; reste -= 0.04) this.pas(Math.min(0.04, reste));
  }

  private pas(dt: number) {
    const s = this.saut;
    if (s) {
      s.t = Math.min(s.duree, s.t + dt);
      const u = s.t / s.duree, avant = this.cap;
      this.x = s.de[0] + (s.vers[0] - s.de[0]) * u;
      this.z = s.de[1] + (s.vers[1] - s.de[1]) * u;
      this.cap = s.capDe + tourVers(s.capDe, s.capVers) * Math.min(1, u * 1.8);
      this.tour = tourVers(avant, this.cap) / dt;
      if (u < 1) return;
      this.saut = null;
      this.repousser();
      this.quandRetombe();
      return;
    }
    let voulue = 0, angle = 0;
    if (this.cible) {
      const d = ecart(this.x, this.z, ...this.cible);
      if (d < this.mieux - 0.15) [this.mieux, this.bloque] = [d, 0];
      else this.bloque += dt;
      if (d < 0.35 || this.bloque > 3) this.cible = null;
      else {
        angle = tourVers(this.cap, this.route(Math.atan2(this.cible[0] - this.x, this.cible[1] - this.z), d));
        const agile = 2.6;
        voulue = Math.min(VITESSES[this.allure], Math.sqrt(2 * 3.4 * d));
        // Il ralentit dans les virages serrés, sinon il tournerait autour du but
        const e = Math.abs(angle);
        if (e > 0.12) voulue = Math.min(voulue, e > 1.9 ? 0.35 : Math.max(0.35, (agile * Math.min(d, 4)) / (2 * Math.sin(Math.min(e, Math.PI / 2))) * 0.8));
      }
    }
    const tour = Math.max(-2.6, Math.min(2.6, angle * 5));
    this.tour += (tour - this.tour) * (1 - Math.exp(-dt * 12));
    this.cap += this.tour * dt;
    this.v += Math.max(-9 * dt, Math.min(4.5 * dt, voulue - this.v));
    this.x += Math.sin(this.cap) * this.v * dt;
    this.z += Math.cos(this.cap) * this.v * dt;
    if (this.cible) this.sauter();
    if (!this.saut) this.repousser();
  }

  /** Direction libre la plus proche de celle du but. */
  private route(but: number, d: number) {
    const pres = this.terrain.ronds.filter((c) => ecart(this.x, this.z, c.x, c.z) < 5 + c.r);
    if (!pres.length) return but;
    const long = Math.min(d, 4.5);
    let mieux = but, cout = Infinity;
    for (let k = 0; k <= 9; k++)
      for (const signe of k ? [1, -1] : [1]) {
        const a = but + signe * k * 0.22, sx = Math.sin(a), sz = Math.cos(a);
        const c = k * 0.22 + 0.35 * Math.abs(tourVers(this.cap, a));
        if (c >= cout) continue;
        const gene = pres.some((o) => {
          const px = o.x - this.x, pz = o.z - this.z, t = Math.min(long, Math.max(0, px * sx + pz * sz));
          return t > 0 && Math.hypot(px - sx * t, pz - sz * t) < o.r;
        });
        if (!gene) [mieux, cout] = [a, c];
      }
    return mieux;
  }

  /** Un tronc ou le ruisseau juste devant ? Hop ! */
  private sauter() {
    const long = 1.15 + this.v * 0.1, sx = Math.sin(this.cap), sz = Math.cos(this.cap);
    const [bx, bz] = this.cible!;
    for (const s of this.terrain.barrieres) {
      const n = this.cote(s, this.x, this.z);
      const avance = -(sx * n[0] + sz * n[1]); // à quel point il va vers la barrière
      if (avance < 0.12) continue;
      const loin = ((this.x - s.a[0]) * n[0] + (this.z - s.a[1]) * n[1]) / avance;
      if (loin > long + s.demi) continue;
      const ix = this.x + sx * loin, iz = this.z + sz * loin, p = projeter(s.a, s.b, ix, iz);
      if (p.d > 0.25) continue;
      // Le but est de ce côté-ci : rien à sauter
      if ((bx - s.a[0]) * n[0] + (bz - s.a[1]) * n[1] > 0 && ecart(this.x, this.z, bx, bz) < loin + 1.5) continue;
      const arrivee = s.demi + 1.05;
      const vers: P2 = [p.x - n[0] * arrivee + (sx + n[0] * avance) * 0.5, p.z - n[1] * arrivee + (sz + n[1] * avance) * 0.5];
      const l = ecart(this.x, this.z, ...vers);
      const duree = Math.min(0.95, Math.max(0.55, l / Math.max(3.4, this.v)));
      this.v = Math.max(this.v, Math.min(3, l / duree));
      this.saut = { t: 0, duree, de: [this.x, this.z], vers, capDe: this.cap, capVers: Math.atan2(vers[0] - this.x, vers[1] - this.z), haut: s.genre === 'barre' ? 0.72 : 0.6, genre: s.genre };
      this.quandSaute(s.genre);
      return;
    }
  }

  /** Jamais dans un arbre, sur un tronc ni hors du pré. */
  private repousser() {
    for (const c of this.terrain.ronds) {
      const d = ecart(this.x, this.z, c.x, c.z), r = c.r - 0.08;
      if (d >= r) continue;
      const k = r / (d || 1);
      this.x = c.x + (d ? (this.x - c.x) * k : r);
      this.z = c.z + (this.z - c.z) * k;
    }
    for (const s of this.terrain.barrieres) {
      const p = projeter(s.a, s.b, this.x, this.z), r = s.demi + 0.25;
      if (p.d >= r) continue;
      const [nx, nz] = p.d > 0.01 ? [(this.x - p.x) / p.d, (this.z - p.z) / p.d] : this.cote(s, this.x, this.z);
      this.x = p.x + nx * r;
      this.z = p.z + nz * r;
    }
    [this.x, this.z] = this.terrain.borner(this.x, this.z);
  }
}
