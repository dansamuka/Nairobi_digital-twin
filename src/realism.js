// Shared photorealism toolkit for the city and campus views.
// Everything here is procedural: no photographs or runtime downloads. It adds
// appearance (weathering, glazing, foliage, vehicles), never surveyed data.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function seededRandom(seed) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}

// Shared by every enhanced material. The campus refinement pass lowers
// `indirect` while real, shadow-tested sky samples replace the flat fill light.
export const lightState = {
  directSpecular: { value: 1 },
  indirect: { value: 1 },
  night: { value: 0 }
};

const NOISE = /* glsl */`
float rHash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float rNoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(rHash(i),rHash(i+vec2(1,0)),f.x),mix(rHash(i+vec2(0,1)),rHash(i+vec2(1,1)),f.x),f.y); }
float rFbm(vec2 p){ return rNoise(p)*.5+rNoise(p*2.13+7.1)*.27+rNoise(p*4.31+3.7)*.15+rNoise(p*8.7+1.3)*.08; }
`;

const FRAGMENTS = {
  plain: '',
  // Window panes that light up in irregular groups after dark.
  pane: '',
  // Rain streaks, soot under edges and red-soil splash at the base of walls.
  weather: /* glsl */`
    { vec3 n=normalize(vRN); float up=abs(n.y);
      vec2 wall=vec2(dot(vRW.xz,vec2(n.z,-n.x)),vRW.y);
      vec2 q=up>.5?vRW.xz:wall;
      float broad=rFbm(q*.22), fine=rFbm(q*1.9);
      float tone=1.+uAmount*((broad-.5)*.42+(fine-.5)*.22);
      if(up<.5){
        float streak=rNoise(vec2(wall.x*2.3,wall.y*.11))*rNoise(vec2(wall.x*.55+9.,wall.y*.05));
        tone-=uAmount*.34*smoothstep(.28,.72,streak);
        float splash=(1.-smoothstep(.15,1.25,vRW.y+fine*.5))*.36*uAmount;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.115,.062),splash);
      }
      diffuseColor.rgb*=tone;
    }`,
  // Break up repeated ground tiles with worn, dry and damp patches.
  grass: /* glsl */`
    { float a=rFbm(vRW.xz*.035),b=rFbm(vRW.xz*.31+4.),c=rNoise(vRW.xz*5.7),d=rNoise(vRW.xz*17.);
      vec3 lush=vec3(.068,.112,.026),dry=vec3(.200,.172,.078),deep=vec3(.040,.068,.022);
      vec3 g=mix(lush,dry,smoothstep(.46,.82,a*.55+b*.5)*.62*uAmount);
      g=mix(g,deep,smoothstep(.55,.85,1.-b)*.5);
      float mow=smoothstep(-.25,.25,sin(dot(vRW.xz,vec2(.86,.51))*1.05));
      diffuseColor.rgb=g*(.74+.34*c+.24*d)*mix(.93,1.07,mow);
    }`,
  ground: /* glsl */`
    { float a=rFbm(vRW.xz*.011),b=rFbm(vRW.xz*.085+11.),c=rFbm(vRW.xz*1.3),d=rNoise(vRW.xz*9.);
      vec3 dry=vec3(.165,.158,.075),green=vec3(.066,.105,.036),soil=vec3(.225,.130,.080),urban=vec3(.205,.195,.175);
      vec3 g=mix(green,dry,smoothstep(.32,.68,a*.6+b*.4));
      g=mix(g,soil,smoothstep(.60,.76,b*.65+c*.35)*.7);
      g=mix(g,urban,uAmount*(.45+.4*a));
      diffuseColor.rgb=diffuse*g*(.80+.25*c+.14*d)*1.25;
    }`,
  asphalt: /* glsl */`
    { float a=rFbm(vRW.xz*.16),b=rNoise(vRW.xz*11.),c=rFbm(vRW.xz*.9+5.);
      float patchMask=smoothstep(.63,.66,rNoise(floor(vRW.xz*.19)+2.));
      diffuseColor.rgb*=(.80+.42*a)*(.86+.22*b)*mix(1.,.80,patchMask*.5);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.135,.095),smoothstep(.66,.86,c)*.09);
    }`,
  // City ribbons carry (metres across, metres along) in uv and width in aWidth.
  road: /* glsl */`
    { float a=rFbm(vRW.xz*.13),b=rNoise(vRW.xz*9.),u=abs(vUR.x),w=vUR.z*.5,fw=fwidth(vUR.x)+.02;
      bool path=vUR.z<5.;
      vec3 base=path?vec3(.255,.225,.190):vec3(.060,.061,.062);
      base*=(.78+.42*a)*(.88+.20*b);
      if(!path){
        float track=smoothstep(.0,.9,abs(fract(vUR.x/3.4+.5)-.5)*2.);
        base*=mix(.90,1.08,track);
        float line=0.;
        if(vUR.z>8.){ line=1.-smoothstep(.07,.07+fw,abs(u-(w-.55)));
          line=max(line,(1.-smoothstep(.07,.07+fw,u))*step(fract(vUR.y/9.),.42)); }
        base=mix(base,vec3(.56,.54,.46),line*.72*(.62+.38*b)*clamp(.35/fw,0.,1.));
        base=mix(base,vec3(.27,.255,.235),smoothstep(w-.24,w-.20,u));
      }
      diffuseColor.rgb*=base;
    }`,
  // Building shader: punched windows, ribbons or curtain wall per building.
  facade: /* glsl */`
    { vec3 n=normalize(vRN); vec3 info=vBld;
      float seed=info.x, top=info.y;
      if(n.y>.5){
        float a=rFbm(vRW.xz*.21+seed*31.),b=rNoise(vRW.xz*3.1);
        vec3 roof=seed<.30?vec3(.34,.33,.305):seed<.52?vec3(.27,.20,.165):seed<.70?vec3(.30,.105,.062):seed<.86?vec3(.42,.42,.40):vec3(.185,.24,.25);
        float rib=seed>.30&&seed<.86?.90+.10*sin(dot(vRW.xz,vec2(cos(seed*6.),sin(seed*6.)))*7.):1.;
        diffuseColor.rgb=roof*(.66+.52*a)*(.92+.14*b)*mix(1.,rib,clamp(.6/fwidth(vRW.x),0.,1.));
      }else{
        #ifdef FACADE_RADIAL
          float u=atan(vRL.z,vRL.x)*length(vRL.xz);
        #else
          vec2 t=normalize(vec2(n.z,-n.x)+1e-5); float u=dot(vRW.xz,t);
        #endif
        float v=vRW.y-.2;
        bool curtain=uCurtain>.5||(seed>.86&&top>24.);
        float floorH=curtain?3.6:3.15+.35*fract(seed*7.3);
        float bay=curtain?1.55:2.5+1.7*fract(seed*13.7);
        vec2 cell=vec2(floor(u/bay),floor(v/floorH)),f=vec2(fract(u/bay),fract(v/floorH));
        vec2 fw=vec2(fwidth(u/bay),fwidth(v/floorH))+1e-4;
        bool ribbon=!curtain&&fract(seed*5.1)>.66;
        vec2 lo=curtain?vec2(.035,.17):ribbon?vec2(.02,.36):vec2(.17+.07*fract(seed*3.),.30);
        vec2 hi=curtain?vec2(.965,.985):ribbon?vec2(.98,.80):vec2(1.-lo.x,.80);
        vec2 e=smoothstep(lo-fw*.7,lo+fw*.7,f)*(1.-smoothstep(hi-fw*.7,hi+fw*.7,f));
        // Fall back to mean coverage before the pattern becomes finer than a pixel.
        float mean=(hi.x-lo.x)*(hi.y-lo.y),far=smoothstep(.45,1.1,max(fw.x,fw.y));
        float win=mix(e.x*e.y,mean,far);
        if(uCurtain<.5)win*=1.-smoothstep(top-1.5,top-1.2,v);
        float h1=rHash(cell+seed*91.),h2=rHash(cell.yx*1.7+seed*37.);
        vec3 wallC=diffuseColor.rgb;
        if(uCurtain>.5)wallC*=.55;
        float broad=rFbm(vec2(u,v)*.17+seed*17.),streak=rNoise(vec2(u*1.9,v*.09))*rNoise(vec2(u*.4,v*.04)+5.);
        wallC*=(.80+.40*broad)*(1.-.34*smoothstep(.28,.75,streak));
        wallC=mix(wallC,vec3(.23,.115,.062),(1.-smoothstep(.1,1.5,v))*.30);
        // Shadow under slabs and a bright sill give openings visible depth.
        wallC*=1.-.22*smoothstep(.90,.99,f.y)*(1.-far)*(curtain?0.:1.);
        vec3 tint=uCurtain>.5?diffuseColor.rgb*.42:mix(vec3(.040,.055,.062),vec3(.050,.085,.100),fract(seed*9.));
        vec3 glassC=tint*(.55+.9*h1);
        float blind=step(.74,h2)*step(f.y,hi.y)*step(hi.y-(hi.y-lo.y)*(.25+.65*h1),f.y);
        glassC=mix(glassC,vec3(.36,.335,.285)*(.7+.5*h1),blind*.72*(1.-far));
        glassC*=mix(1.,.42,smoothstep(hi.y-.13,hi.y-.01,f.y)*(1.-far)*(curtain?.35:1.));
        diffuseColor.rgb=mix(wallC,glassC,win);
        rGlass=win*(1.-blind*.7);
        float lit=step(.66,rHash(cell*1.31+seed*53.))*mix(1.,.55,far);
        rGlow=win*lit*(.45+.75*h1)*uNight;
        rWarm=h2;
      }
    }`
};

function vertexPatch(shader, kind) {
  const road = kind === 'road', facade = kind === 'facade';
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
      varying vec3 vRW; varying vec3 vRN; varying vec3 vRL;
      ${facade ? 'flat varying vec3 vBld; uniform float uTop;\n#ifdef FACADE_ATTR\nattribute vec3 aBld;\n#endif' : ''}
      ${road ? 'attribute float aWidth; varying vec3 vUR;' : ''}`)
    .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 rp=vec4(transformed,1.); vec3 rn=objectNormal; vRL=transformed;
        #ifdef USE_INSTANCING
          rp=instanceMatrix*rp; rn=mat3(instanceMatrix)*rn;
        #endif
        vRW=(modelMatrix*rp).xyz; vRN=normalize(mat3(modelMatrix)*rn); }
      ${facade ? '#ifdef FACADE_ATTR\nvBld=aBld; vRL.y-=aBld.z;\n#else\nvBld=vec3(fract(modelMatrix[3].x*.137+modelMatrix[3].z*.071),uTop,0.);\n#endif' : ''}
      ${road ? 'vUR=vec3(uv,aWidth);' : ''}`);
}

/** Extend a MeshStandard/Physical material in place. */
export function enhance(material, kind = 'plain', { amount = 1, curtain = false, radial = false, attributes = false, top = 1e4 } = {}) {
  if (!material?.isMeshStandardMaterial || material.userData.realism) return material;
  const uniforms = { uAmount: { value: amount }, uCurtain: { value: curtain ? 1 : 0 }, uTop: { value: top } };
  material.userData.realism = kind;
  if (kind === 'facade') {
    material.defines = { ...material.defines };
    if (attributes) material.defines.FACADE_ATTR = '';
    if (radial) material.defines.FACADE_RADIAL = '';
  }
  // three.js copies `defines` for standard materials, so STANDARD stays set.
  const prior = Object.hasOwn(material, 'onBeforeCompile') ? material.onBeforeCompile : null;
  material.onBeforeCompile = (shader, renderer) => {
    prior?.(shader, renderer);
    Object.assign(shader.uniforms, uniforms, {
      uDirectSpecular: lightState.directSpecular, uIndirect: lightState.indirect, uNight: lightState.night
    });
    vertexPatch(shader, kind);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRW; varying vec3 vRN; varying vec3 vRL;
        ${kind === 'facade' ? 'flat varying vec3 vBld;' : ''}${kind === 'road' ? 'varying vec3 vUR;' : ''}
        uniform float uAmount,uCurtain,uDirectSpecular,uIndirect,uNight;
        float rGlass=0.,rGlow=0.,rWarm=0.;
        ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENTS[kind]}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        ${kind === 'facade' ? 'roughnessFactor=mix(.90,.10,rGlass); metalnessFactor=mix(0.,.30,rGlass);' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${kind === 'facade' ? 'totalEmissiveRadiance+=mix(vec3(1.,.62,.28),vec3(.82,.92,1.),step(.7,rWarm))*rGlow*.95;' : ''}${kind === 'pane' ? 'if(uNight>0.){ vec3 q=floor(vec3(vRW.x/2.7,vRW.y/3.3,vRW.z/2.7)); float h=rHash(q.xz+q.y*7.13); totalEmissiveRadiance+=mix(vec3(1.,.66,.33),vec3(.8,.9,1.),step(.8,rHash(q.zx+3.1)))*step(.58,h)*uNight*(.22+.4*h); }' : ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directSpecular*=uDirectSpecular; reflectedLight.indirectDiffuse*=uIndirect;`);
  };
  material.customProgramCacheKey = () => 'realism-' + kind + (prior ? prior.toString() : '');
  return material;
}

/** Patch every still-unpatched standard material below a scene node. */
export function enhanceTree(root) {
  root.traverse(o => { if (o.material) for (const m of [o.material].flat()) enhance(m, 'plain'); });
}

const WALLS = [0xd8cfbd, 0xc9bda6, 0xb9ab95, 0xe2dccd, 0xc7b08c, 0xa99c8c, 0xd2c2a4, 0xb58f73, 0xcfd0c8, 0xbfa58a];
export function wallColor(seed) { return new THREE.Color(WALLS[Math.floor(seed * WALLS.length) % WALLS.length]); }
export function buildingSeed(id) { const s = Math.sin(Number(id) % 100003 * 12.9898) * 43758.5453; return s - Math.floor(s); }
export function facadeMaterial(options = {}) {
  return enhance(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .9 }), 'facade', { attributes: true, ...options });
}
/** Attach the per-building seed, roof height and wall colour used by the facade shader. */
export function tagBuilding(geometry, id, height, color, roofSeed) {
  const n = geometry.attributes.position.count, seed = roofSeed ?? buildingSeed(id), c = color || wallColor(seed);
  const info = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { info[i * 3] = seed; info[i * 3 + 1] = height; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  geometry.setAttribute('aBld', new THREE.BufferAttribute(info, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geometry;
}

/** Physically based sky plus an image-based light rendered from the same sky. */
export function createSkyKit(renderer, scene, { scale = 9000 } = {}) {
  const sky = new Sky(); sky.scale.setScalar(scale); sky.frustumCulled = false; scene.add(sky);
  const u = sky.material.uniforms;
  u.cloudCoverage.value = .46; u.cloudDensity.value = .62; u.cloudElevation.value = .42; u.cloudScale.value = .00016;
  const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4000, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6d6a58 }));
  floor.position.y = -60; let target = null;
  // Fog must meet the sky without a seam, so measure the sky just above the horizon.
  const probe = new THREE.WebGLRenderTarget(8, 4, { type: THREE.FloatType, depthBuffer: false }), probeCamera = new THREE.PerspectiveCamera(5, 2, .1, 20000), pixels = new Float32Array(8 * 4 * 4);
  function horizon() {
    const sum = new THREE.Color(0, 0, 0), sun = u.sunPosition.value, previous = renderer.getRenderTarget();
    try {
      for (const turn of [1.7, 2.5, -1.7, -2.5]) {
        const a = Math.atan2(sun.z, sun.x) + turn; probeCamera.lookAt(Math.cos(a), .05, Math.sin(a)); probeCamera.updateMatrixWorld();
        renderer.setRenderTarget(probe); renderer.render(envScene, probeCamera); renderer.readRenderTargetPixels(probe, 0, 0, 8, 4, pixels);
        for (let i = 0; i < 32; i++) { sum.r += pixels[i * 4] / 128; sum.g += pixels[i * 4 + 1] / 128; sum.b += pixels[i * 4 + 2] / 128; }
      }
    } finally { renderer.setRenderTarget(previous); }
    return Number.isFinite(sum.r + sum.g + sum.b) && sum.g > 0 ? sum : null;
  }
  function update(direction, { turbidity = 3.2, rayleigh = 1.6, mie = .0035, floorLevel = .32 } = {}) {
    u.sunPosition.value.copy(direction).normalize();
    u.turbidity.value = turbidity; u.rayleigh.value = rayleigh; u.mieCoefficient.value = mie; u.mieDirectionalG.value = .80;
    floor.material.color.setRGB(.43, .41, .33).multiplyScalar(floorLevel);
    u.showSunDisc.value = 0;
    envScene.add(sky, floor);
    const next = pmrem.fromScene(envScene, 0, 1, 20000);
    const haze = horizon(); scene.add(sky); u.showSunDisc.value = 1;
    target?.dispose(); target = next; scene.environment = next.texture; return haze;
  }
  return { sky, uniforms: u, update, dispose() { target?.dispose(); probe.dispose(); pmrem.dispose(); sky.geometry.dispose(); sky.material.dispose(); } };
}

// ---------------------------------------------------------------- foliage
let leafTexture;
export function createLeafTexture() {
  if (leafTexture) return leafTexture;
  const size = 256, data = new Uint8Array(size * size * 4), random = seededRandom(9127);
  for (let i = 0; i < size * size; i++) { data[i * 4] = 70; data[i * 4 + 1] = 84; data[i * 4 + 2] = 44; }
  for (let k = 0; k < 520; k++) {
    const r = Math.sqrt(random()) * 104, th = random() * 6.283, cx = 128 + Math.cos(th) * r, cy = 128 + Math.sin(th) * r;
    const len = 7 + random() * 6, wid = 2.7 + random() * 2.1, a = random() * 6.283, ca = Math.cos(a), sa = Math.sin(a), tone = .58 + random() * .58;
    for (let y = Math.max(0, Math.floor(cy - len)); y <= Math.min(size - 1, cy + len); y++) for (let x = Math.max(0, Math.floor(cx - len)); x <= Math.min(size - 1, cx + len); x++) {
      const dx = x - cx, dy = y - cy, p = (dx * ca + dy * sa) / len, q = (-dx * sa + dy * ca) / wid;
      if (p * p + Math.abs(q) * (1 + p * .35) > .98 || Math.abs(q) > 1) continue;
      const vein = Math.abs(q) < .13 ? 1.16 : 1, shade = tone * vein * (q > 0 ? 1.05 : .90), i = (y * size + x) * 4;
      data[i] = Math.min(255, 150 * shade); data[i + 1] = Math.min(255, 178 * shade); data[i + 2] = Math.min(255, 92 * shade); data[i + 3] = 255;
    }
  }
  leafTexture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  leafTexture.colorSpace = THREE.SRGBColorSpace; leafTexture.generateMipmaps = true; leafTexture.anisotropy = 4;
  leafTexture.magFilter = THREE.LinearFilter; leafTexture.minFilter = THREE.LinearMipmapLinearFilter; leafTexture.needsUpdate = true;
  return leafTexture;
}
export function foliageMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: createLeafTexture(), alphaTest: .36, side: THREE.DoubleSide, roughness: .78 });
  m.userData.realism = 'foliage';
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uDirectSpecular: lightState.directSpecular, uIndirect: lightState.indirect });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aCrown; varying float vDepthInCrown;')
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\ntransformedNormal=normalMatrix*aCrown.xyz; vDepthInCrown=aCrown.w;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vDepthInCrown; uniform float uDirectSpecular,uIndirect;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(.36,1.08,vDepthInCrown);')
      // Crown-shaped normals: light the canopy as a volume, not as flat cards.
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal); nonPerturbedNormal=normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directSpecular*=uDirectSpecular*.5; reflectedLight.indirectDiffuse*=uIndirect;
        reflectedLight.indirectSpecular*=.35;`);
  };
  m.customProgramCacheKey = () => 'realism-foliage';
  return m;
}

/** Trees from given points: branching trunks and leaf-card crowns. Species is illustrative. */
export function buildTrees(group, points, { seed = 427, cards = 240, scale = 1 } = {}) {
  if (!points.length) return null;
  const random = seededRandom(seed), o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
  const limbs = [], leaves = [], cores = [];
  const limb = (a, b, r) => limbs.push({ a, b, r });
  for (const p of points) {
    const s = scale * (p.s || 1), spread = random() < .42;
    const height = (spread ? 6.2 + random() * 2.6 : 5.2 + random() * 3.6) * s, radius = (spread ? 5 + random() * 1.6 : 3.2 + random() * 1.5) * s;
    const flat = spread ? .42 : .74, base = new THREE.Vector3(p.x, (p.y || 0) - .1, p.z);
    const lean = new THREE.Vector3((random() - .5) * .9 * s, height * .52, (random() - .5) * .9 * s), fork = base.clone().add(lean);
    limb(base, fork, (.23 + random() * .10) * s * (spread ? 1.2 : 1));
    const color = new THREE.Color().setHSL(.225 + random() * .06, .26 + random() * .15, .17 + random() * .075), lobes = [];
    const count = spread ? 6 : 5;
    for (let i = 0; i < count; i++) {
      const a = i / count * 6.283 + random() * .7, r = i === 0 ? radius * .1 : radius * (.42 + random() * .24);
      const c = new THREE.Vector3(p.x + Math.cos(a) * r, height + (i === 0 ? radius * .42 * flat : (random() - .4) * 1.3 * s) + (p.y || 0), p.z + Math.sin(a) * r);
      lobes.push({ c, r: radius * (.50 + random() * .15) }); limb(fork, c.clone().lerp(fork, .22), .095 * s);
      cores.push({ c, r: lobes[i].r * .56, flat, color });
    }
    for (let i = 0; i < cards; i++) {
      const lobe = lobes[Math.floor(random() * lobes.length)], z = random() * 1.7 - .7, th = random() * 6.283, k = Math.sqrt(Math.max(0, 1 - z * z));
      d.set(Math.cos(th) * k, z, Math.sin(th) * k); const shell = .70 + random() * .36;
      const at = new THREE.Vector3(lobe.c.x + d.x * lobe.r * shell, lobe.c.y + d.y * lobe.r * shell * flat, lobe.c.z + d.z * lobe.r * shell);
      const normal = d.clone().multiplyScalar(.75).add(new THREE.Vector3((at.x - p.x) / radius, .55 + (at.y - height) / radius, (at.z - p.z) / radius).multiplyScalar(.6)).normalize();
      const light = THREE.MathUtils.clamp((shell - .70) / .36 * .55 + (d.y * .5 + .5) * .55, 0, 1);
      leaves.push({ at, size: (.92 + random() * .70) * s * (spread ? 1.12 : 1), normal, light, color, shade: .82 + random() * .36 });
    }
  }
  const quat = new THREE.Quaternion(), white = new THREE.Color();
  const bark = enhance(new THREE.MeshStandardMaterial({ color: 0x75654f, roughness: 1 }), 'weather', { amount: .9 });
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.62, 1, 1, 9, 1), bark, limbs.length);
  limbs.forEach((l, i) => {
    d.subVectors(l.b, l.a); const len = d.length(); quat.setFromUnitVectors(up, d.normalize());
    o.position.copy(l.a).lerp(l.b, .5); o.quaternion.copy(quat); o.scale.set(l.r, len, l.r); o.updateMatrix(); trunk.setMatrixAt(i, o.matrix);
  });
  const core = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), enhance(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 'weather', { amount: .6 }), cores.length);
  o.quaternion.identity();
  cores.forEach((c, i) => { o.position.copy(c.c); o.scale.set(c.r, c.r * c.flat, c.r); o.updateMatrix(); core.setMatrixAt(i, o.matrix); core.setColorAt(i, white.copy(c.color).multiplyScalar(.9)); });
  const card = new THREE.PlaneGeometry(1.35, 1.35), crown = new Float32Array(leaves.length * 4);
  const leaf = new THREE.InstancedMesh(card, foliageMaterial(), leaves.length);
  leaves.forEach((l, i) => {
    o.position.copy(l.at); o.rotation.set((random() - .5) * 2.4, random() * 6.283, random() * 6.283); o.scale.setScalar(l.size); o.updateMatrix(); leaf.setMatrixAt(i, o.matrix);
    leaf.setColorAt(i, white.copy(l.color).multiplyScalar(l.shade * 1.75)); crown.set([l.normal.x, l.normal.y, l.normal.z, l.light], i * 4);
  });
  card.setAttribute('aCrown', new THREE.InstancedBufferAttribute(crown, 4));
  for (const m of [trunk, core, leaf]) { m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); group.add(m); }
  trunk.name = 'tree limbs'; core.name = 'tree cores'; leaf.name = 'tree foliage';
  return { trunk, core, leaf };
}

/** Royal palms: smooth pale trunk, green crownshaft and arching feathered fronds. */
export function buildPalms(group, points, seed = 17) {
  const random = seededRandom(seed), trunkGeo = [], frondP = [], frondC = [], c = new THREE.Color();
  for (const p of points) {
    const h = p.h || 13;
    const t = new THREE.CylinderGeometry(.17, .30, h, 14, 6); t.translate(p.x, h / 2, p.z); trunkGeo.push(painted(t, 0xb7ad9c));
    const s = new THREE.CylinderGeometry(.12, .19, 1.5, 12); s.translate(p.x, h + .7, p.z); trunkGeo.push(painted(s, 0x6f8f3e));
    for (let k = 0; k < 17; k++) {
      const a = k * 2.399 + random() * .3, lift = .95 - (k / 17) * 1.5, L = 3.5 + random() * .8, ca = Math.cos(a), sa = Math.sin(a), at = u => [u * L * (1 - .10 * u), h + 1.35 + lift * u * L * .55 - u * u * 2.3];
      for (let i = 0; i < 26; i++) for (const side of [-1, 1]) {
        const u = .07 + i / 26 * .93, [r, y] = at(u), [r2, y2] = at(u + .035), len = .95 * Math.sin(Math.PI * Math.min(1, u * .82 + .16)), w = side * len, drop = .34 * len + random() * .1;
        const q = [[r, y, 0], [r2, y2, 0], [r + .30, y - drop, w]]; c.setHSL(.24 + random() * .03, .46, .13 + random() * .08);
        for (const [rr, yy, ww] of q) { frondP.push(p.x + ca * rr - sa * ww, yy, p.z + sa * rr + ca * ww); frondC.push(c.r, c.g, c.b); }
      }
    }
  }
  const trunk = new THREE.Mesh(mergeGeometries(trunkGeo), enhance(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), 'weather', { amount: .4 }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(frondP, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(frondC, 3)); g.computeVertexNormals();
  const fronds = new THREE.Mesh(g, enhance(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1, envMapIntensity: .3 })));
  for (const m of [trunk, fronds]) { m.name = 'royal palms'; m.castShadow = m.receiveShadow = true; group.add(m); }
}

/** Low clumps of leaf cards for hedges and shrubs. */
export function buildShrubs(group, items, { seed = 88, cards = 5 } = {}) {
  if (!items.length) return null;
  const random = seededRandom(seed), geo = new THREE.PlaneGeometry(1, 1), n = items.length * cards, crown = new Float32Array(n * 4);
  const mesh = new THREE.InstancedMesh(geo, foliageMaterial(), n), o = new THREE.Object3D(), c = new THREE.Color(), v = new THREE.Vector3();
  items.forEach((it, i) => {
    for (let k = 0; k < cards; k++) {
      const j = i * cards + k; v.set(random() - .5, random() * .8, random() - .5);
      o.position.set(it.x + v.x * it.r, it.y + v.y * it.h, it.z + v.z * it.r); o.rotation.set((random() - .5) * 1.5, random() * 6.28, random() * 6.28);
      o.scale.setScalar(it.r * (1.0 + random() * .5)); o.updateMatrix(); mesh.setMatrixAt(j, o.matrix);
      mesh.setColorAt(j, c.setHSL(.24 + random() * .05, .30, .24 + random() * .10)); v.y += .5; v.normalize(); crown.set([v.x, v.y, v.z, .35 + random() * .6], j * 4);
    }
  });
  geo.setAttribute('aCrown', new THREE.InstancedBufferAttribute(crown, 4)); mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); group.add(mesh); return mesh;
}

// --------------------------------------------------------------- vehicles
function painted(geometry, color) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(color);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
}
function profile(points, width, color, bevel = .07) {
  const s = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .8, bevelSegments: 2, steps: 1 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); return painted(g, color);
}
/** Merged vehicle, metres, forward = +Z, wheels on y = 0. White panels take the instance colour. */
export function vehicleGeometry(kind = 'car') {
  const parts = [], tyre = 0x111214, glass = 0x10181c, panel = 0xffffff;
  const add = (g, x, y, z, color) => parts.push(painted(g.translate(x, y, z), color));
  const wheels = (r, w, x, zs) => { for (const z of zs) for (const side of [-1, 1]) {
    add(new THREE.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2), side * x, r, z, tyre); add(new THREE.CylinderGeometry(r * .56, r * .56, w + .02, 10).rotateZ(Math.PI / 2), side * x, r, z, 0x9a9da0); } };
  if (kind === 'car') {
    parts.push(profile([[-2.05, .34], [2.02, .34], [2.08, .62], [1.95, .80], [.98, .95], [-1.55, .99], [-2.06, .90]], 1.70, panel));
    parts.push(profile([[-1.62, .97], [1.02, .93], [.32, 1.40], [-1.05, 1.42]], 1.48, glass, .10));
    parts.push(profile([[-1.04, 1.39], [.32, 1.37], [.22, 1.47], [-.95, 1.48]], 1.34, panel, .05)); wheels(.32, .20, .76, [-1.28, 1.28]);
    for (const x of [-.58, .58]) { add(new THREE.BoxGeometry(.34, .13, .06), x, .70, 2.07, 0xf2f0e4); add(new THREE.BoxGeometry(.30, .14, .06), x, .78, -2.08, 0x7e1510); }
  } else if (kind === 'matatu') {
    parts.push(profile([[-2.4, .36], [2.34, .36], [2.40, .95], [1.98, 1.22], [1.42, 2.02], [1.1, 2.12], [-2.34, 2.12], [-2.42, 1.9]], 1.78, panel, .09));
    for (const side of [-1, 1]) { add(new THREE.BoxGeometry(.03, .54, 3.35), side * .90, 1.58, -.55, glass); add(new THREE.BoxGeometry(.03, .17, 4.5), side * .90, 1.12, -.05, 0xc9960c); }
    add(new THREE.BoxGeometry(1.46, .70, .04).rotateX(-.60), 0, 1.62, 1.74, glass); add(new THREE.BoxGeometry(1.4, .5, .04), 0, 1.62, -2.47, glass); wheels(.34, .22, .80, [-1.5, 1.5]);
    for (const x of [-.66, .66]) add(new THREE.BoxGeometry(.28, .16, .05), x, .80, 2.44, 0xf2f0e4);
  } else {
    parts.push(profile([[-.75, .55], [.55, .55], [.70, .95], [.10, .86], [-.80, .92]], .26, panel, .04)); wheels(.30, .10, .0, [-.68, .68]);
    add(new THREE.CapsuleGeometry(.20, .52, 3, 8), 0, 1.32, -.18, 0x2b3a4a); add(new THREE.SphereGeometry(.16, 10, 8), 0, 1.86, -.12, 0x1b1b1d); add(new THREE.BoxGeometry(.62, .05, .05), 0, 1.10, .52, 0x2a2a2a);
  }
  const merged = mergeGeometries(parts); parts.forEach(g => g.dispose()); return merged;
}
export function vehicleMaterial() {
  return enhance(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .30, metalness: .18 }), 'plain');
}
export const vehicleColors = [0xe9e9e6, 0xdcdddc, 0x9b9fa3, 0x3a3d41, 0x16181b, 0x2c4260, 0x7a1d1b, 0xb9b5a8, 0xf1f1ee, 0x5b6063];
