// Les soins où l'outil reste dans la main de Ruby : brosser, laver, curer les sabots,
// nettoyer la stalle et tresser la crinière. Aucun ne peut être raté.

import * as THREE from 'three';
import { doucher, ebrouement, froisserPaille, frotter, gratter, mousser, note, plop, tinter } from '../audio/bruitages';
import { dire } from '../audio/voix';
import type { NomPatte } from '../cheval/allures';
import { TRESSES } from '../cheval/accessoires';
import type { V3 } from '../cheval/forme';
import { des } from '../monde/pre';
import { Mousse } from './mousse';
import { brouette, crottin, CUVE, dessousDeSabot, douche, LONGUEUR_JET, type NomObjet } from './objets';
import type { Contexte } from './soins';

export interface Geste {
  /** Le doigt touche l'écran. Renvoie où tenir l'outil, ou rien s'il ne touche rien d'utile. */
  toucher(rayon: THREE.Ray, nouveau: boolean): THREE.Vector3 | null;
  avancer?(dt: number): void;
  /** Quoi toucher maintenant, pour le montrer si Ruby hésite. */
  indice(p: THREE.Vector3): THREE.Vector3 | null;
  /** L'outil flotte à cette distance quand il ne touche rien. */
  attente: THREE.Vector3;
  /** Le point à fêter, quand tout est fini. */
  fait: THREE.Vector3 | null;
  /** Range ce que le geste a ajouté, qu'il soit fini ou non. */
  quitter?(): void;
}

const HAUT = new THREE.Vector3(0, 1, 0);

/** Tourne un outil dont le dessous (-y) doit toucher une surface de normale `n`. */
function plaquer(objet: THREE.Object3D, n: THREE.Vector3, camera: THREE.Camera) {
  const x = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  x.addScaledVector(n, -x.dot(n)).normalize();
  objet.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, new THREE.Vector3().crossVectors(x, n)));
}

// --- Brosser et laver : on frotte la peau -------------------------------------------

abstract class Frottement implements Geste {
  attente = new THREE.Vector3(0.45, 1, 0.1);
  fait: THREE.Vector3 | null = null;
  protected chemin = 0;
  private dernier: THREE.Vector3 | null = null;
  private prochain = 0;

  constructor(protected c: Contexte, protected objet: THREE.Object3D) {}

  /** L'outil passe sur ce point (repère du cheval). */
  protected abstract passer(p: V3, n: V3): void;
  /** Le bruit et les petites images. `cadence` : au plus une fois par ce nombre de millisecondes. */
  protected abstract effet(point: THREE.Vector3): void;
  protected abstract cadence: number;
  protected tenir(point: THREE.Vector3, n: THREE.Vector3) {
    plaquer(this.objet, n, this.c.camera);
    return point.clone();
  }
  protected frotte(_point: THREE.Vector3) {}

  toucher(rayon: THREE.Ray, nouveau: boolean) {
    const ch = this.c.cheval(), r = ch.viser(rayon.origin, rayon.direction);
    if (nouveau || !r) this.dernier = null;
    if (!r) return null;
    this.c.vie().sage = true;
    const point = ch.groupe.localToWorld(new THREE.Vector3(...r.point)), avant = this.dernier;
    const pose = this.tenir(point, new THREE.Vector3(...r.normale));
    const pas = avant ? avant.distanceTo(point) : 0;
    if (avant && pas < 0.025) return pose;
    // Un geste rapide laisse des trous : on frotte aussi entre les deux points
    const depuis = avant ? ch.groupe.worldToLocal(avant.clone()).toArray() : r.point;
    const n = Math.min(6, Math.ceil(pas / 0.08)) || 1;
    for (let i = 1; i <= n; i++) this.passer(r.point.map((p, k) => depuis[k] + ((p - depuis[k]) * i) / n) as V3, r.normale);
    this.dernier = point;
    if (!avant) return pose;
    this.chemin += pas;
    if (performance.now() > this.prochain) {
      this.prochain = performance.now() + this.cadence;
      this.effet(point);
    }
    this.frotte(point);
    return pose;
  }

  indice(p: THREE.Vector3) {
    return p.set(0.3, this.c.cheval().anatomie.yCorps + 0.05, 0.05).multiplyScalar(this.c.cheval().anatomie.echelle);
  }

  protected briller(nom: 'etoile' | 'goutte') {
    const { yCorps, echelle } = this.c.cheval().anatomie;
    for (const [y, z] of [[0.15, 0.35], [0.2, 0], [0.12, -0.35], [-0.1, 0.1]]) this.c.particules.lancer(nom, new THREE.Vector3(0.3, yCorps + y, z).multiplyScalar(echelle), 5);
  }
}

class Brossage extends Frottement {
  protected cadence = 120;
  private sale = this.c.cheval().salete() > 0;
  private enleve = 0;
  private commence = false;

  protected passer(p: V3) {
    this.enleve += this.c.cheval().brosser(p, 0.17);
  }
  protected effet(point: THREE.Vector3) {
    frotter();
    this.c.particules.lancer(this.enleve > 0.5 ? 'poussiere' : 'etoile', point, this.enleve > 0.5 ? 3 : 1);
    this.enleve = 0;
  }
  protected frotte(point: THREE.Vector3) {
    if (!this.commence) this.c.commence('brosse');
    this.commence = true;
    // Presque tout est parti : le reste s'envole d'un coup, pas besoin de chercher la dernière tache
    if (this.sale ? this.c.cheval().salete() > 0.22 : this.chemin < 3) return;
    this.c.cheval().salir(0);
    this.briller('etoile');
    this.fait = point;
  }
}

/** Assez de mousse pour couvrir le côté que Ruby voit. */
const ASSEZ = 150;

/** D'abord l'éponge et la mousse. Quand il y en a partout, l'éponge devient une douche. */
class Lavage extends Frottement {
  protected cadence = 150;
  private mousse = new Mousse(this.c.cheval().groupe);
  private douche: THREE.Group | null = null;
  private hasard = des(5);
  private commence = false;
  private seche = 0;
  private jet = 0;
  private bout: THREE.Vector3 | null = null;

  protected tenir(point: THREE.Vector3, n: THREE.Vector3) {
    if (!this.douche) return super.tenir(point, n);
    // La pomme de douche reste à distance, un peu au-dessus
    const d = n.clone().addScaledVector(HAUT, 0.55).normalize();
    plaquer(this.objet, d, this.c.camera);
    this.jet = 0.25;
    return point.clone().addScaledVector(d, LONGUEUR_JET);
  }

  protected passer(p: V3, n: V3) {
    const ch = this.c.cheval();
    if (this.douche) return void this.mousse.rincer(p, 0.24);
    ch.brosser(p, 0.22);
    const N = new THREE.Vector3(...n), u = new THREE.Vector3().crossVectors(N, Math.abs(n[1]) > 0.9 ? new THREE.Vector3(1, 0, 0) : HAUT).normalize(), v = new THREE.Vector3().crossVectors(N, u);
    for (let i = 0; i < 6; i++) {
      const a = this.hasard(0, 6.28), r = 0.15 * Math.sqrt(this.hasard());
      this.mousse.ajouter(new THREE.Vector3(...p).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r), ch.anatomie.champ, this.hasard());
    }
  }

  protected effet(point: THREE.Vector3) {
    if (this.douche) {
      doucher();
      this.c.particules.lancer('goutte', point, 4);
    } else {
      mousser();
      this.c.particules.lancer('bulle', point, 2);
    }
  }

  protected frotte(point: THREE.Vector3) {
    if (!this.commence) this.c.commence('laver');
    this.commence = true;
    if (!this.douche && (this.mousse.nombre >= ASSEZ || this.chemin > 7)) this.sortirLaDouche();
    else if (this.douche && !this.bout && this.mousse.nombre < 14) {
      // Tout propre : il s'ébroue et envoie de l'eau partout
      this.mousse.rincer([0, 1, 0], 9);
      this.c.cheval().salir(0);
      this.bout = point;
    }
  }

  private sortirLaDouche() {
    this.c.cheval().salir(0);
    this.douche = douche();
    this.objet.clear();
    this.objet.add(this.douche);
    dire('soi-10');
    note(5);
  }

  avancer(dt: number) {
    this.mousse.avancer(dt);
    if (this.douche) this.douche.userData.jet.visible = (this.jet -= dt) > 0 && !this.bout;
    if (!this.bout) return;
    const avant = this.seche;
    this.seche += dt;
    if (avant < 0.35 && this.seche >= 0.35) {
      this.c.vie().sage = false;
      this.c.vie().reagir('ebrouer');
      ebrouement();
      this.briller('goutte');
    }
    if (this.seche > 1.5) {
      this.briller('etoile');
      this.fait = this.bout;
    }
  }

  quitter() {
    this.mousse.liberer();
  }
}

// --- Les sabots ------------------------------------------------------------------------

/** Sous le sabot, dans le repère de son os. */
const SOLE = new THREE.Vector3(0, -0.152, 0.034);

class Sabots implements Geste {
  attente = new THREE.Vector3(0.6, 0.45, 0.1);
  fait: THREE.Vector3 | null = null;
  private sole = dessousDeSabot();
  private patte: NomPatte | null = null;
  private coups = 0;
  private dernier: THREE.Vector3 | null = null;
  private chute: { v: THREE.Vector3; t: number } | null = null;
  private v = new THREE.Vector3();

  constructor(private c: Contexte, objet: THREE.Object3D) {
    dire('soi-11');
    objet.rotation.set(0.3, 0, -0.5);
  }

  private pied(n: NomPatte, p: THREE.Vector3) {
    this.c.cheval().groupe.updateMatrixWorld(true);
    return this.c.cheval().os['sabot' + n].localToWorld(p.copy(SOLE));
  }

  toucher(rayon: THREE.Ray, nouveau: boolean) {
    const p = new THREE.Vector3();
    if (this.chute) return null;
    if (!this.patte) {
      // Les pattes du côté de la caméra : on prend celle qui est la plus proche du doigt
      let mieux: NomPatte | null = null, d = 0.34;
      for (const n of ['AvG', 'ArG'] as const) {
        this.pied(n, p);
        for (const y of [0, 0.2, 0.4]) {
          const e = rayon.distanceToPoint(this.v.copy(p).setY(p.y + y));
          if (e < d) [mieux, d] = [n, e];
        }
      }
      if (!mieux) return null;
      this.patte = this.c.vie().patte = mieux;
      this.c.vie().sage = true;
      this.sole.position.copy(SOLE);
      this.c.cheval().os['sabot' + mieux].add(this.sole);
      ebrouement(1);
      return this.pied(mieux, p).add(this.v.set(0.3, 0.25, 0));
    }
    this.pied(this.patte, p);
    if (!this.c.vie().patteLevee || rayon.distanceToPoint(p) > 0.26) return null;
    // Chaque toucher ou chaque petit frottement décoince un peu le caillou
    if (nouveau || !this.dernier || this.dernier.distanceTo(rayon.direction) > 0.018) {
      this.dernier = rayon.direction.clone();
      this.coups++;
      gratter();
      this.c.particules.lancer('miette', p, 4, ['#8a6a4e', '#6f543f']);
      const caillou = this.sole.userData.caillou as THREE.Object3D;
      caillou.rotation.set(Math.random() * 0.6, Math.random(), Math.random() * 0.6);
      caillou.position.y = -0.02 - this.coups * 0.004;
      if (this.coups >= 5) this.tomber(caillou);
    }
    return p.addScaledVector(this.v.copy(this.c.camera.position).sub(p).normalize(), 0.05 + 0.03 * (this.coups % 2));
  }

  private tomber(caillou: THREE.Object3D) {
    this.c.scene.attach(caillou);
    this.chute = { v: new THREE.Vector3(0.7, 1.5, 0.35), t: 0 };
    tinter();
  }

  avancer(dt: number) {
    if (!this.chute) return;
    const { v } = this.chute, caillou = this.sole.userData.caillou as THREE.Object3D, avant = this.chute.t;
    this.chute.t += dt;
    v.y -= 6 * dt;
    caillou.position.addScaledVector(v, dt);
    caillou.rotation.x += v.x * dt * 9;
    if (caillou.position.y < 0.04) {
      caillou.position.y = 0.04;
      v.multiplyScalar(0.4).y *= -1;
    }
    if (avant < 0.5 && this.chute.t >= 0.5) {
      this.c.particules.lancer('etoile', this.pied(this.patte!, new THREE.Vector3()), 8);
      this.c.vie().patte = null;
    }
    if (this.chute.t > 0.9 && this.c.vie().patteAuSol) this.fait = this.pied(this.patte!, new THREE.Vector3()).setY(0.35);
  }

  indice(p: THREE.Vector3) {
    if (this.chute) return null;
    return this.patte ? this.pied(this.patte, p) : this.pied('AvG', p).setY(0.22);
  }

  quitter() {
    this.sole.removeFromParent();
    (this.sole.userData.caillou as THREE.Object3D).removeFromParent();
  }
}

// --- La stalle ----------------------------------------------------------------------------

/** Trois petits tas, là où la caméra les voit bien. */
const LIEUX: [number, number][] = [[0.78, 0.66], [0.98, -0.08], [0.2, 1.42]];
const GARAGE = new THREE.Vector3(1.42, 0, -0.95);

/** Ce qui traîne dans la stalle. Reste là tant que Ruby ne le ramasse pas. */
export class Crottins {
  tas: { o: THREE.Group; t: number; numero: number }[] = [];
  /** La paille fraîche reste au sol jusqu'au prochain nettoyage. */
  paille: THREE.InstancedMesh | null = null;
  constructor(private stalle: THREE.Object3D) {}

  salir() {
    if (this.tas.length) return;
    this.tas = LIEUX.map(([x, z], numero) => {
      const o = crottin();
      o.position.set(x, 0, z);
      o.rotation.y = numero * 2;
      this.stalle.add(o);
      return { o, t: -1, numero };
    });
  }
  /** Le tas sous le doigt, s'il n'est pas déjà ramassé. */
  viser(rayon: THREE.Ray, marge = 0.24) {
    const p = new THREE.Vector3();
    return this.tas.filter((x) => x.t < 0).map((x) => ({ x, d: rayon.distanceToPoint(p.copy(x.o.position).setY(0.06)) })).filter((x) => x.d < marge).sort((a, b) => a.d - b.d)[0]?.x;
  }
  /** Ruby va voir un autre cheval : chacun sa stalle. */
  vider() {
    for (const x of this.tas) x.o.removeFromParent();
    this.tas = [];
    this.balayer();
  }
  balayer() {
    this.paille?.removeFromParent();
    this.paille?.dispose();
    this.paille = null;
  }
}

class Nettoyage implements Geste {
  attente = new THREE.Vector3(0.7, 0.3, 0.8);
  fait: THREE.Vector3 | null = null;
  private brouette = brouette();
  private paille: THREE.InstancedMesh | null = null;
  private t = 0;
  private r = des(8);

  constructor(private c: Contexte, private objet: THREE.Object3D) {
    c.crottins.salir();
    this.brouette.position.copy(GARAGE);
    this.brouette.rotation.y = -0.75;
    c.stalle.add(this.brouette);
    objet.rotation.set(0.25, 0.5, 0);
    c.commence('stalle');
  }

  toucher(rayon: THREE.Ray) {
    const x = this.c.crottins.viser(rayon);
    if (!x) return null;
    x.t = 0;
    frotter();
    this.c.particules.lancer('miette', x.o.position, 5, ['#f6dd8e', '#e5bf62']);
    return x.o.position.clone().setY(0.03);
  }

  avancer(dt: number) {
    const { tas } = this.c.crottins;
    for (const x of tas) {
      if (x.t < 0 || x.t >= 1) continue;
      // Un petit vol en cloche jusqu'à la brouette, posé sur la pelle
      const [x0, z0] = LIEUX[x.numero], but = CUVE.clone().add(GARAGE).add(new THREE.Vector3((x.numero - 1) * 0.13, 0, x.numero % 2 ? 0.05 : -0.05));
      x.t = Math.min(1, x.t + dt / 0.85);
      const u = x.t * x.t * (3 - 2 * x.t);
      x.o.position.set(x0 + (but.x - x0) * u, but.y * u + Math.sin(Math.PI * u) * 0.55, z0 + (but.z - z0) * u);
      if (x.t < 1) this.objet.position.copy(x.o.position).y -= 0.02;
      else {
        plop();
        note(x.numero * 2);
        this.brouette.scale.set(1.06, 0.92, 1.06);
      }
    }
    this.brouette.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.exp(-dt * 9));
    if (!tas.every((x) => x.t >= 1)) return;
    if (!this.paille) this.etaler();
    this.t += dt;
    this.tomber();
    if (this.t > 1.9) this.fait = new THREE.Vector3(0.6, 0.35, 0.7);
  }

  private brins: { x: number; z: number; tour: number; dans: number; y: number }[] = [];
  private etaler() {
    froisserPaille();
    this.c.crottins.balayer();
    this.paille = this.c.crottins.paille = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 0.014, 0.016), new THREE.MeshLambertMaterial(), 260);
    const teintes = ['#fbe9ac', '#f6dd8e', '#f0cf74'].map((c) => new THREE.Color(c));
    for (let i = 0; i < 260; i++) {
      this.brins.push({ x: this.r(-0.7, 1.9), z: this.r(-0.8, 2.1), tour: this.r(0, 6.3), dans: this.r(0, 0.7), y: this.r(0.02, 0.05) });
      this.paille.setColorAt(i, teintes[i % 3]);
    }
    this.paille.frustumCulled = false;
    this.c.stalle.add(this.paille);
  }
  private tomber() {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), un = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    this.brins.forEach((b, i) => {
      const y = Math.max(b.y, 2.6 - 2.6 * Math.max(0, this.t - b.dans) * 1.6), vole = y > b.y ? 1 : 0;
      this.paille!.setMatrixAt(i, m.compose(p.set(b.x, y, b.z), q.setFromEuler(e.set(vole * y * 2, b.tour + vole * y, vole * 0.6 * Math.sin(y * 5))), un));
    });
    this.paille!.instanceMatrix.needsUpdate = true;
  }

  indice(p: THREE.Vector3) {
    const x = this.c.crottins.tas.find((y) => y.t < 0);
    return x ? p.copy(x.o.position).setY(0.08) : null;
  }

  quitter() {
    this.brouette.removeFromParent();
    if (this.paille && !this.fait) this.c.crottins.balayer();
    // Ce qui est déjà dans la brouette part avec elle ; le reste attend sur la paille
    const { crottins } = this.c, reste = crottins.tas.filter((x) => x.t < 0);
    for (const x of crottins.tas) if (x.t >= 0) x.o.removeFromParent();
    crottins.tas = reste;
  }
}

// --- La crinière ----------------------------------------------------------------------------

class Coiffure implements Geste {
  attente = new THREE.Vector3(0.4, 1.4, 0.5);
  fait: THREE.Vector3 | null = null;
  private n = 0;
  private avance = 0;
  private fini = 0;
  private dernier: THREE.Vector3 | null = null;
  private prochain = 0;
  private meches: THREE.Vector3[];

  constructor(private c: Contexte, private objet: THREE.Object3D) {
    const ch = c.cheval(), a = ch.anatomie, ami = c.apparence();
    this.meches = a.attaches.filter((x) => x.cote > 0).map((x) => new THREE.Vector3(x.p[0] + 0.05, x.p[1] - 0.04, x.p[2]).multiplyScalar(a.echelle));
    ch.equiper({ ...ami, accessoires: [...ami.accessoires.filter((x) => x !== 'tresses'), 'tresses'] });
    ch.tresser(0);
    c.commence('coiffer');
  }

  /** La mèche que Ruby tresse en ce moment. */
  private get ici() {
    return this.meches[Math.min(this.n, TRESSES - 1) * 2];
  }

  toucher(rayon: THREE.Ray, nouveau: boolean) {
    if (this.fini) return null;
    let mieux: THREE.Vector3 | null = null, d = 0.24;
    for (const m of this.meches) {
      const e = rayon.distanceToPoint(m);
      if (e < d) [mieux, d] = [m, e];
    }
    if (!mieux) return null;
    this.c.vie().sage = true;
    const p = rayon.closestPointToPoint(mieux, new THREE.Vector3());
    this.objet.quaternion.copy(this.c.camera.quaternion); // bien de face, les dents vers le bas
    const pas = nouveau || !this.dernier ? 0.12 : this.dernier.distanceTo(p);
    this.dernier = p;
    this.avance += Math.min(0.2, pas);
    if (pas > 0.01 && performance.now() > this.prochain) {
      this.prochain = performance.now() + 170;
      frotter();
    }
    if (this.avance > 0.36) {
      const { ici } = this;
      this.avance = 0;
      this.n++;
      this.c.cheval().tresser(this.n);
      note(this.n + 1);
      this.c.particules.lancer('etoile', ici, 6);
      if (this.n === TRESSES) this.fini = 0.01;
    }
    return p.clone().addScaledVector(rayon.direction, -0.1);
  }

  avancer(dt: number) {
    if (this.fini && (this.fini += dt) > 0.6) this.fait = this.meches[4].clone();
  }
  indice(p: THREE.Vector3) {
    return this.fini ? null : p.copy(this.ici);
  }
  quitter() {
    this.c.cheval().equiper(this.c.apparence());
  }
}

export const GESTES: Partial<Record<NomObjet, new (c: Contexte, objet: THREE.Object3D) => Geste>> = {
  brosse: Brossage, laver: Lavage, sabots: Sabots, stalle: Nettoyage, coiffer: Coiffure,
};
