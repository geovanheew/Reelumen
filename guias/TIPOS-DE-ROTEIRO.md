# Tipos de roteiro

É o jeito de contar, separado do assunto: uma construção pode ser contada como passo a passo, como mistério ou como duelo.

As três primeiras receitas, **construção em cadeia**, **truque absurdo** e **segredo revelado**, vieram do estudo de 74 Shorts de explicação com muitas views, em dezembro de 2026. Os tempos são medianas: servem de alvo, não de garantia. O tema pesa tanto quanto o texto.

## Regras para todo roteiro

1. **Escreva 3 aberturas e escolha uma.** Anote as três no `STORYBOARD.md`. Vale um erro óbvio ("Se você fizer X..."), uma imagem que parece impossível ou um fato estranho sem explicação. Não vale cumprimento, apresentação do tema nem "você sabia".
   **A primeira frase é a mais forte do roteiro:** até umas 10 palavras, com perigo ou absurdo já acontecendo. A segunda aumenta o risco, sem explicar. Só descreve o lugar ou o objeto? Reescreva. Há uma frase mais forte no meio do texto? Puxe para o começo.
2. **A falha vem antes da peça.** Primeiro algo dá errado, depois entra a solução. Peça que não resolve nada sai do roteiro.
3. **A falha é uma cena.** "O muro afunda torto e racha", nunca "há perda de estabilidade". Se não dá para filmar, reescreva.
4. **O nome técnico vem depois** de a pessoa entender para que a peça serve.
5. **Compare com coisa de casa:** gangorra, canudo, balde, porta de geladeira.
6. **Poucos números**, só os que espantam, e todos com fonte.
7. **Varie a ligação.** Não comece mais de 3 frases com a mesma palavra (em vídeo de mais de 2 minutos, até 6; "então", sempre 3). No lugar de "então", use pergunta, ordem direta ("Troque por...") ou uma frase curta ("O conserto?", "Errado.").
8. **A última frase vira a chave:** muda o sentido do que foi visto, volta à abertura ou mostra tudo funcionando. Nunca uma definição, um resumo ou um pedido de inscrição.

Frases de até umas 14 palavras, uma ideia por frase, palavras de conversa. Perto de 2,7 palavras por segundo: 45 segundos dão umas 120 palavras. Leia em voz alta.

Terminou? `node reelumen.mjs roteiro <projeto>` mede o texto e avisa o que está fraco, antes da voz.

| O que você tem | Receita | Duração |
|---|---|---|
| Um objeto com um segredo só | segredo revelado | 25 a 60 s |
| Uma ideia estranha que precisou de 4 a 7 consertos | truque absurdo | 60 a 105 s |
| Uma obra com 9 ou mais problemas de verdade | construção em cadeia | 140 a 170 s |

Não estique: com menos problemas, escolha a receita menor. No Free, que vai até 30 segundos, use o segredo revelado.

## Construção em cadeia (`cadeia`)

Jeito óbvio que dá errado → falha, conserto, nome (repete) → fato absurdo → respiro → tudo funcionando.

| Parte | Tempo | O que faz |
|---|---|---|
| Abertura | 0 a 8 s | "Você" tenta o jeito óbvio e dá errado |
| Ciclo, 9 a 13 vezes | uns 16 s cada | falha que dá para ver, conserto, nome da peça |
| Ponte | 2 ou 3 vezes no vídeo | "É por isso que...": explica algo que a pessoa já viu na vida |
| Fato absurdo | perto do fim | um número real que parece mentira |
| Respiro | últimos 15 s | duas ou três coisas banais e engraçadas que completam a obra |
| Fecho | última frase | tudo funcionando, sem bordão copiado de outro canal |

Cada conserto cria ou revela a próxima falha. Se dá para trocar dois ciclos de lugar sem ninguém notar, a cadeia está quebrada.

> Se você cava um buraco até achar água, ganha um poço por um dia. No segundo, a parede de terra desmorona dentro dele. Forre tudo com anéis de tijolo. Esse é o revestimento. Só que a chuva escorre para dentro, com tudo o que estava no chão...

Combina com construção e como funciona.

## Truque absurdo (`truque-absurdo`)

Imagem impossível → você tenta resolver → funciona e estraga outra coisa (4 a 7 vezes) → frase que vira a chave.

- **Abertura:** a cena mais estranha, já acontecendo, numa frase curta.
- **"Você" está no problema** e toma as decisões, inclusive as erradas.
- **Algo dá errado a cada 8 a 12 segundos.** O conserto funciona, mas cobra um preço.
- **Frases curtas quebram o ritmo:** "Errado.", "O conserto?", "Funciona. Uma vez."
- **Dê ao menos o nome mais importante**, depois da explicação.

> Este barco precisa atravessar um morro. Você cava uma rampa e enche de água. A água desce inteira, e o barco fica na lama. O conserto? Um portão. Agora a água fica, só que o barco também... O barco nunca subiu o morro. Quem subiu foi a água.

Combina com como funciona, construção e história.

## Segredo revelado (`segredo`)

Dois ou três fatos estranhos → "é de propósito" → cada fato resolvido, na ordem → o melhor por último.

- Os fatos entram **sem explicação**, um por imagem.
- A pessoa precisa ver os fatos no objeto antes de saber o motivo.
- O motivo mais forte fica na última frase.

> A tampa desta caneta tem um furo na ponta. Não é para a tinta secar devagar, nem para gastar menos plástico. É para o dia em que alguém engolir a tampa: o ar ainda passa.

Combina com curiosidades, produto e como funciona.

## Passo a passo (`passo-a-passo`)

Resultado → etapa 1 → etapa 2 → etapa difícil → pronto.

> Esta casa fica em pé sem um prego. Primeiro, os troncos ganham um encaixe em cada ponta. Depois, um trava o outro...

Combina com construção, como funciona e produto.

## Problema e solução (`problema-e-solucao`)

O que dá errado → por que é difícil → a ideia → funcionando.

> Todo prédio alto balança com o vento. No topo, isso dá enjoo. A solução foi pendurar uma bola gigante lá dentro.

Combina com como funciona, produto e história.

## Mistério e revelação (`misterio`)

Pergunta → pista → resposta errada → resposta.

> Ninguém entendia como essas pedras chegaram aqui. Não havia roda. Não havia cavalo. Havia gelo.

A resposta fica para o quarto final, e tem de valer a espera. Combina com história, ciência e curiosidades.

## Linha do tempo (`linha-do-tempo`)

Momento 1 → momento 2 → a virada → hoje.

> Em 1900, uma vila. Em 1950, uma cidade. Em 1986, silêncio.

Combina com história, ciência e "e se...?".

## Personagem (`personagem`)

Quem é → o que quer → o que atrapalha → o que acontece.

O personagem pode ser uma gota de chuva, uma carta ou um parafuso.

> Esta gota acabou de cair no topo da montanha. Ela quer chegar ao mar. São três mil quilômetros.

Combina com história, ciência e como funciona.

## Lista (`lista`)

Promessa → item simples → item melhor → o melhor de todos.

> Três coisas que existem dentro de todo avião. A última fica escondida embaixo do seu pé.

De 3 a 5 itens. Combina com curiosidades e comparação.

## Duelo (`duelo`)

Os dois lados → critério 1 → critério 2 → critério que muda tudo → resultado.

> Concreto contra madeira. Na força, o concreto vence. No fogo, a surpresa.

Um lado não pode ganhar tudo: sem dúvida, não há duelo. Combina com comparação e "e se...?".

## Livre (`livre`)

Sem fórmula. Escreva primeiro a última frase; o resto do roteiro existe para chegar nela.
