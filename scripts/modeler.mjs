// Prépare les formes 3D des chevaux et des animaux, pour que la tablette n'ait plus qu'à les charger.
import { mkdirSync, writeFileSync } from 'node:fs';
import { runnerImport } from 'vite';
const { module } = await runnerImport('./src/cheval/mouler.ts');
mkdirSync('src/cheval/moules', { recursive: true });
for (const [s, loin] of [['cheval'], ['poney'], ['cheval', '-loin'], ['poney', '-loin']]) {
  const nom = s + (loin ?? ''), f = module.mouler(s, loin ? 1.7 : 1);
  writeFileSync(`src/cheval/moules/${nom}.bin`, f);
  console.log(`${nom} : ${(f.length / 1024).toFixed(0)} Ko`);
}
const betes = (await runnerImport('./src/balade/betes.ts')).module.moulerBetes();
mkdirSync('src/balade/moules', { recursive: true });
writeFileSync('src/balade/moules/betes.bin', betes);
console.log(`animaux : ${(betes.length / 1024).toFixed(0)} Ko`);
