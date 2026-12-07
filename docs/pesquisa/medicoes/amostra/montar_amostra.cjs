// ====================================================================================================
//                         AMOSTRA DE OBRAS E PARES DE ROTAS PARA AS MEDIÇÕES
// ====================================================================================================
// Uso: node montar_amostra.cjs "<pasta do artepublica-rotas>" "<arquivo JSON de saída>"
// Só lê os arquivos do site. Nada lá é alterado, e os dados originais não são corrigidos.
const fs = require("node:fs");                                            // lê os .ts e grava o JSON
const path = require("node:path");                                        // monta os caminhos das pastas
const Module = require("node:module");                                    // permite ensinar o Node a achar o "@domain"
const { execFileSync } = require("node:child_process");                   // pergunta ao git qual versão do site foi lida
const typescript = require("typescript");                                 // mesma versão de TypeScript do site (6.0.3)

const siteFolder = path.resolve(process.argv[2]);                         // pasta do site, só para leitura
const outputFile = path.resolve(process.argv[3]);                         // onde a amostra vai ser gravada

const seed = 42;                                                          // semente fixa, para o sorteio poder ser repetido
const maximumSampleSize = 30;                                             // até 30 obras, como está no protocolo
const minimumSampleSize = 10;                                             // abaixo disso, as medições A, B e C não são feitas
const maximumPairs = 10;                                                  // até 10 pares de obras para a medição B
const minimumPairs = 5;                                                   // abaixo disso, a medição B não é feita
const minimumPairDistance = 300;                                          // metros em linha reta, o par mais curto aceito
const maximumPairDistance = 2000;                                         // metros em linha reta, o par mais longo aceito

// ----------------------------------------------------------------------------------------------------
//                             RODAR O CÓDIGO DE ASSETS/DATA DE VERDADE
// ----------------------------------------------------------------------------------------------------
const compilerOptions = { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2022, esModuleInterop: true };   // formato que o Node entende
const originalResolve = Module._resolveFilename;                          // jeito padrão de achar um arquivo

Module._resolveFilename = function (request, ...otherArguments) {
  const isDomain = request === "@domain";                                 // apelido definido no tsconfig.json do site
  const realRequest = isDomain ? path.join(siteFolder, "src", "domain", "index.ts") : request;   // troca o apelido pela pasta real
  return originalResolve.call(this, realRequest, ...otherArguments);      // o resto segue o jeito padrão
};

require.extensions[".ts"] = function (loadedModule, fileName) {
  const typescriptCode = fs.readFileSync(fileName, "utf8");               // só lê, o arquivo não muda
  const javascriptCode = typescript.transpileModule(typescriptCode, { compilerOptions, fileName }).outputText;   // tira os tipos
  loadedModule._compile(javascriptCode, fileName);                        // roda o código na memória
};

const siteCommit = execFileSync("git", ["-C", siteFolder, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();                 // versão exata dos dados
const siteChangesBefore = execFileSync("git", ["-C", siteFolder, "status", "--short"], { encoding: "utf8" }).trim();         // vazio quer dizer sem mudanças
const heritages = require(path.join(siteFolder, "assets", "data", "heritages.ts")).default;   // lista de obras que o site usa

// ====================================================================================================
//                                           CRITÉRIOS
// ====================================================================================================
// Os mesmos da contagem das obras (docs/pesquisa/contagem_das_obras/contar_obras.cjs), para os números baterem.
const rioBox = { minLatitude: -23.15, maxLatitude: -22.7, minLongitude: -43.85, maxLongitude: -43.05 };   // caixa folgada em volta do Rio, não é o limite oficial
const remainsStatus = "Permanece em espaço público";                      // texto exato do campo
const storagePattern = /dep[oó]sito/i;                                    // endereço de depósito, com ou sem acento
const privateHomePattern = /resid[eê]ncia|\bcasa\b|apartamento|\bapto\b|condom[ií]nio/i;   // palavras de endereço de moradia

function isFilled(fieldContent) {
  return fieldContent != null && String(fieldContent).trim() !== "";      // só espaço conta como vazio
}

function hasValidCoordinate(heritage) {
  if (!isFilled(heritage.Latitude) || !isFilled(heritage.Longitude)) return false;   // os dois campos precisam ter texto
  const latitude = Number(heritage.Latitude);                             // leitura rigorosa: o texto inteiro precisa ser número
  const longitude = Number(heritage.Longitude);                           // mesma leitura da latitude
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;       // texto que não vira número
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return false; // fora dos limites do planeta
  if (latitude === 0 || longitude === 0) return false;                    // zero costuma ser campo preenchido por engano
  const latitudeInBox = latitude >= rioBox.minLatitude && latitude <= rioBox.maxLatitude;          // dentro da caixa de norte a sul
  const longitudeInBox = longitude >= rioBox.minLongitude && longitude <= rioBox.maxLongitude;     // dentro da caixa de leste a oeste
  return latitudeInBox && longitudeInBox;                                 // fora da caixa quer dizer longe do Rio
}

// ----------------------------------------------------------------------------------------------------
//                              SORTEIO COM SEMENTE (MULBERRY32)
// ----------------------------------------------------------------------------------------------------
// Gerador pequeno e conhecido: com a mesma semente, sai sempre a mesma sequência de números.
function createRandomGenerator(seedNumber) {
  let state = seedNumber >>> 0;                                           // estado de 32 bits
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;                                   // avança o estado
    let mixed = state;                                                    // embaralha os bits do estado
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;                 // número entre 0 (incluído) e 1 (excluído)
  };
}

// Embaralha uma cópia da lista (Fisher-Yates) e fica com os primeiros. Sem repetição.
function drawWithoutRepetition(orderedList, howMany, seedNumber) {
  const nextRandom = createRandomGenerator(seedNumber);                   // cada sorteio começa da semente
  const shuffled = [...orderedList];                                      // a lista original não muda
  for (let position = shuffled.length - 1; position > 0; position--) {
    const otherPosition = Math.floor(nextRandom() * (position + 1));      // posição sorteada entre 0 e a atual
    [shuffled[position], shuffled[otherPosition]] = [shuffled[otherPosition], shuffled[position]];
  }
  return shuffled.slice(0, howMany);                                      // menos que o pedido quer dizer todos
}

// ----------------------------------------------------------------------------------------------------
//                                 DISTÂNCIA EM LINHA RETA (HAVERSINE)
// ----------------------------------------------------------------------------------------------------
const earthRadiusInMeters = 6371008.8;                                    // raio médio da Terra
const toRadians = (degrees) => (degrees * Math.PI) / 180;                 // as contas usam radianos

function straightLineDistance(first, second) {
  const latitudeDifference = toRadians(second.latitude - first.latitude);         // quanto andou de norte a sul
  const longitudeDifference = toRadians(second.longitude - first.longitude);      // quanto andou de leste a oeste
  const halfChord = Math.sin(latitudeDifference / 2) ** 2 + Math.cos(toRadians(first.latitude)) * Math.cos(toRadians(second.latitude)) * Math.sin(longitudeDifference / 2) ** 2;
  return 2 * earthRadiusInMeters * Math.asin(Math.sqrt(halfChord));       // distância pela superfície da Terra, em metros
}

// ====================================================================================================
//                                          FILTROS, NA ORDEM
// ====================================================================================================
const filterSteps = [];                                                   // quantas obras saíram em cada filtro

function applyFilter(list, description, keepHeritage) {
  const kept = list.filter(keepHeritage);                                 // obras que passam, o filtro roda uma vez só
  const keptSet = new Set(kept);                                          // o filtro de coordenada repetida tem memória, então não pode rodar de novo
  const removed = list.filter((heritage) => !keptSet.has(heritage));      // obras que saem neste filtro
  filterSteps.push({ filtro: description, antes: list.length, sairam: removed.length, ficaram: kept.length, ids_que_sairam: removed.map((heritage) => heritage.ID) });
  return kept;
}

const sortedById = [...heritages].sort((first, second) => first.ID - second.ID);   // ordem de ID, a base de tudo

let candidates = applyFilter(sortedById, "Status igual a 'Permanece em espaço público'", (heritage) => heritage.Status === remainsStatus);
candidates = applyFilter(candidates, "sem Removal nem Relocation marcados como true", (heritage) => heritage.Removal !== true && heritage.Relocation !== true);
candidates = applyFilter(candidates, "coordenada válida na leitura rigorosa", hasValidCoordinate);
candidates = applyFilter(candidates, "com endereço preenchido", (heritage) => isFilled(heritage.Address));
candidates = applyFilter(candidates, "endereço que não é de depósito", (heritage) => !storagePattern.test(heritage.Address));
candidates = applyFilter(candidates, "endereço sem palavras de moradia (casa, residência, apartamento, condomínio)", (heritage) => !privateHomePattern.test(heritage.Address));

// Mesma coordenada: fica só a de menor ID. Como a lista está em ordem de ID, a primeira que aparece fica.
const usedPoints = new Set();                                             // "latitude,longitude" já usados
candidates = applyFilter(candidates, "mesma coordenada de outra obra: fica só a de menor ID", (heritage) => {
  const point = `${Number(heritage.Latitude)},${Number(heritage.Longitude)}`;   // compara os números exatos, sem arredondar
  if (usedPoints.has(point)) return false;                                // o ponto já tem uma obra de ID menor
  usedPoints.add(point);
  return true;
});

// ====================================================================================================
//                                   BAIRRO COM MAIS OBRAS E SORTEIO
// ====================================================================================================
const heritagesPerNeighborhood = new Map();                               // bairro -> quantidade, contada depois dos filtros
for (const heritage of candidates) {
  const neighborhood = heritage.Neighborhood ?? "(campo ausente)";        // nome como está escrito nos dados
  heritagesPerNeighborhood.set(neighborhood, (heritagesPerNeighborhood.get(neighborhood) ?? 0) + 1);
}
const neighborhoodRanking = [...heritagesPerNeighborhood].map(([bairro, obras]) => ({ bairro, obras })).sort((first, second) => second.obras - first.obras || first.bairro.localeCompare(second.bairro, "pt-BR"));   // empate: ordem alfabética
const chosenNeighborhood = neighborhoodRanking[0].bairro;                 // o bairro com mais obras

const neighborhoodHeritages = candidates.filter((heritage) => heritage.Neighborhood === chosenNeighborhood);   // já em ordem de ID
const drawnHeritages = drawWithoutRepetition(neighborhoodHeritages, maximumSampleSize, seed);   // até 30, sem repetição
const sample = [...drawnHeritages].sort((first, second) => first.ID - second.ID);   // a amostra é mostrada em ordem de ID

// ====================================================================================================
//                                     PARES PARA A MEDIÇÃO B
// ====================================================================================================
const possiblePairs = [];                                                 // todos os pares dentro da faixa de distância
for (let originIndex = 0; originIndex < sample.length; originIndex++) {
  for (let destinationIndex = originIndex + 1; destinationIndex < sample.length; destinationIndex++) {
    const origin = sample[originIndex];                                   // menor ID é sempre a origem
    const destination = sample[destinationIndex];                         // maior ID é o destino
    const distance = straightLineDistance({ latitude: Number(origin.Latitude), longitude: Number(origin.Longitude) }, { latitude: Number(destination.Latitude), longitude: Number(destination.Longitude) });
    if (distance >= minimumPairDistance && distance <= maximumPairDistance) possiblePairs.push({ origem: origin.ID, destino: destination.ID, distancia_em_linha_reta_m: Math.round(distance) });
  }
}
const drawnPairs = drawWithoutRepetition(possiblePairs, maximumPairs, seed);   // até 10 pares, sem repetição
const pairs = drawnPairs.map((pair, index) => ({ codigo: `P${String(index + 1).padStart(2, "0")}`, ...pair }));   // código na ordem do sorteio

// ====================================================================================================
//                                           RESULTADO
// ====================================================================================================
const siteChangesAfter = execFileSync("git", ["-C", siteFolder, "status", "--short"], { encoding: "utf8" }).trim();   // confere que nada mudou no site

const output = {
  gerado_em: new Date().toISOString(),
  site: { commit: siteCommit, mudancas_antes: siteChangesBefore, mudancas_depois: siteChangesAfter, arquivo: "assets/data/heritages.ts" },
  regra: {
    semente: seed,
    sorteio: "mulberry32 com a semente, embaralhamento de Fisher-Yates sobre a lista em ordem de ID, ficam os primeiros",
    tamanho_maximo: maximumSampleSize,
    tamanho_minimo_para_medir: minimumSampleSize,
    bairro: "o bairro com mais obras depois de todos os filtros; empate pela ordem alfabética",
    pares: `todos os pares da amostra com ${minimumPairDistance} m a ${maximumPairDistance} m em linha reta, menor ID como origem, em ordem de ID, sorteados com a mesma semente`,
  },
  filtros: filterSteps,
  obras_depois_dos_filtros: candidates.length,
  obras_por_bairro: neighborhoodRanking,
  bairro_escolhido: chosenNeighborhood,
  obras_no_bairro: neighborhoodHeritages.length,
  medicoes_a_b_c_podem_ser_feitas: sample.length >= minimumSampleSize,
  amostra_ids: sample.map((heritage) => heritage.ID),
  amostra: sample.map((heritage) => ({ id: heritage.ID, titulo: heritage.Title, bairro: heritage.Neighborhood, endereco: heritage.Address, latitude: heritage.Latitude, longitude: heritage.Longitude })),
  pares_possiveis: possiblePairs.length,
  medicao_b_pode_ser_feita: pairs.length >= minimumPairs,
  pares: pairs,
};

fs.writeFileSync(outputFile, JSON.stringify(output, null, 2) + "\n", "utf8");

console.log("Commit do site:", siteCommit, "| mudanças antes:", siteChangesBefore || "nenhuma", "| depois:", siteChangesAfter || "nenhuma");
for (const step of filterSteps) console.log(`${step.filtro}: ${step.antes} -> ${step.ficaram} (saíram ${step.sairam})`);
console.log("Bairro escolhido:", chosenNeighborhood, "com", neighborhoodHeritages.length, "obras");
console.log("Amostra:", sample.length, "obras ->", sample.map((heritage) => heritage.ID).join(", "));
console.log("Pares possíveis:", possiblePairs.length, "| sorteados:", pairs.map((pair) => `${pair.codigo} ${pair.origem}-${pair.destino} (${pair.distancia_em_linha_reta_m} m)`).join(", "));
