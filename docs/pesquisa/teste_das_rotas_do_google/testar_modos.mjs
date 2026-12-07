// ====================================================================================================
//        TESTE DOS MODOS BICICLETA E CARRO COM REORDENAÇÃO NA ROUTES API (computeRoutes), PELO SERVIDOR
// ====================================================================================================
// Adaptado do testar_rotas.mjs.
// Uso: node testar_modos.mjs "<arquivo .env>" "<obras_escolhidas.json>" "<pasta de saída>" "<pasta do contador>" <nome do pedido>
// Cada execução manda UM pedido ao Google. A chave é lida do .env na hora e nunca é escrita nem mostrada.
import fs from "node:fs";
import path from "node:path";

const [envFile, worksFile, outputFolder, counterFolder, requestName] = process.argv.slice(2);
const maximumRequests = 12;                                               // limite de pedidos deste teste
const counterFile = path.join(counterFolder, "contador_de_pedidos_modos.txt");

// ----------------------------------------------------------------------------------------------------
//                                    LER A CHAVE SEM MOSTRAR
// ----------------------------------------------------------------------------------------------------
function readKey(file) {
  const line = fs.readFileSync(file, "utf8").split(/\r?\n/).find((text) => text.startsWith("GOOGLE_MAPS_API_WEB="));
  const key = (line ?? "").slice("GOOGLE_MAPS_API_WEB=".length).trim().replace(/^["']|["']$/g, "");
  if (key === "") throw new Error("GOOGLE_MAPS_API_WEB vazia ou ausente no .env");
  return key;
}

const apiKey = readKey(envFile);

function withoutKey(text) {
  return String(text).split(apiKey).join("[CHAVE OMITIDA]");
}

// ----------------------------------------------------------------------------------------------------
//                                    MONTAR OS PEDIDOS
// ----------------------------------------------------------------------------------------------------
const works = JSON.parse(fs.readFileSync(worksFile, "utf8")).escolhidas;
const byId = (id) => works.find((work) => work.id === id);
const waypoint = (id) => ({ location: { latLng: { latitude: byId(id).latitude, longitude: byId(id).longitude } } });

const mask = "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.optimizedIntermediateWaypointIndex";

// Par A: saída na obra 2, chegada na 9, paradas 3 e 1 (a ordem pior pelas distâncias em linha reta).
// Par B: saída na obra 1, chegada na 2, paradas 9 e 3 (a ordem pior: 1-9-3-2 dá 3.256 m em linha reta, 1-3-9-2 dá 3.062 m).
const pairA = { origin: waypoint(2), destination: waypoint(9), intermediates: [waypoint(3), waypoint(1)] };
const pairB = { origin: waypoint(1), destination: waypoint(2), intermediates: [waypoint(9), waypoint(3)] };

const requests = {
  bicicleta_par_a_otimizado: { ...pairA, travelMode: "BICYCLE", optimizeWaypointOrder: true },
  carro_par_a_otimizado: { ...pairA, travelMode: "DRIVE", optimizeWaypointOrder: true },
  bicicleta_par_b_otimizado: { ...pairB, travelMode: "BICYCLE", optimizeWaypointOrder: true },
  carro_par_b_otimizado: { ...pairB, travelMode: "DRIVE", optimizeWaypointOrder: true },
  ape_par_b_otimizado: { ...pairB, travelMode: "WALK", optimizeWaypointOrder: true },
};

const body = requests[requestName];
if (!body) throw new Error(`pedido desconhecido: ${requestName}`);

// ----------------------------------------------------------------------------------------------------
//                                    MANDAR E REGISTRAR
// ----------------------------------------------------------------------------------------------------
const requestsSoFar = fs.existsSync(counterFile) ? Number(fs.readFileSync(counterFile, "utf8")) : 0;
if (requestsSoFar >= maximumRequests) throw new Error("limite de 12 pedidos atingido");
fs.writeFileSync(counterFile, String(requestsSoFar + 1));                 // conta antes de mandar

const record = { teste: "modos", pedido_numero: requestsSoFar + 1, nome: requestName, quando: new Date().toISOString(), endereco: "POST https://routes.googleapis.com/directions/v2:computeRoutes", field_mask: mask, corpo: body };

try {
  const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": mask },   // sem Referer: sai como servidor
    body: JSON.stringify(body),
  });
  const text = await response.text();
  let answer;
  try { answer = JSON.parse(text); } catch { answer = { texto_cru: text }; }
  const route = answer.routes?.[0];
  record.http = response.status;
  record.erro = answer.error ? { codigo: answer.error.code, status: answer.error.status, mensagem: answer.error.message, detalhes: answer.error.details } : null;
  record.resumo = route ? {
    distancia_metros: route.distanceMeters ?? null,
    duracao: route.duration ?? null,
    veio_tracado: typeof route.polyline?.encodedPolyline === "string" && route.polyline.encodedPolyline.length > 0,
    tamanho_do_tracado: route.polyline?.encodedPolyline?.length ?? 0,
    ordem_otimizada: route.optimizedIntermediateWaypointIndex ?? null,
  } : (answer.routes === undefined && !answer.error ? "resposta sem rotas" : null);
  record.resposta = answer;
} catch (error) {
  record.http = null;
  record.erro = { mensagem: withoutKey(error.message) };
}

// ----------------------------------------------------------------------------------------------------
//                      CONFERIR QUE A CHAVE NÃO ESTÁ NA SAÍDA ANTES DE GRAVAR
// ----------------------------------------------------------------------------------------------------
const output = JSON.stringify(record, null, 2);
if (output.includes(apiKey)) throw new Error("a chave apareceu na saída; nada foi gravado");
fs.writeFileSync(path.join(outputFolder, `resposta_modos_${String(record.pedido_numero).padStart(2, "0")}_${requestName}.json`), output);

const summary = { pedido_numero: record.pedido_numero, nome: requestName, http: record.http, erro: record.erro ? { status: record.erro.status, mensagem: record.erro.mensagem } : null, resumo: record.resumo };
console.log(withoutKey(JSON.stringify(summary, null, 2)));
