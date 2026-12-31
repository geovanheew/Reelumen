# Reelumen

**Escreva uma ideia. Receba um vídeo 3D pronto para postar.**

O Reelumen transforma um roteiro em vídeo vertical (1080 × 1920) com cenas 3D, narração, legenda e som. Você conversa com uma IA de programação, como o Claude Code, e ela monta as cenas. O desenho acontece no seu computador, sem mensalidade de editor e sem marca d'água.

> "Quero um vídeo de 40 segundos mostrando como uma ponte de pedra fica em pé sem cimento."

É esse o tipo de frase que começa um vídeo aqui.

## O que dá para fazer

| | |
|---|---|
| 🏗️ **Construção** | casas, pontes e máquinas montadas peça por peça |
| 📖 **História** | um acontecimento contado em cenas, com virada e final |
| ⚙️ **Como funciona** | o objeto se abre e o mecanismo trabalha na sua frente |
| ⚖️ **Comparação** | tamanho, força ou velocidade, lado a lado |
| 💡 **Curiosidades** | um fato surpreendente por cena |
| 🌍 **Ciência, "E se...?" e produto** | do corpo humano a uma ideia que ainda não existe |

Você também escolhe o **jeito de contar**: passo a passo, mistério, linha do tempo, lista, duelo, personagem ou problema e solução. Dá para misturar e mudar a cada vídeo.

## Comece em 5 minutos

**1. Tenha isto instalado** (Windows 10 ou 11, com Chrome, Edge ou Brave). No PowerShell:

```powershell
winget install OpenJS.NodeJS.LTS
winget install Python.Python.3.12
winget install Gyan.FFmpeg
```

Feche e abra o terminal depois.

**2. Baixe o Reelumen e deixe que ele se arrume:**

```powershell
git clone https://github.com/geovanheew/Reelumen.git
cd Reelumen
node reelumen.mjs preparar --instalar
```

Ele instala as bibliotecas, desenha os cenários e avisa se faltar alguma coisa. Os cenários levam alguns minutos, só na primeira vez.

**3. Abra a pasta na sua IA e diga:**

> Leia o AGENTE.md e configure o meu canal.

Ela pergunta o nome do canal, o assunto, o tipo de vídeo, o tipo de roteiro, a voz e o visual, e guarda tudo. É uma vez só.

**4. Peça o primeiro vídeo:**

> Faça um vídeo sobre como nasce um arranha-céu.

A IA mostra uma prévia. Você aprova ou pede mudanças, e só então sai o vídeo final.

<details>
<summary><b>Quero testar antes, sem IA nenhuma</b></summary>

O projeto-modelo já é um videozinho: uma casa construída bloco por bloco.

```powershell
node reelumen.mjs novo minha-casa
node reelumen.mjs voz minha-casa
node reelumen.mjs final minha-casa
```

O vídeo aparece em `projetos/minha-casa/saida/video.mp4`. Num teste com uma placa de vídeo simples, de 2012, esses 8 segundos ficaram prontos em cerca de um minuto e meio.

</details>

## A voz é você quem escolhe

| Voz | Custo | Bom para |
|---|---|---|
| **Microsoft Edge** (Antonio, Francisca...) | grátis, sem cadastro | começar agora |
| **Piper** | grátis, funciona sem internet | não depender de serviço nenhum |
| **Sua própria voz** | grátis | dar a sua cara ao canal |
| **ElevenLabs** | pago, com cota grátis | narração mais expressiva |
| **Microsoft Azure** | pago, com cota grátis | as vozes da Microsoft pelo caminho oficial |

Ouça antes de decidir:

```powershell
node reelumen.mjs amostra --provedor edge --voz pt-BR-FranciscaNeural
```

Prefere sem narração? Também pode: só legenda e som, ou vídeo mudo. Os detalhes estão em [guias/VOZES.md](guias/VOZES.md).

## Um estúdio dentro do navegador

Dê dois cliques em **`ABRIR-ESTUDIO.bat`**. O site abre no seu navegador e só existe no seu computador.

- **Produção:** acompanhe o vídeo sendo desenhado, com barra de progresso e tempo restante.
- **Novo vídeo:** escreva ou envie o storyboard, escolha o tipo e crie.
- **Modelos e luz:** gire, corte e desmonte objetos 3D; teste sol, noite, neblina e neve.
- **Configurações:** troque qualidade por velocidade. Cada opção explica o que muda na imagem e no tempo.

## Como funciona por dentro

```mermaid
flowchart LR
  A[Sua ideia] --> B[Roteiro] --> C[Voz] --> D[Cenas 3D] --> E[Prévia]
  E -->|ajustes| D
  E -->|aprovado| F[Vídeo final]
```

A voz vem primeiro porque **ela manda no tempo**: cada cena começa junto com a frase que explica. Mudou uma frase? As cenas se ajustam sozinhas.

Cada quadro é desenhado várias vezes e a média vira a imagem. É daí que saem a sombra macia, o borrão de movimento e o desfoque de câmera. E só a cena que mudou é refeita.

## Comandos

| Comando | O que faz |
|---|---|
| `node reelumen.mjs preparar` | confere se está tudo instalado |
| `node reelumen.mjs canal` | mostra a configuração do canal |
| `node reelumen.mjs vozes edge` | lista as vozes de um serviço |
| `node reelumen.mjs novo nome` | cria um vídeo |
| `node reelumen.mjs voz nome` | grava a narração |
| `node reelumen.mjs quadros nome` | tira uma foto de cada cena |
| `node reelumen.mjs previa nome` | faz a prévia, pequena e rápida |
| `node reelumen.mjs final nome` | faz o vídeo de postar |
| `node reelumen.mjs lista` | mostra seus vídeos |

Caiu a luz no meio? Rode o mesmo comando: ele continua de onde parou.

## Perguntas comuns

**Preciso saber programar?** Não. A IA escreve as cenas; você diz o que quer ver.

**Preciso pagar?** O Reelumen não cobra nada. A IA que você usa pode cobrar, e as vozes do ElevenLabs e do Azure também, se você escolher uma delas.

**Meu computador aguenta?** Quanto melhor a placa de vídeo, mais rápido. Em PC fraco, use o ajuste "Rápido" nas Configurações.

**Funciona em Mac ou Linux?** Só foi testado no Windows.

**Vem com modelos, músicas ou efeitos?** Não. A IA cria os objetos de cada vídeo, e os sons são os que você colocar em `sons/`. Sem eles, o vídeo sai só com a voz.

**Minhas chaves e meus vídeos vão para o GitHub?** Não. `canal.json`, `.env`, vídeos, modelos e sons estão no `.gitignore`.

## Onde está cada coisa

| Arquivo | Para quê |
|---|---|
| [AGENTE.md](AGENTE.md) | o guia que a IA segue |
| [guias/TIPOS-DE-VIDEO.md](guias/TIPOS-DE-VIDEO.md) | o que faz cada tipo de vídeo funcionar |
| [guias/TIPOS-DE-ROTEIRO.md](guias/TIPOS-DE-ROTEIRO.md) | as formas de contar, com exemplos |
| [guias/VOZES.md](guias/VOZES.md) | como configurar cada voz |
| [guias/BENCHMARK-CANAIS.md](guias/BENCHMARK-CANAIS.md) | o que os grandes canais 3D fazem bem |
| [WORKFLOW-MODELOS.md](WORKFLOW-MODELOS.md) | como os objetos 3D são criados |

## Licença

[MIT](LICENSE): use, mude e compartilhe à vontade, inclusive para ganhar dinheiro. Só mantenha o aviso de autoria. Os vídeos que você faz são seus. As bibliotecas e as vozes que você instala têm licenças próprias.

Boa produção. E, se o seu vídeo ficar bonito, conta para a gente. 🎬
