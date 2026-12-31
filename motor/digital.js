// Impressão digital de um quadro SEM desenhar: resume tudo que muda a imagem (posições, luzes, câmera, partículas, texto).
// Serve para refazer só os planos que mudaram. Não enxerga valor escondido em closure de shader nem textura pintada em canvas:
// nesses casos raros use --tudo.
const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
export class Resumo {
  constructor() { this.a = 0x811c9dc5; this.b = 0x9e3779b9; }
  i(x) { this.a = Math.imul(this.a ^ x, 16777619); this.b = Math.imul((this.b ^ x) + 0x7f4a7c15 | 0, 0x5bd1e995); this.b ^= this.b >>> 15; return this; }
  n(x) { f64[0] = Math.fround(x); return this.i(u32[0]).i(u32[1]); }
  s(x) { for (let i = 0; i < x.length; i++) this.i(x.charCodeAt(i)); return this.i(-1); }
  v(x, fundo = 0) { // qualquer valor
    if (typeof x === 'number') this.n(x); else if (typeof x === 'string') this.s(x); else if (typeof x === 'boolean') this.i(x ? 1 : 2); else if (x == null || typeof x === 'function') this.i(3);
    else if (x.isTexture) this.s(/^https?:/.test(x.image?.src) ? new URL(x.image.src).pathname : 'tex'); else if (ArrayBuffer.isView(x) || Array.isArray(x)) { this.i(x.length); for (const k of x) this.v(k, fundo + 1); }
    else if (typeof x.toArray === 'function') this.v(x.toArray()); else if (Object.getPrototypeOf(x) === Object.prototype && fundo < 4) for (const k in x) this.s(k).v(x[k], fundo + 1); return this;
  }
  get fim() { return (this.a >>> 0).toString(16).padStart(8, '0') + (this.b >>> 0).toString(16).padStart(8, '0'); }
}
const guarda = new WeakMap(), codigo = new WeakMap(); // atributos grandes só são lidos de novo quando mudam
function atributo(R, at, n = Infinity) {
  if (!at) return; const base = at.data ?? at, ate = Math.min(at.array.length, n), g = guarda.get(at); if (g && g.v === base.version && g.n === ate) return void R.i(g.h);
  const r = new Resumo(), a = at.array; for (let i = 0; i < ate; i++) r.n(a[i]); guarda.set(at, { v: base.version, n: ate, h: r.a ^ r.b }); R.i(r.a ^ r.b);
}
function material(R, m) {
  let c = codigo.get(m); if (c === undefined) { const r = new Resumo().s(m.type).s(String(m.onBeforeCompile)).s(m.vertexShader ?? '').s(m.fragmentShader ?? ''); codigo.set(m, c = r.a ^ r.b); } R.i(c);
  for (const k of ['color', 'emissive', 'emissiveIntensity', 'opacity', 'roughness', 'metalness', 'side', 'transparent', 'wireframe', 'map', 'normalMap', 'normalScale', 'envMapIntensity']) if (m[k] !== undefined) R.v(m[k]);
  if (m.uniforms) for (const k in m.uniforms) R.v(m.uniforms[k].value);
}
export function cena(R, F, c) {
  R.v(c); for (const k of ['solDir', 'contraDir', 'foco', 'raio', 'exposicao']) R.v(F[k]); const S = F.cena; S.updateMatrixWorld(); R.v(S.background).v(S.environmentIntensity); if (S.fog) R.v(S.fog.color).v(S.fog.density ?? 0).v(S.fog.near ?? 0).v(S.fog.far ?? 0);
  const anda = (o) => { if (!o.visible) return; if (o.isLight) { R.v(o.color).n(o.intensity).n(o.distance ?? 0); if (o.isPointLight && o.intensity) R.v(o.matrixWorld.elements); }
    else if (o.isMesh || o.isPoints || o.isLine) { R.v(o.matrixWorld.elements).i(o.castShadow ? 1 : 0).i(o.receiveShadow ? 1 : 0); const g = o.geometry, inst = g.isInstancedBufferGeometry ? g.instanceCount : null; for (const k in g.attributes) { const a = g.attributes[k]; atributo(R, a, a.isInstancedBufferAttribute && inst !== null ? inst * a.itemSize : Infinity); } atributo(R, g.index);
      if (o.isInstancedMesh) { R.i(o.count); atributo(R, o.instanceMatrix, o.count * 16); atributo(R, o.instanceColor, o.count * 3); } for (const m of Array.isArray(o.material) ? o.material : [o.material]) material(R, m); }
    for (const f of o.children) anda(f); }; for (const o of S.children) anda(o);
}
export function espiao(g, tela) { // contexto 2D que anota cada comando de desenho
  const e = { R: null }; e.g = new Proxy(g, { get(o, k) { if (k === 'canvas') return tela; const v = o[k]; return typeof v !== 'function' ? v : (...a) => { e.R.s(k); for (const x of a) e.R.v(x); return v.apply(o, a); }; }, set(o, k, v) { e.R.s(k).v(v); o[k] = v; return true; } }); return e;
}
