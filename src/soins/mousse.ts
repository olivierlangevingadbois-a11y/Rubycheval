// La mousse sur le dos du cheval : des petites boules blanches qui gonflent, puis glissent
// vers le bas quand on les rince.

import * as THREE from 'three';
import { matiere } from '../cheval/matiere';
import { poser, type Champ, type V3 } from '../cheval/forme';

const MAXIMUM = 420;

export class Mousse {
  private m: THREE.InstancedMesh;
  private boules: { p: THREE.Vector3; r: number; voulu: number; r0: number }[] = [];
  /** Combien de boules restent à rincer. */
  nombre = 0;

  constructor(groupe: THREE.Object3D) {
    this.m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), matiere({ color: '#ffffff', roughness: 0.35, emissive: '#cfe6ff', emissiveIntensity: 0.22 }, 0.35), MAXIMUM);
    this.m.count = 0;
    this.m.frustumCulled = false;
    groupe.add(this.m);
  }

  ajouter(p: THREE.Vector3, peau: Champ, hasard: number) {
    if (this.boules.length >= MAXIMUM) return;
    const q = new THREE.Vector3(...poser(peau, p.toArray() as V3, 0.006));
    if (q.y < 0.05 || this.boules.some((b) => b.p.distanceTo(q) < 0.05)) return;
    const r0 = 0.04 + 0.034 * hasard * hasard;
    this.boules.push({ p: q, r: 0.004, voulu: r0, r0 });
    this.nombre++;
  }

  rincer(p: V3, rayon: number) {
    const c = new THREE.Vector3(...p);
    for (const b of this.boules)
      if (b.voulu && b.p.distanceTo(c) < rayon) {
        b.voulu = 0;
        this.nombre--;
      }
  }

  avancer(dt: number) {
    const k = 1 - Math.exp(-dt * 9), o = new THREE.Matrix4();
    this.boules.forEach((b, i) => {
      if (b.voulu) b.r += (b.voulu - b.r) * k;
      else if (b.r) {
        b.r = Math.max(0, b.r - dt * b.r0 * 1.8);
        b.p.y -= dt * 0.35;
      }
      this.m.setMatrixAt(i, o.makeScale(b.r, b.r * 0.86, b.r).setPosition(b.p));
    });
    this.m.count = this.boules.length;
    this.m.instanceMatrix.needsUpdate = true;
  }

  liberer() {
    this.m.removeFromParent();
    this.m.geometry.dispose();
    (this.m.material as THREE.Material).dispose();
    this.m.dispose();
  }
}
