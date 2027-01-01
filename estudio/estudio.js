// ESTÚDIO REELUMEN: junta motor, modelo, luz, filme e interface. Só desenha quando algo muda, para não disputar a placa com um vídeo em produção.
//   ?modelo=/modelos/casa.glb   ou   ?filme=meu-video
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Reelumen, mix, suave, lim } from 'reelumen';
import { $, el, bloco, botao, dica, desliza, cor, marca, escolhe, grupo, recado, copia, aviso, cupula, poePlano, nomeApp, icone, botIcone, topo, acompanha, busca, limpa } from '/estudio/ui.js';
import { carrega, edicaoZero, plano, VER } from '/estudio/modelo.js';
import { CENARIOS, horas, biomas, cenario, leLuz, aplicaLuz, codigoLuz, guardaPadrao, dir } from '/estudio/luz.js';
import { abreFilme, resolucao } from '/estudio/filme.js';

// ---------- plano ----------  os limites do Free estão em ferramentas/canal/planos.json
topo('estudio'); const PL = await fetch('/api/plano').then((r) => r.json()), E3 = PL.estudio3d ?? { foto: 720, amostras: 12, luzes: 3, ferramentas: false }; poePlano(PL.pro); document.title = 'Estúdio 3D · ' + nomeApp();
const doPro = (titulo, txt) => el('div', { className: 'bloco travado' }, el('h2', {}, titulo + ' ', el('span', { className: 'so-pro' }, 'Pro')), dica(txt), el('a', { href: '/estudio/producao.html?ver=plano' }, 'Ver o Pro'));

const Q = new URLSearchParams(location.search), nomeFilme = Q.get('filme'), FILME = !!nomeFilme, CHAVE = FILME ? 'filme:' + nomeFilme : 'modelo', G = 180 / Math.PI, V = (...a) => new THREE.Vector3(...a), r2 = (x) => +x.toFixed(2);
const le = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem('reelumen:' + k)) }; } catch { return { ...d }; } }, guarda = (k, o) => { try { localStorage.setItem('reelumen:' + k, JSON.stringify(o)); } catch {} };
const pref = le('pref', { mexendo: 1, parado: 12, vertical: FILME, volume: .8, mudo: false, textos: true, ver: 'final' }), cen = le('cenario', { tipo: 'estudio', bioma: 'semiarido', hora: 'dia', fundo: '#8b9095', piso: '#6b6a66', plantas: true, pessoa: false, encosta: true, altura: 0 }), sess = le('sessao:' + CHAVE, {});
pref.parado = Math.min(pref.parado, E3.amostras); if (FILME) pref.vertical = sess.vertical ?? true; else pref.vertical = sess.vertical ?? false;

// ---------- motor e câmera ----------
let F; try { F = new Reelumen({ largura: 64, altura: 64, fps: 30, amostras: 1 }); } catch (e) { aviso('O navegador não conseguiu usar a placa de vídeo (WebGL). Abra no Chrome ou no Edge e confira se a aceleração de hardware está ligada.\n\n' + e.message, true); throw e; }
F.r.localClippingEnabled = true; $('#quadro').prepend(F.r.domElement); const padrao = guardaPadrao(F), tx = $('#texto'), g2 = tx.getContext('2d');
const cam = new THREE.PerspectiveCamera(sess.fov ?? 38, 1, .05, 4000), orb = new OrbitControls(cam, $('#quadro')); orb.enableDamping = true; orb.dampingFactor = .16; orb.zoomToCursor = true;
const S = { t: sess.t ?? 0, tocando: false, vel: 1, repete: false, livre: !FILME || !!sess.livre, abertura: sess.abertura ?? 0, luz: null, luzMinha: !FILME, explode: 0, corte: { on: false, eixo: 'x', k: .5, vira: false }, mesa: 0, mesaAng: 0, clipe: -1, relogio: 0, mede: null, sel: [], ocultos: new Set(), traj: { a: null, b: null, dur: 4, t: -1 }, expoFilme: 1 };
let M = null, C = null, Fi = null, itens = [], pronto = false, sujo = true, nivel = 0, mexeu = 0, escala = 1, lento = 0, ult = 0, ocupada = false, digitou = -1e9, ultCam = '', W0 = 64, H0 = 64, urlModelo = null, ms = 0;
const suja = () => { sujo = true; };
if (sess.pos) { cam.position.set(...sess.pos); orb.target.set(...sess.olha); }
const azCam = () => { const c = S.livre ? cam : F.cam, d = c.getWorldDirection(V()).negate(); return Math.atan2(d.x, d.z) * G; };

const pessoa = new THREE.Group(); { const m = new THREE.MeshStandardMaterial({ color: 0xc98a2b, roughness: .8 }), p = (g, x, y, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; pessoa.add(o); }; p(new THREE.SphereGeometry(.115, 20, 14), 0, 1.685); p(new THREE.CapsuleGeometry(.17, .36, 6, 16), 0, 1.2); for (const s of [-1, 1]) { p(new THREE.CapsuleGeometry(.075, .7, 6, 12), s * .1, .43); p(new THREE.CapsuleGeometry(.05, .5, 6, 12), s * .25, 1.1); } }

function tamanho() {
  const b = $('#palco').getBoundingClientRect(); let w = Math.max(64, Math.floor(b.width)), h = Math.max(64, Math.floor(b.height)); if (pref.vertical) { h = Math.min(h, Math.floor(w * 16 / 9)); w = Math.floor(h * 9 / 16); }
  if (w === W0 && h === H0) return; W0 = w; H0 = h; Object.assign($('#quadro').style, { width: w + 'px', height: h + 'px' }); tx.width = w; tx.height = h; suja();
}
new ResizeObserver(() => { tamanho(); }).observe($('#palco'));

// ---------- o que o motor desenha ----------
const poeCam = () => { const d = cam.position.distanceTo(orb.target); return { pos: cam.position.toArray(), olha: orb.target.toArray(), fov: cam.fov, abertura: S.abertura, perto: Math.max(.01, Math.min(.1, d * .02)), longe: 4000 }; };
const assistir = {
  atualiza(t) {
    if (FILME) {
      const c = Fi.filme.atualiza(t); S.expoFilme = c.exposicao ?? 1; if (S.luzMinha && S.luz) aplicaLuz(F, S.luz); for (const o of S.ocultos) o.visible = false;
      const e = S.luzMinha && S.luz ? S.luz.expo : c.exposicao; return S.livre ? { ...poeCam(), exposicao: e, pb: c.pb } : { ...c, exposicao: e };
    }
    C.base(); if (S.luz) aplicaLuz(F, S.luz, C.SOL); if (M) { M.raiz.position.set(0, baseY(), 0); M.raiz.rotation.y = S.mesaAng / G; M.pose(S.explode, S.relogio, S.clipe >= 0 ? { i: S.clipe, t: S.t } : null); M.raiz.updateMatrixWorld(true); M.veste(pref.ver, S.corte.on); if (S.corte.on) M.corta(S.corte.eixo, S.corte.k, S.corte.vira); F.foco.copy(M.centro).applyMatrix4(M.raiz.matrixWorld); F.raio = Math.max(.6, M.raio * (1.35 + S.explode * 2)); }
    if (C.R?.ceu) C.R.ceu.position.copy(cam.position); pessoa.visible = cen.pessoa; if (M) pessoa.position.set(M.tam.x / 2 + Math.max(.6, M.tam.x * .08) + M.centro.x, C.chao, M.centro.z);
    return { ...poeCam(), exposicao: S.luz?.expo ?? 1 };
  },
};
const baseY = () => C.chao + (cen.encosta && M ? -M.caixa.min.y : 0) + cen.altura;

function desenha(n, k = 1) {
  resolucao(F, W0 * k, H0 * k); const a = performance.now(); Fi?.filme.antes?.(S.t); const c = F.quadro(assistir, S.t, n); ms = performance.now() - a; sobre(c, n);
}
// camada de cima: textos do filme, peça marcada e medida
const proj = (p) => { const v = p.clone().project(F.cam); return v.z > 1 ? null : [(v.x * .5 + .5) * W0, (-v.y * .5 + .5) * H0]; };
function sobre(c, n) {
  g2.clearRect(0, 0, W0, H0);
  if (FILME && pref.textos && !S.livre) { g2.save(); try { Fi.filme.grafismo?.(g2, S.t, { W: W0, H: H0, E: Math.min(W0, H0) / 540, cam: F.cam, c }); } catch (e) { console.error(e); } g2.restore(); g2.save(); Fi.legenda(g2, S.t, W0, H0); g2.restore(); }
  for (const p of S.sel.slice(0, 40)) { const b = new THREE.Box3().setFromObject(p.obj); if (b.isEmpty() || !visivel(p.obj)) continue; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < 8; i++) { const q = proj(V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)); if (!q) continue; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const l = Math.min(14, (x1 - x0) / 3, (y1 - y0) / 3); for (const [w, s] of [[4, '#000a'], [2, '#ffc23d']]) { g2.lineWidth = w; g2.strokeStyle = s; g2.beginPath(); for (const [x, y, a, d] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]]) { g2.moveTo(x + a * l, y); g2.lineTo(x, y); g2.lineTo(x, y + d * l); } g2.stroke(); }
    if (S.sel.length === 1) letra(p.nome, Math.max(4, x0), Math.max(16, y0 - 6)); }
  const m = S.mede; if (m?.p.length) { const a = proj(m.p[0]), b = m.p[1] && proj(m.p[1]); for (const q of [a, b]) if (q) { g2.fillStyle = '#ffc23d'; g2.beginPath(); g2.arc(q[0], q[1], 4, 0, 7); g2.fill(); } if (a && b) { g2.strokeStyle = '#ffc23d'; g2.lineWidth = 2; g2.beginPath(); g2.moveTo(...a); g2.lineTo(...b); g2.stroke(); letra(metros(m.p[0].distanceTo(m.p[1])), (a[0] + b[0]) / 2 + 8, (a[1] + b[1]) / 2 - 8); } }
  $('#estado').textContent = `${F.W} × ${F.H} · ${n} ${n > 1 ? 'amostras' : 'amostra'}${S.tocando || S.mesa ? ` · ${Math.round(fps)} quadros/s` : ''}${S.livre && FILME ? ' · câmera livre' : ''}`;
}
const letra = (s, x, y) => { g2.font = '600 14px Bahnschrift,"Segoe UI"'; g2.textAlign = 'left'; g2.textBaseline = 'alphabetic'; g2.lineWidth = 4; g2.strokeStyle = '#000c'; g2.strokeText(s, x, y); g2.fillStyle = '#fff'; g2.fillText(s, x, y); }, metros = (d) => (d < 1 ? (d * 100).toFixed(1) + ' cm' : d.toFixed(2) + ' m').replace('.', ',');
const visivel = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };

// ---------- laço ----------
const teclas = new Set(); let fps = 0, tRel = 0, falhou = false;
function tick(agora) {
  requestAnimationFrame(tick); const dt = Math.min(.25, (agora - ult) / 1000 || 0), bruto = agora - ult; ult = agora; if (!pronto || falhou) return;
  voa(dt); orb.enabled = S.livre && !luzArrasta; orb.update(dt); const k = [...cam.position.toArray(), ...orb.target.toArray(), cam.fov].map((x) => x.toFixed(5)).join(); if (k !== ultCam) { ultCam = k; sujo = true; lembra(); }
  if (agora - digitou < 700) return; // quem está escrevendo na busca vem primeiro: o desenho espera
  let anda = false;
  if (S.tocando) { anda = true; let t = tRel + (agora - S.rel) / 1000 * S.vel; const fim = duracao(); if (FILME && S.repete) { const p = Fi.planos[S.planoRep]; if (t >= p[1] - .02) { vai(p[0], true); t = S.t; } } if (t >= fim) { if (S.repete && !FILME) { tRel = 0; S.rel = agora; t = 0; } else { t = Math.max(0, fim - 1 / 30); pausa(); } } S.t = t; regua(); }
  if (S.mesa) { S.mesaAng = (S.mesaAng + S.mesa * dt) % 360; anda = true; } if (M?.pecas.some((p) => p.ed.giro)) { S.relogio += dt; anda = true; }
  if (S.traj.t >= 0) { S.traj.t += dt; const u = lim(S.traj.t / S.traj.dur); poeTraj(u); anda = true; if (u >= 1) S.traj.t = -1; }
  try {
    if (sujo || anda) {
      if (anda && bruto < 400) { fps = fps ? fps * .9 + 1000 / Math.max(1, bruto) * .1 : 1000 / bruto; } if (bruto < 400 && nivel === 0 && bruto > 45) { if (++lento > 14 && escala > .45) { escala *= .8; lento = 0; } } else lento = Math.max(0, lento - 1);
      sujo = false; mexeu = agora; nivel = 0; desenha(pref.mexendo, escala); for (const c of vivas) c.atualiza();
    } else { const teto = ocupada ? Math.min(4, pref.parado) : pref.parado; if (nivel < teto && agora - mexeu > (ocupada ? 700 : 170) && !document.hidden) { nivel = nivel < 4 && teto > 4 ? 4 : teto; desenha(nivel); } } // com um vídeo sendo feito, sobra placa para ele
  } catch (e) { falhou = true; aviso('O desenho parou com um erro:\n\n' + (e.stack ?? e), true); console.error(e); }
}
let vivas = []; const duracao = () => (FILME ? Fi.duracao : S.clipe >= 0 ? M.clipes[S.clipe].duration : 0);
let tl; const lembra = () => { clearTimeout(tl); tl = setTimeout(() => guarda('sessao:' + CHAVE, { pos: cam.position.toArray(), olha: orb.target.toArray(), fov: cam.fov, abertura: S.abertura, t: S.t, livre: S.livre, vertical: pref.vertical, modelo: urlModelo, dono: urlModelo }), 250); }, salva = () => { guarda('pref', pref); guarda('cenario', cen); lembra(); };

// ---------- câmera ----------
function enquadra(b, d = null) { const c = b.getCenter(V()), r = Math.max(.02, b.getSize(V()).length() / 2), a = Math.min(1, W0 / H0), f = 2 * Math.atan(Math.tan(cam.fov / G / 2) * a); d ??= cam.position.clone().sub(orb.target); if (d.lengthSq() < 1e-9) d.set(1, .5, 1); orb.target.copy(c); cam.position.copy(c).addScaledVector(d.normalize(), r / Math.sin(f / 2) * .82); suja(); }
const caixaTudo = () => { const b = new THREE.Box3(); for (const p of itens) if (visivel(p.obj)) b.union(new THREE.Box3().setFromObject(p.obj)); return b.isEmpty() ? new THREE.Box3(V(-1, 0, -1), V(1, 2, 1)) : b; };
const VISTAS = { frente: [0, .12, 1], tras: [0, .12, -1], lado: [1, .12, 0], cima: [.001, 1, 0.01], tres: [.8, .42, .9] }, vista = (n) => { livre(true); enquadra(caixaTudo(), V(...VISTAS[n])); };
function livre(on) { if (S.livre === on || !FILME) return; if (on) { const c = Fi.filme.atualiza(S.t); cam.fov = c.fov; cam.position.set(...c.pos); orb.target.set(...c.olha); } S.livre = on; suja(); lembra(); pinta(); }
function voa(dt) { if (!S.livre || !teclas.size) return; const f = orb.target.clone().sub(cam.position), v = Math.max(.6, f.length()) * dt * (teclas.has('Shift') ? 2 : .7); f.normalize(); const l = V().crossVectors(f, cam.up).normalize(), d = V(); if (teclas.has('w')) d.add(f); if (teclas.has('s')) d.sub(f); if (teclas.has('d')) d.add(l); if (teclas.has('a')) d.sub(l); if (teclas.has('e')) d.y += 1; if (teclas.has('q')) d.y -= 1; if (d.lengthSq()) { d.multiplyScalar(v); cam.position.add(d); orb.target.add(d); } }
const pontoCam = () => ({ pos: cam.position.clone(), olha: orb.target.clone(), fov: cam.fov });
function poeTraj(u) { const { a, b } = S.traj, k = mix(u, suave(u), .5); cam.position.lerpVectors(a.pos, b.pos, k); orb.target.lerpVectors(a.olha, b.olha, k); cam.fov = a.fov; } // mesma curva do ferramentas/novo-projeto
const rel = (v) => { const b = FILME ? V() : V(0, C.chao, 0); return `[${v.clone().sub(b).toArray().map(r2).join(', ')}]`; };
const codigoCam = (a, b) => `{ m: 'nome', p: [${rel(a.pos)}, ${rel(b.pos)}], o: [${rel(a.olha)}, ${rel(b.olha)}], f: ${r2(a.fov)}, ab: ${S.abertura} }, // ${FILME ? 'coordenadas do mundo: se o filme soma "base", desconte' : `medido a partir do chão${baseY() - C.chao ? `; o modelo está ${r2(baseY() - C.chao)} m acima dele` : ''}`}`;

// ---------- mouse ----------
const qd = $('#quadro'); let baixo = null, luzArrasta = null;
qd.addEventListener('pointerdown', (e) => { baixo = [e.clientX, e.clientY]; if (teclas.has('l') && S.luz) { luzArrasta = [e.clientX, e.clientY]; orb.enabled = false; qd.setPointerCapture(e.pointerId); e.stopImmediatePropagation(); if (FILME) S.luzMinha = true; } else if (!S.livre && FILME && e.button !== 1) qd.dataset.solta = 1; }, true);
qd.addEventListener('pointermove', (e) => { if (luzArrasta) { S.luz.solAz = (S.luz.solAz + (e.clientX - luzArrasta[0]) * .4 + 360) % 360; S.luz.solAlt = lim(S.luz.solAlt - (e.clientY - luzArrasta[1]) * .25, 2, 90); luzArrasta = [e.clientX, e.clientY]; suja(); return; } if (qd.dataset.solta && baixo && Math.hypot(e.clientX - baixo[0], e.clientY - baixo[1]) > 5) { delete qd.dataset.solta; livre(true); recado('Câmera livre. "Câmera do filme" volta ao plano.'); } });
qd.addEventListener('pointerup', (e) => { delete qd.dataset.solta; if (luzArrasta) { luzArrasta = null; pinta(); return; } if (!baixo || e.button || Math.hypot(e.clientX - baixo[0], e.clientY - baixo[1]) > 4) return; clica(e); });
qd.addEventListener('dblclick', () => { if (S.sel.length) { livre(true); enquadra(caixaSel()); } });
qd.addEventListener('contextmenu', (e) => e.preventDefault());
const raio = new THREE.Raycaster(), caixaSel = () => { const b = new THREE.Box3(); for (const p of S.sel) b.union(new THREE.Box3().setFromObject(p.obj)); return b.isEmpty() ? caixaTudo() : b; };
function acerta(e) {
  const b = qd.getBoundingClientRect(); raio.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), F.cam); const alvos = []; const anda = (o) => { if (!o.visible) return; if (o.isMesh && !o.isInstancedMesh && !o.geometry.isInstancedBufferGeometry && o.frustumCulled) alvos.push(o); o.children.forEach(anda); }; anda(F.cena);
  return raio.intersectObjects(alvos, false).find((h) => !(S.corte.on && M?.raiz.getObjectById(h.object.id) && plano.distanceToPoint(h.point) < 0));
}
function clica(e) {
  const h = acerta(e); if (S.mede) { if (h) { if (S.mede.p.length > 1) S.mede.p = []; S.mede.p.push(h.point.clone()); suja(); } return; }
  if (!h) { seleciona([]); return; } let o = h.object, p = null; for (let x = o; x && !p; x = x.parent) p = itens.find((i) => i.obj === x); if (!p) { if (!FILME) { seleciona([]); return; } while (!o.name && o.parent && o.parent !== F.cena) o = o.parent; p = { nome: o.name || o.geometry?.type || 'peça', obj: o, tris: 0 }; }
  seleciona(e.ctrlKey || e.metaKey ? (S.sel.includes(p) ? S.sel.filter((x) => x !== p) : [...S.sel, p]) : [p]);
}
function seleciona(l, rola = true) { S.sel = l; if (l.length) aba = FILME ? 'filme' : 'modelo'; suja(); pintaArvore(rola); pinta(); if (l.length && rola) $('#peca-bloco')?.scrollIntoView({ block: 'nearest' }); }

// ---------- árvore de peças ----------
const abertos = new Set(), oculta = (p) => (FILME ? S.ocultos.has(p.obj) : p.oculta), poeOculta = (l, v) => { for (const p of l) if (FILME) { if (v) S.ocultos.add(p.obj); else { S.ocultos.delete(p.obj); p.obj.visible = true; } } else p.oculta = v; suja(); pintaArvore(); };
function pintaArvore(rola) {
  const a = $('#arvore'), alto = a.scrollTop, f = limpa(bPeca.campo.value), gs = new Map(); for (const p of itens) { if (f && !limpa(p.nome).includes(f)) continue; const k = p.nome.split('_')[0]; (gs.get(k) ?? gs.set(k, []).get(k)).push(p); }
  if (rola && S.sel.length === 1) abertos.add(S.sel[0].nome.split('_')[0]);
  const olho = (l, nome) => { const on = l.some((p) => !oculta(p)); return botIcone(on ? 'olho' : 'olhonao', `${on ? 'Esconder' : 'Mostrar'} ${nome}`, () => poeOculta(l, on), { so: true }); }, linha = (l, nome, ex) => el('div', { className: 'lin' + (l.every((p) => S.sel.includes(p)) ? ' sel' : '') + (l.every(oculta) ? ' oculta' : '') }, ex, botao(nome, (e) => seleciona(e.ctrlKey ? [...new Set([...S.sel, ...l])] : l, false), { title: nome }), l.length > 1 ? el('small', {}, l.length) : null, olho(l, nome));
  $('#quantas').textContent = itens.length || '';
  a.replaceChildren(...[...gs].flatMap(([k, l]) => { if (l.length === 1) return [linha(l, l[0].nome, el('span', { className: 'abre' }))]; const ab = !!f || abertos.has(k), x = el('button', { type: 'button', onclick: () => { if (abertos.has(k)) abertos.delete(k); else abertos.add(k); pintaArvore(); }, className: 'abre', 'aria-label': `${ab ? 'Fechar' : 'Abrir'} grupo ${k}`, 'aria-expanded': String(ab) }, icone(ab ? 'baixo' : 'dir')); return [linha(l, k, x), ab ? el('div', { className: 'filhas' }, l.map((p) => linha([p], p.nome))) : null]; }).filter(Boolean));
  if (!itens.length) a.append(dica(FILME ? 'Este filme junta as peças ao carregar. Clique numa delas na cena.' : 'Nenhum modelo aberto.')); else if (!gs.size) a.append(dica('Nenhuma peça com esse nome.'));
  a.scrollTop = alto; if (rola) a.querySelector('.filhas .sel')?.scrollIntoView({ block: 'nearest' });
}
const escreve = (f) => (v) => { digitou = performance.now(); f(v); }, bPeca = busca('Procurar peça', escreve(() => pintaArvore())); $('#acha-peca').append(bPeca); $('#mostra-tudo').onclick = () => { S.ocultos.forEach((o) => { o.visible = true; }); S.ocultos.clear(); for (const p of itens) p.oculta = false; suja(); pintaArvore(); };

// ---------- painel da direita ----------
let aba = FILME ? 'filme' : 'modelo', presets = []; const rad = (o, k, a) => [() => o[k], (v) => { o[k] = v; a?.(v); suja(); }];
const PAINEL = {
  modelo() {
    if (!M) return [bloco(null, dica('Escolha um modelo à esquerda ou arraste um arquivo .glb para cá.'))]; const c = S.corte, L = [];
    if (S.sel.length) L.push(painelPeca());
    L.push(bloco('Movimento', E3.ferramentas ? desliza('Vista explodida', 0, 1, .01, ...rad(S, 'explode')) : null, desliza('Mesa giratória', -90, 90, 1, ...rad(S, 'mesa')), M.clipes.length ? escolhe('Animação', [[-1, 'Parada'], ...M.clipes.map((x, i) => [i, `${x.name || 'animação ' + (i + 1)} (${x.duration.toFixed(1)} s)`])], () => S.clipe, (v) => { pausa(); S.clipe = +v; S.t = 0; pintaTempo(); suja(); }) : dica('Este arquivo não traz animação gravada. Para testar uma peça, clique nela e use "Girar sozinha". Para ver o movimento do vídeo, abra o filme.')));
    if (!E3.ferramentas) L.push(doPro('Vista explodida e corte', 'Separe as peças e corte o modelo ao meio para ver por dentro.')); else L.push(bloco('Corte', marca('Cortar o modelo', () => c.on, (v) => { c.on = v; suja(); pinta(); }), ...(c.on ? [escolhe('Eixo', [['x', 'Lado a lado (X)'], ['y', 'De cima a baixo (Y)'], ['z', 'Frente a trás (Z)']], () => c.eixo, (v) => { c.eixo = v; suja(); }), desliza('Posição', 0, 1, .005, ...rad(c, 'k')), marca('Trocar o lado', ...rad(c, 'vira'))] : [])));
    const n = (x) => Math.round(x).toLocaleString('pt-BR'), t = M.tam; L.push(bloco('Ficha', el('dl', {}, [['Largura (X)', metros(t.x)], ['Altura (Y)', metros(t.y)], ['Comprimento (Z)', metros(t.z)], ['Triângulos', n(M.tris)], ['Peças', n(M.pecas.length)], ['Malhas', n(M.malhas)], ['Materiais', n(M.mats)], ['Texturas', n(M.texs)], ...(M.bytes ? [['Arquivo', (M.bytes / 1048576).toFixed(1).replace('.', ',') + ' MB']] : [])].flatMap(([a, b]) => [el('dt', {}, a), el('dd', {}, b)])))); return L;
  },
  filme() {
    const L = []; if (S.sel.length) { const p = S.sel[0], q = p.obj.getWorldPosition(V()); L.push(el('div', { className: 'bloco', id: 'peca-bloco' }, el('h2', {}, S.sel.length > 1 ? `${S.sel.length} peças` : p.nome), S.sel.length === 1 ? dica(`Posição agora: ${q.toArray().map(r2).join(', ')}`) : null, el('div', { className: 'botoes' }, botao('Aproximar', () => { livre(true); enquadra(caixaSel()); }), botao(S.sel.every(oculta) ? 'Mostrar' : 'Esconder', () => { poeOculta(S.sel, !S.sel.every(oculta)); pinta(); })))); }
    L.push(bloco('Planos', Fi.planos.map(([a, z], i) => { const f = Fi.frases.find((x) => x.inicio >= a - .1 && x.inicio < z) ?? Fi.frases.findLast((x) => x.inicio < z); return el('button', { type: 'button', className: 'item', onclick: () => vai(a + .001), title: f?.frase ?? '' }, el('span', {}, `${i + 1}  ${f?.frase ?? 'Plano'}`), el('small', {}, `${a.toFixed(1).replace('.', ',')} s`)); })));
    L.push(bloco('Som', marca('Ouvir voz e efeitos', () => !pref.mudo, (v) => { pref.mudo = !v; salva(); if (S.tocando) toca(); else if (!v) Fi.som.para(); }), desliza('Volume', 0, 1, .01, () => pref.volume, (v) => { pref.volume = v; Fi.som.poeVolume(v); salva(); }), dica('Mistura aproximada. O equilíbrio exato sai no vídeo pronto.'))); return L;
  },
  luz() {
    const l = S.luz, L = []; if (FILME) L.push(bloco(null, marca('Testar outra luz neste filme', () => S.luzMinha, (v) => { S.luzMinha = v; if (v) { Fi.filme.atualiza(S.t); S.luz = leLuz(F, S.expoFilme); } suja(); pinta(); }), dica('Não altera o arquivo do filme. A mesma luz vale para todos os planos enquanto estiver marcado.'))); if (!l || !S.luzMinha) return L;
    L.push(bloco('Direção', el('div', { className: 'cupulas' }, cupula('Sol', () => ({ az: l.solAz, alt: l.solAlt }), (a, h) => { l.solAz = a; l.solAlt = h; suja(); }, azCam, () => l.solCor), cupula('Contraluz', () => ({ az: l.conAz, alt: l.conAlt }), (a, h) => { l.conAz = a; l.conAlt = h; if (!l.conInt) l.conInt = 1.5; suja(); }, azCam, () => (l.conInt ? l.conCor : '#6b6f73'))), dica('Visto de cima: centro é luz a pino, borda é luz rasante, embaixo é luz vindo da câmera. A seta é a frente do modelo. Atalho: segure L e arraste na cena.')));
    L.push(bloco('Sol', desliza('Força', 0, 12, .1, ...rad(l, 'solInt')), cor('Cor', ...rad(l, 'solCor')), desliza('Altura', 2, 90, 1, ...rad(l, 'solAlt')), desliza('Giro', 0, 360, 1, ...rad(l, 'solAz'))));
    L.push(bloco('Céu e contraluz', desliza('Força do céu', 0, 8, .1, ...rad(l, 'ceuInt')), cor('Cor do céu', ...rad(l, 'ceuCor')), desliza('Contraluz', 0, 8, .1, ...rad(l, 'conInt')), cor('Cor da contraluz', ...rad(l, 'conCor'))));
    L.push(bloco('Imagem', desliza('Exposição', .1, 4, .05, ...rad(l, 'expo')), desliza('Reflexos', 0, 3, .05, ...rad(l, 'amb')), F.cena.fog?.isFogExp2 ? desliza('Neblina', 0, 20, .1, () => l.nevoa * 1000, (v) => { l.nevoa = v / 1000; suja(); }) : null));
    const nome = el('input', { type: 'text', placeholder: 'Nome desta luz', 'aria-label': 'Nome desta luz', maxLength: 40 }); nome.style.flex = '1';
    L.push(bloco('Guardar', el('div', { className: 'botoes' }, nome, botao('Salvar', async () => { const n = nome.value.trim(); if (!n) { nome.focus(); recado('Dê um nome para salvar'); return; } if (await gravaPresets([...presets.filter((p) => p.nome !== n), { nome: n, luz: { ...l }, cenario: FILME ? null : { tipo: cen.tipo, bioma: cen.bioma, hora: cen.hora } }])) { recado(`Luz "${n}" salva`); pinta(); } })), E3.luzes ? dica(`${presets.length} de ${E3.luzes} luzes salvas no Free.`) : null,
      presets.map((p) => el('div', { className: 'lin' }, botao(p.nome, () => usaPreset(p)), botao('Apagar', async () => { if (!confirm(`Apagar a luz "${p.nome}"?`)) return; await gravaPresets(presets.filter((x) => x !== p)); pinta(); }, { className: 'leve' }))),
      el('div', { className: 'botoes' }, botao('Copiar para o filme.js', () => copia(codigoLuz(l, !FILME && !!C.SOL), 'Luz')), botao('Voltar ao original', () => { if (FILME) { S.luzMinha = false; Fi.filme.atualiza(S.t); S.luz = leLuz(F, S.expoFilme); S.luzMinha = true; } else { C.base(); S.luz = leLuz(F, C.expo); } suja(); pinta(); })))); return L;
  },
  cenario() {
    const troca = (k) => [() => cen[k], (v) => { cen[k] = v; salva(); montaCenario(); }], mexe = (k) => [() => cen[k], (v) => { const y0 = M && C ? baseY() : null; cen[k] = v; segue(y0); salva(); suja(); }], nat = cen.tipo === 'relevo' || cen.tipo === 'campo', N = { semiarido: 'Semiárido', deserto: 'Deserto', verde: 'Verde', neve: 'Neve', entardecer: 'Entardecer', dia: 'Dia', nublado: 'Nublado', noite: 'Noite' };
    return [bloco('Lugar', grupo(CENARIOS, ...troca('tipo')), dica({ estudio: 'Fundo liso, bom para julgar forma e material.', relevo: 'Morros: para câmera longe ou no alto.', campo: 'Chão detalhado: para câmera baixa e perto.' }[cen.tipo]), ...(nat ? [escolhe('Bioma', biomas.map((b) => [b, N[b] ?? b]), ...troca('bioma')), escolhe('Horário', horas.map((b) => [b, N[b] ?? b]), ...troca('hora')), marca('Plantas', ...troca('plantas'))] : []), ...(cen.tipo === 'estudio' ? [cor('Fundo', () => cen.fundo, (v) => { cen.fundo = v; salva(); clearTimeout(tc); tc = setTimeout(montaCenario, 250); }), cor('Piso', () => cen.piso, (v) => { cen.piso = v; salva(); clearTimeout(tc); tc = setTimeout(montaCenario, 250); })] : [])),
      bloco('Modelo no lugar', marca('Encostar no chão', ...mexe('encosta')), desliza('Altura (m)', 0, 60, .1, ...mexe('altura')), marca('Pessoa de 1,80 m ao lado', ...mexe('pessoa')))];
  },
  camera() {
    const j = S.traj, L = []; if (FILME) L.push(bloco(null, grupo([[false, 'Câmera do filme'], [true, 'Câmera livre']], () => S.livre, (v) => livre(v)))); if (!S.livre) return [...L, bloco(null, dica('Arraste na cena para soltar a câmera e olhar o plano de outro ângulo.'))];
    L.push(bloco('Vista', el('div', { className: 'botoes' }, [['tres', 'Três quartos'], ['frente', 'Frente'], ['lado', 'Lado'], ['tras', 'Trás'], ['cima', 'Cima']].map(([v, t]) => botao(t, () => vista(v)))), desliza('Lente (graus)', 8, 90, 1, () => cam.fov, (v) => { cam.fov = lim(v, 2, 140); suja(); }), desliza('Desfoque', 0, .1, .002, () => S.abertura, (v) => { S.abertura = v; suja(); lembra(); }), dica('O foco fica no ponto em volta do qual a câmera gira. O desfoque aparece quando a imagem para.')));
    const poe = (k) => { j[k] = pontoCam(); recado(k === 'a' ? 'Início marcado' : 'Fim marcado'); pinta(); }, volta = (k) => { cam.position.copy(j[k].pos); orb.target.copy(j[k].olha); cam.fov = j[k].fov; suja(); };
    if (!E3.ferramentas) L.push(doPro('Movimento de câmera', 'Marque o início e o fim do plano, veja o movimento e copie para o filme.')); else L.push(bloco('Movimento de câmera', dica('Marque onde o plano começa e onde termina, e veja com a mesma suavidade do vídeo.'), el('div', { className: 'botoes' }, botao('Marcar início', () => poe('a')), botao('Marcar fim', () => poe('b')), j.a ? botao('Ir ao início', () => volta('a')) : null, j.b ? botao('Ir ao fim', () => volta('b')) : null), desliza('Duração (s)', .5, 15, .1, () => j.dur, (v) => { j.dur = Math.max(.1, v); }), el('div', { className: 'botoes' }, botao('Ver movimento', () => { j.t = 0; }, { disabled: !j.a || !j.b }), botao('Copiar plano para o filme.js', () => { const a = j.a ?? pontoCam(); copia(codigoCam(a, j.b ?? a), 'Plano'); })))); return L;
  },
};
let tc; function painelPeca() {
  const l = S.sel, p = l[0], d = p.ed, muda = (k) => [() => d[k], (v) => { for (const x of l) x.ed[k] = v; suja(); }], so = l.length === 1, t = p.caixa.getSize(V()), G1 = 1.2 * M.raio;
  return el('div', { className: 'bloco', id: 'peca-bloco' }, el('h2', {}, so ? p.nome : `${l.length} peças`), so ? dica(`${metros(t.x)} × ${metros(t.y)} × ${metros(t.z)} · ${Math.round(p.tris).toLocaleString('pt-BR')} triângulos`) : null,
    el('div', { className: 'botoes' }, botao('Aproximar', () => enquadra(caixaSel())), botao('Só esta', () => { for (const x of M.pecas) x.oculta = !l.includes(x); suja(); pintaArvore(); }, { title: 'Esconde todas as outras' }), botao(l.every(oculta) ? 'Mostrar' : 'Esconder', () => { poeOculta(l, !l.every(oculta)); pinta(); })),
    ...['x', 'y', 'z'].map((e) => desliza('Mover ' + e.toUpperCase(), -r2(G1), r2(G1), .01, ...muda('m' + e))), ...['x', 'y', 'z'].map((e) => desliza('Girar ' + e.toUpperCase(), -180, 180, 1, ...muda('r' + e))), desliza('Girar sozinha', -360, 360, 5, ...muda('giro')), escolhe('No eixo', [['x', 'X'], ['y', 'Y'], ['z', 'Z']], ...muda('eixo')), escolhe('Em volta de', [['auto', 'Automático'], ['origem', 'Origem da peça'], ['centro', 'Centro da peça']], ...muda('pivo')),
    el('div', { className: 'botoes' }, botao('Copiar para o filme.js', () => copia(l.map(codigoPeca).join('\n') + '\n', 'Posição')), botao('Desfazer ajustes', () => { for (const x of l) x.ed = edicaoZero(); suja(); pinta(); })));
}
function codigoPeca(p) { const d = p.ed, n = `M.nos['${p.nome}']`, L = []; const g = d.rx || d.ry || d.rz; if (g) { const c = `new THREE.Vector3(${M.pivo(p).toArray().map((x) => +x.toFixed(4)).join(', ')})`; L.push(`{ const n = ${n}, c = ${c}, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(${[d.rx, d.ry, d.rz].map((x) => +(x / G).toFixed(4)).join(', ')})); n.position.sub(c).applyQuaternion(q).add(c); n.quaternion.premultiply(q); }`); } if (d.mx || d.my || d.mz || !g) L.push(`${n}.position.add(new THREE.Vector3(${[d.mx, d.my, d.mz].map(r2).join(', ')}));`); return L.join('\n'); }
const ABAS = FILME ? [['filme', 'Filme', 'filme'], ['luz', 'Luz', 'sol'], ['camera', 'Câmera', 'camera']] : [['modelo', 'Modelo', 'cubo'], ['luz', 'Luz', 'sol'], ['cenario', 'Cenário', 'lugar'], ['camera', 'Câmera', 'camera']];
function pinta() { const p = $('#painel'), y = p.scrollTop, mesma = p.dataset.aba === aba; $('#abas').replaceChildren(...ABAS.map(([k, t, ic]) => botIcone(ic, t, () => { aba = k; pinta(); }, { role: 'tab', 'aria-selected': String(aba === k) }))); p.replaceChildren(...PAINEL[aba]().filter(Boolean)); p.dataset.aba = aba; p.scrollTop = mesma ? y : 0; vivas = [...p.querySelectorAll('.aj,.cupulas figure')].filter((e) => e.atualiza); pintaBarra(); }
async function gravaPresets(l) { const r = await fetch('/api/luzes', { method: 'POST', body: JSON.stringify(l) }); const j = await r.json().catch(() => ({})); if (!r.ok) { recado(j.erro ?? 'Não consegui salvar'); return false; } presets = j; return true; }
async function usaPreset(p) { if (!FILME && p.cenario && (p.cenario.tipo !== cen.tipo || p.cenario.bioma !== cen.bioma || p.cenario.hora !== cen.hora)) { Object.assign(cen, p.cenario); salva(); await montaCenario(); } S.luz = { ...S.luz, ...p.luz }; S.luzMinha = true; suja(); pinta(); }

// ---------- barra de cima ----------
function pintaBarra() {
  const muda = (k, f) => [() => pref[k], (v) => { pref[k] = v; salva(); f?.(); nivel = 0; suja(); }];
  $('#barra').replaceChildren(...[FILME ? grupo([[false, 'Câmera do filme'], [true, 'Câmera livre']], () => S.livre, (v) => livre(v)) : grupo(VER, ...muda('ver')), botIcone('regua', 'Medir', () => { S.mede = S.mede ? null : { p: [] }; qd.classList.toggle('mede', !!S.mede); suja(); pintaBarra(); if (S.mede) recado('Clique em dois pontos da cena'); }, { 'aria-pressed': String(!!S.mede), className: 'some' }), botIcone('quadro', 'Quadro 9:16', () => { pref.vertical = !pref.vertical; salva(); tamanho(); lembra(); nivel = 0; suja(); pintaBarra(); }, { 'aria-pressed': String(pref.vertical), className: 'some' }), FILME ? marca('Textos', ...muda('textos')) : null, el('span', { className: 'vaza' }),
    escolhe('', [[4, 'Rápido'], [12, 'Bom'], [24, E3.amostras < 24 ? 'Máximo (Pro)' : 'Máximo']], () => pref.parado, (v) => { if (+v > E3.amostras) { recado('A qualidade máxima é do Pro'); pintaBarra(); return; } pref.parado = +v; salva(); nivel = 0; mexeu = 0; }), botIcone('foto', 'Foto', foto, { className: 'some' }), botIcone('ajuda', 'Atalhos', ajuda, { className: 'some' })].filter(Boolean));
  $('#barra select').title = 'Qualidade quando a imagem para';
}
async function foto() { pausa(); aviso('Fazendo a foto...'); await new Promise((r) => setTimeout(r, 60)); const k = pref.vertical ? 1920 / H0 : Math.min(2, 2560 / W0, E3.foto ? E3.foto / Math.min(W0, H0) : 9), a = [W0, H0], sel = S.sel; try { S.sel = []; W0 = Math.round(a[0] * k); H0 = Math.round(a[1] * k); if (pref.vertical) { W0 = E3.foto || 1080; H0 = Math.round(W0 * 16 / 9); } tx.width = W0; tx.height = H0; desenha(E3.amostras); const c = el('canvas', { width: W0, height: H0 }), g = c.getContext('2d'); g.drawImage(F.r.domElement, 0, 0); g.drawImage(tx, 0, 0); if (PL.marca) (await import('/motor/logo.js')).marca(g, W0, H0, Math.min(W0, H0) / 540); const b = await new Promise((r) => c.toBlob(r, 'image/png')); const n = FILME ? `${nomeFilme}-${S.t.toFixed(2)}s` : (M?.nome ?? 'cena'), u = URL.createObjectURL(b); el('a', { href: u, download: `estudio-${n}.png` }).click(); setTimeout(() => URL.revokeObjectURL(u), 9000); recado('Foto salva em Downloads'); } finally { [W0, H0] = a; tx.width = W0; tx.height = H0; S.sel = sel; aviso(null); suja(); } }
function ajuda() { const d = $('#ajuda'); d.replaceChildren(el('h2', {}, 'Atalhos'), el('dl', {}, [['Arrastar', 'Girar a câmera'], ['Botão direito', 'Deslocar a câmera'], ['Roda', 'Aproximar e afastar'], ['W A S D, Q E', 'Voar pela cena (Shift acelera): bom para entrar no modelo'], ['Clique', 'Escolher peça; Ctrl soma peças'], ['Duplo clique', 'Aproximar da peça escolhida'], ['L + arrastar', 'Mover o sol'], ['H', 'Esconder a peça escolhida'], ['F', 'Enquadrar a peça ou o modelo'], ['/ ou Ctrl K', 'Procurar modelo ou filme'], ['Esc', 'Soltar a peça e sair da medida'], ...(FILME ? [['Espaço', 'Tocar e pausar'], ['← →', 'Um quadro; com Shift, um plano'], ['C', 'Trocar entre câmera do filme e livre']] : [])].flatMap(([a, b]) => [el('dt', {}, a), el('dd', {}, b)])), botao('Fechar', () => d.close())); d.showModal(); }

// ---------- linha do tempo ----------
function pintaTempo() {
  const T = $('#tempo'), D = duracao(); T.hidden = !D; if (!D) return; const pl = FILME ? Fi.planos : [], pct = (t) => `${t / D * 100}%`;
  T.replaceChildren(el('div', { className: 'toca' }, FILME ? botIcone('antes', 'Plano anterior', () => pulaPlano(-1), { so: true }) : null, botIcone('toca', 'Tocar', () => (S.tocando ? pausa() : toca()), { id: 'toca', className: 'forte' }), FILME ? botIcone('depois', 'Próximo plano', () => pulaPlano(1), { so: true }) : null, el('output', { id: 'conta' }), el('span', { id: 'fala' }), grupo([[.25, '¼×'], [.5, '½×'], [1, '1×']], () => S.vel, (v) => { S.vel = v; if (S.tocando) toca(); }), marca(FILME ? 'Repetir plano' : 'Repetir', () => S.repete, (v) => { S.repete = v; S.planoRep = planoEm(S.t); })),
    el('div', { id: 'regua', role: 'slider', tabIndex: 0, 'aria-label': 'Tempo', 'aria-valuemin': 0, 'aria-valuemax': r2(D) }, pl.map(([a, z], i) => { const e = el('i', {}, String(i + 1)); e.style.left = pct(a); e.style.width = pct(z - a); return e; }), (FILME ? Fi.sons : []).map(([n, t]) => { const e = el('u', { title: `${n} ${t.toFixed(2)} s` }); e.style.left = pct(t); return e; }), el('b')));
  const r = $('#regua'), v = (e) => { const b = r.getBoundingClientRect(); vai(lim((e.clientX - b.left) / b.width) * D); }; let volta = false; r.onpointerdown = (e) => { volta = S.tocando; if (volta) pausa(); r.setPointerCapture(e.pointerId); v(e); r.onpointermove = v; }; r.onpointerup = r.onpointercancel = () => { r.onpointermove = null; if (volta) toca(); volta = false; }; regua();
}
const planoEm = (t) => (FILME ? Math.max(0, Fi.planos.findIndex(([, z]) => t < z)) : 0);
function regua() { const D = duracao(), r = $('#regua'); if (!r || !D) return; r.querySelector('b').style.left = `${S.t / D * 100}%`; r.setAttribute('aria-valuenow', r2(S.t)); $('#conta').textContent = `${S.t.toFixed(2)} / ${D.toFixed(2)} s`.replaceAll('.', ','); if (FILME) { const p = planoEm(S.t); r.querySelectorAll('i').forEach((e, i) => e.classList.toggle('vivo', i === p)); $('#fala').textContent = Fi.frases.findLast((f) => f.inicio <= S.t + .05)?.frase ?? ''; } }
async function toca() { const D = duracao(); if (!D) return; if (S.t >= D - .05) S.t = 0; if (FILME && !pref.mudo && S.vel === 1) { if (!Fi.som.fx) recado('Carregando o som...'); try { await Fi.som.prepara(); Fi.som.volume = pref.volume; await Fi.som.toca(S.t); } catch (e) { console.warn(e); recado('Sem som: ' + e.message); } } else Fi?.som.para(); S.planoRep = planoEm(S.t); tRel = S.t; S.rel = performance.now(); S.tocando = true; fps = 0; $('#toca').replaceChildren(icone('pausa'), el('span', {}, 'Pausar')); }
function pausa() { if (!S.tocando) return; S.tocando = false; Fi?.som.para(); if ($('#toca')) $('#toca').replaceChildren(icone('toca'), el('span', {}, 'Tocar')); suja(); lembra(); }
function vai(t, segue = false) { S.t = lim(t, 0, Math.max(0, duracao() - 1 / 60)); suja(); regua(); lembra(); if (S.tocando) { S.planoRep = segue ? S.planoRep : planoEm(S.t); tRel = S.t; S.rel = performance.now(); if (FILME && !pref.mudo && S.vel === 1 && Fi.som.fx) Fi.som.toca(S.t); } }
const pulaPlano = (d) => { const i = planoEm(S.t); vai(Fi.planos[lim(i + d, 0, Fi.planos.length - 1)][0] + .001); };

// ---------- teclado ----------
const digita = (e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !/^(range|checkbox)$/.test(e.target.type);
addEventListener('keydown', (e) => {
  if (!$('#ajuda').open && ((e.key === '/' && !digita(e)) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'))) { e.preventDefault(); bLista.campo.focus(); bLista.campo.select(); return; }
  if (digita(e) || $('#ajuda').open || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if ('wasdqel'.includes(k) || k === 'Shift') { teclas.add(k); if (k !== 'l' && k !== 'Shift' && FILME) livre(true); }
  if (k === ' ' && duracao()) { if (e.target.tagName === 'BUTTON') e.target.blur(); e.preventDefault(); if (S.tocando) pausa(); else toca(); }
  if (/^Arrow(Left|Right)$/.test(k) && duracao() && e.target.type !== 'range') { e.preventDefault(); pausa(); const d = k === 'ArrowLeft' ? -1 : 1; if (e.shiftKey && FILME) pulaPlano(d); else vai(S.t + d / 30); }
  if (k === 'c' && FILME) livre(!S.livre); if (k === 'f') { livre(true); enquadra(S.sel.length ? caixaSel() : caixaTudo()); } if (k === 'h' && S.sel.length) { poeOculta(S.sel, !S.sel.every(oculta)); pinta(); } if (k === 'Escape') { S.mede = null; qd.classList.remove('mede'); seleciona([]); }
});
addEventListener('keyup', (e) => teclas.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)); addEventListener('blur', () => teclas.clear()); document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(); else suja(); });

// ---------- abrir ----------
let fila = Promise.resolve(); const emFila = (f) => (fila = fila.then(f, f)); // cenário e modelo nunca carregam ao mesmo tempo
const quadroLivre = () => new Promise((r) => setTimeout(r, 40));
const segue = (y0) => { if (y0 === null || !M) return; const d = baseY() - y0; cam.position.y += d; orb.target.y += d; }; // chão mais alto ou mais baixo: a câmera vai junto
function montaCenario() { return emFila(async () => { aviso('Montando o cenário...'); await quadroLivre(); pronto = false; const tinha = C, y0 = C && M ? baseY() : null; try { const nova = await (tinha?.desmonta(), cenario(F, padrao, cen, M?.raio ?? 4)); C = nova; C.feito = M?.raio ?? 4; C.base(); S.luz = leLuz(F, C.expo); segue(y0); aviso(null); } catch (e) { if (cen.tipo === 'estudio') { aviso('O cenário não abriu:\n\n' + e.message, true); return; } recado('Esse cenário não abriu: ' + e.message); cen.tipo = 'estudio'; salva(); C = await cenario(F, padrao, cen, M?.raio ?? 4); C.feito = M?.raio ?? 4; S.luz = leLuz(F, C.expo); segue(y0); aviso(null); } pronto = true; nivel = 0; escala = 1; suja(); pinta(); }); }
async function abreModelo(m, { mesma = false } = {}) {
  await emFila(async () => { aviso(`Abrindo ${m.nome}...`); await quadroLivre(); let N; try { N = await carrega(F, m.url); } catch (e) { aviso(`Não consegui abrir ${m.nome}.\n\n${e.message}`, true); return; }
    const velho = mesma && M ? new Map(M.pecas.map((p) => [p.nome, p])) : null; pausa(); M?.descarta(); M = N; M.nome = m.nome; M.bytes = m.bytes; M.ver = 'final'; if (velho) for (const p of M.pecas) { const v = velho.get(p.nome); if (v) { p.ed = v.ed; p.oculta = v.oculta; } } else { S.explode = 0; S.corte.on = false; S.mesaAng = 0; S.mesa = 0; } S.clipe = -1; S.t = 0; S.sel = []; S.mede = null; qd.classList.remove('mede'); F.cena.add(M.raiz); itens = M.pecas; urlModelo = m.url; aviso(null); escala = 1; });
  if (!M || urlModelo !== m.url) return; if (!C || (M.raio > C.feito * 1.6 || (cen.tipo === 'estudio' && M.raio < C.feito / 4))) await montaCenario();
  if (!mesma) { const s = le('sessao:modelo', {}); if (s.pos && s.dono === m.url && !abriu) { cam.position.set(...s.pos); orb.target.set(...s.olha); } else { M.raiz.position.set(0, baseY(), 0); M.raiz.updateMatrixWorld(true); M.pose(0, 0, null); tamanho(); enquadra(caixaTudo(), V(...VISTAS.tres)); } if (!m.url.startsWith('blob:')) history.replaceState(null, '', '?modelo=' + encodeURIComponent(m.url)); }
  abriu = true; pronto = true; suja(); pintaTempo(); pintaArvore(); pinta(); pintaBiblio();
}
let abriu = false, L0 = { modelos: [], filmes: [] }, lado = FILME ? 'filmes' : 'modelos'; const bLista = busca('Procurar modelo', escreve(() => pintaBiblio(false))); bLista.append(el('kbd', {}, '/'));
const qual = grupo([['modelos', 'Modelos', '', 'cubo'], ['filmes', 'Filmes', '', 'filme']], () => lado, (v) => { lado = v; bLista.campo.placeholder = v === 'filmes' ? 'Procurar filme' : 'Procurar modelo'; pintaBiblio(); }); if (FILME) bLista.campo.placeholder = 'Procurar filme'; $('#acha').append(qual, bLista);
function pintaBiblio(rola = true) {
  const mb = (b) => (b / 1048576).toFixed(1).replace('.', ',') + ' MB', i = (txt, ex, on, f, title) => el('button', { type: 'button', className: 'item', 'aria-current': String(on), onclick: f, title: title ?? txt }, icone(lado === 'filmes' ? 'filme' : 'cubo'), el('span', {}, txt), el('small', {}, ex)), f = limpa(bLista.campo.value), L = L0[lado].filter((x) => !f || limpa(x.nome + ' ' + (x.projeto ?? '')).includes(f));
  $('#biblio').replaceChildren(...(!L.length ? [dica(f ? 'Nada com esse nome.' : lado === 'filmes' ? 'Nenhum filme ainda.' : 'Nenhum modelo em modelos/. Arraste um .glb para a cena.')] : lado === 'modelos' ? L.map((m) => i(m.nome, m.projeto ?? mb(m.bytes), m.url === urlModelo, () => (FILME ? (location.search = '?modelo=' + encodeURIComponent(m.url)) : abreModelo(m)))) : L.map((f) => i(f.nome, f.voz ? '' : 'sem voz', f.nome === nomeFilme, () => { location.search = '?filme=' + encodeURIComponent(f.nome); })))); if (rola) $('#biblio [aria-current=true]')?.scrollIntoView({ block: 'nearest' });
}
addEventListener('dragover', (e) => { e.preventDefault(); $('#palco').classList.add('solta'); }); addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('#palco').classList.remove('solta'); });
addEventListener('drop', (e) => { e.preventDefault(); $('#palco').classList.remove('solta'); const f = [...e.dataTransfer.files].find((x) => /\.glb$/i.test(x.name)); if (!f) { recado('Solte um arquivo .glb'); return; } if (FILME) { recado('Abra um modelo antes de soltar um arquivo'); return; } abreModelo({ nome: f.name.replace(/\.glb$/i, ''), url: URL.createObjectURL(f), bytes: f.size }); });

performance.setResourceTimingBufferSize(3000); const usou = (f) => performance.getEntriesByType('resource').some((e) => decodeURIComponent(new URL(e.name).pathname) === '/' + f); // só interessa arquivo que esta página carregou
function escuta() { // arquivo mudou no disco: recarrega sozinho, no mesmo lugar
  const s = new EventSource('/api/mudancas'); let caiu = false; s.onerror = () => { if (!caiu && s.readyState !== 2) { caiu = true; recado('O estúdio foi fechado. Abra o ABRIR-ESTUDIO.bat de novo.'); } }; s.onopen = () => { if (caiu) location.reload(); };
  s.onmessage = async ({ data }) => { const f = JSON.parse(data), glb = /\.glb$/.test(f); if ((FILME && f.startsWith(`projetos/${nomeFilme}/`)) || (usou(f) && (FILME || !glb))) { clearTimeout(tl); guarda('sessao:' + CHAVE, { ...le('sessao:' + CHAVE, {}), pos: cam.position.toArray(), olha: orb.target.toArray(), fov: cam.fov, abertura: S.abertura, t: S.t, livre: S.livre, vertical: pref.vertical, dono: urlModelo }); location.reload(); return; }
    if (glb || f.endsWith('filme.js')) { L0 = await (await fetch('/api/lista')).json(); pintaBiblio(); const m = L0.modelos.find((x) => x.url === '/' + f); if (m && m.url === urlModelo) { await abreModelo(m, { mesma: true }); recado(`${m.nome} mudou no disco e foi recarregado`); } } };
}

async function comeca() {
  tamanho(); pintaBarra(); escuta(); [L0, presets] = await Promise.all([fetch('/api/lista').then((r) => r.json()), fetch('/api/luzes').then((r) => r.json()).catch(() => [])]); requestAnimationFrame(tick);
  if (FILME) {
    pintaBiblio(); $('#abas').replaceChildren(); aviso(`Abrindo o filme ${nomeFilme}...`); await quadroLivre();
    try { Fi = await abreFilme(F, nomeFilme); } catch (e) { aviso(`O filme ${nomeFilme} não abriu.\n\n${e.message}\n\nQuando o arquivo for corrigido, esta página tenta de novo sozinha.`, true); console.error(e); return; }
    const vistos = new Set(); F.cena.traverse((o) => { if (o.userData.p && !vistos.has(o)) { vistos.add(o); itens.push({ nome: o.name || 'peça', obj: o }); } }); S.t = Math.min(S.t, Math.max(0, Fi.duracao - .05)); S.luz = leLuz(F, S.expoFilme); aviso(null); pronto = true; pintaTempo(); pintaArvore(); pinta(); suja(); return;
  }
  F.cena.add(pessoa); const quer = Q.get('modelo') ?? sess.dono, m = L0.modelos.find((x) => x.url === quer) ?? L0.modelos[0]; if (!m) { await montaCenario(); aviso('Nenhum .glb em modelos/. Arraste um arquivo para cá.'); return; } await abreModelo(m);
}
acompanha((D, roda) => { ocupada = roda; if (D.pro !== undefined && D.pro !== PL.pro) location.reload(); });
window.estudio = { S, F, cam, orb, pref, get M() { return M; }, get C() { return C; }, get Fi() { return Fi; }, vai, vista, suja, get ms() { return ms; } }; // para o agente inspecionar pelo console
comeca().catch((e) => { aviso('O estúdio não abriu:\n\n' + (e.stack ?? e), true); console.error(e); });
