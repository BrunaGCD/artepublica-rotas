// ====================================================================================================
//               NÚMEROS DAS REGRAS (ADR 003) COM OS DADOS VERDADEIROS DE ASSETS/DATA
// ====================================================================================================
// Lê as obras do site do mesmo jeito que o backend lê quando liga. Nenhum arquivo é alterado.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { describe, test } from "node:test";
import { readArtworksFromSite, siteFolder, type Artwork } from "../../src/database/database.ts";
import { blockReasons, classifyArtworks, pointKey, type HeritageRecord } from "../../src/import/eligibility_rules.ts";

const require = createRequire(import.meta.url);
const { readHeritages } = require("../../src/import/read_heritages.cjs");

const heritages: HeritageRecord[] = readHeritages(siteFolder);           // as obras, como o site usa
const artworks: Artwork[] = readArtworksFromSite(siteFolder);            // as mesmas, como o backend devolve

function idsWithReason(reason: string) {
  return artworks.filter((artwork) => (artwork.blockReasons ?? "").split("; ").includes(reason)).map((artwork) => artwork.id);
}

describe("números das regras de bloqueio", () => {
  test("504 obras, com os mesmos IDs dos arquivos", () => {
    assert.equal(artworks.length, 504);
    assert.deepEqual(artworks.map((artwork) => artwork.id), heritages.map((heritage) => heritage.ID).sort((first, second) => first - second));
  });

  test("coordenada inválida: 4 obras (239, 358, 364 e 409), sem posição", () => {
    assert.deepEqual(idsWithReason(blockReasons.invalidCoordinate), [239, 358, 364, 409]);
    const withoutLocation = artworks.filter((artwork) => artwork.latitude === null || artwork.longitude === null).map((artwork) => artwork.id);
    assert.deepEqual(withoutLocation, [239, 358, 364, 409]);
  });

  test("removidas 16, transferidas ou realocadas 14 (com a 271), furtadas 13, em cessão de uso 7", () => {
    assert.equal(idsWithReason(blockReasons.removed).length, 16);
    const transferred = idsWithReason(blockReasons.transferred);
    assert.equal(transferred.length, 14);
    assert.ok(transferred.includes(271));
    assert.equal(idsWithReason(blockReasons.stolen).length, 13);
    assert.equal(idsWithReason(blockReasons.lending).length, 7);
  });

  test("sem Status: 181, 191, 271 e 423, com o Status vazio", () => {
    assert.deepEqual(idsWithReason(blockReasons.noStatus), [181, 191, 271, 423]);
    const emptyStatus = classifyArtworks(heritages).filter((artwork) => artwork.sourceStatus === null).map((artwork) => artwork.id).sort((first, second) => first - second);
    assert.deepEqual(emptyStatus, [181, 191, 271, 423]);
  });

  test("endereço de depósito: 14 obras, inclusive a 254; mesma coordenada do depósito: só a 312", () => {
    const storage = idsWithReason(blockReasons.storage);
    assert.equal(storage.length, 14);
    assert.ok(storage.includes(254));
    assert.deepEqual(idsWithReason(blockReasons.sameLocationAsStorage), [312]);
    assert.deepEqual(idsWithReason(blockReasons.otherStatus), []);
  });

  test("mesma coordenada de outras obras: 148 obras em 36 pontos, todas marcadas", () => {
    const artworksPerPoint = new Map<string, number>();                  // ponto -> quantas obras estão nele
    for (const artwork of artworks) {
      if (artwork.latitude === null || artwork.longitude === null) continue;
      const key = pointKey(artwork.latitude, artwork.longitude);
      artworksPerPoint.set(key, (artworksPerPoint.get(key) ?? 0) + 1);
    }
    const repeatedPoints = [...artworksPerPoint.values()].filter((artworksAtPoint) => artworksAtPoint > 1);
    assert.equal(repeatedPoints.length, 36);
    assert.equal(repeatedPoints.reduce((total, artworksAtPoint) => total + artworksAtPoint, 0), 148);
    assert.equal(artworks.filter((artwork) => artwork.sharesLocation).length, 148);
  });

  test("448 obras podem entrar em roteiros, todas com posição", () => {
    const eligible = artworks.filter((artwork) => artwork.routeEligible);
    assert.equal(eligible.length, 448);
    assert.ok(eligible.every((artwork) => artwork.latitude !== null && artwork.longitude !== null && artwork.blockReasons === null));
  });
});
