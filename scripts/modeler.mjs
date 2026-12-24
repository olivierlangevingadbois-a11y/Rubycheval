// Prépare les formes 3D des chevaux, pour que la tablette n'ait plus qu'à les charger.
import { mkdirSync, writeFileSync } from 'node:fs';
import { runnerImport } from 'vite';
const { module } = await runnerImport('./src/cheval/mouler.ts');
mkdirSync('src/cheval/moules', { recursive: true });
for (const s of ['cheval', 'poney']) {
  const f = module.mouler(s);
  writeFileSync(`src/cheval/moules/${s}.bin`, f);
  console.log(`${s} : ${(f.length / 1024).toFixed(0)} Ko`);
}
