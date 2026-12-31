// Plantas de folhas de verdade (triângulos), leves para instanciar às centenas. Altura 1 = 1 m; quem usa escala.
import * as THREE from 'three';
import { acaso } from 'reelumen';
const TAU = 6.2832;
function monta(partes) { // partes: [posições[], normais[], tons[]]
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(partes.v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(partes.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(partes.c, 3)); return g;
}
const novo = () => ({ v: [], n: [], c: [] });
function folha(P, p, dir, lado, comp, larg, nor, tom) { // losango dobrado: 2 triângulos
  const a = p, b = p.clone().addScaledVector(dir, comp * .45).addScaledVector(lado, larg), c = p.clone().addScaledVector(dir, comp), d = p.clone().addScaledVector(dir, comp * .45).addScaledVector(lado, -larg); d.y -= comp * .08; b.y -= comp * .08;
  for (const q of [a, b, c, a, c, d]) { P.v.push(q.x, q.y, q.z); P.n.push(nor.x, nor.y, nor.z); P.c.push(tom, tom, tom); }
}
function tufo(P, r, c, R, n, tam, achata = .8) { // bola de folhas; normal aponta para fora, então a copa fica macia e não picotada
  for (let i = 0; i < n; i++) { const y = 1 - 2 * r(), a = r() * TAU, h = Math.sqrt(1 - y * y), u = new THREE.Vector3(h * Math.cos(a), y, h * Math.sin(a)), k = R * (.55 + .5 * Math.sqrt(r())), p = new THREE.Vector3(c.x + u.x * k, c.y + u.y * k * achata, c.z + u.z * k); const d = u.clone().add(new THREE.Vector3(r() - .5, r() * .5 - .25, r() - .5).multiplyScalar(1.6)).normalize(), l = new THREE.Vector3().crossVectors(d, new THREE.Vector3(r() - .5, r() + .2, r() - .5)).normalize(); u.y += .35; u.normalize(); folha(P, p, d, l, tam * (.7 + .7 * r()), tam * .32, u, (.45 + .55 * (k / R)) * (.75 + .5 * r()) * (.75 + .35 * (y * .5 + .5))); }
}
function galho(P, a, b, r0, r1, tom, lados = 6) { const d = b.clone().sub(a).normalize(), u = new THREE.Vector3(1, 0, .3).cross(d).normalize(), w = d.clone().cross(u); const pt = (o, r, k) => { const x = k / lados * TAU, n = u.clone().multiplyScalar(Math.cos(x)).addScaledVector(w, Math.sin(x)); return [o.clone().addScaledVector(n, r), n]; };
  for (let k = 0; k < lados; k++) for (const [o, rr, j] of [[a, r0, k], [a, r0, k + 1], [b, r1, k + 1], [a, r0, k], [b, r1, k + 1], [b, r1, k]]) { const [q, n] = pt(o, rr, j); P.v.push(q.x, q.y, q.z); P.n.push(n.x, n.y, n.z); P.c.push(...tom); } }
const V = (x, y, z) => new THREE.Vector3(x, y, z), CASCA = [1.5, .9, 1.6];
export const FORMAS = {
  folha(s = 3) { const r = acaso(s), P = novo(); for (let i = 0; i < 5; i++) { const a = i * 1.3 + r(), d = i ? .22 + r() * .25 : 0; tufo(P, r, V(Math.cos(a) * d, .34 + r() * .28, Math.sin(a) * d), .27 + r() * .13, 46, .15); } return monta(P); },
  seco(s = 5) { const r = acaso(s), P = novo(); for (let i = 0; i < 26; i++) { const a = r() * TAU, e = .3 + r() * .9, m = V(Math.cos(a) * e * .22, .30 + r() * .15, Math.sin(a) * e * .22), z = V(Math.cos(a + .4) * e * .5, .5 + r() * .45 - e * .15, Math.sin(a + .4) * e * .5); galho(P, V(0, 0, 0), m, .012, .008, [1, 1, 1], 3); galho(P, m, z, .008, .002, [1.2, 1.2, 1.2], 3); for (let k = 0; k < 3; k++) { const p = m.clone().lerp(z, .4 + r() * .6), d = V(r() - .5, r(), r() - .5).normalize(); folha(P, p, d, V(d.z, 0, -d.x).normalize(), .09, .02, V(0, 1, 0), 1.1); } } return monta(P); },
  copa(s = 7) { const r = acaso(s), P = novo(), topo = V(.05, .46, .03); galho(P, V(0, -.04, 0), topo, .034, .022, CASCA); for (let i = 0; i < 8; i++) { const a = i * 2.4 + r() * .6, d = i < 6 ? .17 + r() * .12 : .04, c = V(Math.cos(a) * d, .52 + (i < 6 ? r() * .20 : .30), Math.sin(a) * d); galho(P, topo, c, .013, .005, CASCA, 4); tufo(P, r, c, .15 + r() * .06, 78, .062, .72); } return monta(P); },
  pinheiro(s = 9) { const r = acaso(s), P = novo(); galho(P, V(0, -.04, 0), V(0, .95, 0), .022, .004, CASCA); for (let j = 0; j < 13; j++) { const y = .16 + j * .063, R = .21 * (1 - j / 13.6) + .012, n = Math.round(9 + R * 60); for (let i = 0; i < n; i++) { const a = i / n * TAU + j * .7 + r() * .3, u = V(Math.cos(a), 0, Math.sin(a)), l = V(-u.z, 0, u.x); for (let k = 0; k < 3; k++) { const p = V(u.x * R * (.08 + k * .28), y + .02 - k * R * .16, u.z * R * (.08 + k * .28)), d = V(u.x, -.42, u.z).addScaledVector(l, (r() - .5) * .5).normalize(); folha(P, p, d, l, R * .46, R * .11 + .006, V(u.x * .6, .75, u.z * .6).normalize(), (.55 + .25 * k) * (.75 + .5 * r())); } } } return monta(P); },
};
export function material() { // folha não escurece no verso: a luz atravessa
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; return m;
}
/** Espalha n plantas entre dois raios em volta de (x, z). alt(x,z) dá o chão; aceita(x,z,sorteio) pode recusar (encosta, estrada, alvo). */
export function espalha({ tipo, cores: [esc, cla], x, z, dentro, raio, n, tam: [t0, t1], alt, semente = 1, aceita = () => true, mat = material(), afunda = .03 }) {
  const g = FORMAS[tipo](), m = new THREE.InstancedMesh(g, mat, n), s = acaso(semente), o = new THREE.Object3D(), c = new THREE.Color(); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; let i = 0;
  for (let k = 0; k < n * 14 && i < n; k++) { const a = s() * TAU, d = Math.sqrt(dentro ** 2 + (raio ** 2 - dentro ** 2) * s()), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, y = alt(px, pz); if (!aceita(px, pz, s())) continue; const e = t0 + (t1 - t0) * s() ** 2; o.position.set(px, y - afunda * e, pz); o.rotation.set((s() - .5) * .16, s() * TAU, (s() - .5) * .16); o.scale.set(e * (.85 + .4 * s()), e, e * (.85 + .4 * s())); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i++, c.copy(esc).lerp(cla, s())); }
  m.count = i; return m;
}
