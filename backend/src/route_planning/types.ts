// ====================================================================================================
//                    FORMATOS USADOS PELO MÓDULO DE ROTEIROS E PELA ROUTES API
// ====================================================================================================

export type TravelMode = "WALK" | "BICYCLE" | "DRIVE";                   // a pé, bicicleta e carro
export const travelModes: TravelMode[] = ["WALK", "BICYCLE", "DRIVE"];   // os três modos da comparação

export type Position = { latitude: number; longitude: number };

export type Stop = Position & { artworkId: number };                     // uma obra do roteiro, com a posição dela

// ----------------------------------------------------------------------------------------------------
//                     PEDIDO E RESPOSTA DO GOOGLE (SÓ OS CAMPOS QUE O BACKEND USA)
// ----------------------------------------------------------------------------------------------------
export type GoogleWaypoint = { location: { latLng: Position } };

export type GoogleRouteRequest = {
  origin: GoogleWaypoint;
  destination: GoogleWaypoint;
  intermediates: GoogleWaypoint[];                                       // paradas do meio, até 25
  travelMode: TravelMode;
  optimizeWaypointOrder: boolean;                                        // se o Google pode reordenar as paradas do meio
};

export type GoogleLeg = {
  distanceMeters?: number;                                               // o Google omite o campo quando é zero
  duration?: string;                                                     // por exemplo "1988s"
  polyline?: { encodedPolyline?: string };
};

export type GoogleRoute = {
  legs?: GoogleLeg[];                                                    // um trecho entre cada par de paradas, na ordem da viagem
  optimizedIntermediateWaypointIndex?: number[];                         // nova ordem das paradas do meio, a partir de 0
};

export type CallGoogle = (request: GoogleRouteRequest, fieldMask: string) => Promise<GoogleRoute>;   // vem de fora: a real ou uma falsa nos testes

// ----------------------------------------------------------------------------------------------------
//                                   O QUE O MÓDULO DEVOLVE
// ----------------------------------------------------------------------------------------------------
export type Leg = {
  fromArtworkId: number | null;                                          // null é a posição da pessoa
  toArtworkId: number | null;
  distanceMeters: number;                                                // pelas ruas
  durationSeconds: number;
};

export type LegWithPath = Leg & { encodedPolyline: string };             // traçado do trecho, no formato do Google

export type PlannedRoute = {
  travelMode: TravelMode;
  startsAt: "user_position" | "first_artwork";
  artworkOrder: number[];                                                // IDs na ordem de visita
  distanceMeters: number;                                                // soma dos trechos usados
  durationSeconds: number;
  legs: LegWithPath[];
  cutLeg: Leg | null;                                                    // trecho cortado da volta, quando houver
};

// ----------------------------------------------------------------------------------------------------
//                                       FALHAS DO GOOGLE
// ----------------------------------------------------------------------------------------------------
export type GoogleFailureKind = "google_error" | "google_daily_limit" | "google_feature_refused";

export class GoogleRoutesError extends Error {
  kind: GoogleFailureKind;                                               // o tipo de falha, para a resposta ao site

  constructor(kind: GoogleFailureKind, message: string) {
    super(message);
    this.kind = kind;
  }
}
