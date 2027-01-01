# Som

Como a ferramenta trata a voz e mistura tudo, e o que fazer quando algo soa errado. Nada aqui gasta crédito: tudo roda no PC, em cima do áudio que já foi gravado.

## O que acontece sozinho

**Na voz do ElevenLabs, ao rodar `voz`** (`ferramentas/audio/eleven.py`)

1. **Eco.** A voz de IA copia o som da sala onde a pessoa gravou. A função `eco` dá uma nota: perto de 7 é voz de estúdio, abaixo de 6,5 há eco. Só nesse caso a função `seca` abaixa a cauda que cada som deixa.
2. **Limpeza.** Sai o ronco grave, o "s" forte é amaciado e o sopro entre as palavras desce.
3. **Volume e ritmo.** As frases ficam com o mesmo volume. Frase rápida demais é esticada em no máximo 7%: mais que isso soa artificial.
4. **Corte.** Uma frase é separada da outra no meio do silêncio, nunca pelo tempo das letras, que pode errar.

**Em toda voz, ao rodar `previa` ou `final`** (`ferramentas/audio/som.py`)

1. A voz é nivelada e levemente comprimida.
2. Os efeitos partem todos da mesma força, têm um teto e descem 6 dB enquanto alguém fala. A trilha fica bem baixa.
3. O vídeo começa 5 dB mais baixo e sobe em 1,2 segundo, para não assustar quem abre.
4. O volume geral vai para **-16 LUFS**, com um limitador que segura os picos.

## Como ler o relatório

```
com fala: voz acima dos efeitos em 18.1 dB (pior trecho 11.1 dB)
video.mp4: 1080x1920, 101.7 s, 30 fps, 22 MB, -16.0 LUFS, pico -2.5 dBTP
```

| Número | O que é | Bom |
|---|---|---|
| voz acima dos efeitos | quanto a fala está à frente | 14 a 19 dB |
| pior trecho | o mesmo, no momento mais apertado | 10 dB ou mais |
| LUFS | volume geral do vídeo | -16, e nunca acima de -13 |
| pico | o ponto mais alto do som | abaixo de -1 dBTP |

Com a voz baixada nas Configurações, os três primeiros números descem junto. Está certo, foi o criador que pediu.

## Reclamação e conserto

| O criador disse | Faça |
|---|---|
| "a voz está alta demais" | Configurações, Áudio, **Volume da voz**: -3 ou -6 dB. No projeto: `{ "volumeVoz": -3 }`. Não grave de novo |
| "os efeitos estão altos" ou "baixos" | um efeito só: mude o volume dele em `filme.js`. Todos: o `db(-17.5)` em `som.py`, de 2 em 2 dB |
| "a voz tem eco" | rode `voz` de novo, que não cobra. Se continuar, suba `forca` de 2 para 3 em `seca` e compare: tirar demais deixa a voz abafada |
| "a voz está acelerada" | aumente a `pausa` do canal (0,48 é um bom começo) e confira o aviso de sílabas por segundo |
| "a voz sussurra" ou "parece suspense" | é a direção da frase: veja [VOZES.md](VOZES.md). Este conserto grava de novo e cobra |
| "o vídeo assusta quando abre" | não ponha explosão com volume acima de 0,7 no primeiro segundo |
| "no celular fica baixo" | volte o **Volume da voz** para Normal. A rede abaixa vídeo alto, mas não aumenta vídeo baixo |

Mudou só o som? Rode `previa` ou `final` outra vez: as cenas prontas são aproveitadas e só o áudio é refeito.

**Mostre o antes e o depois.** Quem decide se ficou bom é o criador. Mande um áudio curto com os dois lados no mesmo volume, porque o mais alto sempre parece melhor.

## O que foi testado e não ajudou

- **Redutor de ruído `afftdn`, do ffmpeg:** atrasa o som em 25 ms e come o fim das frases.
- **WPE, um removedor de eco feito para vários microfones:** com um canal só, não mudou nada.
- **Esticar a frase em 13%:** deixa um rastro que parece eco.

## Por que estes números

Os guias de áudio citam cerca de -14 LUFS como referência do YouTube: acima disso ele abaixa o vídeo; abaixo, não aumenta. O alvo de -16 deixa uma folga para explosões. São guias de terceiros, e a rede pode mudar a regra.

- [Production Advice: how loud](https://productionadvice.co.uk/how-loud/)
- [MeterPlugs: YouTube e os -14 LUFS](https://www.meterplugs.com/blog/2019/09/18/youtube-changes-loudness-reference-to-14-lufs.html)
- [Flavio Copes: conferir e corrigir o volume](https://flaviocopes.com/apps/tutorials/check-and-fix-youtube-loudness-14-lufs-offline/)
- [nara_wpe, a biblioteca de WPE](https://github.com/fgnt/nara_wpe)
