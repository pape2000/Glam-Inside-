// La boutique en 3D : géométrie, lumière, déplacements, sélection.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const YEUX = 1.55, RAYON = 0.24, PORTEE = 2.3;
const PIECE = { x0: -4.2, x1: 4.2, y0: -4.4, y1: 2.6, h: 2.74 };
const doux = t => t * t * (3 - 2 * t);
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const versAngle = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
// Repère du modèle : x à droite, y vers le fond, z en haut. Repère de three : (x, z, -y).
const V = (x, y, z) => new THREE.Vector3(x, z, -y);

// Rendu des couleurs : un peu plus de contraste, comme la photo de référence, puis la courbe neutre.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', 'vec3 CustomToneMapping( vec3 color ) { return NeutralToneMapping( pow( max( color, vec3( 0. ) ), vec3( 1.2 ) ) * 1.24 ); }');

export const uni = { uOeil: { value: new THREE.Vector3(0, -2, 1.5) },
  uAmb: { value: new THREE.Vector3(1.28, 1.34, 1.50) }, uRuban: { value: 1.3 }, uReflet: { value: 1.0 },
  uCentre: { value: new THREE.Vector3(-0.2, 1.5, 1.0) }, uMin: { value: new THREE.Vector3(-4.2, 0, -2.6) }, uMax: { value: new THREE.Vector3(4.2, 2.74, 4.4) },
};

const octets = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };

function geometrie(d) {
  const g = new THREE.BufferGeometry(), q = new Uint16Array(octets(d.p)), p = new Float32Array(d.n * 3);
  for (let i = 0; i < d.n; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = d.lo[k] + q[i * 4 + k] / 65535 * d.d[k];
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(octets(d.nor)), 4, true));
  if (d.c) g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(octets(d.c)), 4, true));
  if (d.mr) g.setAttribute('aMR', new THREE.BufferAttribute(new Uint8Array(octets(d.mr)), 4, true));
  if (d.lm) g.setAttribute('aLm', new THREE.BufferAttribute(new Uint16Array(octets(d.lm)), 2, true));
  if (d.lu) g.setAttribute('aLu', new THREE.BufferAttribute(new Uint8Array(octets(d.lu)), 4, true));
  if (d.uv) g.setAttribute('uv', d.lm || d.lu ? new THREE.BufferAttribute(new Float32Array(octets(d.uv)), 2) : new THREE.BufferAttribute(new Uint16Array(octets(d.uv)), 2, true));
  g.setIndex(new THREE.BufferAttribute(d.i32 ? new Uint32Array(octets(d.i)) : new Uint16Array(octets(d.i)), 1));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

/** Matériau standard dont la lumière vient des calculs faits à l'avance.
 *  mode : 'carte' (murs), 'points' (objets), 'instance' (produits en rayon), 'main' (produit pris en main). */
function matiere(mode, opts = {}, cartes) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, ...opts });
  m.customProgramCacheKey = () => 'gi-' + mode;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    if (cartes) { s.uniforms.tAmb = { value: cartes[0] }; s.uniforms.tRub = { value: cartes[1] }; }
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aC; attribute vec4 aMR; varying vec3 vC; varying vec2 vMR; varying vec3 vMonde; varying vec4 vLu; varying vec2 vLm; varying vec3 vNm;
      ${mode === 'carte' ? 'attribute vec2 aLm;' : mode === 'main' ? '' : 'attribute vec4 aLu;'}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vC = aC.rgb; vMR = aMR.xy; vec4 gw = vec4(transformed, 1.); vec3 gn = objectNormal;
      #ifdef USE_INSTANCING
        gw = instanceMatrix * gw; gn = mat3(instanceMatrix) * gn;
      #endif
      vMonde = (modelMatrix * gw).xyz; vNm = normalize(mat3(modelMatrix) * gn);
      ${mode === 'carte' ? 'vLm = aLm; vLu = vec4(0.);' : mode === 'points' ? 'vLu = vec4(aLu.rgb * aLu.rgb * 3., aLu.a * aLu.a * 4.); vLm = vec2(0.);' : mode === 'instance' ? 'vLu = aLu; vLm = vec2(0.);' : 'vLu = vec4(1.); vLm = vec2(0.);'}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vC; varying vec2 vMR; varying vec3 vMonde; varying vec4 vLu; varying vec2 vLm; varying vec3 vNm;
      uniform vec3 uAmb; uniform float uRuban; uniform float uReflet; uniform vec3 uCentre; uniform vec3 uMin; uniform vec3 uMax;
      ${mode === 'carte' ? 'uniform sampler2D tAmb; uniform sampler2D tRub;' : ''}
      vec4 gLu;
      // Reflets justes dans la pièce : le rayon est recalé sur les murs de la boutique.
      vec3 recaler(vec3 r) {
        vec3 a = (uMax - vMonde) / r, b = (uMin - vMonde) / r, c = max(a, b);
        float d = min(min(c.x, c.y), c.z); return normalize(vMonde + r * max(d, .01) - uCentre);
      }`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vC * vC;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(vMR.y, .04);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMR.x;')
      .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace(/reflectVec = inverseTransformDirection\( reflectVec, viewMatrix \);/, m0 => m0 + (mode === 'main' ? '' : ' reflectVec = recaler(reflectVec);')))
      .replace('#include <lights_fragment_maps>', mode === 'main' ? THREE.ShaderChunk.lights_fragment_maps : `
        ${mode === 'carte' ? 'vec3 ga = texture2D(tAmb, vLm).rgb; float gr = texture2D(tRub, vLm).r; gLu = vec4(ga * ga * 3., gr * gr * 4.);' : mode === 'instance' ? 'gLu = vLu * (.52 + .55 * max(vNm.y, 0.) + .28 * (1. - abs(vNm.y)));' : 'gLu = vLu;'}
        ${mode === 'instance' ? 'gLu.rgb = mix(gLu.rgb, vec3(dot(gLu.rgb, vec3(.4, .3, .3))), .6) * 1.35;' : ''} gLu.rgb *= uAmb; gLu.a *= uRuban; gLu.rgb = mix(gLu.rgb, vec3(dot(gLu.rgb, vec3(.34, .36, .30))), .34); gLu.a = gLu.a * gLu.a / (gLu.a + .62);  gLu.a /= 1. + gLu.a * .22;
        irradiance += gLu.rgb * PI;
        #if defined( USE_ENVMAP )
          float occ = clamp(dot(gLu.rgb, vec3(.5)) + gLu.a, 0., 1.);
          vec3 rf = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
          rf = mix(rf, vec3(1.08, .97, .84) * dot(rf, vec3(.45, .4, .15)) * 2.1, metalnessFactor * .62); // l'or reste or, même entouré de rose
          rf = mix(rf, vec3(dot(rf, vec3(.4, .4, .2))), (1. - metalnessFactor) * .55);
          radiance += rf * mix(.35, 1., occ) * uReflet;
        #endif`)
      .replace('#include <opaque_fragment>', mode === 'main' ? '#include <opaque_fragment>' : `
        // Les rubans dorés gardent leur jaune sur le rose, comme sur la photo de la boutique.
        float gl = gLu.a; vec3 teinte = mix(vec3(1., .33, .035), vec3(1., .64, .045), smoothstep(.05, 1.0, gl));
        ${mode === 'points' ? 'teinte.g *= .74;' : ''}
        float gd = dot(material.diffuseColor, vec3(.45, .35, .2));
        outgoingLight += teinte * gl * mix(min(material.diffuseColor, vec3(.62)), vec3(min(gd, .55) * 1.25 + ${mode === 'points' ? '.10 * smoothstep(.03, .10, gd)' : '.01'}), .66) * (1. - metalnessFactor * .8);
        #include <opaque_fragment>`);
  };
  return m;
}

/** Plaque finement découpée : x en largeur, z en hauteur, face tournée vers -y. */
function plaque(nx, nz) {
  const P = [], U = [], I = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { P.push(i / nx - .5, 0, j / nz); U.push(i / nx, j / nz); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1; I.push(a, b, c + 1, a, c + 1, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
/** Matière « photographie » : la vraie photo du produit, ses couleurs intactes, posée sur un volume doux.
 *  genre : 'rayon' (en étagère), 'main' (pris en main), 'halo' (lumière dorée autour du produit visé). */
function photo(genre, { map, decoupe, volume, canal }) {
  const rayon = genre === 'rayon', halo = genre === 'halo';
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, alphaToCoverage: rayon, transparent: !rayon, depthWrite: !halo, blending: halo ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { map: { value: map || null }, tD: { value: decoupe }, tV: { value: volume }, canal: { value: new THREE.Vector2(canal ? 0 : 1, canal ? 1 : 0) }, uOeil: uni.uOeil, uAmb: uni.uAmb, uR: { value: new THREE.Vector4() }, uM: { value: new THREE.Vector4() }, uD: { value: new THREE.Vector4() }, uT: { value: new THREE.Vector4() }, hd: { value: 0 } },
    vertexShader: `
      ${rayon ? 'attribute vec4 aR, aT, aLu;' : 'uniform vec4 uR, uT;'} uniform sampler2D tV; uniform vec2 canal; uniform vec3 uOeil;
      varying vec2 vU; varying vec4 vR; varying vec3 vN; varying vec3 vLu; varying vec3 vVue; varying vec2 vT;
      float haut(vec2 u) { vec4 r = ${rayon ? 'aR' : 'uR'}; return dot(textureLod(tV, r.xy + clamp(u, 0., 1.) * r.zw, 0.).rg, canal); }
      void main() {
        vec4 T = ${rayon ? 'aT' : 'uT'}; vR = ${rayon ? 'aR' : 'uR'}; vT = T.xy; vU = uv; ${halo ? 'vU = (uv - .5) * (1. + .05 / T.xy) + .5;' : ''}
        float e = .03, h = haut(vU), hx = (haut(vU + vec2(e, 0.)) - haut(vU - vec2(e, 0.))) * T.z / (2. * e * T.x), hz = (haut(vU + vec2(0., e)) - haut(vU - vec2(0., e))) * T.z / (2. * e * T.y);
        vec3 p = vec3((vU.x - .5) * T.x, -h * T.z ${halo ? '+ .006' : ''}, vU.y * T.y), n = normalize(vec3(-hx, -1., -hz)); vLu = ${rayon ? 'aLu.rgb + aLu.a * vec3(.9, .55, .15)' : 'vec3(1.)'};
        mat4 I = mat4(1.); ${rayon ? 'I = instanceMatrix;' : ''}
        ${genre === 'main' ? '' : `vec3 c = transpose(mat3(${rayon ? 'instanceMatrix' : 'modelMatrixLocal'})) * (uOeil - ${rayon ? 'instanceMatrix[3].xyz' : 'modelMatrixLocal[3].xyz'}); // le produit se présente au visiteur
        float a = T.w > 1.5 ? atan(c.x, -c.y) : clamp(atan(c.x, -c.y), -.62, .62) * .8, s = sin(a), k = cos(a); mat2 r = mat2(k, s, -s, k); p.xy = r * p.xy; n.xy = r * n.xy;`}
        vec4 q = modelViewMatrix * I * vec4(p * min(T.w, 1.), 1.); vN = normalize(normalMatrix * mat3(I) * n); vVue = -q.xyz; gl_Position = projectionMatrix * q; ${rayon ? 'if (T.w < .5) gl_Position = vec4(2., 2., 2., 1.);' : ''}
      }`.replaceAll('modelMatrixLocal', 'uLoc').replace('void main', halo ? 'uniform mat4 uLoc; void main' : 'void main'),
    fragmentShader: `
      uniform sampler2D map, tD; uniform vec2 canal; uniform vec3 uAmb; uniform vec4 uM, uD; uniform float hd; varying vec2 vU; varying vec4 vR; varying vec3 vN; varying vec3 vLu; varying vec3 vVue; varying vec2 vT;
      float coupe(vec2 u) { if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return 0.; return dot(texture2D(tD, vR.xy + u * vR.zw).rg, canal); }
      void main() {
        ${halo ? `float g = 0., m = coupe(vU); for (int i = 0; i < 14; i++) { float a = float(i) * .4488; vec2 d = vec2(cos(a), sin(a)) / vT; g += coupe(vU + d * .0055) * .6 + coupe(vU + d * .013) * .4; } g /= 14.; float v = smoothstep(.04, .75, g) * (1. - smoothstep(.3, .8, m)); gl_FragColor = vec4(vec3(1.5, .98, .32) * v, 1.); return;` : `
        vec2 um = ${rayon ? 'vR.xy + vU * vR.zw' : 'uM.xy + vU * uM.zw'}; vec3 c = texture2D(map, um).rgb; float al = ${rayon ? 'coupe(vU)' : 'hd > .5 ? texture2D(map, uD.xy + vU * uD.zw).r : coupe(vU)'};
        al = clamp((al - .55) / max(fwidth(al) * 1.2, .02) + .5, 0., 1.); if (al < .03) discard;
        vec3 n = normalize(vN), v = normalize(vVue); if (!gl_FrontFacing) n = -n; vec3 l = vLu * uAmb; float y = dot(l, vec3(.35, .4, .25));
        vec3 lum = mix(vec3(1.), l / max(y, .05), .16) * ${rayon ? 'clamp(.66 + .42 * y, .72, 1.12)' : '1.03'};
        vec3 L = normalize(vec3(.25, .75, .75)); lum *= .84 + .2 * max(dot(n, L), 0.); vec3 h = normalize(L + v);
        c = c * lum + vec3(1., .96, .93) * (pow(max(dot(n, h), 0.), 60.) * ${rayon ? '.10' : '.16'} + pow(1. - abs(dot(n, v)), 4.) * .10);
        // Couleurs fidèles : on compense d'avance le contraste appliqué à la boutique
        c = pow(max(c, vec3(0.)) / 1.24, vec3(1. / 1.2)); gl_FragColor = vec4(c, al);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>`}
      }`,
  });
}

const HAUT = new THREE.Vector3(0, 1, 0);
export class Monde {
  constructor(toile, { mobile, calme }) {
    this.mobile = mobile; this.calme = calme;
    const r = this.r = new THREE.WebGLRenderer({ canvas: toile, antialias: mobile, powerPreference: 'high-performance', alpha: false });
    r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = 1; r.autoClear = false; r.info.autoReset = false;
    this.dprMax = Math.min(devicePixelRatio || 1, mobile ? 1.6 : 2); this.dpr = Math.min(this.dprMax, mobile ? 1.35 : 1.75);
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#3a1224');
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.05, 30); this.cam.rotation.order = 'YXZ';
    this.racine = new THREE.Group(); this.racine.rotation.x = -Math.PI / 2; this.scene.add(this.racine);
    // Scène « en main » : le produit choisi, devant la caméra
    this.main = new THREE.Scene(); this.voile = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: false, blending: THREE.CustomBlending, depthTest: false, depthWrite: false, uniforms: { f: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,.0,1.);}', fragmentShader: 'uniform float f; varying vec2 u; void main(){ gl_FragColor=vec4(.10,.02,.055, f*(.50+.22*distance(u,vec2(.5)))); }' }));
    this.voile.frustumCulled = false; this.voile.renderOrder = -10; this.main.add(this.voile);
    const cle = new THREE.DirectionalLight('#fff6f0', 2.1), ct = new THREE.DirectionalLight('#ffb4d2', 1.1); cle.position.set(1.2, 2, 2); ct.position.set(-2, .6, -.6); this.lampes = new THREE.Group(); this.lampes.add(cle, ct, cle.target, ct.target); this.main.add(this.lampes);
    this.pos = { x: -.15, y: -3.75 }; this.lacet = 0; this.tangage = -.03; this.v = { x: 0, y: 0 }; this.touches = new Set(); this.manche = { x: 0, y: 0 };
    this.mode = 'intro'; this.chemin = null; this.inspecte = null; this.survol = -1; this.horloge = new THREE.Clock(); this.mesures = []; this.ecoute = {};
    toile.addEventListener('webglcontextlost', e => { e.preventDefault(); this.perdu = true; this.ecoute.perdu?.(); });
  }

  async charger(avance) {
    const poids = { 'boutique.json': 2400, 'lumiere-ambiance.webp': 900, 'lumiere-ruban.webp': 500, 'planche-0.webp': 900, 'planche-1.webp': 700, 'decoupe.webp': 300, 'volume.webp': 90, 'logo.webp': 20, 'marbre.webp': 15, 'bois.webp': 26, 'sol.webp': 8 }, recu = {};
    const total = Object.values(poids).reduce((a, b) => a + b), dire = () => avance(Object.entries(poids).reduce((s, [k, p]) => s + p * (recu[k] || 0), 0) / total);
    const lire = async n => {
      for (let essai = 0; ; essai++) try {
        const rep = await fetch(n); if (!rep.ok) throw new Error(n + ' ' + rep.status);
        const lec = rep.body.getReader(), bouts = []; let k = 0;
        for (;;) { const { done, value } = await lec.read(); if (done) break; bouts.push(value); k += value.length; recu[n] = Math.min(.98, k / (poids[n] * 1024)); dire(); }
        recu[n] = 1; dire(); return new Blob(bouts);
      } catch (e) { if (essai > 1) throw e; await new Promise(f => setTimeout(f, 700 * (essai + 1))); }
    };
    const image = async (n, srgb, rep) => {
      const url = URL.createObjectURL(await lire(n)), im = new Image(); im.src = url; await im.decode();
      const t = new THREE.Texture(im); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = true; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.anisotropy = Math.min(this.mobile ? 4 : 8, this.r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t;
    };
    const [json, amb, rub, p0, p1, decoupe, volume, logo, marbre, bois, sol] = await Promise.all([lire('boutique.json').then(b => b.text()), image('lumiere-ambiance.webp'), image('lumiere-ruban.webp'), image('planche-0.webp', 1), image('planche-1.webp', 1), image('decoupe.webp'), image('volume.webp'), image('logo.webp', 1), image('marbre.webp', 1, 1), image('bois.webp', 1, 1), image('sol.webp', 1, 1)]);
    this.monter(JSON.parse(json), { amb, rub, p0, p1, decoupe, volume, logo, marbre, bois, sol });
  }

  monter(d, t) {
    this.d = d; this.murs = d.murs;
    for (const f of d.fixe) this.racine.add(new THREE.Mesh(geometrie(f), matiere(f.type === 'LM' ? 'carte' : 'points', { map: f.tex ? t[f.tex] : null, side: f.type === 'LM' ? THREE.FrontSide : THREE.DoubleSide }, [t.amb, t.rub])));
    const force = { led: 1.5, halo: 1.55, spot: 1.5, led_blanc: 1.15, ampoule: 1.5, jour: .86 };
    for (const e of d.emi) this.racine.add(new THREE.Mesh(geometrie(e), new THREE.MeshBasicMaterial({ color: new THREE.Color(e.nom === 'led' || e.nom === 'halo' ? '#FFCB38' : e.coul).multiplyScalar(force[e.nom] || 1), side: THREE.DoubleSide })));
    // Vrais produits : photos détourées, bombées par leur carte de volume, une seule passe par planche
    const verre = new THREE.MeshStandardMaterial({ color: '#c98aa2', roughness: .04, metalness: 0, transparent: true, opacity: .06, depthWrite: false, envMapIntensity: 1.6 });
    this.t = t; this.fiches = d.produits; this.produits = new THREE.Group(); this.racine.add(this.produits); this.grilleP = plaque(14, 18);
    this.poses = d.poses.map(([id, x, y, z, a, e, ...lu], i) => { const q = d.produits[id], [w, h] = q.t; return { i, id, cle: id, x, y, z, a, lu, w, h, q, m: new THREE.Matrix4().makeRotationZ(a).setPosition(x, y, z), v: Math.abs(x + .35) < .75 && Math.abs(y + 1.7) < .35 || Math.abs(x - .9) < .25 && Math.abs(y - .43) < .15 ? 2 : 1 }; });
    for (const p of this.poses) p.b = p.v > 1 ? new THREE.Box3(new THREE.Vector3(-p.w / 2, -p.w * .4, 0), new THREE.Vector3(p.w / 2, p.w * .4, p.h)) : new THREE.Box3(new THREE.Vector3(-p.w / 2, -.05, 0), new THREE.Vector3(p.w / 2, .03, p.h)); // v = 2 : produit visible de tous les côtés
    for (const p of this.poses) p.inv = p.m.clone().invert();
    for (const n of [0, 1]) {
      const L = this.poses.filter(p => p.q.p === n), g = this.grilleP.clone(), im = new THREE.InstancedMesh(g, photo('rayon', { map: t['p' + n], decoupe: t.decoupe, volume: t.volume, canal: n }), L.length), R = new Float32Array(L.length * 4), T = new Float32Array(L.length * 4), U = new Float32Array(L.length * 4);
      L.forEach((p, k) => { im.setMatrixAt(k, p.m); R.set(p.q.r, k * 4); T.set([p.w, p.h, p.q.v, p.v], k * 4); U.set(p.lu, k * 4); p.im = im; p.k = k; });
      g.setAttribute('aR', new THREE.InstancedBufferAttribute(R, 4)); g.setAttribute('aT', new THREE.InstancedBufferAttribute(T, 4)); g.setAttribute('aLu', new THREE.InstancedBufferAttribute(U, 4)); im.frustumCulled = false; this.produits.add(im);
    }
    // Ombres douces au pied, et petits socles dorés sous montres et bracelets
    const om = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; void main(){ float d=max(0.,1.-length(u*vec2(1.,1.))); gl_FragColor=vec4(.16,.02,.07,.62*d*d*(3.-2.*d)); }' }), this.poses.length); const M = new THREE.Matrix4(), S = new THREE.Matrix4();
    const surS = this.poses.filter(p => q3(p.id)), so = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({ vertexShader: 'varying vec3 n; varying vec3 q; void main(){ n=normalize(mat3(instanceMatrix)*normal); q=position; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 n; varying vec3 q; void main(){ vec3 N=normalize(n); float l=N.z>.5?.95:.62+.22*abs(N.y); l+=.35*exp(-pow((q.x-.12+q.z*.2)*6.,2.)); vec3 c=vec3(.86,.60,.20)*l; gl_FragColor=vec4(pow(c/1.24,vec3(1./1.2)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }), surS.length); function q3(id) { return d.produits[id].k === 'mo' || d.produits[id].k === 'br'; }
    this.poses.forEach((p, k) => { const s = q3(p.id) ? (d.produits[p.id].k === 'mo' ? .014 : .022) : 0; M.makeRotationZ(p.a).setPosition(p.x, p.y, p.z - s + .0015); om.setMatrixAt(k, M.multiply(S.makeScale(p.w * 1.18, .10, 1))); });
    surS.forEach((p, k) => { const s = p.q.k === 'mo' ? .014 : .022; M.makeRotationZ(p.a).setPosition(p.x, p.y + 0, p.z - s / 2); so.setMatrixAt(k, M.multiply(S.makeScale(p.q.k === 'mo' ? .062 : .085, .046, s))); }); om.frustumCulled = so.frustumCulled = false; this.produits.add(om, so);
    this.ecranPC(d.ecran, t.logo);
    // Vitrine de l'îlot
    const bord = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = clamp(opacity * (.45 + 4.2 * pow(1. - abs(dot(normal, geometryViewDir)), 2.4)) + dot(outgoingLight, vec3(.12)), 0., .85);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'gi-verre'; return m; };
    const [a, b] = d.vitrine, vit = new THREE.Mesh(new THREE.BoxGeometry(b[0] - a[0], b[1] - a[1], b[2] - a[2]), bord(verre)); vit.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); this.racine.add(vit);
    // Halo doré du produit visé
    this.mHalo = photo('halo', { decoupe: t.decoupe, volume: t.volume, canal: 0 }); this.mHalo.uniforms.uLoc = { value: new THREE.Matrix4() }; this.contour = new THREE.Mesh(this.grilleP, this.mHalo); this.contour.matrixAutoUpdate = false; this.contour.frustumCulled = false; this.contour.visible = false; this.racine.add(this.contour);
    // Reflets : la boutique se photographie elle-même, une fois
    this.miroirPret = false; const cible = new THREE.WebGLCubeRenderTarget(this.mobile ? 256 : 512, { type: THREE.HalfFloatType, generateMipmaps: false }), cc = new THREE.CubeCamera(.05, 30, cible); cc.position.copy(uni.uCentre.value); this.scene.add(cc); this.r.autoClear = true; cc.update(this.r, this.scene); this.r.autoClear = false; this.scene.remove(cc);
    const pm = new THREE.PMREMGenerator(this.r), env = pm.fromCubemap(cible.texture).texture; this.scene.environment = env; const studio = new RoomEnvironment(); this.main.environment = pm.fromScene(studio, .03).texture; studio.dispose(); this.main.environmentIntensity = .62; cible.dispose(); pm.dispose();
    // Grand miroir
    const X = d.miroir.map(p => p[0]), Z = d.miroir.map(p => p[2]), w = Math.max(...X) - Math.min(...X), h = Math.max(...Z) - Math.min(...Z);
    const mi = this.miroir = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: this.mobile ? 320 : 720, textureHeight: this.mobile ? 640 : 1280, color: 0xb9b3b5, multisample: this.mobile ? 0 : 4 }); mi.position.copy(V((Math.min(...X) + Math.max(...X)) / 2, d.miroir[0][1] + .004, (Math.min(...Z) + Math.max(...Z)) / 2)); mi.rotation.y = Math.PI; this.scene.add(mi);
    this.grille(); if (!this.mobile) this.composer();
    this.taille(); this.pret = true;
  }

  composer() {
    const c = this.comp = new EffectComposer(this.r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    c.addPass(new RenderPass(this.scene, this.cam)); this.lueur = new UnrealBloomPass(new THREE.Vector2(4, 4), .15, .45, 1.36); c.addPass(this.lueur); c.addPass(new OutputPass());
  }

  /** Écran de l'ordinateur : le logo de la maison apparaît, puis une lumière dorée le parcourt. */
  ecranPC(c, logo) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const im = logo.image, k = (im.width / im.height) / 1.613; this.pcC = [c.reduce((s, q) => s + q[0], 0) / 4, c.reduce((s, q) => s + q[1], 0) / 4]; this.pcT = 0;
    this.pc = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { logo: { value: logo }, a: { value: 0 }, t: { value: 0 }, r: { value: new THREE.Vector2(.62 * k, .62) } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `
      uniform sampler2D logo; uniform float a, t; uniform vec2 r; varying vec2 u;
      void main() {
        vec2 q = (u - .5) / (r * (1. + .012 * sin(t * .9))) + .5; float d = length((u - .5) * vec2(1.6, 1.)); vec3 f = mix(vec3(.34, .035, .11), vec3(.06, .008, .022), smoothstep(0., .85, d));
        vec4 l = vec4(0.); if (all(greaterThan(q, vec2(0.))) && all(lessThan(q, vec2(1.)))) l = texture2D(logo, q);
        float tr = smoothstep(q.x - .25, q.x + .02, a * 1.35 - .1 + (q.y - .5) * .2), p = fract(t * .16) * 2.6 - .8, b = exp(-pow((q.x + (q.y - .5) * .35 - p) * 7., 2.));
        f += vec3(1., .62, .18) * .20 * a * exp(-d * d * 9.); vec3 o = vec3(.93, .66, .22) * (.95 + .10 * sin(t * 1.3)); o = mix(o, l.rgb, .5) * 1.05 + vec3(1., .85, .5) * b * .9;
        f = mix(f, o, l.a * tr); gl_FragColor = vec4(f, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.racine.add(this.pc);
  }
  temps(t, dt) { const u = this.pc.material.uniforms, pres = Math.hypot(this.pcC[0] - this.pos.x, this.pcC[1] - this.pos.y) < 3.4 || this.mode === 'intro'; u.t.value = t; u.a.value = this.calme ? 1 : borne(u.a.value + (pres ? dt / 1.8 : -dt / 1.2), 0, 1); }

  taille() {
    const w = innerWidth, h = innerHeight; this.L = w; this.H = h; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); if (this.comp) { this.comp.setPixelRatio(this.dpr); this.comp.setSize(w, h); }
    this.cam.aspect = w / h; this.cam.fov = w / h < .8 ? 68 : w / h < 1.2 ? 62 : 54; this.cam.updateProjectionMatrix();
  }

  // ---------- Déplacements ----------
  bloque(x, y, r = RAYON) {
    if (x < PIECE.x0 + r || x > PIECE.x1 - r || y < PIECE.y0 + r || y > PIECE.y1 - r) return true;
    for (const [a, b, c, d] of this.murs) { const dx = x - borne(x, a, b), dy = y - borne(y, c, d); if (dx * dx + dy * dy < r * r) return true; } return false;
  }
  grille() { const p = this.pas = .1; this.gx = Math.round((PIECE.x1 - PIECE.x0) / p); this.gy = Math.round((PIECE.y1 - PIECE.y0) / p); this.libre = new Uint8Array(this.gx * this.gy); for (let j = 0; j < this.gy; j++) for (let i = 0; i < this.gx; i++) this.libre[j * this.gx + i] = this.bloque(...this.case(i, j), RAYON + .03) ? 0 : 1; }
  case(i, j) { return [PIECE.x0 + (i + .5) * this.pas, PIECE.y0 + (j + .5) * this.pas]; }
  proche(x, y) { let m = 1e9, r = -1; for (let j = 0; j < this.gy; j++) for (let i = 0; i < this.gx; i++) if (this.libre[j * this.gx + i]) { const [a, b] = this.case(i, j), d = (a - x) ** 2 + (b - y) ** 2; if (d < m) { m = d; r = j * this.gx + i; } } return r; }
  droite(a, b) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .05); for (let i = 1; i <= n; i++) if (this.bloque(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, RAYON + .005)) return false; return true; }
  trajet(x, y) {
    const s = this.proche(this.pos.x, this.pos.y), f = this.proche(x, y), G = this.gx, cout = new Float32Array(this.libre.length).fill(1e9), par = new Int32Array(this.libre.length).fill(-1), fi = f % G, fj = (f / G) | 0, ouv = [[0, s]]; cout[s] = 0;
    const h = c => Math.hypot(c % G - fi, ((c / G) | 0) - fj);
    while (ouv.length) {
      let m = 0; for (let k = 1; k < ouv.length; k++) if (ouv[k][0] < ouv[m][0]) m = k; const [, c] = ouv.splice(m, 1)[0]; if (c === f) break; const ci = c % G, cj = (c / G) | 0;
      for (let dj = -1; dj < 2; dj++) for (let di = -1; di < 2; di++) { if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= G || j >= this.gy) continue; const n = j * G + i; if (!this.libre[n]) continue; const k = cout[c] + Math.hypot(di, dj); if (k < cout[n] - 1e-4) { cout[n] = k; par[n] = c; ouv.push([k + h(n), n]); } }
    }
    let L = []; for (let c = f; c !== -1; c = par[c]) L.unshift(this.case(c % G, (c / G) | 0)); if (par[f] === -1 && f !== s) return null; L[0] = [this.pos.x, this.pos.y];
    const R = [L[0]]; let i = 0; while (i < L.length - 1) { let k = L.length - 1; while (k > i + 1 && !this.droite(L[i], L[k])) k--; R.push(L[k]); i = k; } return R;
  }
  /** Marche guidée jusqu'à un point, en tournant le regard vers une cible. */
  aller(x, y, cible, fin) {
    const c = this.trajet(x, y); if (!c) { fin?.(); return; }
    let l = 0; const S = [0]; for (let i = 1; i < c.length; i++) S.push(l += Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
    if (this.calme) { [this.pos.x, this.pos.y] = c.at(-1); if (cible) this.regarder(cible); this.chemin = null; fin?.(); return; }
    this.chemin = { c, S, l, t: 0, duree: borne(l / 1.75 + .35, .55, 5.5), l0: this.lacet, t0: this.tangage, cible, fin, court: l < .5 };
  }
  angles(cible, x = this.pos.x, y = this.pos.y) { const dx = cible[0] - x, dy = cible[1] - y; return [-Math.atan2(dx, dy), Math.atan2(cible[2] - YEUX, Math.hypot(dx, dy))]; }
  regarder(c) { [this.lacet, this.tangage] = this.angles(c); }
  arreter() { this.chemin = null; }

  avancer(dt) {
    const k = this.touches, a = this.manche; let f = (k.has('av') ? 1 : 0) - (k.has('ar') ? 1 : 0) - a.y, c = (k.has('dr') ? 1 : 0) - (k.has('ga') ? 1 : 0) + a.x; const n = Math.hypot(f, c); if (n > 1) { f /= n; c /= n; }
    if (n > .05) this.arreter();
    if (this.chemin) {
      const q = this.chemin; q.t = Math.min(1, q.t + dt / q.duree); const s = doux(q.t) * q.l; let i = 1; while (i < q.S.length - 1 && q.S[i] < s) i++; const u = q.S[i] > q.S[i - 1] ? (s - q.S[i - 1]) / (q.S[i] - q.S[i - 1]) : 1; const A = q.c[i - 1], B = q.c[i] || A;
      const ox = this.pos.x, oy = this.pos.y; this.pos.x = A[0] + (B[0] - A[0]) * u; this.pos.y = A[1] + (B[1] - A[1]) * u; this.bouge = Math.hypot(this.pos.x - ox, this.pos.y - oy);
      let but = this.lacet, tan = this.tangage; const [cl, ct] = q.cible ? this.angles(q.cible) : [null, 0];
      if (q.cible && (q.court || q.t > .45)) { but = cl; tan = ct; } else if (!q.court) { but = -Math.atan2(B[0] - A[0], B[1] - A[1]); tan = -.04; }
      const v = 1 - Math.exp(-dt * (q.t > .45 ? 5.5 : 3.6)); this.lacet += versAngle(this.lacet, but) * v; this.tangage += (tan - this.tangage) * v;
      if (q.t >= 1 && (!q.cible || Math.abs(versAngle(this.lacet, but)) + Math.abs(tan - this.tangage) < .03)) { this.chemin = null; q.fin?.(); }
      return;
    }
    const vmax = k.has('vite') ? 2.7 : 1.65, s = Math.sin(this.lacet), co = Math.cos(this.lacet), vx = (c * co - f * s) * vmax, vy = (f * co + c * s) * vmax, r = 1 - Math.exp(-dt * 9); this.v.x += (vx - this.v.x) * r; this.v.y += (vy - this.v.y) * r;
    const pas = Math.max(1, Math.ceil(Math.hypot(this.v.x, this.v.y) * dt / .06)); let m = 0;
    for (let i = 0; i < pas; i++) { const nx = this.pos.x + this.v.x * dt / pas, ny = this.pos.y + this.v.y * dt / pas; if (!this.bloque(nx, this.pos.y)) { m += Math.abs(nx - this.pos.x); this.pos.x = nx; } else this.v.x = 0; if (!this.bloque(this.pos.x, ny)) { m += Math.abs(ny - this.pos.y); this.pos.y = ny; } else this.v.y = 0; }
    this.bouge = m; if (m > .002) this.ecoute.marche?.(m);
    const tg = (k.has('tg') ? 1 : 0) - (k.has('td') ? 1 : 0); if (tg) this.lacet += tg * dt * 1.7;
  }
  tourner(dx, dy) { if (this.inspecte) { this.inspecte.ry = borne(this.inspecte.ry + dx * .008, -.85, .85); this.inspecte.rx = borne(this.inspecte.rx + dy * .006, -.45, .45); this.inspecte.libre = 2.5; return; } if (this.chemin && !this.chemin.court) this.arreter(); const k = this.mobile ? .0052 : .0036; this.lacet += dx * k; this.tangage = borne(this.tangage + dy * k, -1.05, .85); }

  // ---------- Désignation ----------
  rayon(px, py) {
    const n = new THREE.Vector2(px / this.L * 2 - 1, 1 - py / this.H * 2), rc = this.rc ||= new THREE.Raycaster(); rc.setFromCamera(n, this.cam); const o = rc.ray.origin, d = rc.ray.direction; return new THREE.Ray(new THREE.Vector3(o.x, -o.z, o.y), new THREE.Vector3(d.x, -d.z, d.y));
  }
  viser(px, py) {
    const R = this.rayon(px, py), T = new THREE.Vector3(), L = this.tRay ||= new THREE.Ray(); let lim = Infinity;
    const obst = this.obst ||= [[-1.5, .56, .35, .98, 0, .95], [.56, 1.45, .22, .82, 0, .925], [.92, 1.45, .82, 1.35, 0, 2.74], [-1.15, .45, -2.11, -1.39, 0, .88], [-.12, .38, .44, .82, .95, 1.0], [-.12, .38, .74, .84, .95, 1.27], [-.70, -.39, .68, .92, .95, 1.42]].map(b => new THREE.Box3(new THREE.Vector3(b[0], b[2], b[4]), new THREE.Vector3(b[1], b[3], b[5])));
    for (const b of obst) if (R.intersectBox(b, T)) lim = Math.min(lim, T.distanceTo(R.origin));
    let m = null, dm = lim + .01; const g = this.boite ||= new THREE.Box3();
    for (const p of this.poses) { L.copy(R).applyMatrix4(p.inv); g.copy(p.b).expandByScalar(.008); if (!L.intersectBox(g, T)) continue; const d = T.applyMatrix4(p.m).distanceTo(R.origin); if (d < dm) { dm = d; m = p; } }
    if (m) return { pose: m, d: dm };
    if (R.direction.z < -.02) { const t = -R.origin.z / R.direction.z; if (t < lim && t < 9) return { sol: [R.origin.x + R.direction.x * t, R.origin.y + R.direction.y * t] }; }
    return null;
  }
  designer(p) {
    if (this.vise === p) return; this.vise = p; this.contour.visible = !!p; if (!p) return; const u = this.mHalo.uniforms;
    u.uR.value.set(...p.q.r); u.uT.value.set(p.w, p.h, p.q.v, p.v); u.canal.value.set(p.q.p ? 0 : 1, p.q.p ? 1 : 0); this.contour.matrix.copy(p.m); u.uLoc.value.copy(p.m);
  }
  ecran(p) { const v = new THREE.Vector3(0, 0, p.h).applyMatrix4(p.m), w = V(v.x, v.y, v.z).project(this.cam); return [(w.x + 1) / 2 * this.L, (1 - w.y) / 2 * this.H, w.z < 1]; }
  /** Où se tenir pour regarder un produit de près. */
  devant(p, d = 1.05) { for (const [r, da] of [[d, 0], [d, .5], [d, -.5], [d + .3, 0], [d + .3, .8], [d + .3, -.8], [d + .6, .3], [d + .6, -.3], [d + .9, 0]]) { const a = p.a + da, x = p.x + Math.sin(a) * r, y = p.y - Math.cos(a) * r; if (!this.bloque(x, y, RAYON + .04)) return [x, y]; } const q = this.proche(p.x, p.y); return this.case(q % this.gx, (q / this.gx) | 0); }
  distance(p) { return Math.hypot(p.x - this.pos.x, p.y - this.pos.y); }
  approcher(p, fin) { const [x, y] = this.devant(p); this.aller(x, y, [p.x, p.y, p.z + .07], fin); }
  trouver(id) { const L = this.poses.filter(p => p.id === id); return L.sort((a, b) => this.distance(a) - this.distance(b))[0]; }

  // ---------- Produit pris en main ----------
  prendre(p) {
    this.poser(true); this.designer(null);
    const m = photo('main', { map: this.t['p' + p.q.p], decoupe: this.t.decoupe, volume: this.t.volume, canal: p.q.p }), u = m.uniforms; u.uR.value.set(...p.q.r); u.uM.value.set(...p.q.r); u.uT.value.set(p.w, p.h, p.q.v * 1.35, 1);
    const gr = new THREE.Group(), pivot = new THREE.Group(), corps = new THREE.Mesh(this.grilleP, m); corps.rotation.x = -Math.PI / 2; corps.position.y = -p.h / 2; corps.frustumCulled = false; pivot.add(corps); gr.add(pivot); this.main.add(gr);
    const q = this.inspecte = { p, gr, pivot, m,  dep: V(p.x, p.y, p.z + p.h / 2), ang: p.a, t: 0, sens: 1, ry: 0, rx: 0, phase: 0, libre: 0, ech: 1 }; this.cacher(p, true); this.mode = 'produit';
    // La photo pleine définition remplace la vignette dès qu'elle arrive
    const im = new Image(); im.onload = () => { if (this.inspecte !== q) return; const x = new THREE.Texture(im); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; x.needsUpdate = true; u.map.value = x; u.uM.value.set(0, 0, .5, 1); u.uD.value.set(.5, 0, .5, 1); u.hd.value = 1; q.tex = x; }; im.src = `produits/${p.id}.webp`;
  }
  cacher(p, oui) { const a = p.im.geometry.attributes.aT; a.setW(p.k, oui ? 0 : p.v); a.needsUpdate = true; }
  poser(net) { const q = this.inspecte; if (!q) return; if (net) { this.main.remove(q.gr); q.m.dispose(); q.tex?.dispose(); this.cacher(q.p, false); this.inspecte = null; } else q.sens = -1; }
  grossir(k) { if (this.inspecte) this.inspecte.ech = borne(k, .8, 1.9); }
  animerMain(dt) {
    const q = this.inspecte, f = this.voile.material.uniforms.f; if (!q) { f.value = 0; return; }
    q.t = borne(q.t + q.sens * dt / (this.calme ? .01 : .75), 0, 1); const k = doux(q.t); f.value = k; if (q.sens < 0 && q.t <= 0) { this.poser(true); return; }
    // Le produit occupe la place laissée libre par la fiche, sur téléphone comme sur ordinateur
    const f0 = document.getElementById('fiche').getBoundingClientRect(), W = innerWidth, H = innerHeight; if (f0.width) { const bas = f0.width > W * .8; q.zone = [0, 66, bas ? W : f0.left, bas ? f0.top : H]; }
    const [x0, y0, x1, y1] = q.zone || [0, 66, W, H], dist = .62, h = Math.tan(this.cam.fov * Math.PI / 360) * dist, u = 2 * h / H, cx = ((x0 + x1) / W - 1), cy = 1 - (y0 + y1) / H, s = Math.min((x1 - x0) * u * .76 / q.p.w, (y1 - y0) * u * .86 / q.p.h);
    const but = new THREE.Vector3(cx * h * this.cam.aspect, cy * h, -dist).applyMatrix4(this.cam.matrixWorld); q.ea = (q.ea ?? 1) + (q.ech - (q.ea ?? 1)) * (1 - Math.exp(-dt * 8));
    q.gr.position.lerpVectors(q.dep, but, k); q.gr.scale.setScalar((1 + (s - 1) * k) * q.ea); q.gr.quaternion.setFromAxisAngle(HAUT, q.ang).slerp(this.cam.quaternion, k); // toujours bien droit face au visiteur : les proportions de la photo sont respectées
    if (q.libre > 0) q.libre -= dt; else if (!this.calme && q.sens > 0 && k === 1) { q.phase += dt; const r = 1 - Math.exp(-dt * 2.2); q.ry += (Math.sin(q.phase * .75) * .46 - q.ry) * r; q.rx += (Math.sin(q.phase * .5) * .06 - q.rx) * r; } q.pivot.rotation.set(q.rx * k, q.ry * k, 0); this.lampes.position.copy(q.gr.position); this.lampes.quaternion.copy(this.cam.quaternion);
  }

  // ---------- Image ----------
  image() {
    if (!this.pret || this.perdu) return; const dt = Math.min(.05, this.horloge.getDelta()), t = this.horloge.elapsedTime; this.regler();
    if (this.mode === 'intro') { const p = this.L / this.H < .8; const o = this.calme ? 0 : Math.sin(t * .16) * .22; this.cam.position.copy(V(o - (p ? 0 : .05), p ? -2.35 : -2.05, 1.5)); this.cam.rotation.set(p ? -.25 : -.03, o * .10 + (p ? 0 : .24), 0); }
    else { if (!this.inspecte || this.inspecte.sens < 0) this.avancer(dt); this.cam.position.copy(V(this.pos.x, this.pos.y, YEUX)); this.cam.rotation.set(this.tangage, this.lacet, 0); }
    if (this.entree) { const e = this.entree; e.t = Math.min(1, e.t + dt / e.d); const k = doux(e.t); const P = this.cam.position.clone(), Qf = this.cam.quaternion.clone(); this.cam.position.lerpVectors(e.p, P, k); this.cam.quaternion.slerpQuaternions(e.q, Qf, k); if (e.t >= 1) this.entree = null; }
    this.cam.updateMatrixWorld(); { const p = this.cam.position; uni.uOeil.value.set(p.x, -p.z, p.y); } this.temps(t, dt); this.animerMain(dt); this.r.info.reset(); this.r.setRenderTarget(null); this.r.clear();
    if (this.comp) this.comp.render(dt); else this.r.render(this.scene, this.cam);
    if (this.inspecte) { this.r.clearDepth(); this.r.render(this.main, this.cam); }
    this.ecoute.image?.();
  }
  /** Ajuste la finesse de l'image à la puissance de l'appareil. */
  regler() {
    const n = performance.now(); if (this.der && n - this.der < 250) this.mesures.push(n - this.der); this.der = n; if (this.mesures.length < 45) return; const L = this.mesures.sort((a, b) => a - b), m = L[22]; this.mesures = []; this.ips = Math.round(1000 / m); let d = this.dpr;
    if (m > 24 && d > .7) d = Math.max(.7, d * .85); else if (m < 14 && d < this.dprMax && (this.hausses = (this.hausses || 0) + 1) < 4) d = Math.min(this.dprMax, d * 1.12);
    if (m > 34 && this.comp && d <= .75) { this.comp.dispose(); this.comp = null; } if (d !== this.dpr) { this.dpr = d; this.taille(); }
  }
  demarrer() { const f = () => { this.boucle = requestAnimationFrame(f); if (!document.hidden) this.image(); }; f(); }
  transition(d = 1.6) { this.entree = this.calme ? null : { p: this.cam.position.clone(), q: this.cam.quaternion.clone(), t: 0, d }; }
}
export { PORTEE };
