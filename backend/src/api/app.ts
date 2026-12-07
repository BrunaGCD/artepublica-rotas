// ====================================================================================================
//                         ENDEREÇOS DO BACKEND DE ROTEIROS, EM HONO
// ====================================================================================================
// Os dados guardados e a função que chama o Google vêm de fora, para os testes trocarem pelos falsos.
import { Hono, type Context } from "hono";                               // organiza os endereços e lê os pedidos
import { cors } from "hono/cors";                                        // autoriza só o site a ler as respostas
import type { Artwork, Database } from "../database/database.ts";
import * as routePlanning from "../route_planning/route_planning.ts";   // prévias, ordem otimizada e uso
import { GoogleRoutesError, type CallGoogle, type Stop, type TravelMode } from "../route_planning/types.ts";
import { adminPasswordHeader, createAdminPasswordCheck } from "./admin_password.ts";
import { InvalidRequestError, readArtworkIds, readObject, readOrderMethod, readRouteId, readRouteName, readTravelMode, readUserPosition } from "./validation.ts";

export type AppSettings = { database: Database; callGoogle: CallGoogle; adminPassword: string; siteOrigin: string };

type Warning = { code: string; artworkIds?: number[] };                  // o site transforma cada código num aviso na tela

const googleFailureMessages = {                                          // o que o site mostra quando o Google falha
  google_error: "Não foi possível calcular o traçado agora. O roteiro guardado não mudou.",
  google_daily_limit: "O limite diário de pedidos ao Google acabou. O traçado volta a funcionar amanhã, e o roteiro guardado não mudou.",
  google_feature_refused: "O Google recusou este pedido com a chave atual. O roteiro guardado não mudou.",
};

// ----------------------------------------------------------------------------------------------------
//                                     AVISOS PARA A TELA
// ----------------------------------------------------------------------------------------------------
function artworkWarnings(artworks: Artwork[]): Warning[] {
  const warnings: Warning[] = [];
  const blockedIds = artworks.filter((artwork) => !artwork.routeEligible).map((artwork) => artwork.id);   // bloqueadas depois de entrar no roteiro
  const sharedLocationIds = artworks.filter((artwork) => artwork.sharesLocation).map((artwork) => artwork.id);   // ponto que outras obras também usam
  if (blockedIds.length > 0) warnings.push({ code: "blocked_artworks", artworkIds: blockedIds });
  if (sharedLocationIds.length > 0) warnings.push({ code: "shared_location", artworkIds: sharedLocationIds });
  return warnings;
}

function betaWarning(travelMode: TravelMode): Warning[] {
  return travelMode === "DRIVE" ? [] : [{ code: "beta_walk_bicycle" }];   // o Google exige o aviso a pé e de bicicleta
}

// ----------------------------------------------------------------------------------------------------
//                                     LEITURA DOS PEDIDOS
// ----------------------------------------------------------------------------------------------------
async function readJsonBody(context: Context) {
  try {
    return readObject(await context.req.json());
  } catch (error) {
    if (error instanceof InvalidRequestError) throw error;
    throw new InvalidRequestError("O corpo do pedido não é um JSON válido.");
  }
}

// As obras com a posição, na mesma ordem dos IDs recebidos.
async function loadArtworksInOrder(database: Database, artworkIds: number[]) {
  const foundArtworks = await database.findArtworks(artworkIds);
  const artworksById = new Map(foundArtworks.map((artwork) => [artwork.id, artwork]));
  const missingIds = artworkIds.filter((id) => !artworksById.has(id));
  if (missingIds.length > 0) throw new InvalidRequestError(`Obras que não existem nos dados do site: ${missingIds.join(", ")}.`);
  return artworkIds.map((id) => artworksById.get(id) as Artwork);
}

function toStops(artworks: Artwork[]): Stop[] {
  const withoutLocation = artworks.filter((artwork) => artwork.latitude === null || artwork.longitude === null).map((artwork) => artwork.id);
  if (withoutLocation.length > 0) throw new InvalidRequestError(`Obras sem coordenada válida não entram no traçado: ${withoutLocation.join(", ")}.`);
  return artworks.map((artwork) => ({ artworkId: artwork.id, latitude: artwork.latitude as number, longitude: artwork.longitude as number }));
}

// ====================================================================================================
//                                          O APLICATIVO
// ====================================================================================================
export function createApp({ database, callGoogle, adminPassword, siteOrigin }: AppSettings) {
  const app = new Hono();
  const requireAdminPassword = createAdminPasswordCheck(adminPassword);  // a única conferência da senha

  app.use("*", cors({ origin: siteOrigin, allowMethods: ["GET", "POST", "PUT"], allowHeaders: ["Content-Type", adminPasswordHeader] }));   // só o site local
  app.use("/assembly/*", requireAdminPassword);                          // prévias e comparação são da montagem

  // ----------------------------------------------------------------------------------------------------
  //                                    OBRAS E ROTEIROS GUARDADOS
  // ----------------------------------------------------------------------------------------------------
  app.get("/artworks", async (context) => {
    return context.json({ artworks: await database.listEligibleArtworks() });   // só as que podem entrar num novo roteiro
  });

  app.get("/routes", async (context) => {
    return context.json({ routes: await database.listRoutes() });
  });

  app.get("/routes/:id", async (context) => {
    const route = await database.findRoute(readRouteId(context.req.param("id")));
    if (route === null) return context.json({ error: { code: "route_not_found", message: "Roteiro não encontrado." } }, 404);
    return context.json({ route, warnings: artworkWarnings(route.artworks) });
  });

  // ----------------------------------------------------------------------------------------------------
  //                              GUARDAR E MUDAR UM ROTEIRO (MONTAGEM)
  // ----------------------------------------------------------------------------------------------------
  async function readRouteToSave(context: Context, artworkIdsAlreadyInRoute: number[]) {
    const body = await readJsonBody(context);
    const route = { name: readRouteName(body.name), orderMethod: readOrderMethod(body.orderMethod), artworkIds: readArtworkIds(body.artworkIds) };
    const artworks = await loadArtworksInOrder(database, route.artworkIds);
    const newBlockedIds = artworks.filter((artwork) => !artwork.routeEligible && !artworkIdsAlreadyInRoute.includes(artwork.id)).map((artwork) => artwork.id);   // obra bloqueada que já estava no roteiro pode ficar
    if (newBlockedIds.length > 0) throw new InvalidRequestError(`Obras que não podem entrar em roteiros: ${newBlockedIds.join(", ")}.`);
    return route;
  }

  app.post("/routes", requireAdminPassword, async (context) => {
    const routeToSave = await readRouteToSave(context, []);
    const routeId = await database.createRoute(routeToSave);
    return context.json({ route: await database.findRoute(routeId) }, 201);
  });

  app.put("/routes/:id", requireAdminPassword, async (context) => {
    const routeId = readRouteId(context.req.param("id"));
    const currentRoute = await database.findRoute(routeId);
    if (currentRoute === null) return context.json({ error: { code: "route_not_found", message: "Roteiro não encontrado." } }, 404);
    const routeToSave = await readRouteToSave(context, currentRoute.artworks.map((artwork) => artwork.id));
    await database.updateRoute(routeId, routeToSave);
    return context.json({ route: await database.findRoute(routeId) });
  });

  // ----------------------------------------------------------------------------------------------------
  //                         CONFERÊNCIA DA SENHA ANTES DE ABRIR A MONTAGEM
  // ----------------------------------------------------------------------------------------------------
  app.post("/assembly/check-password", (context) => {
    return context.json({ ok: true });                                   // só chega aqui com a senha certa
  });

  // ----------------------------------------------------------------------------------------------------
  //                            PRÉVIAS E COMPARAÇÃO (MONTAGEM, NADA É GUARDADO)
  // ----------------------------------------------------------------------------------------------------
  app.post("/assembly/manual-preview", async (context) => {
    const body = await readJsonBody(context);
    const travelMode = readTravelMode(body.travelMode);
    const artworks = await loadArtworksInOrder(database, readArtworkIds(body.artworkIds));   // na ordem escolhida
    const plannedRoute = await routePlanning.previewManualRoute(toStops(artworks), travelMode, callGoogle);
    return context.json({ plannedRoute, warnings: [...betaWarning(travelMode), ...artworkWarnings(artworks)] });
  });

  app.post("/assembly/optimized-comparison", async (context) => {
    const body = await readJsonBody(context);
    const artworks = await loadArtworksInOrder(database, readArtworkIds(body.artworkIds));
    const optimizedOrders = await routePlanning.compareWithOptimizedOrder(toStops(artworks), callGoogle);   // 3 pedidos, um por modo
    const warnings = [{ code: "beta_walk_bicycle" }, { code: "optimized_order_may_change_by_mode" }, { code: "comparison_street_distance" }, ...artworkWarnings(artworks)];
    return context.json({ optimizedOrders, warnings });
  });

  app.post("/assembly/unordered-preview", async (context) => {
    const body = await readJsonBody(context);
    const travelMode = readTravelMode(body.travelMode);
    const artworks = await loadArtworksInOrder(database, readArtworkIds(body.artworkIds));
    const plannedRoute = await routePlanning.previewUnorderedRoute(toStops(artworks), travelMode, callGoogle);
    const warnings = [{ code: "unordered_preview" }, { code: "optimized_order_may_change_by_mode" }, ...betaWarning(travelMode), ...artworkWarnings(artworks)];
    return context.json({ plannedRoute, warnings });
  });

  // ----------------------------------------------------------------------------------------------------
  //                            USO DE UM ROTEIRO GUARDADO (SEM SENHA)
  // ----------------------------------------------------------------------------------------------------
  app.post("/routes/:id/use", async (context) => {
    const route = await database.findRoute(readRouteId(context.req.param("id")));
    if (route === null) return context.json({ error: { code: "route_not_found", message: "Roteiro não encontrado." } }, 404);
    const body = await readJsonBody(context);
    const travelMode = readTravelMode(body.travelMode);
    const userPosition = readUserPosition(body.userPosition);            // só entra neste pedido, nunca é guardada

    const stops = toStops(route.artworks);                               // manual na ordem guardada, sem ordem pelo ID
    const plannedRoute = route.orderMethod === "manual"
      ? await routePlanning.useManualRoute(stops, travelMode, userPosition, callGoogle)
      : await routePlanning.useUnorderedRoute(stops, travelMode, userPosition, callGoogle);

    const warnings: Warning[] = [...betaWarning(travelMode), ...artworkWarnings(route.artworks)];
    if (route.orderMethod === "unordered") warnings.push({ code: "optimized_order_may_change_by_mode" });
    if (userPosition === null) warnings.push({ code: "without_user_position" });   // o traçado não parte de onde a pessoa está
    return context.json({ plannedRoute, warnings });
  });

  // ----------------------------------------------------------------------------------------------------
  //                                         ERROS
  // ----------------------------------------------------------------------------------------------------
  app.onError((error, context) => {
    if (error instanceof InvalidRequestError || error instanceof RangeError) {
      return context.json({ error: { code: "invalid_data", message: error.message } }, 400);
    }
    if (error instanceof GoogleRoutesError) {
      console.error("Falha do Google:", error.kind, error.message);     // a mensagem nunca tem a chave
      return context.json({ error: { code: error.kind, message: googleFailureMessages[error.kind] } }, 502);
    }
    console.error("Erro inesperado:", error.message);
    return context.json({ error: { code: "internal_error", message: "Erro inesperado no backend." } }, 500);
  });

  return app;
}
