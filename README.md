<h1 align="center"><img src="guias/imagens/logo.svg" alt="Reelumen" width="440"></h1>

**Escreva uma ideia. Receba um vídeo 3D pronto para postar.**

O Reelumen transforma um roteiro em vídeo vertical com cenas 3D, narração, legenda e som. Você conversa com uma IA de programação, como o Claude Code, e ela monta as cenas. O desenho acontece no seu computador, sem mensalidade, ou no Google Colab, se você preferir.

> "Quero um vídeo de 30 segundos mostrando como uma ponte de pedra fica em pé sem cimento."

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

## Escolha o motor: Three.js ou Blender Cycles

**O mesmo roteiro, a mesma voz, dois motores.** Quer velocidade? Vá de Three.js. Quer cara de cinema, com o metal refletindo as lâmpadas e o vidro pegando o pôr do sol? Vá de **Blender Cycles com ray tracing**. Você escolhe a cada vídeo.

| Sobre o mar | No galpão |
|---|---|
| ![Míssil sobre o mar: Three.js à esquerda, Blender Cycles com ray tracing à direita](guias/imagens/motores-mar.jpg) | ![Míssil num galpão: Three.js à esquerda, Blender Cycles com ray tracing à direita](guias/imagens/motores-galpao.jpg) |

<sub>O resultado do seu vídeo depende da cena, dos modelos e das luzes.</sub>

| | ⚡ Three.js | 🎬 Blender Cycles + ray tracing |
|---|---|---|
| **Ideal para** | postar sempre, com pouca espera | a cena que faz a pessoa parar de rolar a tela |
| **Imagem** | limpa e direta | luz, sombra, vidro e metal calculados raio por raio |
| **Velocidade** | rápido até em placa simples | mais lento, porque segue o caminho da luz |
| **Onde desenha** | no seu PC ou no Google Colab | no Google Colab ou na placa NVIDIA do seu PC |

Os dois funcionam no Free e no Pro.

### Dois jeitos de ligar o ray tracing

**☁️ No Google Colab: seu PC pode ser fraco.** Uma placa forte do Google faz o trabalho pesado, e você nem precisa instalar o Blender. O Colab é pago à parte, direto ao Google. Prepare uma vez com [guias/COLAB.md](guias/COLAB.md) e crie o vídeo:

```powershell
node reelumen.mjs novo nome-do-video --motor cycles
```

**🖥️ Na placa do seu PC: sem pagar nuvem.** Serve placa NVIDIA de 2014 em diante. Se for uma RTX, o Cycles usa os núcleos de ray tracing dela. Instale o Blender uma vez, como mostra [guias/BLENDER.md](guias/BLENDER.md#blender-no-pc-opcional), e crie o vídeo:

```powershell
node reelumen.mjs novo nome-do-video --motor cycles --onde pc
```

No PC, o vídeo sai a 30 quadros por segundo. No Colab, sai a 60 e com um acabamento que tira o tremido.

**Não sabe qual escolher?** Comece com o Three.js. Se mudar de ideia, o roteiro e a voz ficam: só as cenas são refeitas.

## Free ou Pro

| | Free | Pro |
|---|---|---|
| Resolução | até 720p | até 4K |
| Suavização (bordas, sombras e movimento) | até 2x | até 16x |
| Marca d'água | "by Reelumen", pequena, no canto de baixo | não tem |
| Duração | até 30 s por vídeo | sem limite |
| Fotos do estúdio 3D | 720p, com marca | até 1080 × 1920, ou 2560 de largura |
| Vista explodida, corte e movimento de câmera | não tem | tem |
| Qualidade máxima no estúdio 3D | não tem | tem |
| Luzes salvas | até 3 | sem limite |
| Suporte | comunidade | prioridade |

Todo o resto é igual: modelos, vozes, vários canais, cores do site e YouTube. O nome do plano aparece ao lado de "Reelumen": **Free** em verde ou **Pro** em vermelho.

**Tem uma chave?** Cole em **Plano**, no site, ou rode `node reelumen.mjs ativar SUA-CHAVE`. Ela é conferida no seu computador, sem internet, e continua valendo depois de cada atualização. Para conseguir a sua, fale com o autor pelo [GitHub](https://github.com/geovanheew).

### Suavização: a diferença na imagem

Sem suavização, as bordas saem em degraus, as grades finas ficam quebradas e a sombra é dura. Cada nível desenha o mesmo quadro mais vezes e junta tudo: **2x** desenha duas vezes, **16x** desenha dezesseis. Quanto maior o número, mais limpa a imagem e mais demorado o vídeo.

As fotos abaixo saíram direto do Reelumen, no mesmo instante e com a mesma câmera. Só o nível muda.

**Prédio de tijolos:** repare nas grades da escada, na sombra dos degraus e na borda do telhado.

![O mesmo prédio sem suavização e com 2x, 4x, 8x e 16x](guias/imagens/suavizacao-predio.jpg)

**Ponte de pedra:** repare na pedra caindo. Com poucos passos, o movimento vira cópias separadas; com 16x, vira um borrão contínuo.

![A mesma ponte sem suavização e com 2x, 4x, 8x e 16x](guias/imagens/suavizacao-ponte.jpg)

O Free vai até 2x. O Pro libera 4x, 8x e 16x.

O código é aberto (MIT). Quem compra o Pro apoia o projeto e ganha suporte.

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

**3. Teste com o vídeo de exemplo** (roteiro, modelo 3D e voz já vêm prontos):

```powershell
node reelumen.mjs final exemplo-10s
```

O resultado, de uns 10 segundos, sai em `projetos/exemplo-10s/saida/video.mp4`. Numa placa de vídeo simples, de 2012, levou cerca de 1 minuto no Reelumen Free.

**4. Abra a pasta na sua IA e diga:**

> Leia o AGENTE.md e configure o meu canal.

Ela pergunta o nome do canal, o assunto, o tipo de vídeo, o tipo de roteiro, a voz e o visual, e guarda tudo. É uma vez só. Prefere fazer sozinho? Veja [Configure o seu canal](#configure-o-seu-canal).

**5. Peça o primeiro vídeo:**

> Faça um vídeo sobre como nasce um arranha-céu.

A IA mostra uma prévia. Você aprova ou pede mudanças, e só então sai o vídeo final.

<details>
<summary><b>Quero criar um vídeo sem IA nenhuma</b></summary>

Todo vídeo novo começa com um modelo pronto: uma casa construída bloco por bloco.

```powershell
node reelumen.mjs novo minha-casa
node reelumen.mjs voz minha-casa
node reelumen.mjs final minha-casa
```

O vídeo aparece em `projetos/minha-casa/saida/video.mp4`.

</details>

## Configure o seu canal

Dê dois cliques em **`ABRIR-ESTUDIO.bat`**. A primeira tela pergunta qual canal usar.

1. Clique em **Adicionar canal**.
2. Escolha **Preencher à mão** ou entre com o **YouTube** ou o **TikTok**, que já trazem o nome e a foto.
3. Diga os assuntos, o público, o tipo de vídeo e o que nunca pode aparecer. É isso que a IA lê antes de sugerir uma ideia.
4. Em **Voz**, ouça e escolha quem narra.
5. Em **Memória**, anote os vídeos que você já fez, para a IA não repetir o tema.
6. Em **Configurações**, troque qualidade por velocidade.

Tem mais de um canal? Repita. Cada um guarda a própria voz, os próprios ajustes e os próprios vídeos.

## Ligue o YouTube (opcional)

Com o YouTube ligado, o site envia, agenda e mostra o Analytics. Resumo:

1. No Google Cloud, ative a **YouTube Data API v3** e a **YouTube Analytics API**.
2. Em **Público-alvo**, adicione o e-mail do dono do canal em **Usuários de teste**.
3. Em **Clientes**, crie um **App para computador** e baixe o JSON.
4. No site, envie esse arquivo e clique em **Entrar com o YouTube**.

![Onde adicionar o usuário de teste no Google Cloud](guias/imagens/youtube-4-publico.png)

**O passo a passo completo, com uma foto por tela, está em [guias/YOUTUBE.md](guias/YOUTUBE.md).** O JSON e o login ficam fora desta pasta e nunca vão para o GitHub.

## Ligue o TikTok (opcional)

Cada canal pode ter as duas contas, e o site mostra qual é qual. Com o TikTok ligado, um clique manda o vídeo como **rascunho** para o aplicativo; você cola a legenda e posta.

1. Crie um aplicativo em [developers.tiktok.com](https://developers.tiktok.com/), com **Login Kit** e **Content Posting API**.
2. Escreva a **Client key** e o **Client secret** no arquivo `.env`.
3. No site, em **Canal e contas**, clique em **Entrar com o TikTok**.

**O passo a passo está em [guias/TIKTOK.md](guias/TIKTOK.md).**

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

![Estúdio com o vídeo de exemplo aberto](guias/imagens/estudio.jpg)

- **Canais:** troque de canal ou adicione outro.
- **Produção:** acompanhe o vídeo sendo desenhado, com barra de progresso e tempo restante.
- **Novo vídeo:** escreva ou envie o storyboard, escolha o tipo e crie.
- **Cenas:** monte o vídeo com o mouse e deixe só a voz com a IA. Veja [abaixo](#monte-as-cenas-a-ia-dubla).
- **Modelos e luz:** gire, corte e desmonte objetos 3D; teste sol, noite, neblina e neve.
- **Voz:** ouça e escolha a voz de cada canal.
- **Publicar e Analytics:** com o YouTube ligado, envie, agende e veja os números. Com o TikTok, mande o rascunho.
- **Configurações:** troque qualidade por velocidade. Cada opção explica o que muda na imagem e no tempo.

A janela preta fica aberta enquanto o site funciona. Para desligar, feche a janela ou clique em **Encerrar o site**.

### Monte as cenas, a IA dubla

![Editor de cenas com um vídeo aberto](guias/imagens/cenas.jpg)

Na página **Cenas**, você faz as imagens sem escrever código:

1. **Ponha objetos:** modelos seus ou formas simples. Arraste as setas para mover, girar e mudar o tamanho.
2. **Faça mexer:** diga onde cada objeto começa e onde termina. Ele também pode cair, girar, sumir ou se desmontar.
3. **Escolha a câmera:** use um movimento pronto ou gire até achar o ângulo.
4. **Mande dublar:** a IA escreve uma fala para cada cena, mostra para você aprovar e grava a voz. As cenas se ajustam ao tempo da fala.

O que aparece no editor é o mesmo que sai no vídeo.

## Como funciona por dentro

```mermaid
flowchart LR
  A[Sua ideia] --> B[Roteiro] --> C[Voz] --> D[Cenas 3D] --> E[Prévia]
  E -->|ajustes| D
  E -->|aprovado| F[Vídeo final]
```

A voz vem primeiro porque **ela manda no tempo**: cada cena começa junto com a frase que explica. Mudou uma frase? As cenas se ajustam sozinhas.

Cada quadro é desenhado várias vezes e a média vira a imagem. É daí que saem a sombra macia, o borrão de movimento e o desfoque de câmera. E só a cena que mudou é refeita.

## PC fraco? Desenhe na nuvem (opcional)

Você continua criando tudo no seu computador: modelos, storyboard, voz e som. Só o desenho dos quadros vai para uma placa forte do **Google Colab**.

```powershell
node reelumen.mjs final nome-do-video --onde colab
```

Na placa L4, um vídeo em 1080p saiu a cerca de 20 quadros por segundo, contra 4 numa placa simples de 2012. O Colab é pago, à parte, direto ao Google, e a máquina é desligada sozinha no fim. Passo a passo: [guias/COLAB.md](guias/COLAB.md).

## Comandos

| Comando | O que faz |
|---|---|
| `node reelumen.mjs preparar` | confere se está tudo instalado |
| `node reelumen.mjs canais` | lista os seus canais |
| `node reelumen.mjs canal id` | mostra a configuração de um canal |
| `node reelumen.mjs plano` | mostra se está no Free ou no Pro |
| `node reelumen.mjs vozes edge` | lista as vozes de um serviço |
| `node reelumen.mjs novo nome` | cria um vídeo |
| `node reelumen.mjs voz nome` | grava a narração |
| `node reelumen.mjs quadros nome` | tira uma foto de cada cena |
| `node reelumen.mjs previa nome` | faz a prévia, pequena e rápida |
| `node reelumen.mjs final nome` | faz o vídeo de postar |
| `node reelumen.mjs situacao` | mostra se há máquina do Colab ligada |
| `node reelumen.mjs desligar` | desliga a máquina do Colab |
| `node reelumen.mjs publicar nome` | mostra a postagem; com `--enviar`, manda ao YouTube |
| `node reelumen.mjs tiktok nome` | mostra o que iria; com `--enviar`, manda o rascunho ao TikTok |
| `node reelumen.mjs lista` | mostra seus vídeos |

Caiu a luz no meio? Rode o mesmo comando: ele continua de onde parou.

## Perguntas comuns

**Preciso saber programar?** Não. A IA escreve as cenas; você diz o que quer ver.

**Preciso pagar?** Não para usar o Reelumen Free, que é grátis. O Pro é opcional. A IA que você usa pode cobrar, e as vozes do ElevenLabs e do Azure também, se você escolher uma delas.

**Meu computador aguenta?** Quanto melhor a placa de vídeo, mais rápido. Em PC fraco, use o ajuste "Rápido" nas Configurações ou desenhe no Google Colab.

**Funciona em Mac ou Linux?** Só foi testado no Windows.

**Vem com modelos, músicas ou efeitos?** Não. A IA cria os objetos de cada vídeo, e os sons são os que você colocar em `sons/`. Sem eles, o vídeo sai só com a voz.

**Minhas chaves e meus vídeos vão para o GitHub?** Não. Canais, `.env`, vídeos, modelos e sons estão no `.gitignore`. Os logins do YouTube e do TikTok e a chave do Pro ficam fora da pasta.

**Como atualizo sem perder nada?** Rode `git pull` na pasta e depois `node reelumen.mjs preparar --instalar`. Seus canais, vídeos, modelos e chaves não são tocados. O site estava aberto? Feche e abra de novo. As novidades de cada versão estão no [CHANGELOG.md](CHANGELOG.md).

## Onde está cada coisa

Você só precisa de dois arquivos: `ABRIR-ESTUDIO.bat`, que abre o site, e `AGENTE.md`, que a sua IA lê.

| Pasta | O que tem |
|---|---|
| `projetos/` | os seus vídeos, um por pasta. Já vem com o `exemplo-10s` |
| `modelos/` | os seus modelos 3D, usados em vários vídeos |
| `sons/` | os seus efeitos e músicas |
| `guias/` | tudo explicado, um assunto por arquivo |
| `estudio/` | as páginas do site local |
| `motor/` | quem desenha: Three.js e, em `motor/blender/`, o Blender |
| `ferramentas/` | as peças que os comandos usam, separadas por assunto |

`canais/` e `mapas/` aparecem no seu PC depois do primeiro uso e não vão para o GitHub.

### Guias

| Arquivo | Para quê |
|---|---|
| [AGENTE.md](AGENTE.md) | o guia que a IA segue |
| [guias/TIPOS-DE-VIDEO.md](guias/TIPOS-DE-VIDEO.md) | o que faz cada tipo de vídeo funcionar |
| [guias/TIPOS-DE-ROTEIRO.md](guias/TIPOS-DE-ROTEIRO.md) | as formas de contar, com exemplos |
| [guias/VOZES.md](guias/VOZES.md) | como configurar cada voz |
| [guias/SOM.md](guias/SOM.md) | como o som é tratado e o que fazer com eco, voz alta ou efeito baixo |
| [guias/COLAB.md](guias/COLAB.md) | como desenhar no Google Colab |
| [guias/BLENDER.md](guias/BLENDER.md) | como fazer um vídeo com ray tracing, no Blender |
| [guias/RELATORIO-ELEVENLABS.md](guias/RELATORIO-ELEVENLABS.md) | quanto custa a voz do ElevenLabs e como gastar menos |
| [guias/YOUTUBE.md](guias/YOUTUBE.md) | como ligar o YouTube, com fotos |
| [guias/TIKTOK.md](guias/TIKTOK.md) | como ligar o TikTok e mandar rascunhos |
| [CHANGELOG.md](CHANGELOG.md) | o que mudou em cada versão |
| [guias/BENCHMARK-CANAIS.md](guias/BENCHMARK-CANAIS.md) | o que os grandes canais 3D fazem bem |
| [guias/WORKFLOW-MODELOS.md](guias/WORKFLOW-MODELOS.md) | como os objetos 3D são criados |

## Licença

[MIT](LICENSE): use, mude e compartilhe à vontade, inclusive para ganhar dinheiro. Só mantenha o aviso de autoria. Os vídeos que você faz são seus. As bibliotecas e as vozes que você instala têm licenças próprias.

Boa produção. E, se o seu vídeo ficar bonito, conta para a gente. 🎬
