// Modelo aberto no estúdio: peças, vista explodida, corte, modos de ver e animações gravadas no .glb.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const plano = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0), guarda = new WeakMap();
export const VER = [['final', 'Final', 'Materiais como no vídeo'], ['argila', 'Argila', 'Só a forma, sem cor nem textura'], ['malha', 'Malha', 'Triângulos'], ['normais', 'Normais', 'Direção de cada face'], ['viradas', 'Viradas', 'Vermelho = face virada para dentro']];
function vermelho(m) { // o verso das faces vira vermelho sólido: no corte, parece a peça cheia
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n if(!gl_FrontFacing) gl_FragColor=vec4(.62,.035,.02,1.);'); }; m.customProgramCacheKey = () => 'estudio-vermelho'; m.side = THREE.DoubleSide; return m;
}
function variante(o, ver, corte) {
  if (ver === 'final' && !corte) return o; let g = guarda.get(o); if (!g) guarda.set(o, g = {}); const k = ver + corte; if (g[k]) return g[k];
  const argila = () => new THREE.MeshStandardMaterial({ color: 0x8f8d88, roughness: .72, side: o.side });
  let m = ver === 'final' ? o.clone() : ver === 'malha' ? new THREE.MeshBasicMaterial({ color: 0xc9d2d6, wireframe: true }) : ver === 'normais' ? new THREE.MeshNormalMaterial({ side: o.side }) : argila();
  if (corte) { m.clippingPlanes = [plano]; m.clipShadows = true; } if (ver === 'viradas' || (corte && ver !== 'malha' && ver !== 'normais')) vermelho(m); else if (corte) m.side = THREE.DoubleSide; return (g[k] = m);
}
const caixaDe = (o) => new THREE.Box3().setFromObject(o);
export const edicaoZero = () => ({ mx: 0, my: 0, mz: 0, rx: 0, ry: 0, rz: 0, giro: 0, eixo: 'x', pivo: 'auto' });

export async function carrega(F, url) {
  const G = await new GLTFLoader().loadAsync(url), raiz = G.scene, pecas = [], mats = new Set(), texs = new Set(); let tris = 0, malhas = 0;
  raiz.traverse((o) => { if (!o.isMesh) return; malhas++; o.castShadow = o.receiveShadow = true; o.userData.mat0 = o.material; const n = (o.geometry.index ?? o.geometry.attributes.position).count / 3; o.userData.tris = n; tris += n; mats.add(o.material); for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (o.material[k]) { o.material[k].anisotropy = 8; texs.add(o.material[k].source); } });
  raiz.updateMatrixWorld(true); const caixa = caixaDe(raiz), centro = caixa.getCenter(new THREE.Vector3()), tam = caixa.getSize(new THREE.Vector3());
  // modelo exportado dentro de um grupo único: desce até onde as peças se separam
  let pai = raiz; while (pai.children.length === 1 && !pai.children[0].isMesh && pai.children[0].children.length) pai = pai.children[0];
  for (const o of pai.children) { const c = caixaDe(o); let t = 0; o.traverse((x) => { t += x.userData.tris ?? 0; }); pecas.push({ nome: o.name || '(sem nome)', obj: o, p0: o.position.clone(), q0: o.quaternion.clone(), s0: o.scale.clone(), caixa: c, centro: c.isEmpty() ? new THREE.Vector3() : c.getCenter(new THREE.Vector3()), tris: t, ed: edicaoZero(), oculta: /^voo_/.test(o.name) }); }
  const inv = new THREE.Matrix4().copy(pai.matrixWorld).invert(); for (const p of pecas) p.cl = p.centro.clone().applyMatrix4(inv); const cl = centro.clone().applyMatrix4(inv);
  const mix = G.animations.length ? new THREE.AnimationMixer(raiz) : null, acoes = G.animations.map((c) => mix.clipAction(c)), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3();
  const M = { raiz, pecas, caixa, centro, tam, tris, malhas, mats: mats.size, texs: texs.size, clipes: G.animations, raio: Math.max(.05, tam.length() / 2), ver: 'final', corte: false,
    /** explode 0..1 · t: relógio dos giros · clipe: { i, t } ou null */
    pose(explode, t, clipe) {
      if (mix) { acoes.forEach((a, i) => { a.enabled = clipe?.i === i; if (a.enabled) a.play(); else a.stop(); }); if (clipe) mix.setTime(clipe.t); }
      for (const p of pecas) { p.obj.visible = !p.oculta; if (clipe) continue; const d = p.ed, o = p.obj; o.position.copy(p.p0); o.quaternion.copy(p.q0); o.scale.copy(p.s0);
        const g = d.giro * t; e.set(d.rx + (d.eixo === 'x' ? g : 0), d.ry + (d.eixo === 'y' ? g : 0), d.rz + (d.eixo === 'z' ? g : 0)); e.x *= Math.PI / 180; e.y *= Math.PI / 180; e.z *= Math.PI / 180;
        if (e.x || e.y || e.z) { q.setFromEuler(e); const c = this.pivo(p); o.position.sub(c).applyQuaternion(q).add(c); o.quaternion.premultiply(q); }
        o.position.x += d.mx; o.position.y += d.my; o.position.z += d.mz; if (explode) o.position.addScaledVector(v.copy(p.cl).sub(cl), explode * 1.6); }
    },
    /** auto: a origem da peça, se o modelo gravou uma; senão, o centro dela */
    pivo(p) { return p.ed.pivo === 'centro' || (p.ed.pivo === 'auto' && p.p0.lengthSq() < 1e-10) ? p.cl : p.p0; },
    veste(ver, corte) { if (ver === this.ver && corte === this.corte) return; this.ver = ver; this.corte = corte; raiz.traverse((o) => { if (o.isMesh) o.material = variante(o.userData.mat0, ver, corte); }); },
    /** corta em eixo x|y|z na posição k (0..1 da caixa); vira troca o lado */
    corta(eixo, k, vira) { const c = caixaDeMundo(this), s = vira ? 1 : -1; plano.normal.set(0, 0, 0)[eixo] = s; plano.constant = -s * THREE.MathUtils.lerp(c.min[eixo], c.max[eixo], k); return plano; },
    descarta() { raiz.removeFromParent(); mix?.stopAllAction(); raiz.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); const m = o.userData.mat0; for (const k in m) if (m[k]?.isTexture) m[k].dispose(); for (const x of [m, ...Object.values(guarda.get(m) ?? {})]) x.dispose(); }); } };
  return M;
}
const caixaDeMundo = (M) => M.caixa.clone().applyMatrix4(M.raiz.matrixWorld);
export { plano };
