// ====================================================================================================
//                              CONTAGEM DAS OBRAS DO ACERVO DO SITE
// ====================================================================================================
// Uso: node contar_obras.cjs "<pasta do clone, já com npm ci>" "<arquivo JSON de saída>"
const fs = require("node:fs");                                            // lê os .ts e grava o JSON
const path = require("node:path");                                        // monta os caminhos das pastas
const Module = require("node:module");                                    // permite ensinar o Node a achar o "@domain"

const cloneFolder = path.resolve(process.argv[2]);                        // pasta do clone do site
const outputFile = path.resolve(process.argv[3]);                         // onde o resultado vai ser gravado
const typescript = require(path.join(cloneFolder, "node_modules", "typescript"));   // mesma versão de TypeScript do site

// ----------------------------------------------------------------------------------------------------
//                             RODAR O CÓDIGO DE ASSETS/DATA DE VERDADE
// ----------------------------------------------------------------------------------------------------
const compilerOptions = { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2022, esModuleInterop: true };   // formato que o Node entende
const originalResolve = Module._resolveFilename;                          // jeito padrão de achar um arquivo

Module._resolveFilename = function (request, ...otherArguments) {
  const isDomain = request === "@domain";                                 // apelido definido no tsconfig.json do site
  const realRequest = isDomain ? path.join(cloneFolder, "src", "domain", "index.ts") : request;   // troca o apelido pela pasta real
  return originalResolve.call(this, realRequest, ...otherArguments);      // o resto segue o jeito padrão
};

require.extensions[".ts"] = function (loadedModule, fileName) {
  const typescriptCode = fs.readFileSync(fileName, "utf8");               // só lê, o arquivo não muda
  const javascriptCode = typescript.transpileModule(typescriptCode, { compilerOptions, fileName }).outputText;   // tira os tipos
  loadedModule._compile(javascriptCode, fileName);                        // roda o código na memória
};

const heritages = require(path.join(cloneFolder, "assets", "data", "heritages.ts")).default;     // lista de obras que o site usa
const typologies = require(path.join(cloneFolder, "assets", "data", "typologies.ts")).default;   // mesmas obras, agrupadas como o mapa recebe

// ====================================================================================================
//                                           CRITÉRIOS
// ====================================================================================================
const rioBox = { minLatitude: -23.15, maxLatitude: -22.7, minLongitude: -43.85, maxLongitude: -43.05 };   // caixa folgada em volta do Rio, não é o limite oficial
const removedStatuses = ["Removida do espaço público", "Removido do espaço público"];   // mesmo sentido, escrito de dois jeitos
const transferredStatus = "Transferida";                                  // não diz sozinho para onde a obra foi
const stolenStatus = "Furtada";                                           // contada à parte, não entra em removida
const remainsStatus = "Permanece em espaço público";                      // texto exato do campo

function isFilled(fieldContent) {
  return fieldContent != null && String(fieldContent).trim() !== "";      // só espaço conta como vazio
}

function readStrictly(fieldContent) {
  return isFilled(fieldContent) ? Number(fieldContent) : NaN;             // o texto inteiro precisa ser um número
}

function coordinateProblems(latitudeText, longitudeText, readNumber) {
  const problems = [];                                                    // uma coordenada pode ter mais de um problema
  const latitude = readNumber(latitudeText);                              // Number ou parseFloat, conforme a contagem
  const longitude = readNumber(longitudeText);                            // mesma leitura da latitude

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return ["texto que não vira número"];   // sem número não dá para testar o resto
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) problems.push("fora dos limites do planeta");                             // latitude vai até 90 e longitude até 180
  if (latitude === 0 || longitude === 0) problems.push("zero");                                                    // zero costuma ser campo preenchido por engano

  const latitudeInBox = latitude >= rioBox.minLatitude && latitude <= rioBox.maxLatitude;                                           // dentro da caixa de norte a sul
  const longitudeInBox = longitude >= rioBox.minLongitude && longitude <= rioBox.maxLongitude;                                         // dentro da caixa de leste a oeste
  if (!latitudeInBox || !longitudeInBox) problems.push("longe do Rio (fora da caixa do script)");                  // basta um dos dois estar fora
  return problems;                                                        // lista vazia quer dizer coordenada válida
}

function hasCoordinateText(heritage) {
  return isFilled(heritage.Latitude) && isFilled(heritage.Longitude);     // os dois campos precisam ter algum texto
}

function hasValidCoordinate(heritage) {
  return hasCoordinateText(heritage) && coordinateProblems(heritage.Latitude, heritage.Longitude, readStrictly).length === 0;                           // leitura rigorosa, o texto inteiro precisa ser número
}

function hasValidCoordinateForMap(heritage) {
  return hasCoordinateText(heritage) && coordinateProblems(heritage.Latitude, heritage.Longitude, parseFloat).length === 0;                             // leitura do mapa, que aceita resto de texto no fim
}

function hasValidNewCoordinate(heritage) {
  const hasNewText = isFilled(heritage.RelocationLatitude) && isFilled(heritage.RelocationLongitude);                                   // a obra tem campos de nova coordenada
  return hasNewText && coordinateProblems(heritage.RelocationLatitude, heritage.RelocationLongitude, readStrictly).length === 0;                 // e eles passam nos mesmos testes
}

const isRemovedByField = (heritage) => heritage.Removal === true;         // campo Removal marcado
const isRemovedByStatus = (heritage) => removedStatuses.includes(heritage.Status);   // Status diz que saiu do espaço público
const isRelocatedByField = (heritage) => heritage.Relocation === true;    // campo Relocation marcado
const isTransferredByStatus = (heritage) => heritage.Status === transferredStatus;   // Status diz só que foi transferida
const isStolen = (heritage) => heritage.Status === stolenStatus;          // Status diz que foi furtada
const isRemoved = (heritage) => isRemovedByField(heritage) || isRemovedByStatus(heritage);   // qualquer um dos dois sinais
const isRelocated = (heritage) => isRelocatedByField(heritage) || isTransferredByStatus(heritage);   // qualquer um dos dois sinais

const isInStorage = (heritage) => /dep[oó]sito/i.test(heritage.Address ?? "");   // o endereço diz que a obra está num depósito

function identify(heritage) {
  return { id: heritage.ID, titulo: heritage.Title, bairro: heritage.Neighborhood, latitude: heritage.Latitude, longitude: heritage.Longitude, status: heritage.Status };   // só o necessário para achar o caso
}

function countByText(list, readText) {
  const totals = new Map();                                               // texto -> quantidade
  for (const listItem of list) {
    const text = readText(listItem) ?? "(campo ausente)";                 // ausente não some da conta
    totals.set(text, (totals.get(text) ?? 0) + 1);
  }
  return [...totals].map(([valor, quantidade]) => ({ valor, quantidade })).sort((first, second) => second.quantidade - first.quantidade || first.valor.localeCompare(second.valor, "pt-BR"));
}

function groupsWithSamePoint(list, readNumber) {
  const points = new Map();                                               // "latitude,longitude" -> obras
  for (const heritage of list) {
    const point = `${readNumber(heritage.Latitude)},${readNumber(heritage.Longitude)}`;   // compara os números exatos, sem arredondar
    points.set(point, [...(points.get(point) ?? []), heritage]);
  }
  return [...points].filter(([, samePoint]) => samePoint.length > 1).map(([ponto, samePoint]) => ({ ponto, quantidade: samePoint.length, bairros: [...new Set(samePoint.map((heritage) => heritage.Neighborhood ?? "(campo ausente)"))], ids: samePoint.map((heritage) => heritage.ID) })).sort((first, second) => second.quantidade - first.quantidade);
}

function summarizeGroups(groups) {
  return { pontos_repetidos: groups.length, obras_nesses_pontos: groups.reduce((total, group) => total + group.quantidade, 0), pontos_com_mais_de_um_bairro: groups.filter((group) => group.bairros.length > 1).length, grupos: groups };
}

// ====================================================================================================
//                                           CONTAGENS
// ====================================================================================================

// ----------------------------------------------------------------------------------------------------
//                                           TOTAL E IDS
// ----------------------------------------------------------------------------------------------------
const heritagesWithId = heritages.filter((heritage) => heritage.ID != null);   // ID que existe
const idTotals = countByText(heritagesWithId, (heritage) => String(heritage.ID));   // quantas vezes cada ID aparece
const repeatedIds = idTotals.filter((idTotal) => idTotal.quantidade > 1); // mais de uma vez é repetido
const usedIds = new Set(heritagesWithId.map((heritage) => heritage.ID));  // cada ID uma vez só
const smallestId = Math.min(...usedIds);                                  // começo da sequência
const largestId = Math.max(...usedIds);                                   // fim da sequência
const missingIdsInSequence = [];                                          // números pulados entre o menor e o maior
for (let id = smallestId; id <= largestId; id++) if (!usedIds.has(id)) missingIdsInSequence.push(id);

// ----------------------------------------------------------------------------------------------------
//                                          COORDENADAS
// ----------------------------------------------------------------------------------------------------
const withCoordinateText = heritages.filter(hasCoordinateText);           // os dois campos têm texto, válido ou não
const withValidCoordinate = heritages.filter(hasValidCoordinate);         // passaram na leitura rigorosa
const withValidCoordinateForMap = heritages.filter(hasValidCoordinateForMap);   // passaram na leitura do mapa
const invalidStrict = withCoordinateText.filter((heritage) => !hasValidCoordinate(heritage));   // têm texto, mas não passaram na rigorosa
const invalidForMap = withCoordinateText.filter((heritage) => !hasValidCoordinateForMap(heritage));   // têm texto, mas não passaram na do mapa
const onlyOneFilled = heritages.filter((heritage) => isFilled(heritage.Latitude) !== isFilled(heritage.Longitude));            // só um dos dois preenchido
const bothEmpty = heritages.filter((heritage) => !isFilled(heritage.Latitude) && !isFilled(heritage.Longitude));           // nenhum dos dois preenchido
const withExtraSpaces = withCoordinateText.filter((heritage) => heritage.Latitude !== heritage.Latitude.trim() || heritage.Longitude !== heritage.Longitude.trim());   // ainda vira número, mas foi digitada com espaço

// ----------------------------------------------------------------------------------------------------
//                                 BAIRROS COM ENDEREÇO E COORDENADA
// ----------------------------------------------------------------------------------------------------
const withAddressAndCoordinate = heritages.filter((heritage) => isFilled(heritage.Address) && hasValidCoordinate(heritage));
const neighborhoodTotals = countByText(withAddressAndCoordinate, (heritage) => heritage.Neighborhood);   // total por bairro, do maior para o menor
const largestNeighborhoods = neighborhoodTotals.slice(0, 15).map(({ valor, quantidade }) => {
  const inNeighborhood = withAddressAndCoordinate.filter((heritage) => (heritage.Neighborhood ?? "(campo ausente)") === valor);                  // obras deste bairro
  const differentPoints = new Set(inNeighborhood.map((heritage) => `${readStrictly(heritage.Latitude)},${readStrictly(heritage.Longitude)}`));   // várias obras podem dividir o mesmo ponto
  const remaining = inNeighborhood.filter((heritage) => heritage.Status === remainsStatus && !isRemovedByField(heritage) && !isRelocatedByField(heritage));            // sem sinal de remoção ou realocação
  const remainingPoints = new Set(remaining.map((heritage) => `${readStrictly(heritage.Latitude)},${readStrictly(heritage.Longitude)}`));   // pontos só das que permanecem
  return { bairro: valor, obras: quantidade, pontos_diferentes: differentPoints.size, obras_que_permanecem: remaining.length, pontos_diferentes_das_que_permanecem: remainingPoints.size };
});

const inStorage = heritages.filter(isInStorage);                          // vira "bairro" nos dados, mas não é lugar de visita
const inStorageAndCounted = withAddressAndCoordinate.filter(isInStorage);   // as que entram nas contas por bairro

const spellings = new Map();                                              // nome simplificado -> jeitos como foi escrito
for (const heritage of heritages.filter((listItem) => isFilled(listItem.Neighborhood))) {
  const simpleName = heritage.Neighborhood.normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim().toLowerCase();   // sem acento, maiúscula nem espaço sobrando
  spellings.set(simpleName, new Set([...(spellings.get(simpleName) ?? []), heritage.Neighborhood]));
}
const neighborhoodsWithManySpellings = [...spellings.values()].filter((names) => names.size > 1).map((names) => [...names].map((bairro) => ({ bairro, obras: heritages.filter((heritage) => heritage.Neighborhood === bairro).length, com_endereco_e_coordenada_valida: withAddressAndCoordinate.filter((heritage) => heritage.Neighborhood === bairro).length })));   // mostra cada grafia, sem juntar

// ----------------------------------------------------------------------------------------------------
//                              O QUE O MAPA RECEBE (REGRA DO HERITAGEMAP.TSX)
// ----------------------------------------------------------------------------------------------------
const mapMarkers = typologies.flatMap((typology) => typology.heritages.filter((heritage) => heritage.Latitude != null && heritage.Longitude != null));   // a regra só olha se os campos existem
const numericForMap = mapMarkers.filter((heritage) => Number.isFinite(parseFloat(heritage.Latitude)) && Number.isFinite(parseFloat(heritage.Longitude)));   // Map.web.tsx usa parseFloat

const listIds = (matches) => heritages.filter(matches).map((heritage) => heritage.ID);   // para conferir caso a caso

function countSituations(list) {
  return {
    removidas_por_Removal: list.filter(isRemovedByField).length,
    removidas_por_Status: list.filter(isRemovedByStatus).length,
    removidas_por_um_ou_outro: list.filter(isRemoved).length,
    realocadas_por_Relocation: list.filter(isRelocatedByField).length,
    transferidas_por_Status: list.filter(isTransferredByStatus).length,
    realocadas_ou_transferidas: list.filter(isRelocated).length,
    removidas_ou_realocadas_so_pelos_campos: list.filter((heritage) => isRemovedByField(heritage) || isRelocatedByField(heritage)).length,
    removidas_realocadas_ou_transferidas_sem_repetir: list.filter((heritage) => isRemoved(heritage) || isRelocated(heritage)).length,
    furtadas_por_Status: list.filter(isStolen).length,
  };
}

// ====================================================================================================
//                                           RESULTADO
// ====================================================================================================
const countingResult = {
  criterios: { caixa_do_rio: rioBox, status_de_removida: removedStatuses, status_de_transferida: transferredStatus, status_de_furtada: stolenStatus, status_de_permanece: remainsStatus },
  total_de_obras: heritages.length,
  ids: { obras_sem_id: heritages.length - heritagesWithId.length, ids_diferentes: usedIds.size, ids_repetidos: repeatedIds, menor: smallestId, maior: largestId, numeros_pulados_na_sequencia: missingIdsInSequence },
  coordenadas: {
    campos_existem: heritages.filter((heritage) => heritage.Latitude != null && heritage.Longitude != null).length,
    com_texto_nos_dois_campos: withCoordinateText.length,
    sem_texto_nos_dois_campos: bothEmpty.length,
    so_um_campo_com_texto: onlyOneFilled.map(identify),
    validas_com_Number: withValidCoordinate.length,
    invalidas_com_Number: invalidStrict.map((heritage) => ({ ...identify(heritage), problemas: coordinateProblems(heritage.Latitude, heritage.Longitude, readStrictly) })),
    validas_com_parseFloat: withValidCoordinateForMap.length,
    invalidas_com_parseFloat: invalidForMap.map((heritage) => ({ ...identify(heritage), problemas: coordinateProblems(heritage.Latitude, heritage.Longitude, parseFloat) })),
    com_espaco_sobrando: withExtraSpaces.map(identify),
    obras_sem_coordenada: bothEmpty.map(identify),
  },
  situacao: {
    todas_as_obras: countSituations(heritages),
    ids: { removidas_por_Removal: listIds(isRemovedByField), removidas_por_Status: listIds(isRemovedByStatus), realocadas_por_Relocation: listIds(isRelocatedByField), transferidas_por_Status: listIds(isTransferredByStatus), furtadas_por_Status: listIds(isStolen), sem_Status: listIds((heritage) => !isFilled(heritage.Status)) },
    realocadas_por_Relocation_com_nova_coordenada: heritages.filter((heritage) => isRelocatedByField(heritage) && hasValidNewCoordinate(heritage)).length,
    transferidas_por_Status_com_nova_coordenada: heritages.filter((heritage) => isTransferredByStatus(heritage) && hasValidNewCoordinate(heritage)).length,
    qualquer_obra_com_nova_coordenada: heritages.filter(hasValidNewCoordinate).map((heritage) => ({ ...identify(heritage), nova_latitude: heritage.RelocationLatitude, nova_longitude: heritage.RelocationLongitude, Removal: heritage.Removal, Relocation: heritage.Relocation })),
    obras_com_Movements: heritages.filter((heritage) => heritage.Movements?.length > 0).length,
  },
  status: countByText(heritages, (heritage) => heritage.Status),
  endereco_e_coordenada: { total: withAddressAndCoordinate.length, bairros_diferentes: neighborhoodTotals.length, quinze_maiores: largestNeighborhoods, obras_sem_endereco: heritages.filter((heritage) => !isFilled(heritage.Address)).map(identify), bairros_escritos_de_mais_de_um_jeito: neighborhoodsWithManySpellings },
  endereco_de_deposito: { total: inStorage.length, com_endereco_e_coordenada_valida: inStorageAndCounted.length, por_bairro: countByText(inStorage, (heritage) => heritage.Neighborhood), por_status: countByText(inStorage, (heritage) => heritage.Status), por_endereco: countByText(inStorage, (heritage) => heritage.Address), casos: inStorage.map(identify) },
  mesma_coordenada: { com_Number: summarizeGroups(groupsWithSamePoint(withValidCoordinate, readStrictly)), com_parseFloat: summarizeGroups(groupsWithSamePoint(withValidCoordinateForMap, parseFloat)) },
  mapa: {
    marcadores_pela_regra: mapMarkers.length,
    obras_diferentes_nos_marcadores: new Set(mapMarkers).size,
    marcadores_que_viram_numero_com_parseFloat: numericForMap.length,
    marcadores_dentro_da_caixa_do_rio_com_parseFloat: mapMarkers.filter(hasValidCoordinateForMap).length,
    marcadores_que_nao_viram_numero: mapMarkers.filter((heritage) => !numericForMap.includes(heritage)).map(identify),
    situacao_de_todos_os_marcadores: countSituations(mapMarkers),
    situacao_dos_que_viram_numero: countSituations(numericForMap),
  },
};

fs.writeFileSync(outputFile, JSON.stringify(countingResult, null, 2) + "\n", "utf8");   // resultado, sem copiar o acervo
console.log("Obras:", heritages.length);
console.log("Marcadores pela regra do mapa:", mapMarkers.length);
console.log("Resultado completo:", outputFile);
