// REELUMEN: um comando por etapa. Ajuda: node reelumen.mjs
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { Andamento, mostra } from './ferramentas/site/andamento.mjs'; import { config, diferencas, proprias, EXTRA } from './ferramentas/canal/config.mjs'; import { plano, ativa, desativa, resumo, apoie } from './ferramentas/canal/licenca.mjs'; import { memorias, poeMemoria } from './ferramentas/canal/memoria.mjs'; import { mostraRoteiro } from './ferramentas/video/roteiro.mjs'; import { nasce } from './ferramentas/site/cenas.mjs'; import { CAT, acha, ativo, canais, canal as umCanal, donoDe, apoio, mostraCanal, outraVoz, pergunta, poeDono, temChave, cor, MOTORES, motorDe } from './ferramentas/canal/canal.mjs';
const raiz = path.dirname(fileURLToPath(import.meta.url)), [cmd, projeto, ...resto] = process.argv.slice(2), P = (...a) => path.join(raiz, 'projetos', projeto ?? '', ...a), existe = fs.existsSync, t0 = Date.now();
const AJUDA = `PRIMEIRA VEZ
  node reelumen.mjs preparar            confere o que falta no PC      (--instalar baixa o que der)
  node reelumen.mjs canal [id]          mostra um canal e confere se está certo (--perguntar cria um pelo terminal)
  node reelumen.mjs canais              lista os canais
  node reelumen.mjs memoria [canal]     vídeos já feitos, para não repetir  (--titulo "..." --resumo "..." adiciona)
  node reelumen.mjs vozes [provedor]    lista as vozes: ${CAT.vozes.map((v) => v.id).join(', ')}
  node reelumen.mjs amostra             grava uma frase para ouvir     (--provedor edge --voz nome)
  node reelumen.mjs roteiro <projeto>    mede o texto e avisa o que está fraco, antes da voz
  node reelumen.mjs pronuncia <projeto>  como a voz vai falar cada frase e quanto custa gravar, sem gravar
  node reelumen.mjs mapas <bioma|tudo>  gera os cenários: semiarido, deserto, verde, neve

UM VÍDEO: node reelumen.mjs <etapa> <projeto> [opções]

  novo     cria projetos/<projeto>/ com os arquivos-modelo  (--canal id --tipo historia --roteiro misterio --motor cycles)
           (--cenas cria para você montar as cenas no site, em Cenas; o agente só dubla)
  voz      narracao.txt -> narracao.mp3 e os tempos de cada palavra  (--refaz 7 grava de novo só o bloco da frase 7)
  quadros  uma foto por plano + trabalho/folha.jpg      (--ts 1.2,8.6 para escolher os instantes)
  previa   540x960 rápida, com som                      -> saida/previa.mp4
  final    o vídeo de postar, com som e teste técnico   -> saida/video.mp4
  confere  repete só o teste do vídeo pronto            (--previa para testar a prévia)
  limpa    apaga as partes e fotos de trabalho/ que dá para gerar de novo
  lista    projetos e o que cada um já tem
  estudio  abre o site local: modelos, luz e filmes ao vivo  (ou dois cliques em ABRIR-ESTUDIO.bat)

YOUTUBE (opcional, passo a passo em guias/YOUTUBE.md)

  entrar [canal]      login no navegador, uma vez por canal
  publicar <projeto>  mostra a postagem; com --enviar, manda ao YouTube  (--quando "02/01 18:00" agenda, --agora publica já)
  entrar-tiktok [canal]  login do TikTok no navegador, uma vez por canal
  tiktok <projeto>    mostra o que iria; com --enviar, manda como rascunho para o aplicativo do TikTok

BLENDER, com ray tracing (opcional, passo a passo em guias/BLENDER.md)

  ensaio <projeto>    fotos pequenas feitas neste PC, para achar erro sem gastar Colab  (--ts 1.2,8.6)
  textos <projeto>    refaz legenda, rótulos e som do último desenho, sem desenhar  (--previa)
  blend <projeto>     traz a cena pronta para abrir no Blender -> saida/filme.blend

GOOGLE COLAB (opcional, passo a passo em guias/COLAB.md)

  situacao            máquinas ligadas agora, gastando unidades
  desligar            desliga a máquina do Reelumen            (--todas desliga todas as da sua conta)

PLANO

  plano               mostra se este PC está no Free ou no Pro
  ativar <chave>      ativa o Pro, sem precisar de internet   (desativar volta ao Free)

OPÇÕES

  --motor cycles  ao criar com novo: three (Three.js, padrão), cycles (Blender com ray tracing) ou eevee
  --onde colab   desenha no Google Colab só desta vez  (--onde pc para o contrário; --placa T4; --espera 30 minutos por uma vaga)
  --tudo   ignora o que já estava pronto e desenha tudo de novo
  --n 12   força as amostras (o normal é seguir as configurações do site)${apoie() ? `\n\nGostou? Apoie o projeto: ${apoie()}` : ''}`;
// até a 2.0.0, o que só existe neste PC morava em outras pastas: leva para o lugar novo, uma vez só
for (const [de, para] of [...['acervo', 'venv', 'python.txt'].map((x) => ['motores/blender/' + x, 'motor/blender/' + x]), ['ferramentas/sculta/node_modules', 'ferramentas/modelagem/sculta/node_modules']]) if (existe(path.join(raiz, de)) && !existe(path.join(raiz, para))) try { fs.renameSync(path.join(raiz, de), path.join(raiz, para)); } catch { console.log(`AVISO: mova ${de} para ${para}`); }
let anda = null, motivo = ''; const etapa = (n) => anda?.etapa(n); // o que a página Produção mostra
const sai = (m) => { motivo = m; console.error(m); process.exit(2); };
const roda = (prog, ...a) => { const r = spawnSync(prog, a, { cwd: raiz, windowsHide: true, stdio: 'inherit', env: { ...process.env, PYTHONIOENCODING: 'utf8', REELUMEN_ANDAMENTO: anda ? '1' : '' } }); return r.status ?? 1; };
// guarda o que o programa escreveu e conta o resultado na página Produção
const conta = (f, frase, ...a) => { const r = spawnSync('python', [path.join('ferramentas', f), ...a], { cwd: raiz, windowsHide: true, stdio: ['inherit', 'pipe', 'inherit'], encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf8' } }), t = r.stdout ?? ''; process.stdout.write(t); const n = frase(t); if (n) anda?.nota(n); return r.status ?? 1; };
const num = (x) => String(Math.round(Number(x))), doSom = (t) => { const m = t.match(/efeitos em (-?[\d.]+) dB/); return m ? `A voz ficou ${num(m[1])} dB acima dos efeitos.` : ''; }, doTeste = (t) => { const v = t.match(/(-?[\d.]+) LUFS/), r = t.match(/REPROVADO: (.+)/); return r ? `Reprovado: ${r[1]}.` : `Aprovado.${v && C.voz ? ` Volume do vídeo: ${num(v[1])} LUFS.` : ''}`; };
const py = (f, ...a) => roda('python', path.join('ferramentas', f), ...a), ou = (c, m) => { if (c) sai(`PAROU: ${m}`); };
const render = (...a) => { let c = roda('node', 'ferramentas/video/render.mjs', projeto, ...a); if (c === 3) { console.log('Tentando mais uma vez de onde parou...'); c = roda('node', 'ferramentas/video/render.mjs', projeto, ...a.filter((x) => x !== '--tudo')); } ou(c, 'o desenho falhou'); };
// o filme é desenhado no Google Colab; o resto continua no PC
const nuvem = (final) => (...a) => ou(py('colab/nuvem.py', projeto, '--placa', op('placa') ?? C.placaColab, '--espera', op('espera') ?? '15', ...(final && C.desligarColab ? ['--desligar'] : []), ...(C.colabSozinho ? ['--sozinha'] : []), ...a.filter((x, i) => !NUVEM.includes(x) && !NUVEM.includes(a[i - 1]))), 'o desenho no Colab falhou'), NUVEM = ['--onde', '--placa', '--espera'];
// o Blender entrega o mesmo vídeo mudo e o mesmo sons.json do Three.js; som, teste e folha não mudam
const blender = (modo, ...a) => ou(roda('python', path.join('motor', 'blender', 'desenha.py'), projeto, modo, '--motor', MOTOR, '--onde', ONDE, '--placa', op('placa') ?? C.placaColab, '--espera', op('espera') ?? '15', '--cfg', JSON.stringify({ ...Object.fromEntries(['borrao', 'foco', 'brilho', 'vinheta', 'granulado', 'legenda', 'rotulos', 'qualidadeBlender', 'desenhoBlender', 'fpsBlender', 'puloBlender'].map((k) => [k, C[k]])), cor: cor(raiz, projeto), marca: (EXTRA ? EXTRA.marca(C, PL) : PL.marca ? 'todo' : '') === 'todo', segundos: PL.segundos }), ...(C.colabSozinho ? ['--sozinha'] : []), ...a), 'o Blender não terminou o desenho');
const antes = () => (BLENDER ? 0 : EXTRA?.prepara({ raiz, projeto, C, sai, py }));
function video(final) {
  if (C.voz && !existe(P('narracao.mp3'))) sai(`Falta a voz. Rode: node reelumen.mjs voz ${projeto}`); const o = C.voz && outraVoz(raiz, projeto); if (o) console.log(`AVISO: ${projeto} está gravado com ${o.gravada}, mas a voz do canal agora é ${o.escolhida}. Para trocar: node reelumen.mjs voz ${projeto}`);
  antes(); const sem = ['voz', 'efeitos', 'trilha'].filter((k) => !C[k]), calado = !C.voz ? ['--sem-voz'] : [], vol = C.voz && C.volumeVoz ? ['--voz-db', String(C.volumeVoz)] : [];
  const larg = final ? Math.min(C.tamanho, PL.resolucao) : 540, alt = larg * 16 / 9, t = `${larg}x${alt}`, nome = final ? 'video.mp4' : 'previa.mp4', rap = final ? '' : '-rapido'; fs.mkdirSync(P('saida'), { recursive: true });
  etapa('Desenhar'); if (BLENDER) blender(cmd === 'textos' ? 'textos' : 'filme', '--larg', String(larg), ...(final ? [] : ['--rapido']), ...(final && C.desligarColab ? ['--desligar'] : []), ...(resto.includes('--tudo') || !C.reaproveitar ? ['--tudo'] : []), ...(op('amostras') ? ['--amostras', op('amostras')] : [])); else (ONDE === 'colab' ? nuvem(final) : render)('--larg', String(larg), '--alt', String(alt), ...(final ? [] : ['--rapido', ...(resto.includes('--n') ? [] : ['--n', String(C.amostrasPrevia)])]), ...resto);
  const mudo = P('trabalho', `mudo-${t}${rap}.mp4`), pronto = P('trabalho', `pronto-${t}.mp4`);
  etapa('Som'); ou(conta('audio/som.py', doSom, projeto, mudo, pronto, ...(sem.length ? ['--sem', sem.join(',')] : []), ...vol), 'o som falhou');
  etapa('Teste'); const ruim = conta('video/confere.py', doTeste, pronto, ...calado, ...vol); if (ruim) sai(`Reprovado. O arquivo ficou em ${path.relative(raiz, pronto)}; ${nome} não foi trocado.`);
  if (existe(P('saida', nome))) fs.copyFileSync(P('saida', nome), P('trabalho', 'anterior-' + nome)); // a versão de antes fica guardada
  for (let i = 0; ; i++) try { fs.renameSync(pronto, P('saida', nome)); break; } catch (e) { if (i > 20) sai(`Não consegui trocar saida/${nome}. Feche o vídeo se estiver aberto e copie de ${path.relative(raiz, pronto)}`); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500); } py('video/folha.py', P('saida', nome), P('trabalho', final ? 'folha-video.jpg' : 'folha-previa.jpg'));
  console.log(`PRONTO: projetos/${projeto}/saida/${nome} em ${((Date.now() - t0) / 60000).toFixed(1)} min`); if (final && !PL.pro && apoie()) console.log(`Gostou? Apoie o projeto: ${apoie()}`);
}
const doCanal = (id) => (id ? ['--canal', id] : []), op = (k) => { const i = process.argv.indexOf('--' + k); return i < 0 ? undefined : process.argv[i + 1]; };
if (cmd === 'canal') process.exit(process.argv.includes('--perguntar') ? await pergunta(raiz) : mostraCanal(raiz, projeto, memorias));
if (cmd === 'memoria') { const id = projeto && !projeto.startsWith('--') ? projeto : ativo(raiz); try { if (!id) sai('Nenhum canal ainda'); if (op('titulo')) poeMemoria(raiz, id, { titulo: op('titulo'), descricao: op('resumo') }); const l = memorias(raiz, id); console.log(l.length ? l.map((m) => `- ${m.titulo}\n    ${m.descricao}`).join('\n') : 'Memória vazia'); process.exit(0); } catch (e) { sai(e.message); } }
if (cmd === 'plano') { const p = plano(); console.log(resumo(p)); if (p.aviso) console.log('A chave guardada não vale: ' + p.aviso); process.exit(0); }
if (cmd === 'ativar') { try { console.log('Pronto. ' + resumo(ativa(process.argv.slice(3).join('')))); process.exit(0); } catch (e) { sai(e.message); } }
if (cmd === 'desativar') { console.log(resumo(desativa())); process.exit(0); }
if (cmd === 'canais') { for (const c of canais(raiz)) console.log(c.id.padEnd(24), c.nome, c.id === ativo(raiz) ? '(aberto por último)' : ''); process.exit(0); }
if (cmd === 'entrar') process.exit(roda('node', 'ferramentas/youtube/publicar.mjs', 'entrar', ...(projeto ? [projeto] : [])));
if (cmd === 'publicar' && projeto) process.exit(roda('node', 'ferramentas/youtube/publicar.mjs', projeto, ...resto));
if (cmd === 'entrar-tiktok') process.exit(roda('node', 'ferramentas/tiktok/publicar.mjs', 'entrar', ...(projeto ? [projeto] : [])));
if (cmd === 'tiktok' && projeto) process.exit(roda('node', 'ferramentas/tiktok/publicar.mjs', projeto, ...resto));
if (cmd === 'preparar') process.exit(roda('node', 'ferramentas/preparar.mjs', ...process.argv.slice(3)));
if (cmd === 'vozes') { if (projeto && !acha('vozes', projeto)) sai(`Provedor desconhecido. Use: ${CAT.vozes.map((v) => v.id).join(', ')}`); if (projeto) process.exit(py('audio/voz.py', '--listar', '--provedor', projeto, ...doCanal(op('canal') ?? ativo(raiz)))); for (const v of CAT.vozes) console.log(`${v.id.padEnd(12)} ${v.nome}\n${''.padEnd(12)} ${v.preco}${v.chave ? (temChave(v.id) ? '. Chave encontrada' : '. Precisa de chave no .env') : ''}. ${v.nota}\n`); process.exit(0); }
if (cmd === 'pronuncia') { if (!projeto || !existe(P('narracao.txt'))) sai('Diga o projeto: node reelumen.mjs pronuncia <projeto>'); process.exit(py('audio/voz.py', projeto, ...doCanal(donoDe(raiz, projeto)), '--mostra', ...resto)); }
if (cmd === 'roteiro') { if (!projeto || !existe(P('narracao.txt'))) sai('Diga o projeto: node reelumen.mjs roteiro <projeto>'); process.exit(mostraRoteiro(raiz, projeto)); }
if (cmd === 'amostra') process.exit(py('audio/voz.py', '--amostra', ...(op('canal') ? [] : doCanal(ativo(raiz))), ...process.argv.slice(3)));
if (cmd === 'situacao' || cmd === 'desligar') process.exit(py('colab/colab.py', cmd, ...process.argv.slice(3)));
if (cmd === 'mapas') process.exit(projeto ? roda('python', path.join('ferramentas', 'modelagem', 'relevo.py'), projeto) : (console.log('Qual? node reelumen.mjs mapas semiarido | deserto | verde | neve | tudo'), 2));
if (cmd === 'lista') { for (const d of fs.readdirSync(path.join(raiz, 'projetos'), { withFileTypes: true })) if (d.isDirectory()) { const p = path.join(raiz, 'projetos', d.name), t = (f, n) => (existe(path.join(p, f)) ? n : '-').padEnd(9); console.log(d.name.padEnd(20), t('narracao.mp3', 'voz'), (existe(path.join(p, 'filme.py')) && motorDe(raiz, d.name) !== 'three' ? 'blender' : existe(path.join(p, 'filme.js')) ? 'filme' : '-').padEnd(9), t('saida/previa.mp4', 'prévia'), t('saida/video.mp4', 'VÍDEO')); } process.exit(0); }
if (cmd === 'estudio') process.exit(roda('node', 'ferramentas/site/estudio.mjs', '--fundo', ...process.argv.slice(3)));
if (!projeto || !['novo', 'voz', 'quadros', 'previa', 'final', 'ensaio', 'textos', 'blend', 'confere', 'limpa'].includes(cmd)) { console.log(AJUDA); process.exit(cmd ? 2 : 0); }
if (!/^[a-z0-9][a-z0-9-]*$/.test(projeto)) sai('Nome de projeto: só minúsculas, números e hífen. Exemplo: casa-de-pedra');
if (cmd === 'novo') { if (existe(P())) sai(`projetos/${projeto} já existe`); const dono = op('canal') ?? ativo(raiz), canal = umCanal(raiz, dono); if (process.argv.includes('--canal') && !canal) sai(`Não existe o canal "${dono ?? ''}". Veja: node reelumen.mjs canais`); const tipo = op('tipo') ?? canal?.tipo ?? 'livre', roteiro = op('roteiro') ?? canal?.roteiro ?? 'livre', motor = op('motor') ?? canal?.motor ?? 'three', onde = op('onde');
  if (!MOTORES[motor]) sai(`Motor desconhecido: ${motor}. Use: ${Object.keys(MOTORES).join(', ')}`); if (onde && !['pc', 'colab'].includes(onde)) sai('--onde: use pc ou colab');
  if (process.argv.includes('--cenas') && motor !== 'three') sai('O editor de cenas usa o Three.js: tire o --motor');
  if (!acha('tipos', tipo)) sai(`Tipo de vídeo desconhecido: ${tipo}. Use: ${CAT.tipos.map((x) => x.id).join(', ')}`); if (!acha('roteiros', roteiro)) sai(`Tipo de roteiro desconhecido: ${roteiro}. Use: ${CAT.roteiros.map((x) => x.id).join(', ')}`);
  if (!canal || canal.falta.length) console.log('Aviso: o canal ainda não está configurado. Rode: node reelumen.mjs canal\n'); fs.cpSync(path.join(raiz, 'ferramentas/novo-projeto'), P(), { recursive: true }); fs.mkdirSync(P('saida')); fs.rmSync(P(motor === 'three' ? 'filme.py' : 'filme.js')); if (onde) fs.writeFileSync(P('config.json'), JSON.stringify({ onde }, null, 1)); if (canal) poeDono(raiz, projeto, dono); fs.writeFileSync(P('video.json'), JSON.stringify({ tipo, roteiro, ...(op('motor') || canal?.motor ? { motor } : {}) }, null, 1) + '\n'); if (process.argv.includes('--cenas')) nasce(raiz, projeto); await mostra(raiz, projeto); console.log(`Criado projetos/${projeto}/${canal ? ` no canal ${canal.nome}` : ''} (${acha('tipos', tipo).nome}, roteiro ${acha('roteiros', roteiro).nome}, ${MOTORES[motor]})\n${process.argv.includes('--cenas') ? 'Monte as cenas no site: node reelumen.mjs estudio, página Cenas. Depois escreva narracao.txt, uma frase por cena.' : ''}` + (process.argv.includes('--cenas') ? '' : `1. Preencha STORYBOARD.md e narracao.txt (uma frase por linha)\n2. node reelumen.mjs roteiro ${projeto}\n3. node reelumen.mjs voz ${projeto}`)); process.exit(0); }
if (!existe(P())) sai(`Não existe projetos/${projeto}. Crie com: node reelumen.mjs novo ${projeto}`);
fs.mkdirSync(P('trabalho'), { recursive: true });
const C = config(raiz, projeto), DIF = diferencas(apoio(projeto) ? Object.assign(C, { voz: true }) : C); // configurações do site: estudio/config.json + projetos/<nome>/config.json
const MOTOR = motorDe(raiz, projeto), BLENDER = MOTOR !== 'three', ONDE = op('onde') ?? proprias(raiz, projeto).onde ?? (BLENDER ? 'colab' : C.onde); // no PC o Blender é lento demais para ser o padrão
if (['ensaio', 'textos', 'blend'].includes(cmd) && !BLENDER) sai(`"${cmd}" é só para vídeo feito no Blender; este usa Three.js`);
 if (!['pc', 'colab'].includes(ONDE)) sai('--onde: use pc ou colab');
if (DIF.length && cmd !== 'limpa') console.log('Configurações em uso: ' + DIF.join(' | '));
const PL = plano(); if (['voz', 'previa', 'final'].includes(cmd) && !PL.pro) console.log(resumo(PL));
const ETAPAS = { voz: ['Voz'], quadros: ['Fotos', 'Folha'], ensaio: ['Fotos', 'Folha'], textos: ['Desenhar', 'Som', 'Teste'], blend: ['Desenhar'], previa: ['Desenhar', 'Som', 'Teste'], final: ['Desenhar', 'Som', 'Teste'] }[cmd];
if (ETAPAS) { anda = new Andamento(raiz, projeto); anda.comeca(cmd, ETAPAS); process.on('exit', (c) => anda.termina(c, motivo)); await mostra(raiz, projeto); }
if (cmd === 'voz' && !apoio(projeto)) mostraRoteiro(raiz, projeto, true);
if (cmd === 'voz') etapa('Voz'), ou(py('audio/voz.py', projeto, ...doCanal(donoDe(raiz, projeto)), ...(C.voz ? [] : ['--sem-voz']), ...resto), 'a voz falhou');
if (cmd === 'quadros' || cmd === 'ensaio') { antes(); etapa('Fotos'); if (BLENDER) blender(cmd, ...(op('ts') ? ['--ts', op('ts')] : []), '--larg', String(Math.min(1080, PL.resolucao))); else render(...(resto.includes('--ts') ? [] : ['--ts', 'planos']), ...resto); etapa('Folha'); ou(py('video/folha.py', P('trabalho', 'quadros'), P('trabalho', 'folha.jpg')), 'a folha falhou'); }
if (cmd === 'previa') video(false);
if (cmd === 'final') video(true);
if (cmd === 'textos') video(!resto.includes('--previa'));
if (cmd === 'blend') etapa('Desenhar'), blender('blend');
if (cmd === 'confere') process.exit(py('video/confere.py', P('saida', resto.includes('--previa') ? 'previa.mp4' : 'video.mp4'), ...(C.voz ? [] : ['--sem-voz'])));
if (cmd === 'limpa') { for (const f of fs.readdirSync(P('trabalho'))) if (/^(partes-|quadros$|blender-pc$|fotos-blender$|blend$|mudo-|som-|pronto-|folha)/.test(f)) { fs.rmSync(P('trabalho', f), { recursive: true }); console.log('apagado trabalho/' + f); } }
