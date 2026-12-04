// ====================================================================================================
//                          CRIA AS TABELAS NO BANCO (npm run db:create)
// ====================================================================================================
import fs from "node:fs";                                                 // lê o arquivo de criação
import pg from "pg";                                                     // liga o código ao PostgreSQL

const creationFile = new URL("./create_tables.sql", import.meta.url);    // arquivo versionado, ao lado deste
const creationSql = fs.readFileSync(creationFile, "utf8");               // as três tabelas e a extensão

const client = new pg.Client();                                          // usa PGHOST, PGPORT, PGUSER, PGPASSWORD e PGDATABASE do .env
await client.connect();
await client.query(creationSql);                                         // nada é apagado, o que já existe fica igual
const tables = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name");   // confere o que ficou no banco
await client.end();

console.log("Tabelas no banco:", tables.rows.map((row) => row.table_name).join(", "));
