// ====================================================================================================
//                          ESCOLHA DE 4 OBRAS PERTO UMAS DAS OUTRAS PARA O TESTE
// ====================================================================================================
// Uso: node escolher_obras.cjs "<pasta do clone, já com npm ci>" "<arquivo JSON de saída>"
// Só lê os dados do site. Nenhum pedido sai para a internet.
const fs = require("node:fs");                                            // lê os .ts e grava o JSON
const path = require("node:path");                                        // monta os caminhos
const Module = require("node:module");                                    // ensina o Node a achar o "@domain"

const cloneFolder = path.resolve(process.argv[2]);                        // pasta do clone do site
const outputFile = path.resolve(process.argv[3]);                         // onde o resultado vai ser gravado
const typescript = require(path.join(cloneFolder, "node_modules", "typescript"));   // mesma versão de TypeScript do site

// ----------------------------------------------------------------------------------------------------
//                       CARREGAR AS OBRAS (mesmo jeito do contar_obras.cjs)
// ----------------------------------------------------------------------------------------------------
const compilerOptions = { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2022, esModuleInterop: true };
const originalResolve = Module._resolveFilename;

Module._resolveFilename = function (request, ...otherArguments) {
  const realRequest = request === "@domain" ? path.join(cloneFolder, "src", "domain", "index.ts") : request;   // apelido do tsconfig
  return originalResolve.call(this, realRequest, ...otherArguments);
};

require.extensions[".ts"] = function (loadedModule, fileName) {
  const javascriptCode = typescript.transpileModule(fs.readFileSync(fileName, "utf8"), { compilerOptions, fileName }).outputText;   // tira os tipos, o arquivo não muda
  loadedModule._compile(javascriptCode, fileName);
};

const heritages = require(path.join(cloneFolder, "assets", "data", "heritages.ts")).default;

// ----------------------------------------------------------------------------------------------------
//                                   FILTROS PARA ESCOLHER AS OBRAS
// ----------------------------------------------------------------------------------------------------
const rioBox = { minLatitude: -23.15, maxLatitude: -22.7, minLongitude: -43.85, maxLongitude: -43.05 };   // mesma caixa do contar_obras.cjs
const isInStorage = (heritage) => /dep[oó]sito/i.test(heritage.Address ?? "");                         // mesma regra do contar_obras.cjs

function strictCoordinate(heritage) {
  const latitudeText = String(heritage.Latitude ?? "");
  const longitudeText = String(heritage.Longitude ?? "");
  if (latitudeText !== latitudeText.trim() || longitudeText !== longitudeText.trim()) return null;      // espaço sobrando fica de fora
  const latitude = latitudeText === "" ? NaN : Number(latitudeText);                                   // o texto inteiro precisa ser número
  const longitude = longitudeText === "" ? NaN : Number(longitudeText);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const inBox = latitude >= rioBox.minLatitude && latitude <= rioBox.maxLatitude && longitude >= rioBox.minLongitude && longitude <= rioBox.maxLongitude;
  return inBox ? { latitude, longitude } : null;
}

const pointCount = new Map();                                             // quantas obras caem em cada ponto
for (const heritage of heritages) {
  const key = `${heritage.Latitude},${heritage.Longitude}`;
  pointCount.set(key, (pointCount.get(key) ?? 0) + 1);
}

const candidates = heritages
  .filter((heritage) => heritage.Status === "Permanece em espaço público")
  .filter((heritage) => !heritage.Removal && !heritage.Relocation && !isInStorage(heritage))
  .filter((heritage) => pointCount.get(`${heritage.Latitude},${heritage.Longitude}`) === 1)   // ponto só dela
  .map((heritage) => ({ id: heritage.ID, titulo: heritage.Title, bairro: heritage.Neighborhood, endereco: heritage.Address, ...strictCoordinate(heritage) }))
  .filter((candidate) => Number.isFinite(candidate.latitude))
  .sort((first, second) => first.id - second.id);

// ----------------------------------------------------------------------------------------------------
//                       ESCOLHER 4 OBRAS COM DISTÂNCIA EM LINHA RETA ENTRE 300 m E 2 km
// ----------------------------------------------------------------------------------------------------
function straightDistanceMeters(first, second) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const deltaLatitude = toRadians(second.latitude - first.latitude);
  const deltaLongitude = toRadians(second.longitude - first.longitude);
  const halfChord = Math.sin(deltaLatitude / 2) ** 2 + Math.cos(toRadians(first.latitude)) * Math.cos(toRadians(second.latitude)) * Math.sin(deltaLongitude / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(halfChord));                  // fórmula de haversine, raio médio da Terra
}

const fitsTogether = (first, second) => {
  const meters = straightDistanceMeters(first, second);
  return meters >= 300 && meters <= 2000;                                 // longe o bastante para a ordem importar, perto o bastante para ir a pé
};

let chosen = null;
search: for (const a of candidates) {
  const near = candidates.filter((other) => other.id > a.id && fitsTogether(a, other));
  for (const b of near) for (const c of near) for (const d of near) {
    if (!(b.id < c.id && c.id < d.id)) continue;                          // cada grupo uma vez só
    if (fitsTogether(b, c) && fitsTogether(b, d) && fitsTogether(c, d)) { chosen = [a, b, c, d]; break search; }
  }
}

const pairs = [];
for (let i = 0; i < chosen.length; i++) for (let j = i + 1; j < chosen.length; j++) pairs.push({ de: chosen[i].id, para: chosen[j].id, metros_em_linha_reta: Math.round(straightDistanceMeters(chosen[i], chosen[j])) });

fs.writeFileSync(outputFile, JSON.stringify({ candidatas: candidates.length, escolhidas: chosen, distancias: pairs }, null, 2));
console.log(JSON.stringify({ candidatas: candidates.length, escolhidas: chosen, distancias: pairs }, null, 2));
