// ====================================================================================================
//                               POSIÇÃO DE CADA OBRA NUM ROTEIRO
// ====================================================================================================
import assert from "node:assert/strict";
import { test } from "node:test";
import { positionsFor } from "../../src/database/route_positions.ts";

test("as posições saem da ordem escolhida no manual e ficam vazias no sem ordem", () => {
  assert.deepEqual(positionsFor("manual", [9, 3, 1]), [1, 2, 3]);
  assert.deepEqual(positionsFor("unordered", [9, 3, 1]), [null, null, null]);
});
