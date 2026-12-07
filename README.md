# Arte Pública e os roteiros entre as obras

O Arte Pública é um site com dados sobre as obras de arte pública da cidade do Rio de Janeiro. Este repositório
acrescenta os roteiros: a equipe da plataforma monta um roteiro com 2 a 25 obras, e quem visita escolhe o roteiro e o
modo (a pé, de bicicleta ou de carro) e vê o caminho pelas ruas, que a Routes API do Google calcula por meio de um
backend separado, na pasta `backend/`.

O site é feito em Expo (React Native), que gera o site e os apps de Android e iOS a partir do mesmo código.

## O que precisa estar instalado

- **Node.js e npm:** o `.nvmrc` e o CircleCI usam o Node 26.7.0 para o site, e o `backend/package.json` pede o
  24.15.0 ou mais novo. Eu rodei o lint, o `tsc` e os testes do backend com o 24.15.0.
- O Java 17 do `.sdkmanrc` só entra no build do Android, e o site no navegador não precisa dele.

O Expo (SDK 57), o React Native e o TypeScript vêm pelo `npm install`, nas versões do `package.json`.

## Rodar o site

Na raiz do repositório:

```bash
npm install
```

O `npm install` também aplica a correção da pasta `patches/`, pelo `patch-package`. Depois, copie o `.env.example`
para `.env`, também na raiz, e preencha:

| Variável | Para que serve |
|---|---|
| `GOOGLE_MAPS_API_WEB` | chave do Google Maps para os mapas do site no navegador |
| `GOOGLE_MAPS_API_ANDROID` e `GOOGLE_MAPS_API_IOS` | chaves dos mapas nos apps de Android e iOS, que o site no navegador não usa |
| `EXPO_PUBLIC_ROUTES_API_URL` | endereço do backend de roteiros, que no exemplo já é o do backend rodando no computador |

O `app.config.js` também lê `GOOGLE_MAPS_MAP_ID`, o Map ID do Google Maps usado nos mapas da web, que não está no
`.env.example`. Toda variável que começa com `EXPO_PUBLIC_` fica visível para quem abrir o site, então nenhuma senha
entra nelas.

```bash
npm run web
```

O `npm run web` sobe o site para o navegador em `http://localhost:8081`, o mesmo endereço que o backend espera. O
`npm start` da raiz é para um build de desenvolvimento no celular (`--dev-client`), e não para o navegador.

## Rodar com o backend e as telas de roteiros

As telas de roteiros aparecem no menu do site como "Roteiros-Usar" e "Roteiros-Montar", e as duas dependem do
backend no ar. Para instalar e rodar o backend, siga o [`backend/README.md`](backend/README.md), que também mostra como
rodar o backend com um Google falso, para ver a tela sem gastar pedidos. Com o backend rodando, o `npm run web` na
raiz encontra o backend pelo `EXPO_PUBLIC_ROUTES_API_URL`.

Para montar um roteiro, a tela pede a senha definida em `ADMIN_PASSWORD` no `backend/.env`, e usar um roteiro não pede
senha.

## Onde fica cada parte

| Pasta | O que tem |
|---|---|
| `src/app/` | as rotas do site (no Expo Router, cada arquivo é uma página), inclusive `(root)/(menu)/routes.tsx` e `(root)/(menu)/route-assembly.tsx`, dos roteiros |
| `src/pages/` | o conteúdo de cada página, e os roteiros ficam em `route-use/` (usar) e `route-assembly/` (montar) |
| `src/components/routes/` | as peças das telas de roteiros: botões, escolhas, avisos, detalhes do traçado e os textos em `texts.ts` |
| `src/base-components/` | os componentes básicos (mapa, tabela, gráfico etc.), e o mapa dos roteiros, com os marcadores numerados, fica em `route-map/` |
| `src/utils/routes-api/` | a única parte do site que conversa com o backend |
| `src/utils/polyline/` | transforma o traçado do Google numa lista de pontos para o mapa |
| `src/domain/` | os tipos dos dados (obra, autor, prefeito etc.) |
| `assets/data/` | os dados das obras, autores, décadas e prefeitos, que o backend também lê |
| `backend/` | o backend de roteiros (Hono no Node.js, com os roteiros num arquivo JSON), com o próprio README |
| `docs/` | a documentação do backend de roteiros (`projeto_backend.md`) e, em `pesquisa/`, o código e os dados da contagem das obras, das medições e do teste das rotas do Google |
| `patches/` | a correção de uma dependência, aplicada pelo `npm install` |
| `.circleci/` | o build e a publicação do site na Vercel, a partir da `main` |

## Como contribuir

- Enquanto os roteiros não entram na `main`, crie a branch a partir da `feat/site-roteiros`, que tem o backend e as
  telas.
- Os commits seguem o Conventional Commits, em inglês (`tipo: o que foi feito`), com o escopo `(backend)` quando a
  mudança é só no backend, como em `feat(backend): add Hono API for routes`.
- Antes do commit, rode `npm run lint` na raiz, que roda o ESLint e depois o `tsc`. O lint da raiz não olha a pasta
  `backend/`, que tem os próprios testes, descritos no [`backend/README.md`](backend/README.md#testar).
- O `.env` e o `backend/.env` nunca vão para o git, e os dois `.gitignore` já bloqueiam esses arquivos. Só os
  `.env.example` são versionados, sem valor de chave ou senha.

## Limites conhecidos

- As telas de roteiros foram testadas só no navegador, com o site e o backend rodando no mesmo computador. No
  Android e no iOS elas não foram testadas, e o backend ainda não tem hospedagem.
- No Windows, o Git costuma vir com `core.autocrlf=true`, que troca o fim de linha dos arquivos para o do Windows
  (CRLF) no checkout, e o Prettier, dentro do ESLint, acusa um erro "Delete ␍" em cada linha. Para evitar, clone
  mantendo o fim de linha do repositório: `git clone -c core.autocrlf=input <endereço do repositório>`. Com esse
  clone, sobram só os erros do item seguinte.
- O `app.config.js`, que já vem assim da `main`, tem 5 erros de `'process' is not defined` no ESLint, então o
  `npm run lint` para nesses erros e não chega ao `tsc`. Enquanto eles não forem corrigidos, o `tsc` pode rodar
  sozinho, com o mesmo comando do script: `node --stack-size=4000 ./node_modules/typescript/bin/tsc --noemit`.
