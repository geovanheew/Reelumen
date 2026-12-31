// Ponto de partida: uma casinha construída por código, uma frase por cena. Não precisa de modelo, mapa nem som.
// Troque tudo: os objetos, as cenas e os textos. Para usar um modelo pronto: const M = await F.modelo('/modelos/nome.glb').
import * as THREE from 'three';
import { mix, suave, passo, sai } from 'reelumen';
import { rotulo } from '/motor/grafismo.js';
import { tempos } from '/motor/tempo.js';
const V = (...a) => new THREE.Vector3(...a);

export async function criar(F, pasta) {
  const T = await tempos(pasta);
  // instantes-chave, casados com a frase falada; imagem, texto e som leem o mesmo K
  const K = { chao: 0, parede: T.frase(2).inicio, telhado: T.frase(3).inicio };
  // um plano por frase: p = câmera de/até, o = para onde olha de/até, f = lente, ab = desfoque
  const P = T.planos([
    { p: [[9, 5, 10.2], [7.8, 4, 9.2]], o: [[0, .3, 0], [0, .4, 0]], f: 38, ab: .012 },
    { p: [[-8.2, 3, 9], [-5.8, 3.6, 10.4]], o: [[0, 1, 0], [0, 1.2, 0]], f: 40, ab: .012 },
    { p: [[7.8, 4.2, 10.8], [9.8, 5.2, 11.6]], o: [[0, 1.7, 0], [0, 1.9, 0]], f: 40, ab: .008 },
  ]);
  const mat = (color, roughness = .8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const peca = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; F.cena.add(o); return o; }, caixa = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  F.cena.background = new THREE.Color('#9aa7b2'); F.cena.fog = new THREE.Fog('#9aa7b2', 22, 75);
  const chao = peca(new THREE.CircleGeometry(120, 64).rotateX(-Math.PI / 2), mat('#7d8471', .95)); chao.castShadow = false;
  const base = peca(caixa(4.4, .3, 3.6), mat('#a7a39a', .9)), blocos = [], cores = ['#b5653f', '#a95a37', '#c07048'].map((c) => mat(c, .85));
  // paredes: fiadas de blocos em volta da base; cada bloco cai na sua vez, com vãos para porta e janela
  for (let f = 0; f < 9; f++) for (let lado = 0; lado < 4; lado++) {
    const frente = lado % 2 === 0, comp = frente ? 4 : 2.8, n = frente ? 8 : 6, l = comp / n;
    for (let i = 0; i < n; i++) {
      const u = -comp / 2 + l * (i + .5), porta = lado === 0 && f < 7 && (i === 3 || i === 4), janela = lado % 2 === 1 && f > 3 && f < 7 && (i === 2 || i === 3); if (porta || janela) continue;
      const o = peca(caixa(frente ? l - .025 : .3, .205, frente ? .3 : l - .025), cores[(i * 7 + f * 5 + lado) % 3]); blocos.push({ o, fim: V(frente ? u : (lado === 1 ? 1.85 : -1.85), .41 + f * .22, frente ? (lado === 0 ? 1.55 : -1.55) : u), ordem: f + (lado * n + i) / (4 * n) });
    }
  }
  const telha = mat('#4a4f57', .6), aguas = [1, -1].map((s) => { const o = peca(caixa(4.8, .14, 2.35), telha); o.rotation.x = s * .56; return { o, s }; });
  const oitao = [1.9, -1.9].map((x) => { const h = new THREE.Shape([new THREE.Vector2(-1.7, 0), new THREE.Vector2(1.7, 0), new THREE.Vector2(0, 1.06)]), o = peca(new THREE.ExtrudeGeometry(h, { depth: .2, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-.1, 0, 0), cores[0]); o.position.x = x; return o; });
  F.solDir.set(6, 6.5, 4.5); F.foco.set(0, 1.2, 0); F.raio = 6.5;

  function atualiza(t) { // só depende de t: nada de Math.random, Date.now ou soma entre quadros
    const p = P.find((q) => t < q.z) ?? P.at(-1), k = mix((t - p.a) / (p.z - p.a), suave((t - p.a) / (p.z - p.a)), .5);
    base.position.y = mix(1.9, .15, passo(t, K.chao, K.chao + .7, (x) => x * x)); // já está caindo no primeiro quadro: é o gancho
    const dur = Math.max(1, K.telhado - K.parede - .5); for (const b of blocos) { const a = K.parede + b.ordem / 9 * dur, q = sai((t - a) / .35); b.o.visible = t >= a; b.o.position.copy(b.fim); b.o.position.y += (1 - q) * 1.6; }
    const q = sai((t - K.telhado) / .7), v = t >= K.telhado; for (const { o, s } of aguas) { o.visible = v; o.position.set(0, 2.88 + (1 - q) * 3, s * .94); } for (const o of oitao) { o.visible = v; o.position.y = 2.27 + (1 - q) * 2; }
    return { pos: V(...p.p[0]).lerp(V(...p.p[1]), k).toArray(), olha: V(...p.o[0]).lerp(V(...p.o[1]), k).toArray(), fov: p.f, abertura: p.ab, exposicao: 1.1, fimPlano: p.z - 1e-4, sobe: .06, perto: .1, longe: 200 }; // fimPlano é obrigatório: separa os planos que podem ser reaproveitados
  }
  function grafismo(g, t, S) { rotulo(g, S, t, K.chao + 1, P[0].z - .1, 'FUNDAÇÃO', 'segura todo o peso', V(1.6, .3, 1.8), 1, .24); }
  // [nome do arquivo em sons/ sem extensão, instante, volume 0 a 1,25]. Arquivo que não existe é só ignorado.
  const sons = [['impacto', K.chao + .65, .6], ['impacto', K.telhado + .5, .8]];
  return { duracao: T.duracao, atualiza, grafismo, sons };
}
