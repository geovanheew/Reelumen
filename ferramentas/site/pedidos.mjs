// PEDIDOS feitos pelo site: criar projeto a partir de um storyboard, chamar o Claude e rodar as etapas do reelumen.mjs.
// O texto do criador vai sempre para arquivo (PEDIDO.md), nunca para a linha de comando.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { vivo, leJson } from './andamento.mjs'; import { grava } from '../canal/config.mjs'; import { exige, donoDe, CAT, acha, MOTORES } from '../canal/canal.mjs'; import { gravaPostagem } from '../youtube/postagem.mjs'; import { leCenas } from './cenas.mjs';
export const NOME = /^[a-z0-9][a-z0-9-]{0,48}$/, OCULTO = 'ferramentas/site/oculto.mjs', CMDS = ['voz', 'quadros', 'previa', 'final', 'ensaio', 'textos'];
const existe = fs.existsSync, em = (raiz, p, ...a) => path.join(raiz, 'projetos', p, ...a), erro = (m) => Object.assign(new Error(m), { status: 400 });
const checa = (raiz, p) => { if (!NOME.test(p ?? '') || !existe(em(raiz, p))) throw erro('Projeto não encontrado'); };
function ambiente() { // o servidor pode ter nascido dentro de uma conversa do Claude: não repassa as credenciais nem as marcas dela
  const e = { ...process.env }, dentro = !!e.CLAUDECODE; for (const k of Object.keys(e)) if (/^CLAUDE/i.test(k) || (dentro && /^ANTHROPIC/i.test(k))) delete e[k]; return e;
}

// ---------- Claude de linha de comando ----------
let achado, visto = 0;
export function claude() { // devolve [programa, ...argumentos] ou null
  if (Date.now() - visto < 20e3) return achado; visto = Date.now(); achado = null; const t = [];
  if (process.env.REELUMEN_CLAUDE) t.push(process.env.REELUMEN_CLAUDE); t.push(path.join(os.homedir(), '.local', 'bin', 'claude.exe'));
  try { t.push(...execFileSync('where', ['claude'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).split(/\r?\n/).filter(Boolean)); } catch {}
  for (const f of t) { if (/\.(exe)$/i.test(f) && existe(f)) return (achado = [f]); if (/\.m?js$/i.test(f) && existe(f)) return (achado = [process.execPath, f]); if (/\.cmd$/i.test(f)) { const b = path.join(path.dirname(f), 'node_modules', '@anthropic-ai', 'claude-code'); for (const x of [path.join(b, 'bin', 'claude.exe'), path.join(b, 'cli.js')]) if (existe(x)) return (achado = x.endsWith('.js') ? [process.execPath, x] : [x]); } }
  return null;
}
// O agente do site edita a pasta do reelumen e roda só estes comandos (os scripts de modelos/ são os que ele escreve para criar peças). "final" fica de fora: quem aprova é o criador, no botão.
const SHELL = ['node reelumen.mjs roteiro *', 'node reelumen.mjs pronuncia *', 'node reelumen.mjs voz *', 'node reelumen.mjs quadros *', 'node reelumen.mjs ensaio *', 'node reelumen.mjs situacao', 'node reelumen.mjs previa *', 'node reelumen.mjs lista', 'node reelumen.mjs canal', 'node reelumen.mjs canal *', 'node reelumen.mjs mapas *', 'python ferramentas/modelagem/modelo.py *', 'python ferramentas/video/folha.py *', 'python modelos/*'];
// Ler e editar não entram na lista de propósito: o modo acceptEdits já libera isso só dentro desta pasta; pôr "Edit" aqui liberaria o PC inteiro.
const PODE = [...SHELL.flatMap((c) => [`Bash(${c})`, `PowerShell(${c})`])].join(',');
export const frase = (p) => `Leia o AGENTE.md do reelumen e faça o vídeo do projeto "${p}". O meu pedido está em projetos/${p}/PEDIDO.md. A pasta já existe, não rode "novo".`;
const RESTO = ' Respeite o config.json do projeto. Vá até a prévia e pare: o vídeo final eu aprovo pelo site. No fim, diga em poucas linhas o que fez e o que não conferiu.';

const lidos = new Map(); // o registro do agente pode ter muitos MB: lê só o que chegou desde a última vez
export function agente(raiz, p) {
  const a = leJson(em(raiz, p, 'trabalho', 'agente.json')); if (!a) return null; const f = em(raiz, p, 'trabalho', 'agente.jsonl'); let m = lidos.get(f); if (!m || m.inicio !== a.inicio) lidos.set(f, m = { inicio: a.inicio, pos: 0, resto: '', falas: [], sessao: a.sessao ?? null, fim: null });
  try { const h = fs.openSync(f, 'r'); try { const n = fs.fstatSync(h).size - m.pos; if (n > 0) { const b = Buffer.alloc(n); fs.readSync(h, b, 0, n, m.pos); m.pos += n; const l = Buffer.concat([m.sobra ?? Buffer.alloc(0), b]), k = l.lastIndexOf(10); m.sobra = l.subarray(k + 1); for (const x of l.subarray(0, k + 1).toString('utf8').split('\n')) if (x.trim()) entende(m, x); } } finally { fs.closeSync(h); } } catch {}
  if (m.sessao && m.sessao !== a.sessao) { a.sessao = m.sessao; try { fs.writeFileSync(em(raiz, p, 'trabalho', 'agente.json'), JSON.stringify(a)); } catch {} }
  const estado = a.parado ? 'parado' : m.fim ? (m.fim.erro ? 'erro' : 'pronto') : vivo(a.pid) ? 'rodando' : 'erro'; return { estado, inicio: a.inicio, sessao: !!a.sessao, falas: m.falas.slice(-14), resumo: m.fim?.texto ?? (estado === 'erro' ? 'O Claude fechou antes de terminar.' : null) };
}
function entende(m, linha) {
  let o; try { o = JSON.parse(linha); } catch { if (linha.length < 400) m.falas.push({ tipo: 'nota', texto: linha }); return; } if (o.session_id) m.sessao = o.session_id;
  if (o.type === 'assistant') for (const c of o.message?.content ?? []) { if (c.type === 'text' && c.text.trim()) m.falas.push({ tipo: 'fala', texto: c.text.trim().slice(0, 1200) }); if (c.type === 'tool_use') { const i = c.input ?? {}, alvo = i.command ?? i.file_path ?? i.pattern ?? ''; m.falas.push({ tipo: 'acao', texto: `${{ Edit: 'Editando', Write: 'Escrevendo', Read: 'Lendo', Bash: 'Rodando', PowerShell: 'Rodando', Glob: 'Procurando', Grep: 'Procurando' }[c.name] ?? c.name} ${String(alvo).slice(0, 160)}` }); } }
  if (o.type === 'result') m.fim = { erro: !!o.is_error || (o.subtype && o.subtype !== 'success'), texto: String(o.result ?? o.subtype ?? '').slice(0, 4000) }; if (m.falas.length > 200) m.falas.splice(0, 100);
}
export const ocupado = (raiz) => fs.readdirSync(path.join(raiz, 'projetos'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).find((p) => { const a = leJson(em(raiz, p, 'trabalho', 'andamento.json')); return a?.estado === 'rodando' && vivo(a.pid); });

function chama(raiz, p, texto, sessao) {
  const c = claude(); if (!c) throw erro('O Claude de linha de comando não está instalado'); if (agente(raiz, p)?.estado === 'rodando') throw erro('O Claude já está trabalhando neste vídeo');
  fs.mkdirSync(em(raiz, p, 'trabalho'), { recursive: true }); const f = fs.openSync(em(raiz, p, 'trabalho', 'agente.jsonl'), 'w');
  const filho = spawn(process.execPath, [OCULTO, ...c, '-p', texto, '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits', '--allowedTools', PODE, ...(sessao ? ['--resume', sessao] : [])], { cwd: raiz, detached: true, windowsHide: true, stdio: ['ignore', f, f], env: { ...ambiente(), BASH_DEFAULT_TIMEOUT_MS: '3600000', BASH_MAX_TIMEOUT_MS: '3600000' } });
  filho.on('error', () => {}); filho.unref(); fs.closeSync(f); if (!filho.pid) throw erro('Não consegui abrir o Claude'); fs.writeFileSync(em(raiz, p, 'trabalho', 'agente.json'), JSON.stringify({ pid: filho.pid, inicio: Date.now(), sessao: sessao ?? null }));
}
export function cria(raiz, { nome, tipo, estrutura, motor, roteiro, narracao, config, comClaude, canal }) { const dono = exige(raiz, canal);
  if (tipo && !acha('tipos', tipo)) throw erro(`Tipo de vídeo desconhecido. Use: ${CAT.tipos.map((x) => x.id).join(', ')}`); if (estrutura && !acha('roteiros', estrutura)) throw erro(`Tipo de roteiro desconhecido. Use: ${CAT.roteiros.map((x) => x.id).join(', ')}`);
  if (motor && !MOTORES[motor]) throw erro('Motor desconhecido');
  if (!NOME.test(nome ?? '')) throw erro('Nome: só letras minúsculas sem acento, números e hífen'); if (existe(em(raiz, nome))) throw erro(`Já existe um vídeo chamado ${nome}`); roteiro = String(roteiro ?? '').trim(); narracao = String(narracao ?? '').trim(); if (!roteiro && !narracao) throw erro('Escreva o storyboard ou a narração');
  const r = spawnSync(process.execPath, ['reelumen.mjs', 'novo', nome, '--canal', canal, ...(tipo ? ['--tipo', tipo] : []), ...(estrutura ? ['--roteiro', estrutura] : []), ...(motor ? ['--motor', motor] : [])], { cwd: raiz, encoding: 'utf8', windowsHide: true, env: { ...ambiente(), REELUMEN_SEM_ESTUDIO: '1' } }); if (r.status) throw erro((r.stderr || r.stdout || 'não consegui criar a pasta').trim());
  const v = leJson(em(raiz, nome, 'video.json')), c = grava(raiz, nome, config), falas = narracao.split(/\r?\n/).map((x) => x.trim()).filter(Boolean); if (falas.length) fs.writeFileSync(em(raiz, nome, 'narracao.txt'), falas.join('\n') + '\n');
  const som = c.voz === false ? (c.efeitos === false && c.trilha === false ? 'Vídeo sem áudio nenhum. As frases de narracao.txt ainda marcam o tempo das cenas.' : 'Vídeo sem voz: só efeitos e trilha. As frases de narracao.txt ainda marcam o tempo das cenas.') : 'Vídeo com narração.';
  fs.writeFileSync(em(raiz, nome, 'PEDIDO.md'), `# Pedido do criador: ${nome}\n\nEnviado pelo site em ${new Date().toLocaleString('pt-BR')}.\n\n**Canal:** ${dono.nome} (assuntos e regras: node reelumen.mjs canal ${dono.id})\n**Tipo de vídeo:** ${acha('tipos', v.tipo).nome}\n**Tipo de roteiro:** ${acha('roteiros', v.roteiro).nome}\n**Motor:** ${MOTORES[v.motor ?? 'three']}${v.motor && v.motor !== 'three' ? ' (a cena é escrita em filme.py, seguindo guias/BLENDER.md)' : ''}\n**Áudio:** ${som}\n**Narração:** ${falas.length ? 'o criador escreveu; já está em narracao.txt. Não mude o texto sem pedir.' : 'escreva a partir do storyboard, em narracao.txt (o que está lá é só o exemplo do modelo).'}\n\n## Storyboard\n\n${roteiro || '(não enviado: monte as cenas a partir da narração)'}\n`);
  if (comClaude) chama(raiz, nome, frase(nome) + RESTO); return { nome, frase: frase(nome) };
}
/** vídeo em que o criador monta as cenas no site; o agente só escreve e grava a voz */
export function criaCenas(raiz, { nome, canal }) {
  exige(raiz, canal); if (!NOME.test(nome ?? '')) throw erro('Nome: só letras minúsculas sem acento, números e hífen'); if (existe(em(raiz, nome))) throw erro(`Já existe um vídeo chamado ${nome}`);
  const r = spawnSync(process.execPath, ['reelumen.mjs', 'novo', nome, '--canal', canal, '--motor', 'three', '--cenas'], { cwd: raiz, encoding: 'utf8', windowsHide: true, env: { ...ambiente(), REELUMEN_SEM_ESTUDIO: '1' } }); if (r.status) throw erro((r.stderr || r.stdout || 'não consegui criar a pasta').trim()); return { nome };
}
export const fraseDubla = (p) => `As cenas do projeto "${p}" já estão prontas: eu montei no site. Falta só a dublagem. Siga a seção "Dublar cenas prontas" do AGENTE.md. Meu pedido está em projetos/${p}/PEDIDO.md.`;
export function dubla(raiz, p, texto, chamador = claude()) {
  checa(raiz, p); const { dados, falas } = leCenas(raiz, p); if (agente(raiz, p)?.estado === 'rodando') throw erro('O Claude já está trabalhando neste vídeo'); texto = String(texto ?? '').trim().slice(0, 5000); const f = em(raiz, p, 'PEDIDO.md'), n = dados.cenas.reduce((s, c) => s + c.frases, 0);
  fs.appendFileSync(f, `${existe(f) ? '' : `# Pedido do criador: ${p}\n`}\n## Dublagem, pedida em ${new Date().toLocaleString('pt-BR')}\n\nAs ${dados.cenas.length} cenas estão prontas: não mude cenas.json nem filme.js. Escreva narracao.txt com ${n} ${n === 1 ? 'linha' : 'linhas'}, na ordem do STORYBOARD.md${falas ? `. ${falas} ${falas === 1 ? 'cena já tem' : 'cenas já têm'} a fala que eu escrevi: mantenha essas frases como estão` : ''}.\n${texto ? `\nO que eu quero na narração:\n\n${texto}\n` : ''}`);
  if (!chamador) return { frase: fraseDubla(p) }; chama(raiz, p, fraseDubla(p) + ' Pare depois de escrever e conferir o texto: eu leio no site e mando gravar a voz.', null); return { ok: true };
}
export function pede(raiz, p, texto) {
  checa(raiz, p); texto = String(texto ?? '').trim(); const f = em(raiz, p, 'PEDIDO.md'), tinha = existe(f), a = leJson(em(raiz, p, 'trabalho', 'agente.json'));
  if (texto) { if (agente(raiz, p)?.estado === 'rodando') throw erro('Espere o Claude terminar ou pare o trabalho dele antes'); fs.appendFileSync(f, `${tinha ? '' : `# Pedido do criador: ${p}\n`}\n## Ajuste de ${new Date().toLocaleString('pt-BR')}\n\n${texto}\n`); }
  const t = texto ? `Pedi um ajuste no vídeo do projeto "${p}": leia o último "Ajuste" em projetos/${p}/PEDIDO.md e siga o AGENTE.md.` : tinha ? frase(p) : null; if (!t) throw erro('Escreva o que você quer mudar');
  if (claude()) { chama(raiz, p, t + RESTO, texto ? a?.sessao : null); return { ok: true }; } return { frase: t };
}
export function roda(raiz, p, cmd) {
  checa(raiz, p); if (!CMDS.includes(cmd)) throw erro('Etapa desconhecida'); const o = ocupado(raiz); if (o) throw erro(`A placa já está ocupada com ${o}. Espere terminar.`);
  fs.mkdirSync(em(raiz, p, 'trabalho'), { recursive: true }); const f = fs.openSync(em(raiz, p, 'trabalho', 'comando.log'), 'w'), filho = spawn(process.execPath, [OCULTO, process.execPath, 'reelumen.mjs', cmd, p], { cwd: raiz, detached: true, windowsHide: true, stdio: ['ignore', f, f], env: { ...ambiente(), REELUMEN_SEM_ESTUDIO: '1' } }); filho.on('error', () => {}); filho.unref(); fs.closeSync(f); return { ok: true };
}
// O clique do criador no site é o ok dele para este vídeo. O agente do site não tem este comando na lista.
export function publica(raiz, p, o) {
  checa(raiz, p); const a = leJson(em(raiz, p, 'trabalho', 'publicar.json')); if (a?.estado === 'enviando' && vivo(a.pid)) throw erro('Este vídeo já está sendo enviado'); if (existe(em(raiz, p, 'publicado.json'))) throw erro('Este vídeo já foi enviado'); if (!donoDe(raiz, p)) throw erro('Este vídeo não tem canal');
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d:\d\d)$/.exec(o.quando ?? ''), op = o.modo === 'agendar' ? (m ? ['--quando', `${m[3]}/${m[2]}/${m[1]} ${m[4]}`] : (() => { throw erro('Escolha o dia e a hora'); })()) : o.modo === 'agora' ? ['--agora'] : o.modo === 'privado' ? [] : (() => { throw erro('Escolha como publicar'); })(); if (m && o.modo === 'agendar' && new Date(o.quando) - Date.now() < 15 * 60e3) throw erro('Marque para pelo menos 15 minutos à frente'); gravaPostagem(raiz, p, o);
  fs.mkdirSync(em(raiz, p, 'trabalho'), { recursive: true }); const f = fs.openSync(em(raiz, p, 'trabalho', 'publicar.log'), 'w'), filho = spawn(process.execPath, [OCULTO, process.execPath, 'ferramentas/youtube/publicar.mjs', p, ...op, '--enviar'], { cwd: raiz, detached: true, windowsHide: true, stdio: ['ignore', f, f], env: ambiente() }); filho.on('error', () => {}); filho.unref(); fs.closeSync(f); fs.writeFileSync(em(raiz, p, 'trabalho', 'publicar.json'), JSON.stringify({ pid: filho.pid, estado: 'enviando', pct: 0, atual: Date.now() })); return { ok: true };
}
/** manda como rascunho para o TikTok do canal; quem posta é o criador, no aplicativo */
export function publicaTiktok(raiz, p, o) {
  checa(raiz, p); const t = em(raiz, p, 'trabalho'), a = leJson(path.join(t, 'publicar-tiktok.json')); if (a?.estado === 'enviando' && vivo(a.pid)) throw erro('Este vídeo já está sendo enviado'); if (existe(em(raiz, p, 'publicado-tiktok.json')) && !o.denovo) throw erro('Este vídeo já foi mandado para o TikTok'); if (!donoDe(raiz, p)) throw erro('Este vídeo não tem canal');
  fs.mkdirSync(t, { recursive: true }); const f = fs.openSync(path.join(t, 'publicar-tiktok.log'), 'w'), filho = spawn(process.execPath, [OCULTO, process.execPath, 'ferramentas/tiktok/publicar.mjs', p, '--enviar', ...(o.denovo ? ['--de-novo'] : [])], { cwd: raiz, detached: true, windowsHide: true, stdio: ['ignore', f, f], env: ambiente() }); filho.on('error', () => {}); filho.unref(); fs.closeSync(f); fs.writeFileSync(path.join(t, 'publicar-tiktok.json'), JSON.stringify({ pid: filho.pid, estado: 'enviando', pct: 0, atual: Date.now() })); return { ok: true };
}
/** de qual vídeo é a máquina do Colab que está ligada, gastando unidades; null se não há nenhuma. Quem escreve é ferramentas/colab/colab.py */
export const maquina = (raiz) => { try { return fs.readFileSync(path.join(raiz, '.maquina'), 'utf8').trim() || 'outro vídeo'; } catch { return null; } };
export const desliga = (raiz) => new Promise((ok, mal) => { const o = ocupado(raiz); if (o && maquina(raiz) === o) return mal(erro('O Colab está desenhando agora. Pause o vídeo antes de desligar.')); let t = ''; const f = spawn('python', ['ferramentas/colab/colab.py', 'desligar'], { cwd: raiz, windowsHide: true, env: { ...ambiente(), PYTHONIOENCODING: 'utf8' } }); for (const x of [f.stdout, f.stderr]) x.on('data', (b) => { t += b; }); f.on('error', () => mal(erro('Não achei o Python'))).on('close', (c) => (c ? mal(erro(t.trim().slice(-300) || 'Não consegui desligar o Colab')) : ok({ ok: true }))); });
export function para(raiz, p, oque) {
  checa(raiz, p); const f = em(raiz, p, 'trabalho', oque === 'agente' ? 'agente.json' : 'andamento.json'), a = leJson(f); if (!a?.pid || !vivo(a.pid)) return { ok: true };
  const nome = spawnSync('tasklist', ['/FI', `PID eq ${a.pid}`, '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true }).stdout ?? ''; if (!/^"(node|claude)\.exe"/i.test(nome.trim())) throw erro('Esse processo não é mais do reelumen'); // o Windows reaproveita números de processo
  if (oque === 'agente') fs.writeFileSync(f, JSON.stringify({ ...a, parado: true })); spawnSync('taskkill', ['/PID', String(a.pid), '/T', '/F'], { windowsHide: true }); return { ok: true };
}
