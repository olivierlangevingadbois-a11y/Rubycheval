// Petit studio photo : dessine un objet 3D pour s'en servir comme image de bouton ou d'autocollant.

import * as THREE from 'three';

type Prise<T> = (o: THREE.Object3D, tour: [number, number, number], recul?: number) => T;
export type Photographe = Prise<string>;
export const COTE_DECOUPE = 224;

export interface Studio {
  /** Une photo sur fond crème. */
  photo: Photographe;
  /** L'objet tout seul, sans fond. */
  decouper: Prise<HTMLCanvasElement>;
}

export function creerStudio(rendu: THREE.WebGLRenderer): Studio {
  const scene = new THREE.Scene();
  const creme = new THREE.Color('#fff8ea'), blanc = new THREE.Color('#ffffff'), noir = new THREE.Color('#000000');
  scene.add(new THREE.HemisphereLight('#ffffff', '#e8d8c0', 2.4));
  const s = new THREE.DirectionalLight('#fff4e0', 2.4);
  s.position.set(2, 4, 3);
  scene.add(s);
  const cam = new THREE.PerspectiveCamera(20, 1, 0.01, 40);
  const avant = new THREE.Vector2();

  /** Installe l'objet, laisse `prendre` faire ses photos, puis remet tout en place. */
  const installer = <T>(o: THREE.Object3D, tour: [number, number, number], recul: number, cote: number, prendre: (declencher: (fond: THREE.Color) => HTMLCanvasElement) => T) => {
    const pixels = rendu.getPixelRatio();
    rendu.getSize(avant);
    rendu.setPixelRatio(1);
    rendu.setSize(cote, cote, false);
    const socle = new THREE.Group().add(o);
    o.rotation.set(...tour);
    scene.add(socle);
    const b = new THREE.Box3().setFromObject(o, true), centre = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3());
    cam.position.copy(centre).add(new THREE.Vector3(0, 0, Math.max(r.x, r.y) * recul + r.z / 2));
    cam.lookAt(centre);
    const resultat = prendre((fond) => {
      scene.background = fond;
      rendu.render(scene, cam);
      return rendu.domElement;
    });
    scene.remove(socle);
    rendu.setPixelRatio(pixels);
    rendu.setSize(avant.x, avant.y, false);
    return resultat;
  };

  return {
    photo: (o, tour, recul = 3.35) => installer(o, tour, recul, 176, (d) => d(creme).toDataURL('image/jpeg', 0.88)),
    decouper: (o, tour, recul = 3.05) =>
      installer(o, tour, recul, COTE_DECOUPE, (d) => {
        // Ce qui change entre le fond blanc et le fond noir est transparent
        const lire = (fond: THREE.Color) => {
          const k = document.createElement('canvas');
          k.width = k.height = COTE_DECOUPE;
          const c = k.getContext('2d', { willReadFrequently: true })!;
          c.drawImage(d(fond), 0, 0);
          return { k, c, image: c.getImageData(0, 0, COTE_DECOUPE, COTE_DECOUPE) };
        };
        const b = lire(blanc).image.data, { k, c, image } = lire(noir), n = image.data;
        for (let i = 0; i < n.length; i += 4) {
          const a = 1 - (b[i] - n[i] + b[i + 1] - n[i + 1] + b[i + 2] - n[i + 2]) / 765;
          for (let j = 0; j < 3; j++) n[i + j] = a > 0.01 ? n[i + j] / a : 0;
          n[i + 3] = a * 255;
        }
        c.putImageData(image, 0, 0);
        return k;
      }),
  };
}
