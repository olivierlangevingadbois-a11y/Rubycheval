// Charge les animaux préparés à la fabrication, et les monte en objets 3D articulés.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lireFichier } from '../cheval/construire';
import { matiere } from '../cheval/matiere';
import { BETES, FINESSE_BETES, type Espece, type Point } from './betes';
import url from './moules/betes.bin?url';

const formes = {} as Record<Espece, THREE.BufferGeometry[]>;
const teindre = (g: THREE.BufferGeometry, teinte: string) => {
  const c = new THREE.Color(teinte).toArray();
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(c).flat(), 3));
  g.deleteAttribute('uv');
  return g;
};
const boule = ({ p, r, teinte, plat, pique }: Point) => pique ? teindre(new THREE.ConeGeometry(r, r * 5, 4).translate(0, r * 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...pique).normalize())).translate(...p), teinte) : teindre(new THREE.SphereGeometry(r, plat ? 8 : 10, plat ? 5 : 8).scale(1, plat ? 0.4 : 1, 1).rotateZ(plat ? -p[0] * 7 : 0).translate(...p), teinte);

export async function chargerBetes() {
  const f = await lireFichier(url);
  let o = 0;
  const prendre = <T>(Type: { new (b: ArrayBuffer, o: number, n: number): T; BYTES_PER_ELEMENT: number }, n: number) => {
    const t = new Type(f, o, n);
    o += Math.ceil((n * Type.BYTES_PER_ELEMENT) / 4) * 4;
    return t;
  };
  const c = new THREE.Color();
  for (const [e, parties] of Object.entries(BETES))
    formes[e as Espece] = parties.map(({ pivot, points }) => {
      const [n, m] = prendre(Uint32Array, 2), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(prendre(Int16Array, n * 3), (x) => x / FINESSE_BETES), 3));
      g.setIndex(new THREE.BufferAttribute(prendre(Uint16Array, m), 1));
      g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(prendre(Int8Array, n * 3), (x) => x / 127), 3));
      const col = prendre(Uint8Array, n * 3), lin = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.setRGB(col[i * 3] / 255, col[i * 3 + 1] / 255, col[i * 3 + 2] / 255, THREE.SRGBColorSpace).toArray(lin, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(lin, 3));
      const tout = points ? mergeGeometries([g, ...points.map(boule)]) : g;
      return tout.translate(-pivot[0], -pivot[1], -pivot[2]);
    });
}

let peau: THREE.Material;
export interface Corps { groupe: THREE.Group; parties: Record<string, THREE.Mesh> }
export function monterBete(e: Espece): Corps {
  peau ??= matiere({ vertexColors: true, roughness: 0.8 }, 0.3);
  const groupe = new THREE.Group(), parties: Corps['parties'] = {};
  BETES[e].forEach(({ nom, pivot }, i) => {
    const m = new THREE.Mesh(formes[e][i], peau);
    m.position.set(...pivot);
    groupe.add((parties[nom] = m));
  });
  return { groupe, parties };
}
