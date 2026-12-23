// Dec 22 (Aaron: the men in black are "super reflective" under the flashlight): the torch is strong enough to burn a pale
// face or a white shirt out to a glowing blank within a few metres. This holds the light that lands on a material down
// as it climbs: untouched to `knee`, then easing toward `top`, so what's close is bright but keeps its shape and colour.
// Call it from a Lambert or Phong material's onBeforeCompile.
// skin: for a painted body (Dec 23, the greys): how pale its skin is (0..1). The light itself is held down, as it'd fall on
// that skin, instead of what comes back off the picture, so the paint keeps all its darks and lights in the beam.
export function softTorch(shader, { knee = 0.22, top = 0.62, spread = 1.6, skin = 0 } = {}) {
  const f = (n) => n.toFixed(3);
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <lights_fragment_end>',
    `#include <lights_fragment_end>
    {
      float hot = ${skin ? `dot(reflectedLight.directDiffuse, vec3(0.333)) / max(dot(diffuseColor.rgb, vec3(0.333)), 0.0005) * ${f(skin)}` : 'max(reflectedLight.directDiffuse.r, max(reflectedLight.directDiffuse.g, reflectedLight.directDiffuse.b))'};
      float held = hot > ${f(knee)} ? (${f(knee)} + ${f(top - knee)} * (1.0 - exp(-(hot - ${f(knee)}) / ${f(spread)}))) / hot : 1.0;
      reflectedLight.directDiffuse *= held;
      reflectedLight.directSpecular *= held;
    }`,
  );
}
