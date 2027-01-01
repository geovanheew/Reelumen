// CANAIS: quem é cada canal, que vídeo ele faz, que roteiro segue e que voz usa. Ficam em canais/, que não vai para o GitHub.
//   canais/<id>/canal.json      nome, tema, tipo, roteiro, voz... (o formato está em guias/canal.exemplo.json)
//   canais/<id>/config.json     os ajustes de vídeo daquele canal
//   canais/ativo.json           o último canal aberto e o principal (o primeiro criado)
//   projetos/<nome>/canal.json  de quem é o vídeo; sem esse arquivo, é do canal principal
// As escolhas possíveis (tipos, roteiros e vozes) moram em guias/catalogo.json; o site, a voz e este arquivo leem de lá.
import fs from 'node:fs'; import path from 'node:path'; import readline from 'node:readline/promises'; import { fileURLToPath } from 'node:url';
const AQUI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CAT = JSON.parse(fs.readFileSync(path.join(AQUI, 'guias', 'catalogo.json'), 'utf8')), COR = '#ffc23d', acha = (lista, id) => CAT[lista].find((x) => x.id === id);
/** com que programa as cenas são desenhadas. Fica em video.json; sem o campo, é o Three.js */
export const MOTORES = Object.assign(Object.create(null), { three: 'Three.js', cycles: 'Blender Cycles, com ray tracing', eevee: 'Blender EEVEE' });
export const motorDe = (raiz, projeto) => { const m = le(path.join(raiz, 'projetos', projeto, 'video.json'))?.motor; return MOTORES[m] ? m : 'three'; };
export const ID = /^[a-z0-9][a-z0-9-]{0,40}$/, apoio = (projeto) => /^encerramento(-|$)/.test(projeto); // projetos de apoio não contam como vídeo do canal
const ids = (l) => CAT[l].map((x) => x.id).join(', '), texto = (x) => typeof x === 'string' && x.trim() !== '', erro = (m) => Object.assign(new Error(m), { status: 400 });
const le = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch { return null; } }, poe = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 2) + '\n');
const D = (raiz, ...a) => path.join(raiz, 'canais', ...a), marca = (raiz) => le(D(raiz, 'ativo.json')) ?? {};
const linhas = (v) => [...new Set((Array.isArray(v) ? v : String(v ?? '').split(/\r?\n/)).map((x) => String(x).trim().slice(0, 200)).filter(Boolean))].slice(0, 40), linha = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const nomeia = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36).replace(/-+$/, '') || 'canal';
const livre = (raiz, nome) => { const b = nomeia(nome); let id = b; for (let i = 2; fs.existsSync(D(raiz, id)); i++) id = `${b}-${i}`; return id; };

/** lista do que precisa ser corrigido num canal */
function confere(c) {
  const falta = [], v = c.voz ?? {}; if (!texto(c.nome)) falta.push('"nome": o nome do canal'); if (!texto(c.tema)) falta.push('"tema": o assunto do canal');
  if (!acha('tipos', c.tipo)) falta.push(`"tipo": use um destes: ${ids('tipos')}`); if (!acha('roteiros', c.roteiro)) falta.push(`"roteiro": use um destes: ${ids('roteiros')}`);
  if (c.segundos !== undefined && !(c.segundos >= 5 && c.segundos <= 600)) falta.push('"segundos": um número de 5 a 600');
  for (const k of ['assuntos', 'regras']) if (c[k] !== undefined && !Array.isArray(c[k])) falta.push(`"${k}": uma lista, como em guias/canal.exemplo.json`);
  if (c.motor !== undefined && !MOTORES[c.motor]) falta.push(`"motor": use um destes: ${Object.keys(MOTORES).join(', ')}`);
  if (c.horario !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(c.horario)) falta.push('"horario": uma hora como 18:00');
  if (c.visual?.cor && !/^#[0-9a-f]{6}$/i.test(c.visual.cor)) falta.push('"visual.cor": uma cor como #ffc23d'); falta.push(...confereVoz(v)); return falta;
}
function confereVoz(v) {
  const falta = []; if (!acha('vozes', v.provedor)) falta.push(`"voz.provedor": use um destes: ${ids('vozes')}`); else if (!texto(v.voz) && !acha('vozes', v.provedor).padrao) falta.push(`"voz.voz": escolha uma com: node reelumen.mjs vozes ${v.provedor}`);
  if (v.voz && !/^[\w-]{1,80}$/.test(v.voz)) falta.push('"voz.voz": o nome tem letras que não podem'); if (v.ritmo !== undefined && !/^[+-]\d{1,2}%$/.test(v.ritmo)) falta.push('"voz.ritmo": algo como +6% ou -5%'); if (v.pausa !== undefined && !(v.pausa >= 0 && v.pausa <= 3)) falta.push('"voz.pausa": segundos, de 0 a 3'); return falta;
}
function migra(raiz) { // a primeira versão tinha um canal só, em canal.json na raiz
  const velho = path.join(raiz, 'canal.json'); if (fs.existsSync(D(raiz)) || !fs.existsSync(velho)) return; const c = le(velho); if (!c || typeof c !== 'object' || Array.isArray(c)) return; const id = nomeia(String(c.nome ?? '')); fs.mkdirSync(D(raiz, id), { recursive: true }); fs.renameSync(velho, D(raiz, id, 'canal.json')); poe(D(raiz, 'ativo.json'), { ativo: id, principal: id });
}
export function canais(raiz) {
  migra(raiz); if (!fs.existsSync(D(raiz))) return []; const p = marca(raiz).principal;
  return fs.readdirSync(D(raiz), { withFileTypes: true }).filter((x) => x.isDirectory() && ID.test(x.name) && fs.existsSync(D(raiz, x.name, 'canal.json'))).map((x) => {
    let c, falta; try { c = JSON.parse(fs.readFileSync(D(raiz, x.name, 'canal.json'), 'utf8').replace(/^\uFEFF/, '')); if (!c || typeof c !== 'object' || Array.isArray(c)) throw new Error('precisa ser um objeto, como em guias/canal.exemplo.json'); falta = confere(c); } catch (e) { c = {}; falta = [`canal.json tem erro de escrita: ${e.message}`]; }
    return { ...c, id: x.name, nome: texto(c.nome) ? c.nome : x.name, assuntos: linhas(Array.isArray(c.assuntos) ? c.assuntos : []), regras: linhas(Array.isArray(c.regras) ? c.regras : []), horario: /^([01]\d|2[0-3]):[0-5]\d$/.test(c.horario) ? c.horario : '18:00', falta };
  }).sort((a, b) => (b.id === p) - (a.id === p) || a.nome.localeCompare(b.nome));
}
export const canal = (raiz, id) => canais(raiz).find((c) => c.id === id) ?? null;
export const exige = (raiz, id) => canal(raiz, id) ?? (() => { throw erro('Canal não encontrado'); })();
export const principal = (raiz) => { const l = canais(raiz), p = marca(raiz).principal; return (l.find((c) => c.id === p) ?? l[0])?.id ?? null; };
export const ativo = (raiz) => { const l = canais(raiz), a = marca(raiz).ativo; return (l.find((c) => c.id === a) ?? l[0])?.id ?? null; };
export function poeAtivo(raiz, id) { exige(raiz, id); poe(D(raiz, 'ativo.json'), { principal: principal(raiz), ativo: id }); return { ativo: id }; }
const guardado = (raiz, id) => le(D(raiz, id, 'canal.json')) ?? {};
/** cria (sem id) ou atualiza um canal pelo site: mexe só nos campos enviados e mantém o resto do arquivo */
export function gravaCanal(raiz, id, o) {
  if (id) exige(raiz, id); const era = id ? guardado(raiz, id) : { idioma: 'pt-BR', tipo: 'livre', roteiro: 'livre', segundos: 45, voz: { provedor: 'edge', voz: acha('vozes', 'edge').padrao, ritmo: '+6%', pausa: .48 } }, c = { ...era };
  for (const [k, n] of [['nome', 100], ['tema', 300], ['publico', 600], ['tom', 300]]) if (o[k] !== undefined) c[k] = linha(o[k], n); for (const k of ['assuntos', 'regras']) if (o[k] !== undefined) c[k] = linhas(o[k]);
  for (const k of ['tipo', 'roteiro', 'horario']) if (o[k] !== undefined) c[k] = o[k]; if (o.segundos !== undefined) c.segundos = Number(o.segundos); if (o.cor !== undefined) c.visual = { ...c.visual, cor: o.cor };
  if (!texto(c.nome)) throw erro('Escreva o nome do canal'); if (!texto(c.tema)) throw erro('Escreva sobre o que o canal fala'); const falta = confere(c); if (falta.length) throw erro('Corrija ' + falta[0]);
  if (canais(raiz).some((x) => x.id !== id && x.nome.toLowerCase() === c.nome.toLowerCase())) throw erro('Já existe um canal com esse nome');
  if (!id) { id = livre(raiz, c.nome); const p = principal(raiz); fs.mkdirSync(D(raiz, id), { recursive: true }); poe(D(raiz, 'ativo.json'), { ativo: id, principal: p ?? id }); } poe(D(raiz, id, 'canal.json'), c); return canal(raiz, id);
}
export function gravaVoz(raiz, id, o) {
  exige(raiz, id); const p = acha('vozes', o.provedor), c = guardado(raiz, id), v = { provedor: o.provedor, voz: String(o.voz || p?.padrao || ''), ritmo: o.ritmo ?? c.voz?.ritmo ?? '+6%', pausa: Number(o.pausa ?? c.voz?.pausa ?? .48), ...(p?.modelo ? { modelo: (c.voz?.provedor === p.id && c.voz.modelo) || p.modelo } : {}), ...Object.fromEntries(['limite', 'jeito', 'firmeza', 'tomPorBloco'].filter((k) => c.voz?.[k] !== undefined).map((k) => [k, c.voz[k]])) };
  const falta = confereVoz(v); if (falta.length) throw erro(p && !v.voz ? 'Escolha uma voz' : 'Corrija ' + falta[0]); poe(D(raiz, id, 'canal.json'), { ...c, voz: v }); return canal(raiz, id);
}
export const donoDe = (raiz, projeto) => { const c = le(path.join(raiz, 'projetos', projeto, 'canal.json'))?.canal; return c && ID.test(c) && fs.existsSync(D(raiz, c, 'canal.json')) ? c : principal(raiz); };
export function poeDono(raiz, projeto, id) { exige(raiz, id); poe(path.join(raiz, 'projetos', projeto, 'canal.json'), { canal: id }); return { canal: id }; }
export const videosDe = (raiz, id) => fs.readdirSync(path.join(raiz, 'projetos'), { withFileTypes: true }).filter((x) => x.isDirectory() && !apoio(x.name) && x.name !== 'trabalho' && donoDe(raiz, x.name) === id).map((x) => x.name);
export function tiraCanal(raiz, id) { const c = exige(raiz, id), n = videosDe(raiz, id).length; if (n) throw erro(`${c.nome} ainda tem ${n} vídeo${n > 1 ? 's' : ''}. Passe para outro canal antes de remover.`); const p = principal(raiz); fs.rmSync(D(raiz, id), { recursive: true }); const novo = p === id ? canais(raiz)[0]?.id : p; poe(D(raiz, 'ativo.json'), { ativo: novo ?? null, principal: novo ?? null }); }

export const cor = (raiz, projeto) => { const c = canal(raiz, projeto ? donoDe(raiz, projeto) : ativo(raiz))?.visual?.cor; return /^#[0-9a-f]{6}$/i.test(c ?? '') ? c : COR; };
/** chaves do .env ou do ambiente: diz só se existem, nunca o valor */
export function temChave(provedor) {
  const p = acha('vozes', provedor); if (!p?.chave) return true; let e = ''; try { e = fs.readFileSync(path.join(AQUI, '.env'), 'utf8'); } catch {}
  return p.chave.every((k) => process.env[k] || new RegExp(`^\\s*${k}\\s*=[ \\t]*\\S+`, 'm').test(e));
}
const nomeVoz = (v) => { const p = acha('vozes', v?.provedor); return p ? `${v.voz || p.padrao || '?'} (${p.nome.split(' (')[0]})` : '?'; };
/** o vídeo foi gravado com uma voz que não é mais a do canal? devolve as duas, ou null. Voz escolhida só para aquele vídeo não conta */
export function outraVoz(raiz, projeto) { const g = le(path.join(raiz, 'projetos', projeto, 'voz.json')), v = canal(raiz, donoDe(raiz, projeto))?.voz; if (!g || g.fixa || !v || (g.provedor === v.provedor && g.voz === (v.voz || acha('vozes', v.provedor)?.padrao))) return null; return { gravada: nomeVoz(g), escolhida: nomeVoz(v) }; }

const PERGUNTAS = [
  'Qual é o nome do canal e sobre o que ele fala?', 'Para quem são os vídeos, em que idioma e com quantos segundos?',
  `Que tipo de vídeo?\n${CAT.tipos.map((t) => `     ${t.id.padEnd(20)}${t.resumo}`).join('\n')}`, `Que tipo de roteiro?\n${CAT.roteiros.map((t) => `     ${t.id.padEnd(20)}${t.resumo}`).join('\n')}`,
  `Que voz?\n${CAT.vozes.map((t) => `     ${t.id.padEnd(20)}${t.nome}. ${t.preco}.`).join('\n')}`, 'Que visual (realista, limpo, colorido...) e que cor de destaque?', 'O que nunca pode aparecer?'];
/** o que o agente lê antes de sugerir temas: o canal e os vídeos que já existem nele, para não repetir */
export function mostraCanal(raiz, id = ativo(raiz), memorias = () => []) {
  const l = canais(raiz), c = l.find((x) => x.id === id);
  if (!c && l.length) { console.log(`Não existe o canal "${id}". Canais: ${l.map((x) => x.id).join(', ')}`); return 1; }
  if (!c) { console.log(`${fs.existsSync(path.join(raiz, 'canal.json')) ? 'canal.json tem erro de escrita: compare com guias/canal.exemplo.json' : 'Nenhum canal ainda'}\n\nPara configurar, responda (a IA pergunta isto por você, seguindo o AGENTE.md, ou use Adicionar canal no site):\n`); PERGUNTAS.forEach((p, i) => console.log(`  ${i + 1}. ${p}`)); console.log('\nPara responder aqui mesmo no terminal: node reelumen.mjs canal --perguntar'); return 1; }
  const lista = (t, x) => (x.length ? `\n${t}\n${x.map((y) => '  - ' + y).join('\n')}\n` : ''), feitos = videosDe(raiz, id).map((n) => { let t = ''; try { t = fs.readFileSync(path.join(raiz, 'projetos', n, 'POSTAGEM.md'), 'utf8').match(/^## Título[ \t]*\r?\n+([^#\r\n].*)/m)?.[1]?.trim() ?? ''; } catch {} return `${n}${t ? `: ${t}` : ''}`; });
  console.log(`Canal:    ${c.nome} (${c.id})\nTema:     ${c.tema ?? '?'}\nTipo:     ${acha('tipos', c.tipo)?.nome ?? '?'}\nRoteiro:  ${acha('roteiros', c.roteiro)?.nome ?? '?'}\nVoz:      ${nomeVoz(c.voz)}${c.publico ? `\nPúblico:  ${c.publico}` : ''}${c.tom ? `\nTom:      ${c.tom}` : ''}${l.length > 1 ? `\nOutros:   ${l.filter((x) => x.id !== id).map((x) => `${x.nome} (${x.id})`).join(', ')}` : ''}`);
  let mem = [], falhaMem = ''; try { mem = memorias(raiz, c.id).map((m) => `${m.titulo}: ${m.descricao ?? ''}`); } catch (e) { falhaMem = e.message; }
  console.log(lista('Assuntos (toda ideia precisa caber em um deles):', c.assuntos) + lista('Regras:', c.regras) + lista('MEMÓRIA, vídeos já feitos (compare antes de sugerir ideia ou escrever roteiro; não repita o tema nem a explicação):', mem) + lista('Vídeos que já existem (não repetir o tema):', feitos));
  if (falhaMem) { console.log(`Falta corrigir: ${falhaMem}`); return 1; }
  if (c.falta.length) { console.log(`Falta corrigir em canais/${c.id}/canal.json:\n` + c.falta.map((f) => '  - ' + f).join('\n')); return 1; }
  if (!temChave(c.voz.provedor)) { console.log(`Falta a chave da voz. Copie .env.exemplo como .env e preencha: ${acha('vozes', c.voz.provedor).chave.join(', ')}`); return 1; } console.log('Tudo certo.'); return 0;
}
export async function pergunta(raiz) {
  if (!process.stdin.isTTY) { console.error('Este modo precisa de um terminal de verdade. Pelo chat, a IA pergunta e escreve o canal.json.'); return 2; }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout }), q = async (t, d = '') => (await rl.question(`${t}${d ? ` [${d}]` : ''}: `)).trim() || d; let id;
  const escolhe = async (t, l) => { console.log(`\n${t}`); CAT[l].forEach((x, i) => console.log(`  ${i + 1}. ${x.nome}: ${x.resumo ?? `${x.preco}. ${x.nota}`}`)); for (;;) { const n = +(await q('Número', '1')); if (CAT[l][n - 1]) return CAT[l][n - 1]; } };
  try {
    const L = canais(raiz); if (L.length && !/^s/i.test(await q(`Já existe: ${L.map((x) => x.nome).join(', ')}. Criar mais um canal? (s/n)`, 'n'))) return 0; const obriga = async (t) => { for (;;) { const r = await q(t); if (r) return r; } };
    const c = { nome: await obriga('Nome do canal'), tema: await obriga('Sobre o que ele fala'), publico: await q('Para quem são os vídeos', 'público geral'), idioma: await q('Idioma', 'pt-BR'), tipo: (await escolhe('Tipo de vídeo', 'tipos')).id, roteiro: (await escolhe('Tipo de roteiro', 'roteiros')).id };
    c.segundos = Math.min(600, Math.max(5, +(await q('\nDuração em segundos', '45')) || 45)); c.tom = await q('Jeito de falar', 'direto e curioso'); c.visual = { estilo: await q('Visual', 'realista'), cor: COR }; const v = await escolhe('Voz', 'vozes'); c.voz = { provedor: v.id, voz: v.padrao, ritmo: '+6%', pausa: .48, ...(v.modelo ? { modelo: v.modelo } : {}) };
    c.regras = []; if (L.some((x) => x.nome.toLowerCase() === c.nome.toLowerCase())) { console.error('Já existe um canal com esse nome.'); return 2; } id = livre(raiz, c.nome); const p = principal(raiz); fs.mkdirSync(D(raiz, id), { recursive: true }); poe(D(raiz, id, 'canal.json'), c); poe(D(raiz, 'ativo.json'), { ativo: id, principal: p ?? id }); console.log(`\nSalvo em canais/${id}/canal.json. Ouça e troque a voz com: node reelumen.mjs vozes ${v.id}\n`);
  } finally { rl.close(); } return mostraCanal(raiz, id);
}
