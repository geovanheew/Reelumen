// ESTÚDIO: site local para ver modelos, testar luz e tocar os filmes ao vivo. Aberto por ABRIR-ESTUDIO.bat ou "node reelumen.mjs estudio".
//   node ferramentas/site/estudio.mjs [--porta 7474] [--sem-abrir] [--janela | --fundo | --escondido | --sozinho projeto]
// --janela: o que o .bat usa. O site vive enquanto a janela estiver aberta; assume o lugar de um servidor escondido.
// --fundo: o que "node reelumen.mjs estudio" usa. Liga o servidor escondido (--escondido), troca o que estiver aberto se o código mudou, abre o navegador e sai.
// --sozinho: ligado pelo reelumen.mjs; abre a página Produção. Escondido ou sozinho, não tem janela e se desliga 10 minutos depois da última aba fechada.
// Só atende este computador (127.0.0.1). Escreve estudio/luzes.json, canais/, os config.json, sons/amostras/, os logins do YouTube e do TikTok (~/.reelumen) e, quando o criador clica, projetos novos (ferramentas/site/pedidos.mjs).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn, execFile } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { PORTA, vivo, leJson } from './andamento.mjs'; import { GRUPOS, PADRAO, config, proprias, gerais, grava, diferencas } from '../canal/config.mjs'; import * as pedidos from './pedidos.mjs'; import { podeEntregar } from './navegador.mjs'; import * as C from '../canal/canal.mjs'; import * as Y from '../youtube/youtube.mjs'; import * as T from '../tiktok/tiktok.mjs'; import { lePostagem, legenda } from '../youtube/postagem.mjs'; import * as L from '../canal/licenca.mjs'; import * as M from '../canal/memoria.mjs'; import * as S from './cenas.mjs';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), A = process.argv.slice(2), P0 = Number(A[A.indexOf('--porta') + 1]) || 7474, abre = !A.includes('--sem-abrir'), sozinho = A.includes('--sozinho') ? A[A.indexOf('--sozinho') + 1] ?? '' : null;
const oculto = sozinho !== null || A.includes('--escondido'), versao = Math.max(...['site/estudio', 'site/pedidos', 'site/andamento', 'site/navegador', 'site/cenas', 'canal/config', 'canal/canal', 'canal/licenca', 'youtube/youtube', 'youtube/postagem', 'tiktok/tiktok'].map((n) => fs.statSync(path.join(raiz, 'ferramentas', n + '.mjs')).mtimeMs), fs.statSync(path.join(raiz, 'guias', 'catalogo.json')).mtimeMs);
const PAINEL = fs.existsSync(path.join(raiz, 'vendas', 'rotas.mjs')) ? await import('../../vendas/rotas.mjs') : null; // extensão local, opcional: não vem no projeto
const LUZES = path.join(raiz, 'estudio', 'luzes.json'), rel = (f) => path.relative(raiz, f).replaceAll('\\', '/');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };

const pastas = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name) : []);
const glbs = (d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => /\.glb$/i.test(f)).map((f) => { const p = path.join(d, f), s = fs.statSync(p); return { nome: f.replace(/\.glb$/i, ''), url: '/' + rel(p), bytes: s.size, quando: s.mtimeMs }; }) : []);
function lista() {
  const proj = pastas(path.join(raiz, 'projetos')), tem = (p, f) => fs.existsSync(path.join(raiz, 'projetos', p, f));
  return { modelos: [...glbs(path.join(raiz, 'modelos')), ...proj.flatMap((p) => glbs(path.join(raiz, 'projetos', p, 'modelos')).map((m) => ({ ...m, projeto: p })))], filmes: proj.filter((p) => tem(p, 'filme.js')).map((p) => ({ nome: p, voz: tem(p, 'narracao.mp3'), video: tem(p, 'saida/video.mp4'), cenas: tem(p, 'cenas.json') })) };
}

// PRODUÇÃO: o que cada projeto já tem e o que está sendo feito agora
const quando = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return null; } }, iguais = new Map();
function doModelo(p, f) { const a = path.join(raiz, 'projetos', p, f), t = quando(a), k = a + t; if (!t) return false; if (!iguais.has(k)) { const b = path.join(raiz, 'ferramentas/novo-projeto', f); iguais.set(k, fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b))); } return iguais.get(k); } // arquivo que "novo" copiou e ninguém editou ainda
function producao() {
  return pastas(path.join(raiz, 'projetos')).filter((p) => p !== 'trabalho').map((p) => {
    const q = (f) => quando(path.join(raiz, 'projetos', p, f)), feito = (f) => (doModelo(p, f) ? null : q(f)), a = leJson(path.join(raiz, 'projetos', p, 'trabalho', 'andamento.json'));
    if (a?.estado === 'rodando' && !vivo(a.pid)) { a.estado = 'interrompido'; a.fim = a.atual; }
    const cenas = q('cenas.json'), tem = { pedido: q('PEDIDO.md'), roteiro: feito('STORYBOARD.md') ?? q('PEDIDO.md'), narracao: cenas && !fs.statSync(path.join(raiz, 'projetos', p, 'narracao.txt'), { throwIfNoEntry: false })?.size ? null : feito('narracao.txt'), voz: q('narracao.mp3'), tempos: q('palavras.json'), filme: cenas ?? feito(C.motorDe(raiz, p) === 'three' ? 'filme.js' : 'filme.py'), fotos: q('trabalho/folha.jpg'), previa: q('saida/previa.mp4'), video: q('saida/video.mp4') };
    const pub = leJson(path.join(raiz, 'projetos', p, 'trabalho', 'publicar.json')); if (pub?.estado === 'enviando' && !vivo(pub.pid) && Date.now() - pub.atual > 4000) Object.assign(pub, { estado: 'erro', erro: 'O envio foi interrompido. Confira no YouTube Studio se o vídeo chegou antes de tentar de novo.' });
    const tt = leJson(path.join(raiz, 'projetos', p, 'trabalho', 'publicar-tiktok.json')); if (tt?.estado === 'enviando' && !vivo(tt.pid) && Date.now() - tt.atual > 4000) Object.assign(tt, { estado: 'erro', erro: 'O envio foi interrompido. Confira as notificações do TikTok antes de tentar de novo.' });
    return { nome: p, tiktok: { feito: leJson(path.join(raiz, 'projetos', p, 'publicado-tiktok.json')), envio: tt }, cenas: !!cenas, motor: C.motorDe(raiz, p), canal: C.donoDe(raiz, p), apoio: C.apoio(p), publicado: leJson(path.join(raiz, 'projetos', p, 'publicado.json')), publicacao: pub, tem, folhas: { fotos: tem.fotos, previa: q('trabalho/folha-previa.jpg'), video: q('trabalho/folha-video.jpg') }, vivo: q('trabalho/ultimo.jpg'), andamento: a, agente: pedidos.agente(raiz, p), ajustes: diferencas(config(raiz, p)), voz: config(raiz, p).voz, outraVoz: !!tem.voz && !!C.outraVoz(raiz, p), mexido: Math.max(0, a?.atual ?? 0, ...Object.values(tem)) };
  }).sort((x, y) => (y.andamento?.estado === 'rodando') - (x.andamento?.estado === 'rodando') || y.mexido - x.mexido);
}

// avisa a página quando um arquivo muda, para ela recarregar sozinha
const ouvintes = new Set(), espera = new Map();
for (const d of ['modelos', 'projetos', 'motor', 'estudio']) try {
  fs.watch(path.join(raiz, d), { recursive: true }, (_, f) => {
    if (!f) return; const r = `${d}/${f.replaceAll('\\', '/')}`; if (/\/(trabalho|saida)\//.test(r) || !/\.(glb|js|css|html|jpg|png|bin|mp3)$|\/(palavras|frases|cenas)\.json$|\/narracao\.txt$/.test(r)) return;
    clearTimeout(espera.get(r)); espera.set(r, setTimeout(() => { espera.delete(r); for (const s of ouvintes) s.write(`data: ${JSON.stringify(r)}\n\n`); }, 700));
  }).on('error', () => {});
} catch { console.log(`aviso: não consigo acompanhar mudanças em ${d}/`); }

/** sons disponíveis: efeito pelo nome do arquivo sem extensão; trilha.* do projeto vence a de sons/ (a mesma regra de som.py) */
const AUDIO = /\.(wav|mp3|ogg|m4a|flac)$/i; function sons(raiz, projeto) { const d = path.join(raiz, 'sons'), l = (x) => (fs.existsSync(x) ? fs.readdirSync(x).filter((f) => AUDIO.test(f)).sort() : []), t = (x) => l(x).find((f) => /^trilha\./i.test(f)), pr = projeto && path.join(raiz, 'projetos', projeto);
  return { efeitos: Object.fromEntries(l(d).filter((f) => !/^trilha\./i.test(f)).map((f) => [f.replace(AUDIO, ''), '/sons/' + encodeURIComponent(f)])), trilha: pr && t(pr) ? `/projetos/${projeto}/${t(pr)}` : t(d) ? '/sons/' + t(d) : null }; }

const corpo = (q, max = 1e6) => new Promise((ok, ruim) => { const b = []; let n = 0; q.on('data', (x) => { n += x.length; if (n > max) { ruim(new Error('grande demais')); q.destroy(); } else b.push(x); }); q.on('end', () => ok(Buffer.concat(b).toString('utf8'))); q.on('error', ruim); });
const json = (s, o, c = 200) => s.writeHead(c, { 'Content-Type': mime['.json'], 'Cache-Control': 'no-store' }).end(JSON.stringify(o));
/** chama voz.py; o erro que ele escreve já é uma frase para o criador */
const voz = (canal, ...a) => new Promise((ok, ruim) => execFile('python', ['ferramentas/audio/voz.py', '--canal', canal, ...a], { cwd: raiz, windowsHide: true, timeout: 180e3, encoding: 'utf8', maxBuffer: 8e6, env: { ...process.env, PYTHONIOENCODING: 'utf8' } }, (e, so, se) => (e ? ruim(Object.assign(new Error((se || '').trim().split(/\r?\n/).at(-1) || 'A voz não respondeu'), { status: 400 })) : ok(so))));
const srv = http.createServer(async (q, s) => {
  try {
    const casa = q.headers.host ?? '', daqui = /^(127\.0\.0\.1|localhost):\d+$/; if (!daqui.test(casa) || (q.headers.origin && q.headers.origin !== `http://${casa}`)) return void s.writeHead(403).end();
    const u = new URL(q.url, 'http://x'), p = decodeURIComponent(u.pathname);
    if (p === '/') return void s.writeHead(302, { Location: (/[?&](modelo|filme)=/.test(u.search) ? '/estudio/index.html' : '/estudio/producao.html') + u.search }).end();
    if (p === '/api/ping') return json(s, { reelumen: raiz, versao, janela: A.includes('--janela') });
    if (p === '/api/encerrar' && q.method === 'POST') { if (!/^application\/json/.test(q.headers['content-type'] ?? '')) return json(s, { erro: 'formato' }, 415); s.on('finish', () => setTimeout(() => process.exit(0), 200)); return json(s, { ok: true }); } // vídeo e envio em andamento são outros processos e continuam
    if (p === '/api/producao') return json(s, { agora: Date.now(), pro: L.plano().pro, chaves: !!PAINEL, projetos: producao(), claude: !!pedidos.claude(), config: config(raiz), catalogo: C.CAT, motores: C.MOTORES, maquina: pedidos.maquina(raiz) });
    if (p === '/api/mostra') { if (!ouvintes.size) navegador(paginaDe(u.searchParams.get('projeto'))); return json(s, { ok: true }); }
    const proj = (n) => { if (!n) return undefined; if (!pedidos.NOME.test(n) || !fs.existsSync(path.join(raiz, 'projetos', n))) throw Object.assign(new Error('Projeto não encontrado'), { status: 400 }); return n; };
    if (p === '/api/config' && q.method === 'POST') { const { projeto, canal, valores } = JSON.parse(await corpo(q)), n = proj(projeto), c = !n && canal && !('abrirSozinho' in valores) ? C.exige(raiz, canal).id : undefined, novo = { ...proprias(raiz, n, c), ...valores }; for (const k of Object.keys(novo)) if (novo[k] === null) delete novo[k]; return json(s, n ? grava(raiz, n, novo) : (grava(raiz, n, novo, c), gerais(raiz, canal))); } // null = voltar ao geral
    if (p === '/api/config') { const n = proj(u.searchParams.get('projeto')), c = n ? C.donoDe(raiz, n) : u.searchParams.get('canal'); if (c) C.exige(raiz, c); return json(s, { limite: L.plano().amostras, grupos: GRUPOS, padrao: PADRAO, geral: gerais(raiz, c), projeto: n ? proprias(raiz, n) : null, tempos: leJson(path.join(raiz, 'estudio', 'tempos.json')) }); }
    if (q.method === 'POST' && ['/api/novo', '/api/pede', '/api/roda', '/api/para', '/api/desligar'].includes(p)) { if (!/^application\/json/.test(q.headers['content-type'] ?? '')) return json(s, { erro: 'formato' }, 415); const b = JSON.parse(await corpo(q)); return json(s, p === '/api/novo' ? pedidos.cria(raiz, b) : p === '/api/pede' ? pedidos.pede(raiz, b.projeto, b.texto) : p === '/api/roda' ? pedidos.roda(raiz, b.projeto, b.cmd) : p === '/api/desligar' ? await pedidos.desliga(raiz) : pedidos.para(raiz, b.projeto, b.oque)); }
    if (PAINEL && /^\/api\/chaves(\/|$)/.test(p)) { if (q.method === 'POST' && !/^application\/json/.test(q.headers['content-type'] ?? '')) return json(s, { erro: 'formato' }, 415); return json(s, PAINEL.chaves(q.method, p, q.method === 'POST' ? JSON.parse(await corpo(q)) : null)); }
    if (p === '/api/plano' && q.method === 'GET') return json(s, { ...L.plano(), apoie: L.apoie() });
    if (p === '/api/canais') return json(s, { pro: L.plano().pro, ativo: C.ativo(raiz), temCliente: Y.temCliente(), appsTiktok: T.apps(), catalogo: C.CAT, chaves: Object.fromEntries(C.CAT.vozes.map((v) => [v.id, C.temChave(v.id)])), canais: C.canais(raiz).map((c) => ({ ...c, videos: C.videosDe(raiz, c.id).length, youtube: Y.estado(raiz, c.id), tiktok: T.estado(c.id) })) });
    if (p === '/api/memorias' && q.method === 'GET') return json(s, M.memorias(raiz, u.searchParams.get('canal')));
    if (p === '/api/youtube/novo' && q.method === 'GET') return json(s, Y.estadoNovo(raiz)); if (p === '/api/tiktok/novo' && q.method === 'GET') return json(s, { ...T.estado(T.NOVO), apps: T.apps() });
    if (p === '/api/analytics') { const d = +u.searchParams.get('dias'); return json(s, await Y.analitico(raiz, C.exige(raiz, u.searchParams.get('canal')).id, [7, 28, 90, 365].includes(d) ? d : 28, u.searchParams.has('renova'))); }
    if (p === '/api/postagem') { const o = lePostagem(raiz, proj(u.searchParams.get('projeto') || '-')); return json(s, { ...o, legenda: legenda(o) }); }
    if (q.method === 'POST' && /^\/api\/(canal|youtube|tiktok|publicar|plano)(\/|$)/.test(p)) {
      if (!/^application\/json/.test(q.headers['content-type'] ?? '')) return json(s, { erro: 'formato' }, 415); const b = JSON.parse(await corpo(q)), id = () => C.exige(raiz, b.canal).id;
      if (p === '/api/canal') { if (!b.id && b.youtube && !Y.estadoNovo(raiz).conectado) throw Y.erro('O login do YouTube se perdeu. Entre de novo.'); if (!b.id && b.tiktok && !T.estado(T.NOVO).conectado) throw Y.erro('O login do TikTok se perdeu. Entre de novo.'); const c = C.gravaCanal(raiz, b.id || null, b); if (!b.id && b.youtube) Y.adota(raiz, c.id); if (!b.id && b.tiktok) T.adota(c.id); return json(s, c); }
      if (p === '/api/plano') { if (b.remover) L.desativa(); else try { L.ativa(b.chave); } catch (e) { throw Y.erro(e.message); } return json(s, { ...L.plano(), apoie: L.apoie() }); }
      if (p === '/api/canal/voz') return json(s, C.gravaVoz(raiz, id(), b));
      if (p === '/api/canal/ativo') return json(s, C.poeAtivo(raiz, id())); if (p === '/api/canal/dono') return json(s, C.poeDono(raiz, proj(b.projeto || '-'), id()));
      if (p === '/api/canal/memoria') return json(s, M.poeMemoria(raiz, id(), b)); if (p === '/api/canal/memoria/apagar') return json(s, M.tiraMemoria(raiz, id(), b.id));
      if (p === '/api/canal/remover') { const i = id(); C.tiraCanal(raiz, i); Y.desliga(raiz, i); await T.desliga(i); return json(s, { ok: true }); }
      if (p === '/api/youtube/cliente') return json(s, Y.poeCliente(String(b.texto ?? ''))); if (p === '/api/youtube/novo') { Y.desliga(raiz, Y.NOVO); return json(s, b.entrar ? { url: (await Y.entrar(raiz, Y.NOVO, C.canais(raiz))).url } : { ok: true }); } if (p === '/api/youtube/entrar') return json(s, { url: (await Y.entrar(raiz, id(), C.canais(raiz))).url }); if (p === '/api/youtube/sair') { Y.desliga(raiz, id()); return json(s, { ok: true }); }
      if (p === '/api/tiktok/novo') { await T.desliga(T.NOVO); return json(s, b.entrar ? { url: (await T.entrar(T.NOVO, C.canais(raiz), b.app)).url } : { ok: true }); } if (p === '/api/tiktok/entrar') return json(s, { url: (await T.entrar(id(), C.canais(raiz), b.app)).url }); if (p === '/api/tiktok/sair') { await T.desliga(id()); return json(s, { ok: true }); } if (p === '/api/tiktok/enviar') return json(s, pedidos.publicaTiktok(raiz, proj(b.projeto || '-'), b));
      if (p === '/api/publicar') return json(s, pedidos.publica(raiz, proj(b.projeto || '-'), b)); return json(s, { erro: 'Não existe' }, 404);
    }
    if (p === '/api/vozes' && q.method === 'GET') { const v = C.acha('vozes', u.searchParams.get('provedor')); if (!v) return json(s, { erro: 'Voz desconhecida' }, 400); return json(s, JSON.parse(await voz(C.exige(raiz, u.searchParams.get('canal')).id, '--listar', '--json', '--provedor', v.id))); }
    if (p === '/api/amostra' && q.method === 'POST') { if (!/^application\/json/.test(q.headers['content-type'] ?? '')) return json(s, { erro: 'formato' }, 415); const b = JSON.parse(await corpo(q)), v = C.acha('vozes', b.provedor); if (!v || !/^[\w-]{1,80}$/.test(b.voz ?? '') || !/^[+-]\d{1,2}%$/.test(b.ritmo ?? '')) return json(s, { erro: 'Voz desconhecida' }, 400); const f = (await voz(C.exige(raiz, b.canal).id, '--amostra', '--reusa', '--provedor', v.id, '--voz', b.voz, `--ritmo=${b.ritmo}`)).trim().split(/\r?\n/).at(-1).replace(/^Ouça: /, ''), a = await fs.promises.readFile(path.join(raiz, f)); return void s.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store', 'Content-Length': a.length }).end(a); }
    if (p === '/api/cenas' && q.method === 'GET') { const n = u.searchParams.get('projeto'); return json(s, n ? { ...S.leCenas(raiz, proj(n)), canal: C.donoDe(raiz, n), voz: config(raiz, n).voz, claude: !!pedidos.claude(), agente: pedidos.agente(raiz, n)?.estado ?? null } : { projetos: pastas(path.join(raiz, 'projetos')).filter((x) => fs.existsSync(path.join(raiz, 'projetos', x, 'cenas.json'))).map((x) => ({ nome: x, canal: C.donoDe(raiz, x), quando: quando(path.join(raiz, 'projetos', x, 'cenas.json')) })).sort((a, b) => b.quando - a.quando), canais: C.canais(raiz).map((c) => ({ id: c.id, nome: c.nome })), ativo: C.ativo(raiz) }); }
    if (q.method === 'POST' && /^\/api\/cenas(\/|$)/.test(p)) { if (!/^application\/json/.test(q.headers['content-type'] ?? '')) return json(s, { erro: 'formato' }, 415); const b = JSON.parse(await corpo(q, 8e6)); return json(s, p === '/api/cenas' ? S.gravaCenas(raiz, proj(b.projeto || '-'), b.dados, b.base) : p === '/api/cenas/novo' ? pedidos.criaCenas(raiz, b) : p === '/api/cenas/dublar' ? pedidos.dubla(raiz, proj(b.projeto || '-'), b.texto) : { erro: 'Não existe' }, /^\/api\/cenas(\/(novo|dublar))?$/.test(p) ? 200 : 404); }
    if (p === '/api/sons') { const n = proj(u.searchParams.get('projeto')); return json(s, { ...sons(raiz, n), cor: C.cor(raiz, n) }); }
    if (p === '/api/lista') return json(s, lista());
    if (p === '/api/luzes' && q.method === 'POST') { const nova = JSON.parse(await corpo(q)); if (!Array.isArray(nova)) return json(s, { erro: 'formato' }, 400); const max = L.plano().estudio3d.luzes, ja = fs.existsSync(LUZES) ? JSON.parse(fs.readFileSync(LUZES, 'utf8')).length : 0; if (max && nova.length > max && nova.length > ja) return json(s, { erro: `O Reelumen Free guarda até ${max} luzes. Apague uma ou ative o Pro.` }, 403); fs.writeFileSync(LUZES, JSON.stringify(nova, null, 1)); return json(s, nova); }
    if (p === '/api/luzes') return json(s, fs.existsSync(LUZES) ? JSON.parse(fs.readFileSync(LUZES, 'utf8')) : []);
    if (p === '/api/mudancas') { s.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' }).write(':\n\n'); ouvintes.add(s); q.on('close', () => ouvintes.delete(s)); return; }
    if (q.method !== 'GET') return void s.writeHead(405).end();
    const f = path.join(raiz, p); if (!podeEntregar(raiz, f)) return void s.writeHead(404).end();
    // lê, fecha e só então envia: arquivo que fica aberto aqui impede o reelumen.mjs de trocar o vídeo pronto (o Windows bloqueia)
    const cab = { 'Content-Type': mime[path.extname(f).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' }, faixa = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range ?? '');
    if (!faixa || !(faixa[1] || faixa[2])) { const b = await fs.promises.readFile(f); return void s.writeHead(200, { ...cab, 'Content-Length': b.length }).end(b); }
    const h = await fs.promises.open(f, 'r'); let b, a, z, tam; try { tam = (await h.stat()).size; a = faixa[1] ? +faixa[1] : Math.max(0, tam - +faixa[2]); z = Math.min(tam - 1, faixa[1] && faixa[2] ? +faixa[2] : tam - 1, a + 4e6 - 1); if (a <= z) { b = Buffer.alloc(z - a + 1); await h.read(b, 0, b.length, a); } } finally { await h.close(); } // vídeo vai de 4 em 4 MB: o navegador pede o resto
    if (!b) return void s.writeHead(416, { 'Content-Range': `bytes */${tam}` }).end(); s.writeHead(206, { ...cab, 'Content-Length': b.length, 'Content-Range': `bytes ${a}-${z}/${tam}` }).end(b);
  } catch (e) { if (s.headersSent) return void s.end(); json(s, { erro: e.message, ligar: e.ligar }, e.status ?? 500); }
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
  srv.listen(porta, '127.0.0.1', () => { srv.removeAllListeners('error'); const url = `http://127.0.0.1:${porta}/`; const nome = L.nomeApp(L.plano()); if (A.includes('--janela')) process.title = `Reelumen ${L.plano().nome}`; console.log(`\n  ${nome}\n\n  Endereço: ${url}\n  O site funciona enquanto esta janela estiver aberta.\n  Para encerrar: feche esta janela ou clique em "Encerrar o site".\n  Vídeo que estiver sendo feito continua mesmo assim.\n`); try { fs.writeFileSync(PORTA, JSON.stringify({ porta, pid: process.pid })); } catch {}
    if (sozinho === null) navegador(url); if (!oculto) return;
    if (sozinho !== null) setTimeout(() => { if (!ouvintes.size) navegador(paginaDe(sozinho)); }, 4500); // uma aba que já estava aberta se religa sozinha nesse meio-tempo
    let vazio = Date.now(); setInterval(() => { if (ouvintes.size || producao().some((p) => p.andamento?.estado === 'rodando' || p.agente?.estado === 'rodando' || p.publicacao?.estado === 'enviando' || p.tiktok.envio?.estado === 'enviando')) vazio = Date.now(); else if (Date.now() - vazio > 600e3) process.exit(0); }, 30e3);
  });
}
async function janela() {
  const p = leJson(PORTA); if (p && vivo(p.pid)) { const em = `http://127.0.0.1:${p.porta}`; let j = null; try { j = await (await fetch(`${em}/api/ping`, { signal: AbortSignal.timeout(1500) })).json(); } catch {}
    if (j?.reelumen === raiz) { if (j.janela && j.versao === versao) { console.log('O site já está aberto em outra janela. Abrindo mais uma aba.'); navegador(`${em}/`); setTimeout(() => process.exit(0), 1500); return; }
      try { if (!(await fetch(`${em}/api/encerrar`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).ok) throw 0; } catch { try { process.kill(p.pid); } catch {} } for (let i = 0; i < 30 && vivo(p.pid); i++) await new Promise((r) => setTimeout(r, 100)); } }
  sobe(P0);
}
async function fundo() {
  const p = leJson(PORTA); if (p && vivo(p.pid)) { let j = null; try { j = await (await fetch(`http://127.0.0.1:${p.porta}/api/ping`, { signal: AbortSignal.timeout(1500) })).json(); } catch {}
    if (j?.reelumen === raiz) { if (j.versao === versao) return navegador(`http://127.0.0.1:${p.porta}/`); try { process.kill(p.pid); } catch {} await new Promise((r) => setTimeout(r, 400)); } } // código novo: troca o servidor; vídeo em andamento é outro processo e continua
  spawn(process.execPath, [fileURLToPath(import.meta.url), '--escondido', ...A.filter((x) => x !== '--fundo')], { cwd: raiz, detached: true, stdio: 'ignore', windowsHide: true }).on('error', (e) => { console.error(e.message); process.exitCode = 1; }).unref();
}
if (A.includes('--fundo')) { await fundo(); setTimeout(() => process.exit(), 500); } else if (A.includes('--janela')) await janela(); else sobe(P0); // a vigia de arquivos seguraria este processo aberto
