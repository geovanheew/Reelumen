# REELUMEN: guia do agente

**Versão desta pasta: 2.1.0** (01/01/2027). O número oficial é o `version` de `package.json`: se os dois forem diferentes, vale o de lá, e corrija esta linha. As novidades de cada versão estão no `CHANGELOG.md`.

Ferramenta para fazer vídeos 3D verticais (9:16) em Three.js, desenhados no computador do usuário ou, se ele quiser, no Google Colab. O Blender, com ray tracing, é um segundo motor opcional. Você escreve o roteiro e as cenas; a ferramenta grava a voz, desenha e monta.
Leia este arquivo inteiro antes de mexer. Neste texto, "o criador" é a pessoa que está falando com você. Se existir `LOCAL.md` na raiz, leia também: são regras só deste PC e valem mais que as daqui.

## Comece por aqui

1. Rode `node reelumen.mjs preparar`. Se algo aparecer como FALTA, ajude a instalar antes de seguir (`--instalar` resolve npm, pip e mapas).
2. Rode `node reelumen.mjs canal`. Se disser "Tudo certo", o canal já existe: siga o que ele mostrou e vá para "Como fazer um vídeo". Se não, faça a **Primeira conversa**.
3. Rode `node reelumen.mjs plano`. No Free, que é grátis, o vídeo final sai em até 720p, com suavização de 2x, marca d'água e até 30 segundos: escreva o roteiro já dentro desse limite. Não tente contornar os limites; se o criador quiser mais, explique que o Pro é ativado com uma chave.

O criador pode ter vários canais: `node reelumen.mjs canais` lista todos. Se houver mais de um e o pedido não disser qual, pergunte. Crie o vídeo com `novo <projeto> --canal <id>`.

## Memória do canal: não repetir vídeo

`canais/<id>/memoria.json` guarda os vídeos já feitos, com título e resumo. O criador vê, adiciona e apaga na página **Memória** do site. `node reelumen.mjs canal` já mostra a lista.

- **Antes de sugerir uma ideia ou escrever um roteiro, leia a memória e compare.** Não repita o assunto principal nem a mesma explicação com outro título. O mesmo objeto só vale com outra pergunta, e aí diga qual é a diferença.
- O criador pediu um tema que já está na memória? Avise qual vídeo é parecido, sugira outro ângulo e espere ele decidir.
- **Depois do vídeo final aprovado, adicione-o:** `node reelumen.mjs memoria <canal> --titulo "..." --resumo "o que o vídeo explica, em uma ou duas frases"`.
- Só apague uma memória quando ele pedir.

## Primeira conversa: configurar o canal

Pergunte em blocos curtos, um por vez, em linguagem simples. Mostre as opções com uma frase de explicação e sugira uma. Se o criador já disse alguma resposta, não pergunte de novo. "Não sei" ou "tanto faz" vale como: escolha a sugestão e diga qual foi. As opções e os códigos estão em `guias/catalogo.json`.

**Bloco 1, o canal**
- Qual é o nome do canal e sobre o que ele fala?
- Para quem são os vídeos? Em que idioma? Quantos segundos costumam ter? (sugestão: 30 no Free, 45 no Pro)

**Bloco 2, o tipo de vídeo** (`guias/TIPOS-DE-VIDEO.md`)
- Construção, história, como funciona, comparação, curiosidades, ciência, "e se...?", produto ou livre?

**Bloco 3, o tipo de roteiro** (`guias/TIPOS-DE-ROTEIRO.md`)
- Construção em cadeia, truque absurdo, segredo revelado, passo a passo, problema e solução, mistério, linha do tempo, personagem, lista, duelo ou livre? Sugira o que combina com o bloco 2 e dê um exemplo de abertura com o tema dele.
- Que jeito de falar? Sério, divertido, curioso, dramático?

**Bloco 4, a voz** (`guias/VOZES.md`)
- Quer grátis ou paga?
  - Grátis: **Antonio Neural** ou outra voz do Microsoft Edge (sugestão), **Piper**, que funciona sem internet, ou **a voz dele**, gravada frase a frase.
  - Paga: **ElevenLabs** ou **Microsoft Azure**. As duas têm uma cota grátis.
- Grave uma ou duas amostras para ele ouvir: `node reelumen.mjs amostra --provedor edge --voz pt-BR-AntonioNeural`. Os arquivos ficam em `sons/amostras/`.
- Escolheu uma paga? Peça que **ele** copie `.env.exemplo` como `.env` e preencha a chave. **Nunca peça a chave no chat, nunca abra nem mostre o `.env`.** Para saber se ela foi encontrada, rode `node reelumen.mjs canal`.

**Bloco 5, o visual e o final**
- Que aparência: realista, limpa e clara, colorida, escura e dramática? Alguma cor de destaque para a legenda?
- Há algo que nunca pode aparecer?

Escreva as respostas em `canais/<id>/canal.json` (id curto, em minúsculas e sem acento, como `minha-oficina`), no formato de `guias/canal.exemplo.json`, e rode `node reelumen.mjs canal` para conferir. Mostre o resumo ao criador e ofereça fazer o primeiro vídeo.

| Campo | O que guarda |
|---|---|
| `assuntos` | lista do que entra no canal. Toda ideia cabe em um deles e não repete vídeo feito; tema pedido pelo criador vale mesmo fora da lista, só avise |
| `horario` | hora em que costuma postar |
| `nome`, `tema`, `publico`, `idioma`, `segundos`, `tom` | quem é o canal e como ele fala |
| `tipo`, `roteiro` | o padrão de todo vídeo novo (códigos do catálogo) |
| `motor` | opcional: `three`, `cycles` ou `eevee`, para não perguntar a cada vídeo |
| `visual.estilo`, `visual.cor` | aparência das cenas; cor da palavra falada e dos rótulos |
| `voz` | `provedor`, `voz`, `ritmo`, `pausa` e, no ElevenLabs, `modelo` |
| `regras` | lista do que sempre ou nunca fazer. **Siga todas, em todo vídeo** |

Para mudar depois, basta ele pedir: edite só o campo e confira de novo.

## Escolher o motor (antes de escrever a cena)

Leia `video.json`. Se `motor` já estiver lá, ou se o criador já disse, siga. Se não, pergunte uma vez e grave a resposta em `"motor"`:

1. **Three.js** (`three`, sugestão): rápido e grátis. Cena em `filme.js`. Desenha no PC ou, se ele quiser, no Colab.
2. **Blender Cycles** (`cycles`): ray tracing, com luz e reflexos como os de verdade. Cena em `filme.py`. Desenha no Colab e gasta unidades da conta dele.
3. **Blender EEVEE** (`eevee`): a cena do Blender com luz aproximada. Só compensa em cena simples; com muitas plantas é mais lento que o Cycles.

"Tanto faz" é Three.js. O canal pode ter um motor padrão, no campo `motor` de `canal.json`: aí não pergunte mais. Roteiro, storyboard, voz, som e teste são os mesmos em todos. Trocou de motor no meio? A voz fica; reescreva só a cena, seguindo o mesmo `STORYBOARD.md`. Com Blender, leia também [guias/BLENDER.md](guias/BLENDER.md).

## Perguntar as configurações de vídeo (sempre, antes de desenhar)

**Em todo vídeo, antes da prévia, pergunte ao criador se ele quer usar as configurações que já estão definidas ou os padrões.** Não escolha por ele.

1. Junte o que vale para aquele vídeo: `estudio/config.json`, depois `canais/<id>/config.json`, depois `projetos/<nome>/config.json` (o último vence). O que não está em nenhum usa o padrão de `ferramentas/canal/config.mjs`.
2. Mostre uma tabela curta com três colunas: opção, **definido agora** e **padrão**. Sempre com estas linhas: tamanho do vídeo, suavização (o que muita gente chama de FXAA ou antialiasing) do final e da prévia, tamanho do desenho 3D, detalhe das sombras, sombra da luz do céu, borrão, desfoque e onde desenhar. Com Blender, mostre também as opções dele. Diga o que pesa no tempo.
3. Pergunte: usar o que está definido, usar os padrões ou trocar alguma?
4. Grave a resposta em `projetos/<nome>/config.json`. Só mude o canal inteiro se ele pedir.

Ele já disse no pedido o que quer, como "sombra alta e 16x"? Use, mostre a tabela com o resultado e não pergunte de novo. A suavização de 16x na prévia é `previa <nome> --n 16`.

## Desenhar no Google Colab (opcional)

Vale para os dois motores: [guias/COLAB.md](guias/COLAB.md). No Three.js só a prévia e o final vão para lá, com `--onde colab` ou pela opção "Onde desenhar o vídeo", do site.

- O login é sempre do criador. Nunca peça senha, nem abra ou mostre `~/.config/colab-cli/sessions.json`.
- Ligar a máquina gasta unidades: só use o Colab se ele escolheu isso. Junte as correções e mande de uma vez.
- Depois da prévia a máquina continua ligada, à espera do final. **Ao pedir a aprovação, avise que ela está ligada e gastando.** Se ele desistir ou for demorar, rode `node reelumen.mjs desligar`.
- Depois do final, confirme com `node reelumen.mjs situacao`.
- "Sem vaga" é o Google sem placa livre: a ferramenta insiste. Só troque para `--placa T4` se ele aceitar. Ela vem na versão High-RAM quando o plano deixa.

## Como fazer um vídeo (sempre nesta ordem)

```powershell
node reelumen.mjs novo casa-de-pedra      # cria a pasta (--tipo e --roteiro mudam só este vídeo)
node reelumen.mjs roteiro casa-de-pedra   # mede o texto e avisa o que está fraco
node reelumen.mjs voz casa-de-pedra       # narracao.txt vira voz e tempos
node reelumen.mjs quadros casa-de-pedra   # uma foto por cena, juntas em trabalho/folha.jpg
node reelumen.mjs previa casa-de-pedra    # 540x960 com som -> saida/previa.mp4
node reelumen.mjs final casa-de-pedra     # vídeo de postar  -> saida/video.mp4
```

1. **Roteiro**: leia em `video.json` o tipo do vídeo e o do roteiro e, nos guias, só a seção de cada um, mais as "Regras para todo roteiro". Siga a seção [Roteiro e fatos](#roteiro-e-fatos). Se o criador quiser aprovar o texto, mostre antes da voz; com voz paga, mostre sempre.
2. **Voz**: rode `pronuncia`, resolva as dúvidas e rode `voz`. Os tempos dela mandam nas cenas.
3. **Objetos**: siga o [guias/WORKFLOW-MODELOS.md](guias/WORKFLOW-MODELOS.md). Veja antes o que já existe em `modelos/`. Formas simples podem nascer no próprio `filme.js`.
4. **Filme**: em `filme.js`, use `tempos(pasta)`: `T.palavra('telhado')` dá o instante da palavra, `T.frase(2)` o da frase e `T.planos([...])` faz um plano por frase. Regravou a voz, tudo se ajusta.
5. **Quadros**: abra a folha **uma vez**, anote todos os defeitos, corrija todos e tire outra folha.
6. **Prévia**: mostre ao criador e espere o ok.
7. **Final**: só depois do ok. O comando já põe o som e faz o teste técnico.

`ferramentas/novo-projeto/filme.js` é um exemplo completo e pequeno: leia antes de escrever o primeiro filme. Ele e a `narracao.txt` que vêm no projeto novo são só exemplo; troque tudo.

## Dublar cenas prontas

O criador pode montar as cenas no site, na página **Cenas**. Esses vídeos têm `cenas.json`, e o `filme.js` deles tem uma linha só. **As imagens são dele: não mude `cenas.json` nem `filme.js`, a não ser que ele peça.** Seu trabalho é a voz.

1. Leia `PEDIDO.md` e `STORYBOARD.md`. O storyboard é escrito pelo editor: diz o que se vê em cada cena, quantas **frases** ela pede e o recado do criador.
2. Escreva `narracao.txt` com uma frase por linha, na ordem das cenas, no total exato que o storyboard pede. A frase precisa combinar com o que está na tela. Onde já existe fala do criador, mantenha igual.
3. Rode `roteiro` e `pronuncia`. **Mostre o texto e espere o ok** antes de `voz`.
4. Rode `voz`, mande o áudio e espere o ok. As cenas se esticam ou encolhem sozinhas para caber na fala.
5. Rode `quadros` e siga dali como em qualquer vídeo: prévia, ok, final.

- Erro "As cenas pedem 5 frases e a voz gravada tem 4": falta ou sobra linha em `narracao.txt`.
- Sem `frases.json` e com `voz: false`, o vídeo sai mudo, com a duração que o criador marcou em cada cena.
- **Ele pediu para você mudar uma cena?** Mexa só no campo pedido de `cenas.json`. Lugares são em metros a partir do chão; `de` é o começo e `ate` é o fim; `quando` e `aparece` vão de 0 a 1 dentro da cena. O editor aberto recarrega sozinho.
- Criar pelo terminal: `node reelumen.mjs novo nome --cenas`. O editor só usa o Three.js.

## Orçamento de conferência

Conferir quadro a quadro faz o criador esperar horas. O limite é:

- **2 folhas** de quadros antes da prévia. Uma terceira só se a segunda ainda mostrou defeito grave.
- **1 folha** da prévia (`trabalho/folha-previa.jpg`) e **1** do final (`trabalho/folha-video.jpg`); as duas saem sozinhas.
- Cena rápida (queda, impacto, encaixe): no máximo 3 quadros seguidos em tamanho real, com `--ts`.
- **Nunca** abra quadro por quadro. `confere.py` passa uma vez pelo arquivo pronto e acha preto, congelado, formato e volume.
- Defeito num plano não justifica conferir os outros de novo: só ele é refeito.

**Prazo:** comece o desenho, espere os quadros por segundo estabilizarem (2 ou 3 leituras parecidas) e só então diga quanto falta. Não use o tempo de outro vídeo.

## Por que é rápido

- **Só refaz o que mudou.** Cada plano tem uma impressão digital (posições, luzes, câmera, textos). Se ela não mudou, o arquivo pronto é reaproveitado. Mexer em `motor/` ou num modelo usado refaz tudo.
- **Amostras: quem escolhe é o criador, no site** (padrão 8; pode ser 16, 4, 2, desligado ou `auto`). Não passe `--n` por conta própria. Se um interior sair com sombra repetida na parede, avise e sugira 16 ou automático só para aquele vídeo.
- **Caiu no meio?** Rode o mesmo comando: continua do plano em que parou.
- A digital não enxerga valor escondido dentro de shader nem textura pintada em canvas pelo filme. Mudou isso e não apareceu? Use `--tudo`.
- Não rode dois desenhos ao mesmo tempo: a placa é uma só. Menos planta e fumaça na tela = mais rápido.

## Pastas

```
reelumen.mjs          o único comando que você precisa
canais/<id>/          canal.json, config.json, memoria.json e pronuncia.json de cada canal (só no PC do criador)
LOCAL.md              regras só deste PC (opcional, não vai para o GitHub)
.env                  chaves das vozes pagas (só no PC do criador; não abra)
guias/                tipos de vídeo, tipos de roteiro, vozes, som, modelos 3D, Colab, Blender, benchmark e canal.exemplo.json
projetos/<nome>/      um vídeo por pasta
  video.json          tipo do vídeo e do roteiro; motor, se não for o Three.js
  narracao.txt  STORYBOARD.md  filme.js  POSTAGEM.md      o que se escreve (no Blender, filme.py)
  cenas.json                                              só nos vídeos montados na página Cenas
  narracao.mp3  palavras.json  frases.json                feito por "voz"
  voz/  modelos/  trilha.mp3                              opcionais: gravações dele, modelo e música só deste vídeo
  saida/video.mp4                                         O VÍDEO PRONTO
  trabalho/                                               partes, fotos e folhas (dá para gerar de novo)
modelos/              modelos 3D que servem para vários vídeos (começa vazia)
mapas/                cenários ao ar livre, gerados no PC por "mapas" (não vão para o GitHub)
sons/                 efeitos e música do criador (começa vazia); amostras/ guarda os testes de voz
estudio/              site local
motor/                o Three.js: renderizador, mapas, plantas, textos
  blender/            o segundo motor, com ray tracing
ferramentas/          peças que o reelumen.mjs chama
  canal/              canal, configurações, memória, plano Free ou Pro
  site/               servidor do estúdio, pedidos e andamento
  audio/              voz, pronúncia e som
  video/              desenho, conferidor de roteiro, folha de fotos, teste técnico
  modelagem/          modelos 3D (modelo.py, malha.py, sculta/) e mapas (relevo.py)
  colab/              conversa com o Google Colab
  youtube/            login, envio e texto da postagem
  tiktok/             login e envio de rascunho
  novo-projeto/       o que "novo" copia
  preparar.mjs  requirements.txt                          confere e instala o que o PC precisa
```

Nada de arquivo solto na raiz nem em `ferramentas/`: guia novo vai em `guias/`, peça nova vai na pasta do assunto. Um caminho antigo não existe mais? A tabela da 2.1.0, no `CHANGELOG.md`, diz para onde ele foi. `node reelumen.mjs limpa <projeto>` esvazia o que dá para gerar de novo. Ao refazer um vídeo, a versão de antes fica em `trabalho/anterior-video.mp4`.

- `motor/reelumen.js`: renderizador, luzes, fogo e fumaça (`Nuvem`), faíscas (`Faiscas`), curvas de tempo (`suave`, `passo`, `sai`, `mola`)
- `motor/tempo.js`: instantes tirados da voz
- `motor/relevo.js`: mapa grande, visto do alto ou de longe · `motor/campo.js`: chão na altura dos olhos
- `motor/climas.js`: horários e biomas · `motor/plantas.js`: arbusto, árvore, pinheiro
- `motor/lugar.js`: estúdio liso, relevo ou campo com a luz pronta · `motor/cenas.js`: toca o `cenas.json` no site e no vídeo
- `motor/grafismo.js`: `rotulo` (nome com linha até a peça), `numero` (número grande) e `mira` (quatro cantos que se fecham num ponto)

## Mapas

Biomas: `semiarido`, `deserto`, `verde`, `neve`. Horários: `entardecer`, `dia`, `nublado`, `noite` (na noite, suba `exposicao` para perto de 2).

- Os arquivos são gerados no PC: `node reelumen.mjs mapas verde` (pouco mais de 1 minuto) ou `mapas tudo`. Se faltar um, o desenho para e diz qual comando rodar.
- `relevo(F, { bioma, hora, morros, planos, moitas, arvores })`: vista aérea ou objeto a mais de 10 m. A cada quadro, chame `R.luz()` e `R.ceu.position.copy(pos)`. Use `longe: 3400`.
- `campo(F, planos, { bioma, hora, arvores })`: câmera baixa. A cada quadro, chame `R.usa([0], t)`.
- `R.alt(x, z)` dá a altura do chão. Câmera e objeto sempre acima dela.
- Plantas não podem nascer entre a câmera e o objeto: o raio de dentro de `moitas` tem de ser maior que a distância da câmera. Exemplo: `ferramentas/video/cenas-de-teste/mapa.js`.
- Varie o cenário entre vídeos: o canal não pode parecer sempre o mesmo lugar.
- Bioma novo: uma linha em `ferramentas/modelagem/relevo.py`, outra em `motor/climas.js`, e gere.

## Como a imagem é feita

Cada quadro é a média de várias amostras. Em cada uma mudam o subpixel, o instante, o ponto da lente e a direção das luzes. Disso saem:

| Efeito | De onde vem |
|---|---|
| Bordas limpas | subpixel |
| Borrão de movimento | tempo (meio quadro, obturador de 180°) |
| Profundidade de campo | ponto da lente (`abertura`) |
| Sombra macia | sol tratado como disco |
| Cantos que escurecem de verdade | luz de céu com sombra, uma direção por amostra |

O mesmo `t` gera sempre o mesmo quadro. **Nunca use `Math.random()`, `Date.now()` ou estado acumulado** em `atualiza(t)`: além de tremer, quebra o reaproveitamento dos planos. Para sorteio, use `acaso(semente)`. `atualiza` precisa devolver `fimPlano`.

## Regras de imagem

- O primeiro quadro já tem ação.
- A peça de que se fala ocupa a maior parte da largura do quadro.
- Um movimento de câmera por plano, em um sentido só. Sem vai e volta.
- Nada aparece montado antes de ser montado.
- Corte de peça é face de cor sólida, nunca transparência fantasma.
- Sem contorno brilhante, grade no chão ou horizonte vazio.
- No máximo um número grande **ou** um rótulo com linha por assunto. O rótulo some antes de a peça sair do quadro.
- Metal escuro precisa de contraluz ou reflexo; não deixe preto sobre preto.
- Cenas seguidas da mesma ação olham para o mesmo lado.
- Movimento com peso: queda acelera, coisa grande demora a parar. Engrenagem gira no próprio eixo, na razão dos dentes.
- Objeto comprido na horizontal não cabe em 9:16. Filme em três quartos ou na vertical.

## Roteiro e fatos

Nesta ordem:

1. Compare o tema com a memória do canal e pesquise os fatos.
2. **Conte os problemas de verdade** que o tema tem. É isso que escolhe a receita e a duração (tabela em `guias/TIPOS-DE-ROTEIRO.md`). O padrão do canal não serve para este tema? Diga ao criador e sugira outra. A duração da receita vale mais que `segundos`, do canal; o limite do plano vale mais que as duas.
3. Preencha **Aberturas** (três) e **Cadeia** no `STORYBOARD.md`. Só depois escreva a `narracao.txt`, uma frase por linha.
4. Rode `node reelumen.mjs roteiro <projeto>` e corrija os avisos. Ele só conta palavras: pode errar, e as regras do canal valem mais que ele. Aviso que você decidiu não seguir, explique ao criador. Nunca encha o texto para calar um aviso.
5. Ao mostrar o texto, mostre também as três aberturas, a duração e os avisos que sobraram.


- Todo número e toda data têm fonte, anotada em `STORYBOARD.md` e em `POSTAGEM.md`. O que não foi confirmado não entra na voz.
- Não copie roteiro, imagem ou personagem de outros canais. [guias/BENCHMARK-CANAIS.md](guias/BENCHMARK-CANAIS.md) mostra a técnica que vale aprender.

## Pronúncia: a voz nunca fala errado

A legenda mostra o texto escrito; a voz recebe outro, com siglas, números, unidades e palavras de fora já escritos **como se fala** (`ferramentas/audio/pronuncia.py`). `CNPJ` vira "cê êni pê jóta", `7,5 cm` vira "sete vírgula cinco centímetros". Escreva a narração do jeito normal, sem fonética.

1. Antes de `voz`, rode `node reelumen.mjs pronuncia <projeto>` e **leia todas as linhas**: ele mostra o que muda, sem gravar.
2. `PAREI ANTES DE GRAVAR` lista sigla ambígua, nome próprio e palavra de outra língua. Pesquise como se fala e escreva no dicionário. Nunca chute nem use `--aceita` para fugir do aviso.
3. A ferramenta não adivinha tudo: palavra de fora com letras comuns, como "case", e nome no começo da frase passam sem aviso. Achou uma? Ponha no dicionário também.
4. **Sílaba forte**: marque com acento (`lêizer`, `márketin`). Agudo abre o som, circunflexo fecha.
5. Mesma escrita, sons diferentes (`sede`, `forma`, `molho`): use a expressão inteira, como `"a forma de concreto": "a fôrma de concreto"`.
6. Troque a palavra estrangeira por uma em português quando o sentido for o mesmo. Você não ouve o áudio: diga ao criador quais palavras são novas, para ele conferir.

Dicionários (`"escrito": "falado"`; `"="` quer dizer que a voz já fala certo): `projetos/<nome>/pronuncia.json` vence `canais/<id>/pronuncia.json`, que vence `guias/pronuncia.json`, o geral. Palavra que volta em outros vídeos vai no do canal.

## Voz e som

- A voz vem do canal do vídeo, em `canais/<id>/canal.json`. O criador também troca em Voz, no site; não troque por conta própria.
- `AVISO: ... está gravado com` quer dizer que a voz do canal mudou depois. Vídeo já aprovado não se regrava sem ele pedir.
- Provedor por provedor: [guias/VOZES.md](guias/VOZES.md).
- Voz paga cobra por letra, e a direção entre colchetes também conta. Antes de gravar:
  1. texto aprovado pelo criador;
  2. `pronuncia` sem dúvidas, com o custo mostrado a ele;
  3. `direcao.json` pronto, com no máximo 7 frases e 1 ou 2 palavras em cada: [guias/VOZES.md](guias/VOZES.md).
- Grave **uma tomada só**. Nunca grave versões para comparar nem use `--gasta` sem o criador pedir. Reclamação de eco, volume, pausa ou efeito se resolve no PC.
- Precisa mesmo regravar? Junte todas as correções de texto e grave de uma vez. Só uma frase saiu ruim? `voz <projeto> --refaz <número>`, com o ok dele.
- Nunca apague `trabalho/voz/`: é a única cópia do áudio pago.
- Pausa entre frases perto de 0,48 s. Com muito menos, uma frase atropela a outra.
- **Sons**: `sons/` começa vazia. Um efeito é chamado pelo nome do arquivo, `['impacto', instante, volume]`; o que não existe é ignorado, com aviso. A música é `sons/trilha.mp3` ou `projetos/<nome>/trilha.mp3`. Se o criador quiser sons, peça que ele coloque os dele, com direito de uso.
- **A voz manda.** `som.py` nivela cada parte, limita os efeitos e os abaixa durante a fala. No relatório, a voz precisa ficar pelo menos 10 dB acima dos efeitos, também no pior trecho. Se o criador baixou o **Volume da voz**, esse número cai junto e está certo.
- **Reclamou do som?** Eco, voz alta, efeito baixo, susto no começo: a tabela de [guias/SOM.md](guias/SOM.md) diz o que mudar. Quase tudo se resolve sem gravar de novo. Mande o antes e o depois no mesmo volume.

## Estúdio (site local)

`ABRIR-ESTUDIO.bat` ou `node reelumen.mjs estudio` abre `http://127.0.0.1:7474`. Tem três páginas, com a mesma barra no topo: **Produção** (`producao.html`), **Estúdio 3D** (`index.html`; `?modelo=/modelos/x.glb` e `?filme=nome` abrem direto) e **Cenas** (`cenas.html?projeto=nome`), onde o criador monta o vídeo. Recarrega sozinho quando muda um arquivo que a página usa.

- Código: `ferramentas/site/estudio.mjs` (servidor) e `estudio/` (página). **Não** mude arquivos de `motor/` por causa do site, porque isso refaz as cenas prontas de todo vídeo que usa aquele arquivo. `motor/lugar.js` e `motor/cenas.js` só pesam nos vídeos montados na página Cenas.
- Barra do topo, ícones, busca e campos ficam em `estudio/ui.js`: use os que existem antes de criar outro. `ferramentas/site/cenas.mjs` confere e grava o `cenas.json`; campo novo precisa entrar em `confere()`, senão some ao salvar.
- Limites do Free no estúdio 3D: em `ferramentas/canal/planos.json`, dentro de `estudio3d`. O nome do app sempre leva o plano junto: `selo()` nas páginas, `nomeApp()` nos títulos e no terminal.
- Cores: use as variáveis de `estilo.css` (`--painel`, `--texto`, `--ambar`...), nunca um valor fixo, porque o criador troca o tema em Configurações (`estudio/tema.js`). Confira a página em 1366 × 768.
- `estudio/luzes.json` guarda as luzes que o criador salvou com nome. Se ele citar uma pelo nome, leia dali.
- A legenda de `estudio/filme.js` é cópia da de `motor/palco.js`: mudou uma, mude a outra.
- **Produção ao vivo**: `novo`, `voz`, `quadros`, `previa` e `final` abrem sozinhos a página que mostra o andamento. Use sempre o `reelumen.mjs`; chamar `render.mjs` ou os `.py` direto deixa o criador sem ver nada.
- `ferramentas/colab/colab.py` é a base da conversa com o Colab. `ferramentas/colab/nuvem.py` leva o Three.js e `motor/blender/remoto.py`, o Blender.
- Etapa nova no `reelumen.mjs`: chame `etapa('Nome')`, ponha o nome em `ETAPAS` e explique em uma frase simples o que ela faz em `estudio/agora.js` (`etapaDe`). `anda.nota('...')` guarda o resultado da etapa; é o que o criador lê no site.
- **O criador pediu para pausar?** Encerre o comando. As cenas prontas ficam em `trabalho/partes-*`, e rodar o mesmo comando continua dali. Não mexa em `motor/` nem nos ajustes de imagem durante a pausa.
- **Nada de janela preta na tela.** Todo `spawn` leva `windowsHide: true`; processo com `detached: true` que chama outros programas passa por `ferramentas/site/oculto.mjs`.
- O servidor não pode manter arquivo aberto: o Windows impediria a troca de `saida/video.mp4`.
- Para um teste seu sem abrir o navegador, use `REELUMEN_SEM_ESTUDIO=1`.
- Não deixe um filme tocando no estúdio durante `previa` ou `final`.

## Configurações e pedidos do site

O criador ajusta os vídeos em `/estudio/producao.html?ver=config`. **Vale também para o que ele pede no chat**: `reelumen.mjs` lê sozinho e escreve "Configurações em uso: ...". Não desfaça um ajuste dele; se um deles estragar a cena, diga.

- `canais/<id>/config.json`: vale para todos os vídeos do canal. `estudio/config.json`: só o que é do site inteiro. `projetos/<nome>/config.json`: só o que aquele vídeo tem de diferente. A lista, os padrões e os textos moram em `ferramentas/canal/config.mjs`.
- Pedidos no chat como "sem voz", "sem legenda" ou "com 4 amostras" viram `config.json` do projeto, por exemplo `{ "voz": false, "amostras": 4 }`.
- **Sem voz** (`voz: false`): escreva `narracao.txt` do mesmo jeito e rode `voz`. Ele não grava nada, só calcula os tempos. **Sem áudio nenhum**: também `efeitos` e `trilha` em `false`.
- **PEDIDO.md** na pasta do projeto é o que o criador escreveu no site. É a palavra dele: siga, e não apague. O `STORYBOARD.md` é seu.
- Quem foi chamado pelo site para na prévia. O final é o criador que aprova, no botão.
- `node ferramentas/video/mede.mjs` (alguns minutos, placa livre) mede este PC e faz o site mostrar quanto tempo cada opção economiza. Ofereça uma vez.
- Opção nova: uma linha em `GRUPOS` (`config.mjs`), quem obedece (`palco.js`, `render.mjs`, `reelumen.mjs`) e os textos dizendo o que muda.

## Publicar no YouTube (opcional)

Só funciona se o criador ligou o canal: [guias/YOUTUBE.md](guias/YOUTUBE.md). Sem isso, não insista; ele posta à mão.

```powershell
node reelumen.mjs publicar casa-de-pedra --quando "02/01 18:00"            # só mostra, não envia nada
node reelumen.mjs publicar casa-de-pedra --quando "02/01 18:00" --enviar   # envia e agenda
```

- **`--enviar` só com o ok do criador para aquele vídeo**, depois de ele ver título, descrição, tags e horário. O ok de um não vale para o próximo.
- Título, descrição e tags saem do `POSTAGEM.md`. Sem `--quando` nem `--agora`, o vídeo fica privado.
- `projetos/<nome>/publicado.json` guarda o link e impede envio repetido. Não apague; `--de-novo` só se ele pedir outra cópia.
- **O login é sempre dele**, no site ou com `node reelumen.mjs entrar <canal>`. As chaves ficam em `~/.reelumen`, fora do projeto: nunca abra, mostre, copie nem peça no chat. Isso inclui a chave do Pro.

## Mandar para o TikTok (opcional)

É outra conta, ligada à parte: [guias/TIKTOK.md](guias/TIKTOK.md). O vídeo chega como **rascunho** no aplicativo do criador, que cola a legenda e posta. Não prometa postar direto nem agendar: a API não deixa.

```powershell
node reelumen.mjs tiktok casa-de-pedra            # só mostra, não envia nada
node reelumen.mjs tiktok casa-de-pedra --enviar   # manda o rascunho
```

- **`--enviar` só com o ok do criador para aquele vídeo no TikTok.** O ok do YouTube não vale aqui.
- `projetos/<nome>/publicado-tiktok.json` impede envio repetido. Não apague.
- A chave do aplicativo fica no `.env` e o login em `~/.reelumen`: nunca abra, mostre nem peça no chat. **O login é sempre dele.**

## Mudou a ferramenta?

Toda mudança no motor, no site ou nos guias entra no `CHANGELOG.md`, em linguagem simples. Vídeo novo não entra. Nunca ponha em arquivo do repositório nome de canal, e-mail, chave ou caminho do PC do criador.

## Antes de entregar

- `final` disse `APROVADO no teste técnico`
- `trabalho/folha-video.jpg` aberta e olhada uma vez
- `POSTAGEM.md` preenchido: título, descrição, fontes e tags
- diga ao criador o que não foi conferido

## Erros comuns

- Dois materiais com o mesmo `onBeforeCompile` e valores diferentes usam o mesmo shader. Defina `customProgramCacheKey`.
- O reflexo do ambiente ilumina o interior sem sombra. Por isso ele é reduzido em `motor/reelumen.js`; quem ilumina é a luz de céu.
- Luz sem sombra atravessa parede. Toda luz direcional daqui projeta sombra.
- `F.foco` e `F.raio` dizem onde a sombra é calculada. Sombra cortada ou borrada? Ajuste os dois ao tamanho da cena.
- Tremor de câmera forte borra faíscas de lado. Mantenha até 0,06.
- Texto sobre peça clara some; prefira área escura.
- Fumaça de dia precisa de `fumo.tom(...)` claro; em interior, escuro.
- Não use `canvas.toBlob` na página: ele espera "tempo ocioso" e atrasa cada quadro em 1 segundo.
