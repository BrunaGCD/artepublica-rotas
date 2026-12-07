// ====================================================================================================
//                 TESTE DA DEMO KEY NA ROUTES API (computeRoutes) PELO SERVIDOR, SEM NAVEGADOR
// ====================================================================================================
// Uso: node testar_rotas.mjs "<arquivo .env>" "<obras_escolhidas.json>" "<pasta de saída>" <nome do pedido>
// Cada execução manda UM pedido ao Google. A chave é lida do .env na hora e nunca é escrita nem mostrada.
import fs from "node:fs";
import path from "node:path";

const [envFile, worksFile, outputFolder, requestName] = process.argv.slice(2);
const maximumRequests = 20;                                               // limite de pedidos deste teste
const counterFile = path.join(outputFolder, "contador_de_pedidos.txt");   // conta os pedidos já feitos

// ----------------------------------------------------------------------------------------------------
//                                    LER A CHAVE SEM MOSTRAR
// ----------------------------------------------------------------------------------------------------
function readKey(file) {
  const line = fs.readFileSync(file, "utf8").split(/\r?\n/).find((text) => text.startsWith("GOOGLE_MAPS_API_WEB="));
  const key = (line ?? "").slice("GOOGLE_MAPS_API_WEB=".length).trim().replace(/^["']|["']$/g, "");   // tira aspas, se houver
  if (key === "") throw new Error("GOOGLE_MAPS_API_WEB vazia ou ausente no .env");
  return key;
}

const apiKey = readKey(envFile);

function withoutKey(text) {
  return String(text).split(apiKey).join("[CHAVE OMITIDA]");             // garantia extra: troca a chave, se ela aparecer
}

// ----------------------------------------------------------------------------------------------------
//                                    MONTAR OS PEDIDOS
// ----------------------------------------------------------------------------------------------------
const works = JSON.parse(fs.readFileSync(worksFile, "utf8")).escolhidas;
const byId = (id) => works.find((work) => work.id === id);
const waypoint = (id) => ({ location: { latLng: { latitude: byId(id).latitude, longitude: byId(id).longitude } } });

// Saída na obra 2, paradas 3 e 1 (de propósito fora da melhor ordem) e chegada na obra 9.
const basicMask = "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline";
const optimizedMask = `${basicMask},routes.optimizedIntermediateWaypointIndex`;

const requests = {
  carro_sem_paradas: { mask: basicMask, body: { origin: waypoint(2), destination: waypoint(9), travelMode: "DRIVE" } },
  ape_sem_paradas: { mask: basicMask, body: { origin: waypoint(2), destination: waypoint(9), travelMode: "WALK" } },
  ape_com_paradas: { mask: basicMask, body: { origin: waypoint(2), destination: waypoint(9), intermediates: [waypoint(3), waypoint(1)], travelMode: "WALK" } },
  ape_com_paradas_otimizado: { mask: optimizedMask, body: { origin: waypoint(2), destination: waypoint(9), intermediates: [waypoint(3), waypoint(1)], travelMode: "WALK", optimizeWaypointOrder: true } },
  carro_com_paradas_otimizado: { mask: optimizedMask, body: { origin: waypoint(2), destination: waypoint(9), intermediates: [waypoint(3), waypoint(1)], travelMode: "DRIVE", optimizeWaypointOrder: true } },
};

const chosenRequest = requests[requestName];
if (!chosenRequest) throw new Error(`pedido desconhecido: ${requestName}`);

// ----------------------------------------------------------------------------------------------------
//                                    MANDAR E REGISTRAR
// ----------------------------------------------------------------------------------------------------
const requestsSoFar = fs.existsSync(counterFile) ? Number(fs.readFileSync(counterFile, "utf8")) : 0;
if (requestsSoFar >= maximumRequests) throw new Error("limite de 20 pedidos atingido");
fs.writeFileSync(counterFile, String(requestsSoFar + 1));                 // conta antes de mandar, para nunca passar do limite

const record = { pedido_numero: requestsSoFar + 1, nome: requestName, quando: new Date().toISOString(), endereco: "POST https://routes.googleapis.com/directions/v2:computeRoutes", field_mask: chosenRequest.mask, corpo: chosenRequest.body };

try {
  const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": chosenRequest.mask },   // sem Referer: o pedido sai como servidor
    body: JSON.stringify(chosenRequest.body),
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
  } : null;
  record.resposta = answer;
} catch (error) {
  record.http = null;
  record.erro = { mensagem: withoutKey(error.message) };                  // erro de rede, sem resposta do Google
}

// ----------------------------------------------------------------------------------------------------
//                      CONFERIR QUE A CHAVE NÃO ESTÁ NA SAÍDA ANTES DE GRAVAR
// ----------------------------------------------------------------------------------------------------
const output = JSON.stringify(record, null, 2);
if (output.includes(apiKey)) throw new Error("a chave apareceu na saída; nada foi gravado");
fs.writeFileSync(path.join(outputFolder, `resposta_${String(record.pedido_numero).padStart(2, "0")}_${requestName}.json`), output);

const summary = { pedido_numero: record.pedido_numero, nome: requestName, http: record.http, erro: record.erro ? { status: record.erro.status, mensagem: record.erro.mensagem } : null, resumo: record.resumo };
console.log(withoutKey(JSON.stringify(summary, null, 2)));
