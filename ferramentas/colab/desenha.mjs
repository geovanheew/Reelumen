// Roda DENTRO da máquina do Colab: desenha no Chrome, com a placa de lá, os planos que o PC pediu. Quem manda para cá é ferramentas/colab/nuvem.py.
// O filme, a voz e os modelos vêm prontos do PC em ordem.json + arq/<resumo>. Cada plano vira partes/<digital>.mp4 e o PC busca assim que fica pronto.
// Vários navegadores trabalham ao mesmo tempo: antes de cada plano, a página pergunta em /vez se ele ainda está livre.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process'; import { once } from 'node:events';
const base = process.argv[2] ?? '/content/rl', O = JSON.parse(fs.readFileSync(path.join(base, 'ordem.json'), 'utf8')), partes = path.join(base, 'partes'), { planos, fps } = O, K = Math.max(1, Math.min(O.navegadores ?? 4, planos.filter((p) => !p.pronto).length));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary' }, arq = (p) => path.join(partes, `${p.digital}.mp4`);
fs.mkdirSync(partes, { recursive: true }); const dono = planos.map((p) => (p.pronto || fs.existsSync(arq(p)) ? 'pronto' : null)); // já desenhado aqui numa vez que parou no meio: aproveita
const E = { gpu: '', estado: 'abrindo', falta: 0, feitos: 0, t: 0, prontos: planos.filter((p, k) => !p.pronto && dono[k]).map((p) => p.digital), planos: planos.map((p, k) => ({ i0: p.i0, i1: p.i1, feitos: 0, igual: !!dono[k] })), avisos: [] };
E.falta = planos.reduce((s, p, k) => s + (dono[k] ? 0 : p.i1 - p.i0), 0); let t0 = 0, sujo = true, tVivo = 0, acabou = false; const N = [];
const poe = (f, b) => { fs.writeFileSync(f + '.tmp', b); fs.renameSync(f + '.tmp', f); }, anota = () => { if (!sujo) return; sujo = false; E.t = t0 ? (Date.now() - t0) / 1000 : 0; poe(path.join(base, 'estado.json'), JSON.stringify(E)); }, relogio = setInterval(anota, 500);
const fim = (erro) => { if (acabou) return; acabou = true; clearInterval(relogio); if (erro) { E.erro = String(erro).slice(0, 1500); console.error('ERRO', E.erro); } E.estado = erro ? 'erro' : 'pronto'; sujo = true; anota(); for (const n of N) n.nav?.kill('SIGKILL'); setTimeout(() => process.exit(erro ? 1 : 0), 300); };
const corpo = (q) => new Promise((r) => { const b = []; q.on('data', (x) => b.push(x)); q.on('end', () => r(Buffer.concat(b))); });

// as fontes do filme entram pela página, e não pelo Linux: assim o peso da letra é escolhido pela mesma regra do PC. A cena só abre com elas carregadas
const pagina = (html) => { const letras = O.fontes.map((f) => `@font-face{font-family:${JSON.stringify(f.familia)};font-weight:${f.peso};src:url(/fontes/${f.arq})}`).join(''), abre = '<script type="module" src="/motor/palco.js"></script>'; if (letras && !html.includes(abre)) throw new Error('motor/index.html mudou: ferramentas/colab/desenha.mjs não achou onde carregar as fontes');
  return letras ? html.replace(abre, `<style>${letras}</style><script type="module">await Promise.all([...document.fonts].map((f) => f.load())); await import('/motor/palco.js');</script>`) : html; };
function navegador(id, vez = 0) {
  const n = { id, nav: null, chegou: new Map(), ordem: [], fechando: new Set(), visto: Date.now(), acabou: false }; N[id] = n; let ff = null, drenando = false, defeito = null;
  const larga = (porque) => { // travou ou fechou: devolve o plano que ele não terminou e abre outro
    if (n.acabou || acabou) return; n.acabou = true; clearInterval(vigia); n.nav.kill('SIGKILL'); srv.close(); ff?.p.kill('SIGKILL'); dono.forEach((d, k) => { if (d === n) { dono[k] = null; E.feitos -= E.planos[k].feitos; E.planos[k].feitos = 0; } }); sujo = true;
    if (vez >= 2) return fim(`O navegador da máquina parou 3 vezes (${porque}).`); console.log(`navegador ${id}: ${porque}; abrindo de novo`); navegador(id, vez + 1); };
  const vigia = setInterval(() => { if (Date.now() - n.visto > 120e3) larga('2 minutos sem resposta'); }, 5000);
  async function fecha({ p, k }) { p.stdin.end(); if (p.exitCode === null) await once(p, 'close'); if (p.exitCode) throw new Error(`ffmpeg falhou no plano ${k + 1}`); if (n.acabou) return; fs.renameSync(arq(planos[k]) + '.tmp', arq(planos[k])); dono[k] = 'pronto'; E.planos[k].fim = Date.now(); E.prontos.push(planos[k].digital); sujo = true; }
  async function drena() { // os quadros chegam de dois workers e podem trocar de lugar: aqui voltam para a ordem
    if (drenando) return; drenando = true;
    try { while (n.ordem.length && n.chegou.has(n.ordem[0][1])) {
      const [k, i] = n.ordem.shift(), b = n.chegou.get(i); n.chegou.delete(i); if (!ff) { ff = { k, p: spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', ...O.codec, '-f', 'mp4', arq(planos[k]) + '.tmp'], { stdio: ['pipe', 'inherit', 'inherit'] }) }; ff.p.stdin.on('error', () => {}); } const x = ff;
      await new Promise((ok, ruim) => x.p.stdin.write(b, (e) => (e ? ruim(new Error('ffmpeg parou: ' + e.message)) : ok()))); if (n.acabou) return; E.feitos++; E.planos[k].feitos++; sujo = true; if (Date.now() - tVivo > 2000) { tVivo = Date.now(); poe(path.join(base, 'ultimo.jpg'), b); }
      if (i === planos[k].i1 - 1) { ff = null; const f = fecha(x).catch((e) => { defeito = e; }).finally(() => n.fechando.delete(f)); n.fechando.add(f); }
    } } catch (e) { defeito = e; } finally { drenando = false; } }
  const rotas = {
    '/erro': (b) => fim(b.toString()), '/aviso': (b) => { const a = b.toString().slice(0, 300); if (!E.avisos.includes(a) && E.avisos.length < 20) { E.avisos.push(a); sujo = true; } },
    '/inicio': (b) => { const j = JSON.parse(b); E.gpu = j.gpu; if (/swiftshader|llvmpipe|software|basic render/i.test(j.gpu) || !/nvidia/i.test(j.gpu)) return fim(`O Chrome do Colab não usou a placa de vídeo (${j.gpu}). Parei para não gastar unidades à toa.`);
      if (j.planos.length !== planos.length || j.planos.some((p, k) => p.i0 !== planos[k].i0 || p.i1 !== planos[k].i1)) return fim('O filme ficou com cenas diferentes no Colab. Ele usa sorteio ou relógio? Use os sorteios do motor, que repetem sempre igual.');
      t0 ||= Date.now(); E.estado = 'desenhando'; sujo = true; return JSON.stringify(planos.map(() => false)); },
    '/vez': (b) => { const k = +b.toString(); if (dono[k]) return 'pula'; dono[k] = n; for (let i = planos[k].i0; i < planos[k].i1; i++) n.ordem.push([k, i]); return ''; },
    '/plano': (b) => { const j = JSON.parse(b); E.planos[j.k].n = j.n; sujo = true; },
    '/quadro': async (b, q) => { n.chegou.set(+q.get('i'), b); drena(); while (n.chegou.size > 24 && !defeito && !n.acabou) await new Promise((r) => setTimeout(r, 5)); if (defeito) throw defeito; },
    '/fim': async () => { while ((n.ordem.length || drenando) && !defeito) { drena(); await new Promise((r) => setTimeout(r, 10)); } await Promise.all(n.fechando); if (defeito) throw defeito; n.acabou = true; clearInterval(vigia); setTimeout(() => { n.nav.kill('SIGKILL'); srv.close(); }, 50); if (N.every((x) => x.acabou)) fim(dono.every((d) => d === 'pronto') ? null : 'Sobrou plano sem desenhar.'); },
  };
  const srv = http.createServer(async (q, s) => {
    n.visto = Date.now(); const u = new URL(q.url, 'http://x'), rel = decodeURIComponent(u.pathname).slice(1);
    if (q.method === 'POST') { try { s.end(await rotas[u.pathname]?.(await corpo(q), u.searchParams)); } catch (e) { s.writeHead(500).end(); if (!n.acabou) fim(e.message); } return; }
    const r = O.arquivos[rel] ?? (rel.startsWith('fontes/') ? O.fontes.find((f) => rel === `fontes/${f.arq}`)?.arq : null); if (!r) return void s.writeHead(404).end(); s.writeHead(200, { 'Content-Type': mime[path.extname(rel)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); if (rel === 'motor/index.html') return void s.end(pagina(fs.readFileSync(path.join(base, 'arq', r), 'utf8'))); fs.createReadStream(path.join(base, 'arq', r)).pipe(s);
  }).listen(0, '127.0.0.1', () => {
    n.nav = spawn(process.env.CHROME_PATH ?? 'google-chrome', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', ...(O.chrome ?? ['--use-angle=gl-egl']), '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-extensions', `--user-data-dir=${path.join(os.tmpdir(), `reelumen-${process.pid}-${id}-${vez}`)}`, `--window-size=${O.W},${O.H}`, `http://127.0.0.1:${srv.address().port}/motor/index.html?${O.url}`], { stdio: 'ignore' });
    n.nav.on('exit', () => larga('o navegador fechou sozinho')).on('error', (e) => fim(`Não consegui abrir o Chrome: ${e.message}`));
  });
}
anota(); if (!E.falta) fim(); else for (let i = 0; i < K; i++) navegador(i);
