// Cena de teste de ferramentas/video/mede.mjs: sala fechada, com uma janela e muitas peças perto da câmera.
import * as THREE from 'three';
export async function criar(F) {
  const mat = (c, r = .7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), poe = (g, k, x, y, z) => { const o = new THREE.Mesh(g, k); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; F.cena.add(o); return o; }, cx = (...a) => new THREE.BoxGeometry(...a), par = mat('#b9b2a4'), aco = mat('#8f979e', .35, .8), lat = mat('#c9973f', .3, .9);
  poe(cx(6, .2, 6), mat('#6f675b'), 0, -.1, 0); poe(cx(6, .2, 6), par, 0, 3.1, 0); poe(cx(6, 3, .2), par, 0, 1.5, -3); poe(cx(.2, 3, 6), par, -3, 1.5, 0); poe(cx(.2, 3, 2), par, 3, 1.5, -2); poe(cx(.2, 3, 2), par, 3, 1.5, 2);
  const roda = []; for (let i = 0; i < 60; i++) { const a = i * 2.4, r = .4 + (i % 12) * .17; roda.push(poe(i % 2 ? new THREE.CylinderGeometry(.09, .09, .4, 28) : new THREE.TorusGeometry(.14, .045, 16, 36), i % 3 ? aco : lat, Math.cos(a) * r, .3 + (i % 9) * .22, Math.sin(a) * r)); }
  F.foco.set(0, 1.2, 0); F.raio = 4.5;
  return { duracao: 4, sons: [], atualiza(t) { roda.forEach((o, i) => o.rotation.set(t * 2 + i, t + i, 0)); return { pos: [2.1 - t * .1, 1.6, 2.4], olha: [0, 1.1, 0], fov: 48, abertura: .012, exposicao: 1.2, fimPlano: 4, perto: .05, longe: 40 }; } };
}
