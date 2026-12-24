// Prend des images du jeu : node scripts/captures.mjs <dossier> nom=paramètres…
// Exemple : node scripts/captures.mjs /tmp/vues "face=angle=0&robe=pie"
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const { chromium } = createRequire('/opt/')(process.env.PLAYWRIGHT ?? 'playwright');
const [dossier, ...vues] = process.argv.slice(2);
const serveur = await createServer({ server: { port: 5199 }, logLevel: 'error' });
await serveur.listen();
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all(vues.map(async (v) => {
  const [nom, ...reste] = v.split('=');
  const params = new URLSearchParams(reste.join('='));
  const [l, h] = (params.get('ecran') ?? '1280x800').split('x').map(Number);
  const page = await nav.newPage({ viewport: { width: l, height: h }, deviceScaleFactor: Number(params.get('dpr') ?? 1) });
  page.on('console', (m) => m.type() === 'error' && console.log(nom, m.text()));
  page.on('pageerror', (e) => console.log(nom, e.message));
  await page.goto(`http://localhost:5199/?q=0&${params}`);
  await page.waitForSelector('#accueil:not([disabled])', { timeout: 60000 });
  if (!params.has('accueil')) await page.click('#accueil');
  if (params.has('theme')) await page.click(`#themes button:nth-child(${params.get('theme')})`);
  await page.waitForTimeout(Number(params.get('attente') ?? 300));
  if (params.has('touche')) {
    const [x, y] = params.get('touche').split(',').map(Number);
    await page.mouse.click(x, y);
    await page.waitForTimeout(Number(params.get('apres') ?? 900));
  }
  if (params.has('net')) await page.addStyleTag({ content: '#accueil, #ui { display: none !important }' });
  await page.screenshot({ path: `${dossier}/${nom}.png` });
}));
await nav.close();
await serveur.close();
