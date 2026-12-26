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
  await p.goto(`${page}?rapide&photos=0&q=3&${/(jour|decor)=/.test(req) ? '' : 'jour=2026-07-01&'}${req}`); // un jour sans fête
  await p.click('#accueil:not([disabled])', { timeout: 40000 });
  await p.waitForSelector('#ui:not([hidden])', { state: 'attached' });
  return p;
};
const nouveau = (width = 560, height = 350) => n.newContext({ viewport: { width, height } });
const amitie = (p) => p.evaluate(() => JSON.parse(localStorage.rubycheval ?? '{"chevaux":[{"amitie":0}]}').chevaux[0].amitie);
const attendre = (p, f, arg, timeout = 30000) => p.waitForFunction(f, arg, { timeout, polling: 100 }).then(() => true, () => false);
const plus = (p, v) => attendre(p, (v) => JSON.parse(localStorage.rubycheval ?? '{"chevaux":[{"amitie":0}]}').chevaux[0].amitie >= v, v);
const bouton = async (p, k) => { const b = await p.locator('#outils .outil').nth(k).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const clic = (p, ...liste) => p.evaluate((l) => l.forEach((x) => document.querySelector(x).click()), liste);
const cheval = (p) => p.evaluate(() => JSON.parse(localStorage.rubycheval).chevaux[0]);
const lieu = (p, l) => attendre(p, (l) => document.querySelector('#ui').dataset.lieu === l && !document.querySelector('#voile').classList.contains('ferme'), l);
/** Position à l'écran d'un point du monde calculé dans la page. */
const point = (p, f, arg) => p.evaluate(([f, arg]) => {
  const v = new Function('arg', 'return (' + f + ')(arg)')(arg).project(jeu.vue.camera);
  return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
}, [f.toString(), arg]);
const prendre = async (p, nom) => {
  if (!(await p.locator(`#outils [aria-label="${nom}"]`).isVisible())) await clic(p, '#outils .page');
  const b = await p.locator(`#outils [aria-label="${nom}"]`).boundingBox();
  await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await p.waitForTimeout(1600); // la caméra se place
};
const libre = (p) => attendre(p, () => !jeu.soins.occupe);
const dit = (p, texte) => attendre(p, (t) => document.querySelector('#legende').textContent.replaceAll('\u00a0', ' ').includes(t), texte);
const sauve = (p) => p.evaluate(() => JSON.parse(localStorage.rubycheval));
/** Visite un lieu de balade : tout ramasser, dire bonjour à tout le monde, faire le tour, rentrer. */
const visiter = (id, rang, animaux) => async () => {
  const c = await nouveau();
  await c.addInitScript(() => localStorage.rubycheval ??= '{"version":1,"actif":"cheval-1","chevaux":[{"id":"cheval-1","nom":"Lune","amitie":66},{"id":"cheval-2","nom":"Biscuit","amitie":0}]}');
  const p = await ouvrir(c, 'lieu=stalle');
  await lieu(p, 'stalle');
  await clic(p, '#balade');
  await p.locator('#chemins button').nth(rang).click();
  verif(`${id} : la carte mène au bon endroit`, (await lieu(p, 'balade')) && (await p.evaluate(() => balade.lieu)) === id && !(await p.locator('#chemins').isVisible()));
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
    t.allure = 2;
    const pris = tresors.liste.map((x) => { t.aller(x.x, x.z); return jouer(() => x.pris === 1); });
    const vus = animaux.betes.map((b) => [1, 2, 3].some(() => { t.aller(b.x, b.z); jouer(() => !t.cible); return jouer(() => b.etat !== 'libre' || b.repos > 0, 8); })); // s'il s'est éloigné, on y retourne
    const { etang } = t.terrain;
    t.aller(...(etang ? [etang.x, etang.z] : [2, 32]));
    jouer(() => !t.cible);
    const fond = g.position.y;
    jouer(() => false, 8);
    for (const i of [30, 80, 130, 175]) { t.aller(...t.terrain.chemin[i % t.terrain.chemin.length]); jouer(() => !t.cible); }
    return { pris: pris.every(Boolean), vus: vus.every(Boolean), fond, dit: [...dit], fers: document.querySelectorAll('#fers .trouve').length };
  });
  verif(`${id} : tous les trésors se ramassent`, r.pris && r.fers === 5, String(r.fers));
  verif(`${id} : tous les animaux disent bonjour`, r.vus && animaux.every((x) => r.dit.some((y) => y.includes(x))), r.dit.join(' · '));
  verif(`${id} : il saute, et l'eau est ${id === 'neige' ? 'gelée' : 'peu profonde'}`, r.dit.includes('Hop !') && (id === 'neige' ? Math.abs(r.fond) < 0.05 : r.fond < -0.2 && r.fond > -0.7), String(r.fond));
  await p.evaluate(() => { balade.versGrange = true; balade.trajet.aller(-6, -21.6); });
  verif(`${id} : la maison ramène à la stalle`, await lieu(p, 'stalle'));
  verif(`${id} : les autocollants sont gagnés`, await attendre(p, (id) => JSON.parse(localStorage.rubycheval).autocollants.includes(id), id), (await sauve(p)).autocollants.join());
  await clic(p, '#balade');
  verif(`${id} : ce chemin n'est plus une surprise`, !(await p.locator('#chemins button').nth(rang).locator('svg').count()));
};
const essais = {
  foret: visiter('foret', 1, ['écureuil', 'hérisson', 'hibou', 'chevreuil', 'renard']),
  plage: visiter('plage', 2, ['crabe', 'tortue', 'dauphins']),
  neige: visiter('neige', 3, ['pingouins', 'renne', 'bonhomme', 'lapin']),
  async chemins() {
    const c = await nouveau();
    await c.addInitScript(() => localStorage.rubycheval ??= '{"version":1,"actif":"cheval-1","chevaux":[{"id":"cheval-1","nom":"Lune","amitie":15},{"id":"cheval-2","nom":"Biscuit","amitie":0}]}');
    const p = await ouvrir(c, 'lieu=stalle');
    await lieu(p, 'stalle');
    await clic(p, '#balade');
    verif('avec un seul chemin ouvert, on part tout droit dans le pré', (await lieu(p, 'balade')) && (await p.evaluate(() => balade.lieu)) === 'pre');
    await clic(p, '#maison');
    await lieu(p, 'stalle');
    verif("à 16 points d'amitié, la forêt s'ouvre et on le dit", await dit(p, 'Un nouveau chemin est ouvert'));
    verif('le bouton de balade brille', (await p.locator('#balade[data-cadeau]').count()) === 1);
    await clic(p, '#balade');
    const cartes = () => p.evaluate(() => [...document.querySelectorAll('#chemins button')].map((b) => (b.className || (b.innerHTML ? 'nouveau' : 'ouvert'))).join());
    verif('on choisit où aller', (await p.locator('#chemins').isVisible()) && (await cartes()) === 'ouvert,nouveau,ferme,ferme', await cartes());
    await p.locator('#chemins button').nth(2).click();
    verif('un chemin fermé explique comment l’ouvrir', (await dit(p, 'ce chemin va')) && (await p.evaluate(() => document.querySelector('#ui').dataset.lieu)) === 'stalle');
    await p.evaluate(() => dispatchEvent(new Event('retour')));
    verif('le bouton retour referme le choix', !(await p.locator('#chemins').isVisible()) && (await p.locator('#balade').isVisible()));
  },
  async cour() {
    const c = await nouveau();
    await c.addInitScript(() => localStorage.rubycheval ??= '{"version":1,"actif":"cheval-1","chevaux":[{"id":"cheval-1","nom":"Lune","robe":"palomino","amitie":7}]}');
    let p = await ouvrir(c, 'envie=carotte');
    verif('avec un seul cheval, on va droit à la stalle', await lieu(p, 'stalle'));
    await p.waitForSelector('#bulle.visible');
    await prendre(p, 'Carotte');
    verif("à 8 points d'amitié, un nouveau cheval s'annonce", await attendre(p, () => document.querySelector('#maison').hasAttribute('data-cadeau')));
    verif('et on le dit', await dit(p, 'Un nouveau cheval'));
    await clic(p, '#maison');
    await lieu(p, 'cour');
    const boxes = () => p.evaluate(() => [...document.querySelectorAll('#boxes button')].map((b) => b.className).join());
    verif('il attend dans la cour, à côté du premier', (await boxes()) === 'cheval,visiteur', await boxes());
    // On touche pour vrai : le bouton doit être bien placé sur le box
    const toucher = async (k) => { const b = await p.locator('#boxes button').nth(k).boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height * 0.4); };
    await toucher(1);
    await lieu(p, 'pre');
    verif('sa robe est différente', (await p.evaluate(() => jeu.ami.robe)) !== 'palomino');
    await clic(p, '#precedent');
    verif("on peut changer d'avis : rien n'est perdu", (await lieu(p, 'cour')) && (await sauve(p)).chevaux.length === 1 && (await boxes()) === 'cheval,visiteur');
    await toucher(1);
    await lieu(p, 'pre');
    await clic(p, '#choix button:nth-child(2)', '#suivant', '#choix button:nth-child(6)', '#suivant', '#suivant', '#suivant', '#choix button:nth-child(7)', '#suivant');
    await lieu(p, 'stalle');
    let x = await sauve(p);
    verif('le nouveau cheval est adopté', x.chevaux.length === 2 && x.actif === 'cheval-2' && x.chevaux[1].nom === 'Biscuit' && x.chevaux[1].robe === 'pie' && x.autocollants.includes('adoption'), JSON.stringify(x.chevaux[1]));
    verif('la maison est là, et ne brille plus', (await p.locator('#maison').isVisible()) && !(await p.locator('#maison[data-cadeau]').count()));
    await clic(p, '#maison');
    await lieu(p, 'cour');
    verif('le prochain box montre un cœur', (await boxes()) === 'cheval,cheval,prochain', await boxes());
    await toucher(0);
    await lieu(p, 'stalle');
    verif('on retrouve le premier cheval', (await p.locator('#plaque').textContent()) === 'Lune' && (await sauve(p)).actif === 'cheval-1');
    const avant = (await sauve(p)).chevaux.map((h) => h.amitie);
    await prendre(p, 'Pomme');
    await plus(p, avant[0] + 1);
    x = await sauve(p);
    verif("chacun garde sa propre amitié", x.chevaux[0].amitie > avant[0] && x.chevaux[1].amitie === avant[1], x.chevaux.map((h) => h.amitie).join());
    await p.close();
    p = await ouvrir(c, '');
    verif('la fois suivante, on arrive dans la cour', await lieu(p, 'cour'));
    await p.evaluate(() => dispatchEvent(new Event('retour')));
    verif('le bouton retour mène au dernier cheval', (await lieu(p, 'stalle')) && (await p.locator('#plaque').textContent()) === 'Lune');
  },
  async album() {
    const c = await nouveau();
    await c.addInitScript(() => localStorage.rubycheval ??= '{"version":1,"actif":"cheval-1","chevaux":[{"id":"cheval-1","nom":"Lune"}]}');
    let p = await ouvrir(c, 'envie=carotte');
    await p.waitForSelector('#bulle.visible');
    await prendre(p, 'Carotte');
    verif('la première carotte donne un autocollant', await attendre(p, () => jeu.partie.autocollants.join() === 'carotte'));
    verif('il apparaît, puis la voix le dit', (await dit(p, 'Un nouvel autocollant')) && (await p.locator('#gain canvas').count()) === 1);
    await attendre(p, () => !jeu.soins.occupe);
    await clic(p, '#maison');
    await lieu(p, 'cour');
    await clic(p, '#ouvrir-album');
    verif("l'album montre 30 places, dont une gagnée", await attendre(p, () => document.querySelectorAll('#livre canvas').length === 30 && document.querySelectorAll('#livre button:not([aria-label$="trouver"])').length === 1, null, 80000)); // sans carte graphique, les 30 dessins prennent du temps
    await p.locator('#livre button').first().click();
    verif('toucher un autocollant redit sa phrase', await dit(p, 'Il adore les carottes'));
    await p.evaluate(() => dispatchEvent(new Event('retour')));
    verif("le bouton retour ferme l'album", (await p.locator('#boxes button').first().isVisible()) && !(await p.locator('#album').isVisible()));
    await clic(p, '#photographe');
    verif('on entre dans le studio photo', await lieu(p, 'photo'));
    await clic(p, '#choix button:nth-child(4)', '#themes button:nth-child(2)', '#choix button:nth-child(4)');
    await p.waitForTimeout(400);
    await p.locator('#declic').click();
    const cles = () => p.evaluate(() => new Promise((fini) => { const d = indexedDB.open('rubycheval'); d.onsuccess = () => { const r = d.result.transaction('tout').objectStore('tout').count(IDBKeyRange.bound('photo-', 'photo-z')); r.onsuccess = () => { d.result.close(); fini(r.result); }; }; }));
    verif('la photo est gardée', (await cles()) === 1 && (await dit(p, 'Quelle belle photo')));
    await clic(p, '#maison');
    await lieu(p, 'cour');
    verif('le cheval est redescendu', (await p.evaluate(() => jeu.cheval().groupe.position.y)) === 0);
    await p.close();
    p = await ouvrir(c, 'lieu=balade');
    await lieu(p, 'balade');
    await p.waitForTimeout(700);
    await p.locator('#declic').click();
    verif('on peut aussi prendre une photo en balade', (await cles()) === 2, String(await cles()));
    await p.evaluate(() => jeu.album.ouvrir('photos'));
    verif("les photos sont dans l'album", (await p.locator('.cliche').count()) === 2);
    await p.locator('.cliche').first().click();
    await p.locator('#jeter').click();
    verif('jeter demande un deuxième toucher', (await cles()) === 2);
    await p.locator('#jeter').click();
    verif('puis la photo est enlevée', (await cles()) === 1 && (await p.locator('.cliche').count()) === 1);
  },
  async laver() {
    const p = await ouvrir(await nouveau(), 'nom=Lune&envie=laver&porte=selle');
    await p.waitForSelector('#bulle.visible');
    verif('la barre montre d\'elle-même les outils de soin', await p.locator('#outils [aria-label="Éponge"]').isVisible());
    await prendre(p, 'Éponge');
    const frotter = async (fin) => {
      for (let k = 0; k < 5 && !(await p.evaluate(fin)); k++)
        for (const y of [0.2, 0.08, -0.04, -0.16]) {
          const [a, b] = [await point(p, (y) => jeu.cheval().os.corps.position.clone().add({ x: 0.25, y, z: 0.45 }), y), await point(p, (y) => jeu.cheval().os.corps.position.clone().add({ x: 0.25, y, z: -0.5 }), y)];
          await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(...b, { steps: 9 }); await p.mouse.up();
        }
      return p.evaluate(fin);
    };
    verif("l'éponge fait de la mousse, puis devient une douche", await frotter(() => !!jeu.soins.a?.geste?.douche));
    await frotter(() => !!jeu.soins.a?.geste?.bout || !jeu.soins.a?.geste);
    verif('une fois rincé, il est propre et content', (await plus(p, 3)) && (await p.evaluate(() => jeu.cheval().salete())) === 0, await amitie(p));
    verif('la mousse a disparu', (await libre(p)) && (await p.evaluate(() => !jeu.cheval().groupe.children.some((o) => o.isInstancedMesh))));
  },
  async sabots() {
    const p = await ouvrir(await nouveau(), 'nom=Lune&envie=sabots&silhouette=poney');
    await p.waitForSelector('#bulle.visible');
    await prendre(p, 'Cure-pied');
    verif('une main montre la patte', await attendre(p, () => document.querySelector('#main').classList.contains('visible')));
    const sabot = () => point(p, () => { const o = jeu.cheval().os.sabotArG; return o.localToWorld(o.position.clone().set(0, -0.15, 0.03)); });
    await p.mouse.click(...(await sabot()));
    verif('toucher une patte la soulève', await attendre(p, () => jeu.vie().patteLevee && jeu.vie().patte === 'ArG'));
    for (let i = 0; i < 5; i++) await p.mouse.click(...(await sabot()));
    verif('le caillou tombe', (await plus(p, 3)) && (await dit(p, 'le caillou est parti')), await amitie(p));
    verif('la patte est reposée', (await libre(p)) && (await attendre(p, () => jeu.vie().patteAuSol)));
  },
  async stalle() {
    const p = await ouvrir(await nouveau(), 'nom=Lune');
    await lieu(p, 'stalle');
    await prendre(p, 'Pelle');
    const tas = (i) => point(p, (i) => jeu.crottins.tas[i].o.position.clone(), i);
    await p.mouse.click(...(await tas(0)));
    await attendre(p, () => jeu.crottins.tas[0].t === 1);
    await clic(p, '#sellerie');
    await lieu(p, 'sellerie');
    await clic(p, '#maison');
    await lieu(p, 'stalle');
    verif('partir au milieu ne perd rien : il en reste deux', (await p.evaluate(() => jeu.crottins.tas.length)) === 2);
    await attendre(p, () => Math.abs(jeu.vue.zoom - jeu.vue.zoomVoulu) < 0.01); // la caméra se place
    await p.mouse.click(...(await tas(1)));
    verif('toucher un crottin suffit, sans prendre la pelle', await attendre(p, () => jeu.soins.outil === 'stalle'));
    for (const i of [0, 1]) { await p.waitForTimeout(1200); if (await p.evaluate((i) => jeu.crottins.tas[i]?.t < 0, i)) await p.mouse.click(...(await tas(i))); }
    verif('la stalle est propre, avec de la paille fraîche', (await plus(p, 1)) && (await dit(p, 'De la paille toute propre')) && (await p.evaluate(() => !jeu.crottins.tas.length && !!jeu.crottins.paille)), await amitie(p));
  },
  async coiffer() {
    const c = await nouveau(), p = await ouvrir(c, 'nom=Lune&criniere=rose');
    await lieu(p, 'stalle');
    const meche = (k) => point(p, (k) => jeu.soins.a.geste.meches[k].clone(), k);
    await prendre(p, 'Peigne');
    await p.mouse.click(...(await meche(2)));
    await clic(p, '#outils .page');
    const b = await p.locator('#outils [aria-label="Pomme"]').boundingBox();
    await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    verif('changer d\'outil au milieu ne garde pas de tresse', (await plus(p, 1)) && !(await cheval(p)).accessoires.includes('tresses'));
    await prendre(p, 'Peigne');
    for (let k = 0; k < 30 && (await p.evaluate(() => jeu.soins.a?.geste && jeu.soins.a.geste.n < 5)); k++) await p.mouse.click(...(await meche(1 + (k % 5))));
    verif('cinq tresses, et elles sont gardées', (await plus(p, 2)) && (await cheval(p)).accessoires.includes('tresses'), (await cheval(p)).accessoires.join());
  },
  async poulain() {
    const c = await nouveau();
    await c.addInitScript(() => localStorage.rubycheval ??= '{"version":1,"actif":"cheval-2","chevaux":[{"id":"cheval-1","nom":"Lune","amitie":20},{"id":"cheval-2","nom":"Biscuit","silhouette":"poney","robe":"pie","amitie":9,"accessoires":["corne","selle"]}]}');
    let p = await ouvrir(c, 'lieu=stalle&envie=carotte');
    await lieu(p, 'stalle');
    await p.waitForSelector('#bulle.visible');
    verif('pas de surprise avant 30 points', !(await p.locator('#dodo[data-cadeau]').count()));
    await prendre(p, 'Carotte');
    verif("à 30 points d'amitié, une surprise s'annonce", await dit(p, 'Une surprise arrive bientôt'));
    verif('le bouton du dodo brille', (await p.locator('#dodo[data-cadeau]').count()) === 1);
    await clic(p, '#dodo');
    await p.waitForSelector('#soleil.visible', { timeout: 30000 });
    await clic(p, '#soleil');
    verif('au matin, un bébé est né', (await dit(p, 'Un bébé poulain est né')) && (await p.evaluate(() => jeu.petit.groupe.visible && jeu.petit.cheval.anatomie.hauteur < jeu.cheval().anatomie.hauteur * 0.75)));
    verif("c'est tout de suite sauvegardé", (await sauve(p)).poulain?.maman === 'cheval-2' && !(await p.locator('#dodo[data-cadeau]').count()));
    // On quitte le jeu avant de le nommer : au retour, il attend toujours son nom
    await p.close();
    p = await ouvrir(c, 'lieu=stalle');
    verif('Ruby choisit ses couleurs et son nom', (await lieu(p, 'pre')) && (await dit(p, 'la couleur du bébé')) && (await p.evaluate(() => jeu.ami.id)) === 'poulain');
    verif('pas de choix entre poney et cheval', (await p.locator('#themes button').count()) === 4 && !(await p.locator('#precedent').isVisible()));
    await clic(p, '#choix button:nth-child(5)', '#suivant', '#choix button:nth-child(5)', '#suivant', '#suivant');
    verif('il lui faut un nom', !(await p.locator('#suivant').isVisible()));
    await clic(p, '#choix button:nth-child(5)', '#suivant');
    await lieu(p, 'stalle');
    let x = await sauve(p);
    verif('le bébé est prêt, et sa maman reste la même', x.poulain.nom === 'Flocon' && x.poulain.robe === 'palomino' && x.poulain.criniere === 'rose' && x.actif === 'cheval-2' && x.chevaux.length === 2 && x.chevaux[1].robe === 'pie' && (await p.locator('#plaque').textContent()) === 'Biscuitet Flocon', JSON.stringify(x.poulain));
    verif('on apprend un mot', await dit(p, 'un poulain'));
    await attendre(p, () => jeu.petit.vie.vitesse === 0);
    await p.mouse.click(...(await point(p, () => { const { cheval: c } = jeu.petit; return c.os.tete.getWorldPosition(c.groupe.position.clone()); })));
    verif('on lui fait un câlin', (await dit(p, 'Un câlin pour le bébé')) && (await attendre(p, () => JSON.parse(localStorage.rubycheval).autocollants.includes('poulain-calin'))));
    const place = () => p.evaluate(() => jeu.petit.groupe.position.z);
    await prendre(p, 'Brosse');
    verif('il recule pendant le brossage', (await attendre(p, () => jeu.petit.groupe.position.z < -1.4)), String(await place()));
    await clic(p, '#look');
    await lieu(p, 'pre');
    await clic(p, '#themes button:last-child');
    verif('on peut changer ses couleurs plus tard', (await p.evaluate(() => jeu.ami.id)) === 'poulain' && (await p.locator('#themes button').count()) === 5);
    await clic(p, '#choix button:nth-child(3)', '#themes button:first-child');
    x = await sauve(p);
    verif('et revenir à sa maman', x.poulain.robe === 'noir' && x.chevaux[1].robe === 'pie' && (await p.evaluate(() => jeu.ami.id)) === 'cheval-2');
    await clic(p, '#themes button:last-child', '#maison');
    verif('la maison ramène chez la maman', (await lieu(p, 'stalle')) && (await p.evaluate(() => jeu.ami.id === 'cheval-2' && jeu.petit.groupe.visible)));
    await clic(p, '#balade');
    await p.locator('#chemins button').nth(0).click();
    await lieu(p, 'balade');
    const r = await p.evaluate(() => {
      const { trajet: t } = balade, dit = new Set(), s = jeu.petit.suiveur;
      let loin = 0, air = 0;
      const jouer = (fin, max = 40) => { for (let k = 0; k < max && !fin(); k += 0.033) { balade.avancer(0.033); loin = Math.max(loin, Math.hypot(s.x - t.x, s.z - t.z)); air = Math.max(air, jeu.petit.groupe.position.y - t.terrain.hauteur(s.x, s.z)); dit.add(document.querySelector('#legende').textContent.replaceAll('\u00a0', ' ')); } };
      t.allure = 2;
      for (const i of [30, 80, 130, 175]) { t.aller(...t.terrain.chemin[i % t.terrain.chemin.length]); jouer(() => !t.cible); }
      jouer(() => false, 12);
      return { loin, air, dit: [...dit], pres: Math.hypot(s.x - t.x, s.z - t.z) };
    });
    verif('en balade, il suit sa maman et saute comme elle', r.loin < 5 && r.pres < 3 && r.air > 0.4 && ['vient avec nous', 'saute comme sa maman'].every((m) => r.dit.some((y) => y.includes(m))), JSON.stringify(r));
    await clic(p, '#maison');
    await lieu(p, 'stalle');
    verif('un autocollant de plus au retour', await attendre(p, () => JSON.parse(localStorage.rubycheval).autocollants.includes('poulain-balade')));
    await clic(p, '#maison');
    await lieu(p, 'cour');
    verif('dans la cour, il attend devant le box de sa maman', (await p.locator('#boxes .bebe').textContent()) === 'Flocon');
    await clic(p, '#boxes button:nth-child(1)');
    await lieu(p, 'stalle');
    verif("il n'est pas chez l'autre cheval", await p.evaluate(() => jeu.ami.id === 'cheval-1' && !jeu.petit));
    await clic(p, '#maison');
    await lieu(p, 'cour');
    const b = await p.locator('#boxes .bebe').boundingBox();
    await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    verif('le toucher mène chez sa maman', (await lieu(p, 'stalle')) && (await p.evaluate(() => jeu.ami.id === 'cheval-2' && !!jeu.petit)));
  },
  async spectacle() {
    const c = await nouveau();
    await c.addInitScript(() => localStorage.rubycheval ??= '{"version":1,"actif":"cheval-2","chevaux":[{"id":"cheval-1","nom":"Lune","amitie":1},{"id":"cheval-2","nom":"Biscuit","silhouette":"poney","robe":"pie","amitie":7,"accessoires":["selle"]}],"poulain":{"id":"poulain","nom":"Flocon","maman":"cheval-2"}}');
    const p = await ouvrir(c, 'lieu=cour');
    await lieu(p, 'cour');
    await clic(p, '#spectacle');
    verif('le chapiteau mène au spectacle', (await lieu(p, 'piste')) && (await dit(p, 'Bienvenue au spectacle')) && (await p.locator('#bas-piste.numeros button').count()) === 3 && (await p.evaluate(() => jeu.petit.groupe.visible)));
    // Le temps passe plus vite : on joue image par image
    await p.evaluate(() => {
      const s = jeu.spectacle, avancer = Object.getPrototypeOf(s).avancer, g = jeu.cheval().groupe;
      window.dites = new Set();
      s.avancer = () => {};
      window.passer = (fin, max = 60) => {
        let t = 0;
        for (; t < max && !fin(); t += 0.033) {
          avancer.call(s, 0.033);
          dites.add(document.querySelector('#legende').textContent.replaceAll('\u00a0', ' '));
          if (![g.position.x, g.position.y, g.position.z, g.rotation.y].every(Number.isFinite) || Math.abs(g.position.x) > 5.5 || Math.abs(g.position.z) > 3.3) throw new Error('position perdue');
        }
        return fin() ? t : Infinity;
      };
    });
    const toucher = async (f, arg) => { const [x, y] = await point(p, f, arg); await p.mouse.click(x, y); };

    await clic(p, '#bas-piste button:nth-child(1)');
    await p.evaluate(() => passer(() => jeu.spectacle.jeu && !jeu.spectacle.occupe) && passer(() => false, 2.5));
    verif('les couleurs : une seule à sauter pour commencer', (await p.locator('#haut-piste span').count()) === 1 && (await p.evaluate(() => [...dites].some((x) => x.includes('même couleur')))));
    const barre = (bonne) => p.evaluate((bonne) => { const { jeu: j } = jeu.spectacle, k = j.barrieres.indexOf(j.suite[j.fait]); return bonne ? k : (k + 1) % 3; }, bonne);
    const viser = (k) => { const g = jeu.spectacle.l.piste.barres[k].groupe; return g.position.clone().setX(g.position.x - 0.6).setY(0.5); };
    await toucher(viser, await barre(false));
    verif('une autre couleur ne fait rien perdre', await p.evaluate(() => !jeu.spectacle.occupe && jeu.spectacle.jeu.fait === 0 && jeu.spectacle.jeu.suite.length === 1));
    await toucher(viser, await barre(true));
    const haut = await p.evaluate(() => { let h = 0; passer(() => (h = Math.max(h, jeu.cheval().groupe.position.y), jeu.spectacle.jeu.fait === 1)); return h; });
    verif('la bonne barrière se saute', haut > 0.5, String(haut));
    let t = await p.evaluate(() => passer(() => { const s = jeu.spectacle; if (s.jeu && !s.occupe && s.jeu.fait < s.jeu.suite.length) s.toucherBarre(s.jeu.barrieres.indexOf(s.jeu.suite[s.jeu.fait])); return s.etat === 'remise'; }, 90));
    verif('après trois tours, le numéro est fini', t < 60, `${t.toFixed(0)} s`);
    await p.evaluate(() => passer(() => !!jeu.spectacle.ruban) && passer(() => false, 0.5));
    const biscuit = () => sauve(p).then((x) => x.chevaux[1]);
    verif('Biscuit gagne un ruban, tout de suite sauvegardé', (await dit(p, 'Un ruban pour ton cheval')) && (await biscuit()).rubans.join() === 'couleurs' && (await biscuit()).amitie === 10);
    verif('la cocarde est sur son poitrail', await p.evaluate(() => { const { ruban } = jeu.spectacle, a = jeu.cheval().anatomie, v = ruban.getWorldPosition(ruban.position.clone()); jeu.cheval().groupe.worldToLocal(v); return ruban.parent === jeu.cheval().os.corps && v.z > 0.25 * a.echelle && v.z < 0.75 && v.y > 0.3; }));
    await p.evaluate(() => passer(() => jeu.spectacle.etat === 'choix'));
    verif('son bouton porte maintenant le ruban', (await p.locator('#bas-piste .rosette').count()) === 1);

    await clic(p, '#bas-piste button:nth-child(2)');
    await p.evaluate(() => passer(() => !!document.querySelector('#bas-piste.nombres button')));
    const compte = () => p.evaluate(() => jeu.spectacle.compte);
    let k = await compte();
    verif('compter : autant de choses que le nombre', (await p.evaluate(() => jeu.spectacle.choses.length)) === k.nombre && k.choix.includes(k.nombre), JSON.stringify(k));
    await p.evaluate(() => passer(() => false, 1.5));
    await toucher(() => jeu.spectacle.choses[1].o.position.clone().setY(0.2));
    verif('toucher les choses aide à compter', (await p.locator('#chiffre').textContent()) === '1');
    await clic(p, `#bas-piste button:nth-child(${k.choix.findIndex((n) => n !== k.nombre) + 1})`);
    t = await p.evaluate(() => passer(() => !jeu.spectacle.occupe));
    verif('une réponse à côté : on compte ensemble, et elle peut rejouer', t < 15 && (await p.evaluate(() => [...dites].some((x) => x.includes('On compte ensemble')))) && (await p.locator('#bas-piste button:disabled').count()) === 1 && (await compte()).nombre === k.nombre);
    t = await p.evaluate(() => passer(() => { const s = jeu.spectacle; if (s.compte && !s.occupe) s.repondre(s.compte.nombre); return s.etat === 'remise'; }, 90));
    verif('il compte jusqu’au bout avec son sabot', t < 70 && (await p.evaluate(() => ['Un !', 'Deux !', 'Trois !', 'Six !'].every((x) => dites.has(x)))), `${t.toFixed(0)} s`);
    await p.evaluate(() => passer(() => jeu.spectacle.etat === 'choix'));

    await clic(p, '#bas-piste button:nth-child(3)');
    await p.evaluate(() => passer(() => false, 2));
    for (const f of [1, 5, 6]) {
      await clic(p, `#bas-piste button:nth-child(${f})`);
      t = await p.evaluate(() => passer(() => !jeu.spectacle.occupe));
      verif(`la figure ${f} se termine`, t < 14, `${t.toFixed(0)} s`);
    }
    verif('une étoile par figure', (await p.locator('#haut-piste .faite').count()) === 3);
    await p.evaluate(() => dispatchEvent(new Event('retour')));
    verif('la maison ramène au choix des numéros', (await p.locator('#bas-piste.numeros button').count()) === 3 && (await p.evaluate(() => document.querySelector('#ui').dataset.lieu)) === 'piste');
    await clic(p, '#bas-piste button:nth-child(3)');
    t = await p.evaluate(() => passer(() => { const s = jeu.spectacle; if (!s.occupe && s.etat === 'figures') s.figure(['cabrer', 'tourner', 'danser', 'reverence'][s.faites]); return s.etat === 'remise'; }));
    verif('quatre figures au choix, et c’est le grand final', t < 40, `${t.toFixed(0)} s`);
    // On part sans attendre la fin : rien n'est perdu
    await clic(p, '#maison');
    await lieu(p, 'cour');
    verif('partir plus tôt ne perd ni ruban ni autocollant', (await biscuit()).rubans.join() === 'couleurs,compter,figures' && (await sauve(p)).autocollants.filter((x) => x.startsWith('ruban-')).length === 3);
    verif('Lune n’a pas ses rubans', !(await sauve(p)).chevaux[0].rubans?.length);
    await clic(p, '#boxes button:nth-child(2)');
    await lieu(p, 'stalle');
    verif('dans la stalle, tout est à sa place', await p.evaluate(() => { const g = jeu.cheval().groupe; return g.position.length() === 0 && g.rotation.y === 0 && jeu.vie().vitesse === 0 && !jeu.cheval().os.corps.children.some((x) => x === jeu.spectacle.ruban); }));
  },
  async saison() {
    const c = await nouveau(720, 450); // assez grand pour que les boutons aient la même place que sur la tablette
    await c.addInitScript(() => localStorage.rubycheval ??= '{"version":1,"actif":"cheval-1","chevaux":[{"id":"cheval-1","nom":"Lune","amitie":9},{"id":"cheval-2","nom":"Biscuit","amitie":7}]}');
    let p = await ouvrir(c, 'jour=2026-12-24');
    await lieu(p, 'cour');
    const fete = () => p.evaluate(() => jeu.cour().fete());
    verif('le 24 décembre, l’écurie est décorée toute seule', (await fete()) === 'noel' && (await dit(p, 'décorée pour Noël')));
    // On touche pour vrai : rien ne doit couvrir le sapin ni le bonhomme de neige
    for (const [k, nom] of [[0, 'le sapin'], [1, 'le bonhomme de neige']]) {
      const [x, y] = await point(p, (k) => { const { o, hauteur } = jeu.cour().surprises()[k]; const v = o.getWorldPosition(o.position.clone()); return v.setY(v.y + hauteur / 2); }, k);
      await p.mouse.click(x, y);
      verif(`${nom} saute quand on le touche`, await attendre(p, (k) => jeu.cour().surprises()[k].o.position.y > 0.04, k));
    }
    await clic(p, '#boxes button:nth-child(1)');
    await lieu(p, 'stalle');
    verif('la stalle aussi est décorée', (await p.evaluate(() => jeu.stalle.fete())) === 'noel');
    await clic(p, '#maison');
    await lieu(p, 'cour');
    verif('la fête est annoncée une seule fois', await dit(p, 'contents de te voir'));

    for (const [k, id, mot] of [[2, 'halloween', 'Halloween'], [3, 'paques', 'Pâques'], [4, 'aucun', 'toute rangée']]) {
      await clic(p, '#decorer');
      verif(`${id} : quatre images, le décor actuel est entouré`, (await p.locator('#chemins button').count()) === 4 && (await p.locator('#chemins .choisi').count()) === 1 && (await p.locator('#chemins').isVisible()));
      await p.locator(`#chemins button:nth-child(${k})`).click();
      verif(`${id} : le décor change et on le dit`, (await dit(p, mot)) && (await lieu(p, 'cour')) && (await fete()) === id && !(await p.locator('#chemins').isVisible()));
    }
    await clic(p, '#decorer');
    await p.mouse.click(360, 8);
    verif('toucher à côté des images referme sans rien changer', !(await p.locator('#chemins').isVisible()) && (await fete()) === 'aucun');
    await p.close();
    p = await ouvrir(c, 'jour=2027-01-02');
    await lieu(p, 'cour');
    verif('son choix reste pendant toute la fête', (await fete()) === 'aucun');
    await p.close();
    p = await ouvrir(c, 'jour=2027-03-28');
    await lieu(p, 'cour');
    verif('à la fête suivante, le nouveau décor arrive', (await fete()) === 'paques' && (await dit(p, 'décorée pour Pâques')));
    verif('les chevaux n’ont rien perdu', (await sauve(p)).chevaux.map((x) => x.nom + x.amitie).join() === 'Lune9,Biscuit7');
  },
  async dodo() {
    const p = await ouvrir(await nouveau(), 'nom=Lune&porte=selle,lunettes');
    await lieu(p, 'stalle');
    await p.evaluate(() => { while (!jeu.envies.comble) jeu.envies.donner(jeu.envies.suivante()); });
    verif('quand il est comblé, il a sommeil', (await attendre(p, () => jeu.envies.actuelle === 'dodo')) && (await dit(p, 'fatigué')));
    await clic(p, '#bulle');
    verif('la nuit tombe et il dort', await attendre(p, () => jeu.nuit.u === 1 && jeu.vie().dort));
    await p.mouse.click(...(await point(p, () => jeu.cheval().os.corps.position.clone())));
    verif('le toucher ne le réveille pas', (await dit(p, 'Chut')) && (await p.evaluate(() => jeu.vie().dort)));
    verif("l'amitié est déjà gardée, même si on éteint", (await amitie(p)) === 3 && (await cheval(p)).accessoires.join() === 'selle,lunettes', await amitie(p));
    await p.waitForSelector('#soleil.visible');
    await p.mouse.click(...(await p.locator('#soleil').boundingBox().then((b) => [b.x + b.width / 2, b.y + b.height / 2])));
    verif('le matin revient, avec de nouvelles envies', (await attendre(p, () => jeu.nuit.u === 0 && !jeu.vie().dort && document.querySelector('#ui').dataset.lieu === 'stalle')) && (await attendre(p, () => !!jeu.envies.actuelle && jeu.envies.actuelle !== 'dodo')));
  },
  async parents() {
    const c = await nouveau(), p = await ouvrir(c, 'nom=Lune&robe=pie');
    await lieu(p, 'stalle');
    const b = await p.locator('#cadenas').boundingBox(), ouvert = () => p.evaluate(() => document.querySelector('#parents').open);
    await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await p.waitForTimeout(1500);
    verif("un toucher rapide n'ouvre rien", !(await ouvert()));
    const entrer = async () => {
      await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.waitForTimeout(1500); await p.mouse.up();
      const o = await ouvert();
      await p.fill('#reponse', '1'); await p.press('#reponse', 'Enter');
      const refuse = await p.evaluate(() => document.querySelector('#parents').dataset.etape === 'question');
      await p.fill('#reponse', String(await p.evaluate(() => document.querySelector('#addition').textContent.match(/\d+/g).reduce((s, x) => s + Number(x), 0))));
      await p.press('#reponse', 'Enter');
      return o && refuse && p.locator('#reglages').isVisible();
    };
    verif('garder le doigt posé, puis la bonne réponse, ouvre les réglages', await entrer());
    await p.evaluate(() => { const v = document.querySelector('#volume-bruits'); v.value = 40; v.dispatchEvent(new Event('change')); });
    verif('le volume est sauvegardé', await p.evaluate(() => JSON.parse(localStorage.rubycheval).reglages.bruits === 0.4));
    const code = await p.inputValue('#code');
    await p.fill('#code', 'pas un code'); await clic(p, '#restaurer');
    verif('un mauvais code ne change rien', (await p.locator('#info').textContent()).includes('pas valide') && (await cheval(p)).robe === 'pie');
    await clic(p, '#effacer');
    verif('effacer demande une confirmation', (await cheval(p)).nom === 'Lune');
    await Promise.all([p.waitForNavigation(), clic(p, '#effacer')]);
    verif('puis tout repart à zéro', (await cheval(p)).amitie === 0 && (await cheval(p)).robe === 'alezan');
    await p.close();
    const q = await c.newPage();
    await q.goto(`${page}?rapide&photos=0&q=3`);
    await q.waitForSelector('#accueil:not([disabled])');
    verif("le cadenas est aussi sur l'accueil", await q.locator('#cadenas').isVisible());
    await q.evaluate((code) => { document.querySelector('#code').value = code; document.querySelector('#restaurer').click(); }, code);
    verif('le code redonne le cheval', await attendre(q, () => JSON.parse(localStorage.rubycheval).chevaux[0].robe === 'pie'));
  },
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
      const vus = animaux.betes.map((b) => [1, 2, 3].some(() => { t.aller(b.x, b.z); jouer(() => !t.cible); return jouer(() => b.etat !== 'libre' || b.repos > 0, 8); })); // s'il s'est éloigné, on y retourne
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
    await clic(p, '#balade', '#chemins button:nth-child(1)');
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
    verif('on peut tout essayer, un seul par place', x.accessoires.join() === 'corne,ailes,couronne,lunettes,licol,fleurs,tresses,couverture' && x.teinte === 'bleu', x.accessoires.join());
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
    verif('la brosse reste en main une fois lâchée', (await p.locator('#outils .outil').nth(4).getAttribute('aria-pressed')) === 'true');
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
