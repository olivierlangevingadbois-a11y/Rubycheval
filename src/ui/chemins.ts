// « Où veux-tu aller ? » : une grande image par lieu de balade. Les chemins encore fermés
// montrent un cœur qui se remplit avec l'amitié.

import type { Lieu } from '../data/lieux';
import { COEUR, ETOILE } from './dessins';

const $ = (id: string) => document.getElementById(id)!;

export interface Chemin extends Lieu { image: string; ouvert: boolean; nouveau: boolean; plein: number }

export const cheminsOuverts = () => $('ui').hasAttribute('data-chemins');
export const fermerChemins = () => $('ui').removeAttribute('data-chemins');

export function montrerChemins(liste: Chemin[], choisir: (c: Chemin) => void) {
  $('chemins').replaceChildren(...liste.map((c) => {
    const b = document.createElement('button');
    b.className = c.ouvert ? '' : 'ferme';
    b.setAttribute('aria-label', c.ouvert ? c.nom : `${c.nom} : bientôt`);
    b.style.backgroundImage = `url(${c.image})`;
    if (!c.ouvert) b.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><clipPath id="chemin-${c.id}"><rect x="0" y="${92 - 78 * c.plein}" width="100" height="100"/></clipPath><path d="${COEUR}" fill="#fff8ea" stroke="#fff8ea" stroke-width="14" stroke-linejoin="round"/><path d="${COEUR}" fill="#f3d9cf"/><path d="${COEUR}" fill="#ff5f8a" clip-path="url(#chemin-${c.id})"/></svg>`;
    else if (c.nouveau) b.innerHTML = ETOILE;
    b.onclick = () => {
      if (!c.ouvert) b.animate([{ rotate: '0deg' }, { rotate: '-3deg' }, { rotate: '3deg' }, { rotate: '0deg' }], { duration: 300 });
      choisir(c);
    };
    return b;
  }));
  $('ui').toggleAttribute('data-chemins', true);
}
