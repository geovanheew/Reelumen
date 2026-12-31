// O QUE ESTÁ ACONTECENDO: traduz trabalho/andamento.json em frases simples para a página Produção.
import { el } from '/estudio/ui.js';
const roda = (a) => a?.estado === 'rodando', atual = (a) => a.etapas.findLast((e) => e.ini && !e.fim), hora = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, relogio = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const pronta = (x) => x.igual || x.feitos >= x.i1 - x.i0;
/** nome da etapa -> [o que é, para que serve, título enquanto roda] */
export const etapaDe = (nome, p) => ({
  Voz: p.voz ? ['Gravar a voz', 'Transforma cada frase do roteiro em fala e marca o instante de cada palavra.', 'Gravando a voz'] : ['Calcular os tempos', 'Sem narração: a duração de cada frase sai do tamanho dela.', 'Calculando os tempos'],
  Fotos: ['Tirar uma foto de cada cena', 'Serve para achar defeito antes de gastar tempo com o vídeo.', 'Tirando fotos das cenas'],
  Folha: ['Montar a folha', 'Junta as fotos numa página só.', 'Montando a folha de fotos'],
  Desenhar: ['Desenhar as cenas', 'Desenha o vídeo quadro por quadro, 30 para cada segundo. É a parte mais demorada.', 'Desenhando as cenas'],
  Som: ['Juntar o som', `Mistura ${p.voz ? 'a voz, os efeitos e a música' : 'os efeitos e a música'}, acerta o volume e põe no vídeo.`, 'Juntando o som'],
  Teste: ['Testar o arquivo', 'Procura tela preta, imagem parada, volume errado e defeito no arquivo.', 'Testando o vídeo pronto'],
}[nome] ?? [nome, '', nome]);

// ---------- o que a voz diz em cada cena ----------
const guarda = new Map(), leia = async (u) => { try { const r = await fetch(u); return r.ok ? await r.json() : null; } catch { return null; } };
export function falasDe(p) { // devolve o que já tem e busca o resto; a página pergunta de novo a cada segundo
  const k = `${p.tem.tempos}|${p.andamento?.inicio}|${!!p.andamento?.desenho}`, g = guarda.get(p.nome); if (g?.k === k) return g.L; const novo = { k, L: g?.L ?? [] }; guarda.set(p.nome, novo); if (!p.tem.tempos) return novo.L;
  (async () => { const v = '?v=' + encodeURIComponent(k), L = [...await leia(`/projetos/${p.nome}/frases.json${v}`) ?? []], s = p.andamento?.desenho && p.andamento.cmd !== 'voz' ? await leia(`/projetos/${p.nome}/trabalho/sons.json${v}`) : null; for (const f of s?.falas ?? []) for (const x of await leia(`/projetos/${f.pasta}/frases.json${v}`) ?? []) L.push({ frase: x.frase, inicio: x.inicio + f.em, fim: x.fim + f.em }); novo.L = L; })(); return novo.L;
}
const fala = (L, x, fps) => { const a = x.i0 / fps, z = x.i1 / fps; let m = null, k = .15; for (const f of L) { const s = Math.min(z, f.fim) - Math.max(a, f.inicio); if (s > k) { k = s; m = f; } } return m?.frase ?? ''; };

/** { titulo, linhas, k }: a resposta para "o que ele está fazendo?" */
function agora(p, L) {
  const a = p.andamento, d = a.desenho, N = d?.planos.length ?? 0, ok = d ? d.planos.filter(pronta).length : 0;
  if (!roda(a)) {
    if (a.estado === 'pronto') return { titulo: { voz: p.voz ? 'Voz pronta' : 'Tempos prontos', quadros: 'Fotos prontas', ensaio: 'Ensaio pronto', textos: 'Textos e som refeitos', previa: 'Prévia pronta para você assistir', final: 'Vídeo final pronto' }[a.cmd] ?? 'Pronto', linhas: [{ voz: p.voz ? 'Ouça a narração antes de seguir para as cenas.' : 'O próximo passo é montar as cenas.', quadros: 'A folha com todas as cenas está no fim desta página.', ensaio: 'As fotos são pequenas de propósito: servem para achar erro. A folha está no fim desta página.', textos: 'Assista aqui embaixo.', previa: 'Assista aqui embaixo. Se gostar, aprove para fazer o vídeo final.', final: `O arquivo para postar é projetos/${p.nome}/saida/video.mp4.` }[a.cmd]] };
    const g = N ? `${ok} de ${N} cenas estão guardadas e não serão desenhadas de novo.` : ''; return { mal: a.estado === 'erro', titulo: a.estado === 'erro' ? 'Parou com erro' : 'Pausado', linhas: [g, a.cmd === 'previa' || a.cmd === 'final' ? 'Para seguir de onde parou, use o botão Continuar.' : 'Para seguir, use o mesmo botão de novo.'] };
  }
  const e = atual(a)?.nome, [, serve, faz] = etapaDe(e, p); if (!e) return { titulo: 'Começando', linhas: ['Lendo o projeto e as configurações.'] };
  if (e === 'Fotos' && d) return { titulo: `Tirando a foto ${Math.min(d.feitos + 1, d.falta)} de ${d.falta}`, linhas: [serve], k: d.feitos / Math.max(1, d.falta) };
  if (e !== 'Desenhar') return { titulo: faz, linhas: [a.detalhe, serve] };
  if (!d) return a.detalhe ? { titulo: 'Preparando o desenho', linhas: [a.detalhe] } : { titulo: 'Abrindo o filme', linhas: ['Lê as cenas e compara com as que já estão prontas, para desenhar só o que mudou.'] };
  if (a.detalhe && !d.feitos) return { titulo: 'Preparando o desenho', linhas: [a.detalhe] };
  if (d.blender) return { titulo: d.feitos >= d.falta ? 'Dando o acabamento' : 'Desenhando o vídeo', linhas: [a.detalhe], k: d.feitos / Math.max(1, d.falta) };
  if (d.feitos >= d.falta) return { titulo: 'Colando as cenas', linhas: ['Todas as cenas estão desenhadas. Falta juntar uma na outra, num vídeo só.'], k: 1 };
  const i = Math.max(0, d.plano), x = d.planos[i], t = x.i1 - x.i0, fps = d.fps || 30, f = fala(L, x, fps);
  return { titulo: `Desenhando a cena ${i + 1} de ${N}`, fala: f, linhas: [a.detalhe, `Trecho de ${hora(x.i0 / fps)} a ${hora(x.i1 / fps)} do vídeo. Quadro ${n(Math.min(t, x.feitos + 1))} de ${n(t)} desta cena.`, x.n > 1 && `Cada quadro é desenhado ${x.n} vezes e vira uma imagem só: é isso que deixa a borda lisa e o movimento suave.`], k: x.feitos / t };
}
const n = (x) => Math.round(x).toLocaleString('pt-BR');
export function painelAgora(p, L) {
  const o = agora(p, L), b = o.k === undefined ? null : el('div', { className: 'barra-cena', role: 'progressbar', 'aria-label': 'Andamento desta parte', 'aria-valuenow': String(Math.round(o.k * 100)) }); b?.style.setProperty('--k', `${o.k * 100}%`);
  return el('div', { className: 'fazendo' + (roda(p.andamento) ? ' roda' : '') + (o.mal ? ' mal' : '') }, el('h3', {}, o.titulo), o.fala ? el('p', { className: 'fala' }, `A voz diz: “${o.fala}”`) : null, o.linhas.filter(Boolean).map((x) => el('p', {}, x)), b);
}
/** etapas, uma por linha: o que cada uma faz e, depois de pronta, o resultado */
export function painelEtapas(p, dur) {
  const a = p.andamento, d = a.desenho, igual = d ? d.planos.filter((x) => x.igual).length : 0, novas = d ? d.planos.length - igual : 0;
  return el('ol', { className: 'etapas' }, a.etapas.map((x) => { const vai = x.ini && !x.fim, [nome, serve] = etapaDe(x.nome, p), c = x.falhou ? 'mal' : x.fim ? 'ok' : vai ? (roda(a) ? 'vai' : a.estado === 'erro' ? 'mal' : 'pausa') : '';
    const cenas = x.nome === 'Desenhar' && x.fim && d?.planos.length ? `${novas ? `${novas} ${novas === 1 ? 'cena desenhada' : 'cenas desenhadas'}` : 'Nenhuma cena mudou'}${igual ? `, ${igual} ${igual === 1 ? 'aproveitada' : 'aproveitadas'}` : ''}.` : '';
    return el('li', { className: c }, el('i', { 'aria-hidden': 'true' }, c === 'mal' ? '✕' : c === 'ok' ? '✓' : c === 'vai' ? '●' : c === 'pausa' ? '‖' : '○'), el('b', {}, nome), el('small', {}, x.nota || cenas || serve), el('span', {}, x.fim ? dur((x.fim - x.ini) / 1000) : vai ? (roda(a) ? 'agora' : a.estado === 'erro' ? 'parou aqui' : 'pausado aqui') : 'depois')); }));
}
/** [[instante, texto]] do mais novo para o mais velho */
export function historia(p, L) {
  const a = p.andamento, d = a?.desenho, H = []; if (!a) return H; H.push([a.inicio, { voz: 'Começou a gravar a voz', quadros: 'Começou a tirar as fotos', ensaio: 'Começou o ensaio', textos: 'Começou a refazer os textos', previa: 'Começou a prévia', final: 'Começou o vídeo final' }[a.cmd] ?? 'Começou']);
  const igual = d?.planos.filter((x) => x.igual).length; if (igual) H.push([a.etapas[0]?.ini ?? a.inicio, `${igual} ${igual === 1 ? 'cena não mudou e foi aproveitada' : 'cenas não mudaram e foram aproveitadas'}`]);
  d?.planos.forEach((x, i) => { if (x.fim) { const f = fala(L, x, d.fps || 30); H.push([x.fim, `Cena ${i + 1} pronta${f ? `: “${f}”` : ''}`]); } });
  for (const e of a.etapas) if (e.fim && !e.falhou && (e.nota || e.nome !== 'Desenhar')) H.push([e.fim, `${etapaDe(e.nome, p)[0]}: pronto. ${e.nota ?? ''}`.trim()]); else if (e.fim && !e.falhou) H.push([e.fim, 'Todas as cenas prontas e coladas']);
  if (a.fim) H.push([a.fim, a.estado === 'pronto' ? 'Terminou' : a.estado === 'erro' ? 'Parou com erro' : 'Foi pausado']); return H.map((x, i) => [...x, i]).sort((x, y) => y[0] - x[0] || y[2] - x[2]);
}
export function painelHistoria(H, tudo, alterna) { return [el('h2', {}, 'O que já foi feito'), el('ol', { className: 'historia' }, (tudo ? H : H.slice(0, 5)).map(([t, x]) => el('li', {}, el('time', {}, relogio(t)), el('span', {}, x)))), H.length > 5 ? el('button', { type: 'button', className: 'leve', onclick: alterna }, tudo ? 'Mostrar só os últimos' : `Mostrar tudo (${H.length})`) : null]; }
