// REELUMEN: um comando por etapa. Ajuda: node reelumen.mjs
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { Andamento, mostra } from './ferramentas/andamento.mjs'; import { config, diferencas } from './ferramentas/config.mjs'; import { CAT, acha, leCanal, mostraCanal, pergunta, temChave } from './ferramentas/canal.mjs';
const raiz = path.dirname(fileURLToPath(import.meta.url)), [cmd, projeto, ...resto] = process.argv.slice(2), P = (...a) => path.join(raiz, 'projetos', projeto ?? '', ...a), existe = fs.existsSync, t0 = Date.now();
const AJUDA = `PRIMEIRA VEZ
  node reelumen.mjs preparar            confere o que falta no PC      (--instalar baixa o que der)
  node reelumen.mjs canal               mostra a configuração do canal (--perguntar responde pelo terminal)
  node reelumen.mjs vozes [provedor]    lista as vozes: ${CAT.vozes.map((v) => v.id).join(', ')}
  node reelumen.mjs amostra             grava uma frase para ouvir     (--provedor edge --voz nome)
  node reelumen.mjs mapas <bioma|tudo>  gera os cenários: semiarido, deserto, verde, neve

UM VÍDEO: node reelumen.mjs <etapa> <projeto> [opções]

  novo     cria projetos/<projeto>/ com os arquivos-modelo  (--tipo historia --roteiro misterio)
  voz      narracao.txt -> narracao.mp3 e os tempos de cada palavra
  quadros  uma foto por plano + trabalho/folha.jpg      (--ts 1.2,8.6 para escolher os instantes)
  previa   540x960 rápida, com som                      -> saida/previa.mp4
  final    1080x1920, com som e teste técnico           -> saida/video.mp4
  confere  repete só o teste do vídeo pronto            (--previa para testar a prévia)
  limpa    apaga as partes e fotos de trabalho/ que dá para gerar de novo
  lista    projetos e o que cada um já tem
  estudio  abre o site local: modelos, luz e filmes ao vivo  (ou dois cliques em ABRIR-ESTUDIO.bat)

  --tudo   ignora o que já estava pronto e desenha tudo de novo
  --n 12   força as amostras (o normal é seguir as configurações do site)`;
let anda = null, motivo = ''; const etapa = (n) => anda?.etapa(n); // o que a página Produção mostra
const sai = (m) => { motivo = m; console.error(m); process.exit(2); };
const roda = (prog, ...a) => { const r = spawnSync(prog, a, { cwd: raiz, windowsHide: true, stdio: 'inherit', env: { ...process.env, PYTHONIOENCODING: 'utf8', REELUMEN_ANDAMENTO: anda ? '1' : '' } }); return r.status ?? 1; };
const py = (f, ...a) => roda('python', path.join('ferramentas', f), ...a), ou = (c, m) => { if (c) sai(`PAROU: ${m}`); };
const render = (...a) => { let c = roda('node', 'ferramentas/render.mjs', projeto, ...a); if (c === 3) { console.log('Tentando mais uma vez de onde parou...'); c = roda('node', 'ferramentas/render.mjs', projeto, ...a.filter((x) => x !== '--tudo')); } ou(c, 'o desenho falhou'); };
function video(final) {
  if (C.voz && !existe(P('narracao.mp3'))) sai(`Falta a voz. Rode: node reelumen.mjs voz ${projeto}`);
  const sem = ['voz', 'efeitos', 'trilha'].filter((k) => !C[k]), mudo3 = sem.length === 3, calado = !C.voz ? ['--sem-voz'] : [];
  const t = final ? '1080x1920' : '540x960', nome = final ? 'video.mp4' : 'previa.mp4', rap = final ? '' : '-rapido'; fs.mkdirSync(P('saida'), { recursive: true });
  etapa('Desenhar'); render('--escala', final ? '2' : '1', ...(final ? [] : ['--rapido', ...(resto.includes('--n') ? [] : ['--n', String(C.amostrasPrevia)])]), ...resto);
  const ehFim = projeto === 'encerramento' || !C.encerramento, enc = path.join(raiz, 'projetos', 'encerramento', 'saida', nome), mudo = P('trabalho', `mudo-${t}${rap}.mp4`), som = P('trabalho', `som-${t}.mp4`), pronto = P('trabalho', `pronto-${t}.mp4`);
  if (!ehFim && !existe(enc)) sai(`O encerramento está ligado, mas falta ${nome} em projetos/encerramento/saida. Faça uma vez: node reelumen.mjs ${cmd} encerramento, ou desligue nas Configurações.`);
  etapa('Som'); ou(py('som.py', projeto, mudo, ehFim ? pronto : som, ...(sem.length ? ['--sem', sem.join(',')] : [])), 'o som falhou'); if (!ehFim) { etapa('Encerramento'); ou(py('final.py', som, enc, pronto, ...(mudo3 ? ['--mudo'] : []), ...(final && C.compressao === 'rapida' ? ['--rapida'] : [])), 'não colou o encerramento'); fs.rmSync(som); }
  etapa('Teste'); const ruim = py('confere.py', pronto, ...calado); if (ruim) sai(`Reprovado. O arquivo ficou em ${path.relative(raiz, pronto)}; ${nome} não foi trocado.`);
  if (existe(P('saida', nome))) fs.copyFileSync(P('saida', nome), P('trabalho', 'anterior-' + nome)); // a versão de antes fica guardada
  for (let i = 0; ; i++) try { fs.renameSync(pronto, P('saida', nome)); break; } catch (e) { if (i > 20) sai(`Não consegui trocar saida/${nome}. Feche o vídeo se estiver aberto e copie de ${path.relative(raiz, pronto)}`); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500); } py('folha.py', P('saida', nome), P('trabalho', final ? 'folha-video.jpg' : 'folha-previa.jpg'));
  console.log(`PRONTO: projetos/${projeto}/saida/${nome} em ${((Date.now() - t0) / 60000).toFixed(1)} min`);
}
const op = (k) => { const i = process.argv.indexOf('--' + k); return i < 0 ? undefined : process.argv[i + 1]; };
if (cmd === 'canal') process.exit(process.argv.includes('--perguntar') ? await pergunta() : mostraCanal());
if (cmd === 'preparar') process.exit(roda('node', 'ferramentas/preparar.mjs', ...process.argv.slice(3)));
if (cmd === 'vozes') { if (projeto && !acha('vozes', projeto)) sai(`Provedor desconhecido. Use: ${CAT.vozes.map((v) => v.id).join(', ')}`); if (projeto) process.exit(py('voz.py', '--listar', '--provedor', projeto)); for (const v of CAT.vozes) console.log(`${v.id.padEnd(12)} ${v.nome}\n${''.padEnd(12)} ${v.preco}${v.chave ? (temChave(v.id) ? '. Chave encontrada' : '. Precisa de chave no .env') : ''}. ${v.nota}\n`); process.exit(0); }
if (cmd === 'amostra') process.exit(py('voz.py', '--amostra', ...process.argv.slice(3)));
if (cmd === 'mapas') process.exit(projeto ? roda('python', path.join('mapas', 'relevo.py'), projeto) : (console.log('Qual? node reelumen.mjs mapas semiarido | deserto | verde | neve | tudo'), 2));
if (cmd === 'lista') { for (const d of fs.readdirSync(path.join(raiz, 'projetos'), { withFileTypes: true })) if (d.isDirectory()) { const p = path.join(raiz, 'projetos', d.name), t = (f, n) => (existe(path.join(p, f)) ? n : '-').padEnd(9); console.log(d.name.padEnd(20), t('narracao.mp3', 'voz'), t('filme.js', 'filme'), t('saida/previa.mp4', 'prévia'), t('saida/video.mp4', 'VÍDEO')); } process.exit(0); }
if (cmd === 'estudio') process.exit(roda('node', 'ferramentas/estudio.mjs', '--fundo', ...process.argv.slice(3)));
if (!projeto || !['novo', 'voz', 'quadros', 'previa', 'final', 'confere', 'limpa'].includes(cmd)) { console.log(AJUDA); process.exit(cmd ? 2 : 0); }
if (!/^[a-z0-9][a-z0-9-]*$/.test(projeto)) sai('Nome de projeto: só minúsculas, números e hífen. Exemplo: casa-de-pedra');
if (cmd === 'novo') { if (existe(P())) sai(`projetos/${projeto} já existe`); const { canal, falta } = leCanal(), tipo = op('tipo') ?? canal?.tipo ?? 'livre', roteiro = op('roteiro') ?? canal?.roteiro ?? 'livre';
  if (!acha('tipos', tipo)) sai(`Tipo de vídeo desconhecido: ${tipo}. Use: ${CAT.tipos.map((x) => x.id).join(', ')}`); if (!acha('roteiros', roteiro)) sai(`Tipo de roteiro desconhecido: ${roteiro}. Use: ${CAT.roteiros.map((x) => x.id).join(', ')}`);
  if (falta.length) console.log('Aviso: o canal ainda não está configurado. Rode: node reelumen.mjs canal\n'); fs.cpSync(path.join(raiz, 'modelo-de-projeto'), P(), { recursive: true }); fs.mkdirSync(P('saida')); fs.writeFileSync(P('video.json'), JSON.stringify({ tipo, roteiro }, null, 1) + '\n'); await mostra(raiz, projeto); console.log(`Criado projetos/${projeto}/ (${acha('tipos', tipo).nome}, roteiro ${acha('roteiros', roteiro).nome})\n1. Preencha STORYBOARD.md e narracao.txt (uma frase por linha)\n2. node reelumen.mjs voz ${projeto}`); process.exit(0); }
if (!existe(P())) sai(`Não existe projetos/${projeto}. Crie com: node reelumen.mjs novo ${projeto}`);
fs.mkdirSync(P('trabalho'), { recursive: true });
const C = config(raiz, projeto), DIF = diferencas(projeto === 'encerramento' ? Object.assign(C, { voz: true }) : C); // configurações do site: estudio/config.json + projetos/<nome>/config.json
if (DIF.length && cmd !== 'limpa') console.log('Configurações em uso: ' + DIF.join(' | '));
const ETAPAS = { voz: ['Voz'], quadros: ['Fotos', 'Folha'], previa: ['Desenhar', 'Som', 'Encerramento', 'Teste'], final: ['Desenhar', 'Som', 'Encerramento', 'Teste'] }[cmd];
if (ETAPAS) { anda = new Andamento(raiz, projeto); anda.comeca(cmd, ETAPAS.filter((e) => e !== 'Encerramento' || (projeto !== 'encerramento' && C.encerramento))); process.on('exit', (c) => anda.termina(c, motivo)); await mostra(raiz, projeto); }
if (cmd === 'voz') etapa('Voz'), ou(py('voz.py', projeto, ...(C.voz ? [] : ['--sem-voz']), ...resto), 'a voz falhou');
if (cmd === 'quadros') { etapa('Fotos'); render(...(resto.includes('--ts') ? [] : ['--ts', 'planos']), ...resto); etapa('Folha'); ou(py('folha.py', P('trabalho', 'quadros'), P('trabalho', 'folha.jpg')), 'a folha falhou'); }
if (cmd === 'previa') video(false);
if (cmd === 'final') video(true);
if (cmd === 'confere') process.exit(py('confere.py', P('saida', resto.includes('--previa') ? 'previa.mp4' : 'video.mp4'), ...(C.voz ? [] : ['--sem-voz'])));
if (cmd === 'limpa') { for (const f of fs.readdirSync(P('trabalho'))) if (/^(partes-|quadros$|mudo-|som-|pronto-|folha)/.test(f)) { fs.rmSync(P('trabalho', f), { recursive: true }); console.log('apagado trabalho/' + f); } }
