// ====================================================================================================
//            TESTE DE INTEGRAÇÃO COM O BANCO DO DOCKER (npm run test:integration)
// ====================================================================================================
// Cria as tabelas se faltarem, importa as obras duas vezes e confere os números do ADR 003, as regras
// do banco e a parte de acesso. Os roteiros criados aqui são apagados no fim.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { after, before, describe, test } from "node:test";
import pg from "pg";
import { createDatabase } from "../../src/database/database.ts";
import { blockReasons } from "../../src/import/eligibility_rules.ts";
import { countSavedArtworks, importArtworks, siteFolder } from "../../src/import/import_artworks.ts";

const require = createRequire(import.meta.url);
const { readHeritages } = require("../../src/import/read_heritages.cjs");

const pool = new pg.Pool();                                              // usa as variáveis PG* do .env
const createdRouteIds: number[] = [];                                    // apagados no fim

async function idsWithReason(reason: string) {
  const result = await pool.query<{ id: number }>("SELECT id FROM artworks WHERE $1 = ANY (string_to_array(block_reasons, '; ')) ORDER BY id", [reason]);
  return result.rows.map((row) => row.id);
}

// Roda um comando numa transação desfeita no fim e devolve o código de erro do PostgreSQL, se houver.
async function errorCodeOf(sql: string, parameters: unknown[] = []) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(sql, parameters);
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "sem código";
  } finally {
    await client.query("ROLLBACK");                                      // nada fica no banco
    client.release();
  }
}

before(async () => {
  await pool.query(fs.readFileSync(new URL("../../src/database/create_tables.sql", import.meta.url), "utf8"));
  const client = await pool.connect();
  await importArtworks(client, siteFolder);
  client.release();
});

after(async () => {
  if (createdRouteIds.length > 0) {
    await pool.query("DELETE FROM route_artworks WHERE route_id = ANY ($1::int[])", [createdRouteIds]);
    await pool.query("DELETE FROM routes WHERE id = ANY ($1::int[])", [createdRouteIds]);
  }
  await pool.end();
});

// ----------------------------------------------------------------------------------------------------
//                                     TABELAS E IMPORTAÇÃO
// ----------------------------------------------------------------------------------------------------
describe("tabelas e importação", () => {
  test("o banco tem só as 3 tabelas do ADR 003, com os campos do modelo", async () => {
    const result = await pool.query<{ table_name: string; columns: string }>(
      `SELECT columns.table_name, string_agg(columns.column_name, ',' ORDER BY columns.ordinal_position) AS columns
       FROM information_schema.columns JOIN information_schema.tables USING (table_schema, table_name)
       WHERE table_schema = 'public' AND tables.table_type = 'BASE TABLE' AND table_name <> 'spatial_ref_sys'
       GROUP BY columns.table_name ORDER BY columns.table_name`,   // as visões e a spatial_ref_sys vêm com o PostGIS
    );
    assert.deepEqual(result.rows, [
      { table_name: "artworks", columns: "id,title,address,location,source_status,route_eligible,block_reasons" },
      { table_name: "route_artworks", columns: "route_id,artwork_id,position" },
      { table_name: "routes", columns: "id,name,order_method" },
    ]);
  });

  test("importar duas vezes não duplica obras nem muda roteiros", async () => {
    const routesBefore = await pool.query("SELECT * FROM route_artworks ORDER BY route_id, artwork_id");
    const client = await pool.connect();
    await importArtworks(client, siteFolder);                            // segunda vez
    client.release();
    const saved = await countSavedArtworks(pool);
    const routesAfter = await pool.query("SELECT * FROM route_artworks ORDER BY route_id, artwork_id");
    assert.equal(saved.total, 504);
    assert.deepEqual(routesAfter.rows, routesBefore.rows);
  });

  test("os IDs e o Status guardados são iguais aos dos arquivos", async () => {
    const heritages: { ID: number; Status?: string }[] = readHeritages(siteFolder);
    const saved = await pool.query<{ id: number; source_status: string | null }>("SELECT id, source_status FROM artworks ORDER BY id");
    assert.deepEqual(saved.rows.map((row) => row.id), heritages.map((heritage) => heritage.ID).sort((first, second) => first - second));
    const statusById = new Map(saved.rows.map((row) => [row.id, row.source_status]));
    for (const heritage of heritages) assert.equal(statusById.get(heritage.ID), heritage.Status?.trim() ? heritage.Status : null);
  });

  test("se um ID sumir dos arquivos, a importação para e o banco não muda", async () => {
    await pool.query("INSERT INTO artworks (id, title, route_eligible) VALUES (99999, 'Obra que não está nos arquivos', false)");
    try {
      const titleBefore = await pool.query("SELECT title FROM artworks WHERE id = 1");
      const client = await pool.connect();
      await assert.rejects(importArtworks(client, siteFolder), /99999/);
      client.release();
      const titleAfter = await pool.query("SELECT title FROM artworks WHERE id = 1");
      assert.deepEqual(titleAfter.rows, titleBefore.rows);
    } finally {
      await pool.query("DELETE FROM artworks WHERE id = 99999");         // tira a obra criada só para o teste
    }
  });
});

// ----------------------------------------------------------------------------------------------------
//                                   NÚMEROS DAS REGRAS (ADR 003)
// ----------------------------------------------------------------------------------------------------
describe("números das regras de bloqueio", () => {
  test("coordenada inválida: 4 obras (239, 358, 364 e 409), sem posição", async () => {
    assert.deepEqual(await idsWithReason(blockReasons.invalidCoordinate), [239, 358, 364, 409]);
    const withoutLocation = await pool.query<{ id: number }>("SELECT id FROM artworks WHERE location IS NULL ORDER BY id");
    assert.deepEqual(withoutLocation.rows.map((row) => row.id), [239, 358, 364, 409]);
  });

  test("removidas 16, transferidas ou realocadas 14 (com a 271), furtadas 13, em cessão de uso 7", async () => {
    assert.equal((await idsWithReason(blockReasons.removed)).length, 16);
    const transferred = await idsWithReason(blockReasons.transferred);
    assert.equal(transferred.length, 14);
    assert.ok(transferred.includes(271));
    assert.equal((await idsWithReason(blockReasons.stolen)).length, 13);
    assert.equal((await idsWithReason(blockReasons.lending)).length, 7);
  });

  test("sem Status: 181, 191, 271 e 423, com source_status vazio", async () => {
    assert.deepEqual(await idsWithReason(blockReasons.noStatus), [181, 191, 271, 423]);
    const emptyStatus = await pool.query<{ id: number }>("SELECT id FROM artworks WHERE source_status IS NULL ORDER BY id");
    assert.deepEqual(emptyStatus.rows.map((row) => row.id), [181, 191, 271, 423]);
  });

  test("endereço de depósito: 14 obras, inclusive a 254; mesma coordenada do depósito: só a 312", async () => {
    const storage = await idsWithReason(blockReasons.storage);
    assert.equal(storage.length, 14);
    assert.ok(storage.includes(254));
    assert.deepEqual(await idsWithReason(blockReasons.sameLocationAsStorage), [312]);
    assert.deepEqual(await idsWithReason(blockReasons.otherStatus), []);
  });

  test("mesma coordenada de outras obras: 148 obras em 36 pontos, marcadas pela parte de acesso", async () => {
    const groups = await pool.query<{ points: number; artworks: number }>(
      `SELECT COUNT(*)::int AS points, SUM(artworks_at_point)::int AS artworks FROM (
         SELECT COUNT(*) AS artworks_at_point FROM artworks WHERE location IS NOT NULL
         GROUP BY ST_Y(location::geometry), ST_X(location::geometry) HAVING COUNT(*) > 1) AS repeated_points`,
    );
    assert.deepEqual(groups.rows[0], { points: 36, artworks: 148 });
    const allIds = Array.from({ length: 504 }, (_, index) => index + 1);
    const marked = (await createDatabase(pool).findArtworks(allIds)).filter((artwork) => artwork.sharesLocation);
    assert.equal(marked.length, 148);
  });

  test("só obra com posição pode entrar em roteiro", async () => {
    const saved = await countSavedArtworks(pool);
    const eligibleWithoutLocation = await pool.query("SELECT id FROM artworks WHERE route_eligible AND location IS NULL");
    assert.equal(eligibleWithoutLocation.rows.length, 0);
    console.log("Obras que podem entrar em roteiros:", saved.eligible);
  });
});

// ----------------------------------------------------------------------------------------------------
//                                       REGRAS DO BANCO
// ----------------------------------------------------------------------------------------------------
describe("regras que o próprio PostgreSQL garante", () => {
  const newRoute = "WITH new_route AS (INSERT INTO routes (name, order_method) VALUES ('teste', $1) RETURNING id)";

  test("a mesma obra não entra duas vezes no mesmo roteiro", async () => {
    assert.equal(await errorCodeOf(`${newRoute} INSERT INTO route_artworks SELECT id, 1, NULL::int FROM new_route UNION ALL SELECT id, 1, NULL::int FROM new_route`, ["unordered"]), "23505");
  });

  test("duas obras não ocupam a mesma posição, mas várias podem ficar sem posição", async () => {
    assert.equal(await errorCodeOf(`${newRoute} INSERT INTO route_artworks SELECT id, 1, 1 FROM new_route UNION ALL SELECT id, 2, 1 FROM new_route`, ["manual"]), "23505");
    assert.equal(await errorCodeOf(`${newRoute} INSERT INTO route_artworks SELECT id, 1, NULL::int FROM new_route UNION ALL SELECT id, 2, NULL::int FROM new_route`, ["unordered"]), null);
  });

  test("a posição é 1 ou mais, e o tipo só aceita manual ou unordered", async () => {
    assert.equal(await errorCodeOf(`${newRoute} INSERT INTO route_artworks SELECT id, 1, 0 FROM new_route`, ["manual"]), "23514");
    assert.equal(await errorCodeOf("INSERT INTO routes (name, order_method) VALUES ('teste', 'circular')"), "23514");
  });

  test("toda obra e todo roteiro de route_artworks existem", async () => {
    assert.equal(await errorCodeOf(`${newRoute} INSERT INTO route_artworks SELECT id, 99999, NULL::int FROM new_route`, ["unordered"]), "23503");
    assert.equal(await errorCodeOf("INSERT INTO route_artworks VALUES (99999, 1, NULL)"), "23503");
  });

  test("uma obra sem posição não pode ser marcada para roteiros", async () => {
    assert.equal(await errorCodeOf("UPDATE artworks SET route_eligible = true WHERE id = 239"), "23514");
  });
});

// ----------------------------------------------------------------------------------------------------
//                                      PARTE DE ACESSO
// ----------------------------------------------------------------------------------------------------
describe("parte de acesso ao banco", () => {
  test("guarda o roteiro manual com as posições e o sem ordem sem posições, e muda um roteiro", async () => {
    const database = createDatabase(pool);
    const manualId = await database.createRoute({ name: "Teste de integração, manual", orderMethod: "manual", artworkIds: [9, 3, 1, 2] });
    const unorderedId = await database.createRoute({ name: "Teste de integração, sem ordem", orderMethod: "unordered", artworkIds: [9, 3, 1, 2] });
    createdRouteIds.push(manualId, unorderedId);

    const manual = await database.findRoute(manualId);
    assert.deepEqual(manual?.artworks.map((artwork) => [artwork.id, artwork.position]), [[9, 1], [3, 2], [1, 3], [2, 4]]);
    assert.equal(manual?.artworks[0].latitude, -22.90198);               // a posição volta como foi importada
    const unordered = await database.findRoute(unorderedId);
    assert.deepEqual(unordered?.artworks.map((artwork) => [artwork.id, artwork.position]), [[1, null], [2, null], [3, null], [9, null]]);

    await database.updateRoute(manualId, { name: "Teste de integração, mudado", orderMethod: "manual", artworkIds: [1, 2] });
    const changed = await database.findRoute(manualId);
    assert.equal(changed?.name, "Teste de integração, mudado");
    assert.deepEqual(changed?.artworks.map((artwork) => [artwork.id, artwork.position]), [[1, 1], [2, 2]]);
    assert.ok((await database.listRoutes()).some((route) => route.id === manualId && route.artworkCount === 2));
  });

  test("um roteiro com obra inexistente não é gravado pela metade", async () => {
    const database = createDatabase(pool);
    const routesBefore = await pool.query("SELECT COUNT(*)::int AS total FROM routes");
    await assert.rejects(database.createRoute({ name: "Teste de integração, quebrado", orderMethod: "manual", artworkIds: [1, 99999] }));
    const routesAfter = await pool.query("SELECT COUNT(*)::int AS total FROM routes");
    assert.deepEqual(routesAfter.rows, routesBefore.rows);
  });

  test("a lista de obras para roteiros só tem obras que podem entrar", async () => {
    const eligible = await createDatabase(pool).listEligibleArtworks();
    const saved = await countSavedArtworks(pool);
    assert.equal(eligible.length, saved.eligible);
    assert.ok(eligible.every((artwork) => artwork.routeEligible && artwork.latitude !== null));
  });
});
