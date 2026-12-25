// L'écurie : qui y habite, et quand un nouveau cheval arrive. Rien ne presse : il attend.

import type { Apparence } from '../data/robes';
import { niveau, progres } from './amitie';
import type { ChevalSauve, Partie } from './sauvegarde';

export const MAX_CHEVAUX = 6;

/** L'amitié de tous les chevaux ensemble. */
export const amitieTotale = (p: Partie) => p.chevaux.reduce((s, c) => s + c.amitie, 0);

/** Un cheval de plus à chaque palier : 8, 24, 48, 80 puis 120 points. */
const places = (p: Partie) => Math.min(MAX_CHEVAUX, 1 + niveau(amitieTotale(p)));

/** Un nouveau cheval attend-il que Ruby l'accueille ? */
export const visite = (p: Partie) => p.chevaux.length < places(p) && p.chevaux.every((c) => c.nom);

/** À quel point le prochain cheval est proche, de 0 à 1. Rien si l'écurie est pleine. */
export const prochain = (p: Partie) => (p.chevaux.length >= MAX_CHEVAUX ? null : visite(p) ? 1 : progres(amitieTotale(p)));

type Look = Pick<Apparence, 'silhouette' | 'robe' | 'criniere' | 'marques'>;
const VISITEURS: Look[] = [
  { silhouette: 'poney', robe: 'palomino', criniere: 'blanc', marques: ['balzanes'] },
  { silhouette: 'cheval', robe: 'noir', criniere: 'violet', marques: ['etoile'] },
  { silhouette: 'poney', robe: 'pie', criniere: 'brun', marques: [] },
  { silhouette: 'cheval', robe: 'gris', criniere: 'bleu', marques: [] },
  { silhouette: 'poney', robe: 'appaloosa', criniere: 'rose', marques: [] },
  { silhouette: 'cheval', robe: 'bai', criniere: 'noir', marques: ['liste', 'balzanes'] },
  { silhouette: 'poney', robe: 'alezan', criniere: 'arc-en-ciel', marques: ['liste'] },
];

/** Le cheval qui arrive : une robe que Ruby n'a pas encore. Elle pourra tout changer. */
export function visiteur(p: Partie): ChevalSauve {
  const n = p.chevaux.length;
  const look = VISITEURS.find((v) => !p.chevaux.some((c) => c.robe === v.robe)) ?? VISITEURS[n % VISITEURS.length];
  const numero = 1 + Math.max(...p.chevaux.map((c) => Number(c.id.split('-')[1]) || 0), n);
  return { ...look, marques: [...look.marques], id: `cheval-${numero}`, nom: '', accessoires: [], teinte: 'rose', amitie: 0 };
}
