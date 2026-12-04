// ====================================================================================================
//                TESTES DO MÓDULO DE ROTEIROS, SEM SERVIDOR, BANCO NEM INTERNET
// ====================================================================================================
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import * as routePlanning from "../../src/route_planning/route_planning.ts";
import type { Stop } from "../../src/route_planning/types.ts";
import { answerInSentOrder, createFakeGoogle, fakeLeg } from "../fakes.ts";

const stops: Stop[] = [                                                  // quatro obras, na ordem escolhida por quem monta
  { artworkId: 1, latitude: -22.895707, longitude: -43.1912978 },
  { artworkId: 2, latitude: -22.899398, longitude: -43.201561 },
  { artworkId: 3, latitude: -22.898852, longitude: -43.183123 },
  { artworkId: 9, latitude: -22.90198, longitude: -43.184362 },
];
const userPosition = { latitude: -22.8966, longitude: -43.1806 };        // posição inventada da pessoa

const pointOf = (stop: { latitude: number; longitude: number }) => ({ location: { latLng: { latitude: stop.latitude, longitude: stop.longitude } } });
const manyStops = (total: number) => Array.from({ length: total }, (_, index) => ({ artworkId: index + 1, latitude: -22.9 - index / 1000, longitude: -43.18 }));

// ----------------------------------------------------------------------------------------------------
//                                       1. ROTEIRO MANUAL
// ----------------------------------------------------------------------------------------------------
describe("roteiro manual", () => {
  test("a prévia pede o traçado entre as obras, na ordem escolhida, sem posição inicial e no modo escolhido", async () => {
    const google = createFakeGoogle(() => ({ legs: [fakeLeg(10, 100), fakeLeg(20, 200), fakeLeg(30, 300)] }));
    const plannedRoute = await routePlanning.previewManualRoute(stops, "BICYCLE", google.callGoogle);

    assert.equal(google.requests.length, 1);
    const { request, fieldMask } = google.requests[0];
    assert.deepEqual(request.origin, pointOf(stops[0]));                 // começa na primeira obra
    assert.deepEqual(request.intermediates, [pointOf(stops[1]), pointOf(stops[2])]);
    assert.deepEqual(request.destination, pointOf(stops[3]));            // termina na última
    assert.equal(request.travelMode, "BICYCLE");
    assert.equal(request.optimizeWaypointOrder, false);                  // a ordem é de quem monta
    assert.ok(!fieldMask.includes("optimizedIntermediateWaypointIndex"));

    assert.deepEqual(plannedRoute.artworkOrder, [1, 2, 3, 9]);
    assert.equal(plannedRoute.startsAt, "first_artwork");
    assert.equal(plannedRoute.durationSeconds, 60);
    assert.equal(plannedRoute.distanceMeters, 600);
    assert.equal(plannedRoute.legs[1].encodedPolyline, "fake_polyline_20");
    assert.equal(plannedRoute.cutLeg, null);
  });

  test("o uso parte da posição da pessoa e segue a ordem guardada até a última obra", async () => {
    const google = createFakeGoogle(answerInSentOrder);
    const plannedRoute = await routePlanning.useManualRoute(stops, "WALK", userPosition, google.callGoogle);

    const { request } = google.requests[0];
    assert.deepEqual(request.origin, pointOf(userPosition));
    assert.deepEqual(request.intermediates, stops.slice(0, 3).map(pointOf));
    assert.deepEqual(request.destination, pointOf(stops[3]));
    assert.equal(request.optimizeWaypointOrder, false);
    assert.equal(plannedRoute.startsAt, "user_position");
    assert.deepEqual(plannedRoute.artworkOrder, [1, 2, 3, 9]);
    assert.equal(plannedRoute.legs[0].fromArtworkId, null);              // o primeiro trecho sai da pessoa
  });

  test("sem a posição da pessoa, o uso é igual à prévia", async () => {
    const google = createFakeGoogle(answerInSentOrder);
    const plannedRoute = await routePlanning.useManualRoute(stops, "DRIVE", null, google.callGoogle);
    assert.deepEqual(google.requests[0].request.origin, pointOf(stops[0]));
    assert.equal(plannedRoute.startsAt, "first_artwork");
  });
});

// ----------------------------------------------------------------------------------------------------
//                          2. ORDEM OTIMIZADA AO LADO DO ROTEIRO MANUAL
// ----------------------------------------------------------------------------------------------------
describe("ordem otimizada ao lado do roteiro manual", () => {
  test("usa as obras do roteiro, sem posição inicial, com um pedido para cada modo", async () => {
    const google = createFakeGoogle(answerInSentOrder);
    const optimizedOrders = await routePlanning.compareWithOptimizedOrder(stops, google.callGoogle);

    assert.deepEqual(google.requests.map(({ request }) => request.travelMode).sort(), ["BICYCLE", "DRIVE", "WALK"]);
    for (const { request, fieldMask } of google.requests) {
      assert.deepEqual(request.origin, pointOf(stops[0]));               // volta que parte de uma das obras
      assert.deepEqual(request.destination, pointOf(stops[0]));
      assert.deepEqual(request.intermediates, stops.slice(1).map(pointOf));
      assert.equal(request.optimizeWaypointOrder, true);
      assert.ok(fieldMask.includes("routes.optimizedIntermediateWaypointIndex"));   // obrigatório quando reordena
    }
    assert.deepEqual(Object.keys(optimizedOrders), ["WALK", "BICYCLE", "DRIVE"]);
    assert.equal(optimizedOrders.DRIVE.travelMode, "DRIVE");
  });
});

// ----------------------------------------------------------------------------------------------------
//                        3 E 4. ROTEIRO SEM ORDEM E O CORTE DA VOLTA
// ----------------------------------------------------------------------------------------------------
describe("corte da volta e roteiro sem ordem", () => {
  // Volta A(1) -> B(2) -> D(9) -> C(3) -> A(1). O trecho mais demorado (2 -> 9) não é o mais longo (9 -> 3).
  const loopAnswer = () => ({ legs: [fakeLeg(300, 900), fakeLeg(500, 400), fakeLeg(200, 1500), fakeLeg(250, 300)], optimizedIntermediateWaypointIndex: [0, 2, 1] });

  test("na montagem, corta o trecho mais demorado, e a ordem começa na obra logo depois do corte", async () => {
    const google = createFakeGoogle(loopAnswer);
    const plannedRoute = await routePlanning.optimizedOrderForAssembly(stops, "WALK", google.callGoogle);

    assert.deepEqual(plannedRoute.cutLeg, { fromArtworkId: 2, toArtworkId: 9, distanceMeters: 400, durationSeconds: 500 });
    assert.deepEqual(plannedRoute.artworkOrder, [9, 3, 1, 2]);
    assert.equal(plannedRoute.durationSeconds, 200 + 250 + 300);         // só os trechos que ficaram
    assert.equal(plannedRoute.distanceMeters, 1500 + 300 + 900);
    assert.equal(plannedRoute.legs.length, 3);
  });

  test("a prévia do roteiro sem ordem é a ordem otimizada da montagem", async () => {
    const google = createFakeGoogle(loopAnswer);
    const plannedRoute = await routePlanning.previewUnorderedRoute(stops, "WALK", google.callGoogle);
    assert.deepEqual(google.requests[0].request.origin, google.requests[0].request.destination);
    assert.deepEqual(plannedRoute.artworkOrder, [9, 3, 1, 2]);
  });

  test("no uso, a volta parte da pessoa e o corte é sempre o trecho que volta até ela", async () => {
    // Volta pessoa -> 3 -> 1 -> 9 -> 2 -> pessoa. O último trecho não é o mais demorado, e mesmo assim é o cortado.
    const google = createFakeGoogle(() => ({ legs: [fakeLeg(100, 100), fakeLeg(900, 900), fakeLeg(100, 100), fakeLeg(100, 100), fakeLeg(50, 50)], optimizedIntermediateWaypointIndex: [2, 0, 3, 1] }));
    const plannedRoute = await routePlanning.useUnorderedRoute(stops, "BICYCLE", userPosition, google.callGoogle);

    const { request } = google.requests[0];
    assert.deepEqual(request.origin, pointOf(userPosition));
    assert.deepEqual(request.destination, pointOf(userPosition));
    assert.deepEqual(request.intermediates, stops.map(pointOf));         // todas as obras no meio
    assert.equal(request.optimizeWaypointOrder, true);
    assert.deepEqual(plannedRoute.cutLeg, { fromArtworkId: 2, toArtworkId: null, distanceMeters: 50, durationSeconds: 50 });
    assert.deepEqual(plannedRoute.artworkOrder, [3, 1, 9, 2]);
    assert.equal(plannedRoute.startsAt, "user_position");
    assert.equal(plannedRoute.durationSeconds, 1200);
  });

  test("sem a posição da pessoa, o uso do roteiro sem ordem usa a volta da prévia", async () => {
    const google = createFakeGoogle(loopAnswer);
    const plannedRoute = await routePlanning.useUnorderedRoute(stops, "WALK", null, google.callGoogle);
    assert.deepEqual(google.requests[0].request.origin, pointOf(stops[0]));
    assert.deepEqual(plannedRoute.artworkOrder, [9, 3, 1, 2]);
  });

  test("uma resposta com trechos faltando é recusada", async () => {
    const google = createFakeGoogle(() => ({ legs: [fakeLeg(1, 1)], optimizedIntermediateWaypointIndex: [0, 2, 1] }));
    await assert.rejects(routePlanning.optimizedOrderForAssembly(stops, "WALK", google.callGoogle), /formato diferente/);
  });
});

// ----------------------------------------------------------------------------------------------------
//                                         5. LIMITES
// ----------------------------------------------------------------------------------------------------
describe("limites de obras", () => {
  test("recusa 26 obras e 1 obra em todos os pedidos", async () => {
    const google = createFakeGoogle(answerInSentOrder);
    for (const total of [1, 26]) {
      await assert.rejects(routePlanning.previewManualRoute(manyStops(total), "WALK", google.callGoogle), RangeError);
      await assert.rejects(routePlanning.useManualRoute(manyStops(total), "WALK", userPosition, google.callGoogle), RangeError);
      await assert.rejects(routePlanning.optimizedOrderForAssembly(manyStops(total), "WALK", google.callGoogle), RangeError);
      await assert.rejects(routePlanning.useUnorderedRoute(manyStops(total), "WALK", userPosition, google.callGoogle), RangeError);
    }
    assert.equal(google.requests.length, 0);                             // nada foi pedido ao Google
  });

  test("aceita 25 obras nos dois roteiros, inclusive no uso do sem ordem, com 25 paradas no meio", async () => {
    const google = createFakeGoogle(answerInSentOrder);
    await routePlanning.previewManualRoute(manyStops(25), "WALK", google.callGoogle);
    await routePlanning.useManualRoute(manyStops(25), "WALK", userPosition, google.callGoogle);
    await routePlanning.optimizedOrderForAssembly(manyStops(25), "WALK", google.callGoogle);
    const used = await routePlanning.useUnorderedRoute(manyStops(25), "WALK", userPosition, google.callGoogle);
    assert.equal(google.requests[3].request.intermediates.length, 25);
    assert.equal(used.artworkOrder.length, 25);
  });
});
