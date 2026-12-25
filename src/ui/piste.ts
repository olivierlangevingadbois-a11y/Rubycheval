// Ce qui s'affiche pendant le spectacle : les numéros, les couleurs à sauter, les nombres et les figures.

import { COULEURS, FIGURES, NUMEROS, type Figure, type NomCouleur, type Numero } from '../model/spectacle';

const $ = (id: string) => document.getElementById(id)!;
const svg = (dessin: string, classe = '') => `<svg viewBox="0 0 100 100" class="${classe}" aria-hidden="true">${dessin}</svg>`;

const haie = (x: number, c: string) => `<path d="M${x} 82 V44 M${x + 22} 82 V44" stroke="#fffdf6" stroke-width="5" stroke-linecap="round"/><path d="M${x} 58 H${x + 22} M${x} 71 H${x + 22}" stroke="${c}" stroke-width="7"/><circle cx="${x}" cy="42" r="5" fill="${c}"/><circle cx="${x + 22}" cy="42" r="5" fill="${c}"/>`;
const DESSINS: Record<Numero, string> = {
  couleurs: `<path d="M0 0 H100 V100 H0 Z" fill="#8fd3f7"/><path d="M0 74 C30 66 70 66 100 74 V100 H0 Z" fill="#f3dca6"/>${haie(9, COULEURS.rouge.couleur)}${haie(39, COULEURS.jaune.couleur)}${haie(69, COULEURS.bleu.couleur)}`,
  compter: '<path d="M0 0 H100 V100 H0 Z" fill="#fbdc8a"/><g font-family="Andika" font-weight="700" text-anchor="middle" stroke="#fffdf6" stroke-width="7" paint-order="stroke" stroke-linejoin="round"><text x="25" y="68" font-size="46" fill="#e2453f">1</text><text x="51" y="56" font-size="46" fill="#3f97e0">2</text><text x="77" y="72" font-size="46" fill="#3fae52">3</text></g>',
  figures: '<path d="M0 0 H100 V100 H0 Z" fill="#6a4bb8"/><path d="M50 14 L60 40 L88 41 L66 58 L74 85 L50 69 L26 85 L34 58 L12 41 L40 40 Z" fill="#ffd34d" stroke="#f0a92e" stroke-width="4" stroke-linejoin="round"/><path d="M0 0 H34 C30 34 20 60 0 74 Z" fill="#e8504f"/><path d="M100 0 H66 C70 34 80 60 100 74 Z" fill="#e8504f"/><path d="M0 0 H100 V12 C84 22 66 22 50 12 C34 22 16 22 0 12 Z" fill="#c93d3f"/>',
};
/** Une petite cocarde, dessinée à plat. */
const rosette = (c: string) => svg(`<path d="M38 52 L24 98 L42 88 L50 60 L58 88 L76 98 L62 52 Z" fill="${c}"/><circle cx="50" cy="40" r="34" fill="${c}" stroke="#fff8ea" stroke-width="9" stroke-dasharray="13 8.4"/><circle cx="50" cy="40" r="21" fill="#fff8ea"/>`, 'rosette');

function boutons<T>(mode: string, liste: readonly T[], habiller: (b: HTMLButtonElement, x: T) => void, choisir: (x: T, b: HTMLButtonElement) => void) {
  $('bas-piste').className = mode;
  $('bas-piste').replaceChildren(...liste.map((x) => {
    const b = document.createElement('button');
    habiller(b, x);
    b.onclick = () => choisir(x, b);
    return b;
  }));
}
/** Range tout : plus rien à choisir. */
export function viderPiste() {
  $('bas-piste').replaceChildren();
  $('haut-piste').replaceChildren();
  $('ui').removeAttribute('data-haut');
  montrerChiffre(0);
}

export function montrerNumeros(rubans: readonly Numero[], choisir: (n: Numero) => void) {
  viderPiste();
  boutons('numeros', NUMEROS, (b, { id, nom, ruban }) => {
    b.setAttribute('aria-label', nom + (rubans.includes(id) ? ', ruban gagné' : ''));
    b.innerHTML = svg(DESSINS[id], 'image') + (rubans.includes(id) ? rosette(ruban) : '');
  }, ({ id }) => choisir(id));
}

/** Les couleurs à sauter, dans l'ordre. Celles déjà faites sont cochées ; la prochaine bat. */
export function montrerSuite(suite: readonly NomCouleur[], fait: number) {
  $('haut-piste').className = $('ui').dataset.haut = 'suite';
  $('haut-piste').replaceChildren(...suite.map((c, i) => {
    const x = document.createElement('span');
    x.className = i < fait ? 'fait' : i === fait ? 'prochaine' : '';
    x.setAttribute('aria-label', COULEURS[c].nom);
    x.style.background = COULEURS[c].couleur;
    if (i < fait) x.innerHTML = svg('<path d="M24 52 L43 70 L77 31"/>');
    return x;
  }));
}
/** La couleur demandée bondit : « c'est celle-là ». */
export const insister = () => $('haut-piste').querySelector('.prochaine')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.6)' }, { transform: 'scale(0.95)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 750 });

export function montrerNombres(choix: number[], choisir: (n: number, b: HTMLButtonElement) => void) {
  boutons('nombres', choix, (b, n) => {
    b.setAttribute('aria-label', String(n));
    b.textContent = String(n);
  }, choisir);
}

/** Un grand chiffre au milieu, pendant qu'on compte. Zéro le cache. */
export function montrerChiffre(n: number) {
  const c = $('chiffre');
  c.textContent = n ? String(n) : '';
  if (n) c.animate([{ transform: 'translateX(-50%) scale(0.5)' }, { transform: 'translateX(-50%) scale(1.2)', offset: 0.45 }, { transform: 'translateX(-50%) scale(1)' }], { duration: 320, easing: 'ease-out' });
}

export function montrerFigures(photos: string[], choisir: (f: Figure, b: HTMLButtonElement) => void) {
  boutons('figures', FIGURES, (b, { id, nom }) => {
    b.setAttribute('aria-label', nom);
    const p = photos[FIGURES.findIndex((f) => f.id === id)];
    if (p) b.style.backgroundImage = `url(${p})`;
    if (id === 'tourner') b.innerHTML = svg('<path d="M18 68 C6 92 94 92 82 68 M82 68 l-13 5 M82 68 l6 13"/>', 'fleche-tour');
  }, ({ id }, b) => choisir(id, b));
}
/** Une étoile par figure du programme. */
export function montrerProgramme(faites: number, total: number) {
  $('haut-piste').className = $('ui').dataset.haut = 'programme';
  $('haut-piste').setAttribute('aria-label', `${faites} figures sur ${total}`);
  if ($('haut-piste').children.length !== total)
    $('haut-piste').innerHTML = svg('<path d="M50 8 L62 38 L94 40 L69 60 L78 92 L50 74 L22 92 L31 60 L6 40 L38 38 Z"/>').repeat(total);
  [...$('haut-piste').children].forEach((e, i) => {
    const neuve = i < faites && !e.classList.contains('faite');
    e.classList.toggle('faite', i < faites);
    if (neuve) e.animate([{ transform: 'scale(1)' }, { transform: 'scale(2) rotate(-25deg)' }, { transform: 'scale(1)' }], { duration: 700, easing: 'ease-out' });
  });
}
/** Pendant une figure, les boutons attendent. */
export const occuper = (oui: boolean) => $('bas-piste').toggleAttribute('data-occupe', oui);
