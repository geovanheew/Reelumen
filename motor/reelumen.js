// REELUMEN — motor offline. Cada quadro = média de N amostras; em cada amostra variam:
//   subpixel (AA real) · tempo (borrão de movimento) · lente (profundidade de campo)
//   direção da luz principal (sombra macia) · direção da luz de céu (oclusão ambiente real)
// Tudo é função pura do tempo: o mesmo t gera sempre o mesmo quadro.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// O difuso do ambiente não tem sombra e "acende" interiores; quem ilumina o difuso é a luz de céu amostrada.
THREE.ShaderChunk.lights_fragment_maps = THREE.ShaderChunk.lights_fragment_maps
  .replace('iblIrradiance += getIBLIrradiance( geometryNormal );', 'iblIrradiance += 0.22 * getIBLIrradiance( geometryNormal );');

// O filtro de sombra do three repete o mesmo ruído em toda amostra. Aqui ele muda a cada uma, então N amostras viram 5N toques diferentes.
// O índice da amostra viaja junto do raio (raio + 64 * i), porque é um uniforme que toda luz já envia.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment
  .replace('vec2 radius = shadowRadius * texelSize;', 'float am = floor( shadowRadius / 64.0 ); vec2 radius = ( shadowRadius - am * 64.0 ) * texelSize;')
  .replace('interleavedGradientNoise( gl_FragCoord.xy )', 'interleavedGradientNoise( gl_FragCoord.xy + 5.588238 * am )');

export const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, k) => a + (b - a) * k;
export const suave = (x) => { x = lim(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const passo = (t, a, b, f = suave) => f(lim((t - a) / (b - a)));
export const sai = (x) => 1 - Math.pow(1 - lim(x), 4);
export const mola = (t, freq = 6, amort = 7) => (t < 0 ? 0 : Math.exp(-amort * t) * Math.sin(freq * 2 * Math.PI * t));
export const acaso = (s) => { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export class Reelumen {
  constructor({ largura, altura, fps, amostras }) {
    Object.assign(this, { W: largura, H: altura, fps, N: amostras });
    const r = this.r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(largura, altura, false); r.autoClear = true;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.cena = new THREE.Scene(); this.cena.background = new THREE.Color(0x030405); this.cam = new THREE.PerspectiveCamera(35, largura / altura, 0.05, 80);
    const op = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rtA = new THREE.WebGLRenderTarget(largura, altura, { ...op, depthBuffer: true });
    this.rtS = new THREE.WebGLRenderTarget(largura, altura, { ...op, type: THREE.FloatType, depthBuffer: false });
    this.rtB = [2, 4, 8, 16, 32].map((d) => [0, 1].map(() => new THREE.WebGLRenderTarget(Math.ceil(largura / d), Math.ceil(altura / d), { ...op, depthBuffer: false })));
    this.tela = new THREE.Scene(); this.camT = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.tela.add(this.quad);
    const vs = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
    const mat = (fs, un, ex = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 u;' + fs, uniforms: un, depthTest: false, depthWrite: false, ...ex });
    this.mSoma = mat('uniform sampler2D a; uniform float p; void main(){ gl_FragColor=vec4(min(texture2D(a,u).rgb,vec3(24.))*p,1.); }', { a: { value: null }, p: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.mBorra = mat('uniform sampler2D a; uniform vec2 d; uniform float c; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=-5;i<=5;i++){ float g=exp(-float(i*i)/9.); vec3 q=texture2D(a,u+d*float(i)).rgb; q=mix(q,q*smoothstep(.9,2.6,max(q.r,max(q.g,q.b))),c); s+=q*g; w+=g; } gl_FragColor=vec4(s/w,1.); }', { a: { value: null }, d: { value: new THREE.Vector2() }, c: { value: 0 } });
    this.mFim = mat(`uniform sampler2D a,b0,b1,b2,b3,b4; uniform float ex,br,sem,vin,pb; uniform vec2 res;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      vec3 aces(vec3 x){ mat3 m=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777); mat3 n=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=m*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(n*x,0.,1.); }
      void main(){ vec3 c=texture2D(a,u).rgb; vec3 b=texture2D(b0,u).rgb*.30+texture2D(b1,u).rgb*.26+texture2D(b2,u).rgb*.20+texture2D(b3,u).rgb*.14+texture2D(b4,u).rgb*.10;
        c+=b*br; vec2 q=(u-.5)*vec2(.9,1.); c*=mix(1.,smoothstep(.85,.18,length(q)),vin); c=aces(c*ex);
        c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.10-pb); c=pow(c,vec3(1./2.2)); c+=(h(u*res+sem)-.5)*.018; gl_FragColor=vec4(c,1.); }`,
    { a: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, b4: { value: null }, ex: { value: 1 }, br: { value: .55 }, sem: { value: 0 }, vin: { value: .55 }, pb: { value: 0 }, res: { value: new THREE.Vector2(largura, altura) } });
    const luz = (cor, i, tam) => { const l = new THREE.DirectionalLight(cor, i); l.castShadow = true; l.shadow.mapSize.set(tam, tam); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.012; l.shadow.radius = 1.5; this.cena.add(l, l.target); return l; };
    this.sol = luz(0xfff0dc, 3.4, 1536); this.ceu = luz(0xcfe0f5, 1.9, 1024);
    this.contra = luz(0x9cc4ff, 1.5, 1024); this.contraDir = new THREE.Vector3(-6, 5, -8);
    this.solDir = new THREE.Vector3(5, 8.5, 5.5); this.foco = new THREE.Vector3(0, 1, 0); this.raio = 5.5;
    this.exposicao = 1; this.preparaAmbiente();
  }

  preparaAmbiente() { // estúdio de painéis: só para reflexos nos metais
    const s = new THREE.Scene(); s.background = new THREE.Color(0x0b0f14);
    const p = (c, i, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    p('#fff1de', 7, 9, 4, 6, 9, 5); p('#a9ccff', 5, 3, 11, -11, 4, -6); p('#ffffff', 2.2, 14, 3, 0, 5, 13); p('#ffd2a0', 2.4, 2.5, 9, 12, 3, -5); p('#20262e', 1, 40, 40, 0, -7, 0);
    const g = new THREE.PMREMGenerator(this.r); this.cena.environment = g.fromScene(s, .03).texture; this.cena.environmentIntensity = 1;
  }

  async modelo(url) {
    const g = (await new GLTFLoader().loadAsync(url)).scene, nos = {};
    g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (o.material[k]) o.material[k].anisotropy = 8; } });
    for (const o of [...g.children]) { nos[o.name] = o; o.userData.p = o.position.clone(); o.userData.q = o.quaternion.clone(); }
    return { raiz: g, nos, zera() { for (const o of Object.values(nos)) { o.position.copy(o.userData.p); o.quaternion.copy(o.userData.q); o.scale.setScalar(1); o.visible = true; } } };
  }

  passa(m, alvo) { this.quad.material = m; this.r.setRenderTarget(alvo); this.r.render(this.tela, this.camT); }

  lente(c) { // câmera limpa, sem o desvio de amostra: os rótulos e a impressão digital usam esta
    const { cam } = this; cam.fov = c.fov; cam.near = c.perto ?? .05; cam.far = c.longe ?? 80; cam.position.set(...c.pos); cam.up.set(c.rola || 0, 1, 0); cam.lookAt(...c.olha); cam.updateMatrixWorld();
    cam.updateProjectionMatrix(); cam.projectionMatrix.elements[9] -= c.sobe ?? 0; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }

  // filme.atualiza(t) posiciona tudo e devolve { pos, olha, fov, foco?, abertura?, tremor? }
  quadro(filme, t, N = this.N) {
    const { r, cam } = this; r.setClearColor(0, 1); r.setRenderTarget(this.rtS); r.clear();
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), d = new THREE.Vector3(), L = this.solDir.clone(); let c;
    for (let i = 0; i < N; i++) {
      const u = halton(i + 1, 2), v = halton(i + 1, 3), w = halton(i + 1, 5), k = halton(i + 1, 7);
      c = filme.atualiza(Math.min(t + (N > 1 ? (i / N) * .5 / this.fps : 0), c?.fimPlano ?? Infinity));
      cam.fov = c.fov; cam.near = c.perto ?? .05; cam.far = c.longe ?? 80; cam.position.set(...c.pos); cam.up.set(c.rola || 0, 1, 0); const o = new THREE.Vector3(...c.olha); cam.lookAt(o); cam.updateMatrixWorld();
      const ab = (c.abertura ?? .012) * Math.sqrt(w), an = k * 6.2832, f = c.foco ? cam.position.distanceTo(new THREE.Vector3(...c.foco)) : cam.position.distanceTo(o);
      const dx = ab * Math.cos(an), dy = ab * Math.sin(an);
      cam.position.addScaledVector(e1.setFromMatrixColumn(cam.matrixWorld, 0), dx).addScaledVector(e2.setFromMatrixColumn(cam.matrixWorld, 1), dy);
      cam.updateProjectionMatrix(); const P = cam.projectionMatrix.elements; // cisalha a lente: plano de foco fica parado
      P[8] += P[0] * -dx / f + (u - .5) * 2 / this.W; P[9] += P[5] * -dy / f + (v - .5) * 2 / this.H - (c.sobe ?? 0); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      // sol = disco de área; céu = hemisfério estratificado
      d.copy(this.solDir).normalize(); e1.set(0, 1, 0).cross(d).normalize(); e2.copy(d).cross(e1);
      const ra = Math.sqrt(k) * .075, aa = u * 6.2832; d.addScaledVector(e1, ra * Math.cos(aa)).addScaledVector(e2, ra * Math.sin(aa)).normalize(); this.aponta(this.sol, d);
      const y = Math.sqrt(1 - .93 * ((i + .5) / N)), fi = i * 2.39996 + .6, h = Math.sqrt(1 - y * y); d.set(h * Math.cos(fi), y, h * Math.sin(fi)); this.aponta(this.ceu, d); this.aponta(this.contra, d.copy(this.contraDir).normalize());
      this.contra.shadow.autoUpdate = false; this.contra.shadow.needsUpdate = i === 0; // direção fixa: uma sombra por quadro basta
      this.sol.shadow.radius = this.ceu.shadow.radius = this.contra.shadow.radius = 64 * i + 1.5;
      r.setRenderTarget(this.rtA); r.setClearColor(0, 1); r.render(this.cena, cam);
      this.mSoma.uniforms.a.value = this.rtA.texture; this.mSoma.uniforms.p.value = 1 / N; r.autoClear = false; this.passa(this.mSoma, this.rtS); r.autoClear = true;
    }
    let src = this.rtS; this.rtB.forEach(([a, b], i) => {
      const m = this.mBorra.uniforms; m.c.value = i ? 0 : 1; m.a.value = src.texture; m.d.value.set(1 / a.width, 0); this.passa(this.mBorra, a);
      m.c.value = 0; m.a.value = a.texture; m.d.value.set(0, 1 / a.height); this.passa(this.mBorra, b); src = b; this.mFim.uniforms['b' + i].value = b.texture;
    });
    const f = this.mFim.uniforms; f.a.value = this.rtS.texture; f.ex.value = this.exposicao * (c.exposicao ?? 1); f.pb.value = c.pb ?? 0; f.sem.value = (t * 60) % 97; this.passa(this.mFim, null);
    c = filme.atualiza(t); this.lente(c); return c;
  }

  aponta(l, d) {
    const R = this.raio, s = l.shadow.camera; l.target.position.copy(this.foco); const D = Math.max(16, R * 2); l.position.copy(this.foco).addScaledVector(d, D);
    if (s.right !== R) { s.left = s.bottom = -R; s.right = s.top = R; s.near = 1; s.far = D * 2; s.updateProjectionMatrix(); }
  }
}

// ---------- fogo e fumaça: partículas com ruído animado, determinísticas ----------
export class Nuvem {
  constructor(reelumen, max = 160) {
    const g = new THREE.InstancedBufferGeometry(); g.index = new THREE.PlaneGeometry(1, 1).index; g.setAttribute('position', new THREE.PlaneGeometry(1, 1).attributes.position); g.setAttribute('uv', new THREE.PlaneGeometry(1, 1).attributes.uv);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('a', this.a); g.setAttribute('b', this.b); this.max = max; this.g = g; this.lista = []; this.f = reelumen;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { tom: { value: new THREE.Vector3(1, 1, 1) } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 a,b; varying vec2 u; varying vec4 k; void main(){ u=uv*2.-1.; k=b; vec4 m=viewMatrix*vec4(a.xyz,1.); m.xy+=position.xy*a.w; gl_Position=projectionMatrix*m; }',
      fragmentShader: `uniform vec3 tom; varying vec2 u; varying vec4 k; // k = calor, opacidade, semente, idade
        float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float n(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){ float r=length(u); if(r>1.) discard; vec3 p=vec3(u*1.7+k.z*7.,k.w*1.3+k.z); float q=n(p)*.55+n(p*2.1)*.28+n(p*4.3)*.17; float d=smoothstep(.0,.55,(1.-r)*1.25-(1.-q)*.75)*k.y;
          float c=clamp(k.x*(.45+q*1.1)-r*.35*k.x,0.,1.5); c*=smoothstep(.10,.75,c); vec3 fogo=vec3(9.,2.6,.45)*c*c+vec3(3.,2.2,1.4)*pow(c,5.); float lz=.5+.5*u.y+.3*u.x; vec3 fum=mix(vec3(.020,.021,.024),vec3(.15,.145,.14),clamp(q*.7+lz*.45-.15,0.,1.))*tom;
          gl_FragColor=vec4((fum*(1.-min(c,1.))+fogo)*d,d*mix(1.,.35,min(c,1.))); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 10; reelumen.cena.add(this.m);
  }
  limpa() { this.lista.length = 0; }
  tom(r, g, b) { this.m.material.uniforms.tom.value.set(r, g, b); } // fumaça clara de dia, escura em interior
  poe(x, y, z, tam, calor, op, sem, idade) { if (op > .003 && this.lista.length < this.max) this.lista.push([x, y, z, tam, calor, op, sem, idade]); }
  fecha(pos) { // ordena de trás para frente
    const [X, Y, Z] = pos; this.lista.sort((p, q) => ((q[0] - X) ** 2 + (q[1] - Y) ** 2 + (q[2] - Z) ** 2) - ((p[0] - X) ** 2 + (p[1] - Y) ** 2 + (p[2] - Z) ** 2));
    this.lista.forEach((p, i) => { this.a.array.set(p.slice(0, 4), i * 4); this.b.array.set(p.slice(4), i * 4); }); this.a.needsUpdate = this.b.needsUpdate = true; this.g.instanceCount = this.lista.length; this.m.visible = this.lista.length > 0;
  }
}

export class Faiscas { // riscos incandescentes com balística
  constructor(reelumen, max = 220) { this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), max); this.m.frustumCulled = false; this.max = max; this.n = 0; reelumen.cena.add(this.m); this.o = new THREE.Object3D(); this.c = new THREE.Color(); }
  limpa() { this.n = 0; }
  poe(p, v, larg, comp, brilho) { if (this.n >= this.max || brilho < .02) return; const o = this.o; o.position.set(...p); o.lookAt(p[0] + v[0], p[1] + v[1], p[2] + v[2]); o.scale.set(larg, larg, comp); o.updateMatrix(); this.m.setMatrixAt(this.n, o.matrix); this.m.setColorAt(this.n++, this.c.setRGB(12 * brilho, 5 * brilho, 1.4 * brilho)); }
  fecha() { this.m.count = this.n; this.m.visible = this.n > 0; this.m.instanceMatrix.needsUpdate = true; if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true; }
}
