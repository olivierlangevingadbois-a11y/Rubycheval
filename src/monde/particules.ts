// Petites images qui s'envolent : cœurs, étincelles, miettes, gouttes, poussière.

import * as THREE from 'three';

type Pinceau = (x: CanvasRenderingContext2D) => void;

const coeur: Pinceau = (x) => {
  x.moveTo(32, 56);
  x.bezierCurveTo(-8, 30, 10, 2, 32, 20);
  x.bezierCurveTo(54, 2, 72, 30, 32, 56);
};
const etoile: Pinceau = (x) => {
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 9 : 28, a = (i * Math.PI) / 4;
    x.lineTo(32 + Math.sin(a) * r, 32 - Math.cos(a) * r);
  }
  x.closePath();
};
const rond: Pinceau = (x) => x.arc(32, 32, 24, 0, 7);

interface Genre {
  dessin: Pinceau;
  contour?: string;
  couleurs: string[];
  taille: number;
  /** Vitesse verticale au départ, puis gravité. */
  elan: number;
  poids: number;
  etale: number;
  vie: number;
  opacite?: number;
  /** Presque transparent, avec un contour (bulle de savon). */
  creux?: boolean;
}

const GENRES = {
  coeur: { dessin: coeur, contour: '#ffffff', couleurs: ['#ff5f8a'], taille: 0.12, elan: 0.65, poids: 0, etale: 0.45, vie: 1.6 },
  etoile: { dessin: etoile, contour: '#ffffff', couleurs: ['#ffd34d', '#ffe98f', '#fff6c9'], taille: 0.11, elan: 0.35, poids: 0.2, etale: 0.3, vie: 0.8 },
  miette: { dessin: rond, couleurs: ['#ffffff'], taille: 0.035, elan: 0.6, poids: 3.4, etale: 0.08, vie: 0.7 },
  goutte: { dessin: rond, couleurs: ['#7cc8f5', '#b5e3fb'], taille: 0.04, elan: 0.9, poids: 4, etale: 0.12, vie: 0.7 },
  bulle: { dessin: rond, contour: '#ffffff', couleurs: ['#d9f4ff', '#ffe3f4', '#ffffff'], taille: 0.085, elan: 0.35, poids: -0.12, etale: 0.2, vie: 1.5, creux: true },
  paille: { dessin: (x) => x.rect(2, 28, 60, 8), couleurs: ['#f6dd8e', '#e5bf62', '#fbe9ac'], taille: 0.17, elan: 0.1, poids: 1.6, etale: 0.7, vie: 1.1 },
  confetti: { dessin: (x) => x.rect(14, 22, 36, 20), couleurs: ['#f4697b', '#fbdc5c', '#74cf7a', '#5fb0ee', '#a57be0', '#ff9ec4'], taille: 0.17, elan: 0.15, poids: 0.85, etale: 3.4, vie: 2.8 },
  poussiere: { dessin: rond, couleurs: ['#d8c4a2', '#c9b08a'], taille: 0.13, elan: 0.25, poids: 0.1, etale: 0.12, vie: 0.7, opacite: 0.45 },
} satisfies Record<string, Genre>;

export type NomParticule = keyof typeof GENRES;

interface Grain {
  s: THREE.Sprite;
  v: THREE.Vector3;
  vie: number;
  duree: number;
  g: Genre;
}

export class Particules {
  private grains: Grain[] = [];
  private libres = new Map<Genre, Grain[]>();
  /** Plus grand quand la caméra est plus loin (en balade). */
  echelle = 1;

  constructor(private scene: THREE.Scene, private maximum = 26) {}

  private creer(g: Genre): Grain {
    const k = document.createElement('canvas');
    k.width = k.height = 64;
    const x = k.getContext('2d')!;
    x.lineJoin = 'round';
    x.lineWidth = 6;
    x.beginPath();
    g.dessin(x);
    if (g.contour) {
      x.strokeStyle = g.contour;
      x.stroke();
    }
    x.fillStyle = g.couleurs.length > 1 || !g.contour ? '#ffffff' : g.couleurs[0];
    if (g.creux) x.globalAlpha = 0.28;
    x.fill();
    const deja = this.grains.find((q) => q.g === g) ?? this.libres.get(g)?.[0];
    const map = deja ? deja.s.material.map! : new THREE.CanvasTexture(k);
    map.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false }));
    s.renderOrder = 5;
    this.scene.add(s);
    return { s, v: new THREE.Vector3(), vie: 0, duree: 1, g };
  }

  lancer(nom: NomParticule, point: THREE.Vector3, n: number, teintes?: string[]) {
    const g: Genre = GENRES[nom];
    for (let i = 0; i < n; i++) {
      if (this.grains.filter((q) => q.g === g).length >= this.maximum) return;
      const p = this.libres.get(g)?.pop() ?? this.creer(g);
      const c = teintes ?? (g.couleurs.length > 1 ? g.couleurs : ['#ffffff']);
      p.s.material.color.set(c[Math.floor(Math.random() * c.length)]);
      p.s.position.copy(point).add(p.v.set(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5).multiplyScalar(g.etale));
      p.v.set((Math.random() - 0.5) * 0.8, g.elan * (0.7 + Math.random() * 0.6), (Math.random() - 0.5) * 0.8);
      p.vie = p.duree = g.vie * (0.75 + Math.random() * 0.5);
      p.s.visible = true;
      this.grains.push(p);
    }
  }

  avancer(dt: number) {
    this.grains = this.grains.filter((p) => {
      p.vie -= dt;
      p.v.y -= p.g.poids * dt;
      p.s.position.addScaledVector(p.v, dt);
      const u = Math.max(0, p.vie / p.duree);
      p.s.scale.setScalar(p.g.taille * this.echelle * Math.sin(Math.min(1, u * 1.8) * (Math.PI / 2)));
      p.s.material.opacity = (p.g.opacite ?? 1) * Math.min(1, u * 3);
      if (p.vie > 0) return true;
      p.s.visible = false;
      this.libres.set(p.g, [...(this.libres.get(p.g) ?? []), p]);
      return false;
    });
  }
}
