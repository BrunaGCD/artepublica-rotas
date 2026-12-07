# Contagem das obras e teste do site

Aqui estão a contagem das obras nos dados do site da Arte Pública e o teste da versão web do site rodando no meu
computador. Eu fiz os dois no commit `2c30e6903f22c6fd18cb089c92792f1b8ef165b5` (a versão exata do código, no ramo
`main`), sem alterar o código nem os dados. Os números das obras saíram do [`contar_obras.cjs`](contar_obras.cjs) e
estão no [`contagem.json`](contagem.json).

## 1. Resumo

- **O site roda no computador na versão web, sem mudar o código.** A instalação e a geração do site terminaram sem
  erro, e a lista e o detalhe de uma obra abriram. Sem a chave do Google, o mapa não funcionou direito, e, com a
  chave de demonstração do Google (a Maps Demo Key), ele carregou e criou 504 marcadores (seção 8).
- **São 504 obras**, com IDs (o número que identifica cada obra) de 1 a 504, sem repetição nem falta.
- **Todas têm texto nos dois campos de coordenada, mas 4 coordenadas têm problema** na leitura rigorosa. Com a
  leitura que o mapa usa, são 2 (seção 5.2).
- **A regra do mapa inclui as 504 obras**, inclusive as 29 removidas, realocadas ou transferidas e mais 13
  furtadas, porque ela não olha a situação da obra.
- **Coordenada preenchida não garante que a obra esteja na rua:** 14 obras têm o endereço de um depósito, e 13
  delas contam para o Centro.

## 2. Ambiente

| Item | Valor |
|---|---|
| Sistema | Windows 10, com os comandos no Git Bash |
| Node (programa que roda JavaScript fora do navegador) | 24.15.0. O `.nvmrc` pede 26.7.0, e eu não troquei a versão |
| npm (instalador das dependências, os pacotes de que o site precisa) | 11.12.1 |
| Expo (ferramenta que gera o site) | 57.0.14 |
| TypeScript (linguagem do código do site) | 6.0.3 |

O React Native instalado aceita o Node `^24.3.0`, segundo o `package.json` dele. Nem a instalação nem a geração
mostraram aviso sobre a versão do Node, mas isso não garante que tudo funcione igual na 26.7.0.

## 3. Como repetir

No Git Bash, troque os dois primeiros caminhos pelos seus. A pasta `TRABALHO` precisa ser nova e ficar fora de
pastas sincronizadas com a nuvem (como o OneDrive):

```bash
ORIGEM="/caminho/do/artepublica-rotas"
TRABALHO="/caminho/de/uma/pasta/temporaria"
CONTAGEM="$ORIGEM/docs/pesquisa/contagem_das_obras"

git -C "$ORIGEM" status --short                                  # anotar o estado antes
mkdir -p "$TRABALHO"
git clone --no-hardlinks "$ORIGEM" "$TRABALHO/clone"
cd "$TRABALHO/clone"
git checkout --detach 2c30e6903f22c6fd18cb089c92792f1b8ef165b5    # garante a mesma versão
export EXPO_NO_TELEMETRY=1 CI=1 EXPO_NO_DOTENV=1
npm ci

# contagem (não precisa gerar o site)
node "$CONTAGEM/contar_obras.cjs" "$TRABALHO/clone" "$TRABALHO/contagem_repetida.json"
cmp "$CONTAGEM/contagem.json" "$TRABALHO/contagem_repetida.json"  # sem resposta quer dizer igual

# versão web, sem as variáveis da chave
env -u GOOGLE_MAPS_API_WEB -u GOOGLE_MAPS_MAP_ID -u GOOGLE_MAPS_API_ANDROID -u GOOGLE_MAPS_API_IOS npx --no-install expo export -p web --output-dir web-build

git -C "$ORIGEM" status --short                                  # comparar com o começo
```

O que foi diferente no meu teste:

- O clone já estava nesse commit, então o `checkout` não foi necessário. Ele está aqui para a repetição continuar
  valendo se o repositório mudar.
- A instalação usou um cache (cópia local dos pacotes baixados) dentro da pasta temporária, definido por
  `npm_config_cache`.
- O `EXPO_NO_DOTENV=1` faz o Expo pular os arquivos `.env`, que guardam configurações e chaves, e eu conferi isso no
  código do Expo instalado. O `--no-install` impede o `npx` de baixar outra ferramenta.

Para abrir o `web-build`, eu usei um servidor simples, só em `http://127.0.0.1:8137` (endereço que só o próprio
computador acessa), e um Chrome com um perfil novo, sem janela visível, que esperou 8 segundos em cada página. Os
scripts dessa visita não estão nesta pasta, e a contagem não depende deles.

## 4. O que funcionou e o que não funcionou, sem a chave

### 4.1 Instalação e geração

| Etapa | Resultado |
|---|---|
| `npm ci` | Terminou com código 0 (sem erro), em cerca de 5 min 33 s, com 1009 pacotes. O ajuste que o projeto faz no `@formidable-webview/webshell` foi aplicado |
| Avisos do `npm ci` | 3 avisos de pacotes antigos (`@types/highcharts@7.0.0`, `uuid@3.4.0` e `uuid@7.0.3`) e 30 vulnerabilidades (falhas de segurança conhecidas em pacotes): 14 moderadas, 15 altas e 1 crítica. **Eu não conferi quais afetam o site**, e nada foi corrigido |
| `expo export` | Terminou com código 0 e gerou 57 páginas. Uma busca por "warn", "error" e "unsupported" no log não achou nada |
| Chave | As quatro variáveis `GOOGLE_MAPS_*` não existiam no ambiente. O log não indicou `.env` carregado, e a busca pelo formato comum de chave do Google não achou nada nos arquivos JavaScript e HTML gerados |

### 4.2 Páginas

| Página | Resultado |
|---|---|
| Inicial (`/`) | Abriu e foi para `/map`. Teve o mesmo problema do mapa |
| Mapa (`/map`) | O cabeçalho, as abas e o rodapé apareceram. O fundo do mapa ficou escuro e desfocado, com o aviso "Esta página não carregou o Google Maps corretamente". **Não deu para conferir os marcadores (pontos no mapa)** |
| Lista (`/list`) | Abriu com fotos e dados, inclusive o `Status`. A lista não foi rolada até o fim |
| Detalhe, clicando na lista | Abriu `/heritage?heritage=197` ("Castro Alves"), com foto, título, "s.d.", autoria e material |
| Detalhe, pelo endereço (`/heritage?heritage=1`) | Abriu "Coronel Assunção, 1959" com foto, autoria e material. A área de cima ficou só com a cor de fundo |

Mensagens registradas pelo navegador:

- **Na inicial, no mapa e na lista:** os avisos `NoApiKeys` e "Please use addEventListener with 'gmp-' events
  instead of addListener" e os erros `ApiProjectMapError` e "O mapa é inicializado sem um ID de mapa válido, o que
  impede o uso de marcadores avançados". Eles também aparecem na lista porque ela carrega o mapa na outra aba.
- **No mapa, na lista e no detalhe aberto pelo endereço:** `Minified React error #418`, com `args[]=HTML`. As
  páginas apareceram mesmo assim. **Eu não investiguei a causa.** O erro não apareceu na inicial nem no detalhe
  aberto pelo clique.

Eu só abri endereços de `127.0.0.1`, mas, nas páginas que carregam o mapa, o próprio site fez pedidos a
`maps.googleapis.com`, `maps.gstatic.com`, `fonts.googleapis.com` e `fonts.gstatic.com`, sem usar chave.

O detalhe não mostra endereço, bairro nem `Status`, porque esse trecho está desativado em
`src/pages/heritage-detail/HeritageDetail.tsx`. Logo, quem abre o detalhe de uma obra removida não vê essa
informação ali.

## 5. Contagem das obras

### 5.1 Total e IDs

| Item | Quantidade |
|---|---:|
| Obras | 504 |
| Obras sem ID | 0 |
| IDs diferentes | 504 |
| IDs repetidos | 0 |
| Números que faltam entre o menor ID (1) e o maior (504) | 0 |

Um "ID ausente" pode ser uma obra sem ID ou um número pulado na sequência, então eu contei os dois.

### 5.2 Coordenadas

| Item | Quantidade |
|---|---:|
| Com os campos `Latitude` e `Longitude` | 504 |
| Com texto nos dois campos | 504 |
| Sem texto nos dois campos | 0 |
| Com texto em só um campo | 0 |
| **Válidas na leitura rigorosa** (`Number`) | **500** |
| Inválidas na leitura rigorosa | 4 |
| Válidas na leitura do mapa (`parseFloat`) | 502 |
| Inválidas na leitura do mapa | 2 |

O `Number` só aceita o texto se ele inteiro for um número. O `parseFloat`, usado em `Map.web.tsx`, lê o número do
começo e ignora o que vem depois, então ele lê `-43.177946,17` como `-43.177946`. Nos dois casos, uma coordenada
inválida pode:

- ter texto que não vira número;
- passar dos limites do planeta (90 graus de latitude ou 180 de longitude, para mais ou para menos);
- ter zero em um dos campos;
- ficar fora de uma caixa em volta do Rio, com latitude de -23,15 a -22,70 e longitude de -43,85 a -43,05.

**A caixa é uma escolha deste script, e não o limite oficial da cidade.** Ela é folgada e só encontra pontos
claramente distantes. Estar dentro dela não confirma que a obra está no Rio ou no lugar certo.

| ID | Obra | Bairro | Latitude | Longitude | Leitura rigorosa | Leitura do mapa |
|---:|---|---|---|---|---|---|
| 239 | Mario Pedrosa | Ipanema | -22.9842363 | -22.9842363 | Longe do Rio | Longe do Rio |
| 358 | Alfredo Agache | Glória | -22.916358 | -43.177946,17 | Não vira número | Passa |
| 364 | Cândido Mendes | Glória | -22.916358 | -43.177946,17 | Não vira número | Passa |
| 409 | Carniça | Barra da Tijuca | -23.0069404 | -23.0069404 | Longe do Rio | Longe do Rio |

Nenhuma coordenada tem zero nem passa dos limites do planeta. Nas IDs 239 e 409, a longitude é igual à latitude.
**Interpretação:** parece que a latitude foi copiada no campo errado. As IDs 7 ("Buarque de Macedo") e 41 ("União")
têm um espaço antes da longitude, mas passam nas duas leituras. Eu não corrigi nada.

### 5.3 Removidas, realocadas, transferidas e furtadas

Os dados registram a situação de dois jeitos: por campos próprios (`Removal` e `Relocation`, que valem quando são
`true`) e pelo texto do campo `Status`. Como eles não batem, as contagens estão separadas:

| Critério | Obras |
|---|---:|
| Removida pelo campo `Removal` | 1 (ID 271) |
| Removida pelo `Status` ("Removida" ou "Removido do espaço público") | 15 |
| **Removida por qualquer um dos dois** | **16** |
| Realocada pelo campo `Relocation` | 1 (ID 271) |
| Transferida pelo `Status` | 13 |
| **Realocada pelo campo ou transferida pelo `Status`** | **14** |
| Removida ou realocada, só pelos campos | 1 (ID 271) |
| **Removida, realocada ou transferida, sem repetir obra** | **29** |
| Furtada pelo `Status` (contada à parte) | 13 |
| Realocada pelo campo e com nova coordenada válida | 1 (ID 271) |
| Transferida pelo `Status` e com nova coordenada válida | 0 |
| Com algum registro em `Movements` (campo previsto para mudanças de lugar) | 0 |

A soma de 16 e 14 dá 30, mas são 29 obras, porque a ID 271 ("Ao Policial Militar") está nos dois grupos. Ela é a
única com nova coordenada, que fica em `RelocationLatitude` e `RelocationLongitude` (-22.8421743, -43.2778422). O
mapa não usa esses campos, e sim `Latitude` e `Longitude` (-22.8422422, -43.2778349).

Eu não sei se "Transferida" quer dizer o mesmo que "realocada", nem se a coordenada dessas 13 obras é a antiga ou a
nova. **Não confirmado.** Os IDs de cada grupo estão em `situacao.ids`, no JSON.

### 5.4 Valores de `Status`

| `Status` | Obras |
|---|---:|
| Permanece em espaço público | 452 |
| Removida do espaço público | 14 |
| Furtada | 13 |
| Transferida | 13 |
| Em cessão de uso em espaço público | 7 |
| Campo ausente (IDs 181, 191, 271 e 423) | 4 |
| Removido do espaço público | 1 |
| **Total** | **504** |

"Removida" e "Removido" ficaram separadas aqui, porque é assim que estão nos dados, e foram somadas na seção 5.3.

### 5.5 Endereço e coordenada, por bairro

**São 498 obras com endereço e coordenada válida na leitura rigorosa, em 57 nomes de bairro.** As outras 6 são as 4
da seção 5.2 e as 2 sem endereço (IDs 271 e 348).

| Bairro | Obras | Pontos diferentes | Obras que permanecem | Pontos diferentes das que permanecem |
|---|---:|---:|---:|---:|
| Centro | 142 | 114 | 113 | 102 |
| Lagoa | 36 | 12 | 36 | 12 |
| Glória | 34 | 29 | 29 | 25 |
| Botafogo | 25 | 21 | 25 | 21 |
| Jardim Botânico | 23 | 5 | 23 | 5 |
| Copacabana | 16 | 15 | 16 | 15 |
| Ipanema | 16 | 14 | 15 | 13 |
| Catete | 15 | 6 | 15 | 6 |
| Tijuca | 15 | 15 | 15 | 15 |
| Gávea | 13 | 9 | 13 | 9 |
| São Cristóvão | 12 | 12 | 12 | 12 |
| Urca | 11 | 9 | 11 | 9 |
| Barra da Tijuca | 9 | 9 | 9 | 9 |
| Campo Grande | 9 | 7 | 8 | 6 |
| Leblon | 9 | 9 | 8 | 8 |

- **Obras que permanecem** têm exatamente "Permanece em espaço público" no `Status` e não têm `Removal` nem
  `Relocation` como `true`. As 7 "em cessão de uso" e as 4 sem `Status` não entram nessa coluna, que segue o que
  está nos dados e não confirma que a obra ainda está na rua.
- **Pontos diferentes** são as coordenadas sem repetição. Por exemplo, a Lagoa tem 36 obras, mas em só 12 pontos, o
  que muda bastante uma rota.
- O nome do bairro foi contado como está escrito. "São Cristóvão" (12) e "Sao Cristovao" (1) são o único caso que
  encontrei de nome com mais de uma grafia, considerando acentos, maiúsculas e espaços. Somados, dariam 13, igual à
  Gávea. Outros erros de digitação não foram procurados.
- A ordem só considera a quantidade de obras, e a distância entre elas não foi calculada.

**Obras com endereço de depósito:** 14 obras têm o endereço "Depósito Fundação Parques e Jardins" (o script procura
"depósito" no endereço, com ou sem acento). Todas têm coordenada válida: 13 contam para o Centro e 1 para a Lagoa.
Pelo `Status`, são 12 removidas, 1 furtada (ID 374) e 1 que "permanece" (ID 254, "Príncipe dos Bosques", na Lagoa).
O `Status` da ID 254 não combina com o endereço, e os dados não mostram qual dos dois está certo. A coluna de obras
que permanecem tira as outras 13, mas não a ID 254.

### 5.6 Obras com a mesma coordenada

| Leitura | Pontos repetidos | Obras nesses pontos | Pontos com mais de um bairro |
|---|---:|---:|---:|
| Rigorosa | 36 | 148 | 3 |
| Do mapa | 37 | 150 | 3 |

Os números precisam ser exatamente iguais, sem arredondar, e cada leitura só usa as coordenadas válidas nela. A
diferença entre as duas é o ponto das IDs 358 e 364. Os cinco maiores grupos são iguais nas duas:

| Ponto | Obras | Bairros nos dados |
|---|---:|---|
| -22.9725107, -43.2028513 | 25 | Lagoa |
| -22.968731, -43.2223012 | 19 | Jardim Botânico |
| -22.906689, -43.197172 | 15 | Centro, Lagoa e Botafogo |
| -22.9258592, -43.1784094 | 10 | Catete |
| -22.9799141, -43.2418108 | 5 | Gávea |

O ponto com 15 obras tem as 14 com endereço de depósito e a ID 312 ("Chafariz"), com o endereço "Praça Nicaragua",
em Botafogo. **Interpretação:** a coordenada da ID 312 precisa ser conferida, porque é igual à do depósito. Os outros
dois pontos com mais de um bairro juntam Centro e Tijuca, e Humaitá e Leme. Uma coordenada repetida pode ser um erro,
um ponto aproximado ou obras no mesmo lugar, e só a contagem não permite saber. Todos os grupos, com os IDs, estão em
`mesma_coordenada`, no JSON.

### 5.7 Obras que o mapa mostra

| Item | Obras |
|---|---:|
| **Passam na regra do `HeritageMap.tsx`** | **504** |
| Obras diferentes entre elas | 504 |
| Têm coordenada que vira número com `parseFloat` | 504 |
| Também ficam dentro da caixa do Rio | 502 |
| Removidas (`Removal` ou `Status`) | 16 |
| Realocadas ou transferidas | 14 |
| **Removidas, realocadas ou transferidas, sem repetir obra** | **29** |
| Furtadas (contadas à parte) | 13 |

A regra só confere se `Latitude` e `Longitude` existem (`!= null`). Ela não confere se a coordenada faz sentido e
não usa `Status`, `Removal`, `Relocation`, `Movements` nem a nova coordenada. Pelos campos `Removal` e `Relocation`,
só 1 das 504 obras foi removida ou realocada (ID 271).

Esses números são as obras que o código **envia** ao mapa. As IDs 239 e 409 iriam para um ponto longe do Rio, e
obras com a mesma coordenada ficariam no mesmo ponto.

## 6. Como o script conta

O `contar_obras.cjs` usa o TypeScript instalado no clone para **rodar** `assets/data/heritages.ts` (a lista do site)
e `assets/data/typologies.ts` (as mesmas obras agrupadas por tipo, como o mapa recebe). Para isso, ele converte os
arquivos na memória e aponta o apelido `@domain` para `src/domain`. O clone não é alterado, e a contagem não usa
busca de texto no código.

A regra do `HeritageMap.tsx` foi repetida no script, porque esse arquivo depende da tela do site. **Se a regra mudar
lá, precisa mudar no script também.** O `assets/data/index.ts` não foi rodado, porque também carrega as imagens, que
a contagem não usa.

Eu rodei o script duas vezes no mesmo clone, e os dois JSON saíram idênticos. A repetição não foi testada num
segundo clone.

## 7. Limites e pontos para decidir

- **Não testado:** Android, iOS, outras páginas, a lista inteira, o celular e o Node 26.7.0.
- **Dados:** o script confere o preenchimento, e não se a obra está no lugar indicado. As coordenadas e os endereços
  não foram comparados com outra fonte.
- **Fora da contagem:** em `src/pages/decades/heritagePerDecade.ts`, o `all1600` usa `is1500` em vez de `is1600`.
  Eu vi isso só na leitura do código, não testei o efeito e não alterei nada.
- **Para decidir antes de criar rotas:** o que fazer com as obras removidas, transferidas, furtadas, em cessão de uso
  ou sem `Status`, com as que têm endereço de depósito e com as que dividem a mesma coordenada.

No começo e no fim, `git status --short` na origem não mostrou nenhuma mudança, e o commit continuou o mesmo.

## 8. Mapa com a chave de demonstração

Eu repeti o teste no mesmo clone e no mesmo commit (`2c30e69`), agora com a Maps Demo Key no `.env` do
`artepublica-rotas`, que o git ignora. Eu só copiei o `.env` para o clone, sem abri-lo, e não alterei o código.

### 8.1 Resumo

- **O mapa funciona com a chave.** O fundo do mapa carregou com ruas e nomes, sem o aviso "Esta página não carregou
  o Google Maps corretamente".
- **A página cria 504 marcadores**, contados como elementos `gmp-advanced-marker` (o marcador do Google) dentro da
  página, e não na tela. Eles ficam em **391 posições diferentes**, o que bate com a seção 5.6: das 504 obras, 150
  estão em 37 pontos repetidos, e 504 − 150 + 37 = 391.
- **O clique funciona.** Os 3 marcadores clicados abriram o detalhe da obra num painel por cima do mapa, com foto,
  título, autoria e material, e o endereço mudou para `/heritage?heritage=` com a ID da obra.
- **O erro #418 do React continua**, uma vez, ao abrir o mapa.

### 8.2 Como fiz

O clone estava no mesmo commit da origem, e `git status --short` não mostrou nada nos dois. O `.env` não existia no
clone e não é rastreado pelo git: depois de copiá-lo com `cp`, o `git -C <clone> check-ignore -v .env` respondeu
`.gitignore:34:.env`, ou seja, ele é ignorado pela regra da linha 34 do `.gitignore`.

```bash
cd "$CLONE"
env -u EXPO_NO_DOTENV TEMP="$TRABALHO/tmp" TMP="$TRABALHO/tmp" TMPDIR="$TRABALHO/tmp" \
  EXPO_NO_TELEMETRY=1 CI=1 npx --no-install expo export -p web --output-dir "$TRABALHO/web-build_2"
```

As variáveis `TEMP`, `TMP` e `TMPDIR` apontam para uma pasta nova por causa do cache do Metro (a ferramenta do Expo
que junta o código do site). Numa geração sem elas, o log mostrou `env: load .env` e
`env: export GOOGLE_MAPS_API_WEB GOOGLE_MAPS_MAP_ID` (só os nomes das variáveis), mas a configuração dentro do site
gerado tinha os dois campos vazios. **Interpretação:** o Metro reaproveitou um cache (cópia de um resultado anterior)
que estava na pasta temporária do Windows, de uma geração feita sem a chave. Com a pasta nova, o Metro começou do zero
e a chave entrou no site. **Quem gerar o site com a chave precisa evitar esse cache antigo**, com uma pasta temporária
nova, como aqui, ou com a opção `--clear` do Expo, que monta tudo do zero.

As gerações terminaram com código 0 e sem "warn", "error" nem "unsupported" no log. A versão gerada com a chave, o
cache novo e os perfis do navegador ficaram numa pasta temporária, fora do repositório.

Eu abri o site só em `http://127.0.0.1:8138`, pelo mesmo servidor simples da seção 3, num Chrome sem janela visível,
com um perfil novo, janela de 1280 por 900 e 12 segundos de espera no mapa. O script de visita abriu `/map`, aproximou
o Centro com 3 giros da rodinha do mouse e clicou em 3 marcadores diferentes, voltando ao mapa pelo histórico do
navegador entre um clique e outro. O mapa continua aproximado depois da volta. O script escolhe só marcadores
**clicáveis**, aqueles em que o ponto do alfinete aparece na tela sem nada por cima, e pega o primeiro, o do meio e o
último dessa lista.

### 8.3 Resultados

| Passo | Resultado |
|---|---|
| Mapa aberto (`/map`, zoom inicial) | Carregou, sem aviso de erro do Google. 504 marcadores na página, 77 clicáveis na tela |
| Centro aproximado | 504 marcadores na página, 62 clicáveis na tela |
| Clique 1 | Abriu `/heritage?heritage=1`, "Coronel Assunção, 1959", Ruffo Fanucchi, bronze e granito |
| Clique 2 | Abriu `/heritage?heritage=111`, "João Candido- Almirante Negro, 2006", Valter Brito, bronze e granito |
| Clique 3 | Abriu `/heritage?heritage=495`, "Obelisco do Cais da Imperatriz, s.d.", autoria desconhecida, granito |

Muitos marcadores ficam escondidos atrás de outros, por isso a tela tem bem menos marcadores clicáveis do que a página
tem marcadores. Como o detalhe abre por cima do mapa, o painel tampa a parte de baixo, mas o mapa continua aberto atrás
dele.

Eu fiz a visita 3 vezes, e a tabela é da terceira. Nas três, o mapa carregou com os mesmos 504 marcadores, o #418 e o
aviso do `addListener` apareceram ao abrir o mapa, e nenhuma teve aviso de erro do Google.

### 8.4 Mensagens do navegador

Ao abrir o mapa, apareceram só duas mensagens, e nada depois (aproximar, clicar e voltar):

- **Erro:** `Minified React error #418; visit https://react.dev/errors/418?[PARAMETROS] for the full message or use
  the non-minified dev environment for full errors and additional helpful warnings.` A causa continua não
  investigada.
- **Aviso:** `<gmp-advanced-marker>: Please use addEventListener with 'gmp-' events instead of addListener.` O Google
  pede outro jeito de ouvir o clique, mas o clique funcionou.

Sumiram as mensagens da seção 4.2 que vinham da falta de chave: `NoApiKeys`, `ApiProjectMapError` e "O mapa é
inicializado sem um ID de mapa válido". Nenhum pedido falhou. Fora de `127.0.0.1`, o site falou com
`maps.googleapis.com`, `maps.gstatic.com`, `fonts.googleapis.com` e `fonts.gstatic.com`. Nenhuma mensagem registrada
tinha a chave, e os endereços foram guardados sem os parâmetros, que é onde ela iria.

### 8.5 Limites

- **Eu não conferi se a obra aberta é exatamente a do alfinete clicado.** O teste mostra que o clique abre um detalhe
  e que os três cliques abriram obras diferentes, mas a posição de cada alfinete não foi comparada com a coordenada da
  obra aberta.
- O teste foi só no computador, num Chrome sem janela, com 1280 por 900. O celular e o tempo para abrir o mapa estão
  nas [medições](../medicoes/).
- Eu não vi onde os marcadores das IDs 239 e 409 (seção 5.2) aparecem no mapa.
- O limite diário da chave de demonstração não foi conferido.
- Os arquivos desta pasta foram conferidos com uma busca pelo formato de chave do Google, sem nenhum resultado.
