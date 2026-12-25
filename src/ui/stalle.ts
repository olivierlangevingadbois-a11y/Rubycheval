// Interface de la stalle : la barre d'objets, la bulle d'envie et le cœur d'amitié.

import { niveau, progres } from '../model/amitie';
import type { Envie } from '../model/envies';
import type { NomObjet } from '../soins/objets';
import type { Soins } from '../soins/soins';

const $ = (id: string) => document.getElementById(id)!;
const NOMS: Record<NomObjet, string> = { carotte: 'Carotte', pomme: 'Pomme', foin: 'Foin', eau: "Seau d'eau", brosse: 'Brosse' };
const COEUR = 'M50 88 C-14 46 14 2 50 30 C86 2 114 46 50 88 Z';

export function installerOutils(photos: Record<NomObjet, string>, soins: Soins) {
  const barre = $('outils');
  const boutons = {} as Record<NomObjet, HTMLButtonElement>;
  let doigt: { id: number; x: number; y: number; sorti: boolean; deja: boolean } | null = null;

  for (const nom of Object.keys(NOMS) as NomObjet[]) {
    const b = document.createElement('button');
    b.setAttribute('aria-label', NOMS[nom]);
    b.style.backgroundImage = `url(${photos[nom]})`;
    boutons[nom] = b;
    barre.append(b);
    b.addEventListener('pointerdown', (e) => {
      if (doigt) return;
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      doigt = { id: e.pointerId, x: e.clientX, y: e.clientY, sorti: false, deja: nom === 'brosse' && soins.brosseEnMain };
      if (!doigt.deja) soins.prendre(nom, e.clientX, e.clientY);
    });
    b.addEventListener('pointermove', (e) => {
      if (doigt?.id !== e.pointerId) return;
      if (Math.hypot(e.clientX - doigt.x, e.clientY - doigt.y) > 24) doigt.sorti = true;
      if (doigt.sorti) soins.bouger(e.clientX, e.clientY);
    });
    const fin = (e: PointerEvent) => {
      if (doigt?.id !== e.pointerId) return;
      const { sorti, deja } = doigt;
      doigt = null;
      const surBarre = e.clientY > barre.getBoundingClientRect().top;
      // Simple toucher : l'objet y va tout seul. Rapporté dans la barre : on le range.
      if (sorti ? surBarre : deja) soins.lacher(true);
      else {
        if (nom === 'brosse' && !sorti) soins.bouger(innerWidth * 0.6, innerHeight * 0.45);
        soins.lacher(false);
      }
    };
    b.addEventListener('pointerup', fin);
    b.addEventListener('pointercancel', fin);
    // Clavier et lecteurs d'écran
    b.addEventListener('click', (e) => {
      if (e.detail) return;
      soins.prendre(nom, innerWidth / 2, innerHeight / 2);
      soins.lacher(false);
    });
  }
  return (tenu: NomObjet | null) => {
    for (const n of Object.keys(boutons) as NomObjet[]) boutons[n].setAttribute('aria-pressed', String(n === tenu));
  };
}

const MAIN = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${COEUR}" fill="#ff5f8a"/><path d="M30 92 C20 78 14 66 20 62 C25 59 30 66 33 70 L33 36 C33 28 44 28 44 36 L45 56 L46 29 C46 21 57 21 57 29 L57 56 L60 34 C61 27 71 28 70 36 L68 60 L74 46 C77 40 86 43 84 51 C80 68 78 82 68 92 Z" fill="#fbd3b3" stroke="#5b3524" stroke-width="4" stroke-linejoin="round"/></svg>`;

export function montrerEnvie(envie: Envie | null, photos: Record<NomObjet, string>) {
  const b = $('bulle');
  b.classList.toggle('visible', !!envie);
  b.toggleAttribute('inert', !envie);
  if (!envie) return;
  if (envie === 'balade') {
    b.innerHTML = $('balade').innerHTML;
    b.setAttribute('aria-label', 'Le cheval veut se promener');
    return;
  }
  b.innerHTML = envie === 'calin' ? MAIN : `<img src="${photos[envie]}" alt="">`;
  b.setAttribute('aria-label', envie === 'calin' ? 'Le cheval veut un câlin' : `Le cheval veut : ${NOMS[envie]}`);
}

export function montrerAmitie(points: number) {
  const n = niveau(points), haut = 92 - 78 * progres(points);
  $('amitie').setAttribute('aria-label', `Amitié : niveau ${n}`);
  $('amitie').innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">
    <clipPath id="plein"><rect x="0" y="${haut}" width="100" height="100"/></clipPath>
    <path d="${COEUR}" fill="#fff8ea" stroke="#fff8ea" stroke-width="14" stroke-linejoin="round"/>
    <path d="${COEUR}" fill="#f3d9cf"/><path d="${COEUR}" fill="#ff5f8a" clip-path="url(#plein)"/></svg>
    ${'<svg class="etoile" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 8 L62 38 L94 40 L69 60 L78 92 L50 74 L22 92 L31 60 L6 40 L38 38 Z" fill="#ffd34d" stroke="#fff8ea" stroke-width="10" stroke-linejoin="round" paint-order="stroke"/></svg>'.repeat(Math.min(n, 8))}`;
}

/** Fait battre le cœur quand l'amitié monte. */
export function battreCoeur() {
  $('amitie').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 480, easing: 'ease-out' });
}
