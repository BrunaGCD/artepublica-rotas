// ====================================================================================================
//            TESTES DA FUNÇÃO QUE CHAMA O GOOGLE, COM UM fetch FALSO (SEM INTERNET)
// ====================================================================================================
import assert from "node:assert/strict";
import { test } from "node:test";
import { createGoogleCaller } from "../../src/route_planning/google_caller.ts";
import { GoogleRoutesError, type GoogleRouteRequest } from "../../src/route_planning/types.ts";

const fakeKey = "chave-falsa-de-teste";                                  // nunca é a chave de verdade
const point = { location: { latLng: { latitude: -22.9, longitude: -43.18 } } };
const request: GoogleRouteRequest = { origin: point, destination: point, intermediates: [], travelMode: "WALK", optimizeWaypointOrder: false };

function fetchAnswering(httpStatus: number, body: unknown) {
  const sentRequests: RequestInit[] = [];
  const fetchFunction = (async (_address: string, init: RequestInit) => {
    sentRequests.push(init);
    return new Response(JSON.stringify(body), { status: httpStatus });
  }) as typeof fetch;
  return { fetchFunction, sentRequests };
}

test("manda a chave e a máscara só nos cabeçalhos e devolve a primeira rota", async () => {
  const { fetchFunction, sentRequests } = fetchAnswering(200, { routes: [{ legs: [{ duration: "10s" }] }] });
  const route = await createGoogleCaller(fakeKey, fetchFunction)(request, "routes.legs.duration");
  assert.deepEqual(route, { legs: [{ duration: "10s" }] });
  const headers = sentRequests[0].headers as Record<string, string>;
  assert.equal(headers["X-Goog-Api-Key"], fakeKey);
  assert.equal(headers["X-Goog-FieldMask"], "routes.legs.duration");
  assert.ok(!String(sentRequests[0].body).includes(fakeKey));            // a chave não vai no corpo
});

const failures = [
  { httpStatus: 429, googleStatus: "RESOURCE_EXHAUSTED", kind: "google_daily_limit" },
  { httpStatus: 403, googleStatus: "PERMISSION_DENIED", kind: "google_feature_refused" },
  { httpStatus: 500, googleStatus: "INTERNAL", kind: "google_error" },
];

for (const { httpStatus, googleStatus, kind } of failures) {
  test(`HTTP ${httpStatus} vira a falha ${kind}, sem a chave na mensagem`, async () => {
    const { fetchFunction } = fetchAnswering(httpStatus, { error: { code: httpStatus, status: googleStatus, message: `erro com ${fakeKey} no texto` } });
    await assert.rejects(createGoogleCaller(fakeKey, fetchFunction)(request, "routes.legs.duration"), (error: unknown) => {
      assert.ok(error instanceof GoogleRoutesError);
      assert.equal(error.kind, kind);
      assert.ok(!error.message.includes(fakeKey));                       // a chave foi tirada da mensagem
      return true;
    });
  });
}

test("falha de rede e resposta sem rota viram google_error", async () => {
  const networkFailure = (async () => { throw new TypeError("fetch failed"); }) as typeof fetch;
  await assert.rejects(createGoogleCaller(fakeKey, networkFailure)(request, "x"), (error: unknown) => error instanceof GoogleRoutesError && error.kind === "google_error");
  const { fetchFunction } = fetchAnswering(200, {});                     // o Google devolve {} quando não acha caminho
  await assert.rejects(createGoogleCaller(fakeKey, fetchFunction)(request, "x"), (error: unknown) => error instanceof GoogleRoutesError && error.kind === "google_error");
});
