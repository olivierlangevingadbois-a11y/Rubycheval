// Les gestes de soin : ce qui se passe quand Ruby prend un objet et l'offre au cheval.
// On ne peut pas rater : un objet lâché n'importe où va tout seul jusqu'au cheval.

import * as THREE from 'three';
import { croquer, frotter, gorgee } from '../audio/bruitages';
import type { Animateur } from '../cheval/animer';
import type { Cheval } from '../cheval/construire';
import type { Soin } from '../model/envies';
import type { Particules } from '../monde/particules';
import { creerObjet, HAUTEUR_SEAU, remplirSeau, type NomObjet } from './objets';

export interface Contexte {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  cheval(): Cheval;
  vie(): Animateur;
  particules: Particules;
  /** Le soin commence vraiment (première bouchée, première gorgée, premier coup de brosse). */
  commence(soin: Soin): void;
  /** Le soin est terminé. */
  fini(soin: Soin, point: THREE.Vector3): void;
  /** L'objet tenu a changé (pour allumer le bon bouton). */
  tenu(objet: NomObjet | null): void;
}

type Etape = 'main' | 'vole' | 'bouche' | 'boit' | 'range';

interface Action {
  nom: NomObjet;
  objet: THREE.Object3D;
  etape: Etape;
  t: number;
  coups: number;
  depart: THREE.Vector3;
  cible: THREE.Vector3;
  taille: number;
  compte: boolean;
}

const BOUCHEES: Record<string, { n: number; pas: number; miettes: string[] }> = {
  carotte: { n: 4, pas: 0.5, miettes: ['#f5852a', '#ffa552'] },
  pomme: { n: 4, pas: 0.52, miettes: ['#fff3d6', '#e23c3a'] },
  foin: { n: 5, pas: 0.5, miettes: ['#e8c65a', '#f7e29a'] },
};
const GORGEES = 6;
const AVANT = new THREE.Vector3(0, 0, 1);
const doux = (x: number) => x * x * (3 - 2 * x);

export class Soins {
  private a: Action | null = null;
  private rayon = new THREE.Raycaster();
  private plan = new THREE.Plane();
  private v = new THREE.Vector3();
  private w = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private m = new THREE.Matrix4();
  /** Brossage : dernier point touché, chemin parcouru, prochain son. */
  private frotte = { dernier: null as THREE.Vector3 | null, chemin: 0, son: 0, sale: false };
  private place = { b: 1, seau: new THREE.Vector3(), socle: 0 };

  constructor(private c: Contexte) {}

  get objet() {
    return this.a && this.a.etape !== 'range' ? this.a.nom : null;
  }
  /** Vrai si le doigt sur l'écran doit brosser au lieu de tourner la vue. */
  get brosseEnMain() {
    return this.a?.nom === 'brosse' && this.a.etape === 'main';
  }
  get occupe() {
    return !!this.a;
  }

  prendre(nom: NomObjet, x: number, y: number) {
    this.finirVite();
    const objet = creerObjet(nom);
    if (nom === 'eau') this.preparerSeau(objet);
    this.a = { nom, objet, etape: 'main', t: 0, coups: 0, depart: new THREE.Vector3(), cible: new THREE.Vector3(), taille: 0, compte: false };
    this.frotte = { dernier: null, chemin: 0, son: 0, sale: this.c.cheval().salete() > 0 };
    this.bouger(x, y);
    objet.position.copy(this.a.cible);
    objet.scale.setScalar(0.01);
    this.c.scene.add(objet);
    this.c.tenu(nom);
  }

  /** Le doigt bouge (coordonnées de l'écran). */
  bouger(x: number, y: number) {
    const a = this.a;
    if (!a || a.etape !== 'main') return;
    // L'objet flotte un peu au-dessus du doigt, pour rester visible
    const leve = a.nom === 'brosse' ? 0 : Math.min(46, innerHeight * 0.06);
    this.v.set((x / innerWidth) * 2 - 1, 1 - ((y - leve) / innerHeight) * 2, 0);
    this.rayon.setFromCamera(this.v as unknown as THREE.Vector2, this.c.camera);
    if (a.nom === 'brosse' && this.brosser(a)) return;
    this.frotte.dernier = null;
    const pres = a.nom === 'eau' ? this.w.copy(this.place.seau) : a.nom === 'brosse' ? this.w.set(0.45, 1, 0.1) : this.bouche(this.w);
    this.plan.setFromNormalAndCoplanarPoint(this.c.camera.getWorldDirection(this.v), pres);
    const p = this.rayon.ray.intersectPlane(this.plan, this.v);
    if (p) a.cible.copy(p).y = Math.max(a.nom === 'eau' ? 0 : 0.08, p.y - (a.nom === 'eau' ? HAUTEUR_SEAU / 2 : 0));
  }

  /** Le doigt se lève. `annule` : l'objet a été rapporté dans la barre. */
  lacher(annule: boolean) {
    const a = this.a;
    if (!a || a.etape !== 'main') return;
    if (annule) return this.ranger();
    if (a.nom === 'brosse') {
      this.frotte.dernier = null; // la brosse reste en main jusqu'à la fin
      return;
    }
    a.etape = 'vole';
    a.t = 0;
    a.depart.copy(a.objet.position);
  }

  ranger() {
    if (!this.a) return;
    this.a.etape = 'range';
    this.a.t = 0;
    this.reposerCheval();
    this.c.tenu(null);
  }

  /** Enlève tout, tout de suite (changement de lieu). */
  vider() {
    if (this.a) this.c.scene.remove(this.a.objet);
    this.a = null;
    this.reposerCheval();
    this.c.tenu(null);
  }

  avancer(dt: number) {
    const a = this.a;
    if (!a) return;
    a.t += dt;
    const vie = this.c.vie();
    a.taille += ((a.etape === 'range' ? 0 : 1) - a.taille) * (1 - Math.exp(-dt * 14));
    if (a.etape !== 'bouche') a.objet.scale.setScalar(Math.max(0.001, a.taille));

    if (a.etape === 'range') {
      if (a.taille < 0.03) {
        this.c.scene.remove(a.objet);
        this.a = null;
      }
      return;
    }

    if (a.etape === 'main') {
      a.objet.position.lerp(a.cible, 1 - Math.exp(-dt * 22));
      if (a.nom === 'brosse') return;
      vie.attrait = a.objet.position;
      this.orienter(a, dt);
      // Assez près : le cheval l'attrape, comme un aimant
      const but = a.nom === 'eau' ? this.place.seau : this.bouche(this.w);
      if (a.taille > 0.9 && this.ecartEcran(a.objet.position, but) < 0.13) this.lacher(false);
    } else if (a.etape === 'vole') {
      const u = Math.min(1, a.t / 0.42), d = doux(u);
      const but = a.nom === 'eau' ? this.place.seau : this.bouche(this.w);
      a.objet.position.lerpVectors(a.depart, but, d).y += Math.sin(Math.PI * d) * 0.12;
      vie.attrait = a.nom === 'eau' ? null : a.objet.position;
      this.orienter(a, dt);
      if (u < 1) return;
      a.t = 0;
      a.etape = a.nom === 'eau' ? 'boit' : 'bouche';
      if (a.nom === 'eau') vie.baisse = this.place.b;
    } else if (a.etape === 'bouche') this.manger(a, dt);
    else if (a.etape === 'boit') this.boire(a);
  }

  // --- Manger ---------------------------------------------------------------

  private bouche(p: THREE.Vector3) {
    const ch = this.c.cheval();
    return ch.os.tete.localToWorld(p.set(...ch.anatomie.bouche));
  }

  /** La pointe de l'objet est tournée vers la bouche. */
  private orienter(a: Action, dt: number) {
    if (a.nom === 'eau') return;
    const ch = this.c.cheval();
    const sens = this.v.set(0.55, -0.12, 0.9).transformDirection(ch.os.tete.matrixWorld);
    this.q.setFromUnitVectors(AVANT, sens);
    a.objet.quaternion.slerp(this.q, 1 - Math.exp(-dt * 10));
  }

  private manger(a: Action, dt: number) {
    const b = BOUCHEES[a.nom], vie = this.c.vie();
    vie.attrait = null;
    vie.mache = true;
    this.bouche(a.objet.position);
    this.orienter(a, dt);
    const faites = Math.min(b.n, Math.floor((a.t + b.pas - 0.18) / b.pas));
    while (a.coups < faites) {
      a.coups++;
      if (a.coups === 1) this.c.commence(a.nom);
      croquer(a.nom === 'foin');
      this.c.particules.lancer('miette', a.objet.position, 5, b.miettes);
    }
    // Raccourcit à chaque bouchée, puis disparaît
    const reste = 1 - a.coups / b.n;
    a.taille += (reste - a.taille) * (1 - Math.exp(-dt * 18));
    a.objet.scale.set(0.45 + 0.55 * a.taille, 0.45 + 0.55 * a.taille, Math.max(0.001, a.taille));
    a.objet.visible = a.taille > 0.04;
    if (a.t > b.n * b.pas + 0.45) this.terminer(a, this.bouche(this.w));
  }

  // --- Boire ----------------------------------------------------------------

  /** Cherche où poser le seau pour que le museau tombe juste au-dessus de l'eau. */
  private preparerSeau(seau: THREE.Object3D) {
    const vie = this.c.vie(), voulu = HAUTEUR_SEAU - 0.05;
    let b = 1, p = vie.museauBaisse(1);
    if (p.y < voulu) {
      let bas = 0.2, haut = 1;
      for (let i = 0; i < 12; i++) {
        b = (bas + haut) / 2;
        p = vie.museauBaisse(b);
        if (p.y < voulu) haut = b;
        else bas = b;
      }
    }
    const socle = Math.max(0, p.y - voulu);
    this.place = { b, socle, seau: p.clone().setY(socle) };
    if (socle < 0.03) return;
    const caisse = new THREE.Mesh(new THREE.BoxGeometry(0.44, socle, 0.44).translate(0, -socle / 2, 0), new THREE.MeshLambertMaterial({ color: '#a86c40' }));
    caisse.castShadow = caisse.receiveShadow = true;
    seau.add(caisse);
  }

  private boire(a: Action) {
    const vie = this.c.vie();
    if (a.coups === 0 && !vie.teteBaissee) return void (a.t = 0);
    const faites = Math.min(GORGEES, Math.floor(a.t / 0.42) + 1);
    while (a.coups < faites) {
      a.coups++;
      if (a.coups === 1) this.c.commence('eau');
      gorgee();
      this.c.particules.lancer('goutte', this.w.copy(a.objet.position).setY(a.objet.position.y + HAUTEUR_SEAU), 5);
    }
    remplirSeau(a.objet, Math.max(0, 1 - a.t / (GORGEES * 0.42)));
    vie.mache = true;
    if (a.t > GORGEES * 0.42) this.terminer(a, this.bouche(this.w));
  }

  // --- Brosser ----------------------------------------------------------------

  private brosser(a: Action): boolean {
    const ch = this.c.cheval(), vie = this.c.vie(), f = this.frotte;
    const r = ch.viser(this.rayon.ray.origin, this.rayon.ray.direction);
    if (!r) return false;
    vie.sage = true;
    const point = ch.groupe.localToWorld(this.v.set(...r.point)).clone();
    const n = this.w.set(...r.normale);
    // Les poils contre la robe, le manche en travers
    const droite = new THREE.Vector3().setFromMatrixColumn(this.c.camera.matrixWorld, 0);
    const x = droite.addScaledVector(n, -droite.dot(n)).normalize();
    this.m.makeBasis(x, n, new THREE.Vector3().crossVectors(x, n));
    a.objet.quaternion.setFromRotationMatrix(this.m);
    a.cible.copy(point);
    const pas = f.dernier ? f.dernier.distanceTo(point) : 0;
    if (f.dernier && pas < 0.025) return true;
    // Un geste rapide laisse des trous : on brosse aussi entre les deux points
    const depuis = f.dernier ? ch.groupe.worldToLocal(f.dernier.clone()).toArray() : r.point;
    let enleve = 0;
    const n2 = Math.min(6, Math.ceil(pas / 0.08)) || 1;
    for (let i = 1; i <= n2; i++) enleve += ch.brosser(r.point.map((p, k) => depuis[k] + ((p - depuis[k]) * i) / n2) as [number, number, number], 0.17);
    if (f.dernier) {
      f.chemin += pas;
      if (!a.compte) {
        a.compte = true;
        this.c.commence('brosse');
      }
      if (performance.now() > f.son) {
        f.son = performance.now() + 120;
        frotter();
        this.c.particules.lancer(enleve > 0.5 ? 'poussiere' : 'etoile', point, enleve > 0.5 ? 3 : 1);
      }
    }
    // Presque tout est parti : le reste s'envole d'un coup, pas besoin de chercher la dernière tache
    if (f.sale ? ch.salete() < 0.22 : f.chemin > 3) {
      ch.salir(0);
      for (const [y, z] of [[0.15, 0.35], [0.2, 0], [0.12, -0.35], [-0.1, 0.1]]) this.c.particules.lancer('etoile', this.v.set(0.3, ch.anatomie.yCorps + y, z).multiplyScalar(ch.anatomie.echelle), 5);
      this.terminer(a, point);
    }
    f.dernier = point;
    return true;
  }

  // --- Divers -----------------------------------------------------------------

  private ecartEcran(p: THREE.Vector3, q: THREE.Vector3) {
    const a = p.clone().project(this.c.camera), b = q.clone().project(this.c.camera);
    return Math.hypot((a.x - b.x) * this.c.camera.aspect, a.y - b.y) / 2;
  }

  private terminer(a: Action, point: THREE.Vector3) {
    this.ranger();
    if (a.etape !== 'range') return;
    a.taille = a.nom === 'eau' || a.nom === 'brosse' ? 1 : 0;
    this.c.fini(a.nom, point.clone());
  }

  /** Ruby prend déjà autre chose : on termine ce qui est commencé sans la faire attendre. */
  private finirVite() {
    const a = this.a;
    if (!a) return;
    if (a.etape === 'bouche' || a.etape === 'boit') this.terminer(a, this.bouche(this.w));
    this.c.scene.remove(a.objet);
    this.a = null;
    this.reposerCheval();
  }

  private reposerCheval() {
    const vie = this.c.vie();
    vie.attrait = null;
    vie.mache = vie.sage = false;
    vie.baisse = 0;
  }
}

