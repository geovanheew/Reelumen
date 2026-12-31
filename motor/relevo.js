// Morros vistos do alto (mapas/relevo.py): bloco de 1200 m que se repete. Morros extras e lugares planos só no bloco central.
//   const R = await relevo(F, { bioma: 'deserto', hora: 'dia', morros, planos, moitas, arvores });   a cada quadro: R.luz();
//   morros  [{ x, z, r, h, lx? }]   planos [{ x, z, r, b?, y? }]   moitas/arvores [[x, z, raioDentro, raioFora, quantidade], ...]
// R.tufos[i] segue a ordem de moitas; R.arvores[i], a de arvores. Ligue só os do plano em cena: o que não aparece custa tempo.
import * as THREE from 'three';
import { acaso, lim, mix, suave } from 'reelumen';
import { hora as qualHora, bioma as qualBioma, matCeu, ambiente, ilumina } from '/motor/climas.js';
import { espalha, material } from '/motor/plantas.js';
const L = 1200, B = 384, VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export async function relevo(F, { bioma = 'semiarido', hora = 'entardecer', morros = [], planos = [], moitas = [], arvores = [] } = {}) {
  const b0 = qualBioma(bioma), h0 = qualHora(hora), SOL = h0.dir.clone(), NEVOA = h0.nv.clone(), H = new Float32Array(await (await fetch(`/mapas/${bioma}_alt.bin`)).arrayBuffer()), at = (i, j) => H[((j % B) + B) % B * B + ((i % B) + B) % B];
  const base = (x, z) => { const u = (x / L + .5) * B, v = (z / L + .5) * B, i = Math.floor(u), j = Math.floor(v), f = suave(u - i) * .5 + (u - i) * .5, g = suave(v - j) * .5 + (v - j) * .5; return mix(mix(at(i, j), at(i + 1, j), f), mix(at(i, j + 1), at(i + 1, j + 1), f), g); };
  const niv = planos.map((p) => p.y ?? base(p.x, p.z));
  // morro extra: contorno torto, ombros e valas de enxurrada que descem do topo; nunca um cone liso
  const morro = (m, x, z) => { const px = (x - m.x) / (m.lx ?? 1), pz = z - m.z, d = Math.hypot(px, pz) / m.r; if (d > 6) return m.h / (1 + (d * 1.05) ** 4); const an = Math.atan2(pz, px), s = m.x * .37 + m.z * .11, e = d * (1 + .13 * Math.sin(an * 3 + m.x) + .07 * Math.sin(an * 7 + m.z)), c = 1 / (1 + (e * 1.05) ** 4);
    const vala = (k, f) => 1 - Math.abs(Math.sin(an * k * .5 + s + f * Math.sin(d * 4.2 + s) + .5 * Math.sin(an * 2 + s))), meio = lim(d * 2.2) * Math.exp(-((d - .85) ** 2) * 2.2); return m.h * (c * (1 + .10 * Math.sin(x * .16 + z * .09) * Math.sin(z * .19 + 1)) - meio * (.15 * vala(9, 1.1) ** 2.2 + .06 * vala(23, 1.9) ** 2)); };
  const alt = (x, z) => { let y = base(x, z); planos.forEach((p, i) => { y = mix(niv[i], y, suave((Math.hypot(x - p.x, z - p.z) - p.r) / (p.b ?? p.r))); }); for (const m of morros) y += morro(m, x, z); return y; };
  const inclina = (x, z) => Math.hypot(alt(x + 1.5, z) - alt(x - 1.5, z), alt(x, z + 1.5) - alt(x, z - 1.5)) / 3;
  const G = new THREE.Group(); F.cena.add(G); const tl = new THREE.TextureLoader(), tx = async (u, cor) => { const t = await tl.loadAsync(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (cor) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [cor, nor, det, roc] = await Promise.all([tx(`/mapas/${bioma}_cor.jpg`, 1), tx(`/mapas/${bioma}_normal.jpg`), tx('/mapas/terra_cor.jpg', 1), tx('/mapas/rocha.jpg')]);
  const mt = new THREE.MeshStandardMaterial({ map: cor, normalMap: nor, normalScale: new THREE.Vector2(1.5, 1.5), roughness: .96 }), liso = bioma === 'neve' ? .10 : bioma === 'deserto' ? .5 : 1;
  mt.customProgramCacheKey = () => 'relevo-' + bioma; // sem isto o three usa o shader do primeiro bioma em todos
  mt.onBeforeCompile = (s) => { Object.assign(s.uniforms, { det: { value: det }, roc: { value: roc }, corP: { value: b0.pedra }, lig: { value: new THREE.Vector2(...b0.encosta) } });
    s.vertexShader = 'varying vec3 wP, wN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n wP=(modelMatrix*vec4(position,1.)).xyz; wN=normal;');
    // encosta: rocha projetada de lado, para não esticar a textura que vem de cima
    s.fragmentShader = 'uniform sampler2D det, roc; uniform vec3 corP; uniform vec2 lig; varying vec3 wP, wN;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>\n vec3 d1=texture2D(det,mat2(.8,.6,-.6,.8)*vMapUv*173.).rgb*DETK, d2=texture2D(det,vMapUv*47.+.3).rgb*DETK; diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.),d1,.45)*mix(vec3(1.),d2,.55),${liso.toFixed(2)});
        vec3 an=abs(normalize(wN)); vec2 pl=pow(an.xz,vec2(3.)); pl/=max(pl.x+pl.y,1e-4); float r1=dot(vec2(texture2D(roc,wP.zy/74.).r,texture2D(roc,wP.xy/74.+.37).r),pl), r2=dot(vec2(texture2D(roc,wP.zy/21.+.2).r,texture2D(roc,wP.xy/21.).r),pl);
        float hR=r1*.6+r2*.4, kR=smoothstep(lig.x,lig.y,1.-an.y+(r1-.5)*.30+(r2-.5)*.16); vec3 pd=corP*(.30+2.3*hR*hR); diffuseColor.rgb=mix(diffuseColor.rgb,mix(pd,pd*diffuseColor.rgb*4.,.35),kR*.85);`).replace(/DETK/g, 'vec3(4.6,5.6,8.2)'); };
  const malha = (n, fx, ox, oz) => { const g = new THREE.PlaneGeometry(L, L, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, fx(x, z)); uv.setXY(i, x / L + .5, .5 - z / L); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mt); m.position.set(ox, 0, oz); m.receiveShadow = true; m.renderOrder = 4; G.add(m); return m; };
  const chao = malha(480, alt, 0, 0), viz = malha(100, base, L, 0); for (const [a, b] of VIZ.slice(1)) { const m = viz.clone(); m.position.set(a * L, 0, b * L); G.add(m); }
  // plantas: não nascem em paredão nem flutuam nele
  const mm = material(), planta = (lista, [tipo, ...cores], tam, sem, max) => lista.map(([x, z, dentro, raio, n], q) => { const m = espalha({ tipo, cores, x, z, dentro, raio, n, tam, alt, semente: sem + q, mat: mm, afunda: .08, aceita: (px, pz, u) => inclina(px, pz) < max * (.6 + .4 * u) }); G.add(m); return m; });
  const tufos = planta(moitas, b0.arb, [.7, 3.2], 70, .8), arv = planta(arvores, b0.arv, bioma === 'neve' ? [6, 15] : [4.5, 10], 170, .6);
  const ceu = new THREE.Mesh(new THREE.SphereGeometry(2600, 48, 28), matCeu(h0, SOL, NEVOA)); ceu.frustumCulled = false; ceu.renderOrder = 5; G.add(ceu); // por último: só pinta onde sobrou céu
  const amb = ambiente(F, h0, SOL, NEVOA), nevoa = new THREE.FogExp2(NEVOA, .0011 * h0.nev), usa = () => { F.cena.environment = amb; F.cena.environmentIntensity = h0.amb; F.cena.fog = nevoa; }; usa();
  return { alt, inclina, chao, ceu, G, SOL, tufos, arvores: arv, luz() { usa(); ilumina(F, h0, SOL); } };
}
