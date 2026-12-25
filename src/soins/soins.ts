// Les gestes de soin : ce qui se passe quand Ruby prend un objet et l'offre au cheval.
// On ne peut pas rater : un objet lâché n'importe où va tout seul jusqu'au cheval.

import * as THREE from 'three';
import { croquer, gorgee } from '../audio/bruitages';
import type { Animateur } from '../cheval/animer';
import type { Cheval } from '../cheval/construire';
import type { Apparence } from '../data/robes';
import type { Soin } from '../model/envies';
import type { Particules } from '../monde/particules';
import { GESTES, type Crottins, type Geste } from './gestes';
import { creerObjet, HAUTEUR_SEAU, remplirSeau, type NomObjet } from './objets';

export interface Contexte {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  cheval(): Cheval;
  vie(): Animateur;
  /** Le look du cheval, tel qu'il est sauvegardé. */
  apparence(): Apparence;
  /** La stalle, où poser la brouette et la paille. */
  stalle: THREE.Object3D;
  crottins: Crottins;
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
  /** Pour les outils qui restent en main (brosse, éponge, pelle…). */
  geste: Geste | null;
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
  /** Vrai quand le doigt vient de se poser. */
  private nouveau = true;
  /** Depuis combien de temps Ruby n'a rien fait avec l'outil. */
  private hesite = 0;
  private place = { b: 1, seau: new THREE.Vector3(), socle: 0 };

  constructor(private c: Contexte) {}

  get objet() {
    return this.a && this.a.etape !== 'range' ? this.a.nom : null;
  }
  /** L'outil que le doigt fait travailler, au lieu de tourner la vue. */
  get outil() {
    return this.a?.geste && this.a.etape === 'main' ? this.a.nom : null;
  }
  /** Quoi toucher, si Ruby ne sait plus quoi faire. */
  indice(p: THREE.Vector3) {
    return this.outil && this.hesite > 2.2 ? this.a!.geste!.indice(p) : null;
  }
  get occupe() {
    return !!this.a;
  }

  prendre(nom: NomObjet, x: number, y: number) {
    this.finirVite();
    const objet = creerObjet(nom);
    if (nom === 'eau') this.preparerSeau(objet);
    this.a = { nom, objet, etape: 'main', t: 0, coups: 0, depart: new THREE.Vector3(), cible: new THREE.Vector3(), taille: 0, geste: null };
    const G = GESTES[nom];
    if (G) this.a.geste = new G(this.c, objet);
    this.nouveau = true;
    this.hesite = 0;
    this.bouger(x, y, true);
    objet.position.copy(this.a.cible);
    objet.scale.setScalar(0.01);
    this.c.scene.add(objet);
    this.c.tenu(nom);
  }

  /** Le doigt bouge (coordonnées de l'écran). `flotte` : l'outil se place là sans rien toucher. */
  bouger(x: number, y: number, flotte = false) {
    const a = this.a;
    if (!a || a.etape !== 'main') return;
    // L'objet flotte un peu au-dessus du doigt, pour rester visible
    const leve = a.geste ? 0 : Math.min(46, innerHeight * 0.06);
    this.v.set((x / innerWidth) * 2 - 1, 1 - ((y - leve) / innerHeight) * 2, 0);
    this.rayon.setFromCamera(this.v as unknown as THREE.Vector2, this.c.camera);
    if (a.geste && !flotte) {
      const p = a.geste.toucher(this.rayon.ray, this.nouveau);
      this.nouveau = !p;
      if (p) {
        this.hesite = 0;
        a.cible.copy(p);
        return;
      }
    }
    const pres = a.nom === 'eau' ? this.w.copy(this.place.seau) : a.geste ? this.w.copy(a.geste.attente) : this.bouche(this.w);
    this.plan.setFromNormalAndCoplanarPoint(this.c.camera.getWorldDirection(this.v), pres);
    const p = this.rayon.ray.intersectPlane(this.plan, this.v);
    if (p) a.cible.copy(p).y = Math.max(a.nom === 'eau' ? 0 : 0.08, p.y - (a.nom === 'eau' ? HAUTEUR_SEAU / 2 : 0));
  }

  /** Le doigt se lève. `annule` : l'objet a été rapporté dans la barre. */
  lacher(annule: boolean) {
    const a = this.a;
    if (!a || a.etape !== 'main') return;
    if (annule) return this.ranger();
    this.nouveau = true;
    if (a.geste) return; // l'outil reste en main jusqu'à la fin
    a.etape = 'vole';
    a.t = 0;
    a.depart.copy(a.objet.position);
  }

  ranger() {
    if (!this.a) return;
    this.a.geste?.quitter?.();
    this.a.geste = null;
    this.a.etape = 'range';
    this.a.t = 0;
    this.reposerCheval();
    this.c.tenu(null);
  }

  /** Enlève tout, tout de suite (changement de lieu). */
  vider() {
    this.a?.geste?.quitter?.();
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
      if (a.geste) {
        this.hesite += dt;
        a.geste.avancer?.(dt);
        if (a.geste.fait) this.terminer(a, a.geste.fait);
        return;
      }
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

  // --- Divers -----------------------------------------------------------------

  private ecartEcran(p: THREE.Vector3, q: THREE.Vector3) {
    const a = p.clone().project(this.c.camera), b = q.clone().project(this.c.camera);
    return Math.hypot((a.x - b.x) * this.c.camera.aspect, a.y - b.y) / 2;
  }

  private terminer(a: Action, point: THREE.Vector3) {
    this.ranger();
    if (a.etape !== 'range') return;
    a.taille = a.nom === 'eau' || GESTES[a.nom] ? 1 : 0;
    this.c.fini(a.nom, point.clone());
  }

  /** Ruby prend déjà autre chose : on termine ce qui est commencé sans la faire attendre. */
  private finirVite() {
    const a = this.a;
    if (!a) return;
    if (a.etape === 'bouche' || a.etape === 'boit') this.terminer(a, this.bouche(this.w));
    a.geste?.quitter?.();
    this.c.scene.remove(a.objet);
    this.a = null;
    this.reposerCheval();
  }

  private reposerCheval() {
    const vie = this.c.vie();
    vie.attrait = null;
    vie.mache = vie.sage = false;
    vie.baisse = 0;
    vie.patte = null;
  }
}

