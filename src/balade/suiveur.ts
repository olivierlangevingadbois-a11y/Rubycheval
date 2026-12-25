// Comment le poulain suit sa maman en balade : il refait exactement son chemin, un peu en
// retard. Il trotte à côté d'elle, passe derrière quand c'est étroit, et saute où elle a sauté.
// Quand elle s'arrête, il explore tout près.

import { ecart, projeter, type P2, type Terrain } from './relief';
import type { Trajet } from './trajet';

/** Un endroit où la maman est passée. `s` : distance parcourue jusque-là. */
interface Trace { s: number; x: number; z: number; cap: number; vol: number; air: number }

/** Retard sur la maman (en mètres), à côté d'elle et derrière elle. */
const A_COTE = 0.6, DERRIERE = 2;
/** Écart sur le côté gauche : la caméra est à droite, on voit donc bien le bébé. */
const ECART = 1.08;
/** Où il va pendant les pauses : à gauche et devant, vu de la maman. */
const COINS: P2[] = [[1.15, 0.35], [1.6, -0.5], [1.35, 1.15], [2.1, 0.5]];
const borne = (a: number, b: number, x: number) => Math.min(b, Math.max(a, x));
const tourVers = (de: number, vers: number) => Math.atan2(Math.sin(vers - de), Math.cos(vers - de));

export class Suiveur {
  x = 0;
  z = 0;
  cap = 0;
  v = 0;
  tour = 0;
  /** Avancement du saut (0 à 1) et hauteur au-dessus du sol. */
  vol = 0;
  enLair = 0;
  /** La maman est arrêtée depuis ce nombre de secondes. */
  repos = 0;
  /** Ce qu'il fait pendant une pause. */
  broute = false;
  quandJoue: () => void = () => {};
  quandRetombe: () => void = () => {};
  private trace: Trace[] = [];
  private s = 0;
  /** Direction du chemin, adoucie, et à quel point il doit passer derrière (0 à 1). */
  private sens = 0;
  private derriere = 0;
  /** Écart avec l'endroit prévu : il s'efface quand la maman repart. */
  private rx = 0;
  private rz = 0;
  private coin: P2 | null = null;
  private face = 0;
  private dans = 0;

  constructor(private hasard: () => number = Math.random) {}

  placer(t: Trajet) {
    // Un chemin déjà fait, derrière la maman
    this.trace = [0, 3].map((s) => ({ s, x: t.x - Math.sin(t.cap) * (3 - s), z: t.z - Math.cos(t.cap) * (3 - s), cap: t.cap, vol: 0, air: 0 }));
    Object.assign(this, { s: 3 - A_COTE, rx: 0, rz: 0, coin: null, repos: 0, broute: false, dans: 2, v: 0, tour: 0, vol: 0, enLair: 0, cap: t.cap, sens: t.cap, derriere: 0 });
    [this.x, this.z] = this.prevu();
  }

  avancer(dt: number, t: Trajet) {
    if (dt <= 0) return;
    // Le dernier point suit la maman ; on en garde un de plus tous les quelques centimètres
    const l = this.trace, fin = l[l.length - 1], d = ecart(l[l.length - 2].x, l[l.length - 2].z, t.x, t.z), total = l[l.length - 2].s + d;
    Object.assign(fin, { s: total, x: t.x, z: t.z, cap: t.cap, vol: t.vol, air: t.enLair });
    if (d > 0.1 || (t.saut && d > 0.01) || (l[l.length - 2].vol && !t.saut)) l.push({ ...fin });
    while (l.length > 3 && l[1].s < this.s - 1) l.shift();

    // En retard d'un peu ou de beaucoup, selon la place à côté de la maman
    this.derriere += (+this.serre(t) - this.derriere) * (1 - Math.exp(-dt * 5));
    const but = total - A_COTE - (DERRIERE - A_COTE) * this.derriere, enSaut = this.vol > 0;
    let pas = borne(0, 8, t.v + 3 * (but - this.s)) * dt;
    if (enSaut) pas = Math.max(pas, 3 * dt); // il finit toujours son saut
    this.s = Math.min(total, this.s + pas);
    const ici = this.en(this.s);
    this.vol = ici.vol;
    this.enLair = ici.air;
    if (enSaut && !this.vol) this.quandRetombe();
    this.sens += tourVers(this.sens, ici.cap) * (1 - Math.exp(-dt * 7));

    const [px, pz] = this.prevu(), ax = this.x, az = this.z;
    this.repos = t.v > 0.1 || t.cible || t.saut || this.vol ? 0 : this.repos + dt;
    let regarde = ici.cap;
    if (this.repos > 1.2) {
      this.flaner(dt, t);
      regarde = this.face;
    } else {
      const k = Math.exp(-dt * 2.6);
      this.rx *= k;
      this.rz *= k;
      // Pas plus vite qu'un poulain : ce qui manque se rattrape ensuite
      const vx = px + this.rx - ax, vz = pz + this.rz - az, d = Math.hypot(vx, vz), max = (this.vol ? 9 : 2.6 + t.v * 1.15) * dt, f = d > max ? max / d : 1;
      this.x = ax + vx * f;
      this.z = az + vz * f;
      this.broute = false;
      this.coin = null;
      this.dans = 1;
    }
    if (!this.vol) this.ecarter(t);
    this.rx = this.x - px;
    this.rz = this.z - pz;

    // Il regarde où il va, sans jamais courir à reculons
    const vx = (this.x - ax) / dt, vz = (this.z - az) / dt, vite = Math.hypot(vx, vz);
    this.v += (vite - this.v) * (1 - Math.exp(-dt * 14));
    if (this.v < 0.02) this.v = 0;
    if (vite > 0.25) {
      const e = tourVers(regarde, Math.atan2(vx, vz));
      regarde = this.repos > 1.2 || Math.hypot(this.rx, this.rz) > 0.4 ? regarde + e : Math.abs(e) < 2 ? regarde + borne(-0.7, 0.7, e) : regarde;
    }
    const e = tourVers(this.cap, regarde) * (1 - Math.exp(-dt * (this.repos ? 4 : 9)));
    this.tour = this.vol ? 0 : e / dt;
    this.cap += e;
  }

  /** Le chemin de la maman, à `s` mètres. */
  private en(s: number): Trace {
    const l = this.trace;
    let i = l.length - 2;
    while (i > 0 && l[i].s > s) i--;
    const a = l[i], b = l[i + 1], u = b.s > a.s ? borne(0, 1, (s - a.s) / (b.s - a.s)) : 1, m = (x: number, y: number) => x + (y - x) * u;
    const saute = a.vol && b.vol ? m(a.vol, b.vol) : u < 0.5 ? a.vol : b.vol;
    return { s, x: m(a.x, b.x), z: m(a.z, b.z), cap: a.cap + tourVers(a.cap, b.cap) * u, vol: saute, air: saute ? m(a.air, b.air) : 0 };
  }

  /** Sa place prévue : plus il est en retard, plus il est derrière plutôt qu'à côté. */
  private prevu(): P2 {
    const { x, z } = this.en(this.s), cap = this.sens, retard = this.trace[this.trace.length - 1].s - this.s;
    const cote = ECART * borne(0, 1, (1.8 - retard) / 1);
    return [x + Math.cos(cap) * cote, z - Math.sin(cap) * cote];
  }

  private libre(terrain: Terrain, x: number, z: number) {
    const [bx, bz] = terrain.borner(x, z, 0.4);
    return ecart(x, z, bx, bz) < 0.01 && !terrain.ronds.some((c) => ecart(x, z, c.x, c.z) < c.r - 0.2) && !terrain.barrieres.some((s) => projeter(s.a, s.b, x, z).d < s.demi + 0.4);
  }

  /** Pas de place à gauche de la maman, ou elle tourne de ce côté ? */
  private serre(t: Trajet) {
    if (t.tour > 0.9 && t.v > 0.2) return true;
    const sx = Math.sin(t.cap), sz = Math.cos(t.cap);
    return [-A_COTE, 0.3, 1.1 + t.v * 0.25].some((u) => !this.libre(t.terrain, t.x + sx * u + sz * ECART, t.z + sz * u - sx * ECART));
  }

  /** Pendant une pause : il change de coin, broute ou fait des petits bonds. */
  private flaner(dt: number, t: Trajet) {
    if ((this.dans -= dt) < 0) {
      this.dans = 3 + this.hasard() * 4;
      const [cote, avant] = COINS[Math.floor(this.hasard() * COINS.length)], sx = Math.sin(t.cap), sz = Math.cos(t.cap);
      const x = t.x + sx * avant + sz * cote, z = t.z + sz * avant - sx * cote, quoi = this.hasard();
      this.broute = false;
      if (quoi < 0.45 && this.libre(t.terrain, x, z)) this.coin = [x, z];
      else if (quoi < 0.7 && !t.terrain.dansLeau(this.x, this.z)) this.broute = true;
      else this.quandJoue();
      this.face = t.cap - 0.4 + (this.hasard() - 0.5) * 1.8;
    }
    if (!this.coin) return;
    const d = ecart(this.x, this.z, ...this.coin), pas = Math.min(d, Math.min(1.3, 0.25 + d * 2) * dt);
    if (d < 0.03) return void (this.coin = null);
    this.x += ((this.coin[0] - this.x) / d) * pas;
    this.z += ((this.coin[1] - this.z) / d) * pas;
  }

  /** Jamais dans sa maman, ni dans un arbre. */
  private ecarter(t: Trajet) {
    const sx = Math.sin(t.cap), sz = Math.cos(t.cap);
    const p = projeter([t.x - sx * 0.65, t.z - sz * 0.65], [t.x + sx * 0.85, t.z + sz * 0.85], this.x, this.z);
    if (p.d < 0.78) {
      const [nx, nz] = p.d > 0.02 ? [(this.x - p.x) / p.d, (this.z - p.z) / p.d] : [sz, -sx];
      this.x = p.x + nx * 0.78;
      this.z = p.z + nz * 0.78;
    }
    for (const c of t.terrain.ronds) {
      const d = ecart(this.x, this.z, c.x, c.z), r = c.r - 0.3;
      if (d >= r || !d) continue;
      this.x = c.x + ((this.x - c.x) / d) * r;
      this.z = c.z + ((this.z - c.z) / d) * r;
    }
  }
}
