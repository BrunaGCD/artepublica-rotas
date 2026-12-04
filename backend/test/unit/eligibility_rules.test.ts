// ====================================================================================================
//                        UM TESTE PARA CADA REGRA DE BLOQUEIO DO ADR 003
// ====================================================================================================
import assert from "node:assert/strict";
import { test } from "node:test";
import { blockReasons, classifyArtworks, type HeritageRecord } from "../../src/import/eligibility_rules.ts";

const remains = "Permanece em espaço público";
const goodPlace = { Latitude: "-22.895707", Longitude: "-43.1912978" };  // dentro da área da contagem
const storagePlace = { Latitude: "-22.906689", Longitude: "-43.197172" };   // ponto inventado para o depósito

function classifyOne(heritage: Partial<HeritageRecord>, otherHeritages: HeritageRecord[] = []) {
  const all = [{ ID: 1, Title: "Obra", Address: "Praça", ...goodPlace, Status: remains, ...heritage }, ...otherHeritages];
  return classifyArtworks(all)[0];
}

test("obra que permanece, com coordenada válida e sem bloqueio, pode entrar", () => {
  const artwork = classifyOne({});
  assert.equal(artwork.routeEligible, true);
  assert.deepEqual(artwork.blockReasons, []);
  assert.equal(artwork.latitude, -22.895707);
  assert.equal(artwork.longitude, -43.1912978);
});

test("coordenada inválida bloqueia e deixa a posição vazia", () => {
  const invalidPlaces = [
    { Latitude: "-22.916358", Longitude: "-43.177946,17" },            // não vira número inteira (358 e 364)
    { Latitude: "-22.9842363", Longitude: "-22.9842363" },             // latitude repetida na longitude (239 e 409)
    { Latitude: "0", Longitude: "-43.18" },                            // zero
    { Latitude: "", Longitude: "-43.18" },                             // vazio
  ];
  for (const place of invalidPlaces) {
    const artwork = classifyOne(place);
    assert.equal(artwork.routeEligible, false);
    assert.deepEqual(artwork.blockReasons, [blockReasons.invalidCoordinate]);
    assert.equal(artwork.latitude, null);
  }
});

test("removida pelo Status ou pelo campo Removal bloqueia", () => {
  assert.deepEqual(classifyOne({ Status: "Removida do espaço público" }).blockReasons, [blockReasons.removed]);
  assert.deepEqual(classifyOne({ Status: "Removido do espaço público" }).blockReasons, [blockReasons.removed]);
  assert.deepEqual(classifyOne({ Removal: true }).blockReasons, [blockReasons.removed]);
});

test("transferida ou realocada bloqueia e mantém a coordenada original", () => {
  const transferred = classifyOne({ Status: "Transferida" });
  assert.deepEqual(transferred.blockReasons, [blockReasons.transferred]);
  assert.equal(transferred.latitude, -22.895707);
  assert.deepEqual(classifyOne({ Relocation: true }).blockReasons, [blockReasons.transferred]);
});

test("furtada bloqueia", () => {
  assert.deepEqual(classifyOne({ Status: "Furtada" }).blockReasons, [blockReasons.stolen]);
});

test("em cessão de uso bloqueia", () => {
  assert.deepEqual(classifyOne({ Status: "Em cessão de uso em espaço público" }).blockReasons, [blockReasons.lending]);
});

test("sem Status bloqueia e deixa source_status vazio", () => {
  const artwork = classifyOne({ Status: undefined });
  assert.deepEqual(artwork.blockReasons, [blockReasons.noStatus]);
  assert.equal(artwork.sourceStatus, null);
});

test("o Status guardado é o original, sem mudanças", () => {
  assert.equal(classifyOne({ Status: "Furtada" }).sourceStatus, "Furtada");
  assert.equal(classifyOne({}).sourceStatus, remains);
});

test("endereço de depósito bloqueia, mesmo quando o Status diz que permanece (caso da 254)", () => {
  const artwork = classifyOne({ Address: "Depósito Fundação Parques e Jardins", ...storagePlace });
  assert.deepEqual(artwork.blockReasons, [blockReasons.storage]);
  assert.deepEqual(classifyOne({ Address: "deposito da prefeitura" }).blockReasons, [blockReasons.storage]);   // sem acento também
});

test("mesma coordenada de um depósito bloqueia (caso da 312)", () => {
  const storage: HeritageRecord = { ID: 2, Address: "Depósito Fundação Parques e Jardins", ...storagePlace, Status: "Removida do espaço público" };
  const artwork = classifyOne({ Address: "Praça Nicaragua", ...storagePlace }, [storage]);
  assert.deepEqual(artwork.blockReasons, [blockReasons.sameLocationAsStorage]);
});

test("mesma coordenada de outras obras, sem depósito, não bloqueia", () => {
  const neighbor: HeritageRecord = { ID: 2, Address: "Praça", ...goodPlace, Status: remains };
  assert.equal(classifyOne({}, [neighbor]).routeEligible, true);
});

test("uma obra pode ter mais de um motivo", () => {
  const artwork = classifyOne({ Status: "Furtada", Address: "Depósito Fundação Parques e Jardins" });
  assert.deepEqual(artwork.blockReasons, [blockReasons.stolen, blockReasons.storage]);
});

test("um Status novo, que nenhuma regra conhece, bloqueia", () => {
  assert.deepEqual(classifyOne({ Status: "Em restauro" }).blockReasons, [blockReasons.otherStatus]);
});
