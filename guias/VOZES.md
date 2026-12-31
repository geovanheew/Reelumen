# Vozes

Escolha no site, em **Voz**: dá para ouvir antes. Cada canal tem a sua, guardada em `canais/<id>/canal.json`:

```json
"voz": { "provedor": "edge", "voz": "pt-BR-AntonioNeural", "ritmo": "+6%", "pausa": 0.48 }
```

- `ritmo`: velocidade da fala, de `-20%` a `+20%`. `pausa`: segundos entre as frases.
- Para ver os nomes: `node reelumen.mjs vozes <provedor>`. Para ouvir: `node reelumen.mjs amostra --provedor <provedor> --voz <nome>`.
- Para usar outra voz num vídeo só: `node reelumen.mjs voz nome-do-video --provedor edge --voz pt-BR-FranciscaNeural`.
- Frase já gravada com a mesma voz não é gravada de novo. Mudou uma frase, só ela é refeita. Nos serviços pagos, isso economiza créditos.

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

O modelo padrão é `eleven_multilingual_v2`; para trocar, use `"modelo"` dentro de `"voz"`. No plano grátis, as vozes da biblioteca pública não funcionam pela API. Confira também se o seu plano permite uso comercial.

**`azure`: Microsoft Azure Speech.** O caminho oficial para o Antonio e a Francisca. Crie um recurso "Speech" no Azure e preencha `AZURE_SPEECH_KEY` e `AZURE_SPEECH_REGION` no `.env`.

## Sobre as chaves

A chave é uma senha. Ela mora só no `.env`, que não vai para o GitHub. Não cole a chave no chat da IA nem em `canal.json`. Se ela vazar, apague no site do serviço e crie outra.

## Legenda

`edge` e `elevenlabs` informam o instante de cada palavra. Nas outras vozes a ferramenta calcula, a partir do som e do tamanho das palavras: a legenda pode adiantar ou atrasar um pouquinho.

## Voz de IA

Algumas plataformas pedem para avisar quando a voz ou a imagem é gerada por computador. Veja a regra da rede em que você posta.
