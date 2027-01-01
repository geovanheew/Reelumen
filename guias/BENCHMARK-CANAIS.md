# Benchmark: o que os grandes canais 3D fazem bem

Referências observadas: **Canteiro Lab**, **Bolt Explica**, **Jared Owen**, **Animagraffs**, **Scientia 3D** e **Zack D. Films**.

São observações de quem assistiu, não números medidos. Aproveite a **técnica**: câmera, física e ritmo. Nunca copie roteiro, modelo, imagem ou identidade de outro canal.

## Os seis pilares

| Pilar | O que eles fazem | Como fazer aqui |
|---|---|---|
| **1. Assunto e roteiro** | Identidade clara. Cada frase explica um mecanismo ou fato, sem enrolação. Imagem e número fortes no segundo zero. | O `canal.json` do canal e os guias de tipo. Um fato novo a cada 3 ou 4 segundos. |
| **2. Close e câmera lenta** | Mostram o objeto inteiro, cortam para a peça de perto e desaceleram enquanto ela trabalha; depois voltam ao plano aberto. | Alterne planos abertos e closes em `T.planos([...])`. Para câmera lenta, faça a peça andar menos por segundo naquele plano. |
| **3. Objeto convincente** | Silhueta reconhecível na hora, quinas chanfradas, furos, parafusos, canos com espessura, peças que se tocam. | [WORKFLOW-MODELOS.md](WORKFLOW-MODELOS.md). Nada flutuando, nada com quina perfeita. |
| **4. Material** | Metal riscado, borracha fosca, tinta gasta nas quinas, sujeira leve. | Texturas de `ferramentas/modelagem/malha.py` (tinta, metal, liso) e aspereza diferente em cada material. |
| **5. Física** | Peso, inércia, quique, mola, engrenagens que se acoplam. | Curvas `suave`, `sai` e `mola` de `motor/reelumen.js`. Queda acelera; peça pesada demora a parar. |
| **6. Luz e ritmo** | Profundidade, contraluz, sombra de contato, tela quase sem texto, cortes de 2 a 3,5 segundos. | Sol, céu e contraluz do motor. No máximo um rótulo por assunto. |

## O que segura a pessoa até o fim

1. **Algo muda a cada 2 ou 3 segundos:** um corte, uma peça que encaixa ou um movimento que estava escondido.
2. **O detalhe nunca perde o contexto:** ao entrar num mecanismo, a pessoa precisa saber em que parte do objeto está. Mostre o objeto inteiro logo antes ou deixe a face cortada à vista.
3. **O mecanismo é o personagem:** causa, ação, consequência. "O motor gira a engrenagem" é fraco. Mostre o dente empurrando o outro, a roda maior girando mais devagar e a porta que se abre por causa disso.
4. **A física é de verdade:** brilho, fumaça e faísca só onde existiriam.
5. **O material dá credibilidade:** uma forma simples com bom material parece real; uma forma complexa de cor chapada parece brinquedo.

## Perguntas para a folha de fotos

- Sem som e sem legenda, dá para entender a cena?
- A peça de que se fala é a maior coisa do quadro?
- Duas fotos vizinhas são parecidas demais?
- O primeiro quadro faria alguém parar de rolar a tela?
