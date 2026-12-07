ADR 002. Rotas com o Google Maps pelo backend

STATUS

Proposto

CONTEXTO

O projeto vai criar rotas entre as obras da plataforma Arte Pública, um site e aplicativo que mostra obras de arte
em espaço público. Um ADR registra uma decisão de arquitetura e o porquê dela (Richards; Ford, 2025,
p. 378-384). O mapa e o serviço de rotas são do Google, como registra o ADR 001. Este ADR define três coisas:

1. quem traça o caminho entre as obras;
2. quem pede esse caminho ao Google;
3. como o site recebe o resultado.

Neste ADR, uma rota tem duas partes:

1. O roteiro é o conjunto de obras que a equipe responsável pela plataforma monta e guarda.
2. O traçado é o caminho pelas ruas entre as obras, que o Google devolve a cada pedido e que muda com o dia e com
   o ponto de partida.

Para decidir quem pede o traçado ao Google e onde os roteiros são salvos, é preciso saber que o site não tem
servidor próprio, ou seja, um programa no ar que recebe pedidos e responde. O site é feito com Expo, que gera o
site e o aplicativo a partir do mesmo código, com `web.output: static` e sem as rotas de API do Expo (endereços de
servidor que o próprio Expo cria), então as páginas viram arquivos HTML prontos, que podem ser publicados em quase
qualquer hospedagem (Arte Pública, 2026; Expo, 2026a).

Porém, o sistema precisa de um servidor por dois motivos:

1. guardar os roteiros, que ficam num arquivo do backend (ADR 003);
2. deixar a conversa com o Google (os pedidos ao Google e a leitura das respostas) num lugar só.

Neste ADR, o backend é a parte do sistema que roda nesse servidor.

ALTERNATIVAS

**Como ordenar as obras:**

- Ordenar as obras no próprio backend, pela distância em linha reta entre elas. Nós deixamos esta opção como plano
  B por dois motivos:
  1. A linha reta não considera as ruas, então uma ordem curta em linha reta pode ficar longa no caminho real.
  2. O Google ordena as obras pelo tempo de viagem pelas ruas, a pé, de bicicleta e de carro, inclusive no Brasil
     (Google, 2026a, 2026c), e, como o site já usa o mapa do Google, essa ordem vem do mesmo serviço.

**Quem pede o traçado ao Google:**

- O site pedir direto ao Google. Nós descartamos esta opção por três motivos:
  1. O tratamento das respostas do Google e o acesso aos roteiros guardados ficariam espalhados pelo código do
     site. Com o backend, essas partes ficam num lugar só.
  2. Mesmo pedindo o traçado direto ao Google, o site ainda precisaria de um servidor para guardar os roteiros
     (ADR 003), porque as páginas do site rodam no navegador de cada pessoa, e a senha de administrador não pode
     ficar no site: os valores de configuração que o Expo coloca dentro do código do site ficam visíveis para
     qualquer pessoa que abrir o site (Expo, 2026b).
  3. Cada correção na conversa com o Google exigiria publicar uma nova versão do site, e cada pessoa só teria a
     correção quando o navegador carregasse essa versão ou, no aplicativo, depois de atualizar. Com o backend,
     basta atualizar o servidor, e todos passam a usar a correção no pedido seguinte.

**Para quem o backend responde:**

- Uma API aberta a outros serviços. Uma API é um jeito combinado de vários programas usarem um serviço
  (Veenendaal; Brovelli; Li, 2017, p. 9). Nós deixamos esta opção para depois por dois motivos:
  1. Por enquanto, o único programa previsto para pedir rotas é o próprio site, inclusive na versão de aplicativo.
  2. Uma API aberta exigiria um esforço que faz mais sentido quando houver interesse de outros programas:
     - manter estável um formato de pedido e de resposta;
     - controlar quem acessa;
     - documentar o uso para quem é de fora.

**Como criar o backend:**

- As rotas de API do Expo. Nós descartamos esta opção por três motivos:
  1. O site usa a versão 57 do Expo, e a página de configuração dessa versão não mostra a opção `apiRoutes` (Expo,
     2026c). Por isso, nós não sabemos se o recurso funciona sem atualizar o Expo para a versão 58, que permite
     manter o site `static` com as rotas de API (Expo, 2026d).
  2. Nas duas versões, as rotas de API exigem um servidor e mudam a forma de publicar o site (Expo, 2026c, 2026d).
     O site e o backend passariam a ser publicados juntos, numa hospedagem que rode o servidor.
  3. O recurso ainda está em teste (beta) e pode mudar entre versões do Expo (Expo, 2026d).
- O módulo `node:http`, que já vem no Node.js, o programa que executa o código fora do navegador. Nós descartamos
  esta opção porque precisaríamos programar a leitura dos pedidos (Node.js, 2026a), que o Hono, a biblioteca para
  criar servidores escolhida em DECISÃO, já faz.

DECISÃO

**O backend em Hono:**

Nós usaremos um backend em Hono, no Node.js, usado só pelo site. O site faz os pedidos ao backend, e o backend:

1. pede o traçado ao Google pela Routes API, o serviço do Google que calcula o caminho entre pontos;
2. lê e guarda os roteiros num arquivo (ADR 003);
3. devolve a resposta ao site.

Nós escolhemos o Hono por três motivos:

1. Ele já organiza os endereços, lê os pedidos em JSON e permite testar o backend sem colocá-lo no ar
   (Hono, 2026a, 2026b, 2026c, 2026e).
2. Ele também configura o CORS, que é a autorização para o site ler respostas vindas de outro endereço
   (Hono, 2026d; MDN, 2026).
3. Com ele, o site continua `static`, separado do backend.

**Os dois roteiros e a ordem otimizada:**

O sistema trabalha com três formas de ordenar as obras, separadas por quem decide:

- Com intenção, montados pela equipe responsável pela plataforma e guardados pelo backend:
  - Roteiro manual: quem monta escolhe as obras e a ordem, que conta uma história, como ir da obra mais antiga
    para a mais recente. Essa ordem não precisa ser a mais rápida.
  - Roteiro sem ordem: quem monta escolhe só as obras, e a intenção está nessa escolha. A ordem de visita é a
    ordem otimizada, calculada pelo Google no uso.
- Sem intenção, calculada automaticamente e nunca guardada:
  - Ordem otimizada: a ordem em que o Google coloca as obras pelo tempo de viagem.

Uma das funções do sistema é comparar a ordem com intenção do roteiro manual com a ordem otimizada das mesmas
obras.

Os dois roteiros são montados antes de qualquer pessoa usar o roteiro, então o roteiro guardado não tem posição
inicial. No uso, a pessoa escolhe um roteiro guardado e o modo (a pé, bicicleta ou carro), e o backend pede ao
Google o traçado daquele dia, a partir da posição dela.

| Roteiro | Quem decide a ordem | O que é guardado | No uso |
|---|---|---|---|
| Manual | quem monta | a ordem | o traçado parte da posição da pessoa e segue a ordem guardada |
| Sem ordem | o Google, pela ordem otimizada | o grupo de obras | a ordem otimizada é calculada a partir da posição da pessoa |

O backend usa o mesmo cálculo da ordem otimizada em dois momentos:

1. Na montagem, sem posição inicial, a ordem otimizada é a prévia do roteiro sem ordem e também aparece ao lado do
   roteiro manual, a pé, de bicicleta e de carro, para comparar as duas ordens com as mesmas obras.
2. No uso, a partir da posição da pessoa, a ordem otimizada é a ordem do roteiro sem ordem naquele dia.

**Como achar a ordem com um pedido:**

O Google só reordena as paradas do meio, entre um início e um destino fixos (Google, 2026b). Para ordenar todas as
obras com um pedido só, o backend pede uma volta, com o início igual ao destino, e depois corta um trecho dela:

1. na montagem, o trecho mais demorado;
2. no uso do roteiro sem ordem, o trecho que volta até a pessoa.

Num teste com 4 obras a pé, a ordem tirada da volta levou 43 s (1,57%) a mais que o melhor dos 12 pares possíveis
de obra inicial e obra final, e usou 1 pedido em vez de 12 (David, 2026b). Esse teste é um caso só, então sugere
que a volta pode dar uma boa ordem, mas não permite generalizar, e por isso nenhum roteiro é chamado
de "o melhor".

**O que não é guardado:**

Os termos do Google proíbem guardar o que ele devolve, com poucas exceções (Google, 2026h, seção 3.2.3(b); 2026f,
seção 20.3). Por isso, o backend guarda só o que a equipe decide, a ordem do roteiro manual e as obras do roteiro sem
ordem, e nunca guarda o traçado, a distância, o tempo, a ordem otimizada nem a posição da pessoa.

**Quem monta roteiros:**

A equipe responsável pela plataforma monta os roteiros, e qualquer pessoa pode usar um roteiro, sem login. No
protótipo, a montagem pede uma senha de administrador guardada no backend, sem contas de usuário, porque o protótipo
só precisa impedir que qualquer pessoa monte roteiros. A tela confere a senha num endereço próprio do backend antes
de abrir a montagem, e o backend confere a senha num lugar só, para que essa conferência seja
trocada pelo login real da plataforma quando o protótipo for integrado a ela.

**O módulo e as falhas:**

A conversa com o Google fica num módulo dentro do backend. O módulo não depende do servidor, da tela nem dos roteiros guardados,
então os testes podem trocar o Google por respostas falsas e testar o módulo sozinho.

Se o Google falhar, o site mostra uma mensagem de erro clara. Um plano B, com linhas retas entre as obras, fica
como melhoria planejada.

Os detalhes de cada roteiro estão no [documento de projeto do backend](../projeto_backend.md).

CONSEQUÊNCIAS

**Ganhos:**

- Os roteiros usam o traçado, a distância e o tempo do Google, o mesmo serviço do mapa que a plataforma já usa.
- Como a conversa com o Google e os roteiros guardados ficam num lugar só, quem fizer depois a gamificação (o uso de elementos
  de jogo na plataforma) pede rotas ao backend, sem precisar conhecer a Routes API.
- Na montagem, o roteiro manual e a ordem otimizada usam as mesmas obras e não têm posição inicial. Por isso, as
  duas ordens podem ser comparadas pelo tempo e pela distância em cada modo.
- Se outro serviço tiver interesse nas rotas no futuro, o módulo separado deve facilitar abrir o backend a ele,
  sem refazer a conversa com o Google.

**Perdas:**

- O sistema depende do Google. Com a Demo Key, a chave de teste do Google, o Google pode mudar os limites ou
  encerrar o acesso sem aviso (Google, 2026e). Enquanto o plano B com linhas retas não existir, uma falha do
  Google deixa a pessoa só com a mensagem de erro, sem o traçado do roteiro.
- A Demo Key serve só para desenvolvimento e teste (Google, 2026e). A plataforma publicada vai precisar de uma
  chave de produção, com faturamento.
- Os pedidos que reordenam as paradas custam mais na chave paga (Google, 2026a). Como a ordem otimizada não é
  guardada, cada vez que a montagem mostra a comparação ao lado do roteiro manual, o backend faz três desses
  pedidos, um por modo, e todos contam no limite diário da Demo Key, que a página dela não informa (Google,
  2026d).
- A senha de administrador não é um login. Ela só impede que qualquer pessoa monte roteiros no protótipo.
- O site passa a depender do backend para montar e usar os roteiros, e o backend é publicado à parte, numa
  hospedagem ainda não definida.

CONFORMIDADE

1. Na revisão do código, nós conferimos que o site não chama a Routes API, não usa o módulo e não lê o arquivo
   dos roteiros, e que esse arquivo não guarda nada do que o Google devolve nem a posição da pessoa.
2. Os testes do módulo rodam com respostas falsas do Google, sem servidor, arquivo dos roteiros ou tela.
3. Os testes conferem que o backend recusa a montagem sem a senha de administrador e que usar um roteiro não pede
   senha.
4. Os testes conferem que, quando o Google falha, o site recebe um erro e mostra a mensagem.

NOTAS

Autor: Bruna Gonçalves Corte David

Aprovado: pendente

REFERÊNCIAS

Nas páginas do Node.js e nos termos gerais do Google Maps Platform, que não mostram a data de publicação, 2026 é
o ano do acesso. Nas outras páginas, a data é a da última atualização mostrada nelas. As letras dos anos são as
mesmas do ADR 001 e do documento de projeto do backend, para a mesma página ter a mesma citação nos três, então
algumas letras só aparecem nesses outros dois documentos.

ARTE PÚBLICA. **Código do site**: `package.json`, `app.json`, `tsconfig.json` e pasta `src/`. Cópia local do
repositório `artepublica-rotas`. 2026.

DAVID, Bruna Gonçalves Corte. **Teste da chave de demonstração nas rotas do Google**: modos, reordenação e
volta. 2026b. Repositório artepublica-rotas, pasta docs/pesquisa/teste_das_rotas_do_google. Disponível em:
https://github.com/BrunaGCD/artepublica-rotas/tree/feat/site-roteiros/docs/pesquisa/teste_das_rotas_do_google.

EXPO. **Static rendering**. 2 nov. 2026a. Disponível em: https://docs.expo.dev/router/web/static-rendering/.
Acesso em: 3 dez. 2026.

EXPO. **Environment variables in Expo**. 24 nov. 2026b. Disponível em:
https://docs.expo.dev/guides/environment-variables/. Acesso em: 3 dez. 2026.

EXPO. **app.json / app.config.js**: versão 57. 17 set. 2026c. Disponível em:
https://docs.expo.dev/versions/v57.0.0/config/app/. Acesso em: 3 dez. 2026.

EXPO. **API Routes**. 3 nov. 2026d. Disponível em: https://docs.expo.dev/router/web/api-routes/. Acesso em:
3 dez. 2026.

GOOGLE. **Optimize the order of stops on your route**. Routes API. 19 nov. 2026a. Disponível em:
https://developers.google.com/maps/documentation/routes/opt-way. Acesso em: 3 dez. 2026.

GOOGLE. **Method: computeRoutes**. Routes API. 18 nov. 2026b. Disponível em:
https://developers.google.com/maps/documentation/routes/reference/rest/v2/TopLevel/computeRoutes. Acesso em:
3 dez. 2026.

GOOGLE. **Google Maps Platform Coverage Details**. 19 nov. 2026c. Disponível em:
https://developers.google.com/maps/coverage. Acesso em: 3 dez. 2026.

GOOGLE. **Get a Maps Demo Key and use it with Google Maps Platform**. 20 nov. 2026d. Disponível em:
https://developers.google.com/maps/demo-key. Acesso em: 3 dez. 2026.

GOOGLE. **Maps Demo Project Terms of Service**. Google Cloud. 13 set. 2026e. Disponível em:
https://cloud.google.com/terms/maps-platform/demo-project-terms. Acesso em: 3 dez. 2026.

GOOGLE. **Google Maps Platform Service Specific Terms**. Google Cloud. 24 nov. 2026f. Disponível em:
https://cloud.google.com/maps-platform/terms/maps-service-terms. Acesso em: 3 dez. 2026.

GOOGLE. **Google Maps Platform Terms of Service**. Google Cloud. 2026h. Disponível em:
https://cloud.google.com/maps-platform/terms. Acesso em: 3 dez. 2026.

HONO. **Node.js**. 28 nov. 2026a. Disponível em: https://hono.dev/docs/getting-started/nodejs. Acesso em:
3 dez. 2026.

HONO. **Routing**. 28 nov. 2026b. Disponível em: https://hono.dev/docs/api/routing. Acesso em: 3 dez. 2026.

HONO. **HonoRequest**. 28 nov. 2026c. Disponível em: https://hono.dev/docs/api/request. Acesso em: 3 dez. 2026.

HONO. **CORS Middleware**. 28 nov. 2026d. Disponível em: https://hono.dev/docs/middleware/builtin/cors. Acesso
em: 3 dez. 2026.

HONO. **Testing**. 28 nov. 2026e. Disponível em: https://hono.dev/docs/guides/testing. Acesso em: 3 dez. 2026.

MDN. **Cross-Origin Resource Sharing (CORS)**. 28 out. 2026. Disponível em:
https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS. Acesso em: 3 dez. 2026.

NODE.JS. **HTTP**: documentação da versão 26.14.0. 2026a. Disponível em: https://nodejs.org/api/http.html.
Acesso em: 3 dez. 2026.

RICHARDS, Mark; FORD, Neal. **Fundamentos da arquitetura de software**: uma abordagem moderna de engenharia.
Tradução de Aldir Coelho Corrêa da Silva. 2. ed. São Paulo: Novatec, 2025. p. 378-384.

VEENENDAAL, Bert; BROVELLI, Maria Antonia; LI, Songnian. Review of Web Mapping: Eras, Trends and
Directions. **ISPRS International Journal of Geo-Information**, Basel, v. 6, n. 10, art. 317, 2017. DOI:
https://doi.org/10.3390/ijgi6100317. Disponível em: https://www.mdpi.com/2220-9964/6/10/317. Acesso em:
3 dez. 2026.
