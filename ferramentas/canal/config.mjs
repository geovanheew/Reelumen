// CONFIGURAÇÕES dos vídeos: a lista abaixo é a única fonte. O site mostra, o reelumen.mjs e o render.mjs obedecem.
//   canais/<id>/config.json        vale para todos os vídeos daquele canal
//   estudio/config.json            vale para todos os canais; o ajuste do canal ganha dele
//   projetos/<nome>/config.json    só o que este vídeo tem de diferente (ganha do geral)
// tempo: quanto o desenho muda em relação ao padrão, medido por ferramentas/video/mede.mjs na placa de vídeo de cada PC (estudio/tempos.json). O campo tempo só vale onde não há medida.
import fs from 'node:fs'; import path from 'node:path'; import { donoDe } from './canal.mjs'; import { plano, cabe } from './licenca.mjs';
export const EXTRA = fs.existsSync(new URL('./final.mjs', import.meta.url)) ? await import('./final.mjs') : null; // extensão local, opcional: não vem no projeto
const liga = (k, rot, padrao, sim, nao, tempo, mais = {}) => ({ k, tipo: 'liga', rot, padrao, sim, nao, tempo, ...mais });
const IGUAL = 'Não muda o tempo';
export const GRUPOS = [
  { nome: 'Qualidade da imagem', visual: true, itens: [
    { k: 'tamanho', visual: false, tipo: 'escolha', rot: 'Tamanho do vídeo final', padrao: 1080, porque: 'O Reelumen Free faz até 720p, qualquer que seja a escolha aqui. YouTube, TikTok e Instagram trabalham bem com 1080p.', ops: [[720, '720p', '720 × 1280. O mais rápido.', 'Cerca de metade do tempo de 1080p'], [1080, '1080p (Pro)', '1080 × 1920. O padrão dos vídeos curtos.', 'Tempo de referência'], [2160, '4K (Pro)', '2160 × 3840. Pede placa de vídeo com memória de sobra.', 'Umas 4 vezes o tempo de 1080p']] },
    { k: 'amostras', tipo: 'escolha', rot: 'Suavização (amostras por quadro)', padrao: 8, porque: 'O Reelumen Free vai até 2x. Cada quadro é desenhado várias vezes e a média vira a imagem. Aqui isso faz mais que um antialiasing: também dá a sombra macia, o borrão de movimento e o desfoque. É o ajuste que mais pesa no tempo. De 4 para baixo, só acelera mais se a compressão do vídeo final estiver em Rápida.', ops: [
      ['auto', 'Automático (Pro)', 'Cada cena testa de 6 a 16 e fica com a menor que não perde qualidade. Mais seguro para interior escuro.', 'De igual a 8 até o tempo de 16, conforme a cena'], [16, '16x (Pro)', 'Sombras e bordas mais limpas.'], [8, '8x (Pro)', 'Boa em quase tudo. Em interior apertado pode aparecer sombra repetida na parede.'], [4, '4x (Pro)', 'Sombra com degraus e borrão picotado em movimento rápido.'], [2, '2x', 'Bordas menos lisas e sombras mais duras.'], [1, 'Desligado', 'Sem suavização: serrilhado, sombra dura, sem borrão e sem desfoque.']] },
    { k: 'resolucao', tipo: 'escolha', rot: 'Tamanho do desenho 3D', padrao: 100, porque: 'O vídeo continua do mesmo tamanho. Abaixo de 100% a cena é desenhada menor e ampliada; legenda e rótulos continuam nítidos.', ops: [[100, '100%', 'Nitidez total.'], [75, '75%', 'Um pouco mais macio; no celular quase não se nota.'], [50, '50%', 'Visivelmente borrado em detalhes finos, como parafusos e folhas.']] },
    { k: 'sombras', tipo: 'escolha', rot: 'Detalhe das sombras', padrao: 'normal', porque: 'Tamanho do mapa de onde as sombras são lidas.', ops: [['alta', 'Alto', 'Sombra mais exata em peça pequena.'], ['normal', 'Normal', 'Bom para quase toda cena.'], ['leve', 'Baixo', 'Contorno da sombra menos preciso.']], tempo: 'Não muda o tempo' },
    liga('sombraCeu', 'Sombra da luz do céu', true, 'Cantos e vãos escurecem de forma natural; interiores ficam escuros como devem.', 'A luz atravessa paredes: a imagem fica chapada e o interior claro demais.'),
    { k: 'plantas', tipo: 'escolha', rot: 'Plantas e capim', padrao: 100, porque: 'Quantidade de folhas, moitas e árvores nos mapas. Não muda vídeos em interior ou só no céu.', ops: [[100, 'Todas', 'Como o agente montou a cena.'], [50, 'Metade', 'Cenário mais ralo.'], [0, 'Nenhuma', 'Só terreno e pedras.']] } ] },
  { nome: 'Efeitos de câmera', visual: true, itens: [
    liga('borrao', 'Borrão de movimento', true, 'Peça rápida deixa rastro, como em câmera de verdade.', 'Cada quadro fica congelado; movimento rápido parece saltar.', IGUAL),
    liga('foco', 'Desfoque de fundo', true, 'O que está fora do foco fica macio e a peça se destaca.', 'Tudo nítido, da frente ao fundo.', IGUAL),
    liga('brilho', 'Brilho em volta das luzes', true, 'Fogo, sol e faíscas espalham luz.', 'Fogo e luzes ficam mais secos.', IGUAL),
    liga('vinheta', 'Bordas escurecidas', true, 'Os cantos escurecem de leve e o olhar vai para o centro.', 'Imagem com o mesmo brilho até a borda.', IGUAL),
    liga('granulado', 'Granulado de filme', true, 'Grão bem fino que evita faixas de cor no céu.', 'Imagem lisa; o céu pode mostrar faixas depois que a rede social comprime.', IGUAL) ] },
  { nome: 'Textos na tela', visual: true, itens: [
    liga('legenda', 'Legenda da narração', true, 'Palavras grandes acompanham a fala.', 'Sem legenda. Quem assiste sem som não entende a fala.', IGUAL),
    liga('rotulos', 'Rótulos e números', true, 'Nomes de peças e números.', 'Só a imagem.', IGUAL) ] },
  { nome: 'Áudio', itens: [
    liga('voz', 'Voz', true, 'Narração com a voz escolhida para o canal.', 'Ninguém narra. O tempo das cenas é calculado pelo tamanho das frases, e a legenda continua se estiver ligada.', 'Só economiza os segundos de gravar a voz.'),
    { k: 'volumeVoz', tipo: 'escolha', rot: 'Volume da voz', padrao: 0, porque: 'Só na mixagem do vídeo: não grava a voz de novo. Os efeitos ficam como estão.', ops: [[0, 'Normal', 'A voz bem à frente de tudo.'], [-3, 'Um pouco mais baixa', 'Voz e efeitos mais próximos. O vídeo inteiro também fica mais baixo.'], [-6, 'Bem mais baixa', 'Em explosão, a fala pode ficar difícil de entender.']], tempo: 'Não muda o tempo' },
    liga('efeitos', 'Efeitos sonoros', true, 'Os sons da pasta sons/, sempre abaixo da voz.', 'Sem efeitos.', 'Não muda o tempo.'),
    liga('trilha', 'Trilha de fundo', true, 'A música de sons/trilha, bem baixa.', 'Sem música.', 'Não muda o tempo.') ] },
  { nome: 'Montagem', itens: [
    { k: 'onde', tipo: 'escolha', rot: 'Onde desenhar o vídeo', padrao: 'pc', porque: 'O 3D, o roteiro, a voz, o som e a montagem são sempre feitos neste PC. Só o desenho dos quadros pode ir para a nuvem. Como preparar: guias/COLAB.md.', ops: [['pc', 'Neste PC', 'Usa a sua placa de vídeo. Não depende da internet.', 'Tempo de referência'], ['colab', 'Google Colab', 'Usa uma placa forte alugada do Google. Gasta unidades do Colab e pede a sua conta do Google.', 'Na L4, cerca de 20 quadros por segundo em 1080p com 8 amostras']] },
    { k: 'placaColab', tipo: 'escolha', rot: 'Placa do Colab', padrao: 'L4', porque: 'Só vale quando o desenho é feito no Google Colab.', ops: [['L4', 'L4', 'A recomendada. Pede plano pago ou unidades compradas.'], ['T4', 'T4', 'Mais fraca e mais barata. Pede a High-RAM, com 8 processadores; se não vier, usa a comum.']], tempo: 'A T4 é mais lenta que a L4' },
    liga('desligarColab', 'Desligar o Colab depois do vídeo final', true, 'A máquina é desligada sozinha quando o vídeo final chega ao PC. Depois da prévia, ela fica ligada à espera do final.', 'A máquina continua ligada, gastando unidades, até você desligar.', IGUAL),
    liga('colabSozinho', 'Encerrar outras máquinas do Colab antes de começar', false, 'Desliga tudo o que estiver ligado na sua conta do Colab, até o que você abriu no navegador.', 'Só mexe na máquina do Reelumen.', IGUAL),
    ...(EXTRA?.itens(liga) ?? []),
    { k: 'compressao', tipo: 'escolha', rot: 'Compressão do vídeo final', padrao: 'normal', porque: 'Quanto o processador se esforça para o arquivo ficar pequeno. Em cena aberta, com capim e folhas, é ele que segura o desenho quando as amostras são 4 ou menos.', ops: [['normal', 'Caprichada', 'Arquivo menor para a mesma imagem.'], ['rapida', 'Rápida', 'Mesma qualidade aos olhos; o arquivo fica maior.']] },
    liga('reaproveitar', 'Reaproveitar cenas prontas', true, 'Cena que não mudou não é desenhada de novo.', 'Desenha tudo do zero, sempre.', 'Desligar deixa muito mais lento ao refazer um vídeo. No primeiro desenho não muda nada.'),
    { k: 'amostrasPrevia', tipo: 'escolha', rot: 'Amostras da prévia', padrao: 5, porque: 'Só para a prévia pequena, de 540 × 960. Não muda o vídeo final.', ops: [[8, '8x (Pro)', 'Prévia bonita.'], [5, '5x (Pro)', 'Boa para conferir as cenas.'], [2, '2x', 'Serrilhada, boa para conferir o ritmo.'], [1, 'Desligado', 'A mais crua.']], tempo: 'Menos amostras, prévia mais rápida' } ] },
  { nome: 'Blender (só nos vídeos feitos com ray tracing)', itens: [
    { k: 'qualidadeBlender', tipo: 'escolha', rot: 'Qualidade do Blender', padrao: 'boa', porque: 'Só vale em vídeo criado com o motor Blender; o Three.js ignora. Para melhorar a imagem, mude primeiro o tamanho desenhado, logo abaixo.', ops: [['rapida', 'Rápida', 'Para testar.'], ['boa', 'Boa', 'Serve para quase tudo.'], ['alta', 'Alta', 'Vidro, metal e cena de destaque.'], ['maxima', 'Máxima', 'Quando não há pressa.']], tempo: 'Quanto maior, mais demora' },
    { k: 'desenhoBlender', tipo: 'escolha', rot: 'Tamanho desenhado pelo Blender', padrao: 720, porque: 'O vídeo sai sempre no tamanho escolhido em Qualidade da imagem. Aqui você decide se a placa desenha nesse tamanho ou menor, para depois ampliar.', ops: [[720, '720, ampliado', 'Mais rápido, um pouco mais macio.'], [1080, '1080, nativo', 'Mais nítido.']], tempo: 'O de 1080 demora umas 2 vezes mais' },
    { k: 'fpsBlender', tipo: 'escolha', rot: 'Quadros por segundo do Blender', padrao: 60, porque: 'Só no Google Colab. Desenhando neste PC, o Blender faz sempre 30.', ops: [[60, '60', 'Movimento mais liso. Metade dos quadros é desenhada e a outra metade é criada a partir dela.'], [30, '30', 'Igual ao Three.js.']], tempo: IGUAL },
    liga('puloBlender', 'Pular quadros que dá para criar', true, 'Só no Google Colab. Onde o movimento é suave, a placa desenha um quadro sim, um não, e o outro é criado. O Blender confere pedaço por pedaço e desenha tudo onde a cópia não ficaria igual.', 'Todos os quadros são desenhados.', 'Desligar deixa mais lento, principalmente em cena calma') ] },
  { nome: 'Site', itens: [liga('abrirSozinho', 'Abrir o site ao começar um vídeo', true, 'A página Produção abre quando o agente começa.', 'O site só abre quando você quiser.', 'Não muda o tempo.')] },
];
const ITENS = GRUPOS.flatMap((g) => g.itens.map((i) => ({ visual: !!g.visual, ...i })));
export const PADRAO = Object.fromEntries(ITENS.map((i) => [i.k, i.padrao])), VISUAIS = ITENS.filter((i) => i.visual && i.k !== 'amostras').map((i) => i.k);
/** devolve só as chaves conhecidas com valores permitidos */
export function limpa(o) { const r = {}; if (!o || typeof o !== 'object') return r; for (const i of ITENS) { const v = o[i.k]; if (v === undefined) continue; if (i.tipo === 'liga' ? typeof v === 'boolean' : i.ops.some(([x]) => x === v)) r[i.k] = v; } return r; }
const le = (f) => { try { return limpa(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch { return {}; } };
export const arquivo = (raiz, projeto, canal) => (canal ? path.join(raiz, 'canais', canal, 'config.json') : projeto ? path.join(raiz, 'projetos', projeto, 'config.json') : path.join(raiz, 'estudio', 'config.json'));
export const proprias = (raiz, projeto, canal) => le(arquivo(raiz, projeto, canal));
export const gerais = (raiz, canal) => { const g = proprias(raiz), c = canal ? proprias(raiz, null, canal) : {}; return { ...g, ...c, ...('abrirSozinho' in g ? { abrirSozinho: g.abrirSozinho } : {}) }; };
/** o que vale de verdade, já dentro do limite do plano */
export function config(raiz, projeto) { const c = { ...PADRAO, ...gerais(raiz, projeto ? donoDe(raiz, projeto) : null), ...(projeto ? proprias(raiz, projeto) : {}) }, p = plano(); for (const k of ['amostras', 'amostrasPrevia']) c[k] = cabe(p, c[k]); return c; }
export function grava(raiz, projeto, o, canal) { const c = limpa(o); fs.writeFileSync(arquivo(raiz, projeto, canal), JSON.stringify(c, null, 1)); return c; }
/** só o que foge do padrão e muda a imagem: entra na digital dos planos, e com tudo no padrão nada é refeito */
export const visuais = (c) => Object.fromEntries(VISUAIS.filter((k) => c[k] !== PADRAO[k]).map((k) => [k, c[k]]));
/** resumo de uma linha do que foge do padrão */
export const diferencas = (c) => ITENS.filter((i) => c[i.k] !== i.padrao && i.k !== 'abrirSozinho').map((i) => `${i.rot}: ${i.tipo === 'liga' ? (c[i.k] ? 'ligado' : 'desligado') : i.ops.find(([v]) => v === c[i.k])[1]}`);
