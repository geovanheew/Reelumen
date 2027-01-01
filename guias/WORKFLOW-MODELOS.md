# Objetos 3D: direto no filme, Sculta ou Python

O agente decide sozinho e avisa em uma linha qual método usou e por quê. Só pergunta se o pedido for ambíguo.

## A regra

| Objeto | Método |
|---|---|
| Caixa, tijolo, bola, placa: formas que o Three.js já tem | **Direto no `filme.js`** |
| Máquina, veículo, motor, ferramenta, peça mecânica | **Sculta** |
| Qualquer coisa com interior, corte ou mecanismo à mostra | **Sculta** |
| Terreno e paisagem | **Mapas** (`node reelumen.mjs mapas`) |
| Prédio, cidade, cenário | **Python** |
| Pessoa, animal, pano, árvore, pedra e outras formas orgânicas | **Python** |

Ordem de decisão, a primeira que servir vale:

1. É forma orgânica ou terreno? Python ou mapa.
2. Tem interior, corte ou mecanismo? Sculta.
3. É prédio ou cenário? Python, também ao fundo.
4. É veículo, máquina ou peça? Sculta.
5. Outro objeto? Sculta.

Ao fundo, faça só a silhueta e as peças grandes: sem interior, parafuso ou ranhura. É o que mais poupa tempo e crédito da IA.

Decida **por objeto, não por vídeo**. Trator na fazenda são dois: o trator em Sculta e a fazenda em Python.

## Passo a passo

1. Liste os objetos do roteiro e rode a decisão, um texto por objeto, com o objeto principal primeiro:
   `python ferramentas/modelagem/modelo.py decide "motor com interior" "prédio ao fundo"`
2. A ferramenta lê palavras, não entende o roteiro. Se ela disser `INCERTO` ou contrariar a tabela, vale a tabela.
3. Procure em `modelos/` algo para reaproveitar.
4. Escreva **um** arquivo: `modelos/<nome>.sculta` ou `modelos/<nome>.py`. Não faça o mesmo objeto nos dois métodos.
5. Compile e confira: `python ferramentas/modelagem/modelo.py compila <nome>` gera `modelos/<nome>.glb`.
   - Sculta: malha aberta ou `inst` sem `name=` reprova.
   - Python: bordas abertas são só aviso; olhe a peça citada nas fotos.
6. Tire fotos com `node reelumen.mjs quadros <projeto> --ts 1,2` e **olhe**. Peça sumida, duplicada ou escondida não aparece no teste de malha.
7. Só depois faça a versão caprichada.

Sculta recusou a mesma peça 3 vezes, mesmo mudando a ordem dos cortes? Faça **só essa peça** em Python.

## Python

`ferramentas/modelagem/malha.py` tem as formas (`caixa`, `cil`, `tubo`, `torno`, `capsula`, `esfera`, `casco_convexo`), os materiais com textura e a gravação do arquivo:

```python
from malha import *
add('base', 'concreto', caixa(4, .3, 4, (0, .15, 0)))
add('coluna_1', 'aco', cil(.1, 3, (1.5, 1.8, 1.5)))
exporta('torre.glb')
```

Cada nome vira uma peça separada, que o filme pode mover: `M.nos.coluna_1.position.y = ...`. Metros, y para cima, frente em +z.

## Sculta

CAD em texto, instalado por `npm install --prefix ferramentas/modelagem/sculta`.

- Forte em corte: furos, dutos ocos, fendas, ranhuras, texto, engrenagem.
- Z para cima e frente em -Y, que no Three.js vira +Z.
- `inst(...)` **sempre com `name="..."`**: sem nome, um apaga o outro sem aviso. O material vai na peça-base, antes do `inst`.
- `mirror(x)` mantém o original (vira simétrico); para só o lado espelhado, corte o outro depois.
- Casca fina: corte o sólido ao meio primeiro e escave depois; `revolve` já oco com corte dá "self-intersecting".
- Peças saem soltas: agrupe por prefixo no filme.
- Precisa de ferrugem ou tinta gasta? Modele em Sculta e troque o material no `filme.js`.
- A saída completa da última compilação fica em `modelos/sculta.log`.
