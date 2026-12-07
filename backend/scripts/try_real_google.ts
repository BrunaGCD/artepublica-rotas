// ====================================================================================================
//                TESTE REAL COM O GOOGLE, PELO BACKEND INTEIRO, COM OS PEDIDOS CONTADOS
// ====================================================================================================
// Uso: node --env-file=.env scripts/try_real_google.ts "<arquivo do contador>" "<arquivo do resumo>"
// Faz 7 pedidos ao Google: prévia do manual (1), comparação (3), prévia do sem ordem (1) e o uso
// dos dois roteiros com uma posição inventada (2). Para antes de passar de 15 pedidos.
// O resumo não tem a chave e fica fora do repositório. O contador é o mesmo entre execuções.
import fs from "node:fs";                                                // contador e resumo
import { createApp } from "../src/api/app.ts";
import { createFileDatabase, defaultRoutesFile, readArtworksFromSite, siteFolder } from "../src/database/database.ts";
import { createGoogleCaller } from "../src/route_planning/google_caller.ts";
import type { CallGoogle, PlannedRoute } from "../src/route_planning/types.ts";

const [counterFile, summaryFile] = process.argv.slice(2);
const maximumRequests = 15;                                              // limite da tarefa
const apiKey = process.env.GOOGLE_MAPS_API_KEY ?? "";
const adminPassword = process.env.ADMIN_PASSWORD ?? "";
if (!counterFile || !summaryFile || apiKey === "" || adminPassword === "") throw new Error("Faltam os dois arquivos ou a chave e a senha no .env.");

// ----------------------------------------------------------------------------------------------------
//                                 GOOGLE DE VERDADE, COM CONTADOR
// ----------------------------------------------------------------------------------------------------
const realGoogle = createGoogleCaller(apiKey);
const countedGoogle: CallGoogle = async (request, fieldMask) => {
  const requestsSoFar = fs.existsSync(counterFile) ? Number(fs.readFileSync(counterFile, "utf8")) : 0;
  if (requestsSoFar >= maximumRequests) throw new Error(`Limite de ${maximumRequests} pedidos ao Google atingido.`);
  fs.writeFileSync(counterFile, String(requestsSoFar + 1));              // conta antes de mandar
  return realGoogle(request, fieldMask);
};

const routesFile = process.env.ROUTES_FILE ?? defaultRoutesFile;         // padrão: backend/data/routes.json
const database = createFileDatabase(routesFile, readArtworksFromSite(siteFolder));
const app = createApp({ database, callGoogle: countedGoogle, adminPassword, siteOrigin: "http://localhost:8081" });

async function send(method: string, path: string, body: unknown, withPassword: boolean) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (withPassword) headers["X-Admin-Password"] = adminPassword;
  const response = await app.request(path, { method, headers, body: JSON.stringify(body) });
  return { status: response.status, answer: await response.json() };
}

function describeRoute(plannedRoute: PlannedRoute) {
  return {
    modo: plannedRoute.travelMode, parte_de: plannedRoute.startsAt, ordem: plannedRoute.artworkOrder,
    segundos: plannedRoute.durationSeconds, metros: plannedRoute.distanceMeters,
    trechos: plannedRoute.legs.map((leg) => ({ de: leg.fromArtworkId ?? "pessoa", para: leg.toArtworkId ?? "pessoa", segundos: leg.durationSeconds, metros: leg.distanceMeters, caracteres_do_tracado: leg.encodedPolyline.length })),
    trecho_cortado: plannedRoute.cutLeg,
  };
}

// ----------------------------------------------------------------------------------------------------
//                          ROTEIROS DE TESTE (CRIADOS SÓ NA PRIMEIRA VEZ)
// ----------------------------------------------------------------------------------------------------
const testArtworks = [1, 2, 3, 9];                                       // as 4 obras do teste da Demo Key, em ordem de ID
const userPosition = { latitude: -22.8966, longitude: -43.1806 };        // posição inventada, perto das obras

async function routeIdNamed(name: string, orderMethod: string) {
  const existing = (await database.listRoutes()).find((route) => route.name === name);
  if (existing) return existing.id;
  const created = await send("POST", "/routes", { name, orderMethod, artworkIds: testArtworks }, true);
  return created.answer.route.id as number;
}

const manualRouteId = await routeIdNamed("Teste real, manual", "manual");
const unorderedRouteId = await routeIdNamed("Teste real, sem ordem", "unordered");

// ----------------------------------------------------------------------------------------------------
//                                      OS PEDIDOS
// ----------------------------------------------------------------------------------------------------
const summary: Record<string, unknown> = { quando: new Date().toISOString() };

const manualPreview = await send("POST", "/assembly/manual-preview", { artworkIds: testArtworks, travelMode: "WALK" }, true);
summary.previa_do_manual = { http: manualPreview.status, erro: manualPreview.answer.error ?? null, ...(manualPreview.answer.plannedRoute ? describeRoute(manualPreview.answer.plannedRoute) : {}) };

const comparison = await send("POST", "/assembly/optimized-comparison", { artworkIds: testArtworks }, true);
summary.comparacao = { http: comparison.status, erro: comparison.answer.error ?? null, ...(comparison.answer.optimizedOrders ? Object.fromEntries(Object.entries(comparison.answer.optimizedOrders).map(([mode, plannedRoute]) => [mode, describeRoute(plannedRoute as PlannedRoute)])) : {}) };

const unorderedPreview = await send("POST", "/assembly/unordered-preview", { artworkIds: testArtworks, travelMode: "WALK" }, true);
summary.previa_do_sem_ordem = { http: unorderedPreview.status, erro: unorderedPreview.answer.error ?? null, ...(unorderedPreview.answer.plannedRoute ? describeRoute(unorderedPreview.answer.plannedRoute) : {}) };

const manualUse = await send("POST", `/routes/${manualRouteId}/use`, { travelMode: "WALK", userPosition }, false);
summary.uso_do_manual = { http: manualUse.status, erro: manualUse.answer.error ?? null, ...(manualUse.answer.plannedRoute ? describeRoute(manualUse.answer.plannedRoute) : {}) };

const unorderedUse = await send("POST", `/routes/${unorderedRouteId}/use`, { travelMode: "BICYCLE", userPosition }, false);
summary.uso_do_sem_ordem = { http: unorderedUse.status, erro: unorderedUse.answer.error ?? null, ...(unorderedUse.answer.plannedRoute ? describeRoute(unorderedUse.answer.plannedRoute) : {}) };

summary.pedidos_ao_google_no_contador = Number(fs.readFileSync(counterFile, "utf8"));

const output = JSON.stringify(summary, null, 2);
if (output.includes(apiKey)) throw new Error("A chave apareceu no resumo; nada foi gravado.");   // a senha só vai no cabeçalho do pedido local, nunca na resposta
fs.writeFileSync(summaryFile, output);
console.log(output);
