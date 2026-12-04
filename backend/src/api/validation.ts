// ====================================================================================================
//                      CONFERÊNCIA DOS DADOS QUE O SITE MANDA AO BACKEND
// ====================================================================================================
// O Node.js não confere os tipos ao rodar, então tudo o que chega de fora é conferido aqui.
import type { OrderMethod } from "../database/route_positions.ts";
import { maximumArtworks, minimumArtworks } from "../route_planning/route_planning.ts";
import { travelModes, type Position, type TravelMode } from "../route_planning/types.ts";

export class InvalidRequestError extends Error {}                        // vira resposta 400 para o site

type ReceivedBody = Record<string, unknown>;                             // JSON ainda não conferido

export function readObject(body: unknown): ReceivedBody {
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new InvalidRequestError("O corpo do pedido precisa ser um objeto JSON.");
  return body as ReceivedBody;
}

export function readArtworkIds(value: unknown) {
  if (!Array.isArray(value)) throw new InvalidRequestError("artworkIds precisa ser uma lista de IDs de obras.");
  if (!value.every((id) => Number.isInteger(id) && id > 0)) throw new InvalidRequestError("Cada ID de obra precisa ser um número inteiro positivo.");
  if (new Set(value).size !== value.length) throw new InvalidRequestError("A mesma obra aparece duas vezes.");
  if (value.length < minimumArtworks || value.length > maximumArtworks) throw new InvalidRequestError(`Um roteiro precisa ter de ${minimumArtworks} a ${maximumArtworks} obras.`);
  return value as number[];
}

export function readTravelMode(value: unknown): TravelMode {
  if (!travelModes.includes(value as TravelMode)) throw new InvalidRequestError(`travelMode precisa ser ${travelModes.join(", ")}.`);
  return value as TravelMode;
}

export function readOrderMethod(value: unknown): OrderMethod {
  if (value !== "manual" && value !== "unordered") throw new InvalidRequestError("orderMethod precisa ser manual ou unordered.");
  return value;
}

export function readRouteName(value: unknown) {
  if (typeof value !== "string" || value.trim() === "") throw new InvalidRequestError("O roteiro precisa de um nome.");
  if (value.length > 200) throw new InvalidRequestError("O nome do roteiro pode ter até 200 caracteres.");
  return value.trim();
}

// A posição da pessoa é opcional: sem ela, o roteiro começa na primeira obra.
export function readUserPosition(value: unknown): Position | null {
  if (value === undefined || value === null) return null;
  const position = readObject(value);
  const { latitude, longitude } = position;
  const latitudeIsValid = typeof latitude === "number" && Number.isFinite(latitude) && Math.abs(latitude) <= 90;
  const longitudeIsValid = typeof longitude === "number" && Number.isFinite(longitude) && Math.abs(longitude) <= 180;
  if (!latitudeIsValid || !longitudeIsValid) throw new InvalidRequestError("userPosition precisa ter latitude (-90 a 90) e longitude (-180 a 180) em números.");
  return { latitude, longitude };
}

export function readRouteId(value: string) {
  const routeId = Number(value);
  if (!Number.isInteger(routeId) || routeId <= 0) throw new InvalidRequestError("O número do roteiro é inválido.");
  return routeId;
}
