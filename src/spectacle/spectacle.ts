// Le spectacle : Ruby choisit un numéro, le cheval le fait devant les animaux, et il gagne un
// ruban. Une réponse à côté ne coûte rien : la bonne couleur bondit, ou on compte ensemble.

import * as THREE from 'three';
import { applaudir, bond, danse, fanfare, hennissement, note, plop, reussite, sabot } from '../audio/bruitages';
import { auHasard, dire } from '../audio/voix';
import { ecart, type Barriere, type P2 } from '../balade/relief';
import { Trajet, type Sol } from '../balade/trajet';
import { formeFer } from '../balade/tresors';
import type { Animateur } from '../cheval/animer';
import type { Cheval } from '../cheval/construire';
import { matiere } from '../cheval/matiere';
import type { Petit } from '../cheval/petit';
import { COULEURS, FIGURES, OBJETS, PROGRAMME, TOURS, tirerCompte, tirerCouleurs, voixNombre, type Figure, type NomCouleur, type Numero } from '../model/spectacle';
import type { Particules } from '../monde/particules';
import { DEMI_BARRE, PLACES, type Piste } from '../monde/piste';
import { creerObjet } from '../soins/objets';
import { insister, montrerChiffre, montrerFigures, montrerNombres, montrerNumeros, montrerProgramme, montrerSuite, occuper, viderPiste } from '../ui/piste';
import { cocarde } from './cocarde';

interface Liens {
  camera: THREE.PerspectiveCamera;
  particules: Particules;
  piste: Piste;
  cheval: () => Cheval;
  vie: () => Animateur;
  petit: () => Petit | null;
  rubans: () => readonly Numero[];
  /** Le numéro est fini : on garde le ruban. Dit si c'est un nouveau pour ce cheval. */
  gagner: (n: Numero) => boolean;
  /** L'autocollant de ce numéro, un peu après le ruban. */
  autocollant: (n: Numero) => void;
}
type Etat = 'choix' | Numero | 'remise';

/** Position de la caméra, puis ce qu'elle regarde. */
const VUES: Record<Etat, [number, number, number, number, number, number]> = {
  choix: [0, 2.1, 8, 0, 0.75, 0],
  couleurs: [0, 4.1, 8.5, 0, 0.62, -0.35],
  compter: [0, 2.5, 6.4, 0, 0.42, 0],
  figures: [0, 2, 7.8, 0, 1, 0],
  remise: [0, 1.5, 5.4, 0, 0.98, 0],
};
/** Où le cheval attend, et vers où il regarde. */
const PLACE: Record<Etat, [number, number, number]> = { choix: [0, 1.3, 0.55], couleurs: [1.32, 2.4, 1.15], compter: [0, -0.95, 0.5], figures: [0, 0.8, 0.6], remise: [0, 1.1, 0.3] };
const COULOIR = 2.4;
const BRAVOS = ['bra-01', 'bra-02', 'bra-03', 'bra-04', 'bra-05'] as const;
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

interface Chose { o: THREE.Object3D; saut: number; nee: number; touchee: boolean }

export class Spectacle {
  etat: Etat = 'choix';
  readonly trajet: Trajet<Sol>;
  /** Les barrières de couleur, et la suite à sauter. */
  jeu: { trio: NomCouleur[]; barrieres: NomCouleur[]; suite: NomCouleur[]; fait: number } | null = null;
  compte: { nombre: number; choix: number[] } | null = null;
  tour = 0;
  faites = 0;
  /** Le cheval est en train de faire quelque chose. */
  occupe = false;
  private images: string[] = [];
  private etapes: { p: P2; coulant?: boolean }[] = [];
  private ensuite: (() => void) | null = null;
  private attentes: { t: number; f: () => void }[] = [];
  private repos = 0.55;
  private pirouette = { t: 9, duree: 2.4, avant: 0 };
  private balance = 0;
  private doigt: number | null = null;
  private hesite = 0;
  private choses: Chose[] = [];
  private modeles = new Map<string, THREE.Object3D>();
  private barres: { gigue: number; nee: number; montre: boolean }[] = PLACES.map(() => ({ gigue: 0, nee: 0, montre: false }));
  private ruban: THREE.Object3D | null = null;
  private autocollant: Numero | null = null;
  private sol: Barriere[] = [];
  private vise = new THREE.Vector3();
  private regard = new THREE.Vector3();
  private p = new THREE.Vector3();
  private rayon = new THREE.Raycaster();

  constructor(private l: Liens) {
    this.trajet = new Trajet<Sol>({
      barrieres: this.sol,
      ronds: [],
      borner: (x, z, marge = 0) => [Math.max(marge - 5.4, Math.min(5.4 - marge, x)), Math.max(marge - 3.2, Math.min(3.2 - marge, z))],
    });
    this.trajet.allure = 2;
    this.trajet.quandSaute = () => {
      bond();
      l.piste.acclamer(0.9);
    };
    this.trajet.quandRetombe = () => {
      sabot(1);
      l.particules.lancer('poussiere', this.p.set(this.trajet.x, 0.1, this.trajet.z), 6);
    };
  }

  // --- Arriver, partir ---------------------------------------------------------------
  /** `images` : le cheval dans chaque figure, pour les boutons. */
  entrer(images: string[]) {
    const { l } = this;
    this.images = images;
    this.trajet.placer(-4.6, 0.6, 1.4);
    l.particules.echelle = 2;
    l.vie().quandPose = () => sabot(0.25 + this.trajet.v * 0.08);
    const petit = l.petit();
    petit?.poser(-4.75, -2.1, 0.75);
    this.choisir();
    this.placerVue(1);
    fanfare();
    this.taille();
    this.avancer(0.001);
  }

  sortir() {
    const { l } = this, g = l.cheval().groupe;
    this.vider();
    this.donnerAutocollant();
    Object.assign(l.vie(), { vitesse: 0, tour: 0, vol: 0, quandPose: null });
    g.position.set(0, 0, 0);
    g.rotation.set(0, 0, 0);
    l.particules.echelle = 1;
    viderPiste();
  }

  /** Arrête le numéro en cours, pour en choisir un autre. Faux s'il n'y en a pas. */
  reculer() {
    if (this.etat === 'choix' || this.etat === 'remise') return false;
    this.choisir();
    return true;
  }

  private vider() {
    this.attentes = [];
    this.etapes = [];
    this.ensuite = null;
    this.trajet.cible = null;
    this.jeu = this.compte = null;
    this.occupe = false;
    this.doigt = null;
    this.pirouette.t = 9;
    this.balance = 0;
    this.montrerBarres(false);
    this.rangerChoses();
    this.ruban?.removeFromParent();
    this.ruban = null;
  }

  private donnerAutocollant() {
    if (this.autocollant) this.l.autocollant(this.autocollant);
    this.autocollant = null;
  }

  private changer(e: Etat) {
    this.vider();
    this.etat = e;
    this.tour = this.faites = 0;
  }

  private choisir() {
    this.changer('choix');
    montrerNumeros(this.l.rubans(), (n) => this.commencer(n));
    this.versPlace();
  }

  commencer(n: Numero) {
    note(4);
    this.changer(n);
    viderPiste();
    if (n === 'couleurs') this.versPlace(() => this.tourCouleurs());
    else if (n === 'compter') this.versPlace(() => this.tourCompter());
    else {
      montrerFigures(this.images, (f) => this.figure(f));
      montrerProgramme(0, PROGRAMME);
      this.versPlace();
    }
    dire(({ couleurs: 'spe-02', compter: 'spe-03', figures: 'spe-05' } as const)[n]);
  }

  // --- Les déplacements ---------------------------------------------------------------
  private apres(t: number, f: () => void) {
    this.attentes.push({ t, f });
  }
  private aller(etapes: { p: P2; coulant?: boolean }[], ensuite: () => void) {
    this.etapes = etapes;
    this.ensuite = ensuite;
    this.trajet.aller(...etapes[0].p);
  }
  private versPlace(ensuite: () => void = () => {}) {
    const [x, z, cap] = PLACE[this.etat], arrive = () => {
      this.repos = cap;
      ensuite();
    };
    if (ecart(this.trajet.x, this.trajet.z, x, z) < 0.5) arrive();
    else this.aller([{ p: [x, z] }], arrive);
  }
  private suivre() {
    const t = this.trajet, [e] = this.etapes;
    if (!e || t.saut) return;
    if (t.cible && !(e.coulant && ecart(t.x, t.z, ...e.p) < 1.6)) return;
    this.etapes.shift();
    if (this.etapes.length) return t.aller(...this.etapes[0].p);
    const f = this.ensuite;
    this.ensuite = null;
    f?.();
  }

  // --- Les couleurs ------------------------------------------------------------------
  private montrerBarres(oui: boolean) {
    this.sol.length = 0;
    this.l.piste.barres.forEach(({ groupe }, i) => {
      this.barres[i] = { gigue: 0, nee: -i * 0.14, montre: oui };
      groupe.visible = false;
      groupe.position.set(PLACES[i], 0, 0);
      groupe.rotation.y = 0;
      if (oui) this.sol.push({ a: [PLACES[i] - DEMI_BARRE, 0], b: [PLACES[i] + DEMI_BARRE, 0], demi: 0.1, genre: 'barre' });
    });
  }

  private tourCouleurs() {
    const t = tirerCouleurs(this.tour, Math.random, this.jeu?.trio);
    this.jeu = { ...t, fait: 0 };
    this.montrerBarres(true);
    this.l.piste.barres.forEach((b, i) => b.teindre(COULEURS[t.barrieres[i]].couleur));
    plop();
    montrerSuite(t.suite, 0);
    this.occupe = false;
    this.hesite = 0;
    this.apres(this.tour ? 0.7 : 1.9, () => this.demander());
  }
  private demander() {
    const { jeu } = this;
    if (jeu && jeu.fait < jeu.suite.length) dire(COULEURS[jeu.suite[jeu.fait]].voix);
  }

  toucherBarre(i: number) {
    const { jeu, trajet: t } = this;
    if (!jeu || jeu.fait >= jeu.suite.length) return;
    // Pendant qu'il court, on retient ce qu'elle veut ensuite
    if (this.occupe) return void (this.doigt = i);
    this.hesite = 0;
    if (jeu.barrieres[i] !== jeu.suite[jeu.fait]) {
      this.barres[i].gigue = 0.6;
      note(0);
      insister();
      return this.demander();
    }
    note(3 + jeu.fait * 2);
    this.occupe = true;
    const cote = t.z > 0 ? 1 : -1, x = PLACES[i];
    this.aller([...(Math.abs(t.x - x) > 0.4 ? [{ p: [x, cote * COULOIR] as P2 }] : []), { p: [x, -cote * COULOIR] }], () => {
      this.repos = t.z > 0 ? 1.15 : 0.4;
      montrerSuite(jeu.suite, ++jeu.fait);
      this.l.particules.lancer('etoile', this.p.set(t.x, 1.6, t.z), 8);
      this.occupe = false;
      if (jeu.fait < jeu.suite.length) {
        reussite(false);
        this.apres(0.35, () => {
          const d = this.doigt;
          this.doigt = null;
          if (d === null) this.demander();
          else this.toucherBarre(d);
        });
        return;
      }
      this.occupe = true;
      this.bravo(() => {
        this.tourCouleurs();
        // Devant, il se range entre deux barrières pour ne rien cacher
        if (t.z > 0) this.versPlace();
      });
    });
  }

  /** Un tour de réussi : on applaudit, puis le suivant, ou le ruban. */
  private bravo(suivant: () => void) {
    const fin = ++this.tour >= TOURS;
    reussite(true);
    this.acclamer(1.9);
    this.l.vie().reagir('joie');
    if (!fin) dire(auHasard(BRAVOS));
    this.apres(fin ? 1.6 : 2.3, () => (fin ? this.remettre(this.etat as Numero) : suivant()));
  }
  private acclamer(duree: number) {
    this.l.piste.acclamer(duree);
    applaudir(duree);
    this.l.petit()?.vie.reagir('joie');
  }

  // --- Compter -----------------------------------------------------------------------
  private modele(nom: string) {
    let m = this.modeles.get(nom);
    if (!m) {
      m = new THREE.Group();
      if (nom === 'fer') m.add(new THREE.Mesh(formeFer().scale(0.62, 0.62, 0.62).rotateX(-1.05).translate(0, 0.16, 0), matiere({ vertexColors: true, roughness: 0.25, emissive: '#a35c00', emissiveIntensity: 0.4 })));
      else {
        const o = creerObjet(nom as 'carotte');
        if (nom === 'carotte') o.rotation.set(-0.35, 0.95, 0), o.position.set(-0.3, 0.1, -0.2), o.scale.setScalar(2.4);
        else o.position.set(0, 0.2, -0.2), o.scale.setScalar(2.1);
        m.add(o);
      }
      m.traverse((o) => { o.castShadow = true; });
      this.modeles.set(nom, m);
    }
    return m.clone();
  }
  private rangerChoses() {
    for (const c of this.choses) c.o.removeFromParent();
    this.choses = [];
  }

  private tourCompter() {
    const t = tirerCompte(this.tour, Math.random, this.compte?.nombre);
    this.compte = t;
    this.rangerChoses();
    // En rangées de cinq, comme sur une main
    const devant = t.nombre > 5 ? 1.32 : 0.85;
    for (let i = 0; i < t.nombre; i++) {
      const rang = Math.floor(i / 5), dans = Math.min(5, t.nombre - rang * 5), o = this.modele(OBJETS[this.tour % OBJETS.length]);
      o.position.set(((i % 5) - (dans - 1) / 2) * 0.84, 0, t.nombre > 5 ? devant - 0.95 + rang * 0.95 : devant);
      o.scale.setScalar(0.001);
      this.l.piste.groupe.add(o);
      this.choses.push({ o, saut: 9, nee: -i * 0.17, touchee: false });
    }
    if (this.tour) dire('spe-03');
    this.occupe = true;
    this.apres(0.4 + t.nombre * 0.17, () => {
      this.occupe = false;
      montrerNombres(t.choix, (n, b) => this.repondre(n, b));
    });
  }

  /** Fait sauter chaque chose à son tour, avec son nombre. */
  private compter(pas: number, battre: boolean, fin: () => void) {
    this.occupe = true;
    occuper(true);
    this.choses.forEach((c, i) => {
      if (battre) this.apres(i * pas, () => this.l.vie().reagir('taper'));
      this.apres(i * pas + (battre ? 0.42 : 0), () => {
        if (battre) sabot(1.1);
        note(i % 9);
        c.saut = 0;
        montrerChiffre(i + 1);
        dire(voixNombre(i + 1));
      });
    });
    this.apres(this.choses.length * pas + 0.5, fin);
  }

  repondre(n: number, b?: HTMLButtonElement) {
    const { compte } = this;
    if (!compte || this.occupe) return;
    note(4);
    if (n === compte.nombre) {
      b?.classList.add('juste');
      return this.compter(0.85, true, () => this.bravo(() => {
        viderPiste();
        this.tourCompter();
      }));
    }
    if (b) b.disabled = true;
    dire('spe-04');
    this.occupe = true;
    occuper(true);
    this.apres(1.5, () => this.compter(0.8, false, () => {
      this.occupe = false;
      occuper(false);
      montrerChiffre(0);
      for (const c of this.choses) c.touchee = false;
    }));
  }

  /** Elle compte elle-même, en touchant chaque chose. */
  private toucherChose(i: number) {
    const c = this.choses[i];
    c.saut = 0;
    if (c.touchee) return note(1);
    c.touchee = true;
    const n = this.choses.filter((x) => x.touchee).length;
    note((n - 1) % 9);
    montrerChiffre(n);
    dire(voixNombre(n));
  }

  // --- Le grand spectacle ---------------------------------------------------------------
  figure(f: Figure) {
    if (this.occupe || this.etat !== 'figures') return;
    const { l } = this, vie = l.vie(), fini = () => this.figureFinie(), retour = { p: PLACE.figures.slice(0, 2) as P2 };
    this.occupe = true;
    occuper(true);
    note(2);
    this.etapes = [];
    dire(FIGURES.find((x) => x.id === f)!.voix);
    if (f === 'reverence') {
      vie.reagir('reverence');
      this.apres(2.7, fini);
    } else if (f === 'cabrer') {
      vie.reagir('cabrer');
      hennissement(1.05);
      this.apres(2.5, () => {
        sabot(1.2);
        fini();
      });
    } else if (f === 'danser') {
      vie.reagir('danser');
      danse();
      this.balance = 3.2;
      this.apres(3.2, fini);
    } else if (f === 'tourner') {
      this.pirouette = { t: 0, duree: 2.4, avant: 0 };
      this.apres(2.5, fini);
    } else if (f === 'sauter') {
      // Une barrière dorée apparaît, et il prend son élan
      const [, z] = PLACE.figures, { groupe } = l.piste.barres[1];
      this.barres[1] = { gigue: 0, nee: -0.9, montre: true };
      l.piste.barres[1].teindre('#ffb52e');
      groupe.position.set(0.4, 0, z);
      groupe.rotation.y = Math.PI / 2;
      this.aller([{ p: [-3.7, z] }], () => {
        this.sol.push({ a: [0.4, z - DEMI_BARRE], b: [0.4, z + DEMI_BARRE], demi: 0.1, genre: 'barre' });
        this.aller([{ p: [3.7, z] }], () => {
          this.sol.length = 0;
          this.barres[1].montre = false;
          this.aller([retour], fini);
        });
      });
    } else {
      const tour = Array.from({ length: 9 }, (_, i) => { const a = Math.PI / 2 + ((i + 1) / 9) * Math.PI * 2; return { p: [Math.sin(a) * 4.2, Math.cos(a) * 2.35] as P2, coulant: true }; });
      this.aller([{ p: [4, 0.6], coulant: true }, ...tour, retour], fini);
    }
  }

  private figureFinie() {
    montrerProgramme(++this.faites, PROGRAMME);
    this.acclamer(1.8);
    this.l.particules.lancer('etoile', this.p.set(this.trajet.x, 1.7, this.trajet.z), 10);
    if (this.faites < PROGRAMME) {
      note(5);
      this.apres(0.7, () => {
        this.occupe = false;
        occuper(false);
      });
    } else {
      reussite(true);
      this.apres(1.4, () => this.remettre('figures'));
    }
  }

  // --- Le ruban ------------------------------------------------------------------------
  private remettre(n: Numero) {
    const { l } = this;
    this.changer('remise');
    viderPiste();
    const neuf = l.gagner(n);
    this.autocollant = n;
    this.versPlace(() => {
      fanfare(true);
      this.accrocher(n);
      this.pleuvoir(9);
      dire(neuf ? 'rec-07' : 'spe-10');
      this.apres(1.6, () => this.acclamer(3.4));
      this.apres(2.6, () => l.vie().reagir('reverence')); // on a d'abord le temps de voir la cocarde
      this.apres(4.6, () => this.donnerAutocollant());
      this.apres(7.4, () => this.choisir());
    });
  }

  private pleuvoir(fois: number) {
    this.l.particules.lancer('confetti', this.p.set((Math.random() - 0.5) * 3, 3.4, Math.random() * 1.2), 4);
    if (fois) this.apres(0.35, () => this.pleuvoir(fois - 1));
  }

  /** Pose la cocarde sur le poitrail, juste à la surface. */
  private accrocher(n: Numero) {
    const { groupe, os, anatomie: a } = this.l.cheval();
    groupe.updateMatrixWorld(true);
    const e = a.echelle, de = groupe.localToWorld(new THREE.Vector3(0.06, (a.yCorps + 0.12) * e, 2)), vers = groupe.localToWorld(new THREE.Vector3(0.06, (a.yCorps + 0.12) * e, 0)).sub(de).normalize();
    this.rayon.set(de, vers);
    const touche = this.rayon.intersectObject(groupe, true).find((x) => x.object.visible && x.point.y > 0.3);
    const c = (this.ruban = cocarde(n, 0.4 * e));
    c.position.copy(touche?.point ?? de).addScaledVector(vers, -0.04);
    c.rotation.set(-0.12, groupe.rotation.y, 0, 'YXZ');
    this.l.piste.groupe.add(c);
    c.updateMatrixWorld(true);
    os.corps.attach(c);
    this.l.particules.lancer('etoile', c.getWorldPosition(this.p), 16);
  }

  // --- Toucher -------------------------------------------------------------------------
  /** Une barrière ou une chose à compter ? Dit si quelque chose a répondu. */
  toucher(x: number, y: number) {
    this.rayon.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.l.camera);
    const { ray } = this.rayon;
    if (this.jeu) {
      const i = PLACES.findIndex((q) => ray.intersectBox(new THREE.Box3(new THREE.Vector3(q - 1.2, 0, -0.35), new THREE.Vector3(q + 1.2, 1.4, 0.35)), this.p));
      if (i >= 0) this.toucherBarre(i);
      return i >= 0;
    }
    if (this.compte && !this.occupe) {
      let mieux = -1, d = 0.42;
      this.choses.forEach(({ o }, i) => {
        const q = ray.distanceToPoint(this.p.copy(o.position).setY(0.2));
        if (q < d) [mieux, d] = [i, q];
      });
      if (mieux >= 0) this.toucherChose(mieux);
      return mieux >= 0;
    }
    return false;
  }

  /** Peut-on caresser le cheval ? Pas pendant un numéro. */
  get calme() {
    return !this.occupe && !this.etapes.length && this.etat !== 'remise';
  }

  /** Après une hésitation, une main montre la bonne barrière. */
  indice(v: THREE.Vector3) {
    const { jeu } = this;
    if (!jeu || this.occupe || this.hesite < 8) return null;
    return v.set(PLACES[jeu.barrieres.indexOf(jeu.suite[jeu.fait])], 0.75, 0.1);
  }

  // --- À chaque image --------------------------------------------------------------------
  taille() {
    const c = this.l.camera;
    c.aspect = innerWidth / innerHeight;
    c.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(19)) * Math.max(1, 1.42 / c.aspect)));
    c.updateProjectionMatrix();
  }

  private placerVue(k: number) {
    const c = this.l.camera, v = VUES[this.etat], x = this.etat === 'couleurs' || this.etat === 'figures' ? this.trajet.x * 0.12 : 0;
    c.position.lerp(this.p.set(v[0] + x, v[1], v[2]), k);
    c.lookAt(this.vise.lerp(this.p.set(v[3] + x, v[4], v[5]), k));
  }

  avancer(dt: number) {
    const { trajet: t, l } = this, cheval = l.cheval(), vie = l.vie();
    this.hesite += dt;
    for (const a of this.attentes) a.t -= dt;
    // Une action peut tout arrêter : on relit la liste à chaque fois
    for (let a; (a = this.attentes.find((x) => x.t <= 0)); ) {
      this.attentes.splice(this.attentes.indexOf(a), 1);
      a.f();
    }
    t.avancer(dt);
    this.suivre();

    let tour = t.saut ? 0 : t.tour;
    const debout = !t.cible && !t.saut && t.v < 0.2;
    if (debout) {
      const w = Math.max(-2.4, Math.min(2.4, angle(this.repos - t.cap) * 4));
      t.cap += w * dt;
      if (Math.abs(w) > 0.12) tour += w;
    }
    // Pirouette et balancement s'ajoutent à la direction
    let plus = 0;
    const pi = this.pirouette;
    if (pi.t < pi.duree) {
      pi.t = Math.min(pi.duree, pi.t + dt);
      const u = pi.t / pi.duree;
      plus = Math.PI * 2 * (u * u * (3 - 2 * u));
      tour += dt ? (plus - pi.avant) / dt : 0;
      pi.avant = plus;
    }
    if (this.balance > 0) {
      this.balance -= dt;
      plus += Math.sin(this.balance * Math.PI * 1.25) * 0.42 * Math.min(1, this.balance * 2);
    }

    const g = cheval.groupe, sx = Math.sin(t.cap), sz = Math.cos(t.cap);
    g.position.set(t.x, t.enLair, t.z);
    g.rotation.set(0, t.cap + plus, 0);
    Object.assign(vie, { vitesse: t.v, tour, vol: t.vol });
    if (debout) this.regard.copy(l.camera.position);
    else this.regard.set(t.x + sx * 8, 1.35 * cheval.anatomie.echelle, t.z + sz * 8);
    vie.avancer(dt, this.regard);
    l.petit()?.vivre(dt, this.p.set(t.x, 1, t.z), false);

    this.animerDecor(dt);
    l.piste.vivre(dt, t.x);
    this.placerVue(1 - Math.exp(-dt * 2.4));
  }

  private animerDecor(dt: number) {
    const gonfle = (u: number) => (u >= 1 ? 1 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2); // un petit rebond à l'arrivée
    this.l.piste.barres.forEach(({ groupe }, i) => {
      const b = this.barres[i];
      b.nee += dt * 2.6;
      b.gigue = Math.max(0, b.gigue - dt);
      groupe.visible = b.montre && b.nee > 0;
      groupe.scale.setScalar(Math.max(0.001, gonfle(Math.min(1, b.nee))));
      groupe.rotation.z = Math.sin(b.gigue * 32) * b.gigue * 0.22;
    });
    for (const c of this.choses) {
      if (c.nee < 0 && c.nee + dt >= 0) plop();
      c.nee += dt;
      c.saut += dt;
      const s = Math.min(1, c.saut / 0.45), haut = Math.sin(Math.PI * s);
      c.o.scale.setScalar(Math.max(0.001, gonfle(Math.min(1, Math.max(0, c.nee * 3.4)))) * (1 + 0.3 * haut));
      c.o.position.y = 0.42 * haut;
      c.o.rotation.y = Math.sin(Math.PI * 2 * s) * 0.5;
    }
  }
}
