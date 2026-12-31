// FILME MONTADO NO EDITOR DE CENAS: lê projetos/<nome>/cenas.json e devolve o mesmo que um filme.js escrito à mão.
// O filme.js desses projetos tem uma linha só:  export { criar } from '/motor/cenas.js';
// Todo movimento é guardado em fração da cena (0 a 1). Sem voz, a cena dura o que o criador marcou; com voz, ela se estica para caber na fala.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { lim, mix, suave, sai } from 'reelumen';
import { rotulo } from '/motor/grafismo.js';
import { cenario, guardaPadrao, aplicaLuz } from '/motor/lugar.js';
const V = (...a) => new THREE.Vector3(...a), G = Math.PI / 180, mix3 = (a, b, k) => a.map((x, i) => mix(x, b[i], k));
export const RITMOS = { suave, constante: (x) => lim(x), cai: (x) => lim(x) ** 2, freia: sai };
const GEO = { caixa: () => new THREE.BoxGeometry(1, 1, 1), esfera: () => new THREE.SphereGeometry(.5, 48, 32), cilindro: () => new THREE.CylinderGeometry(.5, .5, 1, 48), cone: () => new THREE.ConeGeometry(.5, 1, 48), chapa: () => new THREE.BoxGeometry(1, .02, 1), anel: () => new THREE.TorusGeometry(.42, .08, 20, 64) }, geos = {};
/** modelo exportado dentro de um grupo único: desce até onde as peças se separam */
const desce = (r) => { while (r.children.length === 1 && !r.children[0].isMesh && r.children[0].children.length) r = r.children[0]; return r; };

/** início e fim de cada cena, em segundos. frases = as da voz, ou vazio */
export function tempoDas(cenas, frases = []) {
  const n = cenas.reduce((s, c) => s + (c.frases || 1), 0);
  if (frases.length && n === frases.length) { let k = 0; const D = Math.ceil((frases.at(-1).fim + .35) * 30) / 30, a = cenas.map((c) => { const t = k ? frases[k].inicio - .08 : 0; k += c.frases || 1; return t; }); return { planos: a.map((x, i) => [x, a[i + 1] ?? D]), duracao: D, voz: true }; }
  let t = 0; const planos = cenas.map((c) => [t, t += c.dur]); return { planos, duracao: t, voz: false, aviso: frases.length ? `As cenas pedem ${n} ${n === 1 ? 'frase' : 'frases'} e a voz gravada tem ${frases.length}. Acerte a narração e grave a voz de novo.` : null };
}
/** câmera da cena no ponto u (0 a 1), medida a partir do chão */
export function cameraEm({ de, ate, ritmo, arco }, u) {
  if (!ate) return { pos: [...de.pos], olha: [...de.olha], fov: de.fov }; const k = ritmo === 'constante' ? lim(u) : mix(lim(u), suave(u), .5), olha = mix3(de.olha, ate.olha, k), fov = mix(de.fov, ate.fov, k); if (!arco) return { pos: mix3(de.pos, ate.pos, k), olha, fov };
  const a = de.pos.map((x, i) => x - de.olha[i]), b = ate.pos.map((x, i) => x - ate.olha[i]), an = Math.atan2(a[0], a[2]), volta = ((Math.atan2(b[0], b[2]) - an) % 6.283185307 + 9.42477796) % 6.283185307 - Math.PI, r = mix(Math.hypot(a[0], a[2]), Math.hypot(b[0], b[2]), k), g = an + volta * k; return { pos: [olha[0] + Math.sin(g) * r, olha[1] + mix(a[1], b[1], k), olha[2] + Math.cos(g) * r], olha, fov }; // em volta do alvo, sem cortar caminho
}

/** D = conteúdo de cenas.json. O editor muda D e chama sincroniza(); atualiza(t) sempre lê o que está em D.
 *  tolera: modelo que falta vira uma caixa e a voz errada vira aviso, para o editor abrir assim mesmo */
export async function montaCenas(F, D, { frases = [], tolera = false } = {}) {
  const padrao = guardaPadrao(F), moldes = new Map(), nos = new Map(), grupos = new Map(), faltam = new Set(); let C = null, SOL0 = null, feito = '', T = null;
  function molde(url) { // o arquivo é lido uma vez; cada objeto é uma cópia que divide a mesma malha
    if (!moldes.has(url)) moldes.set(url, (async () => { const raiz = (await new GLTFLoader().loadAsync(url)).scene; raiz.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (o.material[k]) o.material[k].anisotropy = 8; }); raiz.updateMatrixWorld(true);
      const caixa = new THREE.Box3().setFromObject(raiz), centro = caixa.getCenter(V()), tam = caixa.getSize(V()), pai = desce(raiz), inv = new THREE.Matrix4().copy(pai.matrixWorld).invert(), meio = centro.clone().applyMatrix4(inv);
      return { raiz, centro, tam, pecas: pai.children.map((o) => { const c = new THREE.Box3().setFromObject(o), cl = (c.isEmpty() ? centro.clone() : c.getCenter(V())).applyMatrix4(inv); return { nome: o.name || '(sem nome)', p0: o.position.clone(), q0: o.quaternion.clone(), cl, longe: cl.clone().sub(meio), some: /^voo_/.test(o.name) }; }) }; })()); return moldes.get(url);
  }
  async function novo(o) { // grupo (lugar, giro, tamanho) > eixo (gira sozinho, em volta do centro) > corpo. O pé do objeto fica no zero
    const g = new THREE.Group(), eixo = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(eixo); const n = { g, eixo, tipo: o.tipo + (o.url ?? ''), pecas: null, tam: V(1, 1, 1), mexida: false };
    if (o.tipo === 'modelo') { try { const m = await molde(o.url), c = m.raiz.clone(true), pai = desce(c); c.position.sub(m.centro); eixo.add(c); n.tam = m.tam; n.pecas = m.pecas.map((p, i) => ({ ...p, obj: pai.children[i] })); } catch (e) { moldes.delete(o.url); if (!tolera) throw new Error(`O modelo ${o.url} não abriu: ${e.message}`); faltam.add(o.url); eixo.add(new THREE.Mesh(GEO.caixa(), new THREE.MeshStandardMaterial({ color: '#e0503a', wireframe: true }))); } }
    else { const ge = geos[o.tipo] ??= GEO[o.tipo](), m = new THREE.Mesh(ge, new THREE.MeshStandardMaterial()); m.castShadow = m.receiveShadow = true; eixo.add(m); n.mat = m.material; ge.computeBoundingBox(); n.tam = ge.boundingBox.getSize(V()); }
    eixo.position.y = n.tam.y / 2; return n;
  }
  /** esfera que contém os objetos da cena, no início e no fim: é onde a sombra precisa ter detalhe */
  function area(c) { const b = new THREE.Box3(); for (const o of c.objetos) { const n = nos.get(c.id + '/' + o.id); if (!n || o.tipo === 'chapa' || o.oculto) continue; for (const p of [o.de, o.ate]) if (p) { const r = Math.hypot(n.tam.x * p.e[0], n.tam.y * p.e[1], n.tam.z * p.e[2]) / 2, m = V(p.p[0], p.p[1] + n.tam.y * p.e[1] / 2, p.p[2]); b.union(new THREE.Box3(m.clone().subScalar(r), m.addScalar(r))); } } if (b.isEmpty()) return { meio: V(0, .5, 0), raio: 2 }; return { meio: b.getCenter(V()), raio: Math.max(.6, b.getSize(V()).length() / 2 / 1.5) }; }
  /** monta de novo só o que mudou: objetos que entraram ou saíram e o lugar */
  async function sincroniza() {
    const vivos = new Set(); for (const c of D.cenas) { let g = grupos.get(c.id); if (!g) { g = new THREE.Group(); g.visible = false; grupos.set(c.id, g); F.cena.add(g); } vivos.add(c.id);
      for (const o of c.objetos) { const k = c.id + '/' + o.id, n = nos.get(k); vivos.add(k); if (n && n.tipo === o.tipo + (o.url ?? '')) continue; if (n) n.g.removeFromParent(); const x = await novo(o); nos.set(k, x); g.add(x.g); } }
    for (const [k, n] of nos) if (!vivos.has(k)) { n.g.removeFromParent(); n.mat?.dispose(); nos.delete(k); } for (const [k, g] of grupos) if (!vivos.has(k)) { g.removeFromParent(); grupos.delete(k); }
    const R = Math.max(1, ...D.cenas.map((c) => area(c).raio)), raio = 2 ** Math.ceil(Math.log2(R)), quer = JSON.stringify([D.lugar, raio]); // de dobro em dobro: mexer um pouco não troca o chão
    if (quer !== feito) { C?.desmonta(); C = null; C = await cenario(F, padrao, D.lugar, raio); SOL0 = C.SOL?.clone(); feito = quer; for (const g of grupos.values()) g.position.y = C.chao; } for (const g of grupos.values()) g.position.y = C.chao;
    conta();
  }
  const conta = (f) => { if (f) frases = f; T = tempoDas(D.cenas, frases); return T; }, qual = (t) => { const i = T.planos.findIndex(([, z]) => t < z - 1e-9); return i < 0 ? T.planos.length - 1 : i; };
  function poe(o, n, u, s) { // u = ponto da cena, s = segundos desde o começo dela
    const [q0, q1] = o.quando, k = RITMOS[o.ritmo]((u - q0) / Math.max(1e-6, q1 - q0)), a = o.de, b = o.ate ?? a; n.g.position.set(...mix3(a.p, b.p, k)); n.g.rotation.set(...mix3(a.r, b.r, k).map((x) => x * G)); n.g.scale.set(...mix3(a.e, b.e, k).map((x) => Math.max(1e-4, x))); n.g.visible = !o.oculto && u >= o.aparece[0] - 1e-6 && u <= o.aparece[1] + 1e-6;
    n.eixo.rotation.set(0, 0, 0); if (o.giro) n.eixo.rotation[o.eixo] = o.giro * s * G; if (n.mat) { n.mat.color.set(o.cor); n.mat.roughness = o.aspereza; n.mat.metalness = o.metal; }
    const e = mix(o.explode[0], o.explode[1], k), P = o.pecas, tem = e || Object.keys(P).length; if (n.pecas && (tem || !n.mexida)) { n.mexida = false; for (const p of n.pecas) { const d = P[p.nome], x = p.obj; x.visible = !(d?.oculta ?? p.some); x.position.copy(p.p0); x.quaternion.copy(p.q0);
      if (d?.giro) { const c = p.p0.lengthSq() < 1e-10 ? p.cl : p.p0, q = new THREE.Quaternion().setFromAxisAngle(V(d.eixo === 'x' ? 1 : 0, d.eixo === 'y' ? 1 : 0, d.eixo === 'z' ? 1 : 0), d.giro * s * G); x.position.sub(c).applyQuaternion(q).add(c); x.quaternion.premultiply(q); } if (e) x.position.addScaledVector(p.longe, e * 1.6); } n.mexida = !tem; }
  }
  function atualiza(t) {
    const i = qual(t), c = D.cenas[i], [a, z] = T.planos[i], u = lim((t - a) / (z - a)); for (const [k, g] of grupos) g.visible = k === c.id;
    if (SOL0) C.SOL.copy(SOL0); C.base(); const luz = c.luz ?? D.luz; if (luz) aplicaLuz(F, luz, C.SOL); for (const o of c.objetos) { const n = nos.get(c.id + '/' + o.id); if (n) poe(o, n, u, t - a); }
    const r = area(c); F.foco.copy(r.meio); F.foco.y += C.chao; F.raio = r.raio * 1.5; const k = cameraEm(c.cam, u), d = Math.hypot(...k.pos.map((x, j) => x - k.olha[j])); k.pos[1] += C.chao; k.olha[1] += C.chao; if (C.R?.ceu) C.R.ceu.position.set(...k.pos);
    return { ...k, abertura: c.cam.abertura, exposicao: luz?.expo ?? C.expo, fimPlano: z - 1e-4, perto: lim(d * .02, .01, .1), longe: 4000 };
  }
  const pontoDe = (c, x) => { const n = x.obj && nos.get(c.id + '/' + x.obj); if (!n) return V(x.p[0], x.p[1] + C.chao, x.p[2]); n.g.updateWorldMatrix(true, false); return V(x.p[0], x.p[1] + n.tam.y / 2, x.p[2]).applyMatrix4(n.g.matrixWorld); }; // preso ao objeto, p é medido a partir do meio dele
  function grafismo(g, t, S) { const i = qual(t), c = D.cenas[i], [a, z] = T.planos[i], d = z - a; for (const x of c.textos) if (x.titulo) rotulo(g, S, t, a + x.quando[0] * d, a + x.quando[1] * d - .02, x.titulo, x.sub || null, pontoDe(c, x), x.lado); }
  const eventos = () => D.cenas.flatMap((c, i) => { const [a, z] = T.planos[i]; return c.sons.map((s) => [s.nome, a + s.quando * (z - a), s.volume]); }).sort((x, y) => x[1] - y[1]);
  await sincroniza();
  return { atualiza, grafismo, eventos, sincroniza, conta, qual, area, molde, faltam, pontoDe, no: (c, o) => nos.get(c + '/' + o), get T() { return T; }, get C() { return C; } };
}
export async function criar(F, pasta) {
  const le = async (n) => { const r = await fetch(`${pasta}/${n}.json`); return r.ok ? r.json() : null; }, [D, frases] = await Promise.all([le('cenas'), le('frases')]); if (!D?.cenas?.length) throw new Error('Este projeto ainda não tem cenas. Monte no site, em Cenas.');
  const X = await montaCenas(F, D, { frases: frases ?? [] }); if (X.T.aviso) throw new Error(X.T.aviso); return { duracao: X.T.duracao, atualiza: X.atualiza, grafismo: X.grafismo, sons: X.eventos() };
}
