// Le poulain : un seul bébé, qui naît la nuit quand l'écurie est pleine d'amitié. Il attend
// aussi longtemps qu'il faut, et reste toujours près de sa maman.

import { robe, type Apparence } from '../data/robes';
import { amitieTotale } from './ecurie';
import type { ChevalSauve, Partie, Poulain } from './sauvegarde';

/** Points d'amitié de tous les chevaux ensemble. Entre deux autres surprises. */
export const SEUIL_POULAIN = 30;

/** Un bébé va-t-il naître à la prochaine nuit ? */
export const attendu = (p: Partie) => !p.poulain && amitieTotale(p) >= SEUIL_POULAIN;

/** Le bébé ressemble à sa maman. Ruby pourra tout changer. */
export function naitre(p: Partie, maman: ChevalSauve): Poulain {
  return (p.poulain = {
    id: 'poulain', nom: '', silhouette: 'poulain', robe: maman.robe, criniere: robe(maman.robe).criniere, marques: ['etoile'],
    accessoires: [], teinte: maman.teinte, amitie: 0, maman: maman.id,
  });
}

/** Le poulain de ce cheval, s'il en a un. */
export const bebeDe = (p: Partie, c: ChevalSauve) => (p.poulain?.maman === c.id ? p.poulain : null);
export const mamanDe = (p: Partie, b: Poulain) => p.chevaux.find((c) => c.id === b.maman)!;

/** Comment le dessiner : à la taille de sa maman, avec une corne ou des ailes si elle en porte. */
export function lookBebe(p: Partie, b: Poulain): Apparence {
  const m = mamanDe(p, b);
  return { ...b, taille: m.silhouette === 'poney' ? 0.84 : 1, teinte: m.teinte, accessoires: m.accessoires.filter((x) => x === 'corne' || x === 'ailes') };
}
