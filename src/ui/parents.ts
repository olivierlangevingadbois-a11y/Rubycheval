// Le coin des parents. On garde le doigt sur le cadenas, puis on répond à une addition.

import { reglerBruits, note } from '../audio/bruitages';
import { dire, reglerVoix } from '../audio/voix';
import { coder, decoder, nouvellePartie, sauver, type Partie } from '../model/sauvegarde';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const DUREE = 1200;

/** `oublier` : ce qu'il faut effacer en plus de la partie quand on recommence tout. */
export function installerParents(partie: Partie, oublier: () => void) {
  const cadenas = $('cadenas'), boite = $<HTMLDialogElement>('parents');
  const reponse = $<HTMLInputElement>('reponse'), code = $<HTMLTextAreaElement>('code'), info = $('info');
  const appliquer = () => {
    reglerVoix(partie.reglages.voix);
    reglerBruits(partie.reglages.bruits);
  };
  appliquer();

  let somme = 0;
  const poser = () => {
    const a = 13 + Math.floor(Math.random() * 27), b = 14 + Math.floor(Math.random() * 25);
    somme = a + b;
    $('addition').textContent = `${a} + ${b} =`;
    reponse.value = '';
  };
  const ouvrir = () => {
    poser();
    boite.dataset.etape = 'question';
    boite.showModal();
    reponse.focus();
  };

  // Un toucher rapide ne fait rien : il faut garder le doigt posé
  let attente = 0;
  const lacher = () => {
    clearTimeout(attente);
    cadenas.classList.remove('tenu');
  };
  cadenas.addEventListener('pointerdown', () => {
    lacher();
    cadenas.classList.add('tenu');
    attente = window.setTimeout(() => (lacher(), ouvrir()), DUREE);
  });
  for (const e of ['pointerup', 'pointerleave', 'pointercancel']) cadenas.addEventListener(e, lacher);
  cadenas.addEventListener('click', (e) => { if (!e.detail) ouvrir(); }); // clavier

  $('question').onsubmit = (e) => {
    e.preventDefault();
    if (Number(reponse.value) !== somme || !reponse.value) {
      reponse.animate([{ translate: '0' }, { translate: '-10px' }, { translate: '10px' }, { translate: '0' }], { duration: 260 });
      return poser();
    }
    reponse.blur();
    for (const k of ['voix', 'bruits'] as const) $<HTMLInputElement>(`volume-${k}`).value = String(partie.reglages[k] * 100);
    $<HTMLInputElement>('voir-mesures').checked = !$('mesures').hidden;
    code.value = coder(partie);
    info.textContent = '';
    effacer.textContent = 'Tout recommencer';
    boite.dataset.etape = 'reglages';
  };

  for (const k of ['voix', 'bruits'] as const) {
    const curseur = $<HTMLInputElement>(`volume-${k}`);
    curseur.onchange = () => {
      partie.reglages[k] = Number(curseur.value) / 100;
      appliquer();
      sauver(partie);
      if (k === 'voix') dire('bra-01');
      else note(4);
    };
  }
  $('voir-mesures').onchange = () => { $('mesures').hidden = !$<HTMLInputElement>('voir-mesures').checked; };

  $('copier').onclick = async () => {
    code.value = coder(partie);
    code.select();
    const ok = await navigator.clipboard?.writeText(code.value).then(() => true, () => false);
    info.textContent = ok || document.execCommand('copy') ? 'Code copié.' : 'Le code est sélectionné : copie-le à la main.';
  };
  const relancer = (p: Partie) => {
    sauver(p);
    location.reload();
  };
  $('restaurer').onclick = () => {
    const p = decoder(code.value);
    if (!p) return void (info.textContent = "Ce code n'est pas valide. Rien n'a changé.");
    relancer(p);
  };
  // Deux touchers : le premier demande confirmation
  const effacer = $('effacer');
  effacer.onclick = () => {
    if (effacer.textContent === 'Tout recommencer') return void (effacer.textContent = 'Effacer pour de bon ?');
    oublier();
    relancer({ ...nouvellePartie(), reglages: partie.reglages });
  };
  $('fermer').onclick = () => boite.close();
}
