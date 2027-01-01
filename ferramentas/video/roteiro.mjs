// CONFERIDOR DE ROTEIRO: mede narracao.txt antes da voz e avisa o que está fraco. Não muda o texto e não impede nada: quem decide é o criador.
// Os alvos de cada receita (duração, segundos sem falha, nomes, "você", ciclos) moram em guias/catalogo.json.
import fs from 'node:fs'; import path from 'node:path'; import { acha, canal, donoDe } from '../canal/canal.mjs'; import { plano } from '../canal/licenca.mjs';
const RITMO = 2.75, LONGA = 18, REPETE = 3; // palavras por segundo com as pausas; palavras numa frase; começos iguais
const le = (f) => { try { return fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''); } catch { return ''; } }, conta = (s, r) => (s.match(r) ?? []).length, palavras = (s) => s.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length;
const P = (s, f = 'giu') => new RegExp(`(?<![\\p{L}])(?:${s})(?![\\p{L}])`, f); // \b do JavaScript não entende acento
// sinais de que algo deu errado: palavra de virada ou verbo de estrago
const FALHA = P('mas|só que|porém|errad[oa]|até que|até [oa]s? [^.]*|e se|sem ele|sem ela|não (?:aguenta|segura|funciona|basta|adianta|cabe|sobe|fecha)|problema|rach\\p{L}*|quebr\\p{L}*|part(?:e|em|iu) ao meio|desab\\p{L}*|arrebent\\p{L}*|derrub\\p{L}*|desmoron\\p{L}*|despenc\\p{L}*|afund\\p{L}*|tomb\\p{L}*|explod\\p{L}*|vaz(?:a|am|ou)|emperr\\p{L}*|derret\\p{L}*|entort\\p{L}*|arranc\\p{L}*|inund\\p{L}*|falh\\p{L}*|estrag\\p{L}*|despedaç\\p{L}*', 'iu');
const NOME = P('ess[ea]s? (?:é|são) (?:[oa]s?|seu|sua)|est[ea]s? (?:é|são) (?:[oa]s?)|se chamam?|chamad[oa]s?|o nome (?:é|del[ea]|disso)', 'iu'), VOCE = P('vocês?');
const FRACA = /^(ol[áa]|oi|fala|e a[íi]|bem-vind|hoje|n?[ea]ste v[íi]deo|nesse v[íi]deo|voc[êe] sabia|voc[êe] j[áa] (imaginou|se perguntou)|vamos|conhe[çc]a|es[st][ea] [ée] [oa]s?|ess[ea] [ée] [oa]s?)(?![\p{L}])/iu, PEDE = P('inscrev\\p{L}*|curt[ae]|deixa? (?:o|seu) like|sig[ao] o canal|compartilh\\p{L}*', 'iu');
const COMUNS = new Set(['o', 'a', 'os', 'as', 'um', 'uma', 'e', 'em', 'no', 'na', 'de', 'do', 'da']);
/** linhas preenchidas na tabela da cadeia; null quando a seção não existe */
function cadeia(md) { const m = /^## Cadeia[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(md); return m && m[1].split(/\r?\n/).filter((l) => /^\|\s*\d+\s*\|/.test(l)).filter((l) => l.split('|').slice(2, 4).every((c) => c.trim())).length; }

export function mede(raiz, projeto) {
  const D = (...a) => path.join(raiz, 'projetos', projeto, ...a), L = le(D('narracao.txt')).split(/\r?\n/).map((x) => x.trim()).filter(Boolean), v = JSON.parse(le(D('video.json')) || '{}'), c = canal(raiz, donoDe(raiz, projeto)), R = acha('roteiros', v.roteiro) ?? acha('roteiros', 'livre'), pt = /^pt/i.test(c?.idioma ?? 'pt'), PL = plano();
  if (!L.length) return null; let voz = null; try { voz = JSON.parse(le(D('frases.json'))); } catch {} // com a voz deste mesmo texto já gravada, o tempo é o real
  const real = voz?.length === L.length && voz.every((x, i) => x.frase === L[i]); let t = 0; const F = L.map((s, i) => { const de = real ? voz[i].inicio : t; t = real ? voz[i].fim : t + palavras(s) / RITMO; return { s, n: palavras(s), de, ate: t }; });
  const dur = t, tudo = L.join(' '), avisos = [], linhas = [`Duração      ${dur.toFixed(0)} s ${real ? '(voz gravada)' : '(estimada)'}, ${L.length} frases, ${palavras(tudo)} palavras`], diz = (x) => avisos.push(x);
  if (PL.segundos && dur > PL.segundos) diz(`O plano ${PL.nome} vai até ${PL.segundos} s. Corte umas ${Math.ceil((dur - PL.segundos) * RITMO)} palavras.`);
  if (R.segundos && dur < R.segundos[0]) diz(`Curto para "${R.nome}", que pede de ${R.segundos.join(' a ')} s. Não encha: aprofunde uma falha ou use uma receita menor.`); if (R.segundos && dur > R.segundos[1]) diz(`Longo para "${R.nome}", que pede de ${R.segundos.join(' a ')} s. Tire a falha mais fraca.`);
  for (const [i, f] of F.entries()) if (f.n > LONGA) diz(`Frase ${i + 1} tem ${f.n} palavras. Divida em duas: "${f.s.slice(0, 60)}..."`);
  const inicio = {}, teto = (p) => (p === 'então' ? REPETE : Math.max(REPETE, Math.round(dur / 25))); for (const f of F) { if (NOME.test(f.s.slice(0, 22))) continue; // "Esse é o..." é o batismo da peça, não repetição
    const p = /[\p{L}]+/u.exec(f.s)?.[0].toLowerCase(); if (p && !COMUNS.has(p)) inicio[p] = (inicio[p] ?? 0) + 1; } for (const [p, n] of Object.entries(inicio)) if (n > teto(p)) diz(`${n} frases começam com "${p}". Deixe no máximo ${teto(p)} e varie as outras.`);
  if (pt) {
    if (FRACA.test(L[0])) diz(`Abertura fraca: "${L[0].slice(0, 60)}". Comece pelo erro, pela imagem impossível ou pelo fato estranho.`); if (PEDE.test(L.at(-1))) diz('A última frase pede inscrição ou curtida. Termine com a virada.');
    const E = F.filter((f) => FALHA.test(f.s)), voce = conta(tudo, VOCE) / dur * 60, nomes = conta(tudo, new RegExp(NOME.source, 'giu')); let vazio = [0, 0]; const fim = Math.max(0, dur - 12), pontos = [0, ...E.map((f) => f.de).filter((x) => x < fim), fim]; for (let i = 1; i < pontos.length; i++) if (pontos[i] - pontos[i - 1] > vazio[1] - vazio[0]) vazio = [pontos[i - 1], pontos[i]]; // os 12 s finais são do fecho
    linhas.push(`Falhas       ${E.length} frases; maior trecho sem nada dar errado: ${(vazio[1] - vazio[0]).toFixed(0)} s`, `"Você"       ${voce.toFixed(1)} por minuto`, `Nomes        ${nomes}`);
    if (R.falha && vazio[1] - vazio[0] > R.falha) diz(`Nada dá errado de ${vazio[0].toFixed(0)} a ${vazio[1].toFixed(0)} s. Ponha uma falha ali: "${R.nome}" pede uma a cada ${R.falha} s, no máximo.`);
    if (R.voce && voce < R.voce) diz(`"Você" aparece ${voce.toFixed(1)} vezes por minuto; o alvo é ${R.voce} ou mais. Ponha a pessoa dentro do problema.`); if (R.nomes && nomes < R.nomes) diz(`${nomes ? `Só ${nomes} peça(s) com nome` : 'Nenhuma peça ganha nome'}; o alvo é ${R.nomes}. Dê o nome depois de explicar: "Esse é o...".`);
  } else linhas.push('Falhas, nomes e "você" só são medidos em português.');
  if (R.ciclos) { const n = cadeia(le(D('STORYBOARD.md'))); if (n !== null) { linhas.push(`Cadeia       ${n} linhas preenchidas no STORYBOARD.md`); if (n < R.ciclos) diz(n ? `A tabela da cadeia tem ${n} falhas; "${R.nome}" pede ${R.ciclos} ou mais. Com menos, use uma receita menor.` : 'A tabela da cadeia está vazia no STORYBOARD.md. Preencha antes de fechar o texto.'); } }
  return { receita: R.nome, linhas, avisos };
}
/** `curto` mostra só os avisos: é o que aparece antes de gravar a voz */
export function mostraRoteiro(raiz, projeto, curto) {
  const r = mede(raiz, projeto); if (!r) { console.log('narracao.txt está vazia'); return 2; } if (curto && !r.avisos.length) return 0;
  console.log(curto ? `ROTEIRO, ${r.avisos.length} aviso(s) (não impedem a gravação):` : `Roteiro de ${projeto}: ${r.receita}\n\n${r.linhas.join('\n')}\n`); console.log(r.avisos.length ? r.avisos.map((x) => `- ${x}`).join('\n') : 'Nenhum aviso.');
  if (!curto) console.log('\nIsto conta palavras, não mede graça. Leia em voz alta e confira:\n- A primeira frase mostra uma cena estranha ou um erro?\n- Cada falha dá para filmar?\n- A última frase muda o sentido do que foi visto?'); return 0;
}
