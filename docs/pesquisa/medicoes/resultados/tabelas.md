# Tabelas geradas por analisar.mts

Tempos em milissegundos e diferenças em metros. interpolação linear entre posições (R tipo 7, padrão do NumPy).

## Medição A: abrir o mapa (aberturas normais válidas)

| Serviço | Aparelho | Normais | Falhas | Descartadas | Inicial | Válidas | Mín. | 1º quartil | Mediana | 3º quartil | Máx. |
|---|---|---|---|---|---|---|---|---|---|---|---|
| google | computador | 10 | 0 | 0 | 897.2 (valida) | 10 | 703.8 | 731.9 | 812.1 | 846.8 | 887.5 |
| google | celular | 5 | 0 | 0 | 2706.4 (valida) | 5 | 1807.3 | 1838.8 | 2176.8 | 3688.2 | 3751.9 |
| leaflet-osm | computador | 10 | 0 | 0 | 537.0 (valida) | 10 | 160.1 | 261.6 | 278.8 | 289.4 | 399.7 |
| leaflet-osm | celular | 5 | 0 | 0 | 2184.3 (valida) | 5 | 1099.7 | 1252.6 | 1272.1 | 1515.9 | 1716.5 |

## Medição B: calcular a rota a pé (pedidos com sucesso)

| Serviço | Teste inicial | Pedidos | Sucessos | Falhas | Mín. | 1º quartil | Mediana | 3º quartil | Máx. | Mediana de bytes |
|---|---|---|---|---|---|---|---|---|---|---|
| google | sucesso, HTTP 200, 266.7 ms  | 50 | 50 | 0 | 135.1 | 146.6 | 155.2 | 172.1 | 563 | 206.5 |
| openrouteservice | sucesso, HTTP 200, 719.9 ms  | 50 | 50 | 0 | 676.7 | 686.3 | 692.7 | 704.1 | 774.8 | 998.5 |

## Medição C: diferença das coordenadas (Nominatim)

| Obras | Com resultado | Sem resultado | Não pedidas ou falha | Mín. | 1º quartil | Mediana | 3º quartil | Máx. |
|---|---|---|---|---|---|---|---|---|
| 30 | 26 | 11, 12, 37, 460 | 0 | 16.4 | 49.8 | 71 | 132.3 | 37327.2 |

Acima de 300 m: 13 (347.7 m, highway/primary), 104 (478.9 m, highway/tertiary), 467 (857.9 m, highway/residential), 473 (37327.2 m, place/square), 494 (1153.0 m, highway/primary).

Tipos encontrados (categoria/tipo): leisure/park (7), highway/primary (6), place/square (4), highway/residential (2), highway/pedestrian (2), highway/tertiary (2), railway/station (1), highway/service (1), amenity/place_of_worship (1).
