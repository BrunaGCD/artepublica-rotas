// ====================================================================================================
//                    MÓDULO DE ROTEIROS: PRÉVIAS, ORDEM OTIMIZADA E USO (projeto_backend.md)
// ====================================================================================================
// Não depende do servidor, da tela nem do banco: recebe as obras com a posição e a função que chama
// o Google. Nada do que ele devolve é guardado.
import { travelModes, type CallGoogle, type GoogleRoute, type Leg, type LegWithPath, type PlannedRoute, type Position, type Stop, type TravelMode } from "./types.ts";

export const minimumArtworks = 2;                                        // com uma obra só não há caminho
export const maximumArtworks = 25;                                       // 25 paradas no meio, o caso do uso do roteiro sem ordem

const legsFieldMask = "routes.legs.distanceMeters,routes.legs.duration,routes.legs.polyline.encodedPolyline";   // só o que o backend usa
const optimizedFieldMask = `${legsFieldMask},routes.optimizedIntermediateWaypointIndex`;                       // a ordem é obrigatória na máscara quando reordena

type Visit = Position & { artworkId: number | null };                    // uma obra ou a posição da pessoa (null)

export function checkArtworkCount(stops: Stop[]) {
  if (stops.length < minimumArtworks || stops.length > maximumArtworks) {
    throw new RangeError(`Um roteiro precisa ter de ${minimumArtworks} a ${maximumArtworks} obras, e este tem ${stops.length}.`);
  }
}

function personVisit(position: Position): Visit {
  return { artworkId: null, latitude: position.latitude, longitude: position.longitude };
}

function toWaypoint(visit: Visit) {
  return { location: { latLng: { latitude: visit.latitude, longitude: visit.longitude } } };   // formato da Routes API
}

function secondsFrom(durationText: string | undefined) {
  return Number((durationText ?? "0s").replace("s", ""));                // "1988s" vira 1988
}

// ----------------------------------------------------------------------------------------------------
//                     UM PEDIDO AO GOOGLE, COM OS TRECHOS NA ORDEM DA VIAGEM
// ----------------------------------------------------------------------------------------------------
async function requestLegs(origin: Visit, intermediates: Visit[], destination: Visit, travelMode: TravelMode, optimize: boolean, callGoogle: CallGoogle) {
  const request = { origin: toWaypoint(origin), destination: toWaypoint(destination), intermediates: intermediates.map(toWaypoint), travelMode, optimizeWaypointOrder: optimize };
  const route: GoogleRoute = await callGoogle(request, optimize ? optimizedFieldMask : legsFieldMask);

  const newOrder = route.optimizedIntermediateWaypointIndex ?? intermediates.map((_, index) => index);   // sem reordenar, vale a ordem enviada
  const googleLegs = route.legs ?? [];
  const orderIsValid = newOrder.length === intermediates.length && newOrder.every((index) => intermediates[index] !== undefined);   // cada parada uma vez
  if (!orderIsValid || googleLegs.length !== intermediates.length + 1) {
    throw new Error("A resposta do Google veio num formato diferente do pedido.");   // melhor parar do que montar um roteiro errado
  }
  const visitsInTravelOrder = [origin, ...newOrder.map((index) => intermediates[index]), destination];   // início, paradas do meio na ordem do Google, destino

  return googleLegs.map((googleLeg, index): LegWithPath => ({
    fromArtworkId: visitsInTravelOrder[index].artworkId,
    toArtworkId: visitsInTravelOrder[index + 1].artworkId,
    distanceMeters: googleLeg.distanceMeters ?? 0,                       // o Google omite o zero
    durationSeconds: secondsFrom(googleLeg.duration),
    encodedPolyline: googleLeg.polyline?.encodedPolyline ?? "",
  }));
}

function summarize(travelMode: TravelMode, startsAt: PlannedRoute["startsAt"], legs: LegWithPath[], cutLeg: Leg | null): PlannedRoute {
  const firstArtwork = legs[0].fromArtworkId;                            // null quando parte da pessoa
  const artworkOrder = [firstArtwork, ...legs.map((leg) => leg.toArtworkId)].filter((id): id is number => id !== null);   // tira a posição da pessoa
  const distanceMeters = legs.reduce((total, leg) => total + leg.distanceMeters, 0);
  const durationSeconds = legs.reduce((total, leg) => total + leg.durationSeconds, 0);
  return { travelMode, startsAt, artworkOrder, distanceMeters, durationSeconds, legs, cutLeg };
}

// ----------------------------------------------------------------------------------------------------
//                                    CORTE DA VOLTA
// ----------------------------------------------------------------------------------------------------
// O que sobra começa logo depois do trecho cortado e termina logo antes dele.
export function cutLoop(loopLegs: LegWithPath[], cutIndex: number) {
  const keptLegs = [...loopLegs.slice(cutIndex + 1), ...loopLegs.slice(0, cutIndex)];   // dá a volta pela lista
  const { encodedPolyline, ...cutLeg } = loopLegs[cutIndex];             // o trecho cortado vai sem traçado
  return { keptLegs, cutLeg };
}

export function slowestLegIndex(legs: Leg[]) {
  let slowest = 0;                                                       // no empate, fica o primeiro
  legs.forEach((leg, index) => { if (leg.durationSeconds > legs[slowest].durationSeconds) slowest = index; });
  return slowest;
}

// ====================================================================================================
//                                     ROTEIRO MANUAL
// ====================================================================================================

// Prévia: da primeira à última obra, na ordem escolhida, sem posição inicial e sem reordenar.
export async function previewManualRoute(stops: Stop[], travelMode: TravelMode, callGoogle: CallGoogle) {
  checkArtworkCount(stops);
  const legs = await requestLegs(stops[0], stops.slice(1, -1), stops[stops.length - 1], travelMode, false, callGoogle);
  return summarize(travelMode, "first_artwork", legs, null);
}

// Uso: da posição da pessoa até a primeira obra, depois na ordem guardada até a última.
export async function useManualRoute(stops: Stop[], travelMode: TravelMode, userPosition: Position | null, callGoogle: CallGoogle) {
  if (userPosition === null) return previewManualRoute(stops, travelMode, callGoogle);   // sem a posição, igual à prévia
  checkArtworkCount(stops);
  const legs = await requestLegs(personVisit(userPosition), stops.slice(0, -1), stops[stops.length - 1], travelMode, false, callGoogle);
  return summarize(travelMode, "user_position", legs, null);
}

// ====================================================================================================
//                                    ORDEM OTIMIZADA
// ====================================================================================================

// Na montagem, sem posição inicial: volta que parte da primeira obra, cortada no trecho mais demorado.
// É a prévia do roteiro sem ordem e a ordem que aparece ao lado do roteiro manual.
export async function optimizedOrderForAssembly(stops: Stop[], travelMode: TravelMode, callGoogle: CallGoogle) {
  checkArtworkCount(stops);
  const loopLegs = await requestLegs(stops[0], stops.slice(1), stops[0], travelMode, true, callGoogle);   // início igual ao destino
  const { keptLegs, cutLeg } = cutLoop(loopLegs, slowestLegIndex(loopLegs));   // o corte olha o tempo, não a distância
  return summarize(travelMode, "first_artwork", keptLegs, cutLeg);
}

// Ao lado do roteiro manual: a mesma conta nos três modos, um pedido por modo.
export async function compareWithOptimizedOrder(stops: Stop[], callGoogle: CallGoogle) {
  const [walk, bicycle, drive] = await Promise.all(travelModes.map((travelMode) => optimizedOrderForAssembly(stops, travelMode, callGoogle)));
  return { WALK: walk, BICYCLE: bicycle, DRIVE: drive };
}

// ====================================================================================================
//                                   ROTEIRO SEM ORDEM
// ====================================================================================================

// Prévia: a ordem otimizada da montagem.
export async function previewUnorderedRoute(stops: Stop[], travelMode: TravelMode, callGoogle: CallGoogle) {
  return optimizedOrderForAssembly(stops, travelMode, callGoogle);
}

// Uso: volta que parte da posição da pessoa, cortada no último trecho, o que volta até ela.
export async function useUnorderedRoute(stops: Stop[], travelMode: TravelMode, userPosition: Position | null, callGoogle: CallGoogle) {
  if (userPosition === null) return optimizedOrderForAssembly(stops, travelMode, callGoogle);   // sem a posição, a volta da prévia
  checkArtworkCount(stops);
  const person = personVisit(userPosition);
  const loopLegs = await requestLegs(person, stops, person, travelMode, true, callGoogle);   // todas as obras no meio
  const { keptLegs, cutLeg } = cutLoop(loopLegs, loopLegs.length - 1);   // corta a volta até a pessoa
  return summarize(travelMode, "user_position", keptLegs, cutLeg);
}
