# Mudanças

As novidades de cada versão, da mais nova para a mais antiga.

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
