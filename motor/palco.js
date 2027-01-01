// Página que roda dentro do Chrome: separa o filme em planos, descobre quais mudaram, desenha e entrega ao servidor.
import { Reelumen } from 'reelumen';
import { Resumo, cena, espiao } from '/motor/digital.js';
const q = new URLSearchParams(location.search), num = (k, d) => Number(q.get(k) ?? d);
const envia = (u, b) => fetch(u, { method: 'POST', body: b });
window.onerror = (m, a, l) => envia('/erro', `${m} (${a}:${l})`); window.onunhandledrejection = (e) => envia('/erro', String(e.reason?.stack || e.reason));
const ce = console.error; console.error = (...a) => { envia('/aviso', a.join(' ').slice(0, 1500)); ce(...a); };
const W = num('w', 540), H = num('h', 960), fps = num('fps', 30), AUTO = q.get('n') === 'auto', N0 = AUTO ? 8 : num('n', 8);
// configurações do site (ferramentas/canal/config.mjs): só chega aqui o que foge do padrão
const cfg = JSON.parse(q.get('cfg') ?? '{}'), kr = (cfg.resolucao ?? 100) / 100, sem = (k) => cfg[k] === false;
globalThis.REELUMEN_COR = q.get('cor') || '#ffc23d'; // cor de destaque do canal: legenda e rótulos
const reelumen = new Reelumen({ largura: Math.round(W * kr), altura: Math.round(H * kr), fps, amostras: N0 });
if (cfg.sombras) for (const l of [reelumen.sol, reelumen.ceu, reelumen.contra]) l.shadow.mapSize.multiplyScalar(cfg.sombras === 'leve' ? .5 : 4 / 3);
if (sem('sombraCeu')) reelumen.ceu.castShadow = false;
if (sem('borrao')) reelumen.fps = 1e9; // todas as amostras no mesmo instante
if (sem('brilho')) reelumen.mFim.uniforms.br.value = 0; if (sem('vinheta')) reelumen.mFim.uniforms.vin.value = 0; if (sem('granulado')) reelumen.mFim.fragmentShader = reelumen.mFim.fragmentShader.replace('*.018', '*.0');
const pasta = `/projetos/${q.get('projeto')}`, { criar } = await import(`${pasta}/filme.js`);
const json = (n) => fetch(`${pasta}/${n}.json`).then((r) => (r.ok ? r.json() : [])).catch(() => []);
let [palavras, frases] = await Promise.all([json('palavras'), json('frases')]);
let filme = await criar(reelumen, pasta), extra = null; if (q.get('extra')) { extra = await (await import('/motor/final.js')).default(reelumen, { filme, palavras, frases, projeto: q.get('projeto'), dados: JSON.parse(q.get('extra')) }); ({ filme, palavras, frases } = extra); } // extensão local, opcional
const fins = frases.map((f) => f.inicio), curtas = frases.filter((f) => f.frase.length <= 21), curta = (x) => curtas.some((f) => x >= f.inicio - .05 && x < f.fim);
if (cfg.plantas !== undefined) reelumen.cena.traverse((o) => { if (o.isInstancedMesh && o.material.vertexColors) o.count = Math.floor(o.count * cfg.plantas / 100); });
if (sem('foco')) { const f = filme.atualiza; filme.atualiza = (t) => ({ ...f.call(filme, t), abertura: 0 }); }
const tela = document.getElementById('c'); tela.width = W; tela.height = H; const g = tela.getContext('2d'), E = Math.min(W, H) / 540;

// legenda: blocos de até 3 palavras, quebrando em pontuação; a palavra falada acende
const blocos = []; for (const p of palavras) { const b = blocos.at(-1), x = p.palavra; if (!b || fins.some((f) => f > b.p[0].inicio + .05 && p.inicio > f - .05) || b.fim || b.p.length >= (curta(b.p[0].inicio) ? 4 : 3) || (b.p.map((k) => k.palavra).join(' ') + x).length > 21) blocos.push({ p: [p] }); else b.p.push(p); if (/[.,:;?!]$/.test(x)) blocos.at(-1).fim = true; }
blocos.forEach((b, i) => { b.a = b.p[0].inicio; b.z = Math.min(b.p.at(-1).fim + .25, blocos[i + 1]?.p[0].inicio ?? 1e9); if (i === blocos.length - 1) b.z = filme.duracao; }); if (extra) { const b = blocos.findLast((k) => k.a < extra.corte - .05); if (b) b.z = extra.corte; }
function legenda(g, t) {
  const b = blocos.find((k) => t >= k.a && t < k.z); if (!b) return; let tam = 37 * E; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  const ps = b.p.map((k) => k.palavra.replace(/[.,:;]$/, '').toUpperCase()); const F = () => { g.font = `800 ${tam}px "Segoe UI", Arial`; return ps.map((x) => g.measureText(x).width); };
  let l = F(); const esp = () => tam * .28, tot = () => l.reduce((a, c) => a + c, 0) + esp() * (ps.length - 1); while (tot() > W * .86) { tam *= .95; l = F(); }
  const k = Math.min(1, (t - b.a) / .1), y = H * .775 + (1 - k) * 8 * E; let x = (W - tot()) / 2; g.globalAlpha = k; g.textAlign = 'left';
  ps.forEach((s, i) => { const viva = t >= b.p[i].inicio && t < (b.p[i + 1]?.inicio ?? b.z); g.strokeStyle = 'rgba(4,6,8,.85)'; g.lineWidth = tam * .2; g.strokeText(s, x, y); g.fillStyle = viva ? REELUMEN_COR : '#f7f5ef'; g.fillText(s, x, y); x += l[i] + esp(); }); g.globalAlpha = 1;
}
const MARCA = q.has('marca') ? (await import('/motor/logo.js')).marca : null; // plano Free: "by REELUMEN" pequeno, no canto direito de baixo
const textos = (g, t, c) => { if (!sem('rotulos')) filme.grafismo?.(g, t, { W, H, E, cam: reelumen.cam, c }); if (!sem('legenda')) legenda(g, t); if (MARCA && (q.get('marca') === 'todo' || (extra && t >= extra.corte))) MARCA(g, W, H, E); };
function quadro(t, n) { filme.antes?.(t); const c = reelumen.quadro(filme, t, n); g.imageSmoothingQuality = 'high'; g.drawImage(reelumen.r.domElement, 0, 0, W, H); textos(g, t, c); }

// entrega: dois workers e até 5 quadros a caminho; o servidor põe em ordem pelo número
let fila = 0, falha = null, acorda = () => {}, vez = 0; const ws = [0, 1].map(() => { const w = new Worker('/motor/grava.js'); w.onmessage = ({ data }) => { fila--; falha ??= data; acorda(); }; return w; });
const espera = async (max) => { while (fila > max) await new Promise((r) => { acorda = r; }); if (falha) throw new Error(falha); };
async function entrega(url) { const img = await createImageBitmap(tela); fila++; ws[vez++ % 2].postMessage({ img, url }, [img]); await espera(4); }

// quantas amostras o plano precisa: compara com 24 em miniatura; sombra fantasma e borrão picotado aparecem ali. Medido: externas dão até 10 com 6 a 8; interiores passam de 20
const mini = document.createElement('canvas'); mini.width = Math.round(W / 10 / E); mini.height = Math.round(H / 10 / E); const gm = mini.getContext('2d', { willReadFrequently: true });
const amostra = (t, n) => { reelumen.quadro(filme, t, n); gm.imageSmoothingQuality = 'high'; gm.drawImage(reelumen.r.domElement, 0, 0, mini.width, mini.height); return gm.getImageData(0, 0, mini.width, mini.height).data; };
const diferenca = (a, b) => { const e = []; for (let i = 0; i < a.length; i += 4) e.push((Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3); e.sort((x, y) => x - y); return e[Math.floor(e.length * .985)]; };
function escolhe(s) { let n = 6; const d = (s.i1 - s.i0) / fps, nota = []; for (const u of [.2, .75]) { if (n >= 16) break; const t = s.i0 / fps + d * u, ref = amostra(t, 24); for (;;) { const e = diferenca(ref, amostra(t, n)); nota.push(`${n}:${e.toFixed(1)}`); if (e <= num('tolera', 10) || n >= 16) break; n = n === 6 ? 8 : n === 8 ? 12 : 16; } } s.nota = nota.join(' '); return n; }

const gl = reelumen.r.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'), gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?', base = { gpu, eventos: filme.sons, duracao: filme.duracao, ...(extra && { corte: extra.corte, falas: extra.falas, resumo: extra.resumo }) };
// planos do filme: cada atualiza(t) devolve fimPlano
const P = []; for (let t = 0; t < filme.duracao - 1e-6 && P.length < 400;) { const z = Math.min(filme.atualiza(t).fimPlano ?? Infinity, filme.duracao); P.push([t, z]); t = Math.max(z, t) + 2e-4; }
if (q.get('mede')) { // ferramentas/video/mede.mjs. O tempo de um quadro é o maior entre a placa e o compressor, então mede os dois em separado: juntos, a medida balança 25%
  const de = num('de', 0), R = {}, plantas = [], px = new Uint8Array(4); reelumen.cena.traverse((o) => { if (o.isInstancedMesh && o.material.vertexColors) plantas.push([o, o.count]); });
  const poe = (c) => { reelumen.ceu.castShadow = c.sombraCeu !== false; for (const [o, n] of plantas) o.count = Math.floor(n * (c.plantas ?? 100) / 100); };
  for (let v = 0; v < 2; v++) for (const [nome, c] of JSON.parse(q.get('mede'))) { // placa: cada quadro cronometrado até ela terminar
    poe(c); const um = (t) => { quadro(t, c.amostras ?? 8); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; um(de);
    for (let k = 1; k <= 5; k++) { const t0 = performance.now(); um(de + k / fps); (R[nome] ??= []).push((performance.now() - t0) / 1e3); await new Promise((r) => setTimeout(r)); }
  }
  if (q.get('piso')) { poe({}); let i = 0; const anda = async (m) => { const t0 = performance.now(); for (let k = 0; k < m; k++, i++) { quadro(de + (i % 45) / fps, 1); await entrega(`/nada?i=${i}`); } return (performance.now() - t0) / 1e3 / m; }; await anda(50); R[q.get('piso')] = []; for (let v = 0; v < 5; v++) R[q.get('piso')].push(await anda(16)); await espera(0); } // compressor: desenho leve, fila cheia
  await envia('/medida', JSON.stringify(R));
} else if (q.get('ts')) { // fotos soltas; "planos" = uma no meio de cada plano
  const ts = q.get('ts') === 'planos' ? P.map(([a, z]) => +(a + (z - a) * .55).toFixed(2)) : q.get('ts').split(',').map(Number); await envia('/inicio', JSON.stringify({ ...base, total: ts.length }));
  for (const t of ts) { quadro(t, N0); await entrega(`/foto?t=${t}`); }
} else {
  const i0 = Math.round(num('de', 0) * fps), i1 = Math.round(num('ate', filme.duracao) * fps), sg = [], ouve = espiao(document.createElement('canvas').getContext('2d'), tela); let z = -1, t0 = performance.now();
  for (let i = i0; i < i1; i++) { const t = i / fps; filme.antes?.(t); const c = filme.atualiza(t), fim = c.fimPlano ?? 0; if (!sg.length || fim !== z) { sg.push({ i0: i, R: new Resumo() }); z = fim; } const s = sg.at(-1); s.i1 = i + 1; reelumen.lente(c); cena(s.R.n(t), reelumen, c); ouve.R = s.R; textos(ouve.g, t, c); }
  const lista = sg.map((s) => ({ i0: s.i0, i1: s.i1, digital: s.R.fim })); const feitos = await (await envia('/inicio', JSON.stringify({ ...base, planos: lista, leitura: performance.now() - t0 }))).json();
  for (const [k, s] of lista.entries()) { if (feitos[k] || await (await envia('/vez', String(k))).text()) continue; const n = AUTO ? escolhe(s) : N0; await envia('/plano', JSON.stringify({ k, n, nota: s.nota })); for (let i = s.i0; i < s.i1; i++) { quadro(i / fps, n); await entrega(`/quadro?k=${k}&i=${i}`); } }
}
await espera(0); await envia('/fim', '');
