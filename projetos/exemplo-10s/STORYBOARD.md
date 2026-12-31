# Exemplo: a ponte que não usa cimento

Projeto pronto, de cerca de 10 segundos, para testar a instalação. Já vem com a voz gravada e o modelo 3D. Não precisa de mapas nem de sons.

```powershell
node reelumen.mjs previa exemplo-10s    # 540x960, para ver se funciona
node reelumen.mjs final exemplo-10s     # 1080x1920, em saida/video.mp4
```

Tipo de vídeo e de roteiro: `video.json`.

**Gancho (0 a 2 s):** uma carroça pesada já está passando em cima de uma ponte sem cimento.
**Virada:** a última pedra fecha o arco, o molde de madeira desce e nada cai.
**Cenário:** rio entre duas margens, fim de tarde, feito por código no `filme.js`.

| # | Frase | O que se vê | Câmera | Som |
|---|---|---|---|---|
| 1 | Esta ponte de pedra fica de pé sem cimento. | Ponte pronta, a carroça cruza o topo | baixa, da margem, desliza para o centro | |
| 2 | Cada pedra é uma cunha que empurra a vizinha. | As pedras sobem dos dois lados sobre o molde de madeira. Rótulo: CUNHA | de frente, sobe devagar | |
| 3 | A última fecha o arco, e ele se segura sozinho. | A pedra-chave desce, encaixa e solta poeira; o molde baixa. Rótulo: PEDRA-CHAVE | do alto, desce até a altura do arco | impacto, se existir em `sons/` |

## Objetos
| Objeto | Método | Arquivo |
|---|---|---|
| Ponte, molde e carroça | Python | `modelos/ponte.py` gera `modelos/ponte.glb` |
| Rio, margens, plantas e céu | direto no filme | `filme.js` |

## Fatos
- As pedras de um arco são cunhas, e só ficam firmes depois que a pedra-chave, a última, entra. Até lá um molde de madeira as segura: [Voussoir](https://en.wikipedia.org/wiki/Voussoir) e [Keystone](https://en.wikipedia.org/wiki/Keystone_(architecture)), na Wikipédia.
- Simplificação: o arco também empurra para fora, e quem segura esse empurrão são os pilares das margens. Muitas pontes de pedra usam argamassa; esta mostra o princípio sem ela.
