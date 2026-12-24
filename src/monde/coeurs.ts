// Petits cœurs qui s'envolent pendant un câlin.

import * as THREE from 'three';

export class Coeurs {
  private tous: { s: THREE.Sprite; v: THREE.Vector3; vie: number; phase: number }[] = [];

  constructor(scene: THREE.Scene) {
    const k = document.createElement('canvas');
    k.width = k.height = 64;
    const x = k.getContext('2d')!;
    x.fillStyle = '#ff5f8a';
    x.strokeStyle = '#ffffff';
    x.lineWidth = 5;
    x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(32, 56);
    x.bezierCurveTo(-8, 30, 10, 2, 32, 20);
    x.bezierCurveTo(54, 2, 72, 30, 32, 56);
    x.stroke();
    x.fill();
    const map = new THREE.CanvasTexture(k);
    map.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < 18; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false }));
      s.visible = false;
      scene.add(s);
      this.tous.push({ s, v: new THREE.Vector3(), vie: 0, phase: 0 });
    }
  }

  lancer(point: THREE.Vector3, n: number) {
    for (const c of this.tous.filter((q) => q.vie <= 0).slice(0, n)) {
      c.vie = 1.3 + Math.random() * 0.7;
      c.phase = Math.random() * 6;
      c.s.position.copy(point);
      c.s.position.add(c.v.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(0.45));
      c.v.set((Math.random() - 0.5) * 0.7, 0.45 + Math.random() * 0.45, (Math.random() - 0.5) * 0.7);
      c.s.visible = true;
    }
  }

  avancer(dt: number) {
    for (const c of this.tous) {
      if (c.vie <= 0) continue;
      c.vie -= dt;
      c.s.position.addScaledVector(c.v, dt);
      c.s.position.x += Math.sin(c.vie * 6 + c.phase) * 0.12 * dt;
      const e = Math.min(1, c.vie * 2.2);
      c.s.scale.setScalar(0.12 * Math.sin((e * Math.PI) / 2));
      c.s.visible = c.vie > 0;
    }
  }
}
