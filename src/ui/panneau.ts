// Panneau de choix : des thèmes à gauche, les options en bas. Tout en images.
// En mode guidé (création du cheval), on avance d'un thème à l'autre avec de grosses flèches.

import { note } from '../audio/bruitages';
import { dire } from '../audio/voix';
import type { CodePhrase } from '../data/phrases';

export interface Option {
  id: string;
  nom: string;
  /** Fond CSS (photo ou couleur), ou dessin SVG de 100 × 100. */
  fond?: string;
  dessin?: string;
  choisi: boolean;
}

export interface Theme {
  id: string;
  nom: string;
  dessin: string;
  voix: CodePhrase;
  /** Où tourner le cheval pour bien voir ce qui change, et à quel point s'approcher de sa tête (0 à 1). */
  angle: number;
  pres: number;
  options(): Option[];
  choisir(id: string): void;
  /** En mode guidé : peut-on passer à la suite ? */
  pret?(): boolean;
}

const $ = (id: string) => document.getElementById(id)!;
const svg = (dessin: string) => `<svg viewBox="0 0 100 100" aria-hidden="true">${dessin}</svg>`;

export class Panneau {
  private themes: Theme[] = [];
  private i = 0;
  private fin: (() => void) | null = null;
  private annuler: (() => void) | null = null;

  constructor(private change: (t: Theme) => void) {
    $('suivant').onclick = () => this.avancer(1);
    $('precedent').onclick = () => this.avancer(-1);
  }

  get guide() {
    return !!this.fin;
  }

  /** `annuler` : en mode guidé, ce que fait la flèche « retour » à la première étape. */
  montrer(themes: Theme[], fin: (() => void) | null = null, depart = 0, annuler: (() => void) | null = null) {
    this.themes = themes;
    this.annuler = annuler;
    this.fin = fin;
    $('ui').toggleAttribute('data-guide', !!fin);
    $('themes').replaceChildren(...themes.map((t, i) => {
      const b = document.createElement('button');
      b.setAttribute('aria-label', t.nom);
      b.innerHTML = svg(t.dessin);
      b.onclick = () => {
        note(i);
        this.ouvrir(i);
        dire(t.voix);
      };
      return b;
    }));
    this.ouvrir(depart);
  }

  /** Étape précédente ou suivante, en mode guidé. */
  avancer(sens: 1 | -1) {
    if (!this.fin) return;
    if (this.i + sens < 0) {
      if (!this.annuler) return;
      this.fin = null;
      return this.annuler();
    }
    note(sens > 0 ? 4 : 1);
    if (this.i + sens === this.themes.length) {
      const fin = this.fin;
      this.fin = null;
      fin();
      return;
    }
    this.ouvrir(this.i + sens);
    dire(this.themes[this.i].voix);
  }

  private ouvrir(i: number) {
    this.i = i;
    const t = this.themes[i];
    [...$('themes').children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    $('choix').replaceChildren(...t.options().map((o, k) => {
      const b = document.createElement('button');
      b.setAttribute('aria-label', o.nom);
      if (o.dessin) b.innerHTML = svg(o.dessin);
      if (o.fond) b.style.background = `${o.fond} center / cover`;
      b.onclick = () => {
        note(k + 1);
        t.choisir(o.id);
        this.cocher();
      };
      return b;
    }));
    $('choix').scrollLeft = 0;
    this.cocher();
    this.change(t);
  }

  /** Met à jour ce qui est entouré, et les flèches. */
  cocher() {
    const t = this.themes[this.i];
    const options = t.options();
    [...$('choix').children].forEach((b, k) => b.setAttribute('aria-pressed', String(options[k].choisi)));
    $('suivant').hidden = !this.fin || t.pret?.() === false;
    $('suivant').classList.toggle('fin', this.i === this.themes.length - 1);
    $('precedent').hidden = !this.fin || (this.i === 0 && !this.annuler);
  }
}

/** Un parent (ou Ruby) écrit le nom au clavier. */
export function ecrireNom(actuel: string, fini: (nom: string) => void) {
  const boite = $('clavier') as HTMLDialogElement, champ = boite.querySelector('input')!;
  champ.value = actuel;
  boite.returnValue = '';
  boite.onclose = () => {
    const nom = champ.value.trim();
    if (boite.returnValue === 'ok' && nom) fini(nom);
  };
  boite.onclick = (e) => {
    if (e.target === boite) boite.close(); // toucher à côté : on annule
  };
  boite.showModal();
  champ.focus();
}
