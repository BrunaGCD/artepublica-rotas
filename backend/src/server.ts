// ====================================================================================================
//                         SERVIDOR DO BACKEND, SÓ NESTE COMPUTADOR (npm start)
// ====================================================================================================
import path from "node:path";                                            // caminho do arquivo dos roteiros
import { serve } from "@hono/node-server";                               // põe o Hono para ouvir uma porta no Node.js
import { createApp } from "./api/app.ts";
import { createFileDatabase, defaultRoutesFile, readArtworksFromSite, siteFolder } from "./database/database.ts";
import { createGoogleCaller } from "./route_planning/google_caller.ts";

function requiredSetting(name: string) {
  const value = process.env[name] ?? "";
  if (value.trim() === "") {
    console.error(`Falta ${name} no backend/.env. Veja o .env.example.`);   // só o nome, nunca o valor
    process.exit(1);
  }
  return value;
}

const apiKey = requiredSetting("GOOGLE_MAPS_API_KEY");
const adminPassword = requiredSetting("ADMIN_PASSWORD");
const siteOrigin = process.env.SITE_ORIGIN ?? "http://localhost:8081";   // endereço do site do Expo na web
const port = Number(process.env.PORT ?? 8787);
const routesFile = path.resolve(process.env.ROUTES_FILE ?? defaultRoutesFile);   // padrão: backend/data/routes.json

const database = createFileDatabase(routesFile, readArtworksFromSite(siteFolder));   // para aqui se um roteiro cita obra que sumiu
const app = createApp({ database, callGoogle: createGoogleCaller(apiKey), adminPassword, siteOrigin });

serve({ fetch: app.fetch, port, hostname: "127.0.0.1" }, (address) => {  // só este computador acessa
  console.log(`Backend no ar em http://127.0.0.1:${address.port}, aceitando o site em ${siteOrigin}`);
  console.log(`Roteiros guardados em ${routesFile}`);
});
