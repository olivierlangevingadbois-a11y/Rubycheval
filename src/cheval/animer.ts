// Donne vie au cheval : respiration, regard, oreilles, queue, clignements et réactions.

import * as THREE from 'three';
import type { Cheval } from './construire';

export type Reaction = 'calin' | 'hennir' | 'ebrouer';
const DUREE: Record<Reaction, number> = { calin: 2.6, hennir: 1.9, ebrouer: 1.3 };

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

  constructor(private cheval: Cheval) {}

  reagir(r: Reaction) {
    this.reaction = r;
    this.tr = 0;
    if (r !== 'calin') this.coupQueue.t = 0;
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
    const c = groupe.worldToLocal(this.coin.copy(regard));
    const angle = Math.atan2(c.x, c.z - 0.6);
    const visee = Math.abs(angle) > 2.3 ? 0 : Math.max(-0.85, Math.min(0.85, angle * 0.62));
    const suit = 1 - Math.exp(-dt * 2.2);
    this.lacet += (visee + Math.sin(t * 0.37) * 0.07 - this.lacet) * suit;
    this.tangage += (Math.sin(t * 0.53 + 1) * 0.035 - this.tangage) * suit;

    // Respiration
    const souffle = Math.sin(t * 1.7);
    os.corps.scale.set(1 + souffle * 0.008, 1 + souffle * 0.005, 1);
    os.corps.rotation.z = Math.sin(t * 0.6) * 0.006;

    const secoue = Math.sin(this.tr * 62) * ebroue;
    const tremble = Math.sin(this.tr * 74) * hennir * 0.022;
    os.cou1.rotation.set(souffle * 0.012 + this.tangage + calin * 0.2 - hennir * 0.2, this.lacet * 0.3, secoue * 0.04);
    os.cou2.rotation.set(souffle * 0.008 + calin * 0.13 - hennir * 0.12, this.lacet * 0.35, secoue * 0.1);
    os.tete.rotation.set(
      this.tangage + calin * 0.12 - hennir * 0.24 + tremble + ebroue * 0.12,
      this.lacet * 0.35,
      Math.sin(t * 0.41) * 0.025 + secoue * 0.24 + calin * Math.sin(t * 2.6) * 0.09,
    );
    os.machoire.rotation.x = hennir * (0.2 + Math.sin(this.tr * 74) * 0.05) + ebroue * 0.06;

    // Oreilles : chacune bouge de son côté
    for (const cote of ['G', 'D'] as const) {
      const o = this.oreille[cote];
      const s = cote === 'G' ? 1 : -1;
      o.dans -= dt;
      if (o.dans < 0) {
        o.cible = Math.random() < 0.6 ? 0 : hasard(-0.6, 0.25);
        o.dans = hasard(0.5, 3.2);
      }
      o.val += (o.cible - o.val) * (1 - Math.exp(-dt * 12));
      os['oreille' + cote].rotation.set(
        o.val * 0.35 - calin * 0.3 + hennir * 0.18,
        o.val * 0.9 * s,
        s * (-calin * 0.42 - Math.abs(o.val) * 0.15) + secoue * 0.45,
      );
    }

    // Queue : balancement lent, et de temps en temps un grand coup
    const q = this.coupQueue;
    q.t += dt;
    if ((q.dans -= dt) < 0) Object.assign(q, { t: 0, dans: hasard(4, 9), sens: -q.sens });
    for (let i = 0; i < 4; i++) {
      const retard = Math.max(0, q.t - i * 0.11);
      const coup = Math.exp(-retard * 2) * Math.sin(retard * 6.5) * 0.42 * q.sens;
      os['queue' + i].rotation.set(
        Math.sin(t * 1.1 - i * 0.6) * 0.03 + (hennir * (i ? 0.02 : 0.25)),
        0,
        Math.sin(t * 1.25 - i * 0.7) * 0.07 + coup * (i ? 0.75 : 1),
      );
    }

    // Paupières : clignement, ou yeux fermés pendant un câlin
    if ((this.clin -= dt) < -0.16) this.clin = Math.random() < 0.2 ? 0.12 : hasard(1.8, 5);
    const ferme = Math.max(this.clin < 0 ? Math.sin((-this.clin / 0.16) * Math.PI) : 0, calin, ebroue * 0.8);
    for (const p of paupieres) p.rotation.x = -1.12 + ferme * 1.95;
  }
}
