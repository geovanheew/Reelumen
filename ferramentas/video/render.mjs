// Desenha o filme no Chrome e monta o vídeo SEM som. Normalmente chamado por reelumen.mjs.
//   node ferramentas/video/render.mjs <projeto> --ts planos|1,2.5,8      fotos em trabalho/quadros
//   node ferramentas/video/render.mjs <projeto> ... --lista ordem.json   não desenha: lista os planos e os arquivos do filme, para o Colab (ferramentas/colab/nuvem.py)
//   node ferramentas/video/render.mjs <projeto> [--escala 1|2] [--n auto|4..32] [--de S --ate S] [--tudo] [--rapido]
// Cada plano vira um arquivo em trabalho/partes-<larg>x<alt>/. Plano que não mudou não é refeito.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process'; import { createHash } from 'node:crypto'; import { once } from 'node:events'; import { fileURLToPath } from 'node:url'; import { Andamento } from '../site/andamento.mjs'; import { config, visuais, limpa, EXTRA } from '../canal/config.mjs'; import { cor } from '../canal/canal.mjs'; import { plano, cabe } from '../canal/licenca.mjs'; import { navegador3d, podeEntregar } from '../site/navegador.mjs';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), A = process.argv.slice(2), tem = (k) => A.includes('--' + k), v = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : A[i + 1]; };
const projeto = A[0], proj = path.join(raiz, 'projetos', projeto ?? ''); if (!projeto || !fs.existsSync(path.join(proj, 'filme.js'))) { console.error(`Projeto sem filme.js: projetos/${projeto ?? '?'}`); process.exit(2); }
const esc = Number(v('escala', 1)), W = Number(v('larg', 540 * esc)), H = Number(v('alt', 960 * esc)), fps = Number(v('fps', 30)), ts = v('ts'), rapido = tem('rapido');
const conf = { ...config(raiz, projeto), ...limpa(JSON.parse(v('cfg', '{}'))) }, vis = visuais(conf), n = String(cabe(plano(), v('n', conf.amostras))); // --cfg '{"sombras":"leve"}' vence os arquivos (usado por mede.mjs)
const trab = path.join(proj, 'trabalho'), dirQ = path.join(trab, v('pasta', 'quadros')), lista = v('lista'), dirP = path.join(trab, `partes-${W}x${H}${rapido ? '-rapido' : ''}${lista ? '-colab' : ''}`), trecho = v('de') || v('ate'), saida = path.resolve(v('saida', path.join(trab, `mudo-${W}x${H}${rapido ? '-rapido' : ''}${trecho ? '-trecho' : ''}.mp4`)));
const extra = tem('mede') || v('mede') ? null : EXTRA?.parametros(raiz, projeto, conf); // extensão local, opcional
const PL = plano(); if (!ts && Math.min(W, H) > PL.resolucao) { console.error(`O plano ${PL.nome} desenha até ${PL.resolucao}p.`); process.exit(2); }
const chrome = navegador3d();
if (!chrome) { console.error('Nenhum Chrome/Edge/Brave encontrado (defina CHROME_PATH).'); process.exit(2); }
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary' };
const cod = rapido ? ['-preset', 'veryfast', '-crf', '21'] : conf.compressao === 'rapida' ? ['-preset', 'veryfast', '-crf', '17'] : ['-preset', 'medium', '-crf', '17'], CODEC = ['-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', ...cod, '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
const entregues = new Set(), usados = new Map(); // arquivo -> resumo: motor e modelos entram na digital de todos os planos; filme.js e falas não (a página já lê o efeito deles)
let nav, perfil, planos = [], ff = null, kff = -1, feitos = 0, falta = 0, t0 = Date.now(), visto = Date.now(), acabou = false, fotos = 0, digitalNoCache = [], P = null;
fs.mkdirSync(ts ? dirQ : dirP, { recursive: true });
// página Produção: quadros por plano e o último quadro desenhado. Só anota quando quem chamou foi o reelumen.mjs
const anda = process.env.REELUMEN_ANDAMENTO ? new Andamento(raiz, projeto) : null, quadroVivo = path.join(trab, 'ultimo.jpg'); let D = null, tVivo = 0;
const anota = (agora) => { if (!anda || !D) return; const s = (Date.now() - t0) / 1000; D.feitos = ts ? fotos : feitos; D.porSegundo = s > 0 ? D.feitos / s : 0; D.resta = D.feitos ? (D.falta - D.feitos) * s / D.feitos : null; anda.desenho({ desenho: D }, agora); };
const mostraQuadro = (b) => { if (!anda || Date.now() - tVivo < 1500) return; tVivo = Date.now(); fs.writeFile(quadroVivo + '.tmp', b, (e) => { if (!e) fs.rename(quadroVivo + '.tmp', quadroVivo, () => {}); }); };
const fim = (c) => { if (acabou) return; acabou = true; clearInterval(vigia); nav?.kill(); ff?.kill(); srv.close(); setTimeout(() => { try { fs.rmSync(perfil, { recursive: true, force: true }); } catch {} process.exit(c); }, 400); };
const vigia = setInterval(() => { if (Date.now() - visto > 120e3) { console.error('TRAVOU: 2 minutos sem resposta. Rode de novo; os planos prontos são aproveitados.'); fim(3); } }, 5000);
const corpo = (q) => new Promise((r) => { const b = []; q.on('data', (x) => b.push(x)); q.on('end', () => r(Buffer.concat(b))); });
const roda = async (a) => { const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...a], { windowsHide: true, stdio: ['ignore', 'inherit', 'inherit'] }); const [c] = await once(p, 'close'); if (c) throw new Error('ffmpeg falhou'); };
const nomeParte = (k) => path.join(dirP, `${digitalNoCache[k]}.mp4`);
async function fechaParte() { if (!ff) return; const p = ff, k = kff; ff = null; p.stdin.end(); if (p.exitCode === null) await once(p, 'close'); if (p.exitCode) throw new Error('ffmpeg falhou no plano ' + (k + 1)); await troca(nomeParte(k) + '.tmp', nomeParte(k)); if (D?.planos[k]) { D.planos[k].fim = Date.now(); anota(true); } }
async function troca(a, b) { for (let i = 0; ; i++) try { return fs.renameSync(a, b); } catch (e) { if (i > 40 || !/EBUSY|EPERM|EACCES/.test(e.code)) throw e; await new Promise((r) => setTimeout(r, 250)); } } // antivírus segura o arquivo recém-criado por um instante
async function quadro(k, b) {
  if (k !== kff) { await fechaParte(); kff = k; ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', ...CODEC, '-f', 'mp4', nomeParte(k) + '.tmp'], { windowsHide: true, stdio: ['pipe', 'inherit', 'inherit'] }); ff.stdin.on('error', () => {}); }
  await new Promise((ok, ruim) => ff.stdin.write(b, (e) => (e ? ruim(new Error('ffmpeg parou: ' + e.message)) : ok()))); feitos++; mostraQuadro(b); if (D) { D.planos[k].feitos++; D.plano = k; anota(feitos === falta); }
  if (feitos % 150 === 0 || feitos === falta) { const s = (Date.now() - t0) / 1000; console.log(`  ${feitos}/${falta} quadros | ${(feitos / s).toFixed(1)} por segundo | falta ${Math.round((falta - feitos) * s / feitos)} s`); }
}
// Os quadros chegam de dois workers e podem trocar de lugar no caminho: aqui eles voltam para a ordem antes do ffmpeg.
const chegou = new Map(); let ordem = [], escrita = Promise.resolve(), escrevendo = false, defeito = null;
async function recebe(k, i, b) {
  if (defeito) throw defeito; chegou.set(i, [k, b]); if (!escrevendo) { escrevendo = true; escrita = (async () => { while (ordem.length && chegou.has(ordem[0])) { const x = ordem.shift(), [kk, bb] = chegou.get(x); chegou.delete(x); await quadro(kk, bb); } })().catch((e) => { defeito = e; }).finally(() => { escrevendo = false; }); }
  while (chegou.size > 24 && !defeito) await new Promise((r) => setTimeout(r, 5)); if (defeito) throw defeito;
}
async function monta() {
  while (ordem.length && !defeito && (escrevendo || chegou.has(ordem[0]))) { await escrita; if (ordem.length && chegou.has(ordem[0]) && !escrevendo) { const [k, b] = chegou.get(ordem[0]); await recebe(k, ordem[0], b); } } if (defeito) throw defeito; if (ordem.length) throw new Error(`faltou o quadro ${ordem[0]}`);
  await fechaParte(); const l = path.join(dirP, 'lista.txt'); fs.writeFileSync(l, planos.map((_, k) => `file '${nomeParte(k).replaceAll('\\', '/')}'\n`).join('')); await roda(['-f', 'concat', '-safe', '0', '-i', l, '-c', 'copy', '-movflags', '+faststart', saida]);
  if (!trecho) for (const f of fs.readdirSync(dirP)) if (/\.(mp4|tmp)$/.test(f) && !digitalNoCache.includes(f.split('.')[0])) fs.rmSync(path.join(dirP, f)); // versões antigas dos planos
  console.log(`OK ${path.relative(raiz, saida)} em ${Math.round((Date.now() - t0) / 1000)} s`);
}
const rotas = {
  '/erro': (b) => { if (acabou) return; anda?.muda((o) => { o.erro = b.toString().slice(0, 600); }); console.error('ERRO', b.toString()); fim(1); },
  '/aviso': (b) => { if (!acabou) console.error('aviso', b.toString()); },
  '/inicio': (b) => { const j = JSON.parse(b); t0 = Date.now(); if (j.resumo) console.log(j.resumo); if (ts) { D = { W, H, fotos: true, falta: j.total, total: j.total, planos: [] }; anota(true); console.log(`${W}x${H} | ${j.total} fotos`); return; }
    if (PL.segundos && !rapido && (j.corte ?? j.duracao) > PL.segundos + .5) { const m = `Este vídeo tem ${(j.corte ?? j.duracao).toFixed(0)} s. O plano ${PL.nome} vai até ${PL.segundos} s: encurte a narração ou ative o Pro.`; anda?.muda((o) => { o.erro = m; }); console.error(m); fim(2); return '[]'; }
    if (!trecho) fs.writeFileSync(path.join(trab, 'sons.json'), JSON.stringify({ duracao: j.duracao, eventos: j.eventos, falas: j.falas }));
    const comum = createHash('sha1').update(JSON.stringify([W, H, fps, n, cod, lista ? 'colab' : j.gpu, [...usados].sort(), ...(Object.keys(vis).length ? [vis] : [])])).digest('hex'); planos = j.planos; digitalNoCache = planos.map((p) => createHash('sha1').update(comum + p.digital + p.i0 + '-' + p.i1).digest('hex').slice(0, 16));
    const r = planos.map((_, k) => !tem('tudo') && conf.reaproveitar && fs.existsSync(nomeParte(k))); falta = planos.reduce((s, p, k) => s + (r[k] ? 0 : p.i1 - p.i0), 0); if (lista) { fs.writeFileSync(lista, JSON.stringify({ W, H, fps, codec: CODEC, url: P.toString(), planos: planos.map((p, k) => ({ i0: p.i0, i1: p.i1, digital: digitalNoCache[k], pronto: r[k] })), arquivos: [...entregues].sort(), partes: dirP, saida, trecho: !!trecho })); fim(0); return '[]'; }
    ordem = planos.flatMap((p, k) => (r[k] ? [] : Array.from({ length: p.i1 - p.i0 }, (_, x) => p.i0 + x))); const prontos = r.filter(Boolean).length; D = { W, H, fps, falta, total: planos.reduce((s, p) => s + p.i1 - p.i0, 0), plano: r.indexOf(false), planos: planos.map((p, k) => ({ i0: p.i0, i1: p.i1, feitos: 0, igual: r[k] })) }; anota(true); console.log(`${W}x${H} | ${planos.length} planos${prontos ? `, ${prontos} sem mudança` : ''} | ${falta} quadros a desenhar (${(j.leitura / 1000).toFixed(0)} s de leitura)`); return JSON.stringify(r); },
  '/plano': (b) => { const { k, n: a, nota } = JSON.parse(b), p = planos[k]; if (D) { D.planos[k].n = a; D.plano = k; anota(true); } if (n === 'auto') console.log(`  plano ${k + 1} (${(p.i0 / fps).toFixed(1)}–${(p.i1 / fps).toFixed(1)} s): ${a} amostras  [${nota}]`); },
  '/quadro': (b, q) => recebe(+q.get('k'), +q.get('i'), b),
  '/foto': (b, q) => { fs.writeFileSync(path.join(dirQ, `q_${Number(q.get('t')).toFixed(2).padStart(6, '0')}.jpg`), b); fotos++; mostraQuadro(b); anota(fotos === D?.falta); },
  '/nada': (b, q) => { if (!ordem.length) ordem = Array.from({ length: 1e4 }, (_, i) => i); return recebe(0, +q.get('i'), b); }, '/medida': (b) => { console.log('MEDIDA ' + b); },
  '/fim': async () => { if (v('mede')) { ff?.kill(); ff = null; return; } if (ts) console.log(`OK ${fotos} fotos em ${path.relative(raiz, dirQ)}`); else await monta(); },
};
const srv = http.createServer(async (q, s) => {
  visto = Date.now(); const u = new URL(q.url, 'http://x');
  if (q.method === 'POST') { try { s.end(await rotas[u.pathname]?.(await corpo(q), u.searchParams)); if (u.pathname === '/fim') fim(0); } catch (e) { console.error('ERRO', e.message); s.writeHead(500).end(); fim(1); } return; }
  const f = path.join(raiz, decodeURIComponent(u.pathname)), mapa = /^\/mapas\/(\w+)_/.exec(u.pathname); if (mapa && !fs.existsSync(f)) { console.error(`Falta o mapa "${mapa[1]}". Rode: node reelumen.mjs mapas ${mapa[1]}`); s.writeHead(404).end(); fim(1); return; }
  if (!podeEntregar(raiz, f)) { s.writeHead(404).end(); if (/\.(m?js|glb)$/.test(u.pathname)) { const rel = decodeURIComponent(u.pathname).slice(1); console.error(rel.startsWith('node_modules/') ? 'ERRO: falta o Three.js. Rode: npm install' : `ERRO: o filme pede um arquivo que não existe: ${rel}`); fim(1); } return; }
  const dados = fs.readFileSync(f), rel = path.relative(raiz, f).replaceAll('\\', '/'); entregues.add(rel); if (!/(filme\.js|cenas\.json|palavras\.json|frases\.json|palco\.js|final\.js|grava\.js|digital\.js|index\.html)$/.test(rel)) usados.set(rel, createHash('sha1').update(dados).digest('hex'));
  s.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(dados);
}).listen(0, '127.0.0.1', () => {
  if (ts) for (const f of fs.readdirSync(dirQ)) if (/^q_.*\.jpg$/.test(f)) fs.rmSync(path.join(dirQ, f));
  P = new URLSearchParams({ projeto, w: W, h: H, fps, n: ts && n === 'auto' ? 8 : n }); P.set('cor', cor(raiz, projeto)); const marca = EXTRA ? EXTRA.marca(conf, PL) : PL.marca ? 'todo' : ''; if (marca) P.set('marca', marca); if (extra) P.set('extra', JSON.stringify(extra)); if (Object.keys(vis).length) P.set('cfg', JSON.stringify(vis)); for (const k of ['ts', 'de', 'ate', 'tolera', 'mede', 'piso']) if (v(k)) P.set(k, v(k)); perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'reelumen-'));
  nav = spawn(chrome, ['--headless=new', '--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-extensions', `--user-data-dir=${perfil}`, `--window-size=${W},${H}`, `http://127.0.0.1:${srv.address().port}/motor/index.html?${P}`], { windowsHide: true, stdio: 'ignore' });
  nav.on('exit', () => { if (!acabou) { console.error('O navegador fechou sozinho. Rode de novo; os planos prontos são aproveitados.'); fim(3); } });
});
