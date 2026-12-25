// La vie du pré : lapins, renard, faon, canards et papillons. Personne ne s'enfuit : ils
// viennent dire bonjour, puis suivent le cheval un moment avant de rentrer chez eux.

import * as THREE from 'three';
import type { Espece } from './betes';
import { monterBete, type Corps } from './charger';
import { BARRIERES, ETANG, RAYON, RONDS, ecart, hauteur, projeter, type P2 } from './relief';

export type Famille = 'lapin' | 'renard' | 'faon' | 'canard' | 'papillon';
export interface CommeCheval { x: number; z: number; cap: number; v: number }
type Rencontre = (f: Famille, point: THREE.Vector3) => void;

/** Où habite chaque animal. */
export const MAISONS: { espece: Espece; famille: Famille; en: P2 }[] = [
  { espece: 'lapin', famille: 'lapin', en: [5.5, -13.8] },
  { espece: 'lapinBlanc', famille: 'lapin', en: [-13, -7.5] },
  { espece: 'lapin', famille: 'lapin', en: [22, 8.5] },
  { espece: 'renard', famille: 'renard', en: [-9, 12] },
  { espece: 'faon', famille: 'faon', en: [6, 19.5] },
];
const FLEURS: P2[] = [[-6, -6.8], [0.5, -7], [5, -1], [-11.5, -1.5], [12, -3], [-3, 9.5]];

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

  constructor(readonly famille: Famille, private maison: P2, readonly corps: Corps, private place: P2) {
    [this.x, this.z] = maison;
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
      rencontre(this.famille, new THREE.Vector3(this.x, hauteur(this.x, this.z) + (this.famille === 'faon' ? 1.2 : 0.75), this.z));
    }
    if (this.etat === 'salut') {
      this.cap = vers(this.cap, versCheval, 1 - Math.exp(-dt * 8));
      if (this.t < 0) Object.assign(this, { etat: 'suit', t: 15 });
    } else if (this.etat === 'suit') {
      const s = Math.sin(c.cap), k = Math.cos(c.cap), [px, pz] = this.place;
      this.but = [c.x + px * k + pz * s, c.z - px * s + pz * k];
      const e = ecart(this.x, this.z, ...this.but);
      voulue = e < 0.5 ? 0 : Math.min(6.6, e * 1.8);
      if (this.t < 0) Object.assign(this, { etat: 'libre', repos: 25, but: this.maison });
    } else if (this.attend > 0) this.cap = vers(this.cap, versCheval, 1 - Math.exp(-dt * 5));
    else if (this.but) {
      const e = ecart(this.x, this.z, ...this.but);
      voulue = ecart(this.x, this.z, ...this.maison) > 5 ? 3 : 1;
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
    this.eviter(c);
    this.dessiner(dt, temps, regarde);
  }

  /** Ni dans un arbre, ni dans l'étang, ni sous les pieds du cheval. */
  private eviter(c: CommeCheval) {
    for (const o of [...RONDS, { x: ETANG.x, z: ETANG.z, r: ETANG.r + 0.6 }, { x: c.x, z: c.z, r: 1.15 }]) {
      const d = ecart(this.x, this.z, o.x, o.z);
      if (d >= o.r || !d) continue;
      this.x = o.x + ((this.x - o.x) * o.r) / d;
      this.z = o.z + ((this.z - o.z) * o.r) / d;
    }
    const d = Math.hypot(this.x, this.z);
    if (d > RAYON) [this.x, this.z] = [(this.x * RAYON) / d, (this.z * RAYON) / d];
  }

  private dessiner(dt: number, temps: number, regarde: number | null) {
    const { groupe, parties } = this.corps, lapin = this.famille === 'lapin';
    const marche = Math.min(1, this.v / 0.6);
    this.phase += dt * (lapin ? 9 + this.v * 1.2 : 5 + this.v * 3.2) * (marche > 0.05 || this.phase % Math.PI > 0.3 ? 1 : 0);
    let y = 0, tangage = 0;
    if (lapin) {
      const bond = Math.abs(Math.sin(this.phase)) * marche;
      y = bond * (0.13 + this.v * 0.035);
      tangage = -Math.cos(this.phase) * Math.sign(Math.sin(this.phase)) * 0.28 * marche;
    } else {
      const amp = marche * Math.min(0.75, 0.32 + this.v * 0.08);
      for (const [n, k] of [['AvG', 0], ['ArD', 0.4], ['AvD', Math.PI], ['ArG', Math.PI + 0.4]] as const) parties[n].rotation.x = Math.sin(this.phase + k) * amp;
      y = Math.abs(Math.sin(this.phase)) * 0.03 * marche;
    }
    if (this.etat === 'salut') y += Math.abs(Math.sin(this.t * 7.5)) * 0.26; // il saute de joie
    // Il bondit par-dessus les troncs et le ruisseau
    let saute = 0;
    for (const b of BARRIERES) {
      const large = b.demi + 0.75, d = projeter(b.a, b.b, this.x, this.z).d;
      if (d < large) saute = Math.max(saute, 1 - (d / large) ** 2);
    }
    y += saute * 0.62;
    groupe.position.set(this.x, hauteur(this.x, this.z) + y, this.z);
    groupe.rotation.set(tangage, this.cap, 0, 'YXZ');
    const tourne = regarde === null ? Math.sin(temps * 0.7 + this.maison[0]) * 0.5 : THREE.MathUtils.clamp(vers(0, regarde - this.cap, 1), -1, 1);
    this.penche += (tourne - this.penche) * (1 - Math.exp(-dt * 4));
    parties.tete.rotation.set(lapin ? Math.sin(temps * 13) * 0.02 : Math.sin(temps * 1.1 + this.maison[1]) * 0.08, this.penche * 0.8, 0);
    if (parties.queue) parties.queue.rotation.set(0.15, Math.sin(temps * (this.etat === 'libre' ? 1.8 : 8)) * 0.4, 0);
  }

  /** Centre approximatif, pour savoir si Ruby le touche. */
  centre(v: THREE.Vector3) {
    return v.set(this.x, this.corps.groupe.position.y + (this.famille === 'faon' ? 0.65 : 0.35), this.z);
  }
}

/** Une maman canard et ses trois petits font le tour de l'étang. */
class Canards {
  private corps = (['canard', 'caneton', 'caneton', 'caneton'] as const).map((e) => monterBete(e));
  private a = 2;
  private repos = 0;
  private joie = 0;

  constructor(groupe: THREE.Group) {
    this.corps.forEach(({ groupe: g }, i) => {
      g.scale.setScalar(i ? 0.72 : 1.35);
      groupe.add(g);
    });
  }
  rentrer() {
    this.repos = 0;
  }
  montrer(oui: boolean) {
    for (const x of this.corps) x.groupe.visible = oui;
  }
  private place(a: number, v: THREE.Vector3) {
    const r = 3.3 + 0.9 * Math.sin(a * 2 + 1);
    return v.set(ETANG.x + Math.sin(a) * r, ETANG.eau, ETANG.z + Math.cos(a) * r);
  }
  avancer(dt: number, temps: number, c: CommeCheval, rencontre: Rencontre) {
    this.repos -= dt;
    this.joie -= dt;
    const mere = this.place(this.a, new THREE.Vector3()), d = ecart(mere.x, mere.z, c.x, c.z);
    const dansEtang = ecart(ETANG.x, ETANG.z, c.x, c.z) < ETANG.r + 1.6;
    // Ils laissent passer le cheval
    this.a += dt * (d < 2.2 ? 0.75 : 0.13);
    if (this.repos <= 0 && (d < 4.6 || dansEtang)) {
      this.repos = 22;
      this.joie = 3;
      rencontre('canard', mere.clone().add(new THREE.Vector3(0, 0.9, 0)));
    }
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    this.corps.forEach(({ groupe: g }, i) => {
      const a = this.a - i * 0.27 - (i ? 0.08 : 0);
      this.place(a, p);
      this.place(a + 0.05, q);
      const cote = i ? (i % 2 ? 0.14 : -0.14) : 0;
      g.position.set(p.x + cote, ETANG.eau - 0.07 * g.scale.x + Math.sin(temps * 2.3 + i) * 0.015 + (this.joie > 0 ? Math.abs(Math.sin(this.joie * 9 + i)) * 0.1 : 0), p.z + cote);
      g.rotation.set(Math.sin(temps * 1.7 + i) * 0.04, Math.atan2(q.x - p.x, q.z - p.z), Math.sin(temps * 2 + i * 2) * 0.05);
    });
  }
  touche(rayon: THREE.Ray, v: THREE.Vector3) {
    return this.corps.some(({ groupe: g }) => rayon.distanceToPoint(v.copy(g.position).setY(g.position.y + 0.25)) < 0.5);
  }
}

class Papillons {
  private ailes: THREE.InstancedMesh;
  private vols = FLEURS.map((f, i) => ({ maison: f, p: new THREE.Vector3(f[0], 1, f[1]), avant: new THREE.Vector3(), cap: 0, i }));
  private repos = 0;
  private danse = 0;
  private M = new THREE.Matrix4();
  private base = new THREE.Matrix4();
  private aile = new THREE.Matrix4();

  constructor(groupe: THREE.Group) {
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
      } else but.set(x + Math.sin(t * 0.7) * 1.3 + Math.sin(t * 1.9) * 0.3, hauteur(x, z) + 0.85 + Math.sin(t * 1.3) * 0.35, z + Math.cos(t * 0.55) * 1.3);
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
  private betes: Bete[];
  private canards: Canards;
  private papillons: Papillons;
  private v = new THREE.Vector3();

  constructor(groupe: THREE.Group) {
    const places: P2[] = [[1.7, -0.6], [-1.6, -0.9], [1.5, -2.2], [-1.8, -2.4], [2.4, -1.6]];
    this.betes = MAISONS.map(({ espece, famille, en }, i) => {
      const corps = monterBete(espece);
      groupe.add(corps.groupe);
      if (famille === 'lapin') corps.groupe.scale.setScalar(1.15);
      return new Bete(famille, en, corps, places[i]);
    });
    this.canards = new Canards(groupe);
    this.papillons = new Papillons(groupe);
  }

  /** Nouvelle balade : tout le monde est chez soi. */
  rentrer() {
    for (const b of [...this.betes, this.canards, this.papillons]) b.rentrer();
  }

  avancer(dt: number, temps: number, c: CommeCheval, tete: THREE.Vector3, rencontre: Rencontre) {
    for (const b of this.betes) {
      b.avancer(dt, temps, c, rencontre);
      b.corps.groupe.visible = ecart(b.x, b.z, c.x, c.z) < 28; // trop loin pour être vu
    }
    this.canards.avancer(dt, temps, c, rencontre);
    this.canards.montrer(ecart(ETANG.x, ETANG.z, c.x, c.z) < 30);
    this.papillons.avancer(dt, temps, c, tete, rencontre);
  }

  /** Animal sous le doigt : où doit aller le cheval pour le rejoindre, ou rien. */
  viser(rayon: THREE.Ray, x: number, z: number): P2 | null {
    let mieux: Bete | null = null, pres = Infinity;
    for (const b of this.betes) {
      const d = rayon.origin.distanceTo(b.centre(this.v));
      if (rayon.distanceToPoint(this.v) < (b.famille === 'faon' ? 0.55 : 0.35) + d * 0.02 && d < pres) [mieux, pres] = [b, d];
    }
    if (mieux) {
      mieux.attend = 14;
      const d = ecart(x, z, mieux.x, mieux.z), k = Math.max(0, d - 1.7) / (d || 1);
      return [x + (mieux.x - x) * k, z + (mieux.z - z) * k];
    }
    if (!this.canards.touche(rayon, this.v)) return null;
    const a = Math.atan2(x - ETANG.x, z - ETANG.z), d = Math.min(ETANG.r + 0.4, ecart(x, z, ETANG.x, ETANG.z));
    return [ETANG.x + Math.sin(a) * d, ETANG.z + Math.cos(a) * d];
  }
}
