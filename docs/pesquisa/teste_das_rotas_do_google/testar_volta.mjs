// ====================================================================================================
//        TESTE DA "VOLTA" A PÉ NA ROUTES API (computeRoutes), COMPARADA COM TODOS OS PARES
// ====================================================================================================
// Adaptado do testar_modos.mjs.
// Uso:
//   node testar_volta.mjs pedir "<arquivo .env>" "<obras_escolhidas.json>" "<pasta de saída>" "<pasta do contador>" <nome>
//     <nome> = volta_<obra de partida>  (ex.: volta_1)  ou  par_<início>_<fim>  (ex.: par_1_2)
//   node testar_volta.mjs analisar "<obras_escolhidas.json>" "<pasta de saída>" "<arquivo da análise>"
// Cada "pedir" manda UM pedido ao Google. A chave é lida do .env na hora e nunca é escrita nem mostrada.
// O "analisar" não manda nada: só lê as respostas gravadas, corta a volta e compara com os pares.
import fs from "node:fs";
import path from "node:path";

const [action, ...args] = process.argv.slice(2);
const maximumRequests = 16;                                               // limite de pedidos deste teste
const mask = "routes.distanceMeters,routes.duration,routes.optimizedIntermediateWaypointIndex,routes.legs.duration,routes.legs.distanceMeters";

const seconds = (text) => Number(String(text).replace("s", ""));

function readWorks(worksFile) {
  return JSON.parse(fs.readFileSync(worksFile, "utf8")).escolhidas;
}

// ----------------------------------------------------------------------------------------------------
//                                    MONTAR O CORPO DE UM PEDIDO
// ----------------------------------------------------------------------------------------------------
// Volta: início e fim na mesma obra, as outras 3 no meio. Par: início e fim diferentes, as outras 2 no meio.
// As paradas do meio vão sempre em ordem crescente de id; a reordenação fica com o Google.
function buildRequest(works, requestName) {
  const ids = works.map((work) => work.id);
  const waypoint = (id) => {
    const work = works.find((item) => item.id === id);
    return { location: { latLng: { latitude: work.latitude, longitude: work.longitude } } };
  };
  const loop = requestName.match(/^volta_(\d+)$/);
  const pair = requestName.match(/^par_(\d+)_(\d+)$/);
  let originId, destinationId;
  if (loop) [originId, destinationId] = [Number(loop[1]), Number(loop[1])];
  else if (pair) [originId, destinationId] = [Number(pair[1]), Number(pair[2])];
  else throw new Error(`pedido desconhecido: ${requestName}`);
  if (!ids.includes(originId) || !ids.includes(destinationId)) throw new Error(`obra fora da lista: ${requestName}`);
  if (pair && originId === destinationId) throw new Error("par com início igual ao fim");
  const middleIds = ids.filter((id) => id !== originId && id !== destinationId).sort((a, b) => a - b);
  return {
    middleIds,
    body: {
      origin: waypoint(originId),
      destination: waypoint(destinationId),
      intermediates: middleIds.map(waypoint),
      travelMode: "WALK",
      optimizeWaypointOrder: true,
    },
    originId,
    destinationId,
  };
}

// ----------------------------------------------------------------------------------------------------
//                                    PEDIR (UM PEDIDO POR EXECUÇÃO)
// ----------------------------------------------------------------------------------------------------
async function sendRequest([envFile, worksFile, outputFolder, counterFolder, requestName]) {
  const line = fs.readFileSync(envFile, "utf8").split(/\r?\n/).find((text) => text.startsWith("GOOGLE_MAPS_API_WEB="));
  const apiKey = (line ?? "").slice("GOOGLE_MAPS_API_WEB=".length).trim().replace(/^["']|["']$/g, "");
  if (apiKey === "") throw new Error("GOOGLE_MAPS_API_WEB vazia ou ausente no .env");
  const withoutKey = (text) => String(text).split(apiKey).join("[CHAVE OMITIDA]");

  const { body, middleIds, originId, destinationId } = buildRequest(readWorks(worksFile), requestName);

  const counterFile = path.join(counterFolder, "contador_de_pedidos_volta.txt");
  const requestsSoFar = fs.existsSync(counterFile) ? Number(fs.readFileSync(counterFile, "utf8")) : 0;
  if (requestsSoFar >= maximumRequests) throw new Error(`limite de ${maximumRequests} pedidos atingido`);
  fs.writeFileSync(counterFile, String(requestsSoFar + 1));               // conta antes de mandar

  const record = {
    teste: "volta", pedido_numero: requestsSoFar + 1, nome: requestName, quando: new Date().toISOString(),
    endereco: "POST https://routes.googleapis.com/directions/v2:computeRoutes", field_mask: mask,
    obra_inicio: originId, obra_fim: destinationId, obras_do_meio_na_ordem_enviada: middleIds, corpo: body,
  };

  try {
    const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": mask },   // sem Referer: sai como servidor
      body: JSON.stringify(body),
    });
    const text = await response.text();
    let answer;
    try { answer = JSON.parse(text); } catch { answer = { texto_cru: text }; }
    record.http = response.status;
    record.erro = answer.error ? { codigo: answer.error.code, status: answer.error.status, mensagem: answer.error.message, detalhes: answer.error.details } : null;
    record.resposta = answer;
  } catch (error) {
    record.http = null;
    record.erro = { mensagem: withoutKey(error.message) };
  }

  // Conferir que a chave não está na saída antes de gravar.
  const output = JSON.stringify(record, null, 2);
  if (output.includes(apiKey)) throw new Error("a chave apareceu na saída; nada foi gravado");
  fs.writeFileSync(path.join(outputFolder, `resposta_volta_${String(record.pedido_numero).padStart(2, "0")}_${requestName}.json`), output);

  const route = record.resposta?.routes?.[0];
  const summary = {
    pedido_numero: record.pedido_numero, nome: requestName, http: record.http, erro: record.erro?.mensagem ?? null,
    duracao: route?.duration ?? null, distancia: route?.distanceMeters ?? null,
    ordem_otimizada: route?.optimizedIntermediateWaypointIndex ?? null, trechos: route?.legs?.length ?? 0,
  };
  console.log(withoutKey(JSON.stringify(summary)));
}

// ----------------------------------------------------------------------------------------------------
//                                    ANALISAR AS RESPOSTAS GRAVADAS
// ----------------------------------------------------------------------------------------------------
// Transforma uma resposta em sequência de obras visitadas e trechos (duração e distância de cada um).
function readRoute(record) {
  const route = record.resposta?.routes?.[0];
  if (record.http !== 200 || !route) return null;
  const middleIds = record.obras_do_meio_na_ordem_enviada;
  const order = route.optimizedIntermediateWaypointIndex ?? middleIds.map((_, index) => index);
  const sequence = [record.obra_inicio, ...order.map((index) => middleIds[index]), record.obra_fim];
  const legs = route.legs.map((leg, index) => ({
    de: sequence[index], para: sequence[index + 1],
    segundos: seconds(leg.duration), metros: leg.distanceMeters ?? 0,
  }));
  return { sequence, legs, segundos: seconds(route.duration), metros: route.distanceMeters ?? 0, ordem_otimizada: route.optimizedIntermediateWaypointIndex ?? null };
}

// Corta a volta no trecho mais demorado: o passeio começa logo depois do trecho cortado e termina logo antes dele.
function cutLoop(loop) {
  const slowest = loop.legs.reduce((best, leg, index) => (leg.segundos > loop.legs[best].segundos ? index : best), 0);
  const kept = [...loop.legs.slice(slowest + 1), ...loop.legs.slice(0, slowest)];
  return {
    trecho_cortado: loop.legs[slowest],
    ordem: [kept[0].de, ...kept.map((leg) => leg.para)],
    segundos: kept.reduce((sum, leg) => sum + leg.segundos, 0),
    metros: kept.reduce((sum, leg) => sum + leg.metros, 0),
    trechos: kept,
  };
}

function analyze([worksFile, outputFolder, analysisFile]) {
  const ids = readWorks(worksFile).map((work) => work.id);
  const latestByName = {};                                                // se um nome foi pedido mais de uma vez, vale o último
  for (const file of fs.readdirSync(outputFolder).filter((name) => /^resposta_volta_\d+_.+\.json$/.test(name)).sort()) {
    const record = JSON.parse(fs.readFileSync(path.join(outputFolder, file), "utf8"));
    latestByName[record.nome] = { arquivo: file, record };
  }

  const loops = Object.entries(latestByName)
    .filter(([name]) => name.startsWith("volta_"))
    .map(([name, { arquivo, record }]) => {
      const route = readRoute(record);
      return { nome: name, arquivo, partida: record.obra_inicio, volta: route, cortada: route ? cutLoop(route) : null };
    });

  const pairs = [];
  for (const originId of ids) for (const destinationId of ids) {
    if (originId === destinationId) continue;
    const entry = latestByName[`par_${originId}_${destinationId}`];
    const route = entry ? readRoute(entry.record) : null;
    pairs.push({ nome: `par_${originId}_${destinationId}`, arquivo: entry?.arquivo ?? null, ok: route !== null, ...(route ?? {}) });
  }
  const validPairs = pairs.filter((pair) => pair.ok);
  const best = validPairs.reduce((winner, pair) => (
    winner === null || pair.segundos < winner.segundos || (pair.segundos === winner.segundos && pair.metros < winner.metros) ? pair : winner
  ), null);

  const comparisons = loops.filter((loop) => loop.cortada && best).map((loop) => ({
    volta: loop.nome,
    diferenca_segundos: loop.cortada.segundos - best.segundos,
    diferenca_minutos: Number(((loop.cortada.segundos - best.segundos) / 60).toFixed(2)),
    diferenca_porcentagem_sobre_o_melhor_par: Number((100 * (loop.cortada.segundos - best.segundos) / best.segundos).toFixed(2)),
    diferenca_metros: loop.cortada.metros - best.metros,
    mesma_ordem_que_o_melhor_par: JSON.stringify(loop.cortada.ordem) === JSON.stringify(best.sequence),
    mesma_ordem_ao_contrario: JSON.stringify([...loop.cortada.ordem].reverse()) === JSON.stringify(best.sequence),
  }));

  const analysis = {
    pares_com_resposta: `${validPairs.length} de ${pairs.length}`,
    voltas: loops,
    pares: pairs.map(({ nome, arquivo, ok, sequence, segundos, metros, ordem_otimizada }) => ({ nome, arquivo, ok, ordem: sequence, segundos, metros, ordem_otimizada })),
    melhor_par: best ? { nome: best.nome, ordem: best.sequence, segundos: best.segundos, metros: best.metros, trechos: best.legs } : null,
    comparacao_volta_cortada_vs_melhor_par: comparisons,
  };
  const output = JSON.stringify(analysis, null, 2);
  fs.writeFileSync(analysisFile, output);
  console.log(output);
}

if (action === "pedir") await sendRequest(args);
else if (action === "analisar") analyze(args);
else throw new Error("ação desconhecida: use pedir ou analisar");
