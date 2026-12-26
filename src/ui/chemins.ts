// De grandes images à toucher : « Où veux-tu aller ? » et « Comment décorer l'écurie ? ».
// Les chemins encore fermés montrent un cœur qui se remplit avec l'amitié.

import { COEUR, ETOILE } from './dessins';

const $ = (id: string) => document.getElementById(id)!;

export interface Chemin { id: string; nom: string; image: string; ouvert: boolean; nouveau?: boolean; plein?: number; choisi?: boolean }

export const cheminsOuverts = () => $('ui').hasAttribute('data-chemins');
export const fermerChemins = () => $('ui').removeAttribute('data-chemins');

export function montrerChemins<T extends Chemin>(titre: string, liste: T[], choisir: (c: T) => void) {
  $('chemins').setAttribute('aria-label', titre);
  $('chemins').onclick = (e) => { if (e.target === $('chemins')) fermerChemins(); }; // toucher à côté referme
  $('chemins').replaceChildren(...liste.map((c) => {
    const b = document.createElement('button');
    b.className = c.choisi ? 'choisi' : c.ouvert ? '' : 'ferme';
    b.setAttribute('aria-label', c.ouvert ? c.nom : `${c.nom} : bientôt`);
    b.style.backgroundImage = `url(${c.image})`;
    if (!c.ouvert) b.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><clipPath id="chemin-${c.id}"><rect x="0" y="${92 - 78 * (c.plein ?? 0)}" width="100" height="100"/></clipPath><path d="${COEUR}" fill="#fff8ea" stroke="#fff8ea" stroke-width="14" stroke-linejoin="round"/><path d="${COEUR}" fill="#f3d9cf"/><path d="${COEUR}" fill="#ff5f8a" clip-path="url(#chemin-${c.id})"/></svg>`;
    else if (c.nouveau) b.innerHTML = ETOILE;
    b.onclick = () => {
      if (!c.ouvert) b.animate([{ rotate: '0deg' }, { rotate: '-3deg' }, { rotate: '3deg' }, { rotate: '0deg' }], { duration: 300 });
      choisir(c);
    };
    return b;
  }));
  $('ui').toggleAttribute('data-chemins', true);
}
