// ====================================================================================================
//                       ACESSO AO BANCO DE TESTE (A ÚNICA PARTE QUE USA O BANCO)
// ====================================================================================================
// Para trocar pelo banco do sistema, basta outra função que devolva um objeto com estas mesmas funções.
import pg from "pg";                                                     // liga o código ao PostgreSQL
import { checkRoutePositions, positionsFor, type OrderMethod } from "./route_positions.ts";   // as regras das posições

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

// Obras com a posição em números e a marca de coordenada repetida, contada no acervo inteiro.
const artworksQuery = `
  WITH artworks_with_points AS (
    SELECT id, title, address, route_eligible, block_reasons,
           ST_Y(location::geometry) AS latitude, ST_X(location::geometry) AS longitude
    FROM artworks
  ), artworks_per_point AS (
    SELECT latitude, longitude, COUNT(*) AS artworks_at_point
    FROM artworks_with_points WHERE latitude IS NOT NULL
    GROUP BY latitude, longitude
  )
  SELECT artworks_with_points.*, COALESCE(artworks_per_point.artworks_at_point, 0) > 1 AS shares_location
  FROM artworks_with_points LEFT JOIN artworks_per_point USING (latitude, longitude)`;

type ArtworkRow = { id: number; title: string | null; address: string | null; route_eligible: boolean; block_reasons: string | null; latitude: number | null; longitude: number | null; shares_location: boolean };

function toArtwork(row: ArtworkRow): Artwork {
  return { id: row.id, title: row.title, address: row.address, latitude: row.latitude, longitude: row.longitude, routeEligible: row.route_eligible, blockReasons: row.block_reasons, sharesLocation: row.shares_location };
}

export function createDatabase(pool: pg.Pool): Database {
  // ----------------------------------------------------------------------------------------------------
  //                                            OBRAS
  // ----------------------------------------------------------------------------------------------------
  async function listEligibleArtworks() {
    const result = await pool.query<ArtworkRow>(`SELECT * FROM (${artworksQuery}) AS artworks_found WHERE route_eligible ORDER BY id`);
    return result.rows.map(toArtwork);
  }

  async function findArtworks(ids: number[]) {
    const result = await pool.query<ArtworkRow>(`SELECT * FROM (${artworksQuery}) AS artworks_found WHERE id = ANY ($1::int[]) ORDER BY id`, [ids]);
    return result.rows.map(toArtwork);
  }

  // ----------------------------------------------------------------------------------------------------
  //                                           ROTEIROS
  // ----------------------------------------------------------------------------------------------------
  async function listRoutes() {
    const result = await pool.query<{ id: number; name: string; order_method: OrderMethod; artwork_count: number }>(
      "SELECT routes.id, routes.name, routes.order_method, COUNT(route_artworks.artwork_id)::int AS artwork_count FROM routes LEFT JOIN route_artworks ON route_artworks.route_id = routes.id GROUP BY routes.id ORDER BY routes.id",
    );
    return result.rows.map((row) => ({ id: row.id, name: row.name, orderMethod: row.order_method, artworkCount: row.artwork_count }));
  }

  async function findRoute(id: number) {
    const routeResult = await pool.query<{ id: number; name: string; order_method: OrderMethod }>("SELECT id, name, order_method FROM routes WHERE id = $1", [id]);
    if (routeResult.rows.length === 0) return null;                      // roteiro que não existe
    const route = routeResult.rows[0];

    const artworksResult = await pool.query<ArtworkRow & { position: number | null }>(
      `SELECT artworks_found.*, route_artworks.position FROM route_artworks JOIN (${artworksQuery}) AS artworks_found ON artworks_found.id = route_artworks.artwork_id
       WHERE route_artworks.route_id = $1 ORDER BY route_artworks.position NULLS LAST, artworks_found.id`,   // manual na ordem guardada, sem ordem pelo ID
      [id],
    );
    const artworks = artworksResult.rows.map((row) => ({ ...toArtwork(row), position: row.position }));
    return { id: route.id, name: route.name, orderMethod: route.order_method, artworks };
  }

  // Grava as obras do roteiro numa transação já aberta, depois de conferir as posições.
  async function saveRouteArtworks(client: pg.PoolClient, routeId: number, route: RouteToSave) {
    const positions = positionsFor(route.orderMethod, route.artworkIds);
    checkRoutePositions(route.orderMethod, positions);                   // as duas regras que ficam com o código
    for (const [index, artworkId] of route.artworkIds.entries()) {
      await client.query("INSERT INTO route_artworks (route_id, artwork_id, position) VALUES ($1, $2, $3)", [routeId, artworkId, positions[index]]);
    }
  }

  async function createRoute(route: RouteToSave) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");                                       // o roteiro e as obras entram juntos
      const created = await client.query<{ id: number }>("INSERT INTO routes (name, order_method) VALUES ($1, $2) RETURNING id", [route.name, route.orderMethod]);
      const routeId = created.rows[0].id;
      await saveRouteArtworks(client, routeId, route);
      await client.query("COMMIT");
      return routeId;
    } catch (error) {
      await client.query("ROLLBACK");                                    // nada fica pela metade
      throw error;
    } finally {
      client.release();
    }
  }

  async function updateRoute(id: number, route: RouteToSave) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");                                       // troca tudo de uma vez
      await client.query("UPDATE routes SET name = $2, order_method = $3 WHERE id = $1", [id, route.name, route.orderMethod]);
      await client.query("DELETE FROM route_artworks WHERE route_id = $1", [id]);   // as obras antigas saem e as novas entram
      await saveRouteArtworks(client, id, route);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");                                    // se der erro, o roteiro fica como estava
      throw error;
    } finally {
      client.release();
    }
  }

  return { listEligibleArtworks, findArtworks, listRoutes, findRoute, createRoute, updateRoute };
}
