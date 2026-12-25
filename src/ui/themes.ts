// Ce qu'on peut choisir : le look du cheval (dans le pré) et ses accessoires (à la sellerie).

import { dire } from '../audio/voix';
import { ACCESSOIRES, basculer, TEINTES, type IdAccessoire, type Rayon } from '../data/accessoires';
import { LONGUEUR_NOM, NOMS } from '../data/noms';
import { basculerMarque, CRINIERES, MARQUES, robe, ROBES, type Silhouette } from '../data/robes';
import type { Reaction } from '../cheval/animer';
import type { ChevalSauve } from '../model/sauvegarde';
import { ecrireNom, type Panneau, type Theme } from './panneau';

const tete = 'M22 88 C22 62 30 40 46 26 L48 10 L60 21 C74 28 86 48 90 62 C91 74 80 79 70 74 C62 68 56 66 52 66 C54 76 56 82 58 88 Z';
const oeil = '<circle cx="61" cy="42" r="5" fill="#2a1a18"/>';
const etoile = (x: number, y: number, t: number, c = '#ffd34d') =>
  `<path d="M0 -10 L3 -3 L10 -3 L4.5 1.5 L6.5 9 L0 4.5 L-6.5 9 L-4.5 1.5 L-10 -3 L-3 -3 Z" fill="${c}" transform="translate(${x} ${y}) scale(${t})"/>`;
const CRAYON = '<path d="M20 80 L26 58 L70 14 L88 32 L44 76 Z" fill="#fbdc5c" stroke="#5b3524" stroke-width="5" stroke-linejoin="round"/><path d="M20 80 L26 58 L44 76 Z" fill="#fbd3b3" stroke="#5b3524" stroke-width="5" stroke-linejoin="round"/><path d="M60 24 L78 42" stroke="#5b3524" stroke-width="5"/><path d="M70 14 L88 32 L80 40 L62 22 Z" fill="#f2668b"/>';

export interface Portraits {
  robes: Record<string, string>;
  silhouettes: Record<Silhouette, string>;
  marques: Record<string, string>;
}

/** Ce qui vient de changer sur le cheval. */
export type Changement = 'silhouette' | 'couleurs' | 'nom' | 'tenue' | 'teinte';

const POULAIN = `<g transform="translate(14 22) scale(.72)"><path d="${tete}" fill="#d98a52"/>${oeil}</g>`;
/** Le bouton pour passer de la maman à son poulain, et l'inverse. */
export const passage = (vers: 'bebe' | 'maman'): Theme => ({
  id: vers, nom: vers === 'bebe' ? 'Le poulain' : 'La maman', voix: vers === 'bebe' ? 'pou-03' : 'cre-03', angle: 0.95, pres: 0,
  dessin: `${vers === 'bebe' ? POULAIN : `<path d="${tete}" fill="#d98a52"/>${oeil}`}<path d="M80 34 C66 24 72 12 80 19 C88 12 94 24 80 34 Z" fill="#ff5f8a"/>`,
  options: () => [],
  choisir() {},
});

export function themesLook(ami: ChevalSauve, portraits: Portraits, change: (c: Changement) => void, panneau: Panneau): Theme[] {
  const bebe = ami.silhouette === 'poulain';
  const nommer = (nom: string) => {
    ami.nom = nom.slice(0, LONGUEUR_NOM);
    change('nom');
  };
  const themes: Theme[] = [
    {
      id: 'silhouette', nom: 'Poney ou cheval', voix: 'cre-02', angle: 1.1, pres: 0,
      dessin: `<g transform="translate(-6 40) scale(.56)"><path d="${tete}" fill="#e3b05a"/></g><g transform="translate(28 8) scale(.8)"><path d="${tete}" fill="#8a4f2b"/></g>`,
      options: () => (['poney', 'cheval'] as const).map((s) => ({ id: s, nom: s, fond: `url(${portraits.silhouettes[s]})`, choisi: ami.silhouette === s })),
      choisir(id) {
        if (ami.silhouette === id) return;
        ami.silhouette = id as Silhouette;
        change('silhouette');
      },
    },
    {
      id: 'robe', nom: 'Couleur du cheval', voix: bebe ? 'pou-03' : 'cre-03', angle: 0.95, pres: 0,
      dessin: `<path d="${tete}" fill="#c4692f"/>${oeil}`,
      options: () => ROBES.map((r) => ({ id: r.id, nom: r.nom, fond: `url(${portraits.robes[r.id]})`, choisi: ami.robe === r.id })),
      choisir(id) {
        const r = robe(id);
        if (ami.robe !== id) {
          ami.robe = id;
          // La crinière qui va avec arrive aussi, sauf si Ruby a choisi une couleur vive
          if (!['rose', 'violet', 'bleu', 'arc-en-ciel'].includes(ami.criniere)) ami.criniere = r.criniere;
          change('couleurs');
        }
        dire(r.voix);
      },
    },
    {
      id: 'criniere', nom: 'Couleur de la crinière', voix: 'cre-04', angle: 1.05, pres: 0,
      dessin: `<path d="${tete}" fill="#e9d6c0"/>${oeil}<path d="M50 12 C24 18 8 44 10 88 L30 88 C26 78 38 74 32 64 C42 62 38 52 38 48 C48 46 44 36 46 34 C54 32 54 24 50 12Z" fill="#f2668b"/>`,
      options: () => CRINIERES.map((c) => ({
        id: c.id,
        nom: c.nom,
        choisi: ami.criniere === c.id,
        fond: c.teintes.length > 1
          ? `linear-gradient(${c.teintes.map((t, i) => `${t} ${(i / c.teintes.length) * 100}% ${((i + 1) / c.teintes.length) * 100}%`)})`
          : `linear-gradient(${c.teintes[0]}, ${c.teintes[0]})`,
      })),
      choisir(id) {
        if (ami.criniere !== id) {
          ami.criniere = id;
          change('couleurs');
        }
        dire(CRINIERES.find((c) => c.id === id)!.voix);
      },
    },
    {
      id: 'marques', nom: 'Marques blanches', voix: 'cre-05', angle: 0.5, pres: 0,
      dessin: `<path d="${tete}" fill="#8a4f2b"/>${oeil}${etoile(70, 50, 1.3, '#fffaf2')}`,
      options: () => MARQUES.map((m) => ({ id: m.id, nom: m.nom, fond: `url(${portraits.marques[m.id]})`, choisi: ami.marques.includes(m.id) })),
      choisir(id) {
        ami.marques = basculerMarque(ami.marques, id);
        change('couleurs');
      },
    },
    {
      id: 'nom', nom: 'Son nom', voix: bebe ? 'pou-04' : 'cre-06', angle: 0.6, pres: 0.35,
      dessin: `<rect x="6" y="30" width="88" height="44" rx="12" fill="#c48652" stroke="#8a5432" stroke-width="6"/>${etoile(28, 52, 1.2)}<path d="M46 46 H80 M46 59 H70" stroke="#fff8ea" stroke-width="7" stroke-linecap="round"/><path d="M30 30 L50 12 L70 30" fill="none" stroke="#8a5432" stroke-width="5"/>`,
      options: () => [
        ...NOMS.map((n) => ({ id: n.nom, nom: n.nom, dessin: n.dessin, choisi: ami.nom === n.nom })),
        { id: '', nom: 'Écrire un nom', dessin: CRAYON, choisi: !!ami.nom && !NOMS.some((n) => n.nom === ami.nom) },
      ],
      choisir(id) {
        if (!id)
          return ecrireNom(NOMS.some((n) => n.nom === ami.nom) ? '' : ami.nom, (nom) => {
            nommer(nom);
            panneau.cocher();
          });
        nommer(id);
        dire(NOMS.find((n) => n.nom === id)!.voix);
      },
      pret: () => !!ami.nom,
    },
  ];
  return bebe ? themes.slice(1) : themes; // un poulain n'est ni un poney ni un grand cheval
}

const RAYONS: { id: Rayon; nom: string; dessin: string; angle: number; pres: number }[] = [
  { id: 'magie', nom: 'Licorne', angle: 0.8, pres: 0, dessin: `<path d="M50 6 L66 84 C62 92 38 92 34 84 Z" fill="#ffd97a"/><path d="M45 30 L57 40 M41 48 L61 60 M37 66 L64 79" stroke="#f0a83a" stroke-width="6" stroke-linecap="round"/>${etoile(20, 28, 1.3, '#c8a2f0')}${etoile(82, 52, 1.4, '#ff9ec4')}` },
  { id: 'tete', nom: 'Sur la tête', angle: 0.62, pres: 0.8, dessin: '<path d="M20 70 C22 38 40 14 62 16 C82 18 92 36 88 50 C80 38 74 38 72 44 C74 54 78 62 80 70 Z" fill="#e2453f"/><circle cx="87" cy="54" r="11" fill="#fff" stroke="#e8d8c8" stroke-width="3"/><rect x="10" y="66" width="80" height="22" rx="11" fill="#fff" stroke="#e8d8c8" stroke-width="3"/>' },
  { id: 'crins', nom: 'Dans la crinière', angle: 1.25, pres: 0.25, dessin: '<path d="M42 58 L28 90 L44 82 L50 62 L56 82 L72 90 L58 58 Z" fill="#d94873"/><path d="M50 46 C34 20 8 18 8 46 C8 72 34 70 50 50 C66 70 92 72 92 46 C92 18 66 20 50 46 Z" fill="#f2668b"/><circle cx="50" cy="48" r="11" fill="#ff9ab6"/>' },
  { id: 'dos', nom: 'Sur le dos', angle: 1.3, pres: 0, dessin: '<path d="M14 30 C24 22 30 40 46 40 C62 40 66 20 82 18 C90 18 88 34 80 42 C82 62 72 78 56 82 C42 82 34 68 32 52 C20 50 8 38 14 30 Z" fill="#b9713f" stroke="#7d4526" stroke-width="5" stroke-linejoin="round"/><path d="M52 58 L52 78" stroke="#7d4526" stroke-width="5"/><path d="M42 94 C42 74 62 74 62 94 Z" fill="none" stroke="#9aa4ae" stroke-width="6" stroke-linejoin="round"/>' },
];

export function themesSellerie(ami: ChevalSauve, photo: (id: IdAccessoire) => string, change: (c: Changement, id?: string) => void): Theme[] {
  return [
    ...RAYONS.map((r): Theme => ({
      ...r,
      voix: 'sel-02',
      options: () => ACCESSOIRES.filter((a) => a.rayon === r.id).map((a) => ({ id: a.id, nom: a.nom, fond: `url(${photo(a.id)})`, choisi: ami.accessoires.includes(a.id) })),
      choisir(id) {
        ami.accessoires = basculer(ami.accessoires, id);
        change('tenue', id);
      },
    })),
    {
      id: 'teinte', nom: 'Couleur des accessoires', voix: 'sel-08', angle: 0.95, pres: 0,
      dessin: '<path d="M50 10 C24 10 8 30 8 52 C8 76 28 92 50 90 C60 88 58 78 56 72 C54 64 60 60 68 62 C82 66 92 58 92 46 C92 24 74 10 50 10 Z" fill="#e9c49a" stroke="#b98a5c" stroke-width="4"/><circle cx="30" cy="38" r="9" fill="#e2453f"/><circle cx="52" cy="28" r="9" fill="#f0b429"/><circle cx="74" cy="40" r="9" fill="#4fb06a"/><circle cx="24" cy="60" r="9" fill="#9a6fdc"/><circle cx="40" cy="76" r="8" fill="#3f97e0"/>',
      options: () => TEINTES.map((t) => ({ id: t.id, nom: t.nom, fond: `linear-gradient(${t.couleur}, ${t.couleur})`, choisi: ami.teinte === t.id })),
      choisir(id) {
        ami.teinte = id;
        change('teinte');
        dire(TEINTES.find((t) => t.id === id)!.voix);
      },
    },
  ];
}

export interface Pose {
  id: string;
  nom: string;
  /** Réglages de l'animateur du cheval. */
  etat: { vitesse?: number; vol?: number; broute?: boolean };
  /** Réaction qui recommence sans arrêt. */
  reaction?: Reaction;
  /** Hauteur au-dessus du sol. */
  haut?: number;
}
export const POSES: Pose[] = [
  { id: 'sage', nom: 'Bien sage', etat: {} },
  { id: 'salut', nom: 'Il hennit', etat: {}, reaction: 'hennir' },
  { id: 'galop', nom: 'Au galop', etat: { vitesse: 5.6 } },
  { id: 'saut', nom: 'Un grand saut', etat: { vitesse: 4, vol: 0.4 }, haut: 0.42 },
  { id: 'trot', nom: 'Au trot', etat: { vitesse: 3 } },
  { id: 'broute', nom: 'Il mange', etat: { broute: true } },
];

export function themesPhoto(toiles: { id: string; nom: string; image: string }[], poses: string[], tendre: (id: string) => void, poser: (id: string) => void): Theme[] {
  let toile = toiles[0].id, pose = POSES[0].id;
  return [
    {
      id: 'decor', nom: 'Décor', voix: 'rec-08', angle: 0.7, pres: 0,
      dessin: '<rect x="8" y="14" width="84" height="72" rx="10" fill="#8fd3f7"/><circle cx="72" cy="32" r="9" fill="#ffd34d"/><path d="M8 66 L34 34 L54 60 L66 48 L92 72 V76 C92 82 88 86 82 86 H18 C12 86 8 82 8 76 Z" fill="#7cc35a"/><path d="M26 44 L34 34 L42 44 L34 48 Z" fill="#fff"/>',
      options: () => toiles.map((t) => ({ id: t.id, nom: t.nom, fond: `url(${t.image})`, choisi: t.id === toile })),
      choisir: (id) => tendre((toile = id)),
    },
    {
      id: 'pose', nom: 'Pose', voix: 'bra-04', angle: 0.7, pres: 0,
      dessin: `<g transform="translate(8 14) rotate(-14 50 50) scale(.86)"><path d="${tete}" fill="#c4692f"/>${oeil}</g><path d="M82 18 L92 8 M86 32 L98 30 M70 10 L72 0" stroke="#ffb52e" stroke-width="6" stroke-linecap="round"/>`,
      options: () => POSES.map((p, i) => ({ id: p.id, nom: p.nom, fond: poses[i] ? `url(${poses[i]})` : undefined, choisi: p.id === pose })),
      choisir: (id) => poser((pose = id)),
    },
  ];
}
