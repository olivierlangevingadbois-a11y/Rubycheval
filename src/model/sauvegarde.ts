// Sauvegarde du jeu dans la tablette. Une sauvegarde abîmée ne bloque jamais le jeu.

import { accessoire, basculer, TEINTES } from '../data/accessoires';
import { LONGUEUR_NOM } from '../data/noms';
import { basculerMarque, CRINIERES, MARQUES, ROBES, type Apparence } from '../data/robes';

export const VERSION = 1;
const CLE = 'rubycheval';

export interface ChevalSauve extends Apparence {
  id: string;
  /** Vide tant que Ruby ne l'a pas choisi. */
  nom: string;
  /** Ne fait que monter. */
  amitie: number;
}

export interface Partie {
  version: number;
  chevaux: ChevalSauve[];
  /** Le cheval dont Ruby s'occupe en ce moment. */
  actif: string;
}

export const nouvellePartie = (): Partie => ({
  version: VERSION,
  chevaux: [{ id: 'cheval-1', nom: '', silhouette: 'cheval', robe: 'alezan', criniere: 'dore', marques: [], accessoires: [], teinte: 'rose', amitie: 0 }],
  actif: 'cheval-1',
});

const mots = (x: unknown) => (Array.isArray(x) ? x.filter((m) => typeof m === 'string') : []);

function lireCheval(x: unknown): ChevalSauve | null {
  const c = x as Partial<ChevalSauve> | null;
  if (!c || typeof c !== 'object' || typeof c.id !== 'string') return null;
  return {
    ...c, // garde les champs qu'une version plus récente aurait ajoutés
    id: c.id,
    silhouette: c.silhouette === 'poney' ? 'poney' : 'cheval',
    robe: ROBES.some((r) => r.id === c.robe) ? c.robe! : ROBES[0].id,
    criniere: CRINIERES.some((r) => r.id === c.criniere) ? c.criniere! : 'dore',
    nom: typeof c.nom === 'string' ? c.nom.trim().slice(0, LONGUEUR_NOM) : '',
    // Remis un par un : deux accessoires ne peuvent pas prendre la même place
    marques: [...new Set(mots(c.marques))].filter((m) => MARQUES.some((x) => x.id === m)).reduce<string[]>(basculerMarque, []),
    accessoires: [...new Set(mots(c.accessoires))].filter(accessoire).reduce<string[]>(basculer, []),
    teinte: TEINTES.some((t) => t.id === c.teinte) ? c.teinte! : 'rose',
    amitie: Number.isFinite(c.amitie) ? Math.max(0, c.amitie!) : 0,
  };
}

export function lirePartie(texte: string | null): Partie {
  try {
    const p = JSON.parse(texte ?? '') as Partial<Partie>;
    // Les futures versions ajouteront ici leurs migrations (p.version < 2, etc.)
    const chevaux = (Array.isArray(p.chevaux) ? p.chevaux : []).map(lireCheval).filter((c) => c !== null);
    if (!chevaux.length) return nouvellePartie();
    return {
      ...p,
      version: Math.max(VERSION, Number(p.version) || 0),
      chevaux,
      actif: chevaux.some((c) => c.id === p.actif) ? p.actif! : chevaux[0].id,
    };
  } catch {
    return nouvellePartie();
  }
}

export function charger(): Partie {
  try {
    return lirePartie(localStorage.getItem(CLE));
  } catch {
    return nouvellePartie(); // stockage bloqué (aperçu)
  }
}

export function sauver(p: Partie) {
  try {
    localStorage.setItem(CLE, JSON.stringify(p));
  } catch {
    // Pas de stockage : le jeu continue sans sauvegarder
  }
}
