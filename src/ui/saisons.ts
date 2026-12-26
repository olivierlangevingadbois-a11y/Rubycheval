// Les images de « Comment veux-tu décorer l'écurie ? » : le grand objet de chaque fête, photographié
// sur une carte de couleur.

import type { IdDecor } from '../model/saison';
import { Decoration } from '../monde/fetes';
import type { Studio } from '../studio';

const L = 361, H = 440;
const GRANGE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${H}"><linearGradient id="c" x2="0" y2="1"><stop stop-color="#7cc6f3"/><stop offset="1" stop-color="#e3f5fc"/></linearGradient><path d="M0 0H${L}V${H}H0Z" fill="url(#c)"/><path d="M0 330 Q180 280 ${L} 330 V${H} H0Z" fill="#a5d983"/><g transform="translate(60 105) scale(2.4)"><path d="M18 44V88H82V44L50 20Z" fill="#d8504c"/><path d="M8 48 50 14 92 48" fill="none" stroke="#5b3524" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M36 88V56H64V88ZM36 56 64 88M64 56 36 88" fill="#a33b38" stroke="#fff8ea" stroke-width="5" stroke-linejoin="round"/></g></svg>`;

/** Le haut et le bas de la carte, ce qui tombe du ciel, l'angle de la photo, sa taille et sa hauteur. */
const CARTES = {
  noel: { ciel: ['#4f86cf', '#cfe4fa'], sol: '#ffffff', grains: ['#ffffff'], tour: [0.05, -0.3, 0], cote: 440, y: 8 },
  halloween: { ciel: ['#5b3f99', '#ffb46e'], sol: '#c98a3c', grains: ['#ffd34d', '#ff9a35'], tour: [0.1, 0, 0], cote: 350, y: 72 },
  paques: { ciel: ['#8fd3f7', '#ffeaf4'], sol: '#9ade74', grains: ['#ffb3d1', '#ffffff', '#ffe27a'], tour: [0.28, 0, 0], cote: 380, y: 102 },
} as const;

export function imageDecor(id: IdDecor, decouper: Studio['decouper']) {
  if (id === 'aucun') return `data:image/svg+xml;base64,${btoa(GRANGE)}`;
  const { ciel, sol, grains, tour, cote, y } = CARTES[id], k = document.createElement('canvas'), c = k.getContext('2d')!;
  k.width = L;
  k.height = H;
  const g = c.createLinearGradient(0, 0, 0, H * 0.8);
  g.addColorStop(0, ciel[0]);
  g.addColorStop(1, ciel[1]);
  c.fillStyle = g;
  c.fillRect(0, 0, L, H);
  const rond = (x: number, y: number, r: number, f: string) => {
    c.fillStyle = f;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  };
  for (let i = 0; i < 26; i++) rond((i * 137) % L, (i * 89) % (H * 0.7), 3 + (i % 3) * 1.6, grains[i % grains.length]);
  rond(L / 2, H + 420, 540, sol);
  const d = new Decoration(id), image = decouper(d.grand(), [...tour]);
  c.drawImage(image, (L - cote) / 2, y, cote, cote);
  d.liberer();
  return k.toDataURL('image/jpeg', 0.88);
}
