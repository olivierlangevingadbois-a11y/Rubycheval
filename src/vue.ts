// La caméra : elle tourne doucement autour du cheval, dans les limites du lieu.

import * as THREE from 'three';
import type { Decor } from './monde/pre';

export class Vue {
  angle = 0.95;
  haut = 0.17;
  vitesse = 0;
  zoom = 1.25;
  zoomVoulu = 1.12;
  private vise = new THREE.Vector3();

  constructor(private camera: THREE.PerspectiveCamera) {}

  tourner(dx: number, dy: number, dt: number) {
    const tour = (-dx / Math.min(innerWidth, 1100)) * 4.2;
    this.angle += tour;
    this.vitesse = Math.max(-4, Math.min(4, tour / dt));
    this.haut += dy * 0.0016;
  }

  avancer(dt: number, hauteur: number, decor: Decor) {
    this.angle += this.vitesse * dt;
    this.vitesse *= Math.exp(-dt * 4);
    this.zoom += (this.zoomVoulu - this.zoom) * (1 - Math.exp(-dt * 2.5));
    const [a0, a1] = decor.angles, [h0, h1] = decor.hauteurs;
    this.angle = Math.max(a0, Math.min(a1, this.angle));
    this.haut = Math.max(h0, Math.min(h1, this.haut));
    this.placer(hauteur);
  }

  placer(h: number) {
    const d = (2.35 + h * 1.72) * this.zoom;
    this.vise.set(0, h * (this.zoom < 0.6 ? 0.78 : 0.45), 0.12);
    const plat = Math.cos(this.haut) * d;
    this.camera.position.set(Math.sin(this.angle) * plat, this.vise.y + Math.sin(this.haut) * d, Math.cos(this.angle) * plat);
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
