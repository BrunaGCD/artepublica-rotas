// ====================================================================================================
//                     MEDIÇÃO C: DIFERENÇA ENTRE AS COORDENADAS DO ACERVO E AS DO NOMINATIM
// ====================================================================================================
// Uso: node medir_diferencas.ts
// Antes de usar o Nominatim, leia a política de uso: https://operations.osmfoundation.org/policies/nominatim/
// Regras seguidas aqui: um pedido por vez, numa máquina só, 3 s entre pedidos (o máximo da política é 1 por
// segundo), identificação verdadeira e sem dado pessoal, cache das respostas e nenhum pedido repetido.
// As coordenadas devolvidas ficam só no cache local. O arquivo entregue tem só a diferença em metros.
import fs from 'node:fs';                                                // lê a amostra e grava cache e resultado
import path from 'node:path';                                            // monta os caminhos

const projectFolder = import.meta.dirname;                               // pasta deste programa
const sampleFile = path.join(projectFolder, 'amostra.json');             // as 30 obras sorteadas com a semente 42
const cacheFile = path.join(projectFolder, 'cache', 'respostas_nominatim.json');   // respostas cruas, nunca entregues
const resultFile = path.join(projectFolder, 'dados', 'diferencas_nominatim.csv');  // o que vai para a entrega
const logFile = path.join(projectFolder, 'dados', 'pedidos_nominatim.jsonl');      // quando cada pedido saiu e como voltou, sem coordenadas

const searchAddress = 'https://nominatim.openstreetmap.org/search';      // serviço público do Nominatim
const identification = 'artepublica-medicoes/1.0 (teste academico unico de geocodificacao)';   // verdadeira, genérica, sem nome ou e-mail
const waitBetweenRequestsInMs = 3000;                                    // folga acima do limite de 1 pedido por segundo da política
const timeLimitInMs = 30000;                                             // espera máxima por uma resposta
const earthRadiusInMeters = 6371008.8;                                   // o mesmo raio usado para montar os pares

type SampleHeritage = { id: number; titulo: string; bairro: string; endereco: string; latitude: string; longitude: string };
type CachedAnswer = { pedido_em: string; codigo_http: number; resposta: unknown };

// ----------------------------------------------------------------------------------------------------
//                                          FUNÇÕES
// ----------------------------------------------------------------------------------------------------
function buildQuery(heritage: SampleHeritage): string {
  return `${heritage.endereco}, ${heritage.bairro}, Rio de Janeiro, RJ, Brasil`;   // sempre o mesmo formato, endereço como está nos dados
}

function straightLineDistance(firstLatitude: number, firstLongitude: number, secondLatitude: number, secondLongitude: number): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;       // as contas usam radianos
  const latitudeDifference = toRadians(secondLatitude - firstLatitude);  // quanto andou de norte a sul
  const longitudeDifference = toRadians(secondLongitude - firstLongitude);   // quanto andou de leste a oeste
  const halfChord = Math.sin(latitudeDifference / 2) ** 2 + Math.cos(toRadians(firstLatitude)) * Math.cos(toRadians(secondLatitude)) * Math.sin(longitudeDifference / 2) ** 2;
  return 2 * earthRadiusInMeters * Math.asin(Math.sqrt(halfChord));      // haversine, em metros
}

function csvField(value: unknown): string {
  const text = String(value ?? '');                                       // vazio continua vazio
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;    // aspas só quando precisa
}

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

// ====================================================================================================
//                                         PEDIDOS
// ====================================================================================================
const sample: SampleHeritage[] = JSON.parse(fs.readFileSync(sampleFile, 'utf8')).amostra;   // em ordem de ID
fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
fs.mkdirSync(path.dirname(resultFile), { recursive: true });
const cache: Record<string, CachedAnswer> = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : {};   // pedido -> resposta

const uniqueQueries = [...new Set(sample.map(buildQuery))];               // endereço repetido vira um pedido só
console.log(`Obras: ${sample.length}. Pedidos diferentes: ${uniqueQueries.length}. Já no cache: ${uniqueQueries.filter((query) => query in cache).length}.`);

let stopReason = '';                                                      // preenchido se o serviço bloquear ou avisar de limite
let lastRequestTime = 0;                                                  // para garantir os 3 s entre pedidos

for (const query of uniqueQueries) {
  if (query in cache) continue;                                           // nunca repete um pedido que já tem resposta

  const remainingWait = lastRequestTime + waitBetweenRequestsInMs - Date.now();   // quanto falta para poder pedir de novo
  if (remainingWait > 0) await wait(remainingWait);

  const requestAddress = new URL(searchAddress);                          // monta o endereço do pedido
  requestAddress.search = new URLSearchParams({ q: query, format: 'jsonv2', limit: '1', countrycodes: 'br' }).toString();
  const requestTime = new Date().toISOString();                           // quando o pedido saiu
  lastRequestTime = Date.now();

  let httpCode = 0;                                                       // 0 quer dizer que não houve resposta
  let answer: unknown = null;                                             // corpo da resposta
  let failure = '';                                                       // motivo, se falhar
  try {
    const response = await fetch(requestAddress, { headers: { 'User-Agent': identification, 'Accept-Language': 'pt-BR' }, signal: AbortSignal.timeout(timeLimitInMs) });
    httpCode = response.status;
    const bodyText = await response.text();                               // lê tudo antes de decidir
    if (response.ok) answer = JSON.parse(bodyText);
    else failure = `HTTP ${httpCode}`;
  } catch (error) {
    failure = `sem resposta: ${(error as Error).name}`;                   // rede caiu ou passou de 30 s
  }

  fs.appendFileSync(logFile, JSON.stringify({ pedido_em: requestTime, consulta: query, codigo_http: httpCode, falha: failure }) + '\n', 'utf8');
  console.log(`${requestTime} HTTP ${httpCode} ${failure || 'ok'} | ${query}`);

  if (failure === '') {
    cache[query] = { pedido_em: requestTime, codigo_http: httpCode, resposta: answer };   // guarda antes do próximo pedido
    fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 2), 'utf8');
  } else {
    stopReason = failure;                                                 // o protocolo manda parar, sem tentar de novo
    break;
  }
}

// ====================================================================================================
//                                       DIFERENÇAS POR OBRA
// ====================================================================================================
const csvColumns = ['id', 'titulo', 'consulta', 'situacao', 'diferenca_m', 'categoria', 'tipo'];   // category e type do Nominatim
const csvLines = [csvColumns.join(',')];

for (const heritage of sample) {
  const query = buildQuery(heritage);                                     // mesmo texto usado no pedido
  const cached = cache[query];                                            // resposta guardada, se houver
  const results = (cached?.resposta ?? []) as { lat: string; lon: string; category?: string; class?: string; type: string }[];   // no formato jsonv2, o campo se chama category
  let situation = 'sem resultado';                                        // resposta vazia conta à parte, sem virar zero
  let difference = '';
  let resultClass = '';
  let resultType = '';

  if (!cached) situation = stopReason ? `nao pedido (parou: ${stopReason})` : 'nao pedido';
  else if (results.length > 0) {
    const firstResult = results[0];                                       // só o primeiro resultado conta
    difference = straightLineDistance(Number(heritage.latitude), Number(heritage.longitude), Number(firstResult.lat), Number(firstResult.lon)).toFixed(1);
    resultClass = firstResult.category ?? firstResult.class ?? '';         // ajuda a ver se achou rua, praça ou prédio
    resultType = firstResult.type;
    situation = 'com resultado';
  }
  csvLines.push([heritage.id, heritage.titulo, query, situation, difference, resultClass, resultType].map(csvField).join(','));
}

const odblNotice = '# Diferenças calculadas com dados © colaboradores do OpenStreetMap, disponíveis sob a ODbL: https://www.openstreetmap.org/copyright';   // crédito e licença dos dados usados como base
fs.writeFileSync(resultFile, odblNotice + '\n' + csvLines.join('\n') + '\n', 'utf8');
console.log(`Resultado em ${resultFile}.` + (stopReason ? ` Parou antes do fim: ${stopReason}.` : ''));
