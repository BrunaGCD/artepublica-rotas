# Teste da chave de demonstração nas rotas do Google

Antes de escrever o backend, eu testei se a chave de demonstração do Google (a Maps Demo Key, que serve só para
avaliação e teste) atende aos pedidos de que os roteiros precisam na Routes API (`computeRoutes`). Os pedidos saíram
do servidor, pelo Node.js 24.15.0, fora do navegador, e foram 25 no total, em três testes: o básico (4 pedidos), o
dos modos de viagem (5 pedidos) e o da volta (16 pedidos).

**As respostas do Google não estão nesta pasta.** Os termos do Google Maps Platform não permitem guardar o conteúdo
que os serviços devolvem, como o traçado, a distância, o tempo e a ordem, fora das exceções que eles listam
([Terms of Service](https://cloud.google.com/maps-platform/terms), seção 3.2.3(b), e
[Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms), seção 20.3). Por isso,
aqui ficam só os scripts, as obras escolhidas e os resultados que eu publiquei no relatório da pesquisa.

| Arquivo | O que faz |
|---|---|
| [`escolher_obras.cjs`](escolher_obras.cjs) | escolhe as 4 obras do teste a partir dos dados do site, sem pedir nada à internet |
| [`obras_escolhidas.json`](obras_escolhidas.json) | as 4 obras, com as coordenadas do acervo e as distâncias em linha reta entre elas |
| [`testar_rotas.mjs`](testar_rotas.mjs) | teste básico: a pé e de carro, com e sem paradas e reordenação |
| [`testar_modos.mjs`](testar_modos.mjs) | teste dos modos: bicicleta, carro e a pé, todos com reordenação |
| [`testar_volta.mjs`](testar_volta.mjs) | teste da volta: pede as voltas e os pares e depois compara a volta cortada com o melhor par |

## 1. Respostas

| Pergunta | Resposta |
|---|---|
| A Routes API aceita a chave de demonstração pelo servidor? | **sim**: os 25 pedidos voltaram com HTTP 200 e sem erro. O pedido sai sem `Referer`, como servidor |
| Aceita a pé (`WALK`), de bicicleta (`BICYCLE`) e de carro (`DRIVE`), com paradas no meio (`intermediates`)? | **sim**, nos três modos |
| Aceita a reordenação (`optimizeWaypointOrder: true`) e devolve a ordem nova? | **sim**, nos três modos |
| A resposta traz a distância, a duração e o traçado? | **sim** |
| A ordem devolvida é a mesma nos três modos? | **não**: com as mesmas obras, o carro trocou a ordem das paradas, e a pé e de bicicleta mantiveram a ordem enviada |
| Aceita uma volta, com o início igual ao destino, e devolve cada trecho (`legs`)? | **sim**, a pé, com a duração e a distância de cada trecho |
| As mesmas perguntas pelo navegador | **não testado** |

O teste **não** mostra o limite diário da chave de demonstração (a página dela não dá o número), se o Google vai manter
esse acesso (os termos dela dizem que ele pode mudar ou acabar sem aviso) nem o comportamento com muitas paradas, já
que os pedidos tiveram no máximo 3 paradas no meio.

## 2. As obras usadas

O [`escolher_obras.cjs`](escolher_obras.cjs) lê os dados do site sem mudar nada e fica só com as obras que têm o
`Status` exatamente "Permanece em espaço público", sem `Removal` nem `Relocation`, com endereço sem "depósito",
com coordenada que vira número inteira (`Number`) e dentro da caixa do Rio da
[contagem das obras](../contagem_das_obras/), sem espaço sobrando e com ponto só dela. Das 321 que passaram, o
script pegou o primeiro grupo de 4 (pela ordem do ID) com distância em linha reta entre 300 m e 2 km entre todos os
pares.

| ID | Obra | Bairro | Latitude | Longitude |
|---|---|---|---|---|
| 1 | Coronel Assunção | Gamboa | -22.895707 | -43.1912978 |
| 2 | Fonte da Criança | Santo Cristo | -22.899398 | -43.201561 |
| 3 | Nossa Senhora da Imaculada Conceição | Saúde | -22.898852 | -43.183123 |
| 9 | Bernardo Pereira de Vasconcelos | Centro | -22.90198 | -43.184362 |

A maior distância em linha reta entre duas delas é de 1.890 m (obras 2 e 3).

## 3. Os três testes

Todos os pedidos vão em `POST https://routes.googleapis.com/directions/v2:computeRoutes`, com os cabeçalhos
`Content-Type`, `X-Goog-Api-Key` (a chave, que não aparece em nenhum arquivo) e `X-Goog-FieldMask`, que escolhe os
campos da resposta.

**Básico.** A saída é na obra 2, a chegada na obra 9 e as paradas vão na ordem 3, 1, que é de propósito a ordem pior
pelas distâncias em linha reta, para ver se a reordenação muda alguma coisa. Os 4 pedidos são de carro sem paradas,
a pé sem paradas, a pé com as paradas e a pé com as paradas e a reordenação, e pedem
`routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline` (mais
`routes.optimizedIntermediateWaypointIndex` no pedido com reordenação). Com a reordenação ligada, o Google trocou a
ordem e a caminhada caiu de 4.824 m (4.088 s) para 3.261 m (2.832 s).

**Modos.** Todos os pedidos têm reordenação, em dois pares de início e fim, com as paradas do meio mandadas na ordem
pior pelas distâncias em linha reta: no par A, saída na obra 2, chegada na 9 e paradas 3, 1; no par B, saída na obra
1, chegada na 2 e paradas 9, 3 (em linha reta, 1-9-3-2 dá 3.256 m e 1-3-9-2 dá 3.062 m). Os 5 pedidos são de
bicicleta e de carro no par A e de bicicleta, de carro e a pé no par B. No par B, o carro trocou a ordem das paradas,
e a pé e de bicicleta mantiveram a ordem enviada, então a ordem pode mudar de um modo para outro com as mesmas obras.

**Volta.** O Google só reordena as paradas do meio, entre um início e um destino fixos, então eu testei uma volta, com
o início igual ao destino e todas as outras obras no meio, a pé e com reordenação. Depois, o script corta a volta no
trecho mais demorado e compara o roteiro que sobra com o melhor dos 12 pares possíveis de obra inicial e obra final.
Os 16 pedidos são 4 voltas, uma partindo de cada obra, e os 12 pares, e pedem só
`routes.distanceMeters,routes.duration,routes.optimizedIntermediateWaypointIndex,routes.legs.duration,routes.legs.distanceMeters`,
sem o traçado. As paradas do meio vão sempre em ordem crescente de ID, e a reordenação fica com o Google.

A ordem tirada da volta cortada levou 2.785 s, e a melhor das 12 combinações de início e fim levou 2.742 s, ou seja,
43 s (1,57%) a mais, com 1 pedido em vez de 12. A diferença veio do sentido de um trecho: entre as mesmas duas obras,
o Google deu 584 s num sentido e 634 s no outro. **Isso é um caso só, com 4 obras perto umas das outras, a pé**, então
ele sugere que a volta pode dar uma boa ordem, mas não vale para todos os roteiros: com mais obras, outro modo ou
outra região, a diferença pode ser maior ou menor. Pedidos iguais também podem variar alguns segundos.

## 4. O que a documentação diz

- A [página geral da Demo Key](https://developers.google.com/maps/demo-key) e a
  [da Demo Key na Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/demo-key) listam
  o Compute Routes entre as "Web Service APIs", descrito como "Get the ideal route between two locations". Elas não
  falam de modo a pé, paradas, reordenação, restrição por `Referer` nem uso pelo servidor, e dizem que, ao bater o
  limite diário, o uso para até o dia seguinte, sem cobrança. O teste vai além do que a página garante.
- A [referência do `computeRoutes`](https://developers.google.com/maps/documentation/routes/reference/rest/v2/TopLevel/computeRoutes)
  diz que a máscara de campos é obrigatória, aceita até 25 paradas em `intermediates` e, com `optimizeWaypointOrder`,
  recusa o pedido se alguma parada for `via` ou se `routes.optimizedIntermediateWaypointIndex` não estiver na máscara.
  O índice da ordem começa em 0 na primeira parada enviada.
- A página [Optimize the order of stops](https://developers.google.com/maps/documentation/routes/opt-way) diz que
  "Waypoint optimization optimizes for travel time but also considers other factors", não aceita parada `via` nem
  `routingPreference: TRAFFIC_AWARE_OPTIMAL` e cobra a reordenação a mais, no item "Compute Routes Pro". Ela não
  restringe o modo de viagem, e o exemplo usa só `DRIVE`.
- A página do [`RouteTravelMode`](https://developers.google.com/maps/documentation/routes/reference/rest/v2/RouteTravelMode)
  diz que `BICYCLE`, `WALK` e `TWO_WHEELER` estão em beta e pede um aviso ao usuário em toda rota a pé, de bicicleta
  ou de moto mostrada no app.
- Na [Coverage Details](https://developers.google.com/maps/coverage), a linha do Brasil marca "Biking Directions",
  "Walking Directions" e "Driving Directions / Snap to Roads" com o símbolo de "good data quality and availability".

**Guardar a ordem devolvida não está claro nos termos.** A regra geral proíbe guardar o conteúdo do Google Maps,
exceto quando os termos permitem ([Terms of Service](https://cloud.google.com/maps-platform/terms), seção 3.2.3(b)),
e a única permissão da Routes API é guardar latitude e longitude por até 30 dias
([Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms), seção 20.3, com última
modificação em 24 de novembro de 2026). Nenhum trecho fala da ordem das paradas: lida ao pé da letra, a ordem é
conteúdo devolvido pelo serviço e não estaria permitida, mas ela teria só os IDs das obras do próprio projeto. Por
isso, o backend não guarda a ordem devolvida pelo Google.

## 5. Como rodar de novo

Os scripts leem a chave de um arquivo `.env` com a linha `GOOGLE_MAPS_API_WEB=<chave>`, na hora de rodar, e conferem
que ela não está no texto antes de gravar qualquer coisa. Cada execução manda **um** pedido e conta os pedidos num
arquivo, para nunca passar do limite de cada teste. **Use uma pasta de saída fora do repositório**, porque os scripts
gravam a resposta completa do Google, que não pode ser guardada aqui.

```bash
node escolher_obras.cjs "<pasta de um clone do site, já com npm ci>" obras_escolhidas.json

# básico: carro_sem_paradas, ape_sem_paradas, ape_com_paradas ou ape_com_paradas_otimizado (limite de 20 pedidos)
node testar_rotas.mjs "<arquivo .env>" obras_escolhidas.json "<pasta de saída>" ape_com_paradas_otimizado

# modos: bicicleta_par_a_otimizado, carro_par_a_otimizado, bicicleta_par_b_otimizado,
# carro_par_b_otimizado ou ape_par_b_otimizado (limite de 12 pedidos)
node testar_modos.mjs "<arquivo .env>" obras_escolhidas.json "<pasta de saída>" "<pasta do contador>" carro_par_b_otimizado

# volta: volta_<obra de partida> ou par_<início>_<fim> (limite de 16 pedidos)
node testar_volta.mjs pedir "<arquivo .env>" obras_escolhidas.json "<pasta de saída>" "<pasta do contador>" volta_1
node testar_volta.mjs pedir "<arquivo .env>" obras_escolhidas.json "<pasta de saída>" "<pasta do contador>" par_3_2
node testar_volta.mjs analisar obras_escolhidas.json "<pasta de saída>" "<arquivo da análise>.json"
```

O `analisar` não manda nada ao Google: ele lê as respostas gravadas na pasta de saída, corta cada volta no trecho mais
demorado e compara com o par de menor duração.
