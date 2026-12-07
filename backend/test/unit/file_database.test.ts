// ====================================================================================================
//                     ROTEIROS NUM ARQUIVO JSON, NUMA PASTA TEMPORÁRIA DO TESTE
// ====================================================================================================
import assert from "node:assert/strict";
import fs from "node:fs";                                                // confere o arquivo gravado
import os from "node:os";                                                // pasta temporária do sistema
import path from "node:path";                                            // monta os caminhos
import { after, test } from "node:test";
import { createFileDatabase } from "../../src/database/database.ts";
import { createFakeDatabase } from "../fakes.ts";

const { artworks } = createFakeDatabase();                               // obras 1 a 30, a 100 e a 101 do banco falso
const testFolder = fs.mkdtempSync(path.join(os.tmpdir(), "artepublica-routes-"));   // uma pasta nova a cada rodada

after(() => {
  fs.rmSync(testFolder, { recursive: true, force: true });               // só a pasta criada pelo próprio teste
});

let fileNumber = 0;
function newRoutesFile() {
  fileNumber++;
  return path.join(testFolder, `routes_${fileNumber}`, "routes.json");   // a pasta ainda não existe, como na primeira vez
}

test("sem arquivo, começa sem roteiros e não cria nada até guardar", async () => {
  const routesFile = newRoutesFile();
  const database = createFileDatabase(routesFile, artworks);
  assert.deepEqual(await database.listRoutes(), []);
  assert.equal(fs.existsSync(routesFile), false);
});

test("guarda o manual na ordem e o sem ordem pelo grupo, e lê de novo depois de religar", async () => {
  const routesFile = newRoutesFile();
  const database = createFileDatabase(routesFile, artworks);
  const manualId = await database.createRoute({ name: "Manual", orderMethod: "manual", artworkIds: [9, 3, 1, 2] });
  const unorderedId = await database.createRoute({ name: "Sem ordem", orderMethod: "unordered", artworkIds: [9, 3, 1, 2] });
  assert.deepEqual([manualId, unorderedId], [1, 2]);

  const savedFile = JSON.parse(fs.readFileSync(routesFile, "utf8"));
  assert.deepEqual(savedFile, [
    { id: 1, name: "Manual", orderMethod: "manual", artworkIds: [9, 3, 1, 2] },
    { id: 2, name: "Sem ordem", orderMethod: "unordered", artworkIds: [9, 3, 1, 2] },
  ]);
  assert.equal(fs.existsSync(`${routesFile}.tmp`), false);               // o temporário virou o arquivo de verdade

  const reopened = createFileDatabase(routesFile, artworks);             // como se o backend tivesse religado
  const manual = await reopened.findRoute(manualId);
  assert.deepEqual(manual?.artworks.map((artwork) => [artwork.id, artwork.position]), [[9, 1], [3, 2], [1, 3], [2, 4]]);
  assert.equal(manual?.artworks[0].title, "Obra 9");                     // a obra volta inteira, com os dados do site
  const unordered = await reopened.findRoute(unorderedId);
  assert.deepEqual(unordered?.artworks.map((artwork) => [artwork.id, artwork.position]), [[1, null], [2, null], [3, null], [9, null]]);
  assert.deepEqual(await reopened.listRoutes(), [
    { id: 1, name: "Manual", orderMethod: "manual", artworkCount: 4 },
    { id: 2, name: "Sem ordem", orderMethod: "unordered", artworkCount: 4 },
  ]);
  assert.equal(await reopened.findRoute(3), null);
});

test("muda um roteiro sem mexer nos outros, e a mudança continua depois de religar", async () => {
  const routesFile = newRoutesFile();
  const database = createFileDatabase(routesFile, artworks);
  const firstId = await database.createRoute({ name: "Primeiro", orderMethod: "manual", artworkIds: [1, 2, 3] });
  const secondId = await database.createRoute({ name: "Segundo", orderMethod: "manual", artworkIds: [4, 5] });

  await database.updateRoute(firstId, { name: "Primeiro, mudado", orderMethod: "manual", artworkIds: [3, 1] });
  const reopened = createFileDatabase(routesFile, artworks);
  const changed = await reopened.findRoute(firstId);
  assert.equal(changed?.name, "Primeiro, mudado");
  assert.deepEqual(changed?.artworks.map((artwork) => [artwork.id, artwork.position]), [[3, 1], [1, 2]]);
  assert.deepEqual((await reopened.findRoute(secondId))?.artworks.map((artwork) => artwork.id), [4, 5]);
  await assert.rejects(reopened.updateRoute(99, { name: "Não existe", orderMethod: "manual", artworkIds: [1, 2] }), /99/);
});

test("obra que não existe não é gravada, e o arquivo fica como estava", async () => {
  const routesFile = newRoutesFile();
  const database = createFileDatabase(routesFile, artworks);
  await database.createRoute({ name: "Bom", orderMethod: "manual", artworkIds: [1, 2] });
  const fileBefore = fs.readFileSync(routesFile, "utf8");

  await assert.rejects(database.createRoute({ name: "Quebrado", orderMethod: "manual", artworkIds: [1, 99999] }), /99999/);
  await assert.rejects(database.updateRoute(1, { name: "Quebrado", orderMethod: "manual", artworkIds: [1, 99999] }), /99999/);
  assert.equal(fs.readFileSync(routesFile, "utf8"), fileBefore);
  assert.equal((await database.listRoutes()).length, 1);                 // a memória também não mudou
});

test("se um roteiro guardado cita obra que sumiu dos dados, não liga e mostra os IDs", () => {
  const routesFile = newRoutesFile();
  fs.mkdirSync(path.dirname(routesFile), { recursive: true });
  const savedRoutes = [
    { id: 1, name: "Com obras que sumiram", orderMethod: "manual", artworkIds: [1, 555, 2, 777] },
    { id: 2, name: "Sem ordem", orderMethod: "unordered", artworkIds: [555, 3] },
  ];
  fs.writeFileSync(routesFile, JSON.stringify(savedRoutes));
  assert.throws(() => createFileDatabase(routesFile, artworks), /sumiram dos dados do site: 555, 777\./);
});

test("as obras vêm da lista recebida, com os bloqueios", async () => {
  const database = createFileDatabase(newRoutesFile(), artworks);
  const eligible = await database.listEligibleArtworks();
  assert.equal(eligible.length, 30);
  assert.ok(eligible.every((artwork) => artwork.routeEligible));
  assert.deepEqual((await database.findArtworks([100, 2, 999])).map((artwork) => artwork.id), [2, 100]);
});
