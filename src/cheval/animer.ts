// Donne vie au cheval : respiration, regard, oreilles, queue, clignements et réactions.

import * as THREE from 'three';
import { cadence, chaines, PATTES, pied, plier, reglage, type NomPatte } from './allures';
import type { Cheval } from './construire';

/** Les quatre dernières sont des numéros de spectacle. */
export type Reaction = 'calin' | 'hennir' | 'ebrouer' | 'joie' | 'reverence' | 'cabrer' | 'danser' | 'taper';
const DUREE: Record<Reaction, number> = { calin: 2.6, hennir: 1.9, ebrouer: 1.3, joie: 1.5, reverence: 3, cabrer: 2.6, danser: 3.2, taper: 0.55 };

/** Répartition du mouvement « tête en bas » entre les deux moitiés du cou et la tête. */
const BAISSER = [0.92, 0.72, -0.3];
const BROUTER = [0.95, 0.72, -0.78];

const FIGURES: (Reaction | null)[] = ['reverence', 'cabrer', 'danser', 'taper'];

const doux = (x: number) => x * x * (3 - 2 * x);
/** Monte, reste, puis redescend (0 → 1 → 0) pendant une réaction. */
const plateau = (t: number, bord = 0.2) => doux(Math.min(1, Math.max(0, Math.min(t, 1 - t) / bord)));
const hasard = (a: number, b: number) => a + Math.random() * (b - a);

export class Animateur {
  private t = 0;
  private reaction: Reaction | null = null;
  private tr = 0;
  private lacet = 0;
  private tangage = 0;
  private clin = 1.5;
  private oreille = { G: { cible: 0, val: 0, dans: 1 }, D: { cible: 0, val: 0, dans: 2 } };
  private coupQueue = { t: 9, dans: 3, sens: 1 };
  private coin = new THREE.Vector3();
  private penche = 0;
  private bas = 0;
  /** Où en est le cycle des pattes, et à quel point le cheval marche (0 = arrêté). */
  private phase = 0;
  private marche = 0;
  private galop = 0;
  private herbe = 0;
  private poses: Record<NomPatte, boolean> = { ArG: true, AvG: true, ArD: true, AvD: true };
  private chaines;
  /** Où est le corps, d'avant en arrière, quand il ne fait pas de figure. */
  private fond: number;
  private angles: number[] = [];

  /** Vitesse en balade (m/s), vitesse de rotation (rad/s) et avancement d'un saut (0 à 1). */
  vitesse = 0;
  tour = 0;
  vol = 0;
  /** Le cheval broute : tête dans l'herbe, un peu penché en avant. */
  broute = false;
  /** Appelé quand un pied touche le sol. */
  quandPose: ((patte: NomPatte) => void) | null = null;

  /** Ce que le cheval veut attraper (une carotte dans la main de Ruby, par exemple). */
  attrait: THREE.Vector3 | null = null;
  /** Le cheval mâche. */
  mache = false;
  /** Tête baissée vers le seau, de 0 à 1. */
  baisse = 0;
  /** Le cheval reste bien droit, par exemple pendant le brossage. */
  sage = false;
  /** La patte qu'il lève pour montrer le dessous de son sabot. */
  patte: NomPatte | null = null;
  /** Un caillou le gêne : il soulève un peu une patte avant, de temps en temps. */
  gene = false;
  /** Il dort debout : tête basse, yeux fermés. */
  dort = false;
  /** Couché dans la paille, les pattes repliées : seulement pour un poulain. */
  couche = false;
  private allonge = 0;
  private levee: NomPatte = 'AvG';
  private leve = 0;
  private sommeil = 0;

  constructor(private cheval: Cheval) {
    this.chaines = chaines(cheval.anatomie);
    this.fond = cheval.os.corps.position.z;
  }

  /** Lance une réaction. Renvoie faux si la même est déjà en cours. */
  reagir(r: Reaction): boolean {
    if (this.reaction === r) return false;
    this.reaction = r;
    this.tr = 0;
    if (r !== 'calin') this.coupQueue.t = 0;
    return true;
  }

  /** La tête est-elle descendue assez bas pour boire ? */
  get teteBaissee() {
    return this.baisse > 0 && Math.abs(this.bas - this.baisse) < 0.06;
  }

  /** La patte est-elle assez haute pour qu'on voie dessous ? Et bien reposée ? */
  get patteLevee() {
    return !!this.patte && this.leve > 0.9;
  }
  get patteAuSol() {
    return this.leve < 0.06;
  }

  /** Où arrive le bout du museau quand la tête est baissée de `b` (position dans le monde). */
  museauBaisse(b: number): THREE.Vector3 {
    const { os, anatomie: a, groupe } = this.cheval;
    const avant = [os.cou1, os.cou2, os.tete].map((o) => o.rotation.clone());
    os.cou1.rotation.set(BAISSER[0] * b, 0, 0);
    os.cou2.rotation.set(BAISSER[1] * b, 0, 0);
    os.tete.rotation.set(BAISSER[2] * b, 0, 0);
    groupe.updateMatrixWorld(true);
    const p = os.tete.localToWorld(new THREE.Vector3(...a.bouche));
    [os.cou1, os.cou2, os.tete].forEach((o, i) => o.rotation.copy(avant[i]));
    return p;
  }

  /** `regard` : le point que le cheval observe (en général, la caméra). */
  avancer(dt: number, regard: THREE.Vector3) {
    this.t += dt;
    const { os, paupieres, groupe } = this.cheval;
    const t = this.t;
    let r: Reaction | null = this.reaction;
    if (r) {
      this.tr += dt / DUREE[r];
      if (this.tr >= 1) r = this.reaction = null;
    }
    const e = r ? plateau(this.tr) : 0;
    const calin = r === 'calin' ? e : 0;
    const hennir = r === 'hennir' ? e : 0;
    const ebroue = r === 'ebrouer' ? e : 0;

    // Regard : la tête suit doucement la personne, sans se tordre le cou
    const a = this.attrait;
    const c = groupe.worldToLocal(this.coin.copy(a ?? regard));
    const angle = Math.atan2(c.x, c.z - 0.6);
    const visee = this.sage || this.baisse || this.broute || this.dort ? 0 : Math.abs(angle) > 2.3 && !a ? 0 : Math.max(-0.85, Math.min(0.85, angle * (a ? 0.8 : 0.62)));
    const suit = 1 - Math.exp(-dt * (a || this.sage ? 5 : 2.2));
    // Tend le cou vers le haut ou le bas quand on lui offre quelque chose
    const crane = this.cheval.anatomie.crane;
    const versBas = a ? Math.max(-0.35, Math.min(0.75, Math.atan2(crane[1] - 0.12 - c.y, Math.hypot(c.x, c.z - 0.6)) * 0.8)) : 0;
    this.penche += (versBas - this.penche) * suit;
    this.bas += (this.baisse - this.bas) * (1 - Math.exp(-dt * 4));
    const b = this.bas;
    this.lacet += (visee + Math.sin(t * 0.37) * 0.07 - this.lacet) * suit;
    this.tangage += (Math.sin(t * 0.53 + 1) * 0.035 - this.tangage) * suit;

    // Respiration
    this.sommeil += (+this.dort - this.sommeil) * (1 - Math.exp(-dt * 1.3));
    const s = doux(this.sommeil);
    const souffle = Math.sin(t * 1.7) * (1 - s) + Math.sin(t * 1.05) * 1.7 * s;
    os.corps.scale.set(1 + souffle * 0.008, 1 + souffle * 0.005, 1);
    os.corps.rotation.z = Math.sin(t * 0.6) * 0.006;

    const secoue = Math.sin(this.tr * 62) * ebroue;
    const tremble = Math.sin(this.tr * 74) * hennir * 0.022;
    // En mouvement : le cou s'allonge au galop et suit le balancement des pas
    const vite = this.vitesse / this.cheval.anatomie.echelle;
    this.marche += (Math.min(1, (vite + Math.abs(this.tour) * 0.35) / 0.25) - this.marche) * (1 - Math.exp(-dt * 9));
    this.galop += (Math.min(1, Math.max(0, (vite - 3) / 2)) * (this.vol ? 0.4 : 1) - this.galop) * (1 - Math.exp(-dt * 4));
    this.herbe += (+this.broute - this.herbe) * (1 - Math.exp(-dt * 3));
    const h = doux(this.herbe) * (0.2 + 0.8 * this.cheval.anatomie.jambe);
    const allonge = this.galop * 0.3 + Math.sin(this.vol * Math.PI) * 0.22;
    const pas = this.marche * Math.sin(this.phase * Math.PI * (this.galop > 0.5 ? 2 : 4)) * (0.03 + this.galop * 0.05);

    const macher = this.mache || this.herbe > 0.9 ? 0.5 + 0.5 * Math.sin(t * 19) : 0;
    os.cou1.rotation.set(souffle * 0.012 + this.tangage + calin * 0.2 - hennir * 0.2 + this.penche * 0.4 + s * 0.42 + b * BAISSER[0] + allonge + pas + h * BROUTER[0], this.lacet * 0.3, secoue * 0.04);
    os.cou2.rotation.set(souffle * 0.008 + calin * 0.13 - hennir * 0.12 + this.penche * 0.3 + s * 0.24 + b * BAISSER[1] + allonge * 0.5 - pas * 0.4 + h * BROUTER[1], this.lacet * 0.35, secoue * 0.1);
    os.tete.rotation.set(
      this.tangage + calin * 0.12 - hennir * 0.24 + tremble + ebroue * 0.12 + this.penche * 0.3 + b * BAISSER[2] + macher * 0.025 - allonge * 0.9 - pas * 0.4 + h * BROUTER[2],
      this.lacet * 0.35,
      Math.sin(t * 0.41) * 0.025 + secoue * 0.24 + calin * Math.sin(t * 2.6) * 0.09,
    );
    os.machoire.rotation.x = hennir * (0.2 + Math.sin(this.tr * 74) * 0.05) + ebroue * 0.06 + macher * 0.13;
    this.sauter(r === 'joie' && this.marche < 0.1 ? this.tr : 0);
    this.marcher(dt, vite, h);
    if (this.vol) this.franchir(this.vol);
    this.lever(dt);
    this.coucher(dt);
    this.jouer(r, e);

    // Oreilles : chacune bouge de son côté
    for (const cote of ['G', 'D'] as const) {
      const o = this.oreille[cote];
      const sens = cote === 'G' ? 1 : -1;
      o.dans -= dt;
      if (o.dans < 0) {
        o.cible = Math.random() < 0.6 ? 0 : hasard(-0.6, 0.25);
        o.dans = hasard(0.5, 3.2);
      }
      o.val += (o.cible - o.val) * (1 - Math.exp(-dt * 12));
      os['oreille' + cote].rotation.set(
        o.val * 0.35 - calin * 0.3 + hennir * 0.18,
        o.val * 0.9 * sens * (1 - s),
        sens * (-calin * 0.42 - Math.abs(o.val) * 0.15 - s * 0.5) + secoue * 0.45,
      );
    }

    // Queue : balancement lent, et de temps en temps un grand coup
    const q = this.coupQueue, leve = Math.min(1, this.marche * 0.25 + this.galop * 0.75 + Math.sin(this.vol * Math.PI) * 0.4);
    q.t += dt;
    if ((q.dans -= dt) < 0) Object.assign(q, { t: 0, dans: hasard(4, 9), sens: -q.sens });
    for (let i = 0; i < 4; i++) {
      const retard = Math.max(0, q.t - i * 0.11);
      const coup = Math.exp(-retard * 2) * Math.sin(retard * 6.5) * 0.42 * q.sens;
      os['queue' + i].rotation.set(
        Math.sin(t * 1.1 - i * 0.6) * 0.03 + hennir * (i ? 0.02 : 0.25) + leve * (i ? 0.12 : 0.5) + Math.sin(this.phase * Math.PI * 2 - i * 0.8) * leve * 0.12,
        0,
        Math.sin(t * 1.25 - i * 0.7) * 0.07 + coup * (i ? 0.75 : 1),
      );
    }

    // Ailes : un souffle au repos, de grands battements quand il bondit de joie
    const vole = Math.max(r === 'joie' ? e : 0, Math.sin(this.vol * Math.PI), this.galop * 0.45);
    for (const x of this.cheval.ailes) {
      const cote = x.userData.cote as number;
      const bat = Math.sin(t * 1.3) * 0.05 * (1 - vole) + vole * (Math.sin(r === 'joie' ? this.tr * 34 : t * 17) * 0.42 - 0.2);
      x.rotation.set(0, 0, bat * cote);
    }

    // Paupières : clignement, ou yeux fermés pendant un câlin
    if ((this.clin -= dt) < -0.16) this.clin = Math.random() < 0.2 ? 0.12 : hasard(1.8, 5);
    const ferme = Math.max(this.clin < 0 ? Math.sin((-this.clin / 0.16) * Math.PI) : 0, calin, ebroue * 0.8, Math.min(1, s * 1.5));
    for (const p of paupieres) p.rotation.x = -1.12 + ferme * 1.95;
  }

  /** Deux petits bonds de joie. `u` va de 0 à 1 ; 0 = les quatre pieds au sol. */
  private sauter(u: number) {
    const { os, anatomie: a } = this.cheval;
    const x = Math.min(0.999, u) * 2, bond = Math.floor(x), f = x - bond;
    const air = u ? Math.sin(Math.PI * Math.min(1, Math.max(0, (f - 0.12) / 0.76))) : 0;
    os.corps.position.y = a.yCorps + air * (bond ? 0.13 : 0.18);
    os.corps.rotation.x = u ? -0.13 * air * Math.cos(Math.PI * f) - 0.04 * air : 0;
    for (const c of ['G', 'D']) {
      const p = air * (c === 'G' ? 1 : 0.82);
      os['bras' + c].rotation.x = -0.55 * p;
      os['canonAv' + c].rotation.x = 1.15 * p;
      os['sabotAv' + c].rotation.x = 0.4 * p;
      os['cuisse' + c].rotation.x = -0.18 * p;
      os['jambe' + c].rotation.x = 0.55 * p;
      os['canonAr' + c].rotation.x = -0.5 * p;
      os['sabotAr' + c].rotation.x = 0.35 * p;
    }
  }

  /** Plie une patte vers l'arrière, le dessous du sabot tourné vers la caméra. */
  private lever(dt: number) {
    const { os } = this.cheval;
    if (this.patte) this.levee = this.patte;
    const tape = this.gene && !this.patte ? 0.34 * Math.max(0, Math.sin(this.t * 2.1)) : 0;
    this.leve += ((this.patte ? 1 : tape) - this.leve) * (1 - Math.exp(-dt * 6));
    const u = this.leve < 0.004 ? 0 : this.leve, c = this.levee[2], s = c === 'G' ? 1 : -1;
    for (const p of PATTES) os['canon' + p].rotation.y = p === this.levee ? (p.startsWith('Av') ? -1.2 : -1.5) * s * u : 0;
    if (!u) return;
    if (this.levee.startsWith('Av')) {
      os['bras' + c].rotation.x = -0.42 * u;
      os['canonAv' + c].rotation.x = 1.85 * u;
    } else {
      os['cuisse' + c].rotation.x = 0.12 * u;
      os['jambe' + c].rotation.x = 0.66 * u;
      os['canonAr' + c].rotation.x = 0.16 * u;
    }
    os['sabot' + this.levee].rotation.x = 1.05 * u;
    os.corps.rotation.z -= 0.035 * s * u;
  }

  /** Les pas : chaque pied suit son cycle, et la patte se plie pour l'atteindre. */
  private marcher(dt: number, v: number, h: number) {
    const m = this.marche;
    if (m < 0.02 && h < 0.02) return;
    const { os, anatomie: a } = this.cheval;
    const allant = Math.max(v, Math.abs(this.tour) * 0.35), r = reglage(allant);
    if (!this.vol) this.phase = (this.phase + dt * cadence(allant, r, a.jambe)) % 1;
    const f = this.phase, onde = (x: number) => Math.cos(2 * Math.PI * x);
    const pente = -r.bascule * onde(f - 0.12) * m + h * 0.2;
    const y = a.yCorps - (r.baisse - r.rebond * onde(r.temps * (f - r.sommet))) * m - h * 0.12;
    os.corps.position.y = y;
    os.corps.rotation.x = pente;
    os.corps.rotation.z += -Math.max(-0.1, Math.min(0.1, this.tour * v * 0.012)) * m;
    PATTES.forEach((n, k) => {
      const p = pied(f - r.ordre[k], r, a.jambe), c = this.chaines[n];
      plier(c, [c.repos[0] + p.y * m, c.repos[1] + p.z * m], { y, y0: a.yCorps, pente }, p.sabot * m, this.angles);
      c.os.forEach((o, i) => { os[o].rotation.x = this.angles[i]; });
      if (p.pose && !this.poses[n] && !this.vol && m > 0.5) this.quandPose?.(n);
      this.poses[n] = p.pose;
    });
  }

  /** Les numéros de spectacle : saluer, se cabrer, danser sur place, ou taper du sabot pour compter. */
  private jouer(r: Reaction | null, e: number) {
    const { os, anatomie: a } = this.cheval;
    os.corps.position.z = this.fond;
    if (!FIGURES.includes(r)) return;
    if (r === 'taper') {
      const u = Math.sin(Math.PI * Math.min(1, this.tr / 0.82));
      os.brasD.rotation.x -= 0.85 * u;
      os.canonAvD.rotation.x += 1.55 * u;
      os.sabotAvD.rotation.x += 0.5 * u;
      os.tete.rotation.x += 0.08 * u;
      return;
    }
    const ech = a.jambe, but = {} as Record<NomPatte, [number, number, number]>; // hauteur, avancée, angle du sabot
    let y = a.yCorps, z = 0, pente = 0;
    if (r === 'reverence') {
      // Une patte tendue loin devant, l'autre pliée dessous
      pente = 0.3 * e;
      y -= 0.17 * e * ech;
      z = -0.08 * e;
      Object.assign(but, { AvG: [0, 0.44 * e, -0.25 * e], AvD: [0.07 * e, -0.3 * e, 1.25 * e], ArG: [0, 0, 0], ArD: [0, 0, 0] });
      os.cou1.rotation.x += 0.5 * e;
      os.cou2.rotation.x += 0.45 * e;
      os.tete.rotation.x += 0.22 * e;
    } else if (r === 'cabrer') {
      pente = -0.92 * e;
      y += 0.27 * e * ech;
      z = -0.24 * e;
      Object.assign(but, { ArG: [0, 0.1 * e, 0], ArD: [0, 0, 0] });
      os.cou1.rotation.x += 0.34 * e;
      os.cou2.rotation.x += 0.22 * e;
      os.tete.rotation.x += 0.18 * e;
      // Les pattes avant battent l'air
      const bat = Math.sin(this.tr * 26) * 0.32 * e;
      for (const [c, s] of [['G', 1], ['D', -1]] as const) {
        os['bras' + c].rotation.x = -0.75 * e + bat * s;
        os['canonAv' + c].rotation.x = 1.55 * e - bat * s;
        os['sabotAv' + c].rotation.x = 0.5 * e;
      }
    } else {
      // Il trotte sur place en levant haut les genoux, deux pattes à la fois
      const f = this.tr * 8 * Math.PI, pas = (d: number) => Math.max(0, Math.sin(f + d)) * e;
      y += (Math.abs(Math.sin(f)) * 0.05 - 0.02) * e;
      Object.assign(but, { AvG: [0.27 * pas(0) * ech, 0.07 * pas(0), 0.7 * pas(0)], ArD: [0.17 * pas(0) * ech, 0.02, 0.4 * pas(0)], AvD: [0.27 * pas(Math.PI) * ech, 0.07 * pas(Math.PI), 0.7 * pas(Math.PI)], ArG: [0.17 * pas(Math.PI) * ech, 0.02, 0.4 * pas(Math.PI)] });
      os.corps.rotation.z += Math.sin(f) * 0.045 * e;
      os.cou1.rotation.x += Math.sin(f * 2) * 0.05 * e - 0.08 * e;
      os.tete.rotation.x += Math.sin(f * 2 + 1) * 0.06 * e + 0.2 * e;
    }
    os.corps.position.set(os.corps.position.x, y, this.fond + z);
    os.corps.rotation.x = pente;
    for (const [n, [dy, dz, sabot]] of Object.entries(but) as [NomPatte, [number, number, number]][]) {
      const c = this.chaines[n];
      plier(c, [c.repos[0] + dy, c.repos[1] + dz - z], { y, y0: a.yCorps, pente }, sabot, this.angles);
      c.os.forEach((o, i) => { os[o].rotation.x = this.angles[i]; });
    }
  }

  /** Il plie les pattes et se couche sur le ventre. */
  private coucher(dt: number) {
    this.allonge += (+this.couche - this.allonge) * (1 - Math.exp(-dt * 1.6));
    if (this.allonge < 0.004) return;
    const { os, anatomie: a } = this.cheval, u = doux(this.allonge);
    const vers = (o: string, x: number) => { os[o].rotation.x += (x - os[o].rotation.x) * u; };
    os.corps.position.y += (a.yCorps * 0.31 - os.corps.position.y) * u;
    os.corps.rotation.z += 0.1 * u;
    for (const [c, k] of [['G', 1], ['D', 0.94]] as const) {
      vers('bras' + c, -1.3 * k);
      vers('canonAv' + c, 2.75 * k);
      vers('sabotAv' + c, 0.4);
      vers('cuisse' + c, -1.25 * k);
      vers('jambe' + c, 2.45 * k);
      vers('canonAr' + c, -2.5 * k);
      vers('sabotAr' + c, 0.5);
    }
  }

  /** Prend la pose d'une allure, pour la photo. */
  poserAllure(v: number, phase: number) {
    this.vitesse = v;
    const devant = this.cheval.groupe.localToWorld(new THREE.Vector3(0, 1.3, 9));
    for (let i = 0; i < 40; i++) this.avancer(0.05, devant);
    this.phase = phase;
    this.avancer(0.0001, devant);
    this.vitesse = 0;
  }

  /** Un saut : il se cabre un peu, replie les pattes avant puis arrière, et se reçoit. */
  private franchir(u: number) {
    const { os, anatomie: a } = this.cheval;
    const bosse = (d: number, f: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, (u - d) / (f - d))));
    const tout = Math.min(1, Math.min(u, 1 - u) * 7);
    const vers = (o: string, x: number) => { os[o].rotation.x += (x - os[o].rotation.x) * tout; };
    os.corps.position.y += (a.yCorps - os.corps.position.y) * tout;
    os.corps.rotation.x += (-0.34 * Math.cos(Math.PI * u) - os.corps.rotation.x) * tout;
    const av = bosse(0, 0.8), ar = bosse(0.25, 1.05), tend = bosse(0.6, 1.2);
    for (const [c, k] of [['G', 1], ['D', 0.88]] as const) {
      vers('bras' + c, -1.05 * av * k - 0.3 * tend);
      vers('canonAv' + c, 1.75 * av * k);
      vers('sabotAv' + c, 0.5 * av);
      vers('cuisse' + c, 0.5 * bosse(-0.3, 0.45) - 0.35 * ar * k);
      vers('jambe' + c, 0.95 * ar * k);
      vers('canonAr' + c, -1.0 * ar * k + 0.2 * bosse(-0.3, 0.45));
      vers('sabotAr' + c, 0.8 * ar + 0.4 * bosse(-0.3, 0.45));
    }
  }
}
