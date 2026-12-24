import * as THREE from 'three';

/** Matériau doux, avec un léger lisere clair sur les bords (effet velours). */
export function matiere(options: THREE.MeshStandardMaterialParameters, lisere = 0.28) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0, ...options });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float bord = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
       outgoingLight += bord * ${lisere.toFixed(2)} * (diffuseColor.rgb * 0.6 + vec3(0.32, 0.34, 0.4));
       #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => 'velours' + lisere;
  return m;
}
