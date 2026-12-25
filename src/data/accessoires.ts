// Ce que le cheval peut porter. Tout est disponible dès le début : rien à débloquer.

import type { CodePhrase } from './phrases';

/** Deux accessoires de la même place se remplacent ; les autres se combinent. */
export type Place = 'corne' | 'ailes' | 'chapeau' | 'lunettes' | 'licol' | 'crins' | 'tresses' | 'dos';
/** Les rayons de la sellerie. */
export type Rayon = 'magie' | 'tete' | 'crins' | 'dos';

export interface Accessoire {
  id: string;
  nom: string;
  place: Place;
  rayon: Rayon;
  voix: CodePhrase;
  /** Prend la couleur choisie par Ruby. */
  teinte?: boolean;
}

export const ACCESSOIRES = [
  { id: 'corne', nom: 'Corne de licorne', place: 'corne', rayon: 'magie', voix: 'sel-04' },
  { id: 'ailes', nom: 'Ailes', place: 'ailes', rayon: 'magie', voix: 'sel-05' },
  { id: 'bonnet', nom: 'Bonnet', place: 'chapeau', rayon: 'tete', voix: 'sel-03', teinte: true },
  { id: 'couronne', nom: 'Couronne de fleurs', place: 'chapeau', rayon: 'tete', voix: 'sel-03' },
  { id: 'lunettes', nom: 'Lunettes de soleil', place: 'lunettes', rayon: 'tete', voix: 'sel-03', teinte: true },
  { id: 'licol', nom: 'Licol', place: 'licol', rayon: 'tete', voix: 'sel-03', teinte: true },
  { id: 'rubans', nom: 'Rubans', place: 'crins', rayon: 'crins', voix: 'sel-07', teinte: true },
  { id: 'fleurs', nom: 'Fleurs', place: 'crins', rayon: 'crins', voix: 'sel-03' },
  { id: 'tresses', nom: 'Tresses', place: 'tresses', rayon: 'crins', voix: 'soi-15', teinte: true },
  { id: 'selle', nom: 'Selle', place: 'dos', rayon: 'dos', voix: 'sel-06', teinte: true },
  { id: 'tapis', nom: 'Tapis arc-en-ciel', place: 'dos', rayon: 'dos', voix: 'sel-03' },
  { id: 'couverture', nom: 'Couverture étoilée', place: 'dos', rayon: 'dos', voix: 'sel-03', teinte: true },
] as const satisfies Accessoire[];

export type IdAccessoire = (typeof ACCESSOIRES)[number]['id'];
export const accessoire = (id: string): Accessoire | undefined => ACCESSOIRES.find((a) => a.id === id);

/** Met l'accessoire, ou l'enlève s'il est déjà porté. Renvoie la nouvelle tenue. */
export function basculer(tenue: string[], id: string): string[] {
  if (tenue.includes(id)) return tenue.filter((x) => x !== id);
  const place = accessoire(id)?.place;
  return [...tenue.filter((x) => accessoire(x)?.place !== place), id];
}

export interface Teinte {
  id: string;
  nom: string;
  couleur: string;
  voix: CodePhrase;
}

export const TEINTES: Teinte[] = [
  { id: 'rouge', nom: 'Rouge', couleur: '#e2453f', voix: 'col-09' },
  { id: 'rose', nom: 'Rose', couleur: '#f2668b', voix: 'col-05' },
  { id: 'violet', nom: 'Violet', couleur: '#9a6fdc', voix: 'col-06' },
  { id: 'bleu', nom: 'Bleu', couleur: '#3f97e0', voix: 'col-07' },
  { id: 'vert', nom: 'Vert', couleur: '#4fb06a', voix: 'col-10' },
  { id: 'dore', nom: 'Doré', couleur: '#f0b429', voix: 'col-04' },
];
export const teinte = (id: string) => TEINTES.find((t) => t.id === id) ?? TEINTES[1];
