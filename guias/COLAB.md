# Desenhar no Google Colab

O Colab é um serviço do Google que aluga computadores com placa de vídeo forte. Com ele, o seu PC faz tudo menos desenhar os quadros:

| No seu PC | No Colab |
|---|---|
| modelos 3D, roteiro, storyboard, voz, fotos das cenas | os quadros do vídeo |
| legenda do Three.js, som, teste e vídeo pronto | |

É opcional. Sem o Colab, o Reelumen funciona como sempre.

O site do Reelumen continua só no seu PC. No Colab roda apenas o desenho dos quadros.

## O que você ganha

Medido em 31/12/2026, num vídeo 1080 × 1920 com 8 amostras:

| Onde | Quadros por segundo |
|---|---|
| Placa simples de 2012 (GTX 650) | cerca de 4 |
| Placa L4 do Colab | cerca de 20 |

Um trecho de 26 segundos ficou pronto em 2 min 25 s, já contando ligar, enviar e preparar. Internet lenta para enviar aumenta esse tempo só na primeira vez: o que já subiu não sobe de novo enquanto a máquina estiver ligada.

## Quanto custa

A L4 pede um plano pago do Colab ou unidades compradas. Na medição, ela gastou cerca de 2,7 unidades por hora. **Máquina ligada e parada gasta igual.** O preço muda: veja no site do Google.

## Preparar, uma vez só

```powershell
python -m pip install -r ferramentas/colab/requirements-colab.txt
```

```powershell
colab sessions
```

O segundo comando abre o login do Google no navegador. **Quem entra na conta é você**, nunca a IA. Se o PowerShell disser que não conhece `colab`, feche e abra o terminal.

## Usar

Só desta vez:

```powershell
node reelumen.mjs previa nome-do-video --onde colab
```

Sempre: no site, em **Configurações**, na parte **Montagem**, escolha **Google Colab** em "Onde desenhar o vídeo". Dá para mudar para o canal inteiro ou só para um vídeo.

As fotos das cenas (`quadros`) do Three.js continuam no PC: são poucas e saem rápido.

| Comando | O que faz |
|---|---|
| `node reelumen.mjs situacao` | mostra se há máquina ligada |
| `node reelumen.mjs desligar` | desliga a máquina do Reelumen |
| `node reelumen.mjs desligar --todas` | desliga todas as da sua conta, até as abertas no navegador |

Opções: `--placa T4` usa outra placa. O Reelumen pede a T4 High-RAM, que tem 8 processadores em vez de 2, e fica com a comum se ela não vier (a High-RAM pede Colab Pro ou Pro+).

Com o Blender, a diferença é grande: na T4 comum o processador segura a placa. Se já havia uma T4 comum ligada, rode `node reelumen.mjs desligar` antes, para trocar.

Medido com Blender nos mesmos 672 quadros (22 s de vídeo), do começo do desenho até o último pedaço pronto:

| Máquina | Antes | Agora |
|---|---|---|
| T4 comum (2 processadores) | 26 min 48 s | 16 min 44 s |
| T4 High-RAM (8 processadores) | 7 min 50 s | 5 min 30 s |
| L4 | 4 min 29 s | 2 min 50 s |

Envio e preparo ficam de fora e somam cerca de 1 minuto. Foi uma medida por caso, e o ganho depende da cena.

Outra opção: `--espera 30` insiste por 30 minutos se não houver vaga (o normal é 15).

## Quando a máquina desliga

- **Depois do vídeo final:** sozinha. Dá para mudar nas Configurações.
- **Depois da prévia:** continua ligada, porque o final costuma vir logo. O site mostra um aviso com o botão **Desligar o Colab**.
- **Se o PC sumir durante o desenho** (pausou, fechou ou faltou luz): ela se desliga em cerca de 10 minutos. As cenas que já desceram ficam guardadas, e o mesmo comando continua dali.

## Se algo der errado

- **"sem vaga agora"**: o Google está sem L4 livre. A ferramenta insiste sozinha.
- **"O Google desligou a máquina"**: ela liga outra e continua de onde parou.
- **Letra diferente na legenda**: a máquina do Google não tem as fontes do Windows. O Reelumen envia as que o filme usa, se a licença da fonte deixar, e avisa quando não puder.
- **Refez cenas que já estavam prontas no PC**: é normal. As imagens das duas placas são quase iguais, mas não idênticas, e por isso cada lugar guarda as suas.

## O que é enviado

Só os arquivos que o filme usa: a cena, os modelos, os mapas, as fontes e os tempos da voz. O áudio, o `.env`, as suas chaves e o login do YouTube não saem do PC. Tudo some quando a máquina desliga.
