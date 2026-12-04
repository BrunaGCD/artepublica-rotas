// ====================================================================================================
//                       GOOGLE E BANCO FALSOS, PARA TESTAR SEM INTERNET NEM BANCO
// ====================================================================================================
// As respostas falsas seguem o formato das respostas da Routes API guardadas no teste da Demo Key:
// "legs" com distanceMeters e duration em texto ("1988s"), o traçado em polyline.encodedPolyline e
// optimizedIntermediateWaypointIndex quando o pedido reordena. Os números são inventados em cada
// teste, então nenhuma resposta do Google entra no repositório.
import type { Artwork, Database, RouteToSave, SavedRoute } from "../src/database/database.ts";
import { positionsFor } from "../src/database/route_positions.ts";
import { GoogleRoutesError, type CallGoogle, type GoogleFailureKind, type GoogleLeg, type GoogleRoute, type GoogleRouteRequest } from "../src/route_planning/types.ts";

export function fakeLeg(durationSeconds: number, distanceMeters: number): GoogleLeg {
  return { distanceMeters, duration: `${durationSeconds}s`, polyline: { encodedPolyline: `fake_polyline_${durationSeconds}` } };
}

// Google falso: guarda cada pedido e responde com a função dada.
export function createFakeGoogle(answer: (request: GoogleRouteRequest) => GoogleRoute) {
  const requests: { request: GoogleRouteRequest; fieldMask: string }[] = [];
  const callGoogle: CallGoogle = async (request, fieldMask) => {
    requests.push({ request, fieldMask });
    return answer(request);
  };
  return { callGoogle, requests };
}

// Resposta que mantém a ordem enviada, com 100 s e 100 m em cada trecho.
export function answerInSentOrder(request: GoogleRouteRequest): GoogleRoute {
  const legs = Array.from({ length: request.intermediates.length + 1 }, () => fakeLeg(100, 100));
  const keptOrder = request.intermediates.map((_, index) => index);
  return request.optimizeWaypointOrder ? { legs, optimizedIntermediateWaypointIndex: keptOrder } : { legs };
}

export function failingGoogle(kind: GoogleFailureKind) {
  return createFakeGoogle(() => { throw new GoogleRoutesError(kind, `falha falsa: ${kind}`); });
}

// ----------------------------------------------------------------------------------------------------
//                                         BANCO FALSO
// ----------------------------------------------------------------------------------------------------
// Obras 1 a 30 podem entrar em roteiros; a 100 está bloqueada; a 101 está bloqueada e sem coordenada.
export function createFakeDatabase() {
  const artworks: Artwork[] = [];
  for (let id = 1; id <= 30; id++) {
    artworks.push({ id, title: `Obra ${id}`, address: `Rua ${id}`, latitude: -22.9 - id / 1000, longitude: -43.18 - id / 1000, routeEligible: true, blockReasons: null, sharesLocation: false });
  }
  artworks.push({ id: 100, title: "Obra furtada", address: "Rua 100", latitude: -22.95, longitude: -43.2, routeEligible: false, blockReasons: "furtada", sharesLocation: true });
  artworks.push({ id: 101, title: "Obra sem coordenada", address: "Rua 101", latitude: null, longitude: null, routeEligible: false, blockReasons: "coordenada inválida", sharesLocation: false });

  const routes = new Map<number, RouteToSave>();                         // roteiros guardados
  const writes: string[] = [];                                           // cada gravação feita, para os testes conferirem

  function buildSavedRoute(id: number, route: RouteToSave): SavedRoute {
    const positions = positionsFor(route.orderMethod, route.artworkIds);
    const routeArtworks = route.artworkIds.map((artworkId, index) => ({ ...(artworks.find((artwork) => artwork.id === artworkId) as Artwork), position: positions[index] }));
    return { id, name: route.name, orderMethod: route.orderMethod, artworks: routeArtworks };
  }

  const database: Database = {
    listEligibleArtworks: async () => artworks.filter((artwork) => artwork.routeEligible),
    findArtworks: async (ids) => artworks.filter((artwork) => ids.includes(artwork.id)),
    listRoutes: async () => [...routes].map(([id, route]) => ({ id, name: route.name, orderMethod: route.orderMethod, artworkCount: route.artworkIds.length })),
    findRoute: async (id) => (routes.has(id) ? buildSavedRoute(id, routes.get(id) as RouteToSave) : null),
    createRoute: async (route) => {
      const id = routes.size + 1;
      routes.set(id, structuredClone(route));
      writes.push(`create ${id}`);
      return id;
    },
    updateRoute: async (id, route) => {
      routes.set(id, structuredClone(route));
      writes.push(`update ${id}`);
    },
  };

  return { database, routes, writes, artworks };
}
