# APK para Android (EAS Build)

O APK é gerado **na nuvem da Expo** (EAS Build), com a sua conta Expo. Não precisa de Android Studio.
O projeto já está pronto: `eas.json` (perfil `preview` = APK para instalar direto) e `app.json` com o identificador `com.heidrun.app`.

Todos os comandos abaixo são no **cmd**, na pasta do projeto.

## Uma vez só (preparação)

1. Atualize o projeto:

   ```bash
   git pull
   ```

2. Crie uma conta grátis em https://expo.dev (se ainda não tiver) e entre por aqui:

   ```bash
   npx eas-cli@latest login
   ```

3. Ligue o projeto à sua conta. Isso cria o projeto na Expo e grava o ID dele no `app.json`:

   ```bash
   npx eas-cli@latest init
   ```

   Depois, salve essa mudança no GitHub (senão ela some no próximo `git pull`):

   ```bash
   git add app.json
   ```

   ```bash
   git commit -m "Liga o projeto ao EAS"
   ```

   ```bash
   git push
   ```

4. Cadastre na Expo o endereço e a chave **publicável** do Supabase (as mesmas do seu `.env`).
   O `.env` não vai para a nuvem, então o build precisa receber esses valores por aqui.
   Use só a chave publicável (`sb_publishable_...`), **nunca** a secreta.

   ```bash
   npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_URL --value https://SEU-PROJETO.supabase.co --environment preview --environment production --visibility plaintext
   ```

   ```bash
   npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_KEY --value sb_publishable_SUA_CHAVE --environment preview --environment production --visibility plaintext
   ```

   (A chave publicável já vai dentro do app de qualquer jeito, por isso "plaintext" está certo para ela.)

## Gerar o APK (toda vez que quiser uma versão nova)

```bash
npx eas-cli@latest build -p android --profile preview
```

- Na primeira vez, ele pergunta se pode **gerar a chave de assinatura do Android (keystore)**: responda **Yes**. A Expo guarda essa chave; ela precisa ser sempre a mesma para as atualizações instalarem por cima.
- O build entra numa fila na nuvem e leva alguns minutos (no plano grátis a fila é mais lenta e há uma cota de builds por mês).
- No fim, aparece um **link** (e um QR code) para baixar o `.apk`.

## Instalar no celular Android

1. Abra o link no celular e baixe o `.apk`.
2. O Android vai pedir permissão para **instalar apps desta fonte** (o navegador): permita.
3. Se o Play Protect avisar que o app é desconhecido, toque em **Instalar assim mesmo** (é normal para APK fora da Play Store).
4. Para atualizar depois: gere um APK novo e instale por cima (os dados ficam no Supabase, nada se perde).

## O que ainda é só na versão web

- **Importar extrato** (escolher arquivo) e **exportar CSV como arquivo**: no Android, o CSV sai como texto no "Compartilhar".
- A **tela de abertura** web (a do Android é a nativa, com o mesmo ícone).

## Se der erro

- **O app mostra "O Heidrun encontrou um erro ao abrir"**: é a rede de proteção do app (em vez de fechar sozinho,
  ele mostra o erro). Tire um print e mande. A linha "Chaves do Supabase no app" diz se o endereço e a chave
  vieram no build (sem mostrar os valores).
- **`Faltam as chaves do Supabase`** (ou "endereço NÃO / chave NÃO"): o passo 4 não chegou no build. Confira o que
  está cadastrado no ambiente `preview` (deve listar as duas) e gere o APK de novo:

  ```bash
  npx eas-cli@latest env:list --environment preview
  ```

- **O app ainda abre e fecha sem mostrar nada**: aí é um erro nativo (fora do código do app). Precisa do registro
  do Android (`adb logcat`), com o celular ligado no computador por cabo.
- **Erro de build**: copie o link do log que aparece no cmd e me mande (sem chaves no print).
