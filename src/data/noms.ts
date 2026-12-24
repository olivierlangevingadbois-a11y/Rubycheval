// Des noms qui se reconnaissent à leur dessin : pas besoin de savoir lire.

import type { CodePhrase } from './phrases';

export const LONGUEUR_NOM = 14;

export interface Nom {
  nom: string;
  voix: CodePhrase;
  /** Contenu d'un SVG de 100 × 100. */
  dessin: string;
}

const rayons = (n: number, f: (angle: number) => string) => Array.from({ length: n }, (_, i) => f((i * 360) / n)).join('');

export const NOMS: Nom[] = [
  { nom: 'Étoile', voix: 'nom-01', dessin: '<path d="M50 10 L61 38 L91 40 L68 59 L76 88 L50 72 L24 88 L32 59 L9 40 L39 38 Z" fill="#ffd34d" stroke="#f0b429" stroke-width="5" stroke-linejoin="round"/>' },
  { nom: 'Soleil', voix: 'nom-02', dessin: `${rayons(8, (a) => `<path d="M50 6 L57 24 L43 24 Z" fill="#fba352" stroke="#fba352" stroke-width="4" stroke-linejoin="round" transform="rotate(${a} 50 50)"/>`)}<circle cx="50" cy="50" r="22" fill="#ffd34d"/>` },
  { nom: 'Lune', voix: 'nom-03', dessin: '<path d="M62 12 A40 40 0 1 0 88 66 A32 32 0 0 1 62 12 Z" fill="#8f9be8"/><circle cx="74" cy="30" r="4" fill="#ffd34d"/><circle cx="86" cy="44" r="3" fill="#ffd34d"/>' },
  { nom: 'Nuage', voix: 'nom-04', dessin: '<path d="M26 74 A17 17 0 0 1 26 41 A24 24 0 0 1 70 36 A19 19 0 0 1 76 74 Z" fill="#8fd0f5" stroke="#5fb0ee" stroke-width="4"/>' },
  { nom: 'Flocon', voix: 'nom-05', dessin: `<g stroke="#5fb0ee" stroke-width="7" stroke-linecap="round" fill="none">${rayons(6, (a) => `<path d="M50 50 L50 12 M39 18 L50 29 L61 18" transform="rotate(${a} 50 50)"/>`)}</g>` },
  { nom: 'Éclair', voix: 'nom-06', dessin: '<path d="M58 6 L22 56 L45 56 L38 94 L78 40 L54 40 Z" fill="#ffd34d" stroke="#fba352" stroke-width="5" stroke-linejoin="round"/>' },
  { nom: 'Biscuit', voix: 'nom-07', dessin: `<circle cx="50" cy="50" r="38" fill="#d99a55"/><circle cx="50" cy="50" r="38" fill="none" stroke="#b9743a" stroke-width="5"/>${[[36, 36], [60, 30], [68, 54], [46, 56], [32, 62], [56, 74]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#6b3d24"/>`).join('')}` },
  { nom: 'Fraise', voix: 'nom-08', dessin: `<path d="M50 92 C22 78 10 50 20 34 C30 24 70 24 80 34 C90 50 78 78 50 92 Z" fill="#e2453f"/><path d="M50 34 C40 40 30 36 24 28 C34 28 40 24 44 16 L56 16 C60 24 66 28 76 28 C70 36 60 40 50 34 Z" fill="#4fb06a"/>${[[36, 48], [50, 52], [64, 48], [42, 65], [58, 65], [50, 78]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#ffe08a"/>`).join('')}` },
];
