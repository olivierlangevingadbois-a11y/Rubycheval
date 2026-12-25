// La balade : Ruby touche le sol et le cheval y va. Relie le trajet, la caméra, les trésors,
// les animaux et les sons.

import * as THREE from 'three';
import { auHasard, dire } from '../audio/voix';
import { bond, coinCoin, croquer, ebrouement, hou, oiseau, petitCri, plouf, reussite, sabot, vague, vent } from '../audio/bruitages';
import type { Animateur } from '../cheval/animer';
import type { Cheval } from '../cheval/construire';
import type { Petit } from '../cheval/petit';
import type { IdAutocollant } from '../data/autocollants';
import type { IdLieu } from '../data/lieux';
import type { CodePhrase } from '../data/phrases';
import type { Particules } from '../monde/particules';
import { Animaux, type Famille } from './animaux';
import { construireDecor, type DecorBalade } from './decor';
import { PAYSAGES, type Paysage } from './paysages';
import { terrain } from './plans';
import { DEPART, EAU_MER, GRANGE, ecart, type Terrain } from './relief';
import { Trajet, VITESSES, type Allure } from './trajet';
import { FERS, Tresors, type Tresor } from './tresors';

interface Liens {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  particules: Particules;
  cheval: () => Cheval;
  vie: () => Animateur;
  /** Le poulain, si sa maman est en balade. */
  petit: () => Petit | null;
  /** Un petit plus pour l'amitié. */
  gagner: (points: number) => void;
  /** Nombre de fers trouvés dans cette balade. */
  fers: (n: number) => void;
  /** Une « première fois », pour l'album. */
  premier: (id: IdAutocollant) => void;
  /** Le cheval est arrivé à la porte de la grange. */
  rentrer: () => void;
}

const BONJOUR: Record<Famille, CodePhrase> = {
  lapin: 'bal-14', canard: 'bal-15', papillon: 'bal-16', renard: 'bal-17', faon: 'bal-18',
  ecureuil: 'bal-22', herisson: 'bal-23', hibou: 'bal-24', crabe: 'bal-25', tortue: 'bal-26', dauphin: 'bal-27', manchot: 'bal-28', renne: 'bal-29', bonhomme: 'bal-30',
};
/** Hauteur du petit cri de chacun. */
const CRI: Partial<Record<Famille, number>> = { lapin: 1.5, ecureuil: 1.7, renard: 1.1, herisson: 1.35, crabe: 1.25, tortue: 0.75, dauphin: 2.1, manchot: 1, renne: 0.8 };
/** Ce qu'on entend au loin. */
const AMBIANCE: Record<IdLieu, () => void> = { pre: oiseau, foret: () => (Math.random() < 0.3 ? hou() : oiseau()), plage: vague, neige: vent };

/** Un lieu de balade, construit à la première visite puis gardé. */
interface Endroit { id: IdLieu; terrain: Terrain; paysage: Paysage; decor: DecorBalade; animaux: Animaux }
const VOIX_ALLURE: CodePhrase[] = ['bal-08', 'bal-09', 'bal-10'];
/** La vue est un peu de côté, pour voir le cheval de trois quarts. */
const COTE = 0.42;

export class Balade {
  readonly trajet = new Trajet(terrain('pre'));
  private endroits = new Map<IdLieu, Endroit>();
  private ici!: Endroit;
  private tresors = new Tresors();
  private repere: THREE.Mesh;
  private rayon = new THREE.Raycaster();
  private doigt: { x: number; y: number; t: number; suit: boolean } | null = null;
  private angle = 0;
  private cote = COTE;
  private y = 0;
  private recul = 6.4;
  private leve = 0;
  private arret = 0;
  private versGrange = false;
  private ciel = 0;
  private chant = 4;
  private temps = 0;
  private dits = new Set<string>();
  private trouves = 0;
  /** Mètres parcourus avec le poulain. */
  private ensemble = 0;
  private bouche = new THREE.Vector3();
  private tete = new THREE.Vector3();
  private regard = new THREE.Vector3();
  private p = new THREE.Vector3();
  /** Ruby a-t-elle déjà touché le sol ? Sinon, une main lui montre comment faire. */
  touche = false;

  constructor(private l: Liens) {
    const anneau = new THREE.RingGeometry(0.3, 0.42, 28).rotateX(-Math.PI / 2);
    this.repere = new THREE.Mesh(anneau, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, depthTest: false, fog: false }));
    this.repere.renderOrder = 3;
    const t = this.trajet;
    t.quandSaute = (genre) => {
      bond();
      l.premier('saut');
      if (!this.dits.has('hop') || Math.random() < 0.35) this.dire('hop', 'bal-11', true);
      if (genre === 'ruisseau' && !this.ici.terrain.etang?.glace) this.eclabousser(4);
    };
    t.quandRetombe = () => {
      sabot(1);
      l.particules.lancer('poussiere', this.p.set(t.x, this.sol(t.x, t.z) + 0.1, t.z), 5, this.ici.paysage.poussiere);
    };
  }

  get decor() { return this.ici.decor; }
  get animaux() { return this.ici.animaux; }
  get lieu() { return this.ici.id; }
  private sol(x: number, z: number) { return this.ici.terrain.hauteur(x, z); }

  /** Choisit le lieu de la prochaine balade. Dit s'il a fallu le construire. */
  preparer(id: IdLieu) {
    if (this.ici) this.decor.groupe.visible = false;
    const deja = this.endroits.get(id);
    if (deja) this.ici = deja;
    else {
      const t = terrain(id), paysage = PAYSAGES[id], decor = construireDecor(this.l.scene, t, paysage);
      const animaux = new Animaux(decor.groupe, t, (p) => {
        plouf(0.3);
        this.l.particules.lancer('goutte', p, 12);
      });
      this.endroits.set(id, (this.ici = { id, terrain: t, paysage, decor, animaux }));
    }
    this.trajet.terrain = this.ici.terrain;
    this.decor.groupe.add(this.repere);
    return !deja;
  }

  /** Dit une phrase, une seule fois par balade, sauf si `encore`. */
  private dire(cle: string, code: CodePhrase, encore = false) {
    if (this.dits.has(cle) && !encore) return false;
    this.dits.add(cle);
    dire(code);
    return true;
  }

  entrer(allure: Allure = 1, ou?: { x: number; z: number; cap: number }) {
    const { trajet: t, l } = this, o = ou ?? { ...DEPART, cap: 0 };
    t.placer(o.x, o.z, o.cap);
    t.allure = allure;
    this.tresors.nouvelle(this.decor.groupe, this.ici.terrain);
    this.animaux.rentrer();
    this.decor.arcEnCiel(null);
    // On voit d'abord le cheval de face, puis la caméra passe derrière lui
    this.angle = o.cap + (ou ? COTE : 2.5);
    Object.assign(this, { y: this.sol(o.x, o.z), recul: 6.4, leve: 0, arret: 0, versGrange: false, ciel: 0, cote: COTE, doigt: null, touche: false, trouves: 0, ensemble: 0 });
    this.dits.clear();
    const petit = l.petit();
    if (petit) {
      petit.partir(t);
      petit.suiveur.quandRetombe = () => {
        this.dire('saut-petit', 'pou-08');
        const { x, z } = petit.suiveur;
        l.particules.lancer('poussiere', this.p.set(x, this.sol(x, z) + 0.08, z), 3, this.ici.paysage.poussiere);
      };
    }
    l.fers(0);
    l.particules.echelle = 1.9;
    l.cheval().ombreLegere(true);
    l.camera.far = 90;
    this.taille();
    this.brancher();
    this.avancer(0.001);
  }

  /** À refaire si le cheval change. */
  private brancher() {
    this.l.vie().quandPose = (patte) => {
      const { trajet: t } = this;
      if (this.ici.terrain.dansLeau(t.x, t.z)) {
        plouf(0.35 + t.v * 0.06);
        this.eclabousser(3);
        return;
      }
      sabot(0.3 + t.v * 0.1);
      if (t.v > 4.5 && patte.startsWith('Ar')) this.l.particules.lancer('poussiere', this.p.set(t.x - Math.sin(t.cap) * 0.5, this.sol(t.x, t.z) + 0.08, t.z - Math.cos(t.cap) * 0.5), 1, this.ici.paysage.poussiere);
    };
  }

  private eclabousser(n: number) {
    const { x, z, cap } = this.trajet;
    this.l.particules.lancer('goutte', this.p.set(x + Math.sin(cap) * 0.3, Math.max(this.sol(x, z), this.ici.terrain.etang?.eau ?? EAU_MER) + 0.1, z + Math.cos(cap) * 0.3), n);
  }

  sortir() {
    const { l } = this, v = l.vie(), g = l.cheval().groupe;
    Object.assign(v, { vitesse: 0, tour: 0, vol: 0, broute: false, attrait: null, mache: false, quandPose: null });
    g.position.set(0, 0, 0);
    g.rotation.set(0, 0, 0);
    l.petit()?.rentrer();
    l.particules.echelle = 1;
    l.cheval().ombreLegere(false);
    this.doigt = null;
  }

  taille() {
    const c = this.l.camera;
    c.aspect = innerWidth / innerHeight;
    // Écran en hauteur : on voit plus large
    c.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(20)) * Math.max(1, 1.05 / c.aspect)));
    c.updateProjectionMatrix();
  }

  choisir(a: Allure) {
    this.trajet.allure = a;
    dire(VOIX_ALLURE[a]);
  }

  // --- Toucher -----------------------------------------------------------------
  private viser(x: number, y: number) {
    this.rayon.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.l.camera);
    return this.rayon.ray;
  }

  appuyer(x: number, y: number) {
    this.doigt = { x, y, t: 0, suit: false };
  }
  glisser(x: number, y: number) {
    if (this.doigt) Object.assign(this.doigt, { x, y });
  }
  lacher() {
    const d = this.doigt;
    this.doigt = null;
    if (d && !d.suit) this.toucher(d.x, d.y);
  }

  /** Un toucher bref : un trésor, un animal, la grange, ou le sol. */
  private toucher(x: number, y: number) {
    const ray = this.viser(x, y), { trajet: t } = this;
    this.touche = true;
    this.versGrange = false;
    const tresor = this.tresors.viser(ray), bete = tresor ? null : this.animaux.viser(ray, t.x, t.z);
    if (tresor) t.aller(tresor.x, tresor.z);
    else if (bete) t.aller(...bete);
    else if (ray.intersectBox(this.murs, this.p) && this.p.distanceTo(ray.origin) < 30) {
      this.versGrange = true;
      dire('bal-20');
      t.aller(...GRANGE.porte);
    } else this.allerSol(ray);
    this.repere.scale.setScalar(1.8);
  }
  private murs = new THREE.Box3(new THREE.Vector3(GRANGE.x - 2.5, -1, GRANGE.z - 2.4), new THREE.Vector3(GRANGE.x + 2.5, 4, GRANGE.z + 2.4));

  /** Vers le point du sol sous le doigt. Dans le ciel : loin, dans cette direction. */
  private allerSol({ origin: o, direction: d }: THREE.Ray) {
    const p = this.ici.terrain.toucherSol(o, d), { trajet: t } = this;
    if (p) return t.aller(...p);
    const l = Math.hypot(d.x, d.z) || 1;
    t.aller(t.x + (d.x / l) * 14, t.z + (d.z / l) * 14);
  }

  // --- À chaque image -------------------------------------------------------------
  avancer(dt: number) {
    const { trajet: t, l } = this, cheval = l.cheval(), vie = l.vie();
    this.temps += dt;
    const d = this.doigt;
    if (d && (d.t += dt) > 0.22) {
      // Le doigt reste posé : le cheval le suit
      d.suit = this.touche = true;
      this.versGrange = false;
      this.allerSol(this.viser(d.x, d.y));
    }
    t.avancer(dt);
    if (!vie.quandPose) this.brancher();

    // Le cheval, posé sur le sol et penché avec la pente
    const sx = Math.sin(t.cap), sz = Math.cos(t.cap), sol = this.sol(t.x, t.z);
    const pente = Math.atan2(this.sol(t.x + sx * 0.45, t.z + sz * 0.45) - this.sol(t.x - sx * 0.45, t.z - sz * 0.45), 0.9);
    const g = cheval.groupe;
    g.position.set(t.x, sol + t.enLair, t.z);
    g.rotation.order = 'YXZ';
    g.rotation.y = t.cap;
    g.rotation.x += (-pente * 0.85 - g.rotation.x) * (1 - Math.exp(-dt * 10));
    Object.assign(vie, { vitesse: t.v, tour: t.saut ? 0 : t.tour, vol: t.vol });

    // À l'arrêt depuis un moment, il broute, puis relève la tête, puis recommence
    this.arret = t.v > 0.1 || t.cible || t.saut ? 0 : this.arret + dt;
    vie.broute = this.arret > 3.5 && (this.arret - 3.5) % 11 < 7.5 && !this.ici.terrain.dansLeau(t.x, t.z);
    if (this.arret) this.regard.copy(l.camera.position);
    else this.regard.set(t.x + sx * 8 + sz * t.tour * 1.5, sol + 1.35 * cheval.anatomie.echelle, t.z + sz * 8 - sx * t.tour * 1.5);
    vie.avancer(dt, this.regard);
    const petit = l.petit(), { etang } = this.ici.terrain;
    if (petit) {
      petit.promener(dt, t, this.ici.terrain, etang?.glace ? -9 : etang?.eau ?? EAU_MER, l.camera.position);
      if ((this.ensemble += t.v * dt) > 9 && !t.saut) this.dire('petit', 'pou-07');
    }

    g.updateMatrixWorld(true);
    cheval.os.tete.localToWorld(this.bouche.set(...cheval.anatomie.bouche));
    cheval.os.tete.getWorldPosition(this.tete);
    this.tresors.avancer(dt, this.temps, t.x + sx * 0.45, t.z + sz * 0.45, this.bouche, (x) => this.ramasser(x), (x) => this.attraper(x));
    if (!this.dits.has('voir') && this.tresors.pommePres(t.x, t.z)) this.dire('voir', 'bal-12');
    this.animaux.avancer(dt, this.temps, t, this.tete, (f, p) => this.rencontrer(f, p));
    if ((this.chant -= dt) < 0) {
      AMBIANCE[this.lieu]();
      this.chant = this.lieu === 'plage' ? 3.6 + Math.random() * 1.6 : 5 + Math.random() * 9;
    }

    // Le repère au sol, là où il va
    const m = this.repere.material as THREE.MeshBasicMaterial;
    this.repere.visible = !!t.cible;
    if (t.cible) {
      this.repere.position.set(t.cible[0], this.sol(...t.cible) + 0.05, t.cible[1]);
      this.repere.scale.setScalar(1 + (this.repere.scale.x - 1) * Math.exp(-dt * 6));
      m.opacity = 0.6 + 0.3 * Math.sin(this.temps * 6);
    }
    this.filmer(dt, sol);
    if (this.versGrange && ecart(t.x, t.z, ...GRANGE.porte) < 1) {
      this.versGrange = false;
      l.rentrer();
    }
  }

  private filmer(dt: number, sol: number) {
    const { trajet: t } = this, c = this.l.camera, doux = (k: number) => 1 - Math.exp(-dt * k);
    const vite = t.v / VITESSES[2];
    this.cote += ((this.arret > 2.5 ? 0.95 : COTE - vite * 0.17) - this.cote) * doux(0.9);
    const voulu = t.cap + this.cote;
    const e = THREE.MathUtils.euclideanModulo(voulu - this.angle + Math.PI, Math.PI * 2) - Math.PI;
    this.angle += e * doux(t.v > 0.3 ? 1.5 : 1);
    this.y += (sol + t.enLair * 0.35 - this.y) * doux(5);
    this.recul += (5.9 + vite * 1.3 - this.recul) * doux(1.2);
    this.ciel -= dt;
    this.leve += (+(this.ciel > 0) - this.leve) * doux(1.6);
    const ax = Math.sin(this.angle), az = Math.cos(this.angle);
    c.position.set(t.x - ax * this.recul, this.y + 2.55 - this.leve * 1.1, t.z - az * this.recul);
    c.position.y = Math.max(c.position.y, this.sol(c.position.x, c.position.z) + 0.8);
    c.lookAt(this.p.set(t.x + ax * 1.7, this.y + 0.95 + this.leve * 1.15, t.z + az * 1.7));
    this.decor.suivre(this.l.cheval().groupe.position, this.angle, c);
  }

  // --- Les surprises ---------------------------------------------------------------
  private ramasser(x: Tresor) {
    this.p.set(x.x, this.sol(x.x, x.z) + 0.5, x.z);
    if (x.genre === 'pomme') {
      this.l.vie().mache = true;
      return;
    }
    this.l.particules.lancer('etoile', this.p, 14);
    reussite(false);
  }

  private attraper(x: Tresor) {
    const { l } = this;
    if (x.genre === 'pomme') {
      croquer();
      l.particules.lancer('miette', this.bouche, 7, ['#fff3d6', '#f0504a']);
      l.particules.lancer('coeur', this.tete, 3);
      setTimeout(() => { l.vie().mache = false; }, 1100);
      this.dire('pomme', 'soi-02');
      l.gagner(1);
      return;
    }
    l.fers(++this.trouves);
    l.premier('fer');
    l.gagner(1);
    if (this.trouves < FERS) {
      if (!this.dire('fer', 'bal-13')) dire(auHasard(['bra-01', 'bra-03', 'bra-04'] as const));
      return;
    }
    // Tous trouvés : un arc-en-ciel apparaît
    reussite(true);
    dire('bal-21');
    l.premier('arc-en-ciel');
    l.particules.lancer('etoile', this.tete, 22);
    this.decor.arcEnCiel(this.angle);
    this.ciel = 6;
  }

  private rencontrer(f: Famille, point: THREE.Vector3) {
    this.l.particules.lancer('coeur', point, 6);
    if (f === 'canard') coinCoin();
    else if (f === 'hibou') hou();
    else if (f !== 'papillon') petitCri(CRI[f] ?? 0.85);
    this.dire(f, BONJOUR[f]);
    this.l.premier(f);
  }

  /** Caresse pendant une pause. */
  caresser(point: THREE.Vector3) {
    if (this.trajet.cible || !this.l.vie().reagir('calin')) return;
    this.arret = 0.01;
    ebrouement(1);
    this.l.particules.lancer('coeur', point, 6);
  }
}
