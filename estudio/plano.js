// Página Plano: mostra Free ou Pro e recebe a chave. A conferência é feita neste PC (ferramentas/canal/licenca.mjs).
import { el, botao, recado, poePlano, selo } from '/estudio/ui.js'; import { manda } from '/estudio/pedidos.js';
export async function telaPlano(alvo) {
  const pinta = (P) => {
    poePlano(P.pro);
    const campo = el('textarea', { rows: 4, spellcheck: false, placeholder: 'REELUMEN-...', 'aria-label': 'Chave do Pro' }), erro = el('p', { className: 'sit erro', role: 'alert' });
    const ativar = botao('Ativar o Pro', async () => { erro.textContent = ''; ativar.disabled = true; try { pinta(await manda('/api/plano', { chave: campo.value })); recado('Pro ativado neste PC'); } catch (e) { erro.textContent = e.message; ativar.disabled = false; } }, { className: 'forte' });
    const cartao = (nome, L, uso) => el('section', { className: 'opcao' }, el('h2', {}, nome), el('p', { className: uso ? 'emuso' : 'sit' }, uso ? 'Em uso' : ' '), el('ul', {}, L.map((x) => el('li', {}, x))));
    alvo.replaceChildren(el('div', { className: 'adicionar plano' }, ...[el('h2', { className: 'titulo' }, 'Reelumen ', selo(), P.pro ? `, de ${P.dono.nome}` : null), P.aviso ? el('p', { className: 'sit erro' }, `A chave guardada não vale mais: ${P.aviso}`) : null,
      el('div', { className: 'opcoes' }, cartao('Free', ['Vídeo em até 720p', 'Suavização de até 2x', '"by Reelumen" pequeno, no canto de baixo', 'Até 30 segundos por vídeo', 'Estúdio 3D básico: fotos em 720p e 3 luzes salvas', 'Ajuda da comunidade'], !P.pro), cartao('Pro', ['Vídeo em até 4K', 'Suavização de até 16x: bordas e sombras mais lisas', "Sem marca d'água", 'Sem limite de duração', 'Estúdio 3D completo: vista explodida, corte, movimento de câmera, qualidade máxima, fotos grandes e luzes sem limite', 'Prioridade no suporte'], P.pro)),
      ...(P.pro ? [el('p', { className: 'sit' }, `Ativado com a chave ${P.dono.id}, de ${P.dono.data.split('-').reverse().join('/')}.`), botao('Remover a chave deste PC', async () => { if (confirm('Voltar ao Reelumen Free neste PC? Guarde a sua chave: ela serve para ativar de novo.')) try { pinta(await manda('/api/plano', { remover: true })); } catch (e) { recado(e.message); } }, { className: 'leve' })]
        : [el('section', { className: 'opcao' }, el('h2', {}, 'Tenho uma chave'), el('p', {}, 'Cole a chave inteira. Ela é conferida neste PC, sem internet.'), campo, erro, el('div', { className: 'botoes' }, ativar))]),
      P.apoie ? el('p', { className: 'sit' }, 'Gostou? ', el('a', { href: P.apoie, target: '_blank', rel: 'noreferrer' }, 'Apoie o projeto'), '.') : null].filter(Boolean)));
  };
  alvo.replaceChildren(el('p', { className: 'sit' }, 'Abrindo...')); try { const P = await manda('/api/plano'); if (alvo.isConnected) pinta(P); } catch (e) { alvo.replaceChildren(el('p', { className: 'sit erro' }, e.message)); }
}
