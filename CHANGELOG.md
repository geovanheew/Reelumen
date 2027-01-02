# Mudanças

O que mudou em cada versão, da mais nova para a mais antiga.

- **Você usa o Reelumen?** Leia a versão nova antes de atualizar. Se ela pedir algum cuidado, ele está em "Ao atualizar".
- **Você é uma IA?** O número em `package.json` diz em que versão está esta pasta. Leia daqui tudo o que for mais novo do que você conhece. Mudou o motor, um comando ou o site? Anote em "Próxima versão", com palavras simples: **Novo**, **Mais rápido**, **Mudou**, **Corrigido** ou **Ao atualizar**.

## Próxima versão

### Novo
- **TikTok no site.** Cada canal pode ter uma conta do YouTube e uma do TikTok, cada uma com o próprio ícone, login e botão de desligar. Dá para começar um canal entrando com o TikTok.
- **Mandar para o TikTok.** Na página do vídeo pronto, um clique manda o arquivo como rascunho para o aplicativo, e o site mostra a legenda para copiar. Quem posta é você. No terminal: `node reelumen.mjs tiktok nome`.
- Se o painel do TikTok não aceitar o endereço do seu PC, o login pode voltar por uma página `https` (`TIKTOK_VOLTA` no `.env`).
- Guia novo: [guias/TIKTOK.md](guias/TIKTOK.md). A chave do aplicativo fica no `.env`, em `TIKTOK_ACCOUNT01_KEY` e `TIKTOK_ACCOUNT01_SECRET`.

### Mudou
- A página "Canal e YouTube" agora se chama **Canal e contas**.
- Antes de desenhar, a IA mostra as configurações de vídeo que estão definidas e os padrões, e pergunta quais usar.

### Corrigido
- O login do TikTok parava na última etapa com "The request parameters are malformed". Baixou a versão anterior? Atualize e feche e abra o site.
- No Google Colab, refazer poucas cenas podia parar com "A máquina não conseguiu se preparar", mesmo com tudo desenhado.

## 2.1.0 (01/01/2027)

Pastas em ordem e vídeo do Blender mais rápido no Google Colab.

### Novo
- **Pulo automático no Blender, no Google Colab.** Onde o movimento é suave, a placa desenha um quadro sim, um não, e o outro é criado. Antes de pular, o Blender recria um quadro já desenhado e compara pedaço por pedaço; se não bater, desenha todos. Dá para desligar em Configurações, na parte Blender.
- **T4 High-RAM.** Ao escolher a T4, o Reelumen pede a versão com 8 processadores e, se ela não vier, usa a comum.

### Mais rápido
- **Acabamento do Blender** (tirar o tremido, criar quadros, brilho e textos) gasta cerca de metade do processador, com a mesma imagem. Era ele que segurava o fim do vídeo no Colab.
- Os Blenders que dividem o filme pegam a próxima cena livre, em vez de uma parte fixa, e a placa atende todos ao mesmo tempo (NVIDIA MPS).
- Com tudo junto, o mesmo trecho de 22 segundos caiu de 7 min 50 s para 5 min 30 s na T4 High-RAM e de 4 min 29 s para 2 min 50 s na L4.

### Mudou
- **Pastas organizadas.** A página principal do projeto tem 7 pastas, em vez de 10, e as ferramentas ficam separadas por assunto. Os comandos `node reelumen.mjs ...` e o `ABRIR-ESTUDIO.bat` são os mesmos. Seus canais, vídeos, modelos, mapas e sons não saem do lugar.
- O `README.md` diz o que tem em cada pasta.
- O modelo de vídeo novo em Blender citava um exemplo que não existia; agora cita o `projetos/exemplo-10s`.

### Ao atualizar
1. Feche o site, rode `git pull` e depois `node reelumen.mjs preparar --instalar`.
2. O Blender deste PC, as texturas baixadas e o Sculta vão sozinhos para o lugar novo no primeiro comando.
3. Tem um script seu que importa `malha`? `python ferramentas/modelagem/modelo.py compila <nome>` continua achando. Para rodar o script direto, troque `ferramentas` por `ferramentas/modelagem` nele.

### Onde foi parar cada arquivo

| Antes | Agora |
|---|---|
| `motores/blender/` | `motor/blender/` |
| `modelo-de-projeto/` e `motores/blender/modelo/filme.py` | `ferramentas/novo-projeto/` |
| `mapas/relevo.py` | `ferramentas/modelagem/relevo.py` |
| `ferramentas/modelo.py`, `malha.py` e `sculta/` | `ferramentas/modelagem/` |
| `ferramentas/voz.py`, `eleven.py`, `pronuncia.py` e `som.py` | `ferramentas/audio/` |
| `ferramentas/render.mjs`, `roteiro.mjs`, `mede.mjs`, `folha.py`, `confere.py` e `cenas-de-teste/` | `ferramentas/video/` |
| `ferramentas/colab.py`, `nuvem.py`, `nuvem/desenha.mjs` e `requirements-colab.txt` | `ferramentas/colab/` |
| `ferramentas/youtube.mjs`, `publicar.mjs` e `postagem.mjs` | `ferramentas/youtube/` |
| `ferramentas/canal.mjs`, `config.mjs`, `licenca.mjs`, `memoria.mjs` e `planos.json` | `ferramentas/canal/` |
| `ferramentas/estudio.mjs`, `pedidos.mjs`, `andamento.mjs`, `cenas.mjs`, `navegador.mjs` e `oculto.mjs` | `ferramentas/site/` |

## 2.0.0 (31/12/2026)

### Novo
- **Editor de cenas.** Na página **Cenas**, você monta o vídeo com o mouse e o agente só faz a dublagem. Dá para:
  - pôr modelos e formas simples, mover, girar e mudar o tamanho arrastando as setas;
  - fazer um objeto ir do começo ao fim da cena, cair, girar sem parar, aparecer, sumir ou separar as peças;
  - escolher um movimento de câmera pronto (aproximar, afastar, dar a volta, subir, deslizar) ou marcar o começo e o fim na mão;
  - escolher o lugar, o horário e a luz, do vídeo todo ou de uma cena só;
  - pôr textos presos aos objetos e sons;
  - criar uma cena que continua de onde a anterior parou, trocar a ordem, desfazer e refazer. Tudo é salvo sozinho.
- **Mandar dublar.** O agente recebe um resumo do que aparece em cada cena, escreve as falas que faltam e grava a voz depois do seu ok. As cenas se ajustam ao tempo da fala.
- `node reelumen.mjs novo nome --cenas` cria um vídeo para montar no editor.
- Mudou uma cena no editor? Só ela é desenhada de novo.
- **Busca de modelos e filmes** no Estúdio 3D. As teclas `/` e `Ctrl K` levam direto a ela.

### Mudou
- **Site com visual novo.** Barra igual em todas as páginas, com o andamento do vídeo que está sendo feito; ícones; menu numa coluna; peças com botão de olho para esconder; campos e barras redesenhados. As cores escolhidas em Configurações continuam valendo.
- **Faixa de cenas legível.** Em vídeo com muitas cenas, os quadrinhos agora quebram em linhas, com o número sempre inteiro.
- Com um vídeo sendo desenhado, o Estúdio 3D usa menos a placa e não atrapalha.
- No cenário "Estúdio", a luz de trás não projeta mais uma segunda sombra no piso, que parecia mancha.
- O `README.md` compara Three.js e Blender Cycles, com duas imagens, e mostra os dois jeitos de usar ray tracing: no Google Colab ou numa placa NVIDIA do próprio PC.
- **Pasta principal mais limpa.** O guia de modelos e o `canal.exemplo.json` foram para `guias/`, as listas de bibliotecas do Python para `ferramentas/` e os testes de voz para `sons/amostras/`. O `ABRIR-ESTUDIO.bat` continua no mesmo lugar.

### Corrigido
- Escrever na busca podia travar ou perder letras enquanto a imagem 3D era refinada. Agora o desenho espera você terminar.

## 1.9.5 (31/12/2026)

### Mudou
- O `AGENTE.md` diz no topo qual é a versão da pasta. Assim, a IA sabe em qual versão está trabalhando.

## 1.9.0 (31/12/2026)

### Novo
- **Desenhar no Google Colab.** O 3D, o storyboard, a voz e o som ficam no seu PC; só os quadros são desenhados numa placa L4 do Google. Use `--onde colab` ou a opção "Onde desenhar o vídeo", nas Configurações. Cada cena desce assim que fica pronta: se a máquina cair, só falta o resto. Guia: `guias/COLAB.md`.
- **Situação e desligar.** `node reelumen.mjs situacao` mostra se há máquina ligada, e `desligar` a desliga. O site avisa e tem um botão para isso. Se o PC sumir no meio do desenho, a máquina se desliga em cerca de 10 minutos.
- **Motor Blender, com ray tracing.** `node reelumen.mjs novo nome --motor cycles` cria um vídeo com a cena em `filme.py`, desenhada pelo Blender no Colab. Roteiro, voz, som, teste e limites do plano são os mesmos. Guia: `guias/BLENDER.md`.
- **Escolha do motor.** Antes de escrever a cena, a IA pergunta: Three.js, Blender Cycles ou Blender EEVEE (luz aproximada, para cena simples). O campo `motor` em `canal.json` guarda um padrão e evita a pergunta.
- **Etapas do Blender.** `ensaio` acha erros no PC sem gastar Colab, `textos` refaz legenda e som sem desenhar, e `blend` traz a cena para abrir no Blender.
- **Regravar uma parte só.** `voz <projeto> --refaz 7` grava de novo só o bloco da frase 7 e guarda a tomada antiga.
- **Voz por vídeo.** `direcao.json` aceita `jeito`, `firmeza`, `ritmo` e `pausa`. A voz escolhida para um vídeo fica guardada nele; `--voz-do-canal` volta à do canal.
- **Defeito de voz achado de graça.** Depois de gravar, a ferramenta avisa se uma frase saiu sussurrada, muda, rápida ou lenta demais, ou com som a mais. Antes de acusar uma frase de rápida demais, ela mede o som de verdade.
- **Legenda certa mesmo com tempos errados.** Quando o ElevenLabs devolve os tempos de um bloco fora do lugar, eles são refeitos pelo som.
- **Relatório do ElevenLabs.** `guias/RELATORIO-ELEVENLABS.md` mostra o caminho do áudio, quanto custa cada parte e o que foi melhorado.

### Mudou
- **Trocar uma frase custa menos.** No ElevenLabs, os blocos ficam onde estavam: só o da frase mudada é gravado. Voltar ao texto antigo não custa nada.
- **A internet caiu no meio da gravação?** As frases que chegaram inteiras são aproveitadas, e o gasto entra na conta.
- **Custo e limite em todos os modelos do ElevenLabs**, também Flash e Multilingual. O gasto guardado é conferido com o saldo.
- `pronuncia` aceita `--provedor` e `--voz`, e mostra a voz, o tom, o custo e o que seria gravado. Avisa também de pergunta de uma palavra que a voz pode ler errado, como "Duvida?".
- Ouvir uma voz do ElevenLabs no site toca a amostra pronta deles, sem gastar créditos.
- O teste técnico aceita vídeo de 60 quadros por segundo.

## 1.8.0 (31/12/2026)

### Novo
- **O que está acontecendo.** A página do vídeo agora diz, em palavras simples, o que está sendo feito: a cena, a frase que a voz fala nela, o trecho do vídeo, o que cada etapa faz e o resultado dela. Embaixo, um histórico com a hora de tudo o que já foi feito.
- **Pausar e continuar.** O botão Parar virou Pausar, e o vídeo interrompido mostra Continuar: as cenas prontas ficam guardadas, até com o PC desligado.
- **ElevenLabs mais natural.** O modelo padrão agora é o `eleven_v4_turbo`, com mais expressão e metade do preço. As frases são gravadas em blocos, para a voz ter contexto, e o PC iguala volume e ritmo.
- **Tom da voz.** `jeito` e `firmeza`, no canal, valem para todas as frases; `direcao.json`, no projeto, muda uma frase. A ferramenta avisa se alguma saiu sussurrada.
- **Limpeza da voz.** Ronco grave, "s" forte e sopro entre as palavras saem sozinhos, e o corte entre as frases cai sempre no silêncio.
- **Menos eco na voz do ElevenLabs.** Quando ela vem com som de sala, a cauda das palavras é abaixada no PC, sem gastar crédito.
- **Volume da voz.** Nova opção nas Configurações, em Áudio. Muda só a mixagem, sem gravar de novo.
- **Guia de som.** `guias/SOM.md` explica o tratamento, como ler o relatório e o que mudar quando algo soa errado.
- **Trava de gasto.** `pronuncia` mostra quanto a gravação vai custar. `voz` avisa o custo e o saldo, e para se faltar crédito ou se o vídeo passar do limite.

### Mudou
- Os efeitos sonoros ficaram uns 5 dB mais altos, ainda abaixo da voz. O vídeo sai em -16 LUFS e começa mais baixo, subindo em 1,2 s, para não assustar quem abre.
- O conferidor de roteiro reconhece mais jeitos de contar um problema, e a receita pede que a primeira frase seja a mais forte.
- Todo áudio pago é guardado antes da montagem. Rodar `voz` de novo não cobra outra vez.

## 1.7.0 (31/12/2026)

### Novo
- **Três receitas de roteiro:** construção em cadeia, truque absurdo e segredo revelado, com tempos, estrutura e exemplo. Vieram do estudo de 74 Shorts de explicação com muitas views.
- **Conferidor de roteiro.** `node reelumen.mjs roteiro <projeto>` mede o texto antes da voz: duração, trecho em que nada dá errado, peças sem nome, frase longa, começo repetido e abertura fraca. Só avisa, nunca impede a gravação.

### Mudou
- O guia de roteiros ganhou regras para todo vídeo: três aberturas para escolher uma, uma primeira frase com perigo ou absurdo já acontecendo, a falha antes da peça, o nome depois da explicação e uma última frase que vira a chave.
- O `STORYBOARD.md` de projeto novo traz espaço para as três aberturas e a tabela da cadeia, com falha, conserto, nome e fonte.

## 1.6.0 (31/12/2026)

### Novo
- **Corretor de pronúncia.** A voz recebe siglas, números, unidades, horas e números romanos escritos como se fala; a legenda continua com o texto normal. Palavra de outra língua, nome próprio ou sigla duvidosa param a gravação antes de sair errado, e a resposta fica guardada em `pronuncia.json`, do projeto, do canal ou geral. `node reelumen.mjs pronuncia <projeto>` mostra como cada frase vai ser falada.

## 1.5.0 (31/12/2026)

### Novo
- **Memória do canal.** Guarda o título e um resumo de cada vídeo já feito. A IA compara antes de sugerir uma ideia ou escrever um roteiro, para não repetir. Você vê, adiciona e apaga na página **Memória** do site, ou com `node reelumen.mjs memoria`.

## 1.4.0 (31/12/2026)

### Novo
- **Comparação da suavização no README**, com um prédio e a ponte sem suavização e em 2x, 4x, 8x e 16x.

### Mudou
- **Suavização no Free vai até 2x**, na prévia e no vídeo final. As opções 4x, 8x, 16x e Automático ficam no Pro.

## 1.3.0 (31/12/2026)

### Novo
- **Logo do Reelumen**, no README e na marca do Free.

### Mudou
- A marca do Free agora é "by Reelumen", pequena, no canto direito de baixo, nos vídeos e nas fotos do estúdio 3D.
- O encerramento do canal, que colava o mesmo vídeo no fim de todos, saiu. O vídeo termina na última cena.
- A água do vídeo de exemplo não mostra mais um padrão xadrez.

## 1.2.0 (31/12/2026)

### Novo
- **Free ou Pro ao lado do nome**, em verde ou vermelho, no site, no estúdio 3D, no título da aba e no terminal. O plano grátis passa a se chamar Reelumen Free.
- **Cores do site** em Configurações: cinco fundos, sendo um claro, sete cores de destaque ou a cor que você quiser. Não muda os vídeos.
- **Botão Sair.** O site agora lembra o canal em que você está e volta direto para ele, inclusive vindo do estúdio 3D. Só o botão Sair faz a escolha de canal voltar. O login do YouTube continua guardado.

### Mudou
- **Estúdio 3D no Free:** fotos em até 720p com marca d'água pequena, qualidade até "Bom" e até 3 luzes salvas. Vista explodida, corte e movimento de câmera ficam no Pro.
- Menus, barras e listas cabem melhor em telas de 1366 × 768 e 1600 × 900, e em janelas estreitas.

### Corrigido
- Na página Voz, o preço de cada serviço aparecia espremido.
- O estúdio 3D dizia que a luz foi salva mesmo quando não conseguia salvar.

## 1.1.0 (31/12/2026)

### Novo
- **Grátis e Pro.** No grátis: até 720p, marca d'água pequena e até 30 segundos. No Pro: até 4K, sem marca e sem limite. A chave é conferida no próprio computador, sem internet. Quem usava a 1.0.0 passa a ter os limites do grátis.
- **Tamanho do vídeo final** em Configurações: 720p, 1080p ou 4K.
- **Vários canais.** Cada um tem nome, assuntos, voz, configurações e vídeos próprios, em `canais/<id>/`. O site abre perguntando qual canal usar.
- **YouTube, opcional.** Entrar com a conta do Google, enviar, publicar na hora, agendar e ver o Analytics. Passo a passo com fotos em `guias/YOUTUBE.md`.
- **Voz pelo site.** Ouça e escolha a voz de cada canal, sem editar arquivo.
- **Vídeo de exemplo.** `projetos/exemplo-10s` traz roteiro, storyboard, modelo 3D e voz: baixou, renderizou.
- **Configurações por canal**, e não mais para o computador inteiro.
- Comandos `canais`, `entrar` e `publicar`, e a opção `--canal` em `novo`.
- `LOCAL.md`: regras só suas para a IA, que não vão para o GitHub.

### Mudou
- `ABRIR-ESTUDIO.bat` mantém a janela aberta enquanto o site funciona. Fechar a janela, ou clicar em "Encerrar o site", desliga tudo.
- O `canal.json` da raiz virou `canais/<id>/canal.json`. A mudança é automática na primeira vez que você abrir.
- `canal.json` ganhou os campos `assuntos` e `horario`.

### Corrigido
- O encerramento feito em outro tamanho agora é ajustado, em vez de impedir o vídeo.
- O desenho ficava 2 minutos parado, sem explicar, quando faltava o Three.js ou um modelo. Agora ele para na hora e diz o que falta.

## 1.0.0

- Primeira versão: motor de vídeo 3D, estúdio no navegador, tipos de vídeo e de roteiro, cinco serviços de voz.
