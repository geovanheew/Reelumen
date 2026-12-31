// CANAL: quem é o canal, que vídeo ele faz, que roteiro segue e que voz usa. Fica em canal.json, na raiz, e não vai para o GitHub.
// As escolhas possíveis (tipos, roteiros e vozes) moram em guias/catalogo.json; o site, a voz e este arquivo leem de lá.
import fs from 'node:fs'; import path from 'node:path'; import readline from 'node:readline/promises'; import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), ARQ = path.join(raiz, 'canal.json');
export const CAT = JSON.parse(fs.readFileSync(path.join(raiz, 'guias', 'catalogo.json'), 'utf8'));
export const COR = '#ffc23d', acha = (lista, id) => CAT[lista].find((x) => x.id === id);
const ids = (l) => CAT[l].map((x) => x.id).join(', '), texto = (x) => typeof x === 'string' && x.trim() !== '';

/** devolve { canal, falta }: canal é null se o arquivo não existe; falta é a lista do que precisa ser corrigido */
export function leCanal() {
  if (!fs.existsSync(ARQ)) return { canal: null, falta: ['canal.json ainda não existe'] };
  let c; try { c = JSON.parse(fs.readFileSync(ARQ, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return { canal: null, falta: ['canal.json tem erro de escrita: ' + e.message] }; }
  if (!c || typeof c !== 'object' || Array.isArray(c)) return { canal: null, falta: ['canal.json precisa ser um objeto, como em canal.exemplo.json'] };
  const falta = [], v = c.voz ?? {}; if (!texto(c.nome)) falta.push('"nome": o nome do canal'); if (!texto(c.tema)) falta.push('"tema": o assunto do canal');
  if (!acha('tipos', c.tipo)) falta.push(`"tipo": use um destes: ${ids('tipos')}`); if (!acha('roteiros', c.roteiro)) falta.push(`"roteiro": use um destes: ${ids('roteiros')}`);
  if (c.segundos !== undefined && !(c.segundos >= 5 && c.segundos <= 600)) falta.push('"segundos": um número de 5 a 600');
  if (c.visual?.cor && !/^#[0-9a-f]{6}$/i.test(c.visual.cor)) falta.push('"visual.cor": uma cor como #ffc23d');
  if (!acha('vozes', v.provedor)) falta.push(`"voz.provedor": use um destes: ${ids('vozes')}`); else if (!texto(v.voz) && !acha('vozes', v.provedor).padrao) falta.push(`"voz.voz": escolha uma com: node reelumen.mjs vozes ${v.provedor}`);
  if (v.ritmo !== undefined && !/^[+-]\d{1,2}%$/.test(v.ritmo)) falta.push('"voz.ritmo": algo como +6% ou -5%'); if (v.pausa !== undefined && !(v.pausa >= 0 && v.pausa <= 3)) falta.push('"voz.pausa": segundos, de 0 a 3');
  return { canal: c, falta };
}
export const cor = () => { const c = leCanal().canal?.visual?.cor; return /^#[0-9a-f]{6}$/i.test(c ?? '') ? c : COR; };

/** chaves do .env ou do ambiente: diz só se existem, nunca o valor */
export function temChave(provedor) {
  const p = acha('vozes', provedor); if (!p?.chave) return true; let e = ''; try { e = fs.readFileSync(path.join(raiz, '.env'), 'utf8'); } catch {}
  return p.chave.every((k) => process.env[k] || new RegExp(`^\\s*${k}\\s*=\\s*\\S+`, 'm').test(e));
}
export function resumo() {
  const { canal: c, falta } = leCanal(); if (!c) return { pronto: false, falta }; const v = acha('vozes', c.voz?.provedor);
  return { pronto: !falta.length, falta, nome: c.nome, tema: c.tema, tipo: c.tipo, roteiro: c.roteiro, voz: v ? `${c.voz.voz || v.padrao} (${v.nome.split(' (')[0]})` : null, chave: v ? temChave(v.id) : true };
}

const PERGUNTAS = [
  'Qual é o nome do canal e sobre o que ele fala?', 'Para quem são os vídeos, em que idioma e com quantos segundos?',
  `Que tipo de vídeo?\n${CAT.tipos.map((t) => `     ${t.id.padEnd(20)}${t.resumo}`).join('\n')}`, `Que tipo de roteiro?\n${CAT.roteiros.map((t) => `     ${t.id.padEnd(20)}${t.resumo}`).join('\n')}`,
  `Que voz?\n${CAT.vozes.map((t) => `     ${t.id.padEnd(20)}${t.nome}. ${t.preco}.`).join('\n')}`, 'Que visual (realista, limpo, colorido...) e que cor de destaque?', 'Quer um convite no fim de todo vídeo? Qual frase?', 'O que nunca pode aparecer?'];
export function mostraCanal() {
  const { canal: c, falta } = leCanal();
  if (!c) { console.log(`${falta[0]}\n\nPara configurar, responda (a IA pergunta isto por você, seguindo o AGENTE.md):\n`); PERGUNTAS.forEach((p, i) => console.log(`  ${i + 1}. ${p}`)); console.log('\nPara responder aqui mesmo no terminal: node reelumen.mjs canal --perguntar'); return 1; }
  const r = resumo(); console.log(`Canal:    ${c.nome ?? '?'}\nTema:     ${c.tema ?? '?'}\nTipo:     ${acha('tipos', c.tipo)?.nome ?? '?'}\nRoteiro:  ${acha('roteiros', c.roteiro)?.nome ?? '?'}\nVoz:      ${r.voz ?? '?'}`);
  if (falta.length) { console.log('\nFalta corrigir em canal.json:\n' + falta.map((f) => '  - ' + f).join('\n')); return 1; }
  if (!r.chave) { console.log(`\nFalta a chave da voz. Copie .env.exemplo como .env e preencha: ${acha('vozes', c.voz.provedor).chave.join(', ')}`); return 1; } console.log('\nTudo certo.'); return 0;
}
export async function pergunta() {
  if (!process.stdin.isTTY) { console.error('Este modo precisa de um terminal de verdade. Pelo chat, a IA pergunta e escreve o canal.json.'); return 2; }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout }), q = async (t, d = '') => (await rl.question(`${t}${d ? ` [${d}]` : ''}: `)).trim() || d;
  const escolhe = async (t, l) => { console.log(`\n${t}`); CAT[l].forEach((x, i) => console.log(`  ${i + 1}. ${x.nome}: ${x.resumo ?? `${x.preco}. ${x.nota}`}`)); for (;;) { const n = +(await q('Número', '1')); if (CAT[l][n - 1]) return CAT[l][n - 1]; } };
  try {
    if (fs.existsSync(ARQ) && !/^s/i.test(await q('Já existe um canal.json. Trocar? (s/n)', 'n'))) return 0; const obriga = async (t) => { for (;;) { const r = await q(t); if (r) return r; } };
    const c = { nome: await obriga('Nome do canal'), tema: await obriga('Sobre o que ele fala'), publico: await q('Para quem são os vídeos', 'público geral'), idioma: await q('Idioma', 'pt-BR'), tipo: (await escolhe('Tipo de vídeo', 'tipos')).id, roteiro: (await escolhe('Tipo de roteiro', 'roteiros')).id };
    c.segundos = Math.min(600, Math.max(5, +(await q('\nDuração em segundos', '45')) || 45)); c.tom = await q('Jeito de falar', 'direto e curioso'); c.visual = { estilo: await q('Visual', 'realista'), cor: COR }; const v = await escolhe('Voz', 'vozes'); c.voz = { provedor: v.id, voz: v.padrao, ritmo: '+6%', pausa: .48, ...(v.modelo ? { modelo: v.modelo } : {}) };
    c.encerramento = await q('\nConvite no fim dos vídeos (vazio = nenhum)'); c.regras = []; fs.writeFileSync(ARQ, JSON.stringify(c, null, 2) + '\n'); console.log(`\nSalvo em canal.json. Ouça e troque a voz com: node reelumen.mjs vozes ${v.id}\n`);
  } finally { rl.close(); } return mostraCanal();
}
