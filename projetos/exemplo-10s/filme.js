// Vídeo de exemplo: uma ponte de arco de pedra, em três cenas. Serve para testar a instalação e para ver como um filme é escrito.
// Não usa mapas nem sons: o céu, o rio e as plantas saem do código, e as pedras, de modelos/ponte.glb.
import * as THREE from 'three';
import { acaso, mix, passo, sai, suave, Nuvem } from 'reelumen';
import { rotulo } from '/motor/grafismo.js';
import { tempos } from '/motor/tempo.js';
import { hora, matCeu, ambiente, ilumina } from '/motor/climas.js';
import { espalha } from '/motor/plantas.js';
const V = (...a) => new THREE.Vector3(...a), N = 13, MEIO = 6, Y0 = 1.3; // 13 pedras; a do meio é a pedra-chave; o arco nasce a 1,3 m

export async function criar(F, pasta) {
  const T = await tempos(pasta), M = await F.modelo(`${pasta}/modelos/ponte.glb`), { nos } = M; F.cena.add(M.raiz);
  // instantes-chave, tirados da voz: imagem, texto e som leem o mesmo K
  const K = { monta: T.frase(2).inicio - .08, cunha: T.palavra('cunha'), chave: T.palavra('fecha') + .25, solta: T.palavra('segura') - .1 };
  const P = T.planos([
    { p: [[8.2, 2.4, 12.6], [5.8, 2, 13.4]], o: [[.2, 2.6, 0], [-.1, 2.6, 0]], f: 43, ab: .012 },
    { p: [[-4.4, 3.6, 13.2], [-1.8, 3.9, 13.8]], o: [[0, 2.2, 0], [0, 2.4, 0]], f: 42, ab: .012 },
    { p: [[2.4, 5.4, 11.6], [4.4, 3, 13.2]], o: [[0, 2.9, 0], [0, 2.3, 0]], f: 42, ab: .012 },
  ]);

  // ---------- lugar: duas margens com capim, rio no meio, céu de fim de tarde ----------
  const h = hora('entardecer'), SOL = V(6, 5, 6.5).normalize(), ceu = new THREE.Mesh(new THREE.SphereGeometry(180, 40, 24), matCeu(h, SOL)); ceu.frustumCulled = false; F.cena.add(ceu);
  F.cena.environment = ambiente(F, h, SOL, h.nv); F.cena.environmentIntensity = 1.1; F.cena.fog = new THREE.FogExp2(h.nv, .011); ilumina(F, h, SOL); F.sol.intensity = 5; F.foco.set(0, 2, 0); F.raio = 8;
  const onda = (x, z) => Math.sin(x * .31 + 1.3) * Math.cos(z * .27) * .5 + Math.sin(x * .9 + z * .7) * .12;
  const alt = (x, z) => { const m = suave((Math.abs(x + Math.sin(z * .22) * .35 * suave((Math.abs(z) - 2) / 4)) - 1.7) / 1.5), longe = suave((Math.hypot(x, z) - 9) / 26); return mix(-.55, .02 + onda(x, z) * (.12 + longe) + longe * longe * 5 * suave((Math.abs(x) - 9) / 20), m); };
  const g = new THREE.PlaneGeometry(240, 240, 260, 260).rotateX(-Math.PI / 2), q = g.attributes.position, cor = new Float32Array(q.count * 3), a = new THREE.Color('#5d6b33'), b = new THREE.Color('#8a8148'), barro = new THREE.Color('#5a4a35'), c = new THREE.Color(), curva = (v) => Math.sign(v) * (Math.abs(v) / 120) ** 2 * 120;
  for (let i = 0; i < q.count; i++) { const x = curva(q.getX(i)), z = curva(q.getZ(i)), y = alt(x, z); q.setXYZ(i, x, y, z); c.copy(a).lerp(b, onda(x * 3.1, z * 2.7) + .5).lerp(barro, suave((-.02 - y) / .25)); cor.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(cor, 3)); g.computeVertexNormals(); const chao = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96 })); chao.receiveShadow = true; F.cena.add(chao);
  const agua = new THREE.Mesh(new THREE.PlaneGeometry(9, 200, 60, 700).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2d4a4c', roughness: .12, metalness: .1 })); agua.position.y = -.2; agua.receiveShadow = true; F.cena.add(agua);
  const pa = agua.geometry.attributes.position, na = agua.geometry.attributes.normal;
  const K3 = (r, v, w) => new THREE.Color(r, v, w), seca = (x, z) => Math.abs(x) > 3.3 && !(Math.abs(z) < 1.7 && Math.abs(x) < 6.5) && !(z > 5 && Math.abs(x) < 9);
  F.cena.add(espalha({ tipo: 'folha', cores: [K3(.09, .14, .03), K3(.26, .28, .08)], x: 0, z: 0, dentro: 3.4, raio: 19, n: 170, tam: [.2, .6], alt, semente: 4, aceita: seca }));
  F.cena.add(espalha({ tipo: 'copa', cores: [K3(.06, .11, .02), K3(.20, .23, .06)], x: 0, z: 0, dentro: 19, raio: 62, n: 90, tam: [4.5, 9], alt, semente: 9, aceita: (x, z) => Math.abs(x) > 6 && z < 9 }));

  // o caminho termina na ponte: duas rampas de terra
  const terra = new THREE.MeshStandardMaterial({ color: '#8d7852', roughness: .96 }), TOPO = 4.26; for (const s of [-1, 1]) { const f = new THREE.Shape([new THREE.Vector2(4.58, -.6), new THREE.Vector2(4.58, TOPO), new THREE.Vector2(6, TOPO - .12), new THREE.Vector2(17, -.6)]), r = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 2.5, bevelEnabled: false }).translate(0, 0, -1.25), terra); if (s < 0) r.rotation.y = Math.PI; r.castShadow = r.receiveShadow = true; F.cena.add(r); r.name = 'rampa'; r.userData.rampa = 1; }
  const rampas = F.cena.children.filter((o) => o.userData.rampa), rodas = Object.keys(nos).filter((n) => n.startsWith('roda_')).map((n) => nos[n]), pedras = Array.from({ length: N }, (_, i) => nos[`pedra_${String(i).padStart(2, '0')}`]), po = new Nuvem(F, 60), r = acaso(3), graos = Array.from({ length: 22 }, () => [r() * 6.2832, .5 + r(), r(), r() * .5 + .3]); po.tom(.62, .54, .43);

  const ONDAS = [[2.1, 1.1, .016, 1], [-1.3, 2.7, .012, 1.3], [3.7, -1.9, .007, -1.6], [.7, -3.4, .008, 1.5], [-4.6, -1.2, .004, 2]]; // [direção x, direção z, altura, velocidade]

  function atualiza(t) { // só depende de t: nada de Math.random, Date.now ou soma entre quadros
    const n = Math.max(0, P.findIndex((x) => t < x.z)), p = P[n], u = (t - p.a) / (p.z - p.a), k = mix(u, suave(u), .5); M.zera();
    for (const o of [nos.muro, nos.piso, ...rampas]) o.visible = n === 0; nos.molde.visible = n > 0; nos.carroca.visible = n === 0; for (const o of rodas) o.visible = n === 0;
    if (n === 0) { const x = mix(2.6, -1.5, u); for (const o of [nos.carroca, ...rodas]) { o.position.x += x; o.position.y += TOPO; } for (const o of rodas) o.rotation.z = -x / .36; } // a carroça já está passando no primeiro quadro
    // as pedras descem dos dois lados, de baixo para cima; a do meio espera a vez
    const fim = P[1].z - .35, dur = fim - K.monta; for (let i = 0; i < N; i++) { const o = pedras[i], par = Math.min(i, N - 1 - i), chave = i === MEIO, a0 = chave ? K.chave - .45 : K.monta - .25 + par / 6 * dur, q = n === 0 ? 1 : passo(t, a0, a0 + .45, (x) => x * x); o.visible = n === 0 || t >= a0; const ang = Math.PI * (i + .5) / N; if (chave) o.position.y += (1 - q) * 2.6; else { o.position.x -= Math.cos(ang) * (1 - q) * 1.5; o.position.y += (.35 + Math.sin(ang)) * (1 - q) * 1.5; } }
    nos.molde.position.y -= 1.75 * passo(t, K.solta, K.solta + 1.1); // o molde desce e o arco fica
    const w = t * 1.7; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i); let nx = 0, nz = 0; for (const [a, b, f, v] of ONDAS) { const s = f * Math.cos(a * x + b * z + v * w + 1.7 * Math.sin(.6 * x - .37 * z + a)); nx += a * s; nz += b * s; } na.setXYZ(i, nx, 1, nz); } na.needsUpdate = true;
    const d = t - K.chave; po.limpa(); if (n === 2 && d > 0 && d < 1.2) for (const [an, v, y, s] of graos) po.poe(Math.cos(an) * v * .9 * sai(d), Y0 + 2.75 + y * .35 * d, Math.sin(an) * v * .7 * sai(d) + 1.1 * Math.sign(Math.sin(an)), .1 + s * d, 0, .22 * (1 - d / 1.2), y, d);
    const pos = V(...p.p[0]).lerp(V(...p.p[1]), k).toArray(); po.fecha(pos);
    return { pos, olha: V(...p.o[0]).lerp(V(...p.o[1]), k).toArray(), fov: p.f, abertura: p.ab, exposicao: 1.3, fimPlano: p.z - 1e-4, sobe: .06, perto: .1, longe: 400 };
  }
  function grafismo(g, t, S) {
    rotulo(g, S, t, K.cunha, P[1].z - .1, 'CUNHA', 'mais larga em cima', V(-Math.cos(Math.PI * 2.5 / N) * 2.35, Y0 + Math.sin(Math.PI * 2.5 / N) * 2.35, 1.12), 1, .2);
    rotulo(g, S, t, K.chave + .1, P[2].z - .15, 'PEDRA-CHAVE', 'fecha o arco', V(0, Y0 + 2.55, 1.16), 1, .2);
  }
  // [nome do arquivo em sons/ sem extensão, instante, volume 0 a 1,25]. Arquivo que não existe é só ignorado.
  return { duracao: T.duracao, atualiza, grafismo, sons: [['impacto', K.chave, .8]] };
}
