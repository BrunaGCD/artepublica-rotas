// ====================================================================================================
//                               POSIÇÃO DE CADA OBRA NUM ROTEIRO
// ====================================================================================================
// O manual guarda a ordem de visita, e o sem ordem guarda só o grupo de obras, sem posição.

export type OrderMethod = "manual" | "unordered";

// Posições que o roteiro devolve, a partir da lista de obras na ordem escolhida por quem monta.
export function positionsFor(orderMethod: OrderMethod, artworkIds: number[]) {
  return artworkIds.map((_, index) => (orderMethod === "manual" ? index + 1 : null));
}
