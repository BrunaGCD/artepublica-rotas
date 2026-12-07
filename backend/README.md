# Backend de roteiros

O backend liga o site à Routes API do Google e guarda os roteiros num arquivo JSON. Por enquanto, ele roda só
localmente, separado do site, e não muda a forma de gerar o site. Como instalar e rodar o site está no
[README da raiz](../README.md), e as decisões e o funcionamento do backend estão em
[`docs/projeto_backend.md`](../docs/projeto_backend.md).

## Instalar

Eu uso o Node 24.15.0 (o `package.json` pede o 24.15.0 ou mais novo). Dentro da pasta `backend/`:

```bash
npm ci
```

Depois, copie o `.env.example` para `.env` e preencha a chave do Google (`GOOGLE_MAPS_API_KEY`) e a senha de
administrador (`ADMIN_PASSWORD`). O `.env` não vai para o git.

## Rodar

```bash
npm start
```

O backend fica em `http://127.0.0.1:8787` e só aceita pedidos do site rodando em `http://localhost:8081`, que é o
endereço do `npm run web` na raiz. A porta e o endereço do site podem ser trocados no `.env` (`PORT` e
`SITE_ORIGIN`). O `npm start` chama o Google de verdade, com a chave do `.env`, e não sobe se faltar a chave ou a
senha de administrador.

Ao ligar, o backend lê as obras de `assets/data`, do mesmo jeito que o site, e aplica as regras que dizem quais podem
entrar em roteiros. Os roteiros ficam em `data/routes.json`, que é criado no primeiro roteiro guardado e não vai para o
git. Para usar outro arquivo, coloque o caminho em `ROUTES_FILE`, no `.env`. Se um roteiro guardado citar uma obra que
não existe mais em `assets/data`, o backend não liga e mostra os IDs dessas obras.

## Testar

```bash
npm test             # módulo, endereços, arquivo dos roteiros e as regras com os dados de assets/data
npm run typecheck    # confere os tipos
```

Os testes não usam a internet nem gastam pedidos do Google.

## Testar a tela do site

Para ver a tela funcionando sem gastar pedidos, o backend pode rodar com um Google falso, que devolve linhas retas
e números fixos de teste. Os roteiros continuam no mesmo arquivo do `npm start`.

```bash
node --env-file=.env scripts/serve_for_screen_test.ts fake                     # Google falso
node --env-file=.env scripts/serve_for_screen_test.ts google_error             # Google falso que sempre falha
node --env-file=.env scripts/serve_for_screen_test.ts real "<contador>" 20     # Google real, com no máximo 20 pedidos
```

No lugar de `google_error`, também dá para usar `google_daily_limit` ou `google_feature_refused`, as outras duas
falhas do Google. Os três comandos pedem a `ADMIN_PASSWORD` no `.env`, e só o `real` usa a chave do Google, com o
`<contador>` sendo o arquivo que conta os pedidos de uma execução para outra.

No site, o endereço do backend fica em `EXPO_PUBLIC_ROUTES_API_URL`, como no `.env.example` da raiz, e o site roda
com `npm run web` na raiz.
