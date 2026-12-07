// ====================================================================================================
//                  BACKEND PARA TESTAR A TELA DO SITE, COM O GOOGLE FALSO OU CONTADO
// ====================================================================================================
// Uso, dentro de backend/:
//   node --env-file=.env scripts/serve_for_screen_test.ts fake                   Google falso
//   node --env-file=.env scripts/serve_for_screen_test.ts google_error           Google falso que sempre falha
//   node --env-file=.env scripts/serve_for_screen_test.ts real "<contador>" 20   Google real, até 20 pedidos
// O Google falso devolve linhas retas e números inventados, só para ver a tela funcionando sem gastar
// pedidos. Os roteiros ficam no mesmo arquivo do npm start (ou no ROUTES_FILE), então os roteiros guardados
// aqui ficam guardados.
import fs from "node:fs";                                                // contador dos pedidos reais
import path from "node:path";                                            // caminho do arquivo dos roteiros
import { serve } from "@hono/node-server";                               // põe o Hono para ouvir uma porta no Node.js
import { createApp } from "../src/api/app.ts";
import { createFileDatabase, defaultRoutesFile, readArtworksFromSite, siteFolder } from "../src/database/database.ts";
import { createGoogleCaller } from "../src/route_planning/google_caller.ts";
import { GoogleRoutesError, type CallGoogle, type GoogleFailureKind, type GoogleLeg, type GoogleRouteRequest, type Position } from "../src/route_planning/types.ts";

const [googleChoice, counterFile, maximumText] = process.argv.slice(2);
const adminPassword = process.env.ADMIN_PASSWORD ?? "";
const siteOrigin = process.env.SITE_ORIGIN ?? "http://localhost:8081";   // endereço do site do Expo na web
const port = Number(process.env.PORT ?? 8787);
const routesFile = path.resolve(process.env.ROUTES_FILE ?? defaultRoutesFile);   // padrão: backend/data/routes.json
const failureKinds: GoogleFailureKind[] = ["google_error", "google_daily_limit", "google_feature_refused"];

if (adminPassword.trim() === "") throw new Error("Falta ADMIN_PASSWORD no backend/.env.");   // só o nome, nunca o valor

// ----------------------------------------------------------------------------------------------------
//                          GOOGLE FALSO: LINHAS RETAS E NÚMEROS INVENTADOS
// ----------------------------------------------------------------------------------------------------
const fakeSpeedMetersPerSecond = { WALK: 1.3, BICYCLE: 4, DRIVE: 8 };    // velocidades inventadas, só para o tempo variar com o modo

function straightLineMeters(from: Position, to: Position) {
  const earthRadiusMeters = 6371000;
  const latitudeDifference = ((to.latitude - from.latitude) * Math.PI) / 180;
  const longitudeDifference = ((to.longitude - from.longitude) * Math.PI) / 180;
  const middleLatitude = (((to.latitude + from.latitude) / 2) * Math.PI) / 180;
  const x = longitudeDifference * Math.cos(middleLatitude);              // aproximação plana, boa para distâncias curtas
  return Math.sqrt(x * x + latitudeDifference * latitudeDifference) * earthRadiusMeters;
}

// Mesmo formato de traçado do Google (encoded polyline), para o site desenhar do mesmo jeito.
function encodeNumber(value: number) {
  let remaining = value < 0 ? ~(value << 1) : value << 1;               // o sinal vai no último bit
  let encoded = "";
  while (remaining >= 0x20) {
    encoded += String.fromCharCode((0x20 | (remaining & 0x1f)) + 63);   // blocos de 5 bits, com o bit de continuação
    remaining >>= 5;
  }
  return encoded + String.fromCharCode(remaining + 63);
}

function encodeStraightLine(from: Position, to: Position) {
  const fromLatitude = Math.round(from.latitude * 1e5);                  // o formato guarda 5 casas decimais
  const fromLongitude = Math.round(from.longitude * 1e5);
  const toLatitude = Math.round(to.latitude * 1e5);
  const toLongitude = Math.round(to.longitude * 1e5);
  return encodeNumber(fromLatitude) + encodeNumber(fromLongitude) + encodeNumber(toLatitude - fromLatitude) + encodeNumber(toLongitude - fromLongitude);
}

// Reordena as paradas do meio pela mais próxima em linha reta, só para a ordem mudar na tela.
function nearestFirstOrder(origin: Position, intermediates: Position[]) {
  const order: number[] = [];
  let current = origin;
  while (order.length < intermediates.length) {
    const remaining = intermediates.map((_, index) => index).filter((index) => !order.includes(index));
    const nearest = remaining.reduce((best, index) => (straightLineMeters(current, intermediates[index]) < straightLineMeters(current, intermediates[best]) ? index : best));
    order.push(nearest);
    current = intermediates[nearest];
  }
  return order;
}

const fakeGoogle: CallGoogle = async (request: GoogleRouteRequest) => {
  const intermediates = request.intermediates.map((waypoint) => waypoint.location.latLng);
  const order = request.optimizeWaypointOrder ? nearestFirstOrder(request.origin.location.latLng, intermediates) : intermediates.map((_, index) => index);
  const visitedPoints = [request.origin.location.latLng, ...order.map((index) => intermediates[index]), request.destination.location.latLng];

  const legs: GoogleLeg[] = [];
  for (let index = 0; index < visitedPoints.length - 1; index++) {
    const from = visitedPoints[index];
    const to = visitedPoints[index + 1];
    const distanceMeters = Math.round(straightLineMeters(from, to) * 1.3);   // 30% a mais, como se fosse pelas ruas
    const durationSeconds = Math.round(distanceMeters / fakeSpeedMetersPerSecond[request.travelMode]);
    legs.push({ distanceMeters, duration: `${durationSeconds}s`, polyline: { encodedPolyline: encodeStraightLine(from, to) } });
  }
  return request.optimizeWaypointOrder ? { legs, optimizedIntermediateWaypointIndex: order } : { legs };
};

// ----------------------------------------------------------------------------------------------------
//                                  QUAL GOOGLE O BACKEND USA
// ----------------------------------------------------------------------------------------------------
function chooseGoogle(): CallGoogle {
  if (googleChoice === "fake") return fakeGoogle;

  if (failureKinds.includes(googleChoice as GoogleFailureKind)) {
    return async () => { throw new GoogleRoutesError(googleChoice as GoogleFailureKind, `falha simulada: ${googleChoice}`); };
  }

  if (googleChoice === "real") {
    const apiKey = process.env.GOOGLE_MAPS_API_KEY ?? "";
    const maximumRequests = Number(maximumText);
    if (apiKey.trim() === "" || !counterFile || !Number.isInteger(maximumRequests) || maximumRequests <= 0) throw new Error("Para o Google real: chave no .env, o arquivo do contador e o limite de pedidos.");
    const realGoogle = createGoogleCaller(apiKey);
    return async (request, fieldMask) => {
      const requestsSoFar = fs.existsSync(counterFile) ? Number(fs.readFileSync(counterFile, "utf8")) : 0;
      if (requestsSoFar >= maximumRequests) throw new GoogleRoutesError("google_error", `limite de ${maximumRequests} pedidos do teste atingido`);   // a tela mostra a mensagem de erro
      fs.writeFileSync(counterFile, String(requestsSoFar + 1));          // conta antes de mandar
      console.log(`Pedido real ao Google: ${requestsSoFar + 1} de ${maximumRequests}`);
      return realGoogle(request, fieldMask);
    };
  }

  throw new Error("Escolha fake, real ou um tipo de falha: " + failureKinds.join(", "));
}

const callGoogle = chooseGoogle();
const database = createFileDatabase(routesFile, readArtworksFromSite(siteFolder));   // para aqui se um roteiro cita obra que sumiu
const app = createApp({ database, callGoogle, adminPassword, siteOrigin });

serve({ fetch: app.fetch, port, hostname: "127.0.0.1" }, (address) => {  // só este computador acessa
  console.log(`Backend de teste da tela em http://127.0.0.1:${address.port}, com o Google: ${googleChoice}`);
  console.log(`Roteiros guardados em ${routesFile}`);
  if (googleChoice === "fake") console.log("Google FALSO: os traçados são linhas retas e os números são inventados.");
});
