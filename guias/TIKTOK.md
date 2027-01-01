# Ligar o TikTok

Isto é **opcional**. Com o TikTok ligado, o site manda o vídeo pronto para o seu aplicativo do TikTok, como **rascunho**. Você abre a notificação no celular, cola a legenda e posta.

**Por que rascunho, e não postar direto?** O TikTok só deixa um programa postar em público depois de uma auditoria, e as [regras dele](https://developers.tiktok.com/doc/content-sharing-guidelines) recusam ferramenta feita para as contas da própria pessoa. O rascunho é o caminho que sobra, e quem aperta "Postar" é sempre você.

São duas partes: a **chave do aplicativo**, uma vez só, e o **login**, uma vez por canal.

> O TikTok não tem uma "chave da conta" para copiar. A chave é do **aplicativo** que você cria. A conta entra pelo login, no navegador.

## Parte 1: o aplicativo

1. Entre em [developers.tiktok.com](https://developers.tiktok.com/), clique na sua foto, em **Manage apps** e em **Connect an app**.
2. Ao lado do nome do aplicativo, troque **Production** por **Sandbox** e clique em **Create Sandbox**. É o modo de teste, e é nele que você vai usar.
3. Em **Platforms**, marque **Desktop**. Nos campos de site, termos e privacidade, ponha links de páginas que existem, como as do seu projeto no GitHub.
4. Em **Add products**, adicione **Login Kit** e **Content Posting API**.
5. No **Login Kit**, em **Redirect URI**, na aba **Desktop**, cadastre estes dois endereços, um por linha, com **Add a URI**:

   ```
   http://127.0.0.1:3455/callback/
   http://127.0.0.1:*/callback/
   ```

   O primeiro é o que o site usa. O segundo é a reserva, para quando outro programa estiver usando a porta 3455.

6. Em **Scopes**, confira se estão lá `user.info.basic` e `video.upload`. Não achou `video.upload`? Falta adicionar o **Content Posting API** do passo 4. Não use `video.manage`, `video.collab` nem `video.list`: o Reelumen não precisa deles.
7. Em **Sandbox settings**, **Target users**, clique em **Add account** e entre com a conta do TikTok que vai receber os vídeos. Cabem até 10. Pode levar até uma hora para valer.
8. Clique em **Apply changes**.

O rascunho funciona no Sandbox, sem esperar o TikTok aprovar o aplicativo (testado em janeiro de 2027).

As telas mudam de vez em quando. Os passos oficiais estão em [criar um aplicativo](https://developers.tiktok.com/doc/getting-started-create-an-app) e [criar um Sandbox](https://developers.tiktok.com/doc/add-a-sandbox).

### O painel não aceita o `127.0.0.1`?

Em alguns painéis, o aviso "localhost is not supported" não deixa salvar nem com o endereço na aba certa. Nesse caso, use uma página `https` que repassa o login para o seu PC. Ela já vem no projeto, em `guias/tiktok-volta.html`, e não guarda nada.

1. No seu repositório do GitHub, abra **Settings**, **Pages**, escolha **Deploy from a branch**, a branch `main` e a pasta `/ (root)`, e salve.
2. Espere uns minutos e abra `https://SEU-USUARIO.github.io/SEU-REPOSITORIO/guias/tiktok-volta.html`. Precisa aparecer um aviso do Reelumen.
3. No painel do TikTok, marque **Web** e **Desktop** em **Platforms**. No Login Kit, ponha esse endereço na aba **Web** e `http://127.0.0.1:3455/callback/` na aba **Desktop**. Preencha as duas, porque o painel confere as duas. Salve com **Apply changes**.
4. No `.env`, acrescente `TIKTOK_VOLTA=` com o mesmo endereço e feche e abra o site.

## Parte 2: a chave no `.env`

Ainda na página do aplicativo, com **Sandbox** selecionado, abra **Credentials**. São **dois** valores, e os dois são necessários. Copie `.env.exemplo` como `.env`, se ainda não tem, e preencha:

```
TIKTOK_ACCOUNT01_KEY=aqui vai a Client key
TIKTOK_ACCOUNT01_SECRET=aqui vai o Client secret
```

- Um aplicativo serve para todas as suas contas. Só crie `TIKTOK_ACCOUNT02_KEY` e `TIKTOK_ACCOUNT02_SECRET` se quiser usar outro aplicativo.
- **Esses valores são senhas.** Não mande no chat da IA nem poste foto deles. O `.env` não vai para o GitHub.

## Parte 3: o login do canal

1. Abra o site com `ABRIR-ESTUDIO.bat`.
2. Abra o canal e vá em **Canal e contas**. Para começar um canal pelo TikTok, use **Adicionar canal**.
3. No bloco **TikTok**, clique em **Entrar com o TikTok** e autorize.

O navegador entra com a conta do TikTok que já estiver aberta nele. Para ligar outra, saia dela no site do TikTok antes.

O YouTube e o TikTok de um canal são contas separadas. O site mostra as duas com o ícone de cada rede, e desligar uma não mexe na outra.

## Mandar um vídeo

No site, abra o vídeo pronto, desça até **Mandar para o TikTok** e clique em **Mandar como rascunho**. Depois, no celular, abra a notificação do TikTok, cole a legenda e poste.

O TikTok não recebe a legenda junto com o rascunho, por isso há o botão **Copiar legenda**. Ela sai do `POSTAGEM.md`, sem os links e sem o `#shorts`.

Pelo terminal:

```powershell
node reelumen.mjs entrar-tiktok id-do-canal
node reelumen.mjs tiktok meu-video
```

O segundo comando **só mostra** o que seria enviado. Para enviar, acrescente `--enviar`. O envio fica anotado em `projetos/<nome>/publicado-tiktok.json`, para o mesmo vídeo não ir duas vezes.

## Limites do TikTok

- Até 5 rascunhos sem postar a cada 24 horas.
- Não dá para agendar por aqui. Agende no próprio TikTok.
- As regras do TikTok para programas pedem vídeo sem marca de propaganda por cima.

## Onde ficam os seus dados

O login fica em `C:\Users\<você>\.reelumen\tiktok`, **fora** da pasta do projeto. **Desligar deste PC** apaga o login e retira a permissão no TikTok.

## Se der errado

| O que aparece | O que fazer |
|---|---|
| "parece ser o Client secret" | os valores estão trocados, ou falta um: a Client key vai em `_KEY` e o Client secret vai em `_SECRET` |
| "não reconheceu o aplicativo" | copie de novo os dois valores, com **Sandbox** selecionado |
| erro de `redirect_uri` na tela do TikTok | confira os endereços do passo 5, com a barra no final, e se o **Apply changes** terminou sem erro. Campo obrigatório vazio ou errado impede de salvar |
| "localhost is not supported" ou "host should be {localhost}" ao salvar no painel | o painel confere as abas **Web** e **Desktop** ao mesmo tempo. Marque as duas em **Platforms** e ponha em cada uma o endereço que ela aceita: na Web o `https` da sua página, na Desktop o `http://127.0.0.1:3455/callback/` |
| a conta não consegue entrar | falta em **Target users**, ou ainda não passou uma hora |
| "Faltou a permissão de enviar vídeo" | confira `video.upload` em **Scopes**, clique em **Apply changes** e entre de novo |
| "até 5 rascunhos" | poste ou apague rascunhos no aplicativo |
