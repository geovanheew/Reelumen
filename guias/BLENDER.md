# Motor Blender: ray tracing

O Reelumen desenha com um destes programas. O roteiro, a voz, o som e o teste são os mesmos em todos.

| Motor | Cena | Onde desenha | Quando usar |
|---|---|---|---|
| `three` (padrão) | `filme.js` | no PC ou no Colab | quase sempre: rápido e grátis |
| `cycles` | `filme.py` | no Colab | vidro, metal, luz e reflexo como os de verdade |
| `eevee` | `filme.py` | no Colab | cena simples, sem muitas plantas, em que a luz aproximada basta |

A escolha fica em `video.json`, no campo `"motor"`. Sem ele, vale o Three.js. Um canal pode ter o seu padrão, com `"motor"` em `canal.json`.

**Antes do primeiro vídeo**, prepare o Colab: [COLAB.md](COLAB.md). Você não precisa instalar o Blender: a máquina do Google baixa sozinha.

## Caminho de um vídeo

```powershell
node reelumen.mjs novo nome-do-video --motor cycles
```

1. Preencha `STORYBOARD.md` e `narracao.txt`. Mostre o texto ao criador.
2. `roteiro`, `pronuncia` e `voz`, como em qualquer vídeo.
3. Escreva `filme.py`. Exemplo completo: `projetos/exemplo-10s/filme.py`.
4. `node reelumen.mjs ensaio nome-do-video` acha os erros no PC, sem gastar Colab. É opcional: veja "Blender no PC".
5. `quadros`: uma foto por cena, já com a qualidade do Colab. Arrume tudo de uma vez.
6. `previa`, e espere o ok do criador.
7. `final`.

Mudou só o texto da legenda ou o som? `node reelumen.mjs textos nome-do-video` refaz sem ligar o Colab. Rótulo novo precisa de `previa` ou `final`. Cena que não mudou não é desenhada de novo.

`node reelumen.mjs blend nome-do-video` traz a cena para abrir no Blender, em `saida/filme.blend`.

Para ver o exemplo pronto no Blender sem mexer nele, copie a pasta `projetos/exemplo-10s` com outro nome e ponha `"motor": "cycles"` no `video.json` da cópia.

## Escrever o filme.py

`criar(F)` monta a cena uma vez. Medidas em **metros**, **Z para cima**, frente em **-Y**: a câmera costuma ficar em Y negativo.

- **Tempo:** `F.T.palavra('fecha')`, `F.T.frase(2)['inicio']`, `F.T.duracao`. Nunca escreva à mão o segundo de algo que a voz comenta.
- **Câmera:** `F.monta_planos([dict(pos=[começo, fim], olha=(x, y, z), fov=40, abertura=.03, foco=None, tremor=0, frases=1)])`. `abertura` é o desfoque: 0 deixa tudo nítido; de .01 a .03 para coisa pequena; até .1 para cena de vários metros.
- **Movimento:** `F.atualiza = atualiza`, com `atualiza(t)`, que só pode depender de `t`. Antes de cada quadro tudo volta ao lugar de origem; por isso `o.location.x += valor` é o jeito certo. Para luz ou material: `F.anima(luz.data, 'energy', lambda t: ...)`.
- **Curvas:** `passo(t, a, b)` vai de 0 a 1 com suavidade; `cai` para queda, `sai` para chegada rápida, `mola` para balanço, `mix`, `mix3`, `lim`.
- **Formas:** `F.caixa`, `F.cilindro`, `F.esfera`, `F.torno` (perfil girado), `F.extruda` (placa com contorno), `F.tubo`, `F.texto3d`, `F.malha`, `F.corta(alvo, faca)`, `F.grupo`, `F.mostra(alvo, True/False)`. Todas aceitam `pos=`, `rot=` em graus e `chanfro=`.
- **Modelos:** `F.modelo('peca.glb')` ou `.blend`, da pasta `modelos/` do projeto ou da raiz. Devolve as peças pelo nome. `veste={'material antigo': 'ferro'}` troca os materiais.
- **Materiais:** `F.mat('pedra', tinta='#cf9a4a', tam=2)`. A lista está em `MATS`, em `motores/blender/motor/reelumen.py`.
- **Lugar:** `F.ceu(hora, sol=(direção, altura))` com dia, limpo, tarde, entardecer, por_do_sol, nublado ou noite; `F.estudio()` para objeto isolado; `F.terreno(alt, mat, mat2, mistura)`, `F.agua` e `F.neblina`, que é bonita e lenta.
- **Plantas e pedras:** `F.espalha('grama', F.sorteia(quantos, de, até, tamanho, alt, aceita))`. Tipos em `PLANTAS`.
- **Efeitos:** `F.fumaca(pos, inicio, fogo=0)` e `F.faiscas(pos, inicio)`. Uma nuvem por lugar: duas que se encostam mostram uma borda reta.
- **Textos e sons:** `F.rotulo(título, subtítulo, ponto, a, z, lado, y)`, `F.numero`, `F.som(nome, t, volume)`.

O EEVEE usa a mesma cena do Cycles, mas não é sempre mais rápido: na ponte do exemplo, com 48 mil tufos de grama, levou 8 segundos por quadro. Meça com `quadros` antes de escolher.

Os mapas de `mapas/` e as peças de `motor/` são do Three.js: não funcionam aqui.

## Qualidade

As opções ficam no site, em **Configurações**, na parte **Blender**, ou no `config.json` do vídeo:

| Opção | Valores | O que faz |
|---|---|---|
| `qualidadeBlender` | `rapida`, `boa` (padrão), `alta`, `maxima` | limpeza da imagem |
| `desenhoBlender` | `720` (padrão), `1080` | largura desenhada; 720 é ampliado depois |
| `fpsBlender` | `60` (padrão), `30` | quadros por segundo, só no Colab |
| `puloBlender` | ligado (padrão), desligado | não desenha o quadro que dá para criar sem perda, só no Colab |

Para melhorar a imagem, mude primeiro o `desenhoBlender`: `boa` em 1080 fica melhor que `maxima` em 720, e em menos tempo. As opções de suavização, sombra e plantas do Three.js não valem aqui. O limite do plano Free (720p, 30 segundos e marca d'água) vale igual.

## Velocidade

A placa desenha 30 quadros por segundo de vídeo. O acabamento tira o tremido e cria os quadros do meio, para chegar a 60. No `filme.py`, em segundos:

- **Pulo automático:** onde o movimento é suave, o Blender desenha um quadro sim, um não. Antes de pular, recria um quadro já desenhado e compara pedaço por pedaço; se não bater, desenha todos. Não precisa marcar nada.
- `F.salta = [(a, b)]`: força esse pulo, sem conferir. Só em câmera lenta e com nada rápido na cena.
- `F.dobra = [(a, b)]`: impacto ou estilhaço. Desenha os 60 de verdade; use em 1 segundo, não na cena toda.
- `F.pula = [(a, b)]`: outra imagem cobre a tela inteira.
- `F.amostras_em = [(a, b, n)]`: 8 a 10 em fumaça, 14 a 16 no resto. Menos que isso serrilha o vidro. Escreva sempre o valor da qualidade `boa`; as outras se ajustam sozinhas.
- Céu que muda de força: use `F.anima` e mantenha o valor parado dentro do plano. Cada mudança faz o Blender refazer o céu.

## O que faz a imagem ficar boa

- Gancho no primeiro quadro: a cena já começa acontecendo.
- Nada de canto vivo: todo objeto feito à mão leva `chanfro`.
- Sol baixo, de lado ou por trás. Sol atrás da câmera achata tudo.
- Primeiro plano, assunto e fundo em todo enquadramento.
- A legenda fica a 77% da altura: não ponha o assunto ali.
- O chão perto da câmera precisa de detalhe, como grama e pedras, ou parece maquete.

## Blender no PC (opcional)

Serve para o `ensaio` e, com `--onde pc`, para desenhar sem o Colab. O Cycles só usa placa NVIDIA de 2014 em diante; nas outras, vai para o processador e leva vários segundos ou minutos **por quadro**. No PC o vídeo sai a 30 quadros por segundo e sem o acabamento que tira o tremido.

Instale o Blender como biblioteca do Python, numa pasta separada. Ela pede o Python 3.13:

```powershell
winget install Python.Python.3.13
```

```powershell
py -3.13 -m venv motores/blender/venv
```

```powershell
motores/blender/venv/Scripts/python.exe -m pip install bpy==5.3.1
```

Já tem um Python com `bpy` em outra pasta? Escreva o caminho dele em `motores/blender/python.txt`.

## De onde vêm as texturas

As texturas, os céus e as plantas são do [Poly Haven](https://polyhaven.com), com licença CC0: uso livre, sem crédito obrigatório. São baixados no primeiro uso, no Colab ou em `motores/blender/acervo/`.
