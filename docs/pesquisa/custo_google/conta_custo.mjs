// Conta ilustrativa do custo mensal dos pedidos ao Google. Não faz pedido nenhum ao Google.
// Preços e cotas: lista global de preços do Google Maps Platform, lida em 2026 (atualizada em 19/11/2026).
// Uso: node conta_custo.mjs

// ====================================================================================================
//                                      TABELA DE PREÇOS DO GOOGLE
// ====================================================================================================
const tierUpperLimits = [100000, 500000, 1000000, 5000000, Infinity];       // fim de cada faixa, em pedidos por mês

const priceTable = {                                                        // cota grátis e US$ a cada mil pedidos, por faixa
  Essentials: { freeCap: 10000, pricePerThousand: [5.0, 4.0, 3.0, 1.5, 0.38] },
  Pro: { freeCap: 5000, pricePerThousand: [10.0, 8.0, 6.0, 3.0, 0.75] },
  Enterprise: { freeCap: 1000, pricePerThousand: [15.0, 12.0, 9.0, 4.5, 1.14] },
};

function monthlyCost(sku, requestCount, useFreeCap) {
  const { freeCap, pricePerThousand } = priceTable[sku];
  let tierStart = useFreeCap ? freeCap : 0;                                 // a cota grátis vem antes da 1ª faixa paga
  let cost = 0;
  for (let tier = 0; tier < tierUpperLimits.length; tier++) {
    const requestsInTier = Math.max(0, Math.min(requestCount, tierUpperLimits[tier]) - tierStart);  // pedidos que caem nesta faixa
    cost += (requestsInTier / 1000) * pricePerThousand[tier];               // preço é a cada mil pedidos
    tierStart = Math.max(tierStart, tierUpperLimits[tier]);                 // próxima faixa começa onde esta acabou
  }
  return cost;
}

// ====================================================================================================
//                                   QUAL TIPO DE COBRANÇA CADA AÇÃO CAI
// ====================================================================================================
// Pela página de SKUs: reordenação ou 11 a 25 paradas no meio viram Pro; sem isso, Essentials.
function skuFor(intermediateCount, optimizesOrder) {
  if (optimizesOrder || intermediateCount >= 11) return "Pro";             // um recurso Pro já basta
  return "Essentials";                                                      // só recursos básicos
}

function requestsPerAction(artworkCount) {                                  // pedidos de cada ação, pelo projeto do backend
  return {
    manualPreview: { sku: skuFor(artworkCount - 2, false), requests: 1 },     // 1ª obra no início, última no destino
    optimizedComparison: { sku: skuFor(artworkCount - 1, true), requests: 3 },// volta: uma obra no início e no destino, um pedido por modo
    unorderedPreview: { sku: skuFor(artworkCount - 1, true), requests: 1 },   // mesma volta, num modo só
    manualUse: { sku: skuFor(artworkCount - 1, false), requests: 1 },         // posição da pessoa no início, última obra no destino
    unorderedUse: { sku: skuFor(artworkCount, true), requests: 1 },           // volta a partir da posição: todas as obras no meio
  };
}

// ====================================================================================================
//                                   CENÁRIOS (ILUSTRATIVOS, NÃO PREVISÃO)
// ====================================================================================================
function countRequests(artworkCount, buildCount, changesPerBuild, manualUseCount, unorderedUseCount) {
  const actions = requestsPerAction(artworkCount);
  const totals = { Essentials: 0, Pro: 0, Enterprise: 0 };
  const add = (action, times) => { totals[action.sku] += action.requests * times; };
  add(actions.manualPreview, buildCount * changesPerBuild);                  // prévia a cada vez que é pedida
  add(actions.optimizedComparison, buildCount * changesPerBuild);            // comparação nos três modos a cada vez
  add(actions.manualUse, manualUseCount);
  add(actions.unorderedUse, unorderedUseCount);
  return totals;
}

function printScenario(title, totals) {
  const withCap = monthlyCost("Essentials", totals.Essentials, true) + monthlyCost("Pro", totals.Pro, true);
  const withoutCap = monthlyCost("Essentials", totals.Essentials, false) + monthlyCost("Pro", totals.Pro, false);
  console.log(`${title}: Essentials ${totals.Essentials}, Pro ${totals.Pro} | com a cota grátis: US$ ${withCap.toFixed(2)} | sem a cota: US$ ${withoutCap.toFixed(2)}`);
}

console.log("Tipo de cobrança por ação (10 obras):", JSON.stringify(requestsPerAction(10)));
console.log("Tipo de cobrança por ação (25 obras):", JSON.stringify(requestsPerAction(25)));

// Limite de obras em que cada ação ainda fica em Essentials
for (const artworkCount of [11, 12, 13]) {
  const actions = requestsPerAction(artworkCount);
  console.log(`${artworkCount} obras: prévia do manual ${actions.manualPreview.sku}, uso do manual ${actions.manualUse.sku}`);
}

// Exemplo pedido: 100 montagens com comparação e 1.000 usos (metade manual, metade sem ordem)
for (const artworkCount of [10, 25]) {
  printScenario(`Com as regras, ${artworkCount} obras (1 prévia e 1 comparação por montagem)`,
    countRequests(artworkCount, 100, 1, 500, 500));
  printScenario(`Sem as regras, ${artworkCount} obras (prévia e comparação a cada uma de 20 mudanças)`,
    countRequests(artworkCount, 100, 20, 500, 500));
}

// Quanto custa cada pedido a mais depois da cota, na 1ª faixa paga
for (const sku of ["Essentials", "Pro", "Enterprise"]) {
  console.log(`1 pedido ${sku} depois da cota: US$ ${(priceTable[sku].pricePerThousand[0] / 1000).toFixed(3)}`);
}
console.log(`1 comparação (3 pedidos Pro) depois da cota: US$ ${(3 * priceTable.Pro.pricePerThousand[0] / 1000).toFixed(3)}`);
console.log(`Comparações que cabem na cota Pro, se nada mais usar Pro: ${Math.floor(priceTable.Pro.freeCap / 3)}`);
