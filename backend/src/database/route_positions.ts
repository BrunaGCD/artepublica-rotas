// ====================================================================================================
//                  AS DUAS REGRAS DAS POSIÇÕES QUE O BANCO NÃO CONSEGUE CONFERIR (ADR 003)
// ====================================================================================================
// Um CHECK do PostgreSQL não olha outra tabela, e o tipo do roteiro fica em routes.

export type OrderMethod = "manual" | "unordered";

export function checkRoutePositions(orderMethod: OrderMethod, positions: (number | null)[]) {
  if (orderMethod === "unordered") {
    if (positions.some((position) => position !== null)) throw new Error("No roteiro sem ordem, nenhuma obra tem posição.");
    return;
  }

  const sortedPositions = [...positions].sort((first, second) => (first ?? 0) - (second ?? 0));   // a ordem de chegada não importa
  const goesFromOneToTotal = sortedPositions.every((position, index) => position === index + 1);    // 1, 2, 3... sem pular nem repetir
  if (!goesFromOneToTotal) throw new Error("No roteiro manual, toda obra tem posição, e as posições vão de 1 até o total, sem pular números.");
}

// Posições que o roteiro guarda, a partir da lista de obras na ordem escolhida por quem monta.
export function positionsFor(orderMethod: OrderMethod, artworkIds: number[]) {
  return artworkIds.map((_, index) => (orderMethod === "manual" ? index + 1 : null));
}
