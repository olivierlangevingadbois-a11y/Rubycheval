// Le studio de photo : le cheval pose devant une grande toile peinte, comme chez le photographe.
// La toile descend du mur et se prolonge sur le sol.

import * as THREE from 'three';
import { des, type Decor } from './pre';

type Pinceau = CanvasRenderingContext2D;
/** Peint dans une toile de 1400 × 1250 (100 par mètre). L'horizon est à 540, le cheval vers x = 700. */
export interface Toile { id: string; nom: string; peindre(c: Pinceau): void }
const L = 1400, H = 1250, SOL = 540;

const rond = (c: Pinceau, x: number, y: number, r: number, f: string, ry = r) => {
  c.fillStyle = f;
  c.beginPath();
  c.ellipse(x, y, r, ry, 0, 0, 7);
  c.fill();
};
const trace = (c: Pinceau, d: string, f: string) => {
  c.fillStyle = f;
  c.fill(new Path2D(d));
};
const degrade = (c: Pinceau, y0: number, y1: number, ...teintes: string[]) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  teintes.forEach((t, i) => g.addColorStop(i / (teintes.length - 1), t));
  c.fillStyle = g;
  c.fillRect(0, y0, L, y1 - y0);
};
const nuage = (c: Pinceau, x: number, y: number, t: number, f = '#ffffff') => {
  for (const [dx, dy, r] of [[-34, 6, 20], [-10, -8, 27], [20, -4, 23], [42, 8, 17], [4, 9, 25]]) rond(c, x + dx * t, y + dy * t, r * t, f);
};
const etoile = (c: Pinceau, x: number, y: number, r: number, f: string) => {
  c.fillStyle = f;
  c.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = (k * Math.PI) / 5 - Math.PI / 2, q = k % 2 ? r * 0.48 : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.fill();
};
const arc = (c: Pinceau, x: number, y: number, r: number, large: number) => {
  c.lineWidth = large + 1;
  ['#ff7a7a', '#ffb057', '#ffe566', '#7fdc83', '#62c3f7', '#b48cf2'].forEach((t, i) => {
    c.strokeStyle = t;
    c.beginPath();
    c.arc(x, y, r - i * large, Math.PI, 0);
    c.stroke();
  });
};
/** Sème `n` petites choses sur le sol, plus grosses quand elles sont proches. */
const semer = (graine: number, n: number, f: (x: number, y: number, t: number, i: number) => void) => {
  const r = des(graine);
  const points = Array.from({ length: n }, () => [r(0, L), SOL + 14 + r() ** 1.6 * (H - SOL)]).sort((a, b) => a[1] - b[1]);
  points.forEach(([x, y], i) => f(x, y, 0.5 + ((y - SOL) / (H - SOL)) * 1.3, i));
};
const sapin = (c: Pinceau, x: number, y: number, t: number) => {
  c.fillStyle = '#7a5238';
  c.fillRect(x - 4 * t, y - 14 * t, 8 * t, 16 * t);
  for (let k = 0; k < 3; k++) {
    const b = y - (12 + k * 24) * t, w = (34 - k * 8) * t;
    trace(c, `M${x - w} ${b} L${x} ${b - 40 * t} L${x + w} ${b} Z`, '#3f8f6b');
    trace(c, `M${x - w * 0.62} ${b - 15 * t} L${x} ${b - 40 * t} L${x + w * 0.62} ${b - 15 * t} Q${x} ${b - 6 * t} ${x - w * 0.62} ${b - 15 * t} Z`, '#ffffff');
  }
};

export const TOILES: Toile[] = [
  {
    id: 'fleurs', nom: 'Champ de fleurs',
    peindre(c) {
      degrade(c, 0, SOL, '#5db4ec', '#8fd3f7', '#e2f5fc');
      arc(c, 700, 560, 330, 15);
      nuage(c, 395, 345, 1.1);
      nuage(c, 1010, 330, 1.25);
      rond(c, 330, 640, 330, '#8fd068', 150);
      rond(c, 1090, 650, 380, '#7cc45c', 170);
      degrade(c, SOL, H, '#a5dc78', '#8fd068', '#7cc45c');
      semer(3, 330, (x, y, t, i) => {
        c.fillStyle = '#62a946';
        c.fillRect(x - t, y, 2 * t, 11 * t);
        for (let k = 0; k < 5; k++) rond(c, x + Math.cos(k * 1.26) * 5 * t, y + Math.sin(k * 1.26) * 4 * t, 3.6 * t, ['#ff8fc0', '#ffffff', '#ffd34d', '#b48cf2', '#ff7a7a'][i % 5]);
        rond(c, x, y, 2.8 * t, i % 5 === 2 ? '#ff9d3c' : '#ffe27a');
      });
    },
  },
  {
    id: 'foret', nom: 'Forêt',
    peindre(c) {
      degrade(c, 0, SOL + 10, '#8ecbe0', '#cfe9dc', '#fdf0c8');
      const r = des(8), feuillage = ['#f0a04b', '#ffc94f', '#d9603a', '#c0d070', '#f7ad52'];
      // Trois rangées d'arbres, de plus en plus proches
      for (const [y, t, n, voile] of [[545, 0.7, 17, 0.5], [566, 1, 11, 0.22], [600, 1.5, 6, 0]]) {
        for (let i = 0; i < n; i++) {
          const x = (i + 0.5 + r(-0.25, 0.25)) * (L / n);
          if (t > 1.2 && x > 480 && x < 920) continue; // la place du cheval
          c.fillStyle = '#8a5c3e';
          c.fillRect(x - 9 * t, y - 150 * t, 18 * t, 152 * t);
          const f = feuillage[(i * 3 + Math.round(t * 2)) % 5];
          for (const [dx, dy, q] of [[-42, -140, 44], [42, -136, 42], [0, -188, 54], [-24, -166, 46], [28, -170, 44]]) rond(c, x + dx * t, y + dy * t, q * t, f);
          for (const [dx, dy, q] of [[-18, -200, 22], [24, -182, 16], [-46, -152, 15]]) rond(c, x + dx * t, y + dy * t, q * t, 'rgb(255 240 190 / 0.4)');
        }
        c.fillStyle = `rgb(253 240 200 / ${voile})`;
        c.fillRect(0, 0, L, 560);
      }
      degrade(c, SOL + 4, H, '#c9c45c', '#a9bd58', '#8fae4c');
      semer(9, 210, (x, y, t, i) => {
        c.save();
        c.translate(x, y + 12);
        c.rotate(i * 1.7);
        rond(c, 0, 0, 7 * t, feuillage[i % 5], 3.4 * t);
        c.restore();
      });
      for (const [x, y, t] of [[548, 640, 1.5], [598, 662, 0.95], [880, 636, 1.1], [330, 780, 2], [1090, 820, 2.1]]) {
        trace(c, `M${x - 11 * t} ${y} Q${x - 5 * t} ${y - 24 * t} ${x - 8 * t} ${y - 36 * t} H${x + 8 * t} Q${x + 5 * t} ${y - 24 * t} ${x + 11 * t} ${y} Z`, '#fff3e0');
        trace(c, `M${x - 34 * t} ${y - 32 * t} C${x - 30 * t} ${y - 78 * t} ${x + 30 * t} ${y - 78 * t} ${x + 34 * t} ${y - 32 * t} Q${x} ${y - 22 * t} ${x - 34 * t} ${y - 32 * t} Z`, '#e2453f');
        for (const [dx, dy, q] of [[-15, -44, 5], [3, -56, 6], [18, -42, 4.5]]) rond(c, x + dx * t, y + dy * t, q * t, '#fff8ea');
      }
    },
  },
  {
    id: 'plage', nom: 'Plage',
    peindre(c) {
      degrade(c, 0, 470, '#3fa9ea', '#8ad6fa', '#e6f8ff');
      rond(c, 990, 345, 42, '#ffe27a');
      rond(c, 990, 345, 32, '#fff3b8');
      nuage(c, 560, 325, 0.9);
      nuage(c, 830, 380, 0.7);
      degrade(c, 470, 580, '#2f9fd8', '#5cc8ea', '#a6ecf2');
      for (const [x, y, w] of [[380, 492, 60], [620, 505, 90], [900, 490, 70], [1040, 515, 80], [480, 530, 110], [800, 535, 120]]) rond(c, x, y, w, 'rgb(255 255 255 / 0.55)', 2.4);
      trace(c, 'M860 478 L924 478 L910 494 L874 494 Z', '#e2453f');
      trace(c, 'M890 474 L890 408 L926 470 Z', '#ffffff');
      trace(c, 'M884 474 L884 420 L856 470 Z', '#ffd34d');
      c.fillStyle = '#f7e2ad';
      c.beginPath();
      c.moveTo(0, 575);
      for (let x = 0; x <= L; x += 20) c.lineTo(x, 572 + Math.sin(x / 60) * 7);
      c.lineTo(L, H);
      c.lineTo(0, H);
      c.fill();
      for (const [px, s] of [[395, 1], [1075, -1]] as const) {
        trace(c, `M${px - 12} 600 Q${px + s * 6} 480 ${px + s * 52} 392 L${px + s * 64} 398 Q${px + s * 22} 490 ${px + 14} 602 Z`, '#a8764a');
        for (let k = 0; k < 7; k++) {
          const a = -0.5 + k * 0.72, x = px + s * 58, y = 392, bx = x + Math.cos(a) * 88, by = y + Math.sin(a) * 46 + 14;
          trace(c, `M${x} ${y} Q${(x + bx) / 2} ${(y + by) / 2 - 34} ${bx} ${by} Q${(x + bx) / 2} ${(y + by) / 2 - 8} ${x} ${y} Z`, k % 2 ? '#4fae5c' : '#3f9850');
        }
        for (const d of [-7, 7]) rond(c, px + s * 58 + d, 402, 8, '#7a4f35');
      }
      semer(5, 60, (x, y, t, i) => {
        if (i % 3 === 0) etoile(c, x, y + 30, 8 * t, ['#ff9d6b', '#ff8fb0'][i % 2]);
        else rond(c, x, y + 30, 5 * t, ['#fff6e4', '#ffc9b5', '#e9d09a'][i % 3], 3.4 * t);
      });
    },
  },
  {
    id: 'neige', nom: 'Montagne enneigée',
    peindre(c) {
      degrade(c, 0, SOL + 10, '#7fb6ea', '#bfe0f7', '#f1f9ff');
      for (const [x, y, w, f] of [[470, 330, 210, '#8fa6cf'], [930, 315, 230, '#8398c6'], [700, 380, 180, '#a4b8dc'], [1180, 370, 190, '#a4b8dc'], [250, 385, 170, '#a4b8dc']] as const) {
        trace(c, `M${x - w} 560 L${x} ${y} L${x + w} 560 Z`, f);
        const e = w * 0.34, k = (560 - y) * 0.34;
        trace(c, `M${x - e} ${y + k} L${x} ${y} L${x + e} ${y + k} L${x + e * 0.45} ${y + k * 0.78} L${x + e * 0.1} ${y + k * 1.18} L${x - e * 0.4} ${y + k * 0.8} Z`, '#ffffff');
      }
      degrade(c, SOL - 12, H, '#ffffff', '#eef6fd', '#d9e9f7');
      for (const [x, y, t] of [[330, 560, 1.1], [400, 575, 0.9], [1010, 560, 1], [1085, 578, 1.25], [560, 548, 0.6], [860, 548, 0.65]]) sapin(c, x, y, t);
      rond(c, 470, 578, 27, '#ffffff');
      rond(c, 470, 540, 20, '#ffffff');
      rond(c, 470, 511, 14, '#ffffff');
      c.strokeStyle = '#cfe0f0';
      c.lineWidth = 2;
      for (const [y, r] of [[578, 27], [540, 20], [511, 14]]) {
        c.beginPath();
        c.arc(470, y, r, 0, 7);
        c.stroke();
      }
      for (const x of [465, 476]) rond(c, x, 508, 2, '#2a1a18');
      trace(c, 'M470 512 L490 516 L470 517 Z', '#ff9330');
      c.fillStyle = '#e2453f';
      c.fillRect(456, 521, 28, 6);
      c.fillStyle = '#3d4a78';
      c.fillRect(458, 494, 24, 5);
      c.fillRect(462, 478, 16, 17);
      const r = des(8);
      for (let i = 0; i < 190; i++) rond(c, r(0, L), r(180, 1000), r(2, 5.5), 'rgb(255 255 255 / 0.92)');
    },
  },
  {
    id: 'chateau', nom: 'Château',
    peindre(c) {
      degrade(c, 0, SOL, '#b89cf0', '#ffb8d9', '#ffe9d2');
      nuage(c, 400, 345, 1.1, '#fff3fa');
      nuage(c, 720, 312, 0.7, '#fff3fa');
      rond(c, 960, 700, 420, '#a8d98a', 190);
      rond(c, 330, 690, 380, '#bfe6a0', 160);
      const tour = (x: number, y: number, w: number, h: number, toit: string) => {
        c.fillStyle = '#fff1f6';
        c.fillRect(x - w / 2, y - h, w, h);
        c.fillStyle = 'rgb(200 150 200 / 0.28)';
        c.fillRect(x + w * 0.14, y - h, w * 0.36, h);
        trace(c, `M${x - w * 0.72} ${y - h + 1} L${x} ${y - h - w * 1.5} L${x + w * 0.72} ${y - h + 1} Z`, toit);
        c.fillStyle = '#ffd34d';
        c.fillRect(x - 1.2, y - h - w * 1.5 - 14, 2.4, 16);
        trace(c, `M${x} ${y - h - w * 1.5 - 14} L${x + 15} ${y - h - w * 1.5 - 8} L${x} ${y - h - w * 1.5 - 3} Z`, '#ff7a9e');
        trace(c, `M${x - 5} ${y - h * 0.62} V${y - h * 0.62 - 12} Q${x} ${y - h * 0.62 - 21} ${x + 5} ${y - h * 0.62 - 12} V${y - h * 0.62} Z`, '#8f7bd0');
      };
      tour(965, 540, 32, 112, '#8f7bf0');
      tour(1075, 540, 32, 118, '#8f7bf0');
      c.fillStyle = '#ffe3ee';
      c.fillRect(965, 470, 112, 76);
      for (let x = 968; x < 1076; x += 18) c.fillRect(x, 460, 11, 12);
      tour(1020, 520, 40, 118, '#ff8fb8');
      trace(c, 'M1005 546 V512 Q1020 488 1035 512 V546 Z', '#a5673f');
      degrade(c, SOL, H, '#c4e8a4', '#aedd8c', '#98cf78');
      trace(c, `M1008 540 L1034 540 C1010 620 900 700 960 ${H} L560 ${H} C640 760 960 640 1008 540 Z`, '#ffe6bd');
      semer(12, 90, (x, y, t, i) => rond(c, x, y, 4 * t, ['#ffffff', '#ffb3d1', '#e3ccff'][i % 3], 3 * t));
      const r = des(4);
      for (let i = 0; i < 26; i++) etoile(c, r(300, 1100), r(275, 430), r(3, 7), 'rgb(255 255 255 / 0.9)');
    },
  },
  {
    id: 'nuit', nom: 'Nuit étoilée',
    peindre(c) {
      degrade(c, 0, SOL, '#141b4d', '#2c3f8f', '#7d7cc9');
      const r = des(6);
      for (let i = 0; i < 260; i++) rond(c, r(0, L), r(60, 510), r(0.8, 2.6), 'rgb(255 250 220 / 0.9)');
      for (const [x, y, t] of [[430, 330, 11], [560, 385, 7], [880, 320, 9], [1060, 420, 8], [360, 430, 7], [760, 300, 7]]) etoile(c, x, y, t, '#ffe27a');
      rond(c, 985, 350, 44, '#fff6cf');
      rond(c, 968, 340, 38, '#27377f');
      c.strokeStyle = 'rgb(255 250 220 / 0.75)';
      c.lineWidth = 4;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(500, 300);
      c.lineTo(570, 336);
      c.stroke();
      etoile(c, 574, 339, 12, '#fff6cf');
      rond(c, 380, 660, 380, '#2b4a6b', 160);
      rond(c, 1060, 670, 420, '#24405f', 170);
      degrade(c, SOL + 2, H, '#35597a', '#2d4d6c', '#263f5c');
      semer(21, 130, (x, y, t, i) => {
        rond(c, x, y, 9 * t, 'rgb(255 236 130 / 0.18)');
        rond(c, x, y, 2.6 * t, i % 4 ? '#ffe98a' : '#bff5c0');
      });
    },
  },
  {
    id: 'nuages', nom: 'Au-dessus des nuages',
    peindre(c) {
      degrade(c, 0, SOL + 20, '#6cc4f7', '#b5e4fc', '#ffe9f4');
      arc(c, 700, 600, 360, 17);
      const r = des(15);
      for (let i = 0; i < 22; i++) etoile(c, r(300, 1100), r(280, 440), r(3, 8), i % 2 ? '#fff6cf' : '#ffffff');
      degrade(c, SOL - 6, H, '#ffeef7', '#ffffff', '#e9f3fd');
      for (let k = 0; k < 6; k++) for (let i = 0; i < 16; i++) nuage(c, i * 95 + (k % 2) * 46 + r(-14, 14), SOL + 6 + k * k * 21 + r(-6, 6), 0.85 + k * 0.28, ['#ffffff', '#fdf0f8', '#eef6ff'][(i + k) % 3]);
    },
  },
];

/** Petite image d'une toile, pour son bouton. */
export const vignette = (t: Toile) => peindreVignette(t.id, 176).toDataURL('image/jpeg', 0.85);

/** Le plus joli coin d'une toile, en carré. */
export function peindreVignette(id: string, cote: number) {
  const t = TOILES.find((x) => x.id === id)!, k = document.createElement('canvas');
  k.width = k.height = cote;
  const c = k.getContext('2d')!;
  c.scale(cote / 440, cote / 440);
  c.translate(t.id === 'chateau' || t.id === 'nuit' ? -720 : t.id === 'neige' || t.id === 'plage' ? -310 : -480, -262);
  t.peindre(c);
  return k;
}

export interface StudioPhoto extends Decor { tendre(id: string): void }

export function construireStudio(scene: THREE.Scene): StudioPhoto {
  const groupe = new THREE.Group();
  const image = document.createElement('canvas');
  image.width = 2048;
  image.height = 1828;
  const texture = new THREE.CanvasTexture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  // Profil de la toile : le sol, un arrondi, puis le mur
  const N = 40, R = 0.8, PLAT = 5.8, g = new THREE.PlaneGeometry(14, 12.5, 1, N), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const s = p.getY(i) + 6.25, a = Math.min(Math.PI / 2, Math.max(0, (s - PLAT) / R));
    const mur = Math.max(0, s - PLAT - (R * Math.PI) / 2);
    p.setXYZ(i, p.getX(i), R - R * Math.cos(a) + mur, s < PLAT ? 4 - s : -1.8 - R * Math.sin(a));
  }
  g.computeVertexNormals();
  const toile = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: texture, fog: false }));
  groupe.add(toile);
  const ombre = new THREE.Mesh(new THREE.PlaneGeometry(8, 5).rotateX(-Math.PI / 2).translate(0, 0.004, 1), new THREE.ShadowMaterial({ opacity: 0.26, color: '#2b1c4a' }));
  ombre.receiveShadow = true;
  groupe.add(ombre);

  groupe.add(new THREE.HemisphereLight('#ffffff', '#e8d3c0', 2.2));
  const soleil = new THREE.DirectionalLight('#fff3e0', 2.2);
  soleil.position.set(2.6, 5.8, 5.2);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(1024, 1024);
  Object.assign(soleil.shadow.camera, { left: -2.4, right: 2.4, top: 2.6, bottom: -2.2, near: 1, far: 14 });
  soleil.shadow.bias = -0.0006;
  soleil.shadow.normalBias = 0.022;
  soleil.shadow.radius = 4;
  groupe.add(soleil);
  groupe.visible = false;
  scene.add(groupe);
  let actuelle = '';
  const fond = new THREE.Color('#d9ecf7');

  return {
    groupe,
    soleil,
    // Le plateau est vide : seul le cheval tourne, la toile reste en face
    plateau: new THREE.Object3D(),
    fond,
    brume: new THREE.Fog('#d9ecf7', 40, 80),
    angles: [-Infinity, Infinity],
    hauteurs: [0.04, 0.2],
    avancer: () => {},
    densite: () => {},
    tendre(id) {
      if (id === actuelle) return;
      actuelle = id;
      const c = image.getContext('2d')!;
      c.setTransform(2048 / L, 0, 0, 1828 / H, 0, 0);
      (TOILES.find((t) => t.id === id) ?? TOILES[0]).peindre(c);
      // Sur un écran étroit, on voit plus bas que la toile : même couleur que le sol
      const [r, v, b] = c.getImageData(1024, 1826, 1, 1).data;
      fond.setRGB(r / 255, v / 255, b / 255, THREE.SRGBColorSpace);
      texture.needsUpdate = true;
    },
  };
}
