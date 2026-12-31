# Vozes

Escolha no site, em **Voz**: dá para ouvir antes. Cada canal tem a sua, guardada em `canais/<id>/canal.json`:

```json
"voz": { "provedor": "edge", "voz": "pt-BR-AntonioNeural", "ritmo": "+6%", "pausa": 0.48 }
```

- `ritmo`: velocidade da fala, de `-20%` a `+20%`. `pausa`: segundos entre as frases.
- Para ver os nomes: `node reelumen.mjs vozes <provedor>`. Para ouvir: `node reelumen.mjs amostra --provedor <provedor> --voz <nome>`.
- Para usar outra voz num vídeo só: `node reelumen.mjs voz nome-do-video --provedor edge --voz pt-BR-FranciscaNeural`.
  Ela fica guardada para aquele vídeo. Para voltar à do canal: `node reelumen.mjs voz nome-do-video --voz-do-canal`.
- O que já foi gravado com a mesma voz não é gravado de novo. Mudou uma frase, só ela é refeita; no ElevenLabs, é o bloco dela, de três a cinco frases.

## Grátis

**`edge`: Microsoft Edge.** Antonio, Francisca e vozes de dezenas de idiomas. Precisa de internet e de mais nada. Usa o serviço de leitura do navegador Edge por meio da biblioteca `edge-tts`, que não é oficial: a Microsoft pode mudar ou limitar o acesso. Quem precisa de garantia usa o `azure`.

**`piper`: Piper.** Roda no seu PC. Instale com `python -m pip install piper-tts`; a voz é baixada no primeiro uso. Em português do Brasil: `pt_BR-faber-medium`, `pt_BR-cadu-medium`, `pt_BR-edresson-medium` e `pt_BR-jeff-medium`. A documentação do projeto fala em uso pessoal e pesquisa, e cada voz tem a própria licença: confira a da voz escolhida antes de ganhar dinheiro com o vídeo.

**`minha-voz`: você.** Grave um arquivo por frase de `narracao.txt` e salve em `projetos/<nome>/voz/` como `1.wav`, `2.wav`, `3.wav`... Também aceita mp3, m4a, ogg, flac e opus. O silêncio das pontas é cortado sozinho.

## Pagas

As duas têm uma cota grátis. Preços e limites mudam: veja no site de cada uma.

**`elevenlabs`: ElevenLabs.**

1. Crie a conta e a chave no site deles.
2. Copie `.env.exemplo` como `.env` e preencha `ELEVENLABS_API_KEY`.
3. Rode `node reelumen.mjs vozes elevenlabs` e copie o código da voz para `"voz"` no `canal.json` do canal, ou escolha no site.

O modelo padrão é `eleven_v4_turbo`: tem a expressão do v4 e custa metade. Para trocar, use `"modelo"` dentro de `"voz"`. O preço por letra e o limite ficam em `guias/catalogo.json`.

**Para sair bom de primeira**

- As frases vão em blocos de três a cinco, num pedido só. Frase gravada sozinha perde o contexto e sai com entonação errada; o texto inteiro de uma vez faz a voz correr. A ferramenta separa as frases no PC, tira eco, ronco e sopro, iguala volume e ritmo e encurta silêncio grande.
- `"jeito"`, dentro de `"voz"` no canal, é o tom de todas as frases, em inglês: `"upbeat"` (animado), `"warm"`, `"calm"`. Sem ele, a ferramenta pede `slowly`. `"firmeza"` vai de 0 a 1: mais alto mantém o mesmo tom do começo ao fim (o normal é 0.5).
- `ritmo` limita a velocidade. Os modelos v3 e v4 não têm esse controle: a ferramenta só desacelera, no PC, a frase que passou do limite.
- `projetos/<nome>/direcao.json` diz o jeito de falar de cada frase, em inglês e sem ser lido em voz alta: `{ "1": "serious storyteller", "3": "teasing" }`. Use em poucas frases: a primeira, a pergunta, a virada e a última. Soma com o `jeito` do canal; começando com `=`, vale sozinho: `"=calm"`. Cada letra da direção também é cobrada.
- `direcao.json` também aceita `"jeito"`, `"firmeza"`, `"ritmo"` e `"pausa"`, que valem só para aquele vídeo.
- `conspiratorial`, `tense`, `ominous` e `whispers` fazem a voz sussurrar, em clima de suspense. Só use se o criador quiser isso. A ferramenta avisa quando uma frase saiu sussurrada.
- Pontuação é pausa. Pergunta de uma palavra só pede direção: em "Duvida?", `teasing` faz a voz ler o verbo, e não "dúvida".

**Para não gastar à toa**

- `node reelumen.mjs pronuncia <projeto>` mostra a voz, o tom, o custo e quais frases seriam gravadas, sem gravar. Aceita `--provedor` e `--voz`.
- No site, a amostra das vozes do ElevenLabs é a que eles já deixam pronta: ouvir não gasta créditos.
- Antes de gravar, a ferramenta diz o custo e o saldo do mês. Ela para se faltar crédito ou se o vídeo passar de `limite` (900 créditos, ou `"limite"` dentro de `"voz"` no canal). Só passa com `--gasta`, e só quando o criador pedir. A conta e o limite valem para todos os modelos, também Flash e Multilingual.
- O áudio que chega é guardado inteiro em `trabalho/voz/`. Rodar `voz` de novo não cobra nada. Mudou uma frase, só o bloco dela é refeito, e os outros continuam como estavam. Voltou ao texto antigo? A gravação antiga ainda está lá.
- A internet caiu no meio? As frases que chegaram inteiras são aproveitadas.
- Depois de gravar, a ferramenta procura defeito sem gastar nada: frase sussurrada, muda, rápida ou lenta demais, som a mais. Se uma ficou ruim de verdade, `node reelumen.mjs voz <projeto> --refaz 7` grava de novo só o bloco da frase 7. A tomada antiga vai para `trabalho/voz/antes/`.
- `"tomPorBloco": true`, dentro de `"voz"` no canal, manda o tom uma vez por bloco, e não em toda frase: uns 10% a menos. Ainda não foi testado com voz de verdade, por isso vem desligado; o tom pode cair no meio do bloco.
- Uma tomada por texto. Não grave várias versões para comparar, e não teste a ferramenta com pedido pago.

No plano grátis, as vozes da biblioteca pública não funcionam pela API. Confira também se o seu plano permite uso comercial.

**`azure`: Microsoft Azure Speech.** O caminho oficial para o Antonio e a Francisca. Crie um recurso "Speech" no Azure e preencha `AZURE_SPEECH_KEY` e `AZURE_SPEECH_REGION` no `.env`.

## Sobre as chaves

A chave é uma senha. Ela mora só no `.env`, que não vai para o GitHub. Não cole a chave no chat da IA nem em `canal.json`. Se ela vazar, apague no site do serviço e crie outra.

## Eco, volume e mixagem

A voz está alta, com eco ou perto demais dos efeitos? Veja [SOM.md](SOM.md). Quase tudo se resolve sem gravar de novo.

## Legenda

`edge` e `elevenlabs` informam o instante de cada palavra. Nas outras vozes a ferramenta calcula, a partir do som e do tamanho das palavras: a legenda pode adiantar ou atrasar um pouquinho.

## Voz de IA

Algumas plataformas pedem para avisar quando a voz ou a imagem é gerada por computador. Veja a regra da rede em que você posta.
