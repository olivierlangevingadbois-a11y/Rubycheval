// L'album : une double page d'autocollants, et les photos de Ruby.

import { note, plop } from '../audio/bruitages';
import { dire } from '../audio/voix';
import { AUTOCOLLANTS, PAGE, type IdAutocollant } from '../data/autocollants';
import type { Photos } from '../model/photos';
import type { Partie } from '../model/sauvegarde';
import type { Studio } from '../studio';
import { vignetteAutocollant } from './vignettes';

const $ = (id: string) => document.getElementById(id)!;
type Page = 'autocollants' | 'photos';

export class Album {
  ouvert = false;
  /** Double page d'autocollants ouverte : la première, ou celle des lieux de balade. */
  private feuille = 0;
  private aRemplir: { b: HTMLButtonElement; id: IdAutocollant; gagne: boolean }[] = [];

  constructor(private partie: () => Partie, private photos: Photos, private decouper: Studio['decouper'], private prendrePhoto: () => void) {
    $('fermer-album').onclick = () => this.fermer();
    for (const p of ['autocollants', 'photos'] as const)
      $(`onglet-${p}`).onclick = () => {
        note(p === 'photos' ? 3 : 1);
        this.montrer(p);
      };
    $('tourner').onclick = () => {
      this.feuille = 1 - this.feuille;
      note(this.feuille ? 4 : 2);
      this.montrer('autocollants');
      $('livre').animate([{ transform: `perspective(1600px) rotateY(${this.feuille ? 24 : -24}deg)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'ease-out' });
    };
    $('agrandie').onclick = (e) => { if (e.target === $('agrandie')) this.reduire(); };
    $('reduire').onclick = () => this.reduire();
  }

  ouvrir(page: Page = 'autocollants') {
    this.ouvert = true;
    this.feuille = 0;
    $('ui').toggleAttribute('data-album', true);
    this.montrer(page);
  }

  /** Ferme la photo agrandie, sinon l'album. */
  reculer() {
    if ($('agrandie').hidden) this.fermer();
    else this.reduire();
  }

  fermer() {
    this.ouvert = false;
    this.aRemplir = [];
    this.reduire();
    note(0);
    $('ui').toggleAttribute('data-album', false);
  }

  private reduire() {
    $('agrandie').hidden = true;
  }

  private montrer(page: Page) {
    for (const p of ['autocollants', 'photos'] as const) $(`onglet-${p}`).setAttribute('aria-pressed', String(p === page));
    $('livre').className = page === 'autocollants' && this.feuille ? 'autocollants lieux' : page;
    $('tourner').hidden = page === 'photos';
    $('tourner').toggleAttribute('data-retour', !!this.feuille);
    $('livre').scrollTop = 0;
    if (page === 'photos') return this.montrerPhotos();
    const gagnes = this.partie().autocollants;
    this.aRemplir = [];
    $('livre').replaceChildren(...(this.feuille ? AUTOCOLLANTS.slice(PAGE) : AUTOCOLLANTS.slice(0, PAGE)).map(({ id, nom, voix }) => {
      const b = document.createElement('button'), gagne = gagnes.includes(id);
      b.setAttribute('aria-label', gagne ? nom : `${nom} : à trouver`);
      b.onclick = () => {
        if (gagne) dire(voix);
        note(gagne ? 4 : 0);
        b.animate(gagne ? [{ scale: 1 }, { scale: 1.28, rotate: '-7deg' }, { scale: 1.1, rotate: '6deg' }, { scale: 1 }] : [{ rotate: '0deg' }, { rotate: '-5deg' }, { rotate: '5deg' }, { rotate: '0deg' }], { duration: gagne ? 560 : 300, easing: 'ease-out' });
      };
      this.aRemplir.push({ b, id, gagne });
      return b;
    }));
  }

  /** À chaque image : dessine quelques autocollants de plus, sans bloquer la tablette. */
  avancer() {
    for (const { b, id, gagne } of this.aRemplir.splice(0, 2))
      void vignetteAutocollant(this.decouper, id, gagne).then((k) => {
        const copie = document.createElement('canvas');
        copie.width = k.width;
        copie.height = k.height;
        copie.getContext('2d')!.drawImage(k, 0, 0);
        b.replaceChildren(copie);
      });
  }

  private montrerPhotos() {
    this.aRemplir = [];
    const nouvelle = document.createElement('button');
    nouvelle.className = 'prendre';
    nouvelle.setAttribute('aria-label', 'Prendre une photo');
    nouvelle.innerHTML = $('photographe').innerHTML;
    nouvelle.onclick = () => {
      this.fermer();
      this.prendrePhoto();
    };
    // La plus récente d'abord
    $('livre').replaceChildren(nouvelle, ...[...this.photos.liste].reverse().map((p, i) => {
      const b = document.createElement('button'), img = new Image();
      b.className = 'cliche';
      b.setAttribute('aria-label', `Photo ${this.photos.liste.length - i}`);
      b.style.rotate = `${[-1.6, 1.2, -0.6, 1.8][i % 4]}deg`;
      img.src = p.image;
      img.alt = '';
      b.append(img);
      b.onclick = () => this.agrandir(p.id, p.image);
      return b;
    }));
  }

  private agrandir(id: string, image: string) {
    note(5);
    ($('grande') as HTMLImageElement).src = image;
    const jeter = $('jeter');
    jeter.classList.remove('sur');
    // Deux touchers : le premier demande si c'est voulu
    jeter.onclick = () => {
      if (!jeter.classList.contains('sur')) {
        note(1);
        return jeter.classList.add('sur');
      }
      plop();
      this.photos.enlever(id);
      this.reduire();
      this.montrerPhotos();
    };
    $('agrandie').hidden = false;
  }
}

let enVol: Animation | null = null;
/** Montre un autocollant (ou un cheval) gagné, au milieu de l'écran. Il s'envole ensuite vers l'album. */
export function montrerGain(image: HTMLCanvasElement) {
  const g = $('gain'), copie = document.createElement('canvas');
  copie.width = image.width;
  copie.height = image.height;
  copie.getContext('2d')!.drawImage(image, 0, 0);
  g.replaceChildren(copie);
  enVol?.cancel();
  enVol = g.animate(
    [
      { opacity: 0, transform: 'translate(-50%, -50%) scale(0.2) rotate(-25deg)', easing: 'cubic-bezier(0.3, 1.7, 0.5, 1)' },
      { opacity: 1, transform: 'translate(-50%, -50%) scale(1) rotate(4deg)', offset: 0.18 },
      { opacity: 1, transform: 'translate(-50%, -50%) scale(1.04) rotate(-3deg)', offset: 0.5 },
      { opacity: 1, transform: 'translate(-50%, -50%) scale(1) rotate(2deg)', offset: 0.8, easing: 'ease-in' },
      { opacity: 0, transform: 'translate(-50vw, -50vh) scale(0.2) rotate(-30deg)' },
    ],
    { duration: 2700 },
  );
}
