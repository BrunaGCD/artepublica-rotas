// ====================================================================================================
//                 OBRAS E ROTEIROS GUARDADOS (A ÚNICA PARTE QUE LÊ E GRAVA OS DADOS)
// ====================================================================================================
// As obras vêm dos dados do site quando o backend liga, e os roteiros ficam num arquivo JSON.
// Para trocar pelo banco do sistema, basta outra função que devolva um objeto com estas mesmas funções.
import fs from "node:fs";                                                // lê e grava o arquivo dos roteiros
import path from "node:path";                                            // monta os caminhos
import { createRequire } from "node:module";                             // permite usar o leitor em .cjs
import { fileURLToPath } from "node:url";                                // endereço deste arquivo vira caminho
import { classifyArtworks, pointKey, type HeritageRecord } from "../import/eligibility_rules.ts";   // as regras do ADR 003
import { positionsFor, type OrderMethod } from "./route_positions.ts";   // posição de cada obra no manual

const require = createRequire(import.meta.url);                          // require dentro de um módulo ES
const { readHeritages } = require("../import/read_heritages.cjs");       // mesma leitura da contagem das obras

const backendFolder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");   // pasta backend/
export const siteFolder = path.resolve(backendFolder, "..");             // raiz do site, onde fica assets/data
export const defaultRoutesFile = path.join(backendFolder, "data", "routes.json");   // fora do git

export type Artwork = {
  id: number;
  title: string | null;
  address: string | null;
  latitude: number | null;                                               // vazio se a coordenada é inválida
  longitude: number | null;
  routeEligible: boolean;
  blockReasons: string | null;
  sharesLocation: boolean;                                               // outra obra do acervo tem a mesma coordenada
};

export type RouteSummary = { id: number; name: string; orderMethod: OrderMethod; artworkCount: number };

export type SavedRoute = { id: number; name: string; orderMethod: OrderMethod; artworks: (Artwork & { position: number | null })[] };

export type RouteToSave = { name: string; orderMethod: OrderMethod; artworkIds: number[] };   // no manual, os IDs vêm na ordem de visita

export type Database = {
  listEligibleArtworks(): Promise<Artwork[]>;
  findArtworks(ids: number[]): Promise<Artwork[]>;
  listRoutes(): Promise<RouteSummary[]>;
  findRoute(id: number): Promise<SavedRoute | null>;
  createRoute(route: RouteToSave): Promise<number>;
  updateRoute(id: number, route: RouteToSave): Promise<void>;
};

type StoredRoute = { id: number; name: string; orderMethod: OrderMethod; artworkIds: number[] };   // um roteiro como fica no arquivo

// ----------------------------------------------------------------------------------------------------
//                                  OBRAS, LIDAS DOS DADOS DO SITE
// ----------------------------------------------------------------------------------------------------
// Aplica as regras de bloqueio e marca a coordenada repetida, contada no acervo inteiro.
export function readArtworksFromSite(siteFolderToRead: string): Artwork[] {
  const heritages: HeritageRecord[] = readHeritages(siteFolderToRead);   // as obras, como o site usa
  const ids = heritages.map((heritage) => heritage.ID);
  if (ids.some((id) => !Number.isInteger(id))) throw new Error("Há obra sem ID inteiro nos dados do site.");
  if (new Set(ids).size !== ids.length) throw new Error("Há ID repetido nos dados do site.");

  const classifiedArtworks = classifyArtworks(heritages);                // aplica as regras de bloqueio

  const artworksPerPoint = new Map<string, number>();                    // ponto -> quantas obras estão nele
  for (const artwork of classifiedArtworks) {
    if (artwork.latitude === null || artwork.longitude === null) continue;   // sem coordenada válida não tem ponto
    const key = pointKey(artwork.latitude, artwork.longitude);
    artworksPerPoint.set(key, (artworksPerPoint.get(key) ?? 0) + 1);
  }

  const artworks = classifiedArtworks.map((artwork) => {
    const hasPoint = artwork.latitude !== null && artwork.longitude !== null;
    const artworksAtSamePoint = hasPoint ? (artworksPerPoint.get(pointKey(artwork.latitude as number, artwork.longitude as number)) ?? 0) : 0;
    const blockReasonsText = artwork.blockReasons.length > 0 ? artwork.blockReasons.join("; ") : null;   // vazio quando não há bloqueio
    return { id: artwork.id, title: artwork.title, address: artwork.address, latitude: artwork.latitude, longitude: artwork.longitude, routeEligible: artwork.routeEligible, blockReasons: blockReasonsText, sharesLocation: artworksAtSamePoint > 1 };
  });
  return artworks.sort((first, second) => first.id - second.id);         // em ordem de ID
}

// ====================================================================================================
//                                  ROTEIROS NUM ARQUIVO JSON
// ====================================================================================================
// Um processo só grava o arquivo, então não há controle de duas gravações ao mesmo tempo.
export function createFileDatabase(routesFile: string, artworks: Artwork[]): Database {
  const artworksById = new Map(artworks.map((artwork) => [artwork.id, artwork]));
  let routes: StoredRoute[] = fs.existsSync(routesFile) ? JSON.parse(fs.readFileSync(routesFile, "utf8")) : [];   // sem arquivo, ainda não há roteiro

  function missingArtworkIds(artworkIds: number[]) {
    return [...new Set(artworkIds)].filter((id) => !artworksById.has(id));   // obras que não estão nos dados do site
  }

  const missingInSavedRoutes = missingArtworkIds(routes.flatMap((route) => route.artworkIds));
  if (missingInSavedRoutes.length > 0) throw new Error(`Roteiros guardados citam obras que sumiram dos dados do site: ${missingInSavedRoutes.join(", ")}. Confira ${routesFile}.`);

  // Grava num arquivo temporário e troca pelo de verdade, para um erro no meio não estragar o arquivo.
  function saveRoutes(newRoutes: StoredRoute[]) {
    fs.mkdirSync(path.dirname(routesFile), { recursive: true });         // cria a pasta na primeira vez
    const temporaryFile = `${routesFile}.tmp`;
    fs.writeFileSync(temporaryFile, JSON.stringify(newRoutes, null, 2) + "\n");
    fs.renameSync(temporaryFile, routesFile);                            // troca o arquivo de uma vez
    routes = newRoutes;                                                  // a memória só muda depois de gravar
  }

  function toStoredRoute(id: number, route: RouteToSave): StoredRoute {
    const missingIds = missingArtworkIds(route.artworkIds);
    if (missingIds.length > 0) throw new Error(`Obras que não existem nos dados do site: ${missingIds.join(", ")}. Nada foi gravado.`);
    return { id, name: route.name, orderMethod: route.orderMethod, artworkIds: [...route.artworkIds] };   // no manual, a ordem da lista é a ordem de visita
  }

  // ----------------------------------------------------------------------------------------------------
  //                                            OBRAS
  // ----------------------------------------------------------------------------------------------------
  async function listEligibleArtworks() {
    return artworks.filter((artwork) => artwork.routeEligible);
  }

  async function findArtworks(ids: number[]) {
    return artworks.filter((artwork) => ids.includes(artwork.id));       // na ordem da lista de obras
  }

  // ----------------------------------------------------------------------------------------------------
  //                                           ROTEIROS
  // ----------------------------------------------------------------------------------------------------
  async function listRoutes() {
    const sortedRoutes = [...routes].sort((first, second) => first.id - second.id);
    return sortedRoutes.map((route) => ({ id: route.id, name: route.name, orderMethod: route.orderMethod, artworkCount: route.artworkIds.length }));
  }

  async function findRoute(id: number) {
    const route = routes.find((storedRoute) => storedRoute.id === id);
    if (route === undefined) return null;                                // roteiro que não existe

    const positions = positionsFor(route.orderMethod, route.artworkIds);
    const routeArtworks = route.artworkIds.map((artworkId, index) => ({ ...(artworksById.get(artworkId) as Artwork), position: positions[index] }));
    if (route.orderMethod === "unordered") routeArtworks.sort((first, second) => first.id - second.id);   // manual na ordem guardada, sem ordem pelo ID
    return { id: route.id, name: route.name, orderMethod: route.orderMethod, artworks: routeArtworks };
  }

  async function createRoute(route: RouteToSave) {
    const highestId = routes.reduce((highest, storedRoute) => Math.max(highest, storedRoute.id), 0);
    const routeId = highestId + 1;                                       // o próximo número depois do maior
    saveRoutes([...routes, toStoredRoute(routeId, route)]);
    return routeId;
  }

  async function updateRoute(id: number, route: RouteToSave) {
    if (!routes.some((storedRoute) => storedRoute.id === id)) throw new Error(`O roteiro ${id} não existe. Nada foi gravado.`);
    const routeToStore = toStoredRoute(id, route);                       // confere as obras antes de gravar
    saveRoutes(routes.map((storedRoute) => (storedRoute.id === id ? routeToStore : storedRoute)));   // troca só este roteiro
  }

  return { listEligibleArtworks, findArtworks, listRoutes, findRoute, createRoute, updateRoute };
}
