// Regroupe le jeu en une seule page HTML, pour le montrer sans l'installer.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const d = 'dist-apercu/';
const lire = (ext) => readFileSync(d + 'assets/' + readdirSync(d + 'assets').find((f) => f.endsWith(ext)), 'utf8');
const js = lire('.js').replaceAll('</script', '<\\/script');
const html = readFileSync(d + 'index.html', 'utf8')
  .replace(/<script type="module"[^>]*><\/script>\s*/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${lire('.css')}</style>`)
  .replace('</body>', () => `<script type="module">${js}</script>\n  </body>`);
writeFileSync(d + 'index.html', html);
console.log(`Aperçu : ${d}index.html (${(html.length / 1024).toFixed(0)} Ko)`);
