# Medições dos mapas e das rotas

O site Arte Pública mostra obras de arte pública do Rio num mapa, e os roteiros precisam de um serviço de mapa e de um
serviço de rotas. Para comparar as opções com dados, eu medi, com 30 obras do Centro, se o Google Maps e o Leaflet (uma
biblioteca aberta de mapas, aqui com os blocos do OpenStreetMap) funcionam na versão web do site, quanto tempo cada
mapa leva para abrir, quanto tempo o Google e o openrouteservice levam para calcular uma rota a pé e a distância entre
a coordenada do acervo e a que o Nominatim, o serviço de endereços do OpenStreetMap, acha pelo endereço.

Todo número daqui saiu do [`codigo/analise/analisar.mts`](codigo/analise/analisar.mts), que lê os registros e gera as
tabelas de [`resultados/`](resultados/), sem número digitado à mão. A seção 10 diz como repetir tudo.

| Pasta | O que tem |
|---|---|
| [`amostra/`](amostra/) | o script que sorteia as 30 obras e os 10 pares de rotas, e o resultado em `amostra.json` |
| [`codigo/`](codigo/) | um projeto por serviço (`google`, `leaflet-osm`, `openrouteservice` e `nominatim`) e o script da análise |
| [`dados/`](dados/) | os registros das medições, com o nome do projeto na frente do nome do arquivo |
| [`resultados/`](resultados/) | as tabelas geradas pela análise (`tabelas.md`) e todos os números (`resumo.json`) |

## 1. Resumo

- **Os dois mapas funcionam na versão web do site?** Sim. O Google Maps e o Leaflet funcionaram num projeto de teste
  com as mesmas versões do site, mostrando as 30 obras e respondendo ao clique.
- **Quanto tempo o mapa leva para abrir?** No computador, o mapa do Leaflet terminou de carregar em cerca de 0,3 s
  (mediana), e o do Google, em cerca de 0,8 s. No celular, os tempos foram de 1,1 a 1,7 s no Leaflet e de 1,8 a 3,8 s
  no Google. Os dois mapas avisam o fim do carregamento de jeitos diferentes, então esses números mostram a ordem de
  grandeza e não dizem qual mapa é melhor.
- **Quanto tempo leva para calcular uma rota a pé?** O Google respondeu em cerca de 0,16 s (mediana), e o
  openrouteservice, um serviço gratuito de rotas, em cerca de 0,69 s. Os 100 pedidos deram certo. A chave do Google
  usada é só para teste e pode ter um desempenho diferente de uma chave paga.
- **As coordenadas do acervo batem com as que um serviço de endereços acha?** O Nominatim achou 26 das 30 obras.
  Metade delas ficou a até 71 m da coordenada do acervo, mas cinco ficaram a mais de 300 m, e uma a 37 km. A diferença
  não diz quem errou, porque as coordenadas do acervo não foram conferidas no local.

Os resultados valem para aquele dia, aquela rede, aqueles aparelhos e aquelas 30 obras.

## 2. O que medi e o que ficou de fora

| Teste | Serviço |
|---|---|
| Funciona com React Native Web | Google Maps e Leaflet, um por vez |
| A. Abrir o mapa, no computador e no celular | Google Maps e Leaflet com os blocos do OpenStreetMap (OSM) |
| B. Calcular a rota a pé | Google Routes API e openrouteservice (ORS) |
| C. Diferença das coordenadas | Só o Nominatim |

Ficaram de fora, de propósito:

- **Mapbox.** A seção 1.5(iv) dos termos dela proíbe usar os serviços para comparar com serviços concorrentes, e a
  cópia que eu li não traz exceção para pesquisa. Por isso, eu não instalei nada da Mapbox, não criei conta e não
  medi nada.
- **Coordenadas do Google.** Os termos gerais do Google proíbem extrair conteúdo para uso fora do serviço
  (3.2.3(a)) e criar conteúdo a partir dele (3.2.3(c)), e uma tabela de diferenças calculada com as coordenadas
  devolvidas parece cair nessas regras. Por isso, a diferença das coordenadas foi medida só com o Nominatim, o que
  **não permite dizer qual serviço é mais preciso**.
- **Obras do campus Mackenzie.** A medição com o GPS de um celular dependia de uma visita ao campus, que não
  aconteceu.
- **Leaflet dentro do aplicativo e iPhone.** Os testes cobrem a web, no computador e no navegador de um Android.
- **Qualidade das rotas.** A medição B mede só o tempo de resposta, e não se o caminho é bom, as rotas com várias
  paradas, a ordem automática nem a acessibilidade.

## 3. Regras conferidas antes de medir

Se uma regra proibisse ou parecesse proibir um teste, ele não era feito, e o motivo ficava registrado.

| Regra | O que importa aqui |
|---|---|
| [Termos gerais do Google](https://cloud.google.com/maps-platform/terms) | 3.2.4: um teste divulgado precisa trazer tudo o que for necessário para repeti-lo. 3.2.3: não extrair nem guardar conteúdo, e não usar o Google com outro mapa no mesmo aplicativo |
| [Termos específicos do Google](https://cloud.google.com/maps-platform/terms/maps-service-terms), modificados em 24/11/2026 | Routes API: pode ser usada sem mapa, não pode com um mapa que não seja do Google, e só latitude e longitude podem ser guardadas, por até 30 dias. A resposta das rotas não foi guardada |
| [Termos da Demo Key](https://cloud.google.com/terms/maps-platform/demo-project-terms), modificados em 13/09/2026 | Só para avaliação e teste, sem uso em produção. Não proíbem medir nem publicar tempos |
| [Política dos blocos do OSM](https://operations.osmfoundation.org/policies/tiles/) | Usar `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, mandar um `Referer` válido, nunca mandar `no-cache` por padrão, crédito visível no mapa. Proíbe baixar blocos em massa e robôs que movem o mapa. Não fala de medir nem de publicar tempos |
| [Política do Nominatim](https://operations.osmfoundation.org/policies/nominatim/) | No máximo 1 pedido por segundo, identificação própria, resultados guardados em cache, crédito visível, uma máquina e um pedido por vez. Tarefas únicas e pequenas "podem ser aceitas". Proíbe sugestões enquanto a pessoa digita |
| [Direitos autorais do OSM](https://www.openstreetmap.org/copyright) | Crédito ao OSM, aviso de que os dados estão sob a ODbL (a licença da base de dados) e, se os dados forem alterados ou usados como base, distribuir o resultado com a mesma licença |
| [Termos do ORS](https://account.heigit.org/info/tos) e [planos](https://account.heigit.org/info/plans) | Uma conta por pessoa, sem sobrecarregar o serviço nem passar dos limites. Plano Standard a 0 €, com 2.000 rotas por dia e 40 por minuto. Crédito "© openrouteservice by HeiGIT \| Data from OpenStreetMap" e resultados sob CC BY-SA 4.0. Não falam de medir nem de publicar tempos |
| [Perguntas frequentes do ORS](https://giscience.github.io/openrouteservice/frequently-asked-questions) | A chave não pode ir para o código do navegador. O código 403 indica o limite do dia, e o 429, o limite por minuto |

> Antes de usar o Nominatim, leia a política de uso: <https://operations.osmfoundation.org/policies/nominatim/>.

A política do Nominatim também diz que o uso só é permitido quando quem desenvolve toma uma decisão deliberada e
informada de usar o serviço e responde pelo cumprimento da política. Eu escolhi o Nominatim para um uso único, de
no máximo 30 obras, e o programa segue as regras da tabela acima.

## 4. Amostra

A amostra é montada pelo [`amostra/montar_amostra.cjs`](amostra/montar_amostra.cjs), que roda o próprio
`assets/data/heritages.ts` do site, no commit `2c30e6903f22c6fd18cb089c92792f1b8ef165b5`, sem alterar nada. Eu rodei
duas vezes, e os dois resultados saíram iguais (só o campo `gerado_em` muda). O resultado completo, com os IDs que
saíram em cada filtro, está em [`amostra/amostra.json`](amostra/amostra.json).

| Filtro, na ordem | Antes | Saíram | Ficaram |
|---|---:|---:|---:|
| `Status` igual a "Permanece em espaço público" | 504 | 52 | 452 |
| Sem `Removal` nem `Relocation` marcados | 452 | 0 | 452 |
| Coordenada válida na leitura rigorosa (os mesmos critérios da [contagem das obras](../contagem_das_obras/)) | 452 | 2 | 450 |
| Com endereço | 450 | 0 | 450 |
| Endereço que não é de depósito | 450 | 1 (ID 254) | 449 |
| Endereço sem palavras de moradia (casa, residência, apartamento, condomínio) | 449 | 0 | 449 |
| Mesma coordenada de outra obra: fica só a de menor ID | 449 | 91 | 358 |

Depois dos filtros, o bairro com mais obras é o **Centro, com 102** (Glória vem em seguida, com 25). O sorteio usa o
gerador mulberry32 com **semente 42**, embaralha a lista do Centro em ordem de ID (Fisher-Yates) e fica com as 30
primeiras:

11, 12, 13, 15, 21, 25, 37, 42, 46, 52, 55, 57, 69, 72, 75, 86, 88, 89, 100, 104, 107, 112, 116, 397, 459, 460, 465,
467, 473, 494.

O filtro de moradia procura palavras no endereço, então ele não acha uma casa descrita de outro jeito. Eu li os
endereços das 30 sorteadas, e nenhum indica moradia.

**Pares da medição B:** todos os pares da amostra com 300 m a 2 km em linha reta (fórmula de haversine, raio médio da
Terra de 6.371.008,8 m), com o menor ID como origem e em ordem de ID. São 364 pares possíveis, e o sorteio com a mesma
semente escolheu 10:

| Código | Origem | Destino | Linha reta |
|---|---:|---:|---:|
| P01 | 459 | 473 | 1.467 m |
| P02 | 89 | 116 | 838 m |
| P03 | 11 | 21 | 948 m |
| P04 | 104 | 116 | 683 m |
| P05 | 25 | 57 | 1.769 m |
| P06 | 13 | 104 | 908 m |
| P07 | 89 | 460 | 1.879 m |
| P08 | 37 | 107 | 317 m |
| P09 | 100 | 465 | 746 m |
| P10 | 72 | 107 | 569 m |

## 5. Funciona com React Native Web?

O React Native Web é o que faz o mesmo código do aplicativo virar um site. Para cada mapa, eu montei um projeto Expo
mínimo, com uma única página e as mesmas versões do site (Expo 57.0.14, Expo Router 57.0.14, React e React DOM 19.2.3,
React Native 0.86.2 e React Native Web 0.21.2), e gerei a versão web com `output: static`, que monta as páginas com o
Node durante a geração, como o site faz. Cada projeto fica numa pasta própria, sem links entre eles e sem mapas de
empresas diferentes na mesma tela.

- **Google:** a `@googlemaps/react-wrapper` 1.2.0, a biblioteca atual do site, com os mesmos `AdvancedMarkerElement`
  do `Map.web.tsx`. Eles exigem um Map ID, e o site usa um privado, então eu usei o `DEMO_MAP_ID`, que aparece no
  exemplo oficial da Demo Key. A chave entra por uma variável `EXPO_PUBLIC_`. Cada marcador recebe um `title` com o
  nome da obra, que o site não usa, para dar para achar e clicar num marcador.
- **Leaflet:** versão 1.9.4, sem a `react-leaflet`. O Leaflet é carregado só no navegador, depois que a página abre,
  porque ele mexe na página assim que é carregado e quebraria a geração estática. O CSS e o ícone dos marcadores vêm
  do próprio pacote, servidos localmente, e cada marcador tem `title` e `alt` com o nome da obra.

Para o teste de compatibilidade, eu abri a página de cada mapa uma vez, com `aparelho=teste`, sem mexer no mapa, e
cliquei num marcador. Esse registro fica fora das medições.

| Etapa | Leaflet 1.9.4 com blocos do OSM | Google Maps com `@googlemaps/react-wrapper` 1.2.0 |
|---|---|---|
| Instala com as versões do site | Sim | Sim |
| Gera a versão web com `output: static` | Sim, com o Leaflet carregado só no navegador, num arquivo separado | Sim |
| Abre e mostra o mapa | Sim, no computador e no celular | Sim, com a Maps Demo Key e o `DEMO_MAP_ID`, no computador e no celular |
| Mostra os 30 marcadores e eles respondem ao clique | Sim | Sim, com o `AdvancedMarkerElement`, como no site |

No zoom do site (12), os marcadores do Centro ficam uns em cima dos outros, então um clique pode pegar o marcador
vizinho: nos dois testes, eu cliquei no da obra 12 e a página mostrou a 88, que estava por cima. A instalação dos dois
projetos também avisou de 6 vulnerabilidades em pacotes (3 moderadas e 3 altas), que eu não analisei.

O teste mostra que cada biblioteca funciona com essas versões num projeto pequeno, mas **isso não garante que ela
funcione no site inteiro**, que tem outras bibliotecas, outras páginas e o aplicativo no celular.

## 6. Medição A: abrir o mapa

**O que é medido:** o tempo, em milissegundos, entre o começo da navegação da aba (o zero do relógio do navegador,
`performance.timeOrigin`) e o primeiro aviso de que os blocos visíveis terminaram de carregar: `tilesloaded` no Google
e o `load` da camada de blocos no Leaflet. **Os dois avisos podem não marcar o mesmo momento**, e o tempo inclui
baixar o JavaScript da página e a biblioteca do mapa. O mapa abre no centro e no zoom do site atual (-22.910972,
-43.17156, zoom 12), com os 30 marcadores da amostra.

**Como a página grava:** cada projeto tem um servidor local pequeno, que entrega a página e recebe o resultado. Ao
terminar, a página manda o tempo para o servidor, que acrescenta uma linha em JSON Lines (um JSON por linha) em
`dados/abertura_mapa.jsonl`, e mostra na tela "registrado", então ninguém precisa copiar números. Cada linha tem o
serviço, o aparelho, o número da abertura, se é a inicial, a data e a hora, o tempo, o resultado (válida, falha ou
descartada) e o motivo, quantos blocos deram erro, se a aba ficou em segundo plano, o tamanho da área do mapa e da
janela, a densidade de pixels, o navegador (User-Agent) e o tipo de conexão, quando o navegador informa. A página de
início de cada servidor tem a lista de aberturas, na ordem, e um botão para a próxima, que abre uma nova aba e só
libera 30 segundos depois do último registro.

**Computador:** o mesmo computador, o mesmo Chrome com o perfil de sempre e a mesma rede Wi-Fi, sem downloads ou
chamadas de vídeo durante o teste. A área do mapa tem tamanho fixo de 1280 × 720 pixels na página, no lugar de uma
janela desse tamanho, porque redimensionar a janela à mão não dá o mesmo tamanho sempre. A ordem foi **Google** (1
inicial e 5 normais), **Leaflet** (1 inicial e 5 normais), **Leaflet** (5 normais) e **Google** (5 normais), ou seja,
11 aberturas por serviço e 22 no total, com só um servidor ligado por vez. Eu abria cada aba pelo botão, **sem
recarregar, sem limpar o cache e sem robô**, esperava aparecer "registrado" e fechava a aba.

**Celular:** um Android, no Chrome, na mesma rede Wi-Fi, com 1 abertura inicial e 5 normais por serviço, na ordem
Google e depois Leaflet. A área do mapa tem a largura da tela e 720 pixels de altura, porque 1280 pixels não cabem na
tela do celular. Para o celular abrir a página, o servidor aceita conexões só no endereço do computador no Wi-Fi de
casa, informado no comando, e só enquanto está ligado. No Android, a mensagem "registrado" às vezes não aparecia,
embora a abertura tivesse sido gravada, então eu fechava a aba uns 10 s depois de o mapa aparecer e conferia na
página de início se o número de aberturas tinha subido.

**Falhas e descartes:** conta como falha um erro do serviço ou da chave, algum bloco com erro (`tileerror` no
Leaflet, porque o `load` pode acontecer mesmo assim) ou nenhum aviso em 30 segundos, e a falha fica fora da mediana.
A abertura é descartada se a aba foi para segundo plano antes do fim (a página percebe sozinha) ou se outro programa
usou a rede, e o descarte fica registrado com o motivo, sai do resumo e **não é repetido**. A abertura inicial aparece
à parte e não entra no resumo das normais.

**Cuidados com o OSM:** o crédito "© OpenStreetMap contributors", com link para a página de direitos autorais, fica
visível no canto do mapa. O navegador manda o `Referer` normalmente (o endereço da página local), sem nenhum
`no-cache`, nenhuma recarga forçada e nenhum robô movendo o mapa.

### Resultado

Tempos em milissegundos.

| Mapa | Aparelho | Normais válidas | Falhas | Descartes | Inicial | Mín. | 1º quartil | Mediana | 3º quartil | Máx. |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Google | computador | 10 | 0 | 0 | 897,2 | 703,8 | 731,9 | 812,1 | 846,8 | 887,5 |
| Leaflet com OSM | computador | 10 | 0 | 0 | 537,0 | 160,1 | 261,6 | 278,8 | 289,4 | 399,7 |
| Google | celular | 5 | 0 | 0 | 2.706,4 | 1.807,3 | 1.838,8 | 2.176,8 | 3.688,2 | 3.751,9 |
| Leaflet com OSM | celular | 5 | 0 | 0 | 2.184,3 | 1.099,7 | 1.252,6 | 1.272,1 | 1.515,9 | 1.716,5 |

Nenhuma abertura falhou, nenhuma foi descartada e nenhum bloco do OSM deu erro. Nos dois aparelhos, as aberturas
iniciais foram mais lentas que as normais, o que combina com o cache do navegador, que guarda os arquivos já baixados.
No celular, as duas primeiras aberturas normais do Google (3.751,9 e 3.688,2 ms) foram as mais lentas, e as três
seguintes ficaram entre 1.807,3 e 2.176,8 ms. Com 5 aberturas por mapa, isso não basta para saber se o tempo se
estabiliza.

## 7. Medição B: calcular a rota a pé

- **O que é medido:** o tempo, em milissegundos, entre o envio do pedido e o fim do recebimento da resposta, sem
  desenhar nada. Cada pedido abre uma conexão nova, então o tempo inclui a conexão segura (TLS).
- **Pares:** os 10 da seção 4, a pé e com dois pontos.
- **Google:** `computeRoutes` da Routes API com `travelMode: WALK` e o cabeçalho que escolhe os campos pedindo só o
  traçado (`routes.polyline.encodedPolyline`). **A resposta fica só na memória:** o programa confere se veio uma rota
  e descarta o resto, sem guardar traçado, distância, duração nem coordenadas.
- **ORS:** perfil `foot-walking` em `https://api.heigit.org/openrouteservice/v2/directions/foot-walking`, com a chave
  no cabeçalho `Authorization` e `instructions: false` no corpo, pedindo só a rota, sem as instruções de cada trecho
  (a opção mais próxima do pedido do Google, já que o ORS não deixa escolher os campos). O endereço saiu do
  [aviso de 28/04/2026](https://ask.openrouteservice.org/t/deprecating-api-openrouteservice-org-in-favour-of-api-heigit-org/7912)
  e do [aviso de remoção do endereço antigo](https://ask.openrouteservice.org/t/url-api-openrouteservice-org-removed/8189).
  A resposta também é descartada.
- **Teste inicial:** um pedido por serviço com o par P01, fora do resultado.
- **Repetições:** 5 rodadas com os 10 pares, 50 pedidos por serviço mais o inicial, com pelo menos 5 segundos entre
  pedidos (no máximo 12 por minuto, abaixo dos 40 do ORS). A ordem dos serviços troca a cada rodada: Google e ORS nas
  rodadas ímpares, ORS e Google nas pares.
- **O que fica gravado:** a data e a hora, o serviço, o par, a rodada, o tempo, o código HTTP, o tamanho da resposta
  em bytes e se deu certo.
- **Falha e parada:** erro do serviço, resposta sem rota ou espera acima de 30 segundos contam como falha e ficam fora
  da mediana. Se um serviço responde 403, 429 ou avisa de limite, o programa para naquele serviço e não tenta de novo.

### Resultado

Tempos em milissegundos.

| Serviço | Teste inicial (P01) | Pedidos | Sucessos | Falhas | Mín. | 1º quartil | Mediana | 3º quartil | Máx. | Mediana do tamanho da resposta |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Google Routes (Demo Key) | sucesso, HTTP 200, 266,7 ms | 50 | 50 | 0 | 135,1 | 146,6 | 155,2 | 172,1 | 563,0 | 206,5 bytes |
| openrouteservice | sucesso, HTTP 200, 719,9 ms | 50 | 50 | 0 | 676,7 | 686,3 | 692,7 | 704,1 | 774,8 | 998,5 bytes |

Os dois serviços devolveram uma rota em todos os pedidos, e nenhum avisou de limite. O maior tempo do Google (563,0 ms,
par P04 na rodada 3) ficou bem acima dos outros, e o do ORS foi o P01 na rodada 5 (774,8 ms). As respostas têm
tamanhos diferentes porque o Google devolveu só o traçado, pedido pelo cabeçalho que escolhe os campos, e o ORS devolve
a rota inteira, sem deixar escolher os campos.

## 8. Medição C: diferença das coordenadas, só com o Nominatim

- **O que é medido:** a distância em linha reta (haversine, o mesmo raio da seção 4) entre a coordenada do acervo e a
  do primeiro resultado do Nominatim. O resultado se chama **diferença**, e não erro, porque as coordenadas do acervo
  não foram conferidas no local.
- **Pedido:** sempre no mesmo formato, `endereço, bairro, Rio de Janeiro, RJ, Brasil`, com `format=jsonv2`, `limit=1`
  e `countrycodes=br`. O endereço vai como está nos dados, sem correção depois de ver o resultado.
- **Quantidade:** as 30 obras geram **25 pedidos diferentes**, porque algumas têm o mesmo endereço (quatro no Passeio
  Público, por exemplo). Cada pedido é feito uma vez só, e as obras com o mesmo endereço usam a mesma resposta, do
  cache. O programa se recusa a mandar um pedido que já está no cache, inclusive se for rodado de novo.
- **Condições:** uma máquina, um pedido por vez e **3 segundos entre os pedidos**. A identificação é verdadeira e
  genérica, sem nome, e-mail ou dado pessoal: `artepublica-medicoes/1.0 (teste academico unico de geocodificacao)`. Se
  o serviço bloquear ou responder com limite, o programa para.
- **O que fica gravado:** por obra, se houve resultado, a diferença em metros e os campos `category` (na tabela,
  `categoria`) e `type`, que ajudam a ver o que foi encontrado (uma rua, uma praça, um prédio). **As coordenadas
  devolvidas ficam só no cache local e não estão no repositório.** A lista dos pedidos, com a hora e o código HTTP de
  cada um, está em `dados/nominatim_pedidos_nominatim.jsonl`.
- **Sem resultado:** contado à parte, sem virar zero e sem trocar de obra.

### Resultado

Diferenças em metros.

| Obras | Com resultado | Sem resultado | Mín. | 1º quartil | Mediana | 3º quartil | Máx. |
|---:|---:|---|---:|---:|---:|---:|---:|
| 30 | 26 | 4 (IDs 11, 12, 37 e 460) | 16,4 | 49,8 | 71,0 | 132,3 | 37.327,2 |

Cinco obras ficaram a mais de 300 m:

| ID | Diferença | O que o Nominatim achou (categoria/tipo) |
|---:|---:|---|
| 13 | 347,7 m | rua (highway/primary) |
| 104 | 478,9 m | rua (highway/tertiary) |
| 467 | 857,9 m | rua (highway/residential) |
| 494 | 1.153,0 m | rua (highway/primary) |
| 473 | 37.327,2 m | praça (place/square) |

A obra 473 mostra o limite do método: o Nominatim achou uma praça a 37 km, ou seja, outro lugar. Nas outras quatro,
ele achou uma rua, e não a obra. Entre os 26 resultados, os tipos mais comuns foram parque (leisure/park, 7), avenida
(highway/primary, 6) e praça (place/square, 4). A tabela por obra está em
[`dados/nominatim_diferencas_nominatim.csv`](dados/nominatim_diferencas_nominatim.csv).

## 9. Condições, problemas e limites

| Item | Computador | Celular |
|---|---|---|
| Aparelho | Intel Core i5-7400, 8 GB de memória, Windows 10 Home 10.0.19045 | Android 10 (o navegador não informa o modelo) |
| Navegador | Chrome 158, janela de 1920 × 1080 em tela cheia | Chrome 158, janela de 411 × 772, densidade de pixels 1,75 |
| Área do mapa | 1280 × 720 | 395 × 720 |
| Rede | Wi-Fi de casa (placa Intel AX210, ligação de 432 Mbps). A VPN Radmin e as redes virtuais do VirtualBox e do Hyper-V também estavam ligadas | O mesmo Wi-Fi |
| Medição A, horário de Brasília | Google de 16:26 a 16:42 (6 aberturas, pausa e mais 5), Leaflet de 16:32 a 16:37 | Google de 16:58 a 17:09, Leaflet de 17:30 a 17:33 |
| Medição B | De 16:44 a 16:53, no computador, pelo Node 24.15.0 | |
| Medição C | De 16:43 a 16:44, no computador, pelo Node 24.15.0 | |

Os registros também trazem "4g" como tipo de conexão. Esse campo é uma estimativa da velocidade feita pelo navegador,
e não o tipo de rede, já que os dois aparelhos estavam no Wi-Fi. As versões dos pacotes estão no `package-lock.json`
do `google` e do `leaflet-osm`, em `codigo/`.

- **Um mapa do Google com erro de chave pode ser gravado como válido.** No teste de compatibilidade, uma versão web do
  Google gerada antes de a chave estar no `.env` saiu sem ela, porque a montagem reaproveitou um resultado anterior, e
  o mapa abriu com erro. Mesmo assim, o mapa disparou o `tilesloaded`, e o aviso de falha de chave do Google
  (`gm_authFailure`) não apareceu. As 34 aberturas medidas (22 no computador e 12 no celular) vieram depois de eu
  gerar a versão do Google de novo com `--clear`, mas o programa sozinho não perceberia esse erro.
- **Uma aba no celular** ficou presa em "carregando o mapa..." sem gravar nada, foi fechada e não entrou na contagem,
  que é feita só pelo servidor. Como a página grava uma falha sozinha depois de 30 s quando roda, essa aba
  provavelmente não chegou a rodar o código, mas eu não consegui confirmar.
- **Os tempos de abrir o mapa não são equivalentes entre os mapas.** O `tilesloaded` do Google e o `load` do Leaflet
  podem não marcar o mesmo momento, e os dois incluem baixar código de tamanhos diferentes. Por isso, eu não escolho
  um mapa mais rápido.
- **Cache.** Os mapas foram abertos com o cache normal do navegador, como uma pessoa que volta ao site. O teste de
  compatibilidade foi aberto antes da medição no computador, então a abertura inicial não é a de quem nunca visitou o
  site.
- **Ordem no celular.** No celular, o Google foi todo antes do Leaflet, sem alternar, com uns 20 minutos entre os dois.
  Uma mudança na rede nesse intervalo afetaria só um deles.
- **Demo Key.** O Google foi medido com a chave de teste, que pode ter um desempenho diferente de uma chave de
  produção.
- **Respostas de rota diferentes.** O Google devolveu só o traçado (mediana de 206,5 bytes), e o ORS, a rota inteira
  (mediana de 998,5 bytes). O tempo também inclui abrir uma conexão segura nova em cada pedido.
- **Um dia, uma rede, dois aparelhos.** Tudo foi medido num dia só, no Wi-Fi de casa, com 5 ou 10 repetições por caso.
  Os números não valem para outros dias, redes ou aparelhos.
- **Só o Centro.** As 30 obras foram sorteadas do Centro, o bairro com mais obras, e não representam o acervo inteiro.
- **Diferença não é erro.** A diferença das coordenadas mistura o endereço escrito, a coordenada do acervo e os dados
  do OpenStreetMap, e o Nominatim às vezes acha a rua ou outro lugar, e não a obra.

## 10. Como repetir

Eu usei o Windows 10 com o Git Bash, o Node 24.15.0 e o npm 11.12.1. O código precisa ficar numa pasta de trabalho
fora de pastas sincronizadas com a nuvem (como o OneDrive), para elas não copiarem as chaves nem os milhares de
arquivos do `node_modules`.

**Preparar.** Copie cada pasta de `codigo/` e a pasta `amostra/` para a pasta de trabalho e instale os pacotes com as
versões travadas no `package-lock.json`:

```bash
TRABALHO="/c/caminho/da/pasta/de/trabalho"
for projeto in leaflet-osm google; do (cd "$TRABALHO/$projeto" && npm ci); done
(cd "$TRABALHO/amostra" && npm ci)
```

Os projetos `leaflet-osm` e `google` são projetos Expo mínimos, e os outros dois não têm dependências, não precisam de
`npm ci` e rodam direto no Node, que tira os tipos do TypeScript sozinho. Só o `google` e o `openrouteservice` usam
chave, num arquivo `.env` dentro do projeto, copiado do `.env.example`: a Maps Demo Key do Google em `google/.env`
(`EXPO_PUBLIC_GOOGLE_MAPS_KEY`) e a chave do openrouteservice em `openrouteservice/.env` (`ORS_API_KEY`). A chave do
Google vai para dentro da página gerada, então a pasta `google/web-build/` não pode ser copiada nem publicada.

**Amostra.** O site precisa estar no commit `2c30e6903f22c6fd18cb089c92792f1b8ef165b5`. O script só lê
`assets/data/heritages.ts` e confere com o git que o site continua sem mudanças antes e depois. Com a semente 42, a
amostra e os pares saem iguais ao `amostra/amostra.json` desta pasta. Depois, copie o `amostra.json` para os quatro
projetos.

```bash
cd "$TRABALHO/amostra"
node montar_amostra.cjs "/c/caminho/do/artepublica-rotas" amostra.json
```

**Teste com React Native Web e medição A.** Para cada mapa, um de cada vez:

```bash
cd "$TRABALHO/leaflet-osm"            # ou google
npx expo export -p web --output-dir web-build --clear
node servidor.mjs                     # só este computador acessa
```

O `--clear` faz o Expo montar a página do zero. No Google, ele é necessário depois de colocar ou trocar a chave no
`.env`, porque sem ele a montagem anterior, sem a chave, pode ser reaproveitada. O servidor mostra o endereço da página
de início (`http://127.0.0.1:8102/inicio` no Leaflet e `http://127.0.0.1:8101/inicio` no Google). Para o teste de
compatibilidade, abra `http://127.0.0.1:<porta>/?aparelho=teste` e clique num marcador: a obra clicada aparece no
topo, e esse registro fica fora da análise.

Para a medição, abra a página de início no Chrome, escolha o aparelho e clique em "Abrir a próxima". Cada clique abre
uma aba nova, a página grava o tempo sozinha em `dados/abertura_mapa.jsonl` e mostra "registrado". Feche a aba, espere
o botão liberar (30 s) e siga. A ordem no computador é Google (6 aberturas, e a página de início pausa sozinha),
Leaflet (11) e Google de novo (5). No celular, são 6 aberturas de cada um, e o servidor precisa ser ligado com
`node servidor.mjs --rede 192.168.x.y`, com o endereço do computador no Wi-Fi de casa, e não o de uma VPN ou de uma
rede virtual. No celular, abra `http://192.168.x.y:<porta>/inicio`. Não recarregue a página do mapa, não limpe o cache
e não mexa no mapa durante a abertura.

**Medição B.** Primeiro o teste inicial de cada serviço, depois cinco rodadas, trocando a ordem dos serviços a cada
uma:

```bash
cd "$TRABALHO/google" && node medir_rotas.mts --inicial
cd "$TRABALHO/openrouteservice" && node medir_rotas.mts --inicial
cd "$TRABALHO/google" && node medir_rotas.mts --rodada 1
cd "$TRABALHO/openrouteservice" && node medir_rotas.mts --rodada 1
cd "$TRABALHO/openrouteservice" && node medir_rotas.mts --rodada 2
cd "$TRABALHO/google" && node medir_rotas.mts --rodada 2
# e assim por diante até a rodada 5
```

Cada programa espera 5 s entre os pedidos e grava em `dados/rotas.jsonl` só o tempo, o código HTTP, o tamanho da
resposta e se veio uma rota. Se o serviço responder 403 ou 429, o programa cria `dados/parou.txt` e se recusa a rodar
de novo.

**Medição C.** Antes de usar o Nominatim, leia a política de uso:
<https://operations.osmfoundation.org/policies/nominatim/>.

```bash
cd "$TRABALHO/nominatim" && node medir_diferencas.ts
```

O programa faz um pedido para cada endereço diferente da amostra (25 para as 30 obras), com 3 s entre eles, e guarda
as respostas em `cache/`, que não deve ir para o repositório porque tem as coordenadas devolvidas. Se ele for rodado de
novo, usa o cache e não repete nenhum pedido. O resultado por obra vai para `dados/diferencas_nominatim.csv`.

**Análise.**

```bash
node "$TRABALHO/analise/analisar.mts" "$TRABALHO" "$TRABALHO/analise/saida"
```

O comando gera `resumo.json` e `tabelas.md`, com os quartis por interpolação linear entre as posições (o método padrão
do R e do NumPy). Ele lê os registros dentro da pasta de cada projeto (`<projeto>/dados/`). Nesta pasta, os registros
estão juntos em `dados/`, com o nome do projeto na frente: `google_abertura_mapa.jsonl` é o
`google/dados/abertura_mapa.jsonl`, e assim por diante. **O registro dos pedidos de rota ao Google
(`google/dados/rotas.jsonl`) não está no repositório**, por cautela com os termos do Google sobre guardar o que o
serviço devolve, então a linha do Google na medição B não pode ser recalculada só com esta pasta, e o resultado dela
está em `resultados/`.

## 11. Créditos

- Blocos do mapa e dados do Nominatim: © OpenStreetMap contributors, licença ODbL
  (<https://www.openstreetmap.org/copyright>). A tabela de diferenças usa os dados do OpenStreetMap como base e
  segue a mesma licença.
- openrouteservice: "© openrouteservice by HeiGIT | Data from OpenStreetMap". Os resultados usam a licença CC BY-SA
  4.0.
- Google Maps: o crédito que o próprio mapa mostra não pode ser escondido nem alterado. Se uma rota a pé do Google for
  mostrada, ela precisa vir com o aviso de que podem faltar calçadas ou caminhos para pedestres. As medições não
  mostram nenhuma rota.
