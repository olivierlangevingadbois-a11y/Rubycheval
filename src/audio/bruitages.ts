// Bruitages fabriqués par le code : aucun fichier à charger.

let ctx: AudioContext | null = null;
let sortie: GainNode;
let volume = 1;

/** Réglage des parents, de 0 à 1. */
export function reglerBruits(v: number) {
  volume = v;
  if (ctx) sortie.gain.value = 0.6 * v;
}

/** À appeler lors d'un toucher : les tablettes bloquent le son avant. */
export function activerSon() {
  if (!ctx) {
    ctx = new AudioContext();
    sortie = ctx.createGain();
    sortie.gain.value = 0.6 * volume;
    const limite = ctx.createDynamicsCompressor();
    sortie.connect(limite).connect(ctx.destination);
  }
  if (ctx.state !== 'running') void ctx.resume();
}

/** Coupe le son quand le jeu passe à l'arrière-plan. */
document.addEventListener('visibilitychange', () => {
  if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume());
});

let bruitBlanc: AudioBuffer | null = null;
function souffle(c: BaseAudioContext) {
  if (!bruitBlanc) {
    bruitBlanc = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = bruitBlanc.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = c.createBufferSource();
  s.buffer = bruitBlanc;
  s.loop = true;
  return s;
}

function courbe(p: AudioParam, t: number, points: [number, number][]) {
  p.setValueAtTime(points[0][1], t + points[0][0]);
  for (const [d, v] of points.slice(1)) p.linearRampToValueAtTime(v, t + d);
}

/** Hennissement : une voix qui monte, puis redescend en tremblant. */
export function hennissement(ton = 1, c: BaseAudioContext | null = ctx, vers: AudioNode = sortie) {
  if (!c) return;
  const t = c.currentTime + 0.02, fin = 1.75;
  const volume = c.createGain();
  courbe(volume.gain, t, [[0, 0], [0.07, 0.5], [0.3, 0.75], [1.0, 0.55], [1.45, 0.28], [fin, 0]]);
  volume.connect(vers);

  // Le tremblement typique (environ 12 fois par seconde), qui s'installe peu à peu
  const tremblement = c.createGain();
  tremblement.gain.value = 0.7;
  const lfo = c.createOscillator();
  courbe(lfo.frequency, t, [[0, 15], [fin, 9.5]]);
  const lfoVolume = c.createGain(), lfoTon = c.createGain();
  courbe(lfoVolume.gain, t, [[0, 0.05], [0.35, 0.3], [fin, 0.42]]);
  courbe(lfoTon.gain, t, [[0, 5], [0.35, 70 * ton], [fin, 38 * ton]]);
  lfo.connect(lfoVolume).connect(tremblement.gain);
  lfo.connect(lfoTon);
  tremblement.connect(volume);

  const sources: (OscillatorNode | AudioBufferSourceNode)[] = [lfo];
  const melange = c.createGain();
  for (const [f, g, q] of [[950, 1, 1.6], [1900, 0.7, 2.2], [3200, 0.32, 2.5]]) {
    const filtre = c.createBiquadFilter();
    filtre.type = 'bandpass';
    filtre.frequency.value = f * ton;
    filtre.Q.value = q;
    const gain = c.createGain();
    gain.gain.value = g;
    melange.connect(filtre).connect(gain).connect(tremblement);
  }
  for (const [type, ratio, g] of [['sawtooth', 1, 0.42], ['triangle', 2.003, 0.22]] as const) {
    const o = c.createOscillator();
    o.type = type;
    courbe(o.frequency, t, [[0, 520], [0.14, 930], [0.4, 1010], [0.95, 720], [1.4, 470], [fin, 330]].map(([d, v]) => [d, v * ton * ratio]));
    lfoTon.connect(o.frequency);
    const gain = c.createGain();
    gain.gain.value = g;
    o.connect(gain).connect(melange);
    sources.push(o);
  }
  const air = souffle(c);
  const gAir = c.createGain();
  courbe(gAir.gain, t, [[0, 0.1], [0.6, 0.1], [fin, 0.24]]);
  air.connect(gAir).connect(melange);
  sources.push(air);
  for (const s of sources) {
    s.start(t);
    s.stop(t + fin + 0.05);
  }
}

/** « Prrrr » : le cheval s'ébroue. `douceur` plus grand = petit soupir content. */
export function ebrouement(douceur = 0, c: BaseAudioContext | null = ctx, vers: AudioNode = sortie) {
  if (!c) return;
  const t = c.currentTime + 0.02, fin = 1.0;
  const s = souffle(c);
  const filtre = c.createBiquadFilter();
  filtre.type = 'lowpass';
  courbe(filtre.frequency, t, [[0, 700], [0.12, 1900 - douceur * 900], [fin, 420]]);
  const levres = c.createGain();
  levres.gain.value = 0.5;
  const lfo = c.createOscillator();
  lfo.type = 'square';
  courbe(lfo.frequency, t, [[0, 30], [fin, 17]]);
  const prof = c.createGain();
  prof.gain.value = 0.45;
  lfo.connect(prof).connect(levres.gain);
  const volume = c.createGain();
  courbe(volume.gain, t, [[0, 0], [0.06, 0.9 - douceur * 0.5], [0.55, 0.5 - douceur * 0.25], [fin, 0]]);
  s.connect(filtre).connect(levres).connect(volume).connect(vers);
  for (const x of [s, lfo]) {
    x.start(t);
    x.stop(t + fin + 0.05);
  }
}

/** Petite note de xylophone pour les boutons. */
export function note(degre = 0, c: BaseAudioContext | null = ctx, vers: AudioNode = sortie) {
  if (!c) return;
  const gamme = [0, 2, 4, 7, 9, 12, 14, 16, 19];
  const f = 523.25 * 2 ** (gamme[degre % gamme.length] / 12);
  const t = c.currentTime + 0.005;
  for (const [ratio, g, d] of [[1, 0.32, 0.5], [3.98, 0.08, 0.16]]) {
    const o = c.createOscillator(), v = c.createGain();
    o.frequency.value = f * ratio;
    v.gain.setValueAtTime(0, t);
    v.gain.linearRampToValueAtTime(g, t + 0.006);
    v.gain.exponentialRampToValueAtTime(0.0008, t + d);
    o.connect(v).connect(vers);
    o.start(t);
    o.stop(t + d + 0.02);
  }
}

/** Un petit bruit filtré : base des croquements, frottements et éclaboussures. */
function froissement(t: number, duree: number, frequence: number, volume: number, q = 1) {
  if (!ctx) return;
  const s = souffle(ctx), f = ctx.createBiquadFilter(), v = ctx.createGain();
  f.type = 'bandpass';
  f.frequency.value = frequence;
  f.Q.value = q;
  v.gain.setValueAtTime(0, t);
  v.gain.linearRampToValueAtTime(volume, t + duree * 0.15);
  v.gain.exponentialRampToValueAtTime(0.001, t + duree);
  s.connect(f).connect(v).connect(sortie);
  s.start(t, Math.random());
  s.stop(t + duree + 0.02);
}

function goutte(t: number, de: number, a: number, duree: number, volume: number) {
  if (!ctx) return;
  const o = ctx.createOscillator(), v = ctx.createGain();
  o.frequency.setValueAtTime(de, t);
  o.frequency.exponentialRampToValueAtTime(a, t + duree);
  v.gain.setValueAtTime(0, t);
  v.gain.linearRampToValueAtTime(volume, t + duree * 0.2);
  v.gain.exponentialRampToValueAtTime(0.001, t + duree);
  o.connect(v).connect(sortie);
  o.start(t);
  o.stop(t + duree + 0.02);
}

/** Crounch ! `mou` pour le foin, plus feutré que la carotte. */
export function croquer(mou = false) {
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  for (let i = 0; i < (mou ? 3 : 6); i++)
    froissement(t + i * 0.022 + Math.random() * 0.012, mou ? 0.12 : 0.045, (mou ? 1500 : 2300) + Math.random() * 1500, mou ? 0.55 : 0.75, mou ? 0.7 : 1.6);
  if (!mou) goutte(t, 260, 110, 0.07, 0.25);
}

/** Une gorgée : « glou ». */
export function gorgee() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.01, h = 1 + Math.random() * 0.25;
  goutte(t, 210 * h, 520 * h, 0.11, 0.4);
  goutte(t + 0.12, 180 * h, 390 * h, 0.09, 0.26);
  froissement(t, 0.16, 900, 0.09);
}

/** Un coup de brosse. */
export function frotter() {
  if (ctx) froissement(ctx.currentTime + 0.005, 0.17, 2600 + Math.random() * 900, 0.5, 0.6);
}

/** Petites notes qui montent : « c'est réussi ! ». */
export function reussite(grande = false) {
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  (grande ? [0, 4, 7, 12, 16, 19, 24] : [7, 12, 16]).forEach((n, i) => {
    const f = 523.25 * 2 ** (n / 12);
    goutte(t + i * 0.085, f, f, 0.42, 0.2);
    goutte(t + i * 0.085, f * 2, f * 2, 0.22, 0.07);
  });
}

/** Un sabot qui se pose. `force` : doucement au pas, plus fort au galop. */
export function sabot(force: number) {
  if (!ctx) return;
  const t = ctx.currentTime + 0.005, h = 0.9 + Math.random() * 0.25;
  // Assez aigu pour s'entendre sur le petit haut-parleur d'une tablette
  goutte(t, 430 * h, 170 * h, 0.08, 0.75 * force);
  froissement(t, 0.04, 1300 * h, 0.55 * force, 0.8);
}

/** Un pas dans l'eau. */
export function plouf(force: number) {
  if (!ctx) return;
  const t = ctx.currentTime + 0.005;
  froissement(t, 0.22, 1300 + Math.random() * 700, 0.9 * force, 0.7);
  goutte(t + 0.03, 330, 720 + Math.random() * 300, 0.08, 0.22 * force);
}

/** « Hop ! » : une petite envolée. */
export function bond() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.005;
  goutte(t, 260, 780, 0.26, 0.16);
  froissement(t, 0.32, 700, 0.14, 0.6);
}

/** Coin coin ! */
export function coinCoin() {
  if (!ctx) return;
  const c = ctx;
  [0, 0.2, 0.46].forEach((d, i) => {
    const t = c.currentTime + 0.01 + d, o = c.createOscillator(), f = c.createBiquadFilter(), v = c.createGain();
    o.type = 'sawtooth';
    courbe(o.frequency, t, [[0, 330 + i * 15], [0.04, 400 + i * 15], [0.15, 250]]);
    f.type = 'bandpass';
    f.Q.value = 2.4;
    courbe(f.frequency, t, [[0, 900], [0.05, 1500], [0.15, 850]]);
    courbe(v.gain, t, [[0, 0], [0.02, 0.5], [0.1, 0.35], [0.16, 0]]);
    o.connect(f).connect(v).connect(sortie);
    o.start(t);
    o.stop(t + 0.18);
  });
}

/** Petit cri content d'un animal. Plus aigu pour les plus petits. */
export function petitCri(ton: number) {
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  goutte(t, 620 * ton, 980 * ton, 0.1, 0.14);
  goutte(t + 0.15, 700 * ton, 1180 * ton, 0.13, 0.14);
}

/** Un oiseau au loin. */
export function oiseau() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.01, h = 2300 + Math.random() * 1100, n = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) goutte(t + i * 0.14, h * (1 + 0.12 * (i % 2)), h * (1.25 - 0.3 * (i % 2)), 0.09, 0.075);
}

/** Le hibou : « hou, hou-ou ». */
export function hou() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  goutte(t, 370, 410, 0.26, 0.2);
  goutte(t + 0.42, 380, 420, 0.16, 0.18);
  goutte(t + 0.62, 420, 340, 0.42, 0.22);
}

/** Une vague qui arrive, puis se retire. */
export function vague() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.01, k = 0.8 + Math.random() * 0.4;
  froissement(t, 2.6, 520 * k, 0.17, 0.4);
  froissement(t + 1.5, 2.2, 1500 * k, 0.07, 0.4);
}

/** Un petit souffle de vent dans la montagne. */
export function vent() {
  if (!ctx) return;
  froissement(ctx.currentTime + 0.01, 3.2, 340 + Math.random() * 160, 0.12, 1.6);
}

/** La mousse qui gonfle : de toutes petites bulles. */
export function mousser() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.005;
  froissement(t, 0.16, 1500 + Math.random() * 600, 0.28, 0.6);
  for (let i = 0; i < 3; i++) {
    const h = 700 + Math.random() * 900;
    goutte(t + 0.02 + i * 0.045, h, h * 1.7, 0.045, 0.14);
  }
}

/** L'eau de la douche. */
export function doucher() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.005;
  froissement(t, 0.32, 3100 + Math.random() * 900, 0.42, 0.45);
  goutte(t + Math.random() * 0.1, 900, 1500 + Math.random() * 500, 0.05, 0.07);
}

/** Le cure-pied qui gratte, puis le caillou qui tombe : « toc, tic tic ». */
export function gratter() {
  if (ctx) froissement(ctx.currentTime + 0.005, 0.1, 1900 + Math.random() * 500, 1.6, 1.4);
}
export function tinter() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  [0, 0.19, 0.3, 0.37].forEach((d, i) => goutte(t + d, 1250 + i * 130, 1000 + i * 130, 0.06, 0.34 / (1 + i * 0.7)));
}

/** « Plop ! » */
export function plop() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.005;
  goutte(t, 520, 150, 0.12, 0.5);
  froissement(t, 0.06, 600, 0.3);
}

/** Le clic-clac d'un appareil photo. */
export function declic() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  froissement(t, 0.035, 3400, 0.8, 1.2);
  goutte(t, 1500, 700, 0.03, 0.25);
  froissement(t + 0.09, 0.05, 2300, 0.7, 1.1);
}

/** De la paille qu'on étale. */
export function froisserPaille() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.005;
  for (let i = 0; i < 6; i++) froissement(t + i * 0.13, 0.2, 3300 + Math.random() * 1500, 0.3, 0.6);
}

/** « Au clair de la lune », tout doucement, comme une boîte à musique. */
export function berceuse() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.3, temps = 0.46;
  let d = 0;
  for (const [n, l] of [[0, 1], [0, 1], [0, 1], [2, 1], [4, 2], [2, 2], [0, 1], [4, 1], [2, 1], [2, 1], [0, 4]]) {
    const f = 523.25 * 2 ** (n / 12);
    goutte(t + d * temps, f, f, 0.5 + 0.3 * l, 0.15);
    goutte(t + d * temps, f * 2, f * 2, 0.4, 0.045);
    d += l;
  }
}

/** Le public applaudit, avec quelques petits cris de joie. */
export function applaudir(duree = 2.4) {
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  for (let i = 0; i < duree * 26; i++) {
    const u = Math.random(), fort = Math.min(1, u * 6) * Math.min(1, (1 - u) * 2.2);
    froissement(t + u * duree, 0.035 + Math.random() * 0.02, 1100 + Math.random() * 1700, 0.42 * fort + 0.02, 1.1);
  }
  for (let i = 0; i < 4; i++) {
    const h = 520 + Math.random() * 620, d = 0.15 + Math.random() * duree * 0.6;
    goutte(t + d, h, h * 1.5, 0.13, 0.07);
    goutte(t + d + 0.15, h * 1.15, h * 1.75, 0.17, 0.07);
  }
}

/** Une note de trompette, douce. */
function trompette(t: number, demiTons: number, duree: number, volume = 0.13) {
  if (!ctx) return;
  const f = 261.63 * 2 ** (demiTons / 12), filtre = ctx.createBiquadFilter(), v = ctx.createGain();
  filtre.type = 'lowpass';
  courbe(filtre.frequency, t, [[0, f * 1.5], [0.05, f * 5], [duree, f * 2.5]]);
  courbe(v.gain, t, [[0, 0], [0.03, volume], [duree * 0.75, volume * 0.8], [duree, 0]]);
  filtre.connect(v).connect(sortie);
  for (const ecart of [1, 1.004]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f * ecart;
    o.connect(filtre);
    o.start(t);
    o.stop(t + duree + 0.02);
  }
}
/** « Ta ta ta taaa ! » `grande` : pour la remise du ruban. */
export function fanfare(grande = false) {
  if (!ctx) return;
  const t = ctx.currentTime + 0.03;
  const air = grande ? [[7, 0, 0.13], [7, 0.15, 0.13], [7, 0.3, 0.13], [12, 0.45, 0.4], [7, 0.88, 0.18], [12, 1.08, 0.18], [16, 1.28, 0.9]] : [[7, 0, 0.12], [7, 0.14, 0.12], [12, 0.28, 0.5]];
  for (const [n, d, l] of air) {
    trompette(t + d, n, l);
    trompette(t + d, n - (n === 7 ? 3 : 4), l, 0.07);
  }
}
/** Un petit air de cirque pour danser : « poum tchac tchac ». */
export function danse() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.03, temps = 0.2;
  [[12, 1], [16, 1], [19, 1], [16, 1], [17, 1], [14, 1], [17, 1], [21, 1], [19, 1], [16, 1], [14, 1], [11, 1], [12, 3]].reduce((d, [n, l]) => {
    const f = 261.63 * 2 ** (n / 12);
    goutte(t + d * temps, f, f, 0.24 * l + 0.05, 0.17);
    goutte(t + d * temps, f * 2, f * 2, 0.12, 0.05);
    return d + l;
  }, 0);
  for (let i = 0; i < 15; i++) {
    if (i % 3) froissement(t + i * temps, 0.04, 3600, 0.16);
    else goutte(t + i * temps, 150, 95, 0.16, 0.4);
  }
}
/** Le refrain de « Vive le vent », joué par des grelots. */
export function grelots() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.03, temps = 0.21;
  [[4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, 0.5], [4, 3]].reduce((d, [n, l]) => {
    const f = 1046.5 * 2 ** (n / 12);
    goutte(t + d * temps, f, f, 0.3 * l + 0.1, 0.15);
    goutte(t + d * temps, f * 2.76, f * 2.76, 0.12, 0.035);
    return d + l;
  }, 0);
  for (let i = 0; i < 14; i++) froissement(t + i * temps, 0.05, 6800, i % 2 ? 0.09 : 0.16);
}
