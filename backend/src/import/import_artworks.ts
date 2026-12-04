// ====================================================================================================
//                     IMPORTAÇÃO DAS OBRAS DE ASSETS/DATA PARA O BANCO (npm run import)
// ====================================================================================================
// Importar de novo atualiza as mesmas linhas (ON CONFLICT) e não mexe nos roteiros.
import crypto from "node:crypto";                                        // impressão digital (hash) dos arquivos
import fs from "node:fs";                                                // lê os arquivos para o hash
import path from "node:path";                                            // monta os caminhos
import { createRequire } from "node:module";                             // permite usar o leitor em .cjs
import { fileURLToPath } from "node:url";                                // endereço deste arquivo vira caminho
import pg from "pg";                                                     // liga o código ao PostgreSQL
import { blockReasons, classifyArtworks, type HeritageRecord } from "./eligibility_rules.ts";   // as regras do ADR 003

const require = createRequire(import.meta.url);                          // require dentro de um módulo ES
const { readHeritages } = require("./read_heritages.cjs");               // mesma leitura da contagem das obras

const backendFolder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");   // pasta backend/
export const siteFolder = path.resolve(backendFolder, "..");             // raiz do site, onde fica assets/data

// ----------------------------------------------------------------------------------------------------
//                                  IMPRESSÃO DIGITAL DOS ARQUIVOS
// ----------------------------------------------------------------------------------------------------
export function hashDataFiles(dataFolder: string) {
  const hashes = new Map<string, string>();                              // caminho -> hash
  const fileNames = fs.readdirSync(dataFolder, { recursive: true, encoding: "utf8" }).sort();   // todos os arquivos, inclusive imagens
  for (const fileName of fileNames) {
    const fullPath = path.join(dataFolder, fileName);
    if (!fs.statSync(fullPath).isFile()) continue;                       // pasta não tem hash
    const content = fs.readFileSync(fullPath);                           // só lê
    hashes.set(fileName, crypto.createHash("sha256").update(content).digest("hex"));
  }
  return hashes;
}

// ----------------------------------------------------------------------------------------------------
//                                         IMPORTAÇÃO
// ----------------------------------------------------------------------------------------------------
export async function importArtworks(client: pg.ClientBase, siteFolderToRead: string) {
  const heritages: HeritageRecord[] = readHeritages(siteFolderToRead);   // as obras, como o site usa
  const fileIds = heritages.map((heritage) => heritage.ID);
  const uniqueFileIds = new Set(fileIds);
  if (fileIds.some((id) => !Number.isInteger(id))) throw new Error("Há obra sem ID inteiro nos arquivos. Nada foi importado.");
  if (uniqueFileIds.size !== fileIds.length) throw new Error("Há ID repetido nos arquivos. Nada foi importado.");

  const artworks = classifyArtworks(heritages);                          // aplica as regras de bloqueio

  await client.query("BEGIN");                                           // tudo ou nada
  try {
    const savedIds = await client.query<{ id: number }>("SELECT id FROM artworks");
    const missingIds = savedIds.rows.map((row) => row.id).filter((id) => !uniqueFileIds.has(id));   // estão no banco e sumiram dos arquivos
    if (missingIds.length > 0) throw new Error(`IDs no banco que sumiram dos arquivos: ${missingIds.join(", ")}. Nada foi importado.`);

    for (const artwork of artworks) {
      const blockReasonsText = artwork.blockReasons.length > 0 ? artwork.blockReasons.join("; ") : null;   // vazio quando não há bloqueio
      await client.query(
        `INSERT INTO artworks (id, title, address, location, source_status, route_eligible, block_reasons)
         VALUES ($1, $2, $3, ST_SetSRID(ST_MakePoint($4::float8, $5::float8), 4326)::geography, $6, $7, $8)
         ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, address = EXCLUDED.address, location = EXCLUDED.location,
           source_status = EXCLUDED.source_status, route_eligible = EXCLUDED.route_eligible, block_reasons = EXCLUDED.block_reasons`,
        [artwork.id, artwork.title, artwork.address, artwork.longitude, artwork.latitude, artwork.sourceStatus, artwork.routeEligible, blockReasonsText],   // longitude antes da latitude
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");                                      // o banco fica como estava
    throw error;
  }

  return { artworksInFiles: heritages.length };
}

// ----------------------------------------------------------------------------------------------------
//                                   CONTAGEM DO QUE FICOU NO BANCO
// ----------------------------------------------------------------------------------------------------
export async function countSavedArtworks(client: pg.ClientBase | pg.Pool) {
  const totals = await client.query<{ total: number; eligible: number; with_location: number }>(
    "SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE route_eligible)::int AS eligible, COUNT(location)::int AS with_location FROM artworks",
  );
  const perReason: Record<string, number> = {};                          // motivo -> obras bloqueadas por ele
  for (const reason of Object.values(blockReasons)) {
    const reasonCount = await client.query<{ artworks: number }>("SELECT COUNT(*)::int AS artworks FROM artworks WHERE $1 = ANY (string_to_array(block_reasons, '; '))", [reason]);
    perReason[reason] = reasonCount.rows[0].artworks;
  }
  return { ...totals.rows[0], perReason };
}

// ----------------------------------------------------------------------------------------------------
//                                  QUANDO RODA PELO npm run import
// ----------------------------------------------------------------------------------------------------
if (import.meta.main) {
  const dataFolder = path.join(siteFolder, "assets", "data");
  const hashesBefore = hashDataFiles(dataFolder);                        // antes de ler

  const client = new pg.Client();                                        // usa as variáveis PG* do .env
  await client.connect();
  const { artworksInFiles } = await importArtworks(client, siteFolder);
  const saved = await countSavedArtworks(client);
  await client.end();

  const hashesAfter = hashDataFiles(dataFolder);                         // depois de gravar
  const changedFiles = [...hashesBefore].filter(([fileName, hash]) => hashesAfter.get(fileName) !== hash).map(([fileName]) => fileName);
  const sameFileList = hashesBefore.size === hashesAfter.size;

  console.log("Obras nos arquivos:", artworksInFiles);
  console.log("Obras no banco:", saved.total);
  console.log("Com posição:", saved.with_location);
  console.log("Podem entrar em roteiros:", saved.eligible);
  console.log("Bloqueadas por motivo (uma obra pode ter mais de um):");
  for (const [reason, artworks] of Object.entries(saved.perReason)) console.log(`  ${reason}: ${artworks}`);
  console.log(`Arquivos de assets/data conferidos: ${hashesBefore.size}, com hash diferente depois: ${changedFiles.length}, mesma lista de arquivos: ${sameFileList}`);
  if (changedFiles.length > 0 || !sameFileList) process.exitCode = 1;    // não pode acontecer: a importação só lê
}
