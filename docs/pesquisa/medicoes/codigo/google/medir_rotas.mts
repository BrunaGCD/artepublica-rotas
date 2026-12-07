// ====================================================================================================
//                        MEDIÇÃO B: TEMPO PARA CALCULAR A ROTA A PÉ NO GOOGLE
// ====================================================================================================
// Uso: node medir_rotas.mts --inicial      -> um pedido com o par P01, fora do resultado
//      node medir_rotas.mts --rodada 1     -> os 10 pares, 5 s entre pedidos (rodadas de 1 a 5)
// A chave fica em .env e nunca aparece na tela nem nos arquivos. A resposta do Google fica só na
// memória: o programa confere se veio uma rota e descarta o resto (termos gerais, seção 3.2.3).
import fs from 'node:fs';                                                // lê a amostra e grava os registros
import https from 'node:https';                                          // pedido HTTPS com conexão nova a cada vez
import path from 'node:path';                                            // monta os caminhos

const serviceName = 'google';                                            // vai em cada registro
const projectFolder = import.meta.dirname;                               // pasta deste programa
const sampleFile = path.join(projectFolder, 'amostra.json');             // pares sorteados com a semente 42
const recordsFile = path.join(projectFolder, 'dados', 'rotas.jsonl');    // um pedido por linha
const stopFile = path.join(projectFolder, 'dados', 'parou.txt');         // existe se o serviço avisou de limite
const waitBetweenRequestsInMs = 5000;                                    // no máximo 12 pedidos por minuto
const timeLimitInMs = 30000;                                             // acima disso, conta como falha

type Pair = { codigo: string; origem: number; destino: number; distancia_em_linha_reta_m: number };
type SampleHeritage = { id: number; latitude: string; longitude: string };
type Point = { latitude: number; longitude: number };
type Answer = { httpCode: number; bytes: number; hasRoute: boolean; failure: string };

// ----------------------------------------------------------------------------------------------------
//                                 PEDIDO AO GOOGLE (COMPUTE ROUTES)
// ----------------------------------------------------------------------------------------------------
process.loadEnvFile(path.join(projectFolder, '.env'));                   // lê a chave sem mostrar
const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY ?? '';            // a mesma Demo Key da página
if (apiKey === '') throw new Error('A chave não foi encontrada no .env (o valor não é mostrado).');

function routeRequest(origin: Point, destination: Point) {
  const body = JSON.stringify({ origin: { location: { latLng: origin } }, destination: { location: { latLng: destination } }, travelMode: 'WALK' });   // a pé, com dois pontos
  const options = {
    method: 'POST',
    hostname: 'routes.googleapis.com',
    path: '/directions/v2:computeRoutes',
    agent: false,                                                         // conexão nova a cada pedido
    headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': 'routes.polyline.encodedPolyline' },   // pede só o traçado
  };
  return { body, options };
}

function answerHasRoute(parsedBody: { routes?: unknown[] }): boolean {
  return Array.isArray(parsedBody.routes) && parsedBody.routes.length > 0;   // só confere se veio rota
}

// ====================================================================================================
//                     DAQUI PARA BAIXO, IGUAL NOS PROGRAMAS DO GOOGLE E DO ORS
// ====================================================================================================
function sendAndTime(origin: Point, destination: Point): Promise<{ timeInMs: number } & Answer> {
  const { body, options } = routeRequest(origin, destination);           // pedido montado antes de ligar o relógio
  return new Promise((resolve) => {
    const startTime = performance.now();                                  // relógio começa no envio
    const request = https.request({ ...options, timeout: timeLimitInMs }, (response) => {
      let bytes = 0;                                                      // tamanho da resposta
      const pieces: Buffer[] = [];                                        // corpo, só na memória
      response.on('data', (piece: Buffer) => { bytes += piece.length; pieces.push(piece); });
      response.on('end', () => {
        const timeInMs = performance.now() - startTime;                   // relógio para no fim da resposta
        const httpCode = response.statusCode ?? 0;
        let hasRoute = false;                                             // começa sem rota
        try { hasRoute = httpCode === 200 && answerHasRoute(JSON.parse(Buffer.concat(pieces).toString('utf8'))); } catch { hasRoute = false; }
        pieces.length = 0;                                                // descarta a resposta
        resolve({ timeInMs, httpCode, bytes, hasRoute, failure: hasRoute ? '' : httpCode === 200 ? 'resposta sem rota' : `HTTP ${httpCode}` });
      });
    });
    request.on('timeout', () => request.destroy(new Error('passou de 30 s')));
    request.on('error', (error) => resolve({ timeInMs: performance.now() - startTime, httpCode: 0, bytes: 0, hasRoute: false, failure: `sem resposta: ${error.message}` }));
    request.end(body);
  });
}

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

if (fs.existsSync(stopFile)) throw new Error(`O serviço já avisou de limite antes, então não tento de novo: ${fs.readFileSync(stopFile, 'utf8')}`);

const isInitialTest = process.argv.includes('--inicial');                 // teste inicial, fora do resultado
const roundNumber = isInitialTest ? 0 : Number(process.argv[process.argv.indexOf('--rodada') + 1]);   // 0 é o teste inicial
if (!isInitialTest && !(roundNumber >= 1 && roundNumber <= 5)) throw new Error('Use --inicial ou --rodada com um número de 1 a 5.');

const sample = JSON.parse(fs.readFileSync(sampleFile, 'utf8'));          // amostra e pares
const heritageById = new Map<number, SampleHeritage>(sample.amostra.map((heritage: SampleHeritage) => [heritage.id, heritage]));
const toPoint = (id: number): Point => ({ latitude: Number(heritageById.get(id)!.latitude), longitude: Number(heritageById.get(id)!.longitude) });
const pairsToSend: Pair[] = isInitialTest ? sample.pares.slice(0, 1) : sample.pares;   // P01 no teste inicial, os 10 nas rodadas
fs.mkdirSync(path.dirname(recordsFile), { recursive: true });

for (const [position, pair] of pairsToSend.entries()) {
  if (position > 0) await wait(waitBetweenRequestsInMs);                  // 5 s entre pedidos
  const answer = await sendAndTime(toPoint(pair.origem), toPoint(pair.destino));
  const record = { data_hora: new Date().toISOString(), servico: serviceName, par: pair.codigo, rodada: roundNumber, inicial: isInitialTest, tempo_ms: Number(answer.timeInMs.toFixed(1)), codigo_http: answer.httpCode, bytes: answer.bytes, resultado: answer.hasRoute ? 'sucesso' : 'falha', motivo: answer.failure };
  fs.appendFileSync(recordsFile, JSON.stringify(record) + '\n', 'utf8');
  console.log(`${record.servico} rodada ${roundNumber} ${pair.codigo}: ${record.resultado} ${record.tempo_ms} ms, HTTP ${record.codigo_http}, ${record.bytes} bytes ${record.motivo}`);

  if (answer.httpCode === 403 || answer.httpCode === 429) {
    fs.writeFileSync(stopFile, `${record.data_hora} HTTP ${answer.httpCode} no par ${pair.codigo}, rodada ${roundNumber}\n`, 'utf8');   // trava as próximas execuções
    console.log('O serviço avisou de limite ou recusou o acesso. Parei e não tento de novo.');
    break;
  }
}
