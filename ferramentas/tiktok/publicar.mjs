// Manda o vídeo pronto para o TikTok do canal, como rascunho: ele chega nas notificações do aplicativo, e o criador escreve a legenda e posta.
//   node ferramentas/tiktok/publicar.mjs entrar [canal]         login no navegador (o criador faz; pelo site também dá)
//   node ferramentas/tiktok/publicar.mjs <projeto>              só mostra o que seria enviado
//   node ferramentas/tiktok/publicar.mjs <projeto> --enviar     envia de verdade (só com o ok do criador)   --de-novo manda outra cópia
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { ativo, canais, donoDe, canal as umCanal } from '../canal/canal.mjs'; import { lePostagem, legenda } from '../youtube/postagem.mjs'; import { acesso, entrar, estado, motivo, pede } from './tiktok.mjs';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), teste = !!process.env.REELUMEN_TT_TESTE, para = (m) => { throw new Error(m); }, dorme = (s) => new Promise((r) => setTimeout(r, s * 1000 * (teste ? .01 : 1))); let marcaFim = () => {};
const MB = 1e6, PEDACO = 32 * MB; // cada pedaço tem de 5 a 64 MB; o último leva a sobra e pode passar disso
async function entra(id = ativo(raiz)) {
  const c = umCanal(raiz, id) ?? para(`Não existe o canal "${id ?? ''}". Canais: ${canais(raiz).map((x) => x.id).join(', ') || 'nenhum'}`), l = await entrar(id, canais(raiz)); console.log(`Entre com a conta do TikTok do canal ${c.nome} no navegador. Se ele não abrir, use este endereço:\n${l.url}`); if (!teste) spawn('rundll32', ['url.dll,FileProtocolHandler', l.url], { windowsHide: true, stdio: 'ignore' }).on('error', () => {});
  await l.pronto; const e = l.resultado(); if (!e.conectado || (e.erro && !e.nome)) para(e.erro ?? 'O login não foi concluído'); console.log(`Login salvo neste PC${e.nome ? `: ${e.nome}` : ''}.`);
}
async function sobe(url, v, tam, conta, anota) {
  const fd = fs.openSync(v, 'r'), tamPed = tam <= 2 * PEDACO ? tam : PEDACO; let de = 0, i = 0, falhas = 0;
  try { while (de < tam) {
    const n = i === conta - 1 ? tam - de : tamPed, b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, de); let q = null; try { q = await fetch(url, { method: 'PUT', headers: { 'content-type': 'video/mp4', 'content-range': `bytes ${de}-${de + n - 1}/${tam}` }, body: b, signal: AbortSignal.timeout(900e3) }); } catch {}
    const ja = q?.status === 416 && Number(/-(\d+)\//.exec(q.headers.get('content-range') ?? '')?.[1]) === de + n - 1; // o pedaço chegou, só a resposta se perdeu
    if (q?.ok || ja) { de += n; i++; falhas = 0; anota(de / tam); console.log(`enviado ${Math.round(de / tam * 100)}%`); } else if (!q || q.status >= 500) { if (++falhas > 5) para('A internet falhou várias vezes. Nada foi postado: tente de novo.'); await dorme(2 ** falhas); } else para(q.status === 403 ? 'O endereço de envio venceu. Tente de novo.' : `O envio parou: o TikTok respondeu ${q.status}`);
  } } finally { fs.closeSync(fd); }
}
async function publica(projeto, op) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(projeto)) para('Nome de projeto inválido'); const P = (...a) => path.join(raiz, 'projetos', projeto, ...a), v = P('saida', 'video.mp4'), marca = P('publicado-tiktok.json'), andar = P('trabalho', 'publicar-tiktok.json'), envia = op.includes('--enviar'); if (!fs.existsSync(P())) para(`Não existe projetos/${projeto}`);
  const anota = (o) => { if (!envia) return; try { fs.mkdirSync(P('trabalho'), { recursive: true }); fs.writeFileSync(andar, JSON.stringify({ pid: process.pid, atual: Date.now(), ...o })); } catch {} }; marcaFim = (m) => anota({ estado: 'erro', erro: m }); anota({ estado: 'enviando', pct: 0 });
  if (!fs.existsSync(v)) para(`Falta projetos/${projeto}/saida/video.mp4`); if (envia && fs.existsSync(marca) && !op.includes('--de-novo')) para('Este vídeo já foi mandado para o TikTok. Para mandar outra cópia, use --de-novo'); const id = donoDe(raiz, projeto), canal = umCanal(raiz, id), e = id ? estado(id) : {}, tam = fs.statSync(v).size; if (tam > 4e9) para('O TikTok aceita vídeos de até 4 GB');
  console.log(`Canal: ${canal?.nome ?? 'nenhum'}\nConta do TikTok: ${e.conectado ? e.nome ?? 'ligada' : 'não ligada'}\nArquivo: ${(tam / MB).toFixed(0)} MB\nVai como rascunho: você posta no aplicativo\n\nLegenda para colar lá:\n${legenda(lePostagem(raiz, projeto))}`); if (!envia) { console.log('\nNADA FOI ENVIADO. Para enviar, repita com --enviar'); return; }
  if (!e.conectado) para('Este canal não está ligado ao TikTok. Entre em Canal e contas, no site.'); if (!e.envio) para('O login desta conta não tem permissão de enviar. Entre de novo em Canal e contas.');
  const conta = tam <= 2 * PEDACO ? 1 : Math.floor(tam / PEDACO), d = await pede('post/publish/inbox/video/init/', await acesso(id), { source_info: { source: 'FILE_UPLOAD', video_size: tam, chunk_size: conta === 1 ? tam : PEDACO, total_chunk_count: conta } }); if (!d.upload_url || !d.publish_id) para('O TikTok não devolveu o endereço de envio');
  await sobe(d.upload_url, v, tam, conta, (pct) => anota({ estado: 'enviando', pct })); const salva = (situacao) => fs.writeFileSync(marca, JSON.stringify({ id: d.publish_id, conta: e.nome, situacao, enviado: new Date().toISOString() }, null, 1)); salva('processando'); anota({ estado: 'enviando', pct: 1, conferindo: true }); // daqui em diante o arquivo já está lá: mandar de novo faria uma cópia
  for (let i = 0; i < 60; i++) { await dorme(i < 5 ? 3 : 6); let x; try { x = await pede('post/publish/status/fetch/', await acesso(id), { publish_id: d.publish_id }); } catch (f) { if (f.rede || f.codigo === 'rate_limit_exceeded') continue; throw f; }
    if (x.status === 'FAILED') { fs.rmSync(marca, { force: true }); para(motivo(x.fail_reason)); } if (x.status === 'SEND_TO_USER_INBOX' || x.status === 'PUBLISH_COMPLETE') { salva(x.status === 'PUBLISH_COMPLETE' ? 'publicado' : 'rascunho'); anota({ estado: 'pronto', pct: 1 }); console.log(`ENVIADO para a conta ${e.nome ?? 'do TikTok'}. Abra o TikTok no celular, toque na notificação, cole a legenda e poste.`); return; } }
  anota({ estado: 'pronto', pct: 1 }); console.log('O vídeo foi enviado, e o TikTok ainda está processando. Ele deve aparecer nas notificações do aplicativo em alguns minutos.');
}
const [a, ...op] = process.argv.slice(2);
try { if (!a) para('Uso: publicar.mjs entrar [canal] | <projeto> [--enviar]'); await (a === 'entrar' ? entra(op[0]) : publica(a, op)); process.exit(0); } catch (e) { marcaFim(e.message); console.error(e.message); process.exit(2); }
