ADR 001. Google Maps para o mapa e para as rotas

STATUS

Proposto

CONTEXTO

O projeto vai criar roteiros entre as obras da plataforma Arte Pública, um site e aplicativo que mostra obras de
arte em espaço público, e precisa de um serviço de mapas. Um roteiro é um conjunto de obras, montado pela equipe
da plataforma, para a pessoa visitar. Um ADR registra uma decisão de arquitetura e o porquê dela (Richards; Ford,
2025, p. 378-384). Este ADR registra qual serviço de mapas o projeto usa.

O ponto de partida da escolha é o mapa que a plataforma já tem: o site mostra o mapa do Google Maps na web e no
aplicativo (Arte Pública, 2026). A versão web e o aplicativo usam o mesmo código, que o React Native Web transforma
em site, então o serviço de mapas escolhido precisa funcionar com o React Native Web.

Um projeto de rotas precisa de quatro camadas, e a comparação entre os serviços olha quais delas cada um cobre:

1. mostrar o mapa na tela;
2. o mapa de base (o fundo com as ruas);
3. transformar um endereço em coordenada;
4. calcular as rotas.

O Google Maps e a Mapbox, outra empresa de mapas, oferecem as quatro. O Leaflet, uma biblioteca aberta de mapas,
cobre só a primeira, por isso ele entra na comparação junto do OpenStreetMap (o mapa de base), do Nominatim (de
endereço para coordenada) e do openrouteservice (as rotas), que cobrem as outras três (Google, 2026i; Mapbox,
2026b; OpenStreetMap Foundation, 2026a; 2026b; Openrouteservice, 2026b).

O Projeto prevê comparar "as principais APIs de geolocalização do mercado (Mapbox, Google Maps, Leaflet)" para o
volume de uso previsto, então a finalidade da comparação é escolher o serviço deste site, e não dizer qual
provedor é o melhor em geral (David, 2026c).

ALTERNATIVAS

- A Mapbox. Pela documentação, ela custa menos que o Google, com cotas grátis (a quantidade de uso sem custo por
  mês) maiores em vários serviços, embora cada fornecedor conte o uso de um jeito (Google, 2026i; Mapbox, 2026b).

  Os termos de uso da Mapbox definem o que pode ser feito com ela:

  1. Os termos proíbem usar os serviços para compará-los com os de concorrentes (Mapbox, 2026c, seção 1.5(iv)),
     então a comparação com a Mapbox ficou só na documentação.
  2. Os mesmos termos permitem usar os serviços para avaliação e teste internos (Mapbox, 2026c, seção 1.2.1),
     então a Mapbox será avaliada na próxima etapa contra os requisitos dos roteiros, sem ser medida contra outros
     serviços.

  A avaliação também precisa conferir a biblioteca da Mapbox para React Native, que é feita pela comunidade, e o
  trabalho de refazer o mapa no site e no aplicativo.
- O Leaflet com o OpenStreetMap, o Nominatim e o openrouteservice. Dos três serviços de rotas comparados, só o
  openrouteservice tem um perfil para cadeira de rodas na documentação lida (Google, 2026g; Mapbox, 2026a;
  Openrouteservice, 2026b). Porém, a plataforma já usa o Google Maps, que é um serviço único e comercial, e
  trocá-lo por um conjunto de quatro peças gratuitas, com regras de uso mais informais, pioraria a estrutura do
  sistema. As regras dessas peças mostram essa informalidade:

  1. A política do mapa de base do OpenStreetMap permite bloquear o acesso de um site sem aviso e não garante a
     disponibilidade (OpenStreetMap Foundation, 2026b).
  2. O Nominatim aceita no máximo 1 pedido por segundo, somando todas as pessoas que usam o site (OpenStreetMap
     Foundation, 2026a).
  3. O openrouteservice é gratuito e não tem plano pago para passar do limite diário (HeiGIT, 2026a), e os
     termos dele não garantem que os resultados estejam corretos nem o desempenho (HeiGIT, 2026b).
  4. Sem esses limites, a saída seria manter o openrouteservice e o VROOM, o programa que calcula a ordem
     otimizada, em servidores próprios (Openrouteservice, 2026a).

DECISÃO

**O protótipo:**

No protótipo, nós usamos o Google Maps para mostrar o mapa e para o traçado (o caminho pelas ruas entre as obras)
e a ordem de visita dos roteiros. As rotas vêm da Routes API, o serviço do Google que calcula o caminho entre
pontos, pelo backend (a parte do sistema que roda num servidor) descrito no ADR 002.

O motivo é mudar uma coisa de cada vez: a plataforma já usa o Google, então os roteiros foram testados no mapa
que ela já tem, sem trocar o mapa ao mesmo tempo.

A Routes API também já foi testada nos pedidos de que os roteiros precisam: com a Demo Key, a chave de teste do
Google, ela devolveu a ordem otimizada a pé, de bicicleta e de carro, com paradas no meio do caminho (David,
2026b). A ordem otimizada é a ordem em que o Google coloca as obras pelo tempo de viagem. Os testes usaram poucas
obras, e o limite de 25 obras por roteiro vem da documentação, que aceita até 25 paradas no meio de um pedido
(Google, 2026b).

**A plataforma publicada:**

A escolha do Google vale para o protótipo, e o serviço da plataforma publicada continua em aberto. A comparação
pela documentação já tirou dessa escolha o Leaflet com os serviços abertos, porque trocar o serviço único e
comercial que a plataforma já usa pelas quatro peças descritas em ALTERNATIVAS, com regras de uso mais
informais, pioraria a estrutura.

Por isso, a escolha da plataforma publicada fica entre o Google e a Mapbox, que é a única troca que faz sentido
avaliar, porque também é um serviço único e comercial, com uma cota grátis grande e expansão paga se o uso do
site crescer (Mapbox, 2026b). Pela documentação, a Mapbox custa menos: com 20.000 pedidos de ordem otimizada por mês, por exemplo, o Google custaria US$ 150,00, e a Mapbox
ficaria dentro da cota grátis (Google, 2026i; Mapbox, 2026b).

CONSEQUÊNCIAS

**Ganhos:**

- Os roteiros usam o traçado, a distância e o tempo do mesmo serviço do mapa que a plataforma já mostra.
- A ordem otimizada vem pronta do Google, a pé, de bicicleta e de carro. Com isso, no roteiro manual, a ordem que
  quem monta escolhe de propósito pode ser comparada com a ordem otimizada das mesmas obras (ADR 002).

**Perdas:**

- A Routes API não tem rota para cadeira de rodas entre os modos de viagem (Google, 2026g), então, por enquanto,
  os roteiros não oferecem um traçado pensado para quem usa cadeira de rodas.
- As rotas a pé e de bicicleta estão em beta, a fase em que o Google ainda testa o recurso. Sempre que o site
  mostrar uma dessas rotas, ele precisa avisar a pessoa de que podem faltar calçadas ou caminhos adequados
  (Google, 2026g).
- Na Routes API, a cota grátis é de 10.000 pedidos por mês no nível Essentials e de 5.000 no nível Pro, duas
  faixas de preço do Google, e depois cada mil pedidos custam US$ 5,00 no Essentials e US$ 10,00 no Pro
  (Google, 2026i). Pedir a ordem otimizada ou passar de 10 paradas no meio leva o pedido ao nível Pro (Google,
  2026a, 2026i, 2026l), então as ações que mais servem aos roteiros gastam a cota menor e custam o dobro.
- O sistema depende de um só fornecedor: se o Google mudar preços, limites ou termos, o mapa e as rotas mudam
  juntos.
- A Demo Key pode ser encerrada sem aviso e não tem acordo de nível de serviço (SLA) nem garantia de
  funcionamento, e a plataforma publicada vai precisar de uma chave de produção, com faturamento (Google, 2026e).
  Na conta paga, a Routes API e a Maps JavaScript API, que mostra o mapa na web, têm um SLA, em que a meta é
  ficar no ar 99,9% do mês (Google, 2025, 2026m).
- A biblioteca que mostra o mapa do Google na web, a `@googlemaps/react-wrapper`, foi arquivada, ou seja, não
  recebe mais atualizações, e o próprio projeto dela indica a troca por outra (Google, 2026n). Mesmo mantendo o
  Google, o site vai precisar trocar essa biblioteca.
- Os termos do Google não permitem usar as rotas da Routes API com um mapa que não seja do Google (Google, 2026f).
  Com as rotas no Google, trocar o mapa depois exigiria trocar também o serviço de rotas.

**O que as medições mostraram (David, 2026a):**

As medições são uma etapa incompleta. Como os termos da Mapbox proíbem medi-la contra concorrentes (Mapbox,
2026c, seção 1.5(iv)), nós passamos a medir cada serviço contra os requisitos do site, com os mesmos critérios
para todos, e esses requisitos ainda precisam ser definidos. Por isso, as medições já feitas, do Google e dos
serviços abertos, continuam valendo como dado, mas não apontam um vencedor:

- O Google e o Leaflet funcionaram com o React Native Web num projeto de teste com as mesmas versões de
  ferramentas do site. Isso indica que as duas bibliotecas funcionam com essas versões, mas não basta para dizer
  que funcionam no site inteiro, com as outras bibliotecas e o aplicativo.
- Os tempos de abrir o mapa não indicam qual mapa abre mais rápido, porque cada um avisa o fim do carregamento de
  um jeito.
- Nas rotas a pé, a mediana do tempo de resposta (o valor do meio) foi de 155,2 ms no Google e de 692,7 ms no
  openrouteservice, em 50 pedidos para cada um. O Google foi medido com a Demo Key e devolveu só o traçado,
  enquanto o openrouteservice devolveu a rota inteira, então o resultado descreve aquele dia e aquela rede, e não
  aponta um serviço mais rápido.

**O que fica para o futuro:**

1. Definir os requisitos do site e avaliar a Mapbox contra eles, pelos mesmos critérios em que o Google também
   será conferido, o que pode mudar esta decisão.
2. Rever a escolha do Google em três casos:
   - se a rota para cadeira de rodas virar obrigatória;
   - se a chave de produção do Google não for viável para a plataforma;
   - se os custos do Google subirem.

NOTAS

As medições de tempo não dizem qual serviço é mais preciso, e a diferença entre as coordenadas do acervo e as do
Google ficou fora da medição.

Autor: Bruna Gonçalves Corte David

Aprovado: pendente

REFERÊNCIAS

Nas páginas que não mostram a data de publicação, 2026 é o ano do acesso. Nas
outras páginas, a data é a da última atualização mostrada nelas. As letras dos anos são as mesmas do ADR 002 e do
documento de projeto do backend, para a mesma página ter a mesma citação nos três, então algumas letras só
aparecem nesses outros dois documentos.

ARTE PÚBLICA. **Código do site**: `package.json`, `app.json`, `tsconfig.json` e pasta `src/`. Cópia local do
repositório `artepublica-rotas`. 2026.

DAVID, Bruna Gonçalves Corte. **Medições dos mapas e das rotas**: protocolo, código, dados e resultados. 2026a.
Repositório artepublica-rotas, pasta docs/pesquisa/medicoes. Disponível em:
https://github.com/BrunaGCD/artepublica-rotas/tree/feat/site-roteiros/docs/pesquisa/medicoes.

DAVID, Bruna Gonçalves Corte. **Teste da chave de demonstração nas rotas do Google**: modos, reordenação e
volta. 2026b. Repositório artepublica-rotas, pasta docs/pesquisa/teste_das_rotas_do_google. Disponível em:
https://github.com/BrunaGCD/artepublica-rotas/tree/feat/site-roteiros/docs/pesquisa/teste_das_rotas_do_google.

DAVID, Bruna Gonçalves Corte. **Investigação de arquiteturas de geolocalização e sistemas de rotas para difusão
cultural gamificada de acervos urbanos**. Projeto de Iniciação Tecnológica e Inovação. São Paulo: Universidade
Presbiteriana Mackenzie, 2026c.

GOOGLE. **Google Maps Platform Service Level Agreement**. Google Cloud. 27 jan. 2025. Disponível em:
https://cloud.google.com/maps-platform/terms/sla. Acesso em: 6 dez. 2026.

GOOGLE. **Optimize the order of stops on your route**. Routes API. 19 nov. 2026a. Disponível em:
https://developers.google.com/maps/documentation/routes/opt-way. Acesso em: 3 dez. 2026.

GOOGLE. **Method: computeRoutes**. Routes API. 18 nov. 2026b. Disponível em:
https://developers.google.com/maps/documentation/routes/reference/rest/v2/TopLevel/computeRoutes. Acesso em:
3 dez. 2026.

GOOGLE. **Maps Demo Project Terms of Service**. Google Cloud. 13 set. 2026e. Disponível em:
https://cloud.google.com/terms/maps-platform/demo-project-terms. Acesso em: 3 dez. 2026.

GOOGLE. **Google Maps Platform Service Specific Terms**. Google Cloud. 24 nov. 2026f. Disponível em:
https://cloud.google.com/maps-platform/terms/maps-service-terms. Acesso em: 3 dez. 2026.

GOOGLE. **RouteTravelMode**. Routes API. 4 set. 2026g. Disponível em:
https://developers.google.com/maps/documentation/routes/reference/rest/v2/RouteTravelMode. Acesso em:
3 dez. 2026.

GOOGLE. **Google Maps Platform core services pricing list**. Pricing and Billing. 19 nov. 2026i. Disponível em:
https://developers.google.com/maps/billing-and-pricing/pricing. Acesso em: 4 dez. 2026.

GOOGLE. **Set intermediate waypoints**. Routes API. 19 nov. 2026l. Disponível em:
https://developers.google.com/maps/documentation/routes/intermed_waypoints. Acesso em: 4 dez. 2026.

GOOGLE. **Google Maps Platform Core Services Summary**. Google Cloud. 28 out. 2026m. Disponível em:
https://cloud.google.com/maps-platform/terms/maps-services. Acesso em: 6 dez. 2026.

GOOGLE. **Google Maps JavaScript API React Wrapper**: README. GitHub. 2026n. Disponível em:
https://github.com/googlemaps/react-wrapper/blob/main/README.md. Acesso em: 6 dez. 2026.

HEIGIT. **HeiGIT Account**. 2026a. Disponível em: https://account.heigit.org/info/plans. Acesso em: 6 dez. 2026.

HEIGIT. **Terms of Service**. 2026b. Disponível em: https://account.heigit.org/info/tos. Acesso em: 6 dez. 2026.

MAPBOX. **Directions API**. 2026a. Disponível em: https://docs.mapbox.com/api/navigation/directions/. Acesso em:
30 nov. 2026.

MAPBOX. **Pricing**. 2026b. Disponível em: https://www.mapbox.com/pricing. Acesso em: 6 dez. 2026. [conferir o
título na página]

MAPBOX. **Product Terms**. 20 out. 2026c. Disponível em: https://www.mapbox.com/legal/product-terms. Acesso em:
5 dez. 2026.

OPENROUTESERVICE. **Optimization Service**: documentação da versão 10.2.0-SNAPSHOT. 2026a. Disponível em:
https://giscience.github.io/openrouteservice/api-reference/endpoints/optimization/. Acesso em: 6 dez. 2026.

OPENROUTESERVICE. **Routing Options**: documentação da versão 10.2.0-SNAPSHOT. 2026b. Disponível em:
https://giscience.github.io/openrouteservice/api-reference/endpoints/directions/routing-options. Acesso em:
6 dez. 2026.

OPENSTREETMAP FOUNDATION. **Nominatim Usage Policy (aka Geocoding Policy)**. 2026a. Disponível em:
https://operations.osmfoundation.org/policies/nominatim/. Acesso em: 6 dez. 2026.

OPENSTREETMAP FOUNDATION. **Tile Usage Policy**. 2026b. Disponível em:
https://operations.osmfoundation.org/policies/tiles/. Acesso em: 6 dez. 2026.

RICHARDS, Mark; FORD, Neal. **Fundamentos da arquitetura de software**: uma abordagem moderna de engenharia.
Tradução de Aldir Coelho Corrêa da Silva. 2. ed. São Paulo: Novatec, 2025. p. 378-384.
