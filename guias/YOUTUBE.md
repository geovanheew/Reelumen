# Ligar o YouTube

Isto é **opcional**. Sem o YouTube ligado, o Reelumen faz os vídeos do mesmo jeito e você posta à mão. Com ele, o site também envia, agenda e mostra o Analytics.

São duas partes: a **credencial**, uma vez só, e o **login**, uma vez por canal.

> Nas fotos, os dados pessoais foram cobertos. Os números vermelhos mostram a ordem dos cliques. O Google muda essas telas de vez em quando: se um botão estiver em outro lugar, procure pelo nome.

## Parte 1: a credencial do Google

### 1. Abra o Google Cloud

Entre em [console.cloud.google.com](https://console.cloud.google.com/), crie um projeto (qualquer nome) e abra **APIs e serviços**.

![Tela inicial do Google Cloud, com APIs e serviços marcado](imagens/youtube-1-inicio.png)

### 2. Ative as duas APIs

Em **Ativar APIs e serviços** (1), procure e ative cada uma:

- [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com): envia e agenda os vídeos
- [YouTube Analytics API](https://console.cloud.google.com/apis/library/youtubeanalytics.googleapis.com): lê os números

![APIs e serviços, com Ativar APIs e Tela de permissão OAuth marcados](imagens/youtube-2-apis.png)

Depois abra a **Tela de permissão OAuth** (2). Se o Google pedir, dê um nome ao app, como "Reelumen", informe o seu e-mail e escolha o público **Externo**.

### 3. Diga quem pode entrar

Em **Público-alvo** (1), clique em **Add users** (2).

![Página Público-alvo, com Add users e Publicar app marcados](imagens/youtube-4-publico.png)

Digite o e-mail da conta que é dona do canal (1) e clique em **Salvar** (2).

![Painel Adicionar usuários](imagens/youtube-5-usuario.png)

Pular este passo dá o erro **403: access_denied** no login.

**Testando ou publicado?**

| | Testando | Publicado, sem verificação |
|---|---|---|
| Quem entra | só os usuários de teste, até 100 | qualquer conta, até 100 no total |
| Duração do login | **7 dias**, depois é preciso entrar de novo | não tem esse limite de 7 dias |

Para publicar, use o botão **Publicar app** (3). Se ele estiver apagado, complete antes a página **Branding**. Para começar, "Testando" basta.

### 4. Crie a credencial

Em [Clientes](https://console.cloud.google.com/auth/clients), crie um cliente do tipo **App para computador** (1) e clique em **Baixar o JSON** (2).

![Cliente OAuth criado, com o ID e a chave secreta cobertos](imagens/youtube-3-cliente.png)

**Esse arquivo é uma senha.** Não mande no chat da IA, não poste foto dele e não o coloque na pasta do projeto. Se vazar, apague o cliente nessa mesma página e crie outro.

## Parte 2: o login do canal

1. Abra o site com `ABRIR-ESTUDIO.bat`.
2. Clique em **Adicionar canal**, ou abra um canal que já existe, em **Canal e contas**.
3. Envie o arquivo JSON. Só na primeira vez; ele vale para todos os canais.
4. Clique em **Entrar com o YouTube**, escolha a conta e o canal.
5. Se aparecer "O Google não verificou este app", vá em **Avançado** e **Acessar**: o app é o seu.
6. Marque **Selecionar tudo** (1) e clique em **Continuar** (2). Sem todas as caixas, falta enviar ou falta o Analytics.

![Tela de permissão do Google, com Selecionar tudo e Continuar marcados](imagens/youtube-6-permissao.png)

Pelo terminal também dá: `node reelumen.mjs entrar id-do-canal`.

## Publicar e agendar

No site, abra o vídeo pronto, confira título, descrição e tags e escolha: privado, publicar agora ou agendar. O texto vem do `POSTAGEM.md` do projeto. O horário é o do seu computador, com pelo menos 15 minutos de antecedência.

```powershell
node reelumen.mjs publicar meu-video --quando "02/01 18:00"
```

Esse comando **só mostra** como vai ficar. Para enviar de verdade, acrescente `--enviar`.

O envio fica anotado em `projetos/<nome>/publicado.json`, para o mesmo vídeo não subir duas vezes.

## Onde ficam os seus dados

Em `C:\Users\<você>\.reelumen\youtube`, **fora** da pasta do projeto. Eles não vão para o GitHub nem com `git push`. Para desligar um canal deste PC, use **Desligar deste PC** na página do canal.

## Se der errado

| O que aparece | O que fazer |
|---|---|
| `403: access_denied` | a conta não está nos usuários de teste (passo 3) |
| "O login venceu" ou pede para entrar de novo | em "Testando", ele dura 7 dias; entre de novo |
| "Falta uma permissão" | entre de novo e marque todas as caixas |
| Analytics vazio | os números do YouTube demoram alguns dias; confira também se a segunda API está ativada |
