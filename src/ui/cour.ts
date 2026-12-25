// Ce qui s'affiche sur les box : le nom de chaque cheval, celui qui arrive, et le cœur du prochain.

import * as THREE from 'three';
import type { Cour } from '../monde/cour';
import { COEUR, ETOILE } from './dessins';

const $ = (id: string) => document.getElementById(id)!;

export interface Box {
  nom: string;
  /** « prochain » : box encore vide, avec un cœur qui se remplit. */
  genre: 'cheval' | 'visiteur' | 'prochain';
  plein?: number;
  toucher(): void;
}

/** `bebe` : le poulain, debout devant le box de sa maman. */
export function montrerBoxes(liste: Box[], bebe: { nom: string; toucher(): void } | null) {
  $('boxes').replaceChildren(...liste.map(({ nom, genre, plein = 0, toucher }) => {
    const b = document.createElement('button'), porte = document.createElement('span');
    b.className = genre;
    b.setAttribute('aria-label', genre === 'cheval' ? `Aller voir ${nom}` : genre === 'visiteur' ? 'Accueillir un nouveau cheval' : 'Un cheval viendra ici bientôt');
    if (genre === 'cheval') porte.textContent = nom;
    else if (genre === 'visiteur') porte.innerHTML = ETOILE;
    else porte.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><clipPath id="prochain"><rect x="0" y="${92 - 78 * plein}" width="100" height="100"/></clipPath><path d="${COEUR}" fill="#fff8ea" stroke="#fff8ea" stroke-width="14" stroke-linejoin="round"/><path d="${COEUR}" fill="#f3d9cf"/><path d="${COEUR}" fill="#ff5f8a" clip-path="url(#prochain)"/></svg>`;
    b.append(porte);
    b.onclick = toucher;
    return b;
  }));
  if (!bebe) return;
  const b = document.createElement('button');
  b.className = 'bebe';
  b.setAttribute('aria-label', `Aller voir ${bebe.nom || 'le poulain'}`);
  if (bebe.nom) b.append(Object.assign(document.createElement('span'), { textContent: bebe.nom }));
  b.onclick = bebe.toucher;
  $('boxes').append(b);
}

const p = new THREE.Vector3();
/** Garde chaque bouton sur son box, quelle que soit la taille de l'écran. */
export function placerBoxes(cour: Cour, camera: THREE.Camera) {
  const ecran = (v: THREE.Vector3) => (p.copy(v).project(camera), [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight]);
  const bebe = $('boxes').querySelector('.bebe');
  [...$('boxes').children].forEach((b, i) => {
    if (b.className === 'bebe') {
      const { pieds, tete, demi } = cour.bebe(), [x, y] = ecran(pieds), [, h] = ecran(tete), [x2] = ecran(pieds.clone().setX(pieds.x + demi));
      return void Object.assign((b as HTMLElement).style, { left: `${2 * x - x2}px`, width: `${(x2 - x) * 2}px`, top: `${h}px`, height: `${y - h}px`, fontSize: `${Math.min(30, (x2 - x) * 0.34, ((x2 - x) * 3) / (b.textContent?.length || 1))}px` });
    }
    const { porte, haut, demi } = cour.reperes(i), [x, y] = ecran(porte), [, h] = ecran(haut), [x2] = ecran(porte.clone().setX(porte.x + demi)), large = (x2 - x) * 2;
    Object.assign((b as HTMLElement).style, { left: `${x - large / 2}px`, width: `${large}px`, top: `${h}px`, height: `${(y - h) * 1.42}px`, fontSize: `${Math.min(38, large * 0.17, (large * 1.5) / (b.textContent?.length || 1))}px` });
    // Les plaques voisines du poulain se poussent un peu, pour ne pas cacher sa tête
    const dx = bebe ? (cour.bebe().pieds.x - porte.x) / (demi * 2) : 1, serre = Math.abs(dx) < 0.6;
    Object.assign(((b as HTMLElement).firstElementChild as HTMLElement).style, { top: `${y - h}px`, left: serre ? `${50 - 18 * dx}%` : '', maxWidth: serre ? '78%' : '' });
  });
}
