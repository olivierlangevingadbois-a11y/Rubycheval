import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PHRASES } from '../src/data/phrases';
import { niveau, progres, seuil } from '../src/model/amitie';
import { AU_HASARD, Envies, ENVIES_PAR_PARTIE } from '../src/model/envies';
import { AUTOCOLLANTS, PAGE } from '../src/data/autocollants';
import { LIEUX } from '../src/data/lieux';
import { ACCESSOIRES } from '../src/data/accessoires';
import { MAX_CHEVAUX, prochain, visite, visiteur } from '../src/model/ecurie';
import { aDecouvrir, avance, ouverts } from '../src/model/lieux';
import { MAX_PHOTOS, Photos } from '../src/model/photos';
import type { Coffre } from '../src/model/coffre';
import { coder, decoder, lirePartie, nouvellePartie, charger, plusRecente } from '../src/model/sauvegarde';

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
    for (let g = 0; g < 200; g++) {
      const e = new Envies(() => (g % 100) / 100);
      e.apresBalade();
      e.donner('laver');
      e.donner(e.suivante()!);
      expect(e.suivante()).not.toBe('brosse');
    }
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

describe('écurie', () => {
  it("accueille un cheval par palier d'amitié, jusqu'à six, sans jamais presser", () => {
    const p = nouvellePartie();
    p.chevaux[0].nom = 'Lune';
    const arrivees: number[] = [];
    for (let points = 0; points <= 400; points++) {
      p.chevaux[points % p.chevaux.length].amitie++;
      if (prochain(p) !== null) expect(prochain(p)).toBeLessThanOrEqual(1);
      if (!visite(p)) continue;
      arrivees.push(points + 1);
      const v = visiteur(p);
      expect(p.chevaux.map((c) => c.id)).not.toContain(v.id);
      expect(p.chevaux.map((c) => c.robe)).not.toContain(v.robe);
      p.chevaux.push({ ...v, nom: 'Ami' });
    }
    expect(arrivees).toEqual([8, 24, 48, 80, 120]);
    expect(p.chevaux.length).toBe(MAX_CHEVAUX);
    expect(prochain(p)).toBeNull();
    expect(lirePartie(JSON.stringify(p))).toEqual(p);
  });
  it('une ancienne partie très avancée voit arriver ses chevaux un par un', () => {
    const p = nouvellePartie();
    Object.assign(p.chevaux[0], { nom: 'Lune', amitie: 90 });
    for (let k = 0; k < 4; k++) {
      expect(visite(p)).toBe(true);
      p.chevaux.push({ ...visiteur(p), nom: 'Ami' });
    }
    expect(visite(p)).toBe(false);
    // Tant qu'un cheval n'a pas de nom, personne d'autre n'arrive
    expect(visite({ ...p, chevaux: [{ ...p.chevaux[0], nom: '', amitie: 500 }] })).toBe(false);
  });
});

describe('chemins de balade', () => {
  it("s'ouvrent un à un avec l'amitié de tous les chevaux, jamais en même temps qu'un cheval arrive", () => {
    const p = nouvellePartie();
    Object.assign(p.chevaux[0], { nom: 'Lune', amitie: 0 });
    p.chevaux.push({ ...visiteur(p), nom: 'Ami', amitie: 0 });
    const arrivees: number[] = [];
    for (let a = 0, n = 1; a <= 130; a++) {
      p.chevaux[a % 2].amitie++;
      if (ouverts(p).length > n) arrivees.push(a + 1);
      n = ouverts(p).length;
    }
    expect(arrivees).toEqual(LIEUX.slice(1).map((l) => l.seuil));
    for (const s of arrivees) for (let k = 1; k < 6; k++) expect(Math.abs(s - seuil(k))).toBeGreaterThan(6);
    expect(LIEUX.map((l) => avance(p, l))).toEqual([1, 1, 1, 1]);
  });
  it('un lieu est une surprise jusqu’à la première visite', () => {
    const p = nouvellePartie(), foret = LIEUX[1];
    expect(aDecouvrir(p, foret)).toBe(false);
    p.chevaux[0].amitie = foret.seuil;
    expect(LIEUX.map((l) => aDecouvrir(p, l))).toEqual([false, true, false, false]);
    p.autocollants.push('foret');
    expect(aDecouvrir(p, foret)).toBe(false);
  });
});

describe('album', () => {
  it('a un autocollant pour chaque sorte d’accessoire, sans doublon', () => {
    const ids: string[] = AUTOCOLLANTS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(PAGE + 15); // la deuxième page a trois rangées de six, dont trois places pour plus tard
    for (const l of LIEUX) if (l.id !== 'pre') expect(ids.slice(PAGE)).toContain(l.id);
    for (const { place } of ACCESSOIRES) if (place !== 'tresses' && place !== 'licol') expect(ids).toContain(place);
    expect(lirePartie(JSON.stringify({ ...nouvellePartie(), autocollants: ['pomme', 'pomme', 4] })).autocollants).toEqual(['pomme']);
  });
  /** Un coffre en mémoire. */
  const boite = () => {
    const m = new Map<string, string>([['partie', '{}']]);
    const coffre: Coffre = {
      lire: async (debut) => [...m].filter(([k]) => k.startsWith(debut)).sort(([x], [y]) => (x < y ? -1 : 1)),
      ecrire: (k, v) => void (v === null ? m.delete(k) : m.set(k, v)),
    };
    return { m, coffre };
  };
  const relire = async (c: Coffre) => { const a = new Photos(c); await a.charger(); return a.liste; };
  it('garde les photos dans l’ordre, et laisse partir la plus vieille quand il est plein', async () => {
    const { m, coffre } = boite(), a = new Photos(coffre);
    for (let i = 0; i < MAX_PHOTOS + 3; i++) a.ajouter(`data:image/${i}`, 1000); // même si l'heure ne bouge pas
    expect(a.liste.length).toBe(MAX_PHOTOS);
    expect(a.liste[0].image).toBe('data:image/3');
    expect(await relire(coffre)).toEqual(a.liste);
    a.enlever(a.liste[1].id);
    expect((await relire(coffre)).map((p) => p.image)).not.toContain('data:image/4');
    a.vider();
    expect([...m.keys()]).toEqual(['partie']);
  });
  it('reprend la sauvegarde la plus récente, où qu’elle soit', async () => {
    const vieille = '{"version":1}', un = '{"rang":1}', deux = '{"rang":2}';
    expect(plusRecente(vieille, null)).toBe(vieille); // une partie des premières versions
    expect(plusRecente(null, un)).toBe(un);
    expect(plusRecente(un, deux)).toBe(deux);
    expect(plusRecente(deux, un)).toBe(deux);
    expect(plusRecente('abîmé', un)).toBe(un);
    expect(plusRecente(null, null)).toBeNull();
    expect((await charger()).chevaux.length).toBe(1); // sans aucun stockage, on joue quand même
  });
});

describe('phrases', () => {
  it('sont identiques à la liste à enregistrer', () => {
    const liste = readFileSync('PHRASES-A-ENREGISTRER.md', 'utf8');
    for (const [code, texte] of Object.entries(PHRASES)) expect(liste).toContain(`| ${code} | ${texte} |`);
  });
});
