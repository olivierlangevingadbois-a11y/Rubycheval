import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PHRASES } from '../src/data/phrases';
import { niveau, progres, seuil } from '../src/model/amitie';
import { AU_HASARD, Envies, ENVIES_PAR_PARTIE } from '../src/model/envies';
import { coder, decoder, lirePartie, nouvellePartie } from '../src/model/sauvegarde';

describe('envies', () => {
  it("ne se répètent pas, s'arrêtent d'elles-mêmes, et un soin suffit à les combler", () => {
    for (let essai = 0; essai < 200; essai++) {
      const e = new Envies();
      const vues: string[] = [];
      for (let i = 0; i < ENVIES_PAR_PARTIE; i++) {
        const x = e.suivante()!;
        expect(vues.slice(-3)).not.toContain(x);
        vues.push(x);
        expect(e.suivante()).toBe(x); // l'envie attend, sans changer
        expect(e.donner(x)).toBe(true);
      }
      expect(e.comble).toBe(true);
      expect(e.suivante()).toBe('dodo');
    }
  });
  it("n'importe quel repas comble une petite faim, mais pas une soif", () => {
    const e = new Envies(() => 0);
    expect(e.suivante()).toBe('carotte');
    expect(e.donner('eau')).toBe(false);
    expect(e.donner('foin')).toBe(true);
    expect(e.donner('foin')).toBe(false);
  });
  it('après une balade, il a soif puis veut être brossé, sauf si c’est déjà fait', () => {
    const e = new Envies();
    e.suivante();
    e.apresBalade();
    expect(e.actuelle).toBeNull();
    expect(e.suivante()).toBe('eau');
    expect(e.donner('eau')).toBe(true);
    expect(e.suivante()).toBe('brosse');
    e.apresBalade();
    e.donner('eau');
    expect(e.suivante()).toBe('brosse');
    // Même quand il est comblé, une balade redonne soif, puis il redevient comblé
    const f = new Envies();
    for (let i = 0; i < ENVIES_PAR_PARTIE; i++) f.donner(f.suivante()!);
    f.apresBalade();
    expect(f.comble).toBe(false);
    f.donner(f.suivante()!);
    f.donner(f.suivante()!);
    expect(f.comble).toBe(true);
    // Comblé : il a sommeil une fois, puis ne demande plus rien
    expect(f.suivante()).toBe('dodo');
    f.donner('dodo');
    expect(f.suivante()).toBeNull();
    f.nouveauJour();
    expect(AU_HASARD).toContain(f.suivante());
  });
  it('un cheval déjà lavé ne demande plus la brosse, et un cheval tressé ne demande pas le peigne', () => {
    const e = new Envies();
    e.apresBalade();
    e.donner('laver');
    e.donner(e.suivante()!);
    expect(e.suivante()).not.toBe('brosse');
    for (let g = 0; g < 200; g++) expect(new Envies(() => (g % 100) / 100).suivante(['coiffer'])).not.toBe('coiffer');
  });
});

describe('amitié', () => {
  it('monte sans jamais redescendre', () => {
    let avant = 0;
    for (let p = 0; p < 500; p++) {
      const total = niveau(p) + progres(p);
      expect(total).toBeGreaterThanOrEqual(avant);
      expect(progres(p)).toBeLessThan(1);
      avant = total;
    }
    expect(niveau(seuil(3))).toBe(3);
    expect(niveau(seuil(3) - 1)).toBe(2);
  });
});

describe('sauvegarde', () => {
  it('se relit telle quelle', () => {
    const p = nouvellePartie();
    Object.assign(p.chevaux[0], { nom: 'Lune', silhouette: 'poney', robe: 'pie', criniere: 'arc-en-ciel', marques: ['balzanes', 'liste'], accessoires: ['selle', 'ailes'], teinte: 'bleu', amitie: 31 });
    expect(lirePartie(JSON.stringify(p))).toEqual(p);
  });
  it('se copie dans un code, et refuse un code abîmé', () => {
    const p = nouvellePartie();
    Object.assign(p.chevaux[0], { nom: 'Étoile', accessoires: ['tresses'], amitie: 12 });
    p.reglages.voix = 0.5;
    const code = coder(p);
    expect(decoder(`  ${code.slice(0, 20)}\n${code.slice(20)} `)).toEqual(p);
    for (const x of ['', 'bonjour', code.slice(0, 40), btoa('{"chevaux":[]}'), btoa('null')]) expect(decoder(x)).toBeNull();
  });
  it('des volumes impossibles reviennent au maximum', () => {
    const p = nouvellePartie();
    expect(lirePartie(JSON.stringify({ ...p, reglages: { voix: 7, bruits: 'fort' } })).reglages).toEqual({ voix: 1, bruits: 1 });
    expect(lirePartie(JSON.stringify({ ...p, reglages: { voix: 0, bruits: 0.3 } })).reglages).toEqual({ voix: 0, bruits: 0.3 });
  });
  it('repart sur un cheval valide si elle est vide ou abîmée', () => {
    for (const t of [null, '', '{', 'null', '[]', '{"chevaux":3}', '{"chevaux":[null,5]}']) expect(lirePartie(t)).toEqual(nouvellePartie());
    const p = lirePartie('{"version":1,"actif":"zzz","chevaux":[{"id":"a","robe":"licorne","criniere":7,"amitie":-4,"nom":"Étoile"}]}');
    expect(p.actif).toBe('a');
    expect(p.chevaux[0]).toMatchObject({ robe: 'alezan', criniere: 'dore', amitie: 0, silhouette: 'cheval', nom: 'Étoile' });
  });
});

describe('phrases', () => {
  it('sont identiques à la liste à enregistrer', () => {
    const liste = readFileSync('PHRASES-A-ENREGISTRER.md', 'utf8');
    for (const [code, texte] of Object.entries(PHRASES)) expect(liste).toContain(`| ${code} | ${texte} |`);
  });
});
