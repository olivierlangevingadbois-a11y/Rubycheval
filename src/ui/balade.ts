// Interface de la balade : les trois allures, les fers trouvés et la main qui montre quoi faire.

import type { Allure } from '../balade/trajet';

const $ = (id: string) => document.getElementById(id)!;
const NOMS = ['Au pas', 'Au trot', 'Au galop'];

/** Un, deux ou trois chevrons, du plus lent au plus rapide. */
const chevrons = (n: number) => {
  const d = Array.from({ length: n }, (_, i) => `M${62 + (i - (n - 1) / 2) * 32} 12 l18 18 l-18 18`).join(' ');
  return `<svg viewBox="0 0 142 60" aria-hidden="true"><path d="${d}"/><path d="${d}"/></svg>`;
};

/** Crée les boutons. Renvoie de quoi changer leurs photos et montrer l'allure choisie. */
export function installerAllures(choisir: (a: Allure) => void) {
  const boutons = NOMS.map((nom, i) => {
    const b = document.createElement('button');
    b.setAttribute('aria-label', nom);
    b.innerHTML = chevrons(i + 1);
    b.onclick = () => choisir(i as Allure);
    $('allures').append(b);
    return b;
  });
  return {
    photos: (p: string[]) => boutons.forEach((b, i) => { b.style.backgroundImage = p[i] ? `url(${p[i]})` : ''; }),
    montrer: (a: Allure) => boutons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === a))),
  };
}

export function montrerFers(n: number) {
  $('fers').setAttribute('aria-label', `${n} fers à cheval trouvés sur 5`);
  [...$('fers').children].forEach((f, i) => {
    const nouveau = i < n && !f.classList.contains('trouve');
    f.classList.toggle('trouve', i < n);
    if (nouveau) f.animate([{ transform: 'scale(1)' }, { transform: 'scale(2) rotate(-20deg)' }, { transform: 'scale(1)' }], { duration: 700, easing: 'ease-out' });
  });
}

/** Position en pixels du bout du doigt, ou rien pour la cacher. */
export function montrerMain(x?: number, y?: number) {
  const m = $('main') as unknown as SVGElement;
  m.classList.toggle('visible', x !== undefined);
  if (x === undefined || y === undefined) return;
  const t = m.getBoundingClientRect().width;
  m.style.transform = `translate(${(x - t * 0.38).toFixed(1)}px, ${(y - t * 0.14).toFixed(1)}px)`;
}
