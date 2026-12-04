// ====================================================================================================
//                         AS DUAS REGRAS DAS POSIÇÕES QUE FICAM COM O CÓDIGO
// ====================================================================================================
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRoutePositions, positionsFor } from "../../src/database/route_positions.ts";

test("roteiro manual: toda obra tem posição, de 1 até o total, sem pular", () => {
  checkRoutePositions("manual", [1, 2, 3]);
  checkRoutePositions("manual", [3, 1, 2]);                              // a ordem da lista não importa
  assert.throws(() => checkRoutePositions("manual", [1, 3]), /sem pular/);
  assert.throws(() => checkRoutePositions("manual", [1, null]), /sem pular/);
  assert.throws(() => checkRoutePositions("manual", [1, 1]), /sem pular/);
  assert.throws(() => checkRoutePositions("manual", [0, 1]), /sem pular/);
});

test("roteiro sem ordem: nenhuma obra tem posição", () => {
  checkRoutePositions("unordered", [null, null]);
  assert.throws(() => checkRoutePositions("unordered", [null, 1]), /nenhuma obra/);
});

test("as posições saem da ordem escolhida no manual e ficam vazias no sem ordem", () => {
  assert.deepEqual(positionsFor("manual", [9, 3, 1]), [1, 2, 3]);
  assert.deepEqual(positionsFor("unordered", [9, 3, 1]), [null, null, null]);
});
