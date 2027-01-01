# Relatório: como o áudio do ElevenLabs é gerado

Escrito em 31/12/2026, sobre a versão 1.8.0. Os números vêm do código, de contas feitas no PC e do histórico de uso de uma conta real. Nada foi gravado para este relatório.

## Em resumo

- **O ElevenLabs cobra por letra enviada, não por token.** As instruções entre colchetes, como `[upbeat]`, também são cobradas.
- **Um vídeo de 25 frases, com 1.420 letras escritas, envia 1.813 letras e custa uns 363 créditos** no modelo mais barato.
- **O que mais economiza é não gravar duas vezes.** Modelo barato vem em segundo; mexer nos colchetes, em terceiro.
- **Há sete melhorias no fim.** As cinco primeiras podem ser testadas sem gastar crédito.

## O que já foi feito

Na versão 1.9.0, as melhorias 1 a 5 e a 7 entraram na ferramenta. Foram testadas com um ElevenLabs de mentira, no PC, sem gastar crédito. A 6 existe, mas vem desligada: só um teste pago diz se o tom se mantém. Como usar cada uma: [VOZES.md](VOZES.md). O resto deste relatório descreve como era antes.

## O caminho do áudio

| # | Passo | Onde | Gasta? |
|---|---|---|---|
| 1 | Lê `narracao.txt`, uma frase por linha | `ferramentas/audio/voz.py` | não |
| 2 | Troca números, siglas e palavras de fora pelo jeito de falar. Palavra duvidosa para tudo | `ferramentas/audio/pronuncia.py` | não |
| 3 | Põe a direção entre colchetes antes de cada frase | `dirige`, em `ferramentas/audio/eleven.py` | não |
| 4 | Junta de 3 a 5 frases por bloco, fechando perto de 230 letras faladas | `blocos`, em `eleven.py` | não |
| 5 | Procura o bloco em `trabalho/voz/`. Se já existe igual, não grava | `voz.py` | não |
| 6 | Calcula o custo, consulta o saldo e para se passar do limite | `voz.py` e `saldo` | não |
| 7 | **Envia cada bloco que falta** | `_pede`, em `eleven.py` | **sim** |
| 8 | Guarda o áudio inteiro e o tempo de cada letra, antes de qualquer conta | `grava`, em `eleven.py` | não |
| 9 | Separa as frases, tira eco e sopro, iguala volume e ritmo | `separa`, `seca` e `limpa` | não |
| 10 | Monta `narracao.mp3` com a pausa do canal e os tempos da legenda | `voz.py` | não |

Só o passo 7 custa. Eco, volume, pausa e mixagem se corrigem de graça: veja [SOM.md](SOM.md).

## O que é enviado

São três mensagens por bloco, no endereço `/v1/text-to-dialogue/stream-input`:

```json
{ "voices": ["<código da voz>"], "voice_settings": { "stability": 0.6 } }
{ "inputs": [{ "text": "<o bloco>", "voice_id": "<código da voz>" }] }
{ "close_socket": true }
```

No endereço vão o modelo (`eleven_v4_turbo`), o idioma (`pt`), o formato (mp3, 128 kbps) e o pedido dos tempos de cada letra. `stability` é a `firmeza` do canal: 0,5 se ninguém mudar.

Um bloco chega assim:

```text
[upbeat, excited] A tampa desta caneta tem um furo na ponta.

[upbeat] Não é para a tinta secar devagar.

[upbeat, teasing] Duvida? Tampe o furo e tente respirar por ela.
```

## Os "prompts" da voz

Não existe um texto longo de instrução. São palavras em inglês entre colchetes, vindas de dois lugares:

| De onde vem | Vale para | Exemplo |
|---|---|---|
| `"jeito"`, em `canal.json` | todas as frases | `"upbeat"` |
| `direcao.json`, no projeto | uma frase | `{ "3": "teasing" }` |
| `direcao.json`, começando com `=` | uma frase, sem o tom do canal | `{ "24": "=calm, confident" }` |

Sem `jeito` no canal, a ferramenta usa `slowly`.

- **Funcionaram bem:** `upbeat`, `excited`, `teasing`, `amused`, `playful`, `confident`.
- **Fazem sussurrar:** `conspiratorial`, `tense`, `ominous`, `whispers`.
- **Pontuação também dirige.** Nos modelos v3 e v4, pausa se faz com ponto, reticências e quebra de linha; o comando de pausa antigo não funciona [1].

## As instruções de economia do agente

Estas são as regras que a IA segue hoje, em [AGENTE.md](../AGENTE.md) e [VOZES.md](VOZES.md):

1. Fechar o texto e ter a aprovação antes de gravar.
2. Rodar `pronuncia`, que mostra o custo e a leitura de cada frase sem gravar.
3. Escrever `direcao.json` antes, e só para poucas frases.
4. Gravar uma tomada só. Nunca gravar versões para comparar.
5. Nunca usar `--gasta` sem o criador pedir.
6. Não testar a ferramenta com pedido pago.
7. Corrigir eco, volume e pausa no PC, sem gravar de novo.

E estas são as travas que o programa aplica sozinho:

- Para se faltar crédito para a narração inteira.
- Para se o vídeo passar de 900 créditos.
- Para se não souber falar uma palavra.
- Não tenta de novo sozinho quando um pedido falha.

## Quanto custa

| Como grava | Créditos por letra | Vídeo de 1.813 letras |
|---|---|---|
| `eleven_v4_turbo`, pela ferramenta | 0,2 | 363 |
| `eleven_v4`, pela ferramenta | 0,4 | 725 |
| `eleven_v4`, cobrado a 1 por letra | 1,0 | 1.813 |

A última linha apareceu em gravações que não saíram da ferramenta. Tudo indica que foram feitas no site do ElevenLabs. **Gravar por lá, com o v4, pode custar cinco vezes mais que pela ferramenta com o turbo.**

**Como sei:** o histórico da conta mostra as letras e os créditos de cada pedido. Um texto de 1.945 letras, sendo 385 de direção, custou 778 créditos: 0,4 por letra, com os colchetes na conta. No turbo, comparei dez blocos com o contador da conta, e a diferença foi de cerca de 1 crédito em cada um. A tabela oficial em dólar também põe o turbo pela metade do v4 [2]. O valor em créditos pode mudar com o plano.

### Para onde vão as letras

| Parte do vídeo de 25 frases | Letras | Créditos |
|---|---|---|
| Texto falado | 1.486 | 297 |
| Tom do canal, repetido em toda frase | 210 | 42 |
| Direção de 7 frases | 79 | 16 |
| Linhas em branco entre as frases | 38 | 8 |
| **Total** | **1.813** | **363** |

O texto escrito tinha 1.420 letras. As 66 a mais são números por extenso, e vale pagar por elas: sem isso a voz pode ler errado.

## O que pode melhorar

Em ordem de vantagem:

| # | Problema de hoje | Mudança | Ganho | Teste pago? |
|---|---|---|---|---|
| 1 | Trocar uma frase pode mudar o tamanho do bloco e empurrar os seguintes, que são gravados de novo | Guardar em `trabalho/voz/` onde cada bloco começa e termina, e manter ao regravar | Na média, de 456 para 305 letras por conserto. No pior caso, de 1.454 para 363 | não |
| 2 | Se a conexão cai no meio, o pedaço que já chegou se perde, e o gasto não entra na conta do vídeo | Salvar o que chegou e somar o custo antes de enviar | Evita gasto escondido | não |
| 3 | A trava de custo só existe nos modelos v3 e v4. Flash e Multilingual gravam sem aviso nem limite | Levar a mesma conta para esses modelos | Evita susto | não |
| 4 | `pronuncia` não aceita `--provedor` e `--voz`. Em vídeo com voz diferente da do canal, o custo não aparece. `jeito` e `firmeza` também só existem no canal | Repassar essas opções e aceitar `jeito` e `firmeza` por vídeo | Custo certo antes de gravar | não |
| 5 | Ouvir uma voz nova no site gasta uns 13 créditos | Tocar a amostra pronta que o ElevenLabs informa em `preview_url` [3]. A documentação não diz se ela é grátis: conferir o saldo antes e depois | Uns 13 créditos por voz | não |
| 6 | O tom do canal é repetido em toda frase | Pôr só na primeira frase de cada bloco | De 9% a 11% por vídeo | **sim**, um bloco: uns 60 créditos |
| 7 | O gasto do vídeo é estimado | Ler o saldo antes e depois e guardar a diferença | Número real | não |

**Sobre a 6:** a documentação não diz por quanto tempo um colchete vale. O tom pode cair no meio do bloco, por isso só um teste responde.

**Um texto a corrigir:** a linha 12 de `VOZES.md` diz que, ao mudar uma frase, só ela é refeita. No ElevenLabs, é pelo menos o bloco inteiro.

### Não vale a pena

- **Trocar a linha em branco por uma quebra simples:** economiza uns 4 créditos por vídeo e pode juntar uma frase na outra.
- **Gravar frase por frase:** cada conserto ficaria mais barato, mas a entonação piora sem o contexto.
- **Recuperar áudio pelo histórico do ElevenLabs:** neste tipo de pedido, ele guardou só os últimos 6 a 11 caracteres de cada bloco. **A pasta `trabalho/voz/` é a única cópia do que foi pago.** Ela não vai para o GitHub, e o comando `limpa` não a apaga.

## Texto sugerido para o AGENTE.md

Já está lá, no lugar da linha "Voz paga gasta crédito por letra":

```text
- Voz paga cobra por letra, e a direção entre colchetes também conta. Antes de gravar:
  1. texto aprovado pelo criador;
  2. `pronuncia` sem dúvidas, com o custo mostrado a ele;
  3. `direcao.json` pronto, com no máximo 7 frases e 1 ou 2 palavras em cada.
- Grave uma tomada só. Reclamação de eco, volume, pausa ou efeito se resolve no PC.
- Precisa mesmo regravar? Junte todas as correções de texto e grave de uma vez.
- Nunca apague `trabalho/voz/`: é a única cópia do áudio pago.
```

## E os tokens da IA que escreve o vídeo?

É outra conta, separada dos créditos de voz. O que o projeto já faz para gastar menos:

- Ler só a seção do tipo de vídeo e do tipo de roteiro, não os guias inteiros.
- No máximo duas folhas de fotos antes da prévia, nunca quadro por quadro.
- Conferências feitas por programa: `roteiro` mede o texto e `confere.py` testa o vídeo.

Não medi quantos tokens cada vídeo usa.

## Como as contas foram feitas

- **Conserto de uma frase:** troquei cada uma das 25 frases por uma versão maior e por uma menor, 50 casos, e contei as letras dos blocos que mudariam. Tudo no PC, sem enviar nada.
- **Preço por letra:** dividi os créditos pelas letras de cada pedido do histórico. A documentação não diz se os colchetes são cobrados; a conta mostra que sim.
- **Não testei:** se o tom se mantém com um colchete só por bloco, e se o ElevenLabs cobra quando a conexão cai no meio.

## Fontes

1. [ElevenLabs: boas práticas de voz](https://elevenlabs.io/docs/overview/capabilities/text-to-speech/best-practices)
2. [ElevenLabs: preços da API](https://elevenlabs.io/pricing/api)
3. [ElevenLabs: lista de vozes](https://elevenlabs.io/docs/api-reference/voices/search)
4. [ElevenLabs: o tipo de pedido usado aqui](https://elevenlabs.io/docs/api-reference/text-to-dialogue/ttd-websocket)
