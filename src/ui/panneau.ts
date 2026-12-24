// Panneau de choix : trois thèmes à gauche, les options en bas. Tout en images.

import { note } from '../audio/bruitages';
import { dire } from '../audio/voix';
import { CRINIERES, ROBES, type Apparence, type Silhouette } from '../data/robes';

type Theme = keyof Apparence;

const tete = 'M22 88 C22 62 30 40 46 26 L48 10 L60 21 C74 28 86 48 90 62 C91 74 80 79 70 74 C62 68 56 66 52 66 C54 76 56 82 58 88 Z';
const ICONES: Record<Theme, [string, string]> = {
  robe: ['Couleur du cheval', `<path d="${tete}" fill="#c4692f"/><circle cx="61" cy="42" r="5" fill="#2a1a18"/>`],
  criniere: [
    'Couleur de la crinière',
    `<path d="${tete}" fill="#e9d6c0"/><circle cx="61" cy="42" r="5" fill="#2a1a18"/><path d="M50 12 C24 18 8 44 10 88 L30 88 C26 78 38 74 32 64 C42 62 38 52 38 48 C48 46 44 36 46 34 C54 32 54 24 50 12Z" fill="#f2668b"/>`,
  ],
  silhouette: [
    'Poney ou cheval',
    `<g transform="translate(-6 40) scale(.56)"><path d="${tete}" fill="#e3b05a"/></g><g transform="translate(28 8) scale(.8)"><path d="${tete}" fill="#8a4f2b"/></g>`,
  ],
};

export interface Portraits {
  robes: Record<string, string>;
  silhouettes: Record<Silhouette, string>;
}

export function installerPanneau(etat: Apparence, portraits: Portraits, change: (t: Theme) => void) {
  const themes = document.getElementById('themes')!;
  const choix = document.getElementById('choix')!;
  let courant: Theme = 'robe';

  const bouton = (nom: string, appuye: boolean, action: () => void) => {
    const b = document.createElement('button');
    b.setAttribute('aria-label', nom);
    b.setAttribute('aria-pressed', String(appuye));
    b.onclick = action;
    return b;
  };

  const options = (): { id: string; nom: string; fond: string }[] => {
    if (courant === 'robe') return ROBES.map((r) => ({ id: r.id, nom: r.nom, fond: `url(${portraits.robes[r.id]})` }));
    if (courant === 'silhouette')
      return (['poney', 'cheval'] as const).map((s) => ({ id: s, nom: s, fond: `url(${portraits.silhouettes[s]})` }));
    return CRINIERES.map((c) => ({
      id: c.id,
      nom: c.nom,
      fond: c.teintes.length > 1
        ? `linear-gradient(${c.teintes.map((t, i) => `${t} ${(i / c.teintes.length) * 100}% ${((i + 1) / c.teintes.length) * 100}%`)})`
        : c.teintes[0],
    }));
  };

  const dessiner = () => {
    themes.replaceChildren(
      ...(Object.keys(ICONES) as Theme[]).map((t, i) => {
        const b = bouton(ICONES[t][0], t === courant, () => {
          courant = t;
          note(i);
          dire(({ robe: 'cre-03', criniere: 'cre-04', silhouette: 'cre-02' } as const)[t]);
          dessiner();
        });
        b.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${ICONES[t][1]}</svg>`;
        return b;
      }),
    );
    choix.replaceChildren(
      ...options().map((o, i) => {
        const b = bouton(o.nom, etat[courant] === o.id, () => {
          if (etat[courant] === o.id) return;
          Object.assign(etat, { [courant]: o.id });
          note(i + 1);
          change(courant);
          const voix = [...ROBES, ...CRINIERES].find((x) => x.id === o.id && (courant === 'robe') === 'corps' in x)?.voix;
          if (voix && courant !== 'silhouette') dire(voix);
          for (const x of choix.children) x.setAttribute('aria-pressed', String(x === b));
        });
        b.style.background = `${o.fond} center / cover`;
        return b;
      }),
    );
  };
  dessiner();
}
