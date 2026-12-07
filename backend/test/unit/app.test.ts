// ====================================================================================================
//        TESTES DOS ENDEREÇOS DO BACKEND, SEM ABRIR O SERVIDOR, COM GOOGLE E BANCO FALSOS
// ====================================================================================================
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createApp } from "../../src/api/app.ts";
import type { CallGoogle, GoogleFailureKind } from "../../src/route_planning/types.ts";
import { answerInSentOrder, createFakeDatabase, createFakeGoogle, failingGoogle } from "../fakes.ts";

const adminPassword = "senha-de-teste";                                  // senha só dos testes
const siteOrigin = "http://localhost:8081";

function buildApp(callGoogle: CallGoogle = createFakeGoogle(answerInSentOrder).callGoogle) {
  const fakeDatabase = createFakeDatabase();
  const app = createApp({ database: fakeDatabase.database, callGoogle, adminPassword, siteOrigin });
  return { app, ...fakeDatabase };
}

function send(app: ReturnType<typeof createApp>, method: string, path: string, body?: unknown, password?: string) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (password !== undefined) headers["X-Admin-Password"] = password;
  return app.request(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

const manualRoute = { name: "Do mais antigo ao mais recente", orderMethod: "manual", artworkIds: [3, 1, 2] };
const idsUpTo = (total: number) => Array.from({ length: total }, (_, index) => index + 1);

// ----------------------------------------------------------------------------------------------------
//                                          7. SENHA
// ----------------------------------------------------------------------------------------------------
describe("senha de administrador", () => {
  const assemblyRequests = [
    ["POST", "/routes", manualRoute],
    ["PUT", "/routes/1", manualRoute],
    ["POST", "/assembly/manual-preview", { artworkIds: [1, 2], travelMode: "WALK" }],
    ["POST", "/assembly/optimized-comparison", { artworkIds: [1, 2] }],
    ["POST", "/assembly/unordered-preview", { artworkIds: [1, 2], travelMode: "WALK" }],
  ] as const;

  for (const [method, path, body] of assemblyRequests) {
    test(`${method} ${path} recusa sem a senha e com a senha errada`, async () => {
      const { app, writes } = buildApp();
      assert.equal((await send(app, method, path, body)).status, 401);
      assert.equal((await send(app, method, path, body, "senha-errada")).status, 401);
      assert.deepEqual(writes, []);
    });
  }

  test("com a senha certa, a montagem funciona", async () => {
    const { app, writes } = buildApp();
    assert.equal((await send(app, "POST", "/routes", manualRoute, adminPassword)).status, 201);
    assert.equal((await send(app, "PUT", "/routes/1", { ...manualRoute, name: "Novo nome" }, adminPassword)).status, 200);
    assert.equal((await send(app, "POST", "/assembly/manual-preview", { artworkIds: [1, 2], travelMode: "WALK" }, adminPassword)).status, 200);
    assert.deepEqual(writes, ["create 1", "update 1"]);
  });

  test("a conferência da senha responde ok com a senha certa e 401 sem ela ou com a errada", async () => {
    const { app, writes } = buildApp();
    const rightPassword = await send(app, "POST", "/assembly/check-password", undefined, adminPassword);
    assert.equal(rightPassword.status, 200);
    assert.deepEqual(await rightPassword.json(), { ok: true });
    assert.equal((await send(app, "POST", "/assembly/check-password", undefined, "senha-errada")).status, 401);
    assert.equal((await send(app, "POST", "/assembly/check-password")).status, 401);
    assert.deepEqual(writes, []);                                        // conferir a senha não grava nada
  });

  test("usar e ver roteiros não pede senha", async () => {
    const { app } = buildApp();
    await send(app, "POST", "/routes", manualRoute, adminPassword);
    assert.equal((await send(app, "POST", "/routes/1/use", { travelMode: "WALK" })).status, 200);
    assert.equal((await send(app, "GET", "/routes")).status, 200);
    assert.equal((await send(app, "GET", "/routes/1")).status, 200);
    assert.equal((await send(app, "GET", "/artworks")).status, 200);
  });
});

// ----------------------------------------------------------------------------------------------------
//                               ROTEIROS GUARDADOS E O QUE É DEVOLVIDO
// ----------------------------------------------------------------------------------------------------
describe("roteiros e respostas", () => {
  test("guarda o roteiro manual na ordem escolhida e o sem ordem sem posições", async () => {
    const { app } = buildApp();
    const manual = await (await send(app, "POST", "/routes", manualRoute, adminPassword)).json();
    assert.deepEqual(manual.route.artworks.map((artwork: { id: number; position: number }) => [artwork.id, artwork.position]), [[3, 1], [1, 2], [2, 3]]);
    const unordered = await (await send(app, "POST", "/routes", { ...manualRoute, orderMethod: "unordered" }, adminPassword)).json();
    assert.ok(unordered.route.artworks.every((artwork: { position: null }) => artwork.position === null));
  });

  test("a lista de obras só tem as que podem entrar em roteiros", async () => {
    const { app } = buildApp();
    const answer = await (await send(app, "GET", "/artworks")).json();
    assert.equal(answer.artworks.length, 30);
    assert.ok(answer.artworks.every((artwork: { routeEligible: boolean }) => artwork.routeEligible));
  });

  test("o uso do roteiro manual segue a ordem guardada e avisa quando não tem a posição", async () => {
    const google = createFakeGoogle(answerInSentOrder);
    const { app } = buildApp(google.callGoogle);
    await send(app, "POST", "/routes", manualRoute, adminPassword);
    const answer = await (await send(app, "POST", "/routes/1/use", { travelMode: "WALK" })).json();
    assert.deepEqual(answer.plannedRoute.artworkOrder, [3, 1, 2]);
    assert.deepEqual(answer.warnings.map((warning: { code: string }) => warning.code), ["beta_walk_bicycle", "without_user_position"]);
  });

  test("o uso com a posição da pessoa parte dela", async () => {
    const google = createFakeGoogle(answerInSentOrder);
    const { app } = buildApp(google.callGoogle);
    await send(app, "POST", "/routes", { ...manualRoute, orderMethod: "unordered" }, adminPassword);
    const answer = await (await send(app, "POST", "/routes/1/use", { travelMode: "DRIVE", userPosition: { latitude: -22.9, longitude: -43.18 } })).json();
    assert.equal(answer.plannedRoute.startsAt, "user_position");
    assert.deepEqual(google.requests[0].request.origin, { location: { latLng: { latitude: -22.9, longitude: -43.18 } } });
  });

  test("a comparação faz um pedido por modo e não grava nada; nem as prévias, nem o uso", async () => {
    const google = createFakeGoogle(answerInSentOrder);
    const { app, writes } = buildApp(google.callGoogle);
    await send(app, "POST", "/routes", manualRoute, adminPassword);
    const writesAfterSaving = [...writes];

    const comparison = await (await send(app, "POST", "/assembly/optimized-comparison", { artworkIds: [3, 1, 2] }, adminPassword)).json();
    assert.deepEqual(Object.keys(comparison.optimizedOrders), ["WALK", "BICYCLE", "DRIVE"]);
    await send(app, "POST", "/assembly/unordered-preview", { artworkIds: [3, 1, 2], travelMode: "WALK" }, adminPassword);
    await send(app, "POST", "/routes/1/use", { travelMode: "WALK" });

    assert.equal(google.requests.length, 5);                             // 3 da comparação, 1 da prévia e 1 do uso
    assert.deepEqual(writes, writesAfterSaving);                         // nada novo foi gravado
  });

  test("uma obra bloqueada depois de entrar continua no roteiro, com aviso, e uma nova bloqueada é recusada", async () => {
    const { app, routes } = buildApp();
    routes.set(1, { name: "Antigo", orderMethod: "manual", artworkIds: [1, 100] });   // a 100 foi bloqueada depois
    const opened = await (await send(app, "GET", "/routes/1")).json();
    assert.deepEqual(opened.warnings.find((warning: { code: string }) => warning.code === "blocked_artworks").artworkIds, [100]);
    assert.equal((await send(app, "PUT", "/routes/1", { name: "Antigo", orderMethod: "manual", artworkIds: [100, 2] }, adminPassword)).status, 200);
    assert.equal((await send(app, "POST", "/routes", { name: "Novo", orderMethod: "manual", artworkIds: [1, 100] }, adminPassword)).status, 400);
  });

  test("o CORS só autoriza o site local", async () => {
    const { app } = buildApp();
    const fromSite = await app.request("/routes", { headers: { Origin: siteOrigin } });
    const fromOtherSite = await app.request("/routes", { headers: { Origin: "https://outro-site.example" } });
    assert.equal(fromSite.headers.get("Access-Control-Allow-Origin"), siteOrigin);
    assert.notEqual(fromOtherSite.headers.get("Access-Control-Allow-Origin"), "https://outro-site.example");
  });
});

// ----------------------------------------------------------------------------------------------------
//                                   5 E 6. LIMITES E DADOS INVÁLIDOS
// ----------------------------------------------------------------------------------------------------
describe("limites e dados inválidos", () => {
  test("recusa 26 obras e aceita 25 nos dois roteiros", async () => {
    const { app } = buildApp();
    for (const orderMethod of ["manual", "unordered"]) {
      assert.equal((await send(app, "POST", "/routes", { name: "Grande", orderMethod, artworkIds: idsUpTo(26) }, adminPassword)).status, 400);
      assert.equal((await send(app, "POST", "/routes", { name: "Grande", orderMethod, artworkIds: idsUpTo(25) }, adminPassword)).status, 201);
    }
  });

  const invalidRoutes = [
    { name: "", orderMethod: "manual", artworkIds: [1, 2] },             // sem nome
    { name: "R", orderMethod: "circular", artworkIds: [1, 2] },          // tipo que não existe
    { name: "R", orderMethod: "manual", artworkIds: [1, 1] },            // obra repetida
    { name: "R", orderMethod: "manual", artworkIds: ["1", "2"] },        // IDs em texto
    { name: "R", orderMethod: "manual", artworkIds: [1] },               // uma obra só
    { name: "R", orderMethod: "manual", artworkIds: [1, 999] },          // obra que não existe
    { name: "R", orderMethod: "manual", artworkIds: [1, 101] },          // obra bloqueada
    [1, 2],                                                              // lista no lugar do objeto
  ];

  for (const [index, body] of invalidRoutes.entries()) {
    test(`recusa o roteiro inválido ${index + 1}`, async () => {
      const { app, writes } = buildApp();
      const response = await send(app, "POST", "/routes", body, adminPassword);
      assert.equal(response.status, 400);
      assert.equal((await response.json()).error.code, "invalid_data");
      assert.deepEqual(writes, []);
    });
  }

  test("recusa JSON quebrado, modo desconhecido, posição fora do planeta e obra sem coordenada", async () => {
    const { app } = buildApp();
    await send(app, "POST", "/routes", manualRoute, adminPassword);
    const brokenJson = await app.request("/routes/1/use", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{" });
    assert.equal(brokenJson.status, 400);
    assert.equal((await send(app, "POST", "/routes/1/use", { travelMode: "BIKE" })).status, 400);
    assert.equal((await send(app, "POST", "/routes/1/use", { travelMode: "WALK", userPosition: { latitude: 200, longitude: 0 } })).status, 400);
    assert.equal((await send(app, "POST", "/assembly/manual-preview", { artworkIds: [1, 101], travelMode: "WALK" }, adminPassword)).status, 400);
    assert.equal((await send(app, "GET", "/routes/abc")).status, 400);
    assert.equal((await send(app, "GET", "/routes/77")).status, 404);
  });
});

// ----------------------------------------------------------------------------------------------------
//                                     8. FALHA DO GOOGLE
// ----------------------------------------------------------------------------------------------------
describe("falha do Google", () => {
  const kinds: GoogleFailureKind[] = ["google_error", "google_daily_limit", "google_feature_refused"];

  for (const kind of kinds) {
    test(`${kind}: o site recebe um erro claro, e o roteiro guardado não muda`, async () => {
      const { app, routes, writes } = buildApp(failingGoogle(kind).callGoogle);
      routes.set(1, { name: "Guardado", orderMethod: "manual", artworkIds: [1, 2, 3] });
      const routeBefore = structuredClone(routes.get(1));

      const useResponse = await send(app, "POST", "/routes/1/use", { travelMode: "WALK" });
      const previewResponse = await send(app, "POST", "/assembly/manual-preview", { artworkIds: [1, 2], travelMode: "WALK" }, adminPassword);

      for (const response of [useResponse, previewResponse]) {
        assert.equal(response.status, 502);
        const answer = await response.json();
        assert.equal(answer.error.code, kind);
        assert.match(answer.error.message, /roteiro guardado não mudou/);
      }
      assert.deepEqual(routes.get(1), routeBefore);
      assert.deepEqual(writes, []);
    });
  }
});
