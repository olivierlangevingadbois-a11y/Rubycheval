// La caméra. Dans le pré et la stalle, elle tourne autour du cheval. À la sellerie, c'est le
// plateau qui tourne : la caméra reste face au mur.

import * as THREE from 'three';
import type { Decor } from './monde/pre';

export class Vue {
  angle = 0.95;
  haut = 0.17;
  vitesse = 0;
  zoom = 1.25;
  zoomVoulu = 1.12;
  /** À quel point on s'approche de la tête, de 0 à 1. */
  pres = 0;
  presVoulu = 0;
  /** À quel point on regarde vers le sol, de 0 à 1. */
  bas = 0;
  basVoulu = 0;
  /** Hauteur vers laquelle monter tout seul. */
  hautVoulu: number | null = null;
  /** Angle vers lequel tourner tout seul. Un doigt sur l'écran l'annule. */
  cible: number | null = null;
  private vise = new THREE.Vector3();

  constructor(private camera: THREE.PerspectiveCamera) {}

  tourner(dx: number, dy: number, dt: number) {
    const tour = (-dx / Math.min(innerWidth, 1100)) * 4.2;
    this.cible = this.hautVoulu = null;
    this.angle += tour;
    this.vitesse = Math.max(-4, Math.min(4, tour / dt));
    this.haut += dy * 0.0016;
  }

  /** `tete` : position de la tête du cheval quand il ne tourne pas. */
  avancer(dt: number, hauteur: number, tete: THREE.Vector3, decor: Decor) {
    this.angle += this.vitesse * dt;
    this.vitesse *= Math.exp(-dt * 4);
    if (this.cible !== null) {
      // Par le plus court chemin
      const ecart = THREE.MathUtils.euclideanModulo(this.cible - this.angle + Math.PI, Math.PI * 2) - Math.PI;
      this.angle += ecart * (1 - Math.exp(-dt * 3.2));
      if (Math.abs(ecart) < 0.01) this.cible = null;
    }
    this.zoom += (this.zoomVoulu - this.zoom) * (1 - Math.exp(-dt * 2.5));
    this.pres += (this.presVoulu - this.pres) * (1 - Math.exp(-dt * 3));
    this.bas += (this.basVoulu - this.bas) * (1 - Math.exp(-dt * 3));
    if (this.hautVoulu !== null) this.haut += (this.hautVoulu - this.haut) * (1 - Math.exp(-dt * 3));
    const [a0, a1] = decor.angles, [h0, h1] = decor.hauteurs;
    this.angle = Math.max(a0, Math.min(a1, this.angle));
    this.haut = Math.max(h0, Math.min(h1, this.haut));
    this.placer(hauteur, tete, !!decor.plateau);
  }

  placer(h: number, tete: THREE.Vector3, plateau = false) {
    const angle = plateau ? 0 : this.angle;
    const d = (2.35 + h * 1.72) * this.zoom * (1 - 0.4 * this.pres);
    this.vise.set(0, h * ((this.zoom < 0.6 ? 0.78 : 0.45) - 0.32 * this.bas), 0.12);
    // La tête bouge avec le plateau
    const t = plateau ? tete.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, -this.angle) : tete;
    this.vise.lerp(t, this.pres * 0.8);
    const plat = Math.cos(this.haut) * d;
    this.camera.position.set(Math.sin(angle) * plat + this.vise.x * this.pres, this.vise.y + Math.sin(this.haut) * d, Math.cos(angle) * plat + this.vise.z * this.pres);
    this.camera.lookAt(this.vise);
  }

  /** Écran étroit : on élargit le champ de vision pour garder le cheval en entier. */
  taille() {
    this.camera.aspect = innerWidth / innerHeight;
    const etroit = Math.max(1, 1.2 / this.camera.aspect);
    this.camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(16)) * etroit));
    this.camera.updateProjectionMatrix();
  }
}
