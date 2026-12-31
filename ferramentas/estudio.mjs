// ESTÚDIO: site local para ver modelos, testar luz e tocar os filmes ao vivo. Aberto por ABRIR-ESTUDIO.bat ou "node reelumen.mjs estudio".
//   node ferramentas/estudio.mjs [--porta 7474] [--sem-abrir] [--fundo | --escondido | --sozinho projeto]
// --fundo: o que o .bat usa. Liga o servidor escondido (--escondido), troca o que estiver aberto se o código mudou, abre o navegador e sai.
// --sozinho: ligado pelo reelumen.mjs; abre a página Produção. Escondido ou sozinho, não tem janela e se desliga 10 minutos depois da última aba fechada.
// Só atende este computador (127.0.0.1). Escreve estudio/luzes.json, os config.json e, quando o dono do canal clica, projetos novos (ferramentas/pedidos.mjs).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { PORTA, vivo, leJson } from './andamento.mjs'; import { GRUPOS, PADRAO, config, proprias, grava, diferencas } from './config.mjs'; import * as pedidos from './pedidos.mjs'; import { CAT, cor, resumo } from './canal.mjs'; import { podeEntregar } from './navegador.mjs';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), A = process.argv.slice(2), P0 = Number(A[A.indexOf('--porta') + 1]) || 7474, abre = !A.includes('--sem-abrir'), sozinho = A.includes('--sozinho') ? A[A.indexOf('--sozinho') + 1] ?? '' : null;
const oculto = sozinho !== null || A.includes('--escondido'), versao = Math.max(...['estudio', 'pedidos', 'config', 'andamento', 'canal', 'navegador'].map((n) => fs.statSync(path.join(raiz, 'ferramentas', n + '.mjs')).mtimeMs));
const LUZES = path.join(raiz, 'estudio', 'luzes.json'), rel = (f) => path.relative(raiz, f).replaceAll('\\', '/');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };

const pastas = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name) : []);
const glbs = (d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => /\.glb$/i.test(f)).map((f) => { const p = path.join(d, f), s = fs.statSync(p); return { nome: f.replace(/\.glb$/i, ''), url: '/' + rel(p), bytes: s.size, quando: s.mtimeMs }; }) : []);
function lista() {
  const proj = pastas(path.join(raiz, 'projetos')), tem = (p, f) => fs.existsSync(path.join(raiz, 'projetos', p, f));
  return { modelos: [...glbs(path.join(raiz, 'modelos')), ...proj.flatMap((p) => glbs(path.join(raiz, 'projetos', p, 'modelos')).map((m) => ({ ...m, projeto: p })))], filmes: proj.filter((p) => tem(p, 'filme.js')).map((p) => ({ nome: p, voz: tem(p, 'narracao.mp3'), video: tem(p, 'saida/video.mp4') })) };
}

// PRODUÇÃO: o que cada projeto já tem e o que está sendo feito agora
const quando = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return null; } }, iguais = new Map();
function doModelo(p, f) { const a = path.join(raiz, 'projetos', p, f), t = quando(a), k = a + t; if (!t) return false; if (!iguais.has(k)) { const b = path.join(raiz, 'modelo-de-projeto', f); iguais.set(k, fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b))); } return iguais.get(k); } // arquivo que "novo" copiou e ninguém editou ainda
function producao() {
  return pastas(path.join(raiz, 'projetos')).filter((p) => p !== 'trabalho').map((p) => {
    const q = (f) => quando(path.join(raiz, 'projetos', p, f)), feito = (f) => (doModelo(p, f) ? null : q(f)), a = leJson(path.join(raiz, 'projetos', p, 'trabalho', 'andamento.json'));
    if (a?.estado === 'rodando' && !vivo(a.pid)) { a.estado = 'interrompido'; a.fim = a.atual; }
    const tem = { pedido: q('PEDIDO.md'), roteiro: feito('STORYBOARD.md') ?? q('PEDIDO.md'), narracao: feito('narracao.txt'), voz: q('narracao.mp3'), tempos: q('palavras.json'), filme: feito('filme.js'), fotos: q('trabalho/folha.jpg'), previa: q('saida/previa.mp4'), video: q('saida/video.mp4') };
    return { nome: p, tem, folhas: { fotos: tem.fotos, previa: q('trabalho/folha-previa.jpg'), video: q('trabalho/folha-video.jpg') }, vivo: q('trabalho/ultimo.jpg'), andamento: a, agente: pedidos.agente(raiz, p), ajustes: diferencas(config(raiz, p)), voz: config(raiz, p).voz, mexido: Math.max(0, a?.atual ?? 0, ...Object.values(tem)) };
  }).sort((x, y) => (y.andamento?.estado === 'rodando') - (x.andamento?.estado === 'rodando') || y.mexido - x.mexido);
}

// avisa a página quando um arquivo muda, para ela recarregar sozinha
const ouvintes = new Set(), espera = new Map();
for (const d of ['modelos', 'projetos', 'motor', 'estudio']) try {
  fs.watch(path.join(raiz, d), { recursive: true }, (_, f) => {
    if (!f) return; const r = `${d}/${f.replaceAll('\\', '/')}`; if (/\/(trabalho|saida)\//.test(r) || !/\.(glb|js|css|html|jpg|png|bin|mp3)$|\/(palavras|frases)\.json$/.test(r)) return;
    clearTimeout(espera.get(r)); espera.set(r, setTimeout(() => { espera.delete(r); for (const s of ouvintes) s.write(`data: ${JSON.stringify(r)}\n\n`); }, 700));
  }).on('error', () => {});
} catch { console.log(`aviso: não consigo acompanhar mudanças em ${d}/`); }

/** sons disponíveis: efeito pelo nome do arquivo sem extensão; trilha.* do projeto vence a de sons/ (a mesma regra de som.py) */
const AUDIO = /\.(wav|mp3|ogg|m4a|flac)$/i; function sons(raiz, projeto) { const d = path.join(raiz, 'sons'), l = (x) => (fs.existsSync(x) ? fs.readdirSync(x).filter((f) => AUDIO.test(f)).sort() : []), t = (x) => l(x).find((f) => /^trilha\./i.test(f)), pr = projeto && path.join(raiz, 'projetos', projeto);
  return { efeitos: Object.fromEntries(l(d).filter((f) => !/^trilha\./i.test(f)).map((f) => [f.replace(AUDIO, ''), '/sons/' + encodeURIComponent(f)])), trilha: pr && t(pr) ? `/projetos/${projeto}/${t(pr)}` : t(d) ? '/sons/' + t(d) : null }; }

const corpo = (q, max = 1e6) => new Promise((ok, ruim) => { const b = []; let n = 0; q.on('data', (x) => { n += x.length; if (n > max) { ruim(new Error('grande demais')); q.destroy(); } else b.push(x); }); q.on('end', () => ok(Buffer.concat(b).toString('utf8'))); q.on('error', ruim); });
const json = (s, o, c = 200) => s.writeHead(c, { 'Content-Type': mime['.json'], 'Cache-Control': 'no-store' }).end(JSON.stringify(o));
const srv = http.createServer(async (q, s) => {
  try {
    const casa = q.headers.host ?? '', daqui = /^(127\.0\.0\.1|localhost):\d+$/; if (!daqui.test(casa) || (q.headers.origin && q.headers.origin !== `http://${casa}`)) return void s.writeHead(403).end();
    const u = new URL(q.url, 'http://x'), p = decodeURIComponent(u.pathname);
    if (p === '/') return void s.writeHead(302, { Location: '/estudio/index.html' + u.search }).end();
    if (p === '/api/ping') return json(s, { reelumen: raiz, versao });
    if (p === '/api/producao') return json(s, { agora: Date.now(), projetos: producao(), claude: !!pedidos.claude(), config: config(raiz), canal: resumo(), catalogo: CAT });
    if (p === '/api/mostra') { if (!ouvintes.size) navegador(paginaDe(u.searchParams.get('projeto'))); return json(s, { ok: true }); }
    const proj = (n) => { if (!n) return undefined; if (!pedidos.NOME.test(n) || !fs.existsSync(path.join(raiz, 'projetos', n))) throw Object.assign(new Error('Projeto não encontrado'), { status: 400 }); return n; };
    if (p === '/api/config' && q.method === 'POST') { const { projeto, valores } = JSON.parse(await corpo(q)), n = proj(projeto), novo = { ...proprias(raiz, n), ...valores }; for (const k of Object.keys(novo)) if (novo[k] === null) delete novo[k]; return json(s, grava(raiz, n, novo)); } // null = voltar ao geral
    if (p === '/api/config') { const n = proj(u.searchParams.get('projeto')); return json(s, { grupos: GRUPOS, padrao: PADRAO, geral: proprias(raiz), projeto: n ? proprias(raiz, n) : null, tempos: leJson(path.join(raiz, 'estudio', 'tempos.json')) }); }
    if (q.method === 'POST' && ['/api/novo', '/api/pede', '/api/roda', '/api/para'].includes(p)) { if (!/^application\/json/.test(q.headers['content-type'] ?? '')) return json(s, { erro: 'formato' }, 415); const b = JSON.parse(await corpo(q)); return json(s, p === '/api/novo' ? pedidos.cria(raiz, b) : p === '/api/pede' ? pedidos.pede(raiz, b.projeto, b.texto) : p === '/api/roda' ? pedidos.roda(raiz, b.projeto, b.cmd) : pedidos.para(raiz, b.projeto, b.oque)); }
    if (p === '/api/sons') return json(s, { ...sons(raiz, proj(u.searchParams.get('projeto'))), cor: cor() });
    if (p === '/api/lista') return json(s, lista());
    if (p === '/api/luzes' && q.method === 'POST') { const L = JSON.parse(await corpo(q)); if (!Array.isArray(L)) return json(s, { erro: 'formato' }, 400); fs.writeFileSync(LUZES, JSON.stringify(L, null, 1)); return json(s, L); }
    if (p === '/api/luzes') return json(s, fs.existsSync(LUZES) ? JSON.parse(fs.readFileSync(LUZES, 'utf8')) : []);
    if (p === '/api/mudancas') { s.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' }).write(':\n\n'); ouvintes.add(s); q.on('close', () => ouvintes.delete(s)); return; }
    if (q.method !== 'GET') return void s.writeHead(405).end();
    const f = path.join(raiz, p); if (!podeEntregar(raiz, f)) return void s.writeHead(404).end();
    // lê, fecha e só então envia: arquivo que fica aberto aqui impede o reelumen.mjs de trocar o vídeo pronto (o Windows bloqueia)
    const cab = { 'Content-Type': mime[path.extname(f).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' }, faixa = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range ?? '');
    if (!faixa || !(faixa[1] || faixa[2])) { const b = await fs.promises.readFile(f); return void s.writeHead(200, { ...cab, 'Content-Length': b.length }).end(b); }
    const h = await fs.promises.open(f, 'r'); let b, a, z, tam; try { tam = (await h.stat()).size; a = faixa[1] ? +faixa[1] : Math.max(0, tam - +faixa[2]); z = Math.min(tam - 1, faixa[1] && faixa[2] ? +faixa[2] : tam - 1, a + 4e6 - 1); if (a <= z) { b = Buffer.alloc(z - a + 1); await h.read(b, 0, b.length, a); } } finally { await h.close(); } // vídeo vai de 4 em 4 MB: o navegador pede o resto
    if (!b) return void s.writeHead(416, { 'Content-Range': `bytes */${tam}` }).end(); s.writeHead(206, { ...cab, 'Content-Length': b.length, 'Content-Range': `bytes ${a}-${z}/${tam}` }).end(b);
  } catch (e) { if (s.headersSent) return void s.end(); json(s, { erro: e.message }, e.status ?? 500); }
});

const navegador = (url) => { if (abre) spawn('cmd', ['/c', 'start', '""', url], { stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true }).on('error', () => {}); };
const nomeBom = (p) => (/^[a-z0-9][a-z0-9-]*$/.test(p ?? '') ? p : ''), paginaDe = (p) => `http://127.0.0.1:${srv.address().port}/estudio/producao.html${nomeBom(p) ? '?projeto=' + p : ''}`;
const jaAberto = async (porta) => { try { const r = await fetch(`http://127.0.0.1:${porta}/api/ping`, { signal: AbortSignal.timeout(1500) }); return (await r.json()).reelumen === raiz; } catch { return false; } };
async function sobe(porta) {
  srv.once('error', async (e) => { srv.removeAllListeners('listening');
    if (e.code !== 'EADDRINUSE') { console.error('Não consegui abrir o estúdio:', e.message); process.exit(1); }
    if (await jaAberto(porta)) { console.log('O estúdio já está aberto. Abrindo outra aba.'); if (sozinho === null) navegador(`http://127.0.0.1:${porta}/`); else await fetch(`http://127.0.0.1:${porta}/api/mostra?projeto=${nomeBom(sozinho)}`).catch(() => {}); setTimeout(() => process.exit(0), 800); return; }
    if (porta > P0 + 20) { console.error('Nenhuma porta livre.'); process.exit(1); } sobe(porta + 1);
  });
  srv.listen(porta, '127.0.0.1', () => { srv.removeAllListeners('error'); const url = `http://127.0.0.1:${porta}/`; console.log(`\n  ESTÚDIO REELUMEN\n\n  Endereço: ${url}\n  Deixe esta janela aberta enquanto usa. Para encerrar, feche-a.\n`); try { fs.writeFileSync(PORTA, JSON.stringify({ porta, pid: process.pid })); } catch {}
    if (sozinho === null) navegador(url); if (!oculto) return;
    if (sozinho !== null) setTimeout(() => { if (!ouvintes.size) navegador(paginaDe(sozinho)); }, 4500); // uma aba que já estava aberta se religa sozinha nesse meio-tempo
    let vazio = Date.now(); setInterval(() => { if (ouvintes.size || producao().some((p) => p.andamento?.estado === 'rodando' || p.agente?.estado === 'rodando')) vazio = Date.now(); else if (Date.now() - vazio > 600e3) process.exit(0); }, 30e3);
  });
}
async function fundo() {
  const p = leJson(PORTA); if (p && vivo(p.pid)) { let j = null; try { j = await (await fetch(`http://127.0.0.1:${p.porta}/api/ping`, { signal: AbortSignal.timeout(1500) })).json(); } catch {}
    if (j?.reelumen === raiz) { if (j.versao === versao) return navegador(`http://127.0.0.1:${p.porta}/`); try { process.kill(p.pid); } catch {} await new Promise((r) => setTimeout(r, 400)); } } // código novo: troca o servidor; vídeo em andamento é outro processo e continua
  spawn(process.execPath, [fileURLToPath(import.meta.url), '--escondido', ...A.filter((x) => x !== '--fundo')], { cwd: raiz, detached: true, stdio: 'ignore', windowsHide: true }).on('error', (e) => { console.error(e.message); process.exitCode = 1; }).unref();
}
if (A.includes('--fundo')) { await fundo(); setTimeout(() => process.exit(), 500); } else sobe(P0); // a vigia de arquivos seguraria este processo aberto
