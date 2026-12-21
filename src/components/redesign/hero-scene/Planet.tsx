"use client";

import { useEffect, useState } from "react";
import * as THREE from "three";

const vertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

// a dark globe whose edge catches a cool light from the upper right
const bodyShader = /* glsl */ `
  uniform vec3 uRim;
  uniform vec3 uLight;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    float fres = pow(1.0 - max(dot(vNormal, vView), 0.0), 2.6);
    float lit = smoothstep(-0.2, 0.9, dot(vNormal, normalize(uLight)));
    vec3 col = vec3(0.012, 0.012, 0.016) + uRim * fres * (0.12 + 0.95 * lit);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const hazeShader = /* glsl */ `
  uniform vec3 uRim;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    // drawn on the far side of a slightly larger sphere: strongest just outside the
    // planet's edge (facing ≈ -0.29 here), fading to nothing at the haze's own edge
    float k = clamp(-dot(vNormal, vView) / 0.3, 0.0, 1.0);
    gl_FragColor = vec4(uRim, k * k * 0.45);
  }
`;

function createPlanet(radius: number) {
  const rim = new THREE.Color("#6d7c99");
  return {
    body: new THREE.SphereGeometry(radius, 96, 64),
    bodyMat: new THREE.ShaderMaterial({ uniforms: { uRim: { value: rim }, uLight: { value: new THREE.Vector3(0.6, 0.8, 0.25) } }, vertexShader, fragmentShader: bodyShader }),
    haze: new THREE.SphereGeometry(radius * 1.045, 64, 48),
    hazeMat: new THREE.ShaderMaterial({
      uniforms: { uRim: { value: rim } },
      vertexShader,
      fragmentShader: hazeShader,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  };
}

/** The edge of a planet in the lower-left corner, for scale and atmosphere. */
export function Planet({ position, radius }: { position: [number, number, number]; radius: number }) {
  const [planet] = useState(() => createPlanet(radius));
  useEffect(
    () => () => {
      for (const part of Object.values(planet)) part.dispose();
    },
    [planet]
  );
  return (
    <group position={position}>
      <mesh geometry={planet.body} material={planet.bodyMat} />
      <mesh geometry={planet.haze} material={planet.hazeMat} />
    </group>
  );
}
