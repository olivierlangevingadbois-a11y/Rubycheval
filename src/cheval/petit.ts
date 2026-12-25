// Le poulain en 3D, à côté de sa maman : dans la stalle, au studio et en balade.

import * as THREE from 'three';
import { Suiveur } from '../balade/suiveur';
import type { Terrain } from '../balade/relief';
import type { Trajet } from '../balade/trajet';
import type { Apparence } from '../data/robes';
import { Animateur } from './animer';
import { construireCheval, type Cheval } from './construire';

/** Profondeur maximale dans l'eau : ensuite, il nage. */
const FLOTTE = 0.26;

export class Petit {
  readonly cheval: Cheval;
  readonly vie: Animateur;
  readonly suiveur = new Suiveur();
  private regard = new THREE.Vector3();
  private envie = 4;

  constructor(private scene: THREE.Object3D, look: Apparence) {
    this.cheval = construireCheval(look, true);
    this.cheval.ombreLegere(true);
    this.vie = new Animateur(this.cheval);
    this.vie.avancer(1.3, this.regard.set(1, 1, 3));
    this.suiveur.quandJoue = () => this.vie.reagir('joie');
    scene.add(this.cheval.groupe);
  }

  get groupe() { return this.cheval.groupe; }

  /** Debout à un endroit fixe. `tour` : rotation du plateau du studio. */
  poser(x: number, z: number, cap: number, tour = 0) {
    this.groupe.position.set(x * Math.cos(tour) + z * Math.sin(tour), 0, z * Math.cos(tour) - x * Math.sin(tour));
    this.groupe.rotation.set(0, cap + tour, 0);
  }

  /** Marche tranquillement jusqu'à un endroit de la stalle, puis reprend sa direction. */
  aller(dt: number, x: number, z: number, cap: number) {
    const p = this.groupe.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), marche = d > 0.04, pas = marche ? Math.min(d, 0.9 * dt) : 0;
    const g = this.groupe.rotation, vers = marche ? Math.atan2(dx, dz) : cap;
    if (pas) p.set(p.x + (dx / d) * pas, 0, p.z + (dz / d) * pas);
    const e = Math.atan2(Math.sin(vers - g.y), Math.cos(vers - g.y)) * (1 - Math.exp(-dt * 6));
    g.set(0, g.y + e, 0);
    Object.assign(this.vie, { vitesse: marche ? 0.9 : 0, tour: dt ? e / dt : 0 });
  }

  /** Sur place : il regarde Ruby, et fait des petits bonds de temps en temps. */
  /** `joue` : il a le droit de bondir (pas pendant une photo). */
  vivre(dt: number, camera: THREE.Vector3, joue = true) {
    if (joue && !this.vie.dort && (this.envie -= dt) < 0) {
      this.envie = 7 + Math.random() * 9;
      this.vie.reagir('joie');
    }
    this.vie.avancer(dt, camera);
  }

  partir(t: Trajet) {
    this.suiveur.placer(t);
  }

  promener(dt: number, t: Trajet, terrain: Terrain, eau: number, camera: THREE.Vector3) {
    const s = this.suiveur, g = this.groupe;
    s.avancer(dt, t);
    const sx = Math.sin(s.cap), sz = Math.cos(s.cap), h = (u: number) => terrain.hauteur(s.x + sx * u, s.z + sz * u);
    const sol = terrain.dansLeau(s.x, s.z) ? Math.max(h(0), eau - FLOTTE) : h(0);
    g.position.set(s.x, sol + s.enLair, s.z);
    g.rotation.order = 'YXZ';
    g.rotation.y = s.cap;
    g.rotation.x += (-Math.atan2(h(0.3) - h(-0.3), 0.6) * 0.85 - g.rotation.x) * (1 - Math.exp(-dt * 10));
    Object.assign(this.vie, { vitesse: s.v, tour: s.tour, vol: s.vol, broute: s.broute });
    if (s.repos > 1) this.regard.copy(camera);
    else this.regard.set(s.x + sx * 8, sol + 0.8, s.z + sz * 8);
    this.vie.avancer(dt, this.regard);
  }

  /** Fin de la balade : il redevient tout sage. */
  rentrer() {
    Object.assign(this.vie, { vitesse: 0, tour: 0, vol: 0, broute: false });
    this.groupe.rotation.x = 0;
  }

  liberer() {
    this.scene.remove(this.groupe);
    this.cheval.liberer();
  }
}
