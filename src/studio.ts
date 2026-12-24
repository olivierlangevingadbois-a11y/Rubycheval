// Petit studio photo : dessine un objet 3D pour s'en servir comme image de bouton.

import * as THREE from 'three';

export type Photographe = (o: THREE.Object3D, tour: [number, number, number], recul?: number) => string;

export function creerStudio(rendu: THREE.WebGLRenderer): Photographe {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#fff8ea');
  scene.add(new THREE.HemisphereLight('#ffffff', '#e8d8c0', 2.4));
  const s = new THREE.DirectionalLight('#fff4e0', 2.4);
  s.position.set(2, 4, 3);
  scene.add(s);
  const cam = new THREE.PerspectiveCamera(20, 1, 0.01, 40);
  const avant = new THREE.Vector2();
  return (o, tour, recul = 3.35) => {
    const pixels = rendu.getPixelRatio();
    rendu.getSize(avant);
    rendu.setPixelRatio(1);
    rendu.setSize(176, 176, false);
    const socle = new THREE.Group().add(o);
    o.rotation.set(...tour);
    scene.add(socle);
    const b = new THREE.Box3().setFromObject(o, true), centre = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3());
    cam.position.copy(centre).add(new THREE.Vector3(0, 0, Math.max(r.x, r.y) * recul + r.z / 2));
    cam.lookAt(centre);
    rendu.render(scene, cam);
    const url = rendu.domElement.toDataURL('image/jpeg', 0.88);
    scene.remove(socle);
    rendu.setPixelRatio(pixels);
    rendu.setSize(avant.x, avant.y, false);
    return url;
  };
}
