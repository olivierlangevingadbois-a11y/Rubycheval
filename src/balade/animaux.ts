// La vie des lieux de balade : lapins, renard, hibou, crabes, manchots… Personne ne s'enfuit :
// ils viennent dire bonjour, et les plus rapides suivent le cheval un moment.

import * as THREE from 'three';
import type { IdLieu } from '../data/lieux';
import type { Espece } from './betes';
import { monterBete, type Corps } from './charger';
import { EAU_MER, ecart, projeter, type Etang, type P2, type Terrain } from './relief';

export type Famille = 'lapin' | 'renard' | 'faon' | 'canard' | 'papillon' | 'ecureuil' | 'herisson' | 'hibou' | 'crabe' | 'tortue' | 'dauphin' | 'renne' | 'manchot' | 'bonhomme';
export interface CommeCheval { x: number; z: number; cap: number; v: number }
type Rencontre = (f: Famille, point: THREE.Vector3) => void;

/** Comment chacun bouge. `suit` : sa vitesse maximale quand il suit le cheval, ou 0. */
interface Style { marche: 'bond' | 'pattes' | 'dandine' | 'cote' | 'fixe'; suit: number; taille: number; haut: number }
const STYLES: Partial<Record<Famille, Style>> = {
  lapin: { marche: 'bond', suit: 6.6, taille: 1.15, haut: 0.75 },
  ecureuil: { marche: 'bond', suit: 6.6, taille: 1.35, haut: 0.85 },
  renard: { marche: 'pattes', suit: 6.6, taille: 1, haut: 0.75 },
  faon: { marche: 'pattes', suit: 6.6, taille: 1, haut: 1.2 },
  renne: { marche: 'pattes', suit: 6.6, taille: 1.25, haut: 1.7 },
  herisson: { marche: 'dandine', suit: 0, taille: 1.5, haut: 0.6 },
  tortue: { marche: 'pattes', suit: 0, taille: 1.7, haut: 0.7 },
  crabe: { marche: 'cote', suit: 0, taille: 1.35, haut: 0.65 },
  hibou: { marche: 'fixe', suit: 0, taille: 1.25, haut: 1 },
  bonhomme: { marche: 'fixe', suit: 0, taille: 1.25, haut: 2.1 },
};

/** Où habite chaque animal. `pose` : hauteur de son perchoir. */
interface Habitant { espece: Espece; famille: Famille; en: P2; pose?: number; cap?: number }
export const HABITANTS: Record<IdLieu, { betes: Habitant[]; papillons: P2[] }> = {
  pre: {
    betes: [
      { espece: 'lapin', famille: 'lapin', en: [5.5, -13.8] },
      { espece: 'lapinBlanc', famille: 'lapin', en: [-13, -7.5] },
      { espece: 'lapin', famille: 'lapin', en: [22, 8.5] },
      { espece: 'renard', famille: 'renard', en: [-9, 12] },
      { espece: 'faon', famille: 'faon', en: [6, 19.5] },
    ],
    papillons: [[-6, -6.8], [0.5, -7], [5, -1], [-11.5, -1.5], [12, -3], [-3, 9.5]],
  },
  foret: {
    betes: [
      { espece: 'ecureuil', famille: 'ecureuil', en: [4.5, -8] },
      { espece: 'hibou', famille: 'hibou', en: [-3.6, -4.4], pose: 0.62, cap: 2.4 },
      { espece: 'herisson', famille: 'herisson', en: [-6.5, -1] },
      { espece: 'faon', famille: 'faon', en: [15.5, 13.5] },
      { espece: 'ecureuil', famille: 'ecureuil', en: [-19, 21.5] },
      { espece: 'renard', famille: 'renard', en: [23, -9] },
    ],
    papillons: [[1, -3], [-2, 0.5], [4.5, 0.5]],
  },
  plage: {
    betes: [
      { espece: 'crabe', famille: 'crabe', en: [4.5, 6.6] },
      { espece: 'tortue', famille: 'tortue', en: [-7, 7.2] },
      { espece: 'crabe', famille: 'crabe', en: [17, 7.5] },
      { espece: 'crabe', famille: 'crabe', en: [-23, 6.6] },
    ],
    papillons: [],
  },
  neige: {
    betes: [
      { espece: 'lapinBlanc', famille: 'lapin', en: [5, -12] },
      { espece: 'bonhomme', famille: 'bonhomme', en: [-4.5, 1.5], cap: 2.8 },
      { espece: 'renne', famille: 'renne', en: [18.5, -9.5] },
      { espece: 'lapinBlanc', famille: 'lapin', en: [-20, 11] },
      { espece: 'renard', famille: 'renard', en: [-22, -9] },
    ],
    papillons: [],
  },
};

const vers = (de: number, a: number, k: number) => {
  const d = THREE.MathUtils.euclideanModulo(a - de + Math.PI, Math.PI * 2) - Math.PI;
  return de + d * k;
};

class Bete {
  x: number;
  z: number;
  cap = Math.random() * 6;
  private v = 0;
  private but: P2 | null = null;
  private etat: 'libre' | 'salut' | 'suit' = 'libre';
  private t = 1 + Math.random() * 3;
  private repos = 0;
  private phase = 0;
  private penche = 0;
  /** Ruby l'a touché : il attend le cheval sans bouger. */
  attend = 0;

  readonly style: Style;
  readonly famille: Famille;
  private maison: P2;

  constructor(private terrain: Terrain, private h: Habitant, readonly corps: Corps, private place: P2) {
    this.famille = h.famille;
    this.style = STYLES[h.famille]!;
    this.maison = h.en;
    [this.x, this.z] = h.en;
    this.cap = h.cap ?? this.cap;
    corps.groupe.scale.setScalar(this.style.taille);
  }

  rentrer() {
    [this.x, this.z] = this.maison;
    Object.assign(this, { but: null, etat: 'libre', repos: 0, attend: 0, v: 0 });
  }

  avancer(dt: number, temps: number, c: CommeCheval, rencontre: Rencontre) {
    const d = ecart(this.x, this.z, c.x, c.z), versCheval = Math.atan2(c.x - this.x, c.z - this.z);
    this.repos -= dt;
    this.attend -= dt;
    this.t -= dt;
    let voulue = 0, regarde: number | null = d < 6 ? versCheval : null;
    if (this.etat === 'libre' && d < 3.1 && this.repos <= 0) {
      Object.assign(this, { etat: 'salut', t: 1.7, but: null, attend: 0 });
      rencontre(this.famille, new THREE.Vector3(this.x, this.sol() + this.style.haut, this.z));
    }
    if (this.etat === 'salut') {
      this.cap = vers(this.cap, versCheval, 1 - Math.exp(-dt * 8));
      if (this.t < 0) Object.assign(this, this.style.suit ? { etat: 'suit', t: 15 } : { etat: 'libre', repos: 25, t: 2 });
    } else if (this.etat === 'suit') {
      const s = Math.sin(c.cap), k = Math.cos(c.cap), [px, pz] = this.place;
      this.but = [c.x + px * k + pz * s, c.z - px * s + pz * k];
      const e = ecart(this.x, this.z, ...this.but);
      voulue = e < 0.5 ? 0 : Math.min(this.style.suit, e * 1.8);
      if (this.t < 0) Object.assign(this, { etat: 'libre', repos: 25, but: this.maison });
    } else if (this.attend > 0) this.cap = vers(this.cap, versCheval, 1 - Math.exp(-dt * 5));
    else if (this.style.marche === 'fixe') this.cap = vers(this.cap, this.h.cap ?? 0, 1 - Math.exp(-dt * 2));
    else if (this.but) {
      const e = ecart(this.x, this.z, ...this.but);
      voulue = ecart(this.x, this.z, ...this.maison) > 5 ? 3 : this.style.suit ? 1 : 0.45;
      if (e < 0.4 || this.t < -12) {
        this.but = null;
        this.t = 1.5 + Math.random() * 4;
      }
    } else if (this.t < 0) {
      const a = Math.random() * 7, r = 0.8 + Math.random() * 1.8;
      this.but = [this.maison[0] + Math.sin(a) * r, this.maison[1] + Math.cos(a) * r];
      this.t = 0;
    }

    this.v += (voulue - this.v) * (1 - Math.exp(-dt * 6));
    if (this.but && voulue) {
      this.cap = vers(this.cap, Math.atan2(this.but[0] - this.x, this.but[1] - this.z), 1 - Math.exp(-dt * 6));
      this.x += Math.sin(this.cap) * this.v * dt;
      this.z += Math.cos(this.cap) * this.v * dt;
    }
    if (this.style.marche !== 'fixe') this.eviter(c);
    this.dessiner(dt, temps, regarde);
  }

  private sol() {
    return this.terrain.hauteur(this.x, this.z) + (this.h.pose ?? 0);
  }

  /** Ni dans un arbre, ni dans l'étang, ni sous les pieds du cheval. */
  private eviter(c: CommeCheval) {
    const { etang } = this.terrain;
    for (const o of [...this.terrain.ronds, ...(etang ? [{ ...etang, r: etang.r + 0.6 }] : []), { x: c.x, z: c.z, r: 1.15 }]) {
      const d = ecart(this.x, this.z, o.x, o.z);
      if (d >= o.r || !d) continue;
      this.x = o.x + ((this.x - o.x) * o.r) / d;
      this.z = o.z + ((this.z - o.z) * o.r) / d;
    }
    [this.x, this.z] = this.terrain.borner(this.x, this.z, 5.5 * +!this.style.suit);
  }

  private dessiner(dt: number, temps: number, regarde: number | null) {
    const { groupe, parties } = this.corps, { marche: genre } = this.style, lapin = genre === 'bond';
    const marche = Math.min(1, this.v / 0.6);
    this.phase += dt * (lapin ? 9 + this.v * 1.2 : 5 + this.v * 3.2) * (marche > 0.05 || this.phase % Math.PI > 0.3 ? 1 : 0);
    let y = 0, tangage = 0, roulis = 0, tour = 0;
    if (lapin) {
      const bond = Math.abs(Math.sin(this.phase)) * marche;
      y = bond * (0.13 + this.v * 0.035);
      tangage = -Math.cos(this.phase) * Math.sign(Math.sin(this.phase)) * 0.28 * marche;
    } else if (genre === 'dandine') roulis = Math.sin(this.phase * 1.6) * 0.09 * marche;
    else if (genre === 'cote') {
      // Le crabe marche de côté, et lève les pinces pour dire bonjour
      tour = Math.PI / 2;
      roulis = Math.sin(this.phase * 2.2) * 0.07 * marche;
      const joie = this.etat === 'salut' ? -0.9 + Math.sin(this.t * 16) * 0.5 : Math.sin(temps * 1.6 + this.maison[0]) * 0.18;
      parties.pinceG.rotation.x = joie;
      parties.pinceD.rotation.x = this.etat === 'salut' ? -1.8 - joie : -joie;
    } else if (genre === 'pattes') {
      const amp = marche * Math.min(0.75, 0.32 + this.v * 0.08);
      for (const [n, k] of [['AvG', 0], ['ArD', 0.4], ['AvD', Math.PI], ['ArG', Math.PI + 0.4]] as const) parties[n].rotation.x = Math.sin(this.phase + k) * amp;
      y = Math.abs(Math.sin(this.phase)) * 0.03 * marche;
    }
    if (this.etat === 'salut') {
      // Il saute de joie ; les plus lourds se balancent
      if (genre === 'fixe' || this.famille === 'tortue') roulis += Math.sin(this.t * 9) * 0.12;
      else y += Math.abs(Math.sin(this.t * 7.5)) * 0.26;
    }
    // Il bondit par-dessus les troncs et le ruisseau
    let saute = 0;
    if (genre !== 'fixe') for (const b of this.terrain.barrieres) {
      const large = b.demi + 0.75, d = projeter(b.a, b.b, this.x, this.z).d;
      if (d < large) saute = Math.max(saute, 1 - (d / large) ** 2);
    }
    y += saute * 0.62;
    groupe.position.set(this.x, this.sol() + y, this.z);
    groupe.rotation.set(tangage, this.cap + (this.etat === 'salut' ? 0 : tour), roulis, 'YXZ');
    const tourne = regarde === null ? Math.sin(temps * 0.7 + this.maison[0]) * 0.5 : THREE.MathUtils.clamp(vers(0, regarde - this.cap, 1), -1, 1);
    this.penche += (tourne - this.penche) * (1 - Math.exp(-dt * 4));
    parties.tete?.rotation.set(lapin ? Math.sin(temps * 13) * 0.02 : Math.sin(temps * 1.1 + this.maison[1]) * 0.08, this.penche * 0.8, 0);
    if (parties.queue) parties.queue.rotation.set(0.15, Math.sin(temps * (this.etat === 'libre' ? 1.8 : 8)) * 0.4, 0);
  }

  /** Centre approximatif, pour savoir si Ruby le touche. */
  centre(v: THREE.Vector3) {
    return v.set(this.x, this.corps.groupe.position.y + this.style.haut * 0.5, this.z);
  }
}

/** Ceux qui vivent en groupe : canards, manchots et dauphins. */
interface Bande {
  rentrer(): void;
  avancer(dt: number, temps: number, c: CommeCheval, rencontre: Rencontre): void;
  /** Touché par le doigt ? */
  touche(rayon: THREE.Ray, v: THREE.Vector3): boolean;
  /** Où le cheval va les rejoindre. */
  rejoindre(x: number, z: number): P2;
}

/** Une maman et ses trois petits font le tour de l'étang : canards sur l'eau, manchots sur la glace. */
class Ronde implements Bande {
  private corps: Corps[];
  private a = 2;
  private repos = 0;
  private joie = 0;

  constructor(groupe: THREE.Group, private etang: Etang) {
    const l: Espece[] = etang.glace ? ['manchot', 'bebeManchot', 'bebeManchot', 'bebeManchot'] : ['canard', 'caneton', 'caneton', 'caneton'];
    this.corps = l.map((e) => monterBete(e));
    this.corps.forEach(({ groupe: g }, i) => {
      g.scale.setScalar(etang.glace ? (i ? 1.05 : 1.7) : i ? 0.72 : 1.35);
      groupe.add(g);
    });
  }
  rentrer() {
    this.repos = 0;
  }
  private place(a: number, v: THREE.Vector3) {
    const { x, z, eau, r } = this.etang, d = (3.3 + 0.9 * Math.sin(a * 2 + 1)) * (r / 6.2);
    return v.set(x + Math.sin(a) * d, eau, z + Math.cos(a) * d);
  }
  avancer(dt: number, temps: number, c: CommeCheval, rencontre: Rencontre) {
    const { etang } = this, loin = ecart(etang.x, etang.z, c.x, c.z);
    for (const x of this.corps) x.groupe.visible = loin < 30;
    this.repos -= dt;
    this.joie -= dt;
    const mere = this.place(this.a, new THREE.Vector3()), d = ecart(mere.x, mere.z, c.x, c.z);
    const content = this.joie > 0;
    // Ils laissent passer le cheval ; les manchots s'arrêtent pour faire coucou
    this.a += dt * (etang.glace ? (content && d > 1.8 ? 0 : 0.3) : d < 2.2 ? 0.75 : 0.13);
    if (this.repos <= 0 && (d < 4.6 || loin < etang.r + 1.6)) {
      this.repos = 22;
      this.joie = etang.glace ? 5 : 3;
      rencontre(etang.glace ? 'manchot' : 'canard', mere.clone().add(new THREE.Vector3(0, 0.9, 0)));
    }
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    this.corps.forEach(({ groupe: g, parties }, i) => {
      const a = this.a - i * (etang.glace ? 0.34 : 0.27) - (i ? 0.08 : 0);
      this.place(a, p);
      this.place(a + 0.05, q);
      const cote = i ? (i % 2 ? 0.14 : -0.14) : 0, saut = content ? Math.abs(Math.sin(this.joie * 9 + i)) * 0.1 : 0;
      let cap = Math.atan2(q.x - p.x, q.z - p.z);
      if (etang.glace) {
        // Ils glissent, le ventre un peu penché ; le deuxième petit glisse sur le ventre
        if (content) cap = Math.atan2(c.x - p.x, c.z - p.z);
        const couche = i === 2 && !content ? 1.45 : content ? 0 : 0.16;
        g.position.set(p.x + cote * 2, etang.eau + saut * 1.6 + (couche > 1 ? 0.16 : 0), p.z + cote * 2);
        g.rotation.set(couche, cap, Math.sin(temps * (content ? 9 : 3) + i) * 0.1, 'YXZ');
        const bat = content ? 1.1 + Math.sin(temps * 14 + i) * 0.6 : 0.5 + Math.sin(temps * 3 + i) * 0.15;
        parties.aileG.rotation.z = bat;
        parties.aileD.rotation.z = -bat;
        return;
      }
      g.position.set(p.x + cote, etang.eau - 0.07 * g.scale.x + Math.sin(temps * 2.3 + i) * 0.015 + saut, p.z + cote);
      g.rotation.set(Math.sin(temps * 1.7 + i) * 0.04, cap, Math.sin(temps * 2 + i * 2) * 0.05);
    });
  }
  touche(rayon: THREE.Ray, v: THREE.Vector3) {
    return this.corps.some(({ groupe: g }) => g.visible && rayon.distanceToPoint(v.copy(g.position).setY(g.position.y + 0.25 * g.scale.x)) < 0.5);
  }
  rejoindre(x: number, z: number): P2 {
    const e = this.etang, a = Math.atan2(x - e.x, z - e.z), d = Math.min(e.r + 0.4, ecart(x, z, e.x, e.z));
    return [e.x + Math.sin(a) * d, e.z + Math.cos(a) * d];
  }
}

/** Deux dauphins sautent au large, là où Ruby regarde. */
class Dauphins implements Bande {
  private corps = [monterBete('dauphin'), monterBete('dauphin')];
  private x = 0;
  private repos = 0;
  /** Appelé quand un dauphin entre dans l'eau ou en sort. */
  quandPlouf: (p: THREE.Vector3) => void = () => {};
  private dehors = [false, false];

  constructor(groupe: THREE.Group, private terrain: Terrain) {
    this.corps.forEach(({ groupe: g }, i) => {
      g.scale.setScalar(i ? 1.35 : 1.75);
      groupe.add(g);
    });
  }
  rentrer() {
    this.repos = 0;
  }
  avancer(dt: number, temps: number, c: CommeCheval, rencontre: Rencontre) {
    this.repos -= dt;
    if (!this.corps.some(({ groupe: g }) => g.visible)) {
      // La vue est un peu à gauche du cheval ; s'il tourne le dos à la mer, ils restent en face de lui
      const a = vers(0, c.cap + 0.6, 1);
      this.x = c.x + (Math.abs(a) < 1.3 ? THREE.MathUtils.clamp(Math.tan(a) * 11, -13, 13) : 0);
    }
    const bord = c.z - this.terrain.versMer(c.x, c.z);
    this.corps.forEach(({ groupe: g }, i) => {
      // Un saut en arc, puis un moment sous l'eau
      const T = 5.2, t = (temps + i * 0.55) % T, vol = 1.5, u = t / vol, sens = Math.floor((temps + i * 0.55) / T) % 2 ? 1 : -1;
      g.visible = u < 1;
      const haut = 2.1 - i * 0.4, y = 4 * haut * u * (1 - u) - 0.55;
      g.position.set(this.x + sens * (u - 0.5) * 5.5, EAU_MER + y, bord + 13.5 + i * 2.2);
      g.rotation.set(-Math.atan2(4 * haut * (1 - 2 * u), 5.5), (sens * Math.PI) / 2, 0, 'YXZ');
      const dehors = u < 1 && y > 0;
      if (dehors !== this.dehors[i]) this.quandPlouf(g.position.clone().setY(EAU_MER + 0.1));
      this.dehors[i] = dehors;
      if (dehors && this.repos <= 0 && c.z > bord - 4.5) {
        this.repos = 32;
        rencontre('dauphin', g.position.clone());
      }
    });
  }
  touche(rayon: THREE.Ray, v: THREE.Vector3) {
    return this.corps.some(({ groupe: g }) => g.visible && rayon.distanceToPoint(v.copy(g.position)) < 1.3);
  }
  rejoindre(x: number, z: number): P2 {
    return [this.x, z - this.terrain.versMer(x, z) + 6];
  }
}

class Papillons {
  private ailes: THREE.InstancedMesh;
  private vols;
  private repos = 0;
  private danse = 0;
  private M = new THREE.Matrix4();
  private base = new THREE.Matrix4();
  private aile = new THREE.Matrix4();

  constructor(groupe: THREE.Group, private terrain: Terrain, fleurs: P2[]) {
    this.vols = fleurs.map((f, i) => ({ maison: f, p: new THREE.Vector3(f[0], 1, f[1]), avant: new THREE.Vector3(), cap: 0, i }));
    const bord = new THREE.Shape();
    bord.moveTo(0, -0.02);
    bord.bezierCurveTo(0.05, 0.14, 0.2, 0.2, 0.2, 0.09);
    bord.bezierCurveTo(0.2, 0.02, 0.12, 0, 0.1, -0.01);
    bord.bezierCurveTo(0.17, -0.04, 0.15, -0.15, 0.08, -0.13);
    bord.bezierCurveTo(0.04, -0.12, 0.01, -0.07, 0, -0.02);
    const g = new THREE.ShapeGeometry(bord, 5).scale(1.5, 1.5, 1).rotateX(Math.PI / 2);
    this.ailes = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.12 }), this.vols.length * 2);
    const teintes = ['#ff8fc0', '#ffb52e', '#8f7bf0', '#ffffff', '#56b8f5', '#ff7b5a'];
    for (let i = 0; i < this.vols.length * 2; i++) this.ailes.setColorAt(i, new THREE.Color(teintes[i >> 1]));
    this.ailes.frustumCulled = false;
    groupe.add(this.ailes);
  }
  rentrer() {
    this.repos = this.danse = 0;
  }
  avancer(dt: number, temps: number, c: CommeCheval, tete: THREE.Vector3, rencontre: Rencontre) {
    this.repos -= dt;
    this.danse -= dt;
    const but = new THREE.Vector3();
    for (const o of this.vols) {
      const t = temps + o.i * 7;
      const [x, z] = o.maison;
      const suit = this.danse > 0 && (o.i < 3 || ecart(o.p.x, o.p.z, c.x, c.z) < 5);
      if (suit) {
        const a = t * 1.5 + o.i * 2.1;
        but.set(tete.x + Math.sin(a) * 0.95, tete.y + 0.25 + Math.sin(t * 2.3) * 0.25, tete.z + Math.cos(a) * 0.95);
      } else but.set(x + Math.sin(t * 0.7) * 1.3 + Math.sin(t * 1.9) * 0.3, this.terrain.hauteur(x, z) + 0.85 + Math.sin(t * 1.3) * 0.35, z + Math.cos(t * 0.55) * 1.3);
      if (this.repos <= 0 && ecart(o.p.x, o.p.z, c.x, c.z) < 2.6) {
        this.repos = 30;
        this.danse = 13;
        rencontre('papillon', o.p.clone());
      }
      o.avant.copy(o.p);
      o.p.lerp(but, 1 - Math.exp(-dt * (suit ? 3 : 1.4)));
      if (o.p.distanceTo(o.avant) > dt * 0.1) o.cap = vers(o.cap, Math.atan2(o.p.x - o.avant.x, o.p.z - o.avant.z), 1 - Math.exp(-dt * 5));
      const bat = 0.1 + Math.abs(Math.sin(t * 8)) * 0.8;
      this.base.makeRotationY(o.cap).setPosition(o.p.x, o.p.y + Math.sin(t * 9) * 0.03, o.p.z);
      for (const s of [0, 1]) {
        this.aile.makeRotationZ(bat);
        if (s) this.aile.premultiply(this.M.makeScale(-1, 1, 1));
        this.ailes.setMatrixAt(o.i * 2 + s, this.M.multiplyMatrices(this.base, this.aile));
      }
    }
    this.ailes.instanceMatrix.needsUpdate = true;
  }
}

export class Animaux {
  readonly betes: Bete[];
  private bandes: Bande[] = [];
  private papillons: Papillons | null;
  private v = new THREE.Vector3();

  constructor(groupe: THREE.Group, terrain: Terrain, plouf: (p: THREE.Vector3) => void) {
    const places: P2[] = [[1.7, -0.6], [-1.6, -0.9], [1.5, -2.2], [-1.8, -2.4], [2.4, -1.6], [-2.5, -1.4]];
    const { betes, papillons } = HABITANTS[terrain.id];
    this.betes = betes.map((h, i) => {
      const corps = monterBete(h.espece);
      groupe.add(corps.groupe);
      return new Bete(terrain, h, corps, places[i]);
    });
    // La mare de la forêt est trop petite pour les canards
    if (terrain.etang && terrain.etang.r > 5) this.bandes.push(new Ronde(groupe, terrain.etang));
    if (terrain.plan.mer !== null) {
      const d = new Dauphins(groupe, terrain);
      d.quandPlouf = plouf;
      this.bandes.push(d);
    }
    this.papillons = papillons.length ? new Papillons(groupe, terrain, papillons) : null;
  }

  /** Nouvelle balade : tout le monde est chez soi. */
  rentrer() {
    for (const b of [...this.betes, ...this.bandes, this.papillons]) b?.rentrer();
  }

  avancer(dt: number, temps: number, c: CommeCheval, tete: THREE.Vector3, rencontre: Rencontre) {
    for (const b of this.betes) {
      b.avancer(dt, temps, c, rencontre);
      b.corps.groupe.visible = ecart(b.x, b.z, c.x, c.z) < 28; // trop loin pour être vu
    }
    for (const b of this.bandes) b.avancer(dt, temps, c, rencontre);
    this.papillons?.avancer(dt, temps, c, tete, rencontre);
  }

  /** Animal sous le doigt : où doit aller le cheval pour le rejoindre, ou rien. */
  viser(rayon: THREE.Ray, x: number, z: number): P2 | null {
    let mieux: Bete | null = null, pres = Infinity;
    for (const b of this.betes) {
      const d = rayon.origin.distanceTo(b.centre(this.v));
      if (rayon.distanceToPoint(this.v) < Math.max(0.35, b.style.haut * 0.45) + d * 0.02 && d < pres) [mieux, pres] = [b, d];
    }
    if (mieux) {
      mieux.attend = 14;
      const d = ecart(x, z, mieux.x, mieux.z), k = Math.max(0, d - 1.7) / (d || 1);
      return [x + (mieux.x - x) * k, z + (mieux.z - z) * k];
    }
    return this.bandes.find((b) => b.touche(rayon, this.v))?.rejoindre(x, z) ?? null;
  }
}
