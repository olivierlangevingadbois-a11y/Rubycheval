// Joue au jeu construit (npm run apercu d'abord) et vérifie les enchaînements, en petit format.
// Usage : node scripts/jouer.mjs [essais séparés par des virgules]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/')(process.env.PLAYWRIGHT ?? 'playwright');
const page = new URL('../dist-apercu/index.html', import.meta.url).href;
let rates = 0;
const n = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'] });
const verif = (nom, ok, info = '') => (ok || rates++, console.log(ok ? '  ok  ' : 'ÉCHEC ', nom, info));
const ouvrir = async (ctx, req = 'nom=Lune') => {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => verif('erreur de page', false, e.message));
  await p.goto(`${page}?rapide&photos=0&q=3&${req}`);
  await p.click('#accueil:not([disabled])', { timeout: 40000 });
  await p.waitForSelector('#ui:not([hidden])', { state: 'attached' });
  return p;
};
const nouveau = () => n.newContext({ viewport: { width: 560, height: 350 } });
const amitie = (p) => p.evaluate(() => JSON.parse(localStorage.rubycheval ?? '{"chevaux":[{"amitie":0}]}').chevaux[0].amitie);
const attendre = (p, f, arg) => p.waitForFunction(f, arg, { timeout: 30000, polling: 100 }).then(() => true, () => false);
const plus = (p, v) => attendre(p, (v) => JSON.parse(localStorage.rubycheval ?? '{"chevaux":[{"amitie":0}]}').chevaux[0].amitie >= v, v);
const bouton = async (p, k) => { const b = await p.locator('#outils button').nth(k).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const clic = (p, ...liste) => p.evaluate((l) => l.forEach((x) => document.querySelector(x).click()), liste);
const cheval = (p) => p.evaluate(() => JSON.parse(localStorage.rubycheval).chevaux[0]);
const lieu = (p, l) => attendre(p, (l) => document.querySelector('#ui').dataset.lieu === l && !document.querySelector('#voile').classList.contains('ferme'), l);
const essais = {
  async balade() {
    const c = await nouveau(), p = await ouvrir(c, 'nom=Lune&envie=balade');
    await p.waitForSelector('#bulle.visible', { timeout: 30000 });
    await clic(p, '#bulle');
    verif('la bulle « balade » mène dehors', await lieu(p, 'balade'));
    verif('une main montre quoi faire', await attendre(p, () => document.querySelector('#main').classList.contains('visible')));
    await p.mouse.click(420, 170);
    verif('toucher le sol fait avancer le cheval', await attendre(p, () => balade.trajet.v > 0.5 && !document.querySelector('#main').classList.contains('visible')));
    await clic(p, '#allures button:nth-child(3)');
    // La suite se joue sans attendre l'affichage : on avance le temps nous-mêmes
    const r = await p.evaluate(() => {
      const { trajet: t, tresors, animaux } = balade, dit = new Set(), g = balade.l.cheval().groupe;
      const jouer = (fin, max = 40) => {
        for (let s = 0; s < max && !fin(); s += 0.033) {
          balade.avancer(0.033);
          dit.add(document.querySelector('#legende').textContent.replaceAll('\u00a0', ' '));
          if (![g.position.x, g.position.y, g.position.z, g.rotation.y].every(Number.isFinite)) throw new Error('position perdue');
        }
        return fin();
      };
      const pris = tresors.liste.map((x) => { t.aller(x.x, x.z); return jouer(() => x.pris === 1); });
      const arc = document.querySelector('#legende').textContent;
      const vus = animaux.betes.map((b) => { t.aller(b.x, b.z); jouer(() => !t.cible); return jouer(() => b.etat !== 'libre' || b.repos > 0, 20); });
      t.aller(13, 9);
      jouer(() => !t.cible);
      const mouille = g.position.y < -0.2;
      jouer(() => false, 9);
      const broute = balade.l.vie().broute || balade.arret > 3.5;
      t.aller(-2, -13);
      jouer(() => !t.cible && !t.saut);
      return { pris: pris.every(Boolean), vus: vus.every(Boolean), arc, mouille, broute, dit: [...dit], fers: document.querySelectorAll('#fers .trouve').length };
    });
    verif('tous les trésors se ramassent', r.pris && r.fers === 5, JSON.stringify(r.fers));
    verif("le dernier fer fait apparaître l'arc-en-ciel", r.arc.includes('arc-en-ciel') || r.dit.some((x) => x.includes('arc-en-ciel')), r.arc);
    verif('tous les animaux disent bonjour', r.vus && ['lapin', 'canards', 'papillon', 'renard', 'chevreuil'].every((x) => r.dit.some((y) => y.includes(x))), r.dit.join(' · '));
    verif('il saute, patauge et broute', r.dit.includes('Hop !') && r.mouille && r.broute, JSON.stringify([r.mouille, r.broute]));
    await p.evaluate(() => { balade.versGrange = true; balade.trajet.aller(-6, -21.6); });
    verif('la grange ramène à la stalle', await lieu(p, 'stalle'));
    const x = await cheval(p);
    verif("la balade nourrit l'amitié", x.amitie >= 17, String(x.amitie));
    verif('au retour, il a soif', await attendre(p, () => document.querySelector('#bulle').getAttribute('aria-label')?.includes("Seau d'eau")));
    const droit = await p.evaluate(() => { const g = balade.l.cheval().groupe; return [g.position.length(), g.rotation.x, balade.l.vie().vitesse].every((v) => v === 0); });
    verif('le cheval est bien remis dans sa stalle', droit);
    await clic(p, '#balade');
    verif('on peut repartir aussitôt', await lieu(p, 'balade') && (await p.locator('#fers .trouve').count()) === 0);
    await p.evaluate(() => dispatchEvent(new Event('retour')));
    verif('le bouton retour de la tablette ramène aussi', await lieu(p, 'stalle'));
  },
  async creation() {
    const c = await nouveau(), p = await ouvrir(c, '');
    verif('sans cheval, le jeu commence par la création', await lieu(p, 'pre') && !(await p.locator('#maison').isVisible()));
    await p.evaluate(() => dispatchEvent(new Event('retour')));
    await clic(p, '#choix button:nth-child(1)', '#suivant', '#choix button:nth-child(6)', '#suivant', '#choix button:nth-child(8)', '#suivant', '#choix button:nth-child(2)', '#choix button:nth-child(3)', '#suivant');
    verif('impossible de finir sans nom', !(await p.locator('#suivant').isVisible()));
    await clic(p, '#choix button:last-child');
    await p.fill('#clavier input', 'Prince des bois et du vent');
    await p.press('#clavier input', 'Enter');
    verif('un nom tapé au clavier est gardé', await attendre(p, () => document.querySelector('#plaque').textContent.startsWith('Prince des')), (await cheval(p)).nom);
    await clic(p, '#precedent', '#suivant', '#choix button:nth-child(3)', '#suivant');
    verif('après la création, on arrive dans la stalle', await lieu(p, 'stalle'));
    const x = await cheval(p);
    verif('le cheval créé est sauvegardé', [x.nom, x.silhouette, x.robe, x.criniere, x.marques.join()].join(' ') === 'Lune poney pie arc-en-ciel liste,balzanes', JSON.stringify(x));
    await p.close();
    const q = await ouvrir(c, '');
    verif('la fois suivante, on va droit à la stalle', await lieu(q, 'stalle'));
  },
  async ancienne() {
    const c = await nouveau();
    await c.addInitScript(() => localStorage.rubycheval ??= '{"version":1,"actif":"cheval-1","chevaux":[{"id":"cheval-1","silhouette":"poney","robe":"noir","criniere":"rose","amitie":17}]}');
    const p = await ouvrir(c, '');
    verif('un cheval déjà là ne demande que son nom', (await p.locator('#choix button').count()) === 9);
    await clic(p, '#choix button:nth-child(8)', '#suivant');
    await lieu(p, 'stalle');
    const x = await cheval(p);
    verif('il garde son look et son amitié', [x.nom, x.silhouette, x.robe, x.criniere, x.amitie].join(' ') === 'Fraise poney noir rose 17', JSON.stringify(x));
  },
  async sellerie() {
    const p = await ouvrir(await nouveau());
    await clic(p, '#sellerie');
    verif('on entre dans la sellerie', await lieu(p, 'sellerie'));
    for (let t = 1; t <= 4; t++) {
      await clic(p, `#themes button:nth-child(${t})`);
      const n = await p.locator('#choix button').count();
      for (let i = 1; i <= n; i++) await clic(p, `#choix button:nth-child(${i})`);
    }
    await clic(p, '#themes button:nth-child(5)', '#choix button:nth-child(4)');
    const x = await cheval(p);
    verif('on peut tout essayer, un seul par place', x.accessoires.join() === 'corne,ailes,couronne,lunettes,licol,fleurs,couverture' && x.teinte === 'bleu', x.accessoires.join());
    await p.mouse.move(280, 120); await p.mouse.down(); await p.mouse.move(420, 125, { steps: 4 }); await p.mouse.up();
    await clic(p, '#themes button:nth-child(4)', '#choix button:nth-child(3)');
    verif('toucher un accessoire porté l’enlève', !(await cheval(p)).accessoires.includes('couverture'));
    await clic(p, '#maison');
    verif('la maison ramène à la stalle', await lieu(p, 'stalle'));
    await p.mouse.click(...(await bouton(p, 0)));
    verif('le cheval habillé mange encore', await plus(p, 1), await amitie(p));
  },
  async brosse() {
    const p = await ouvrir(await nouveau(), 'nom=Lune&envie=brosse&porte=selle');
    await p.waitForSelector('#bulle.visible');
    await p.mouse.move(...(await bouton(p, 4))); await p.mouse.down(); await p.mouse.move(215, 170); await p.mouse.up();
    verif('la brosse reste en main une fois lâchée', (await p.locator('#outils button').nth(4).getAttribute('aria-pressed')) === 'true');
    await p.mouse.move(230, 120); await p.mouse.down();
    for (let k = 0; k < 3 && (await amitie(p)) < 3; k++) for (let y = 110; y < 265; y += 16) { await p.mouse.move(225, y); await p.mouse.move(350, y + 8, { steps: 7 }); }
    await p.mouse.up();
    verif('brosser enlève la boue et comble l’envie', await plus(p, 3), await amitie(p));
  },
  async repas() {
    const c = await nouveau(), p = await ouvrir(c, 'nom=Lune&envie=carotte&criniere=violet');
    await p.waitForSelector('#bulle.visible');
    await p.mouse.move(...(await bouton(p, 1))); await p.mouse.down(); await p.mouse.move(500, 60, { steps: 3 }); await p.mouse.up();
    verif('une pomme lâchée loin va quand même au cheval', await plus(p, 3), await amitie(p));
    await p.mouse.click(...(await bouton(p, 0))); await p.waitForTimeout(1300); await p.mouse.click(...(await bouton(p, 2)));
    verif('deux repas de suite ne se bloquent pas', await plus(p, 5), await amitie(p));
    await p.mouse.move(...(await bouton(p, 0))); await p.mouse.down(); await p.mouse.move(280, 200, { steps: 2 }); await p.mouse.move(...(await bouton(p, 3))); await p.mouse.up();
    await p.waitForTimeout(1500);
    verif('rapporter l’objet dans la barre le range', (await amitie(p)) === 5 && !(await p.locator('#outils [aria-pressed=true]').count()), await amitie(p));
    await p.close();
    const q = await ouvrir(c);
    verif('la sauvegarde revient à la réouverture', (await q.evaluate(() => localStorage.rubycheval)).match(/"criniere":"violet".*"amitie":5/) !== null);
    await q.close();
  },
  async lieux() {
    const p = await ouvrir(await nouveau());
    await p.mouse.click(...(await bouton(p, 3)));
    await p.waitForTimeout(800);
    await clic(p, '#look'); await p.waitForSelector('#ui[data-lieu=pre]', { state: 'attached' });
    verif('quitter pendant que le cheval boit ne bloque rien', !(await p.locator('#outils [aria-pressed=true]').count()));
    await p.waitForTimeout(600);
    await clic(p, '#themes button:nth-child(1)', '#choix button:nth-child(1)', '#themes button:nth-child(2)', '#choix button:nth-child(6)');
    await p.evaluate(() => dispatchEvent(new Event('retour')));
    verif('le bouton retour ramène à la stalle', await attendre(p, () => document.querySelector('#ui').dataset.lieu === 'stalle'));
    verif('le nouveau look est sauvegardé', (await p.evaluate(() => localStorage.rubycheval)).includes('"silhouette":"poney","robe":"pie","criniere":"brun"'));
    await p.waitForTimeout(500);
    await p.mouse.click(...(await bouton(p, 3)));
    verif('le poney boit', await plus(p, 1), await amitie(p));
  },
};
await Promise.all(Object.entries(essais).filter(([k]) => !process.argv[2] || process.argv[2].split(',').includes(k)).map(([k, f]) => f().catch((e) => verif(k, false, e.message.slice(0, 200)))));
await n.close();
process.exitCode = rates ? 1 : 0;
