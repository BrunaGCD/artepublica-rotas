// ====================================================================================================
//                       ANÁLISE: TODOS OS NÚMEROS DO RELATÓRIO SAEM DAQUI
// ====================================================================================================
// Uso: node analisar.mts "<pasta de trabalho com os projetos>" "<pasta de saída>"
// Lê os registros de cada projeto e grava resumo.json e tabelas.md. Nenhum número é digitado à mão.
import fs from 'node:fs';                                                // lê os registros e grava o resumo
import path from 'node:path';                                            // monta os caminhos

const workFolder = path.resolve(process.argv[2]);                        // pasta com os quatro projetos
const outputFolder = path.resolve(process.argv[3]);                      // onde o resumo vai ser gravado

// ----------------------------------------------------------------------------------------------------
//                                          FUNÇÕES
// ----------------------------------------------------------------------------------------------------
function readJsonLines(filePath: string): Record<string, unknown>[] {
  if (!fs.existsSync(filePath)) return [];                                // medição que não aconteceu
  return fs.readFileSync(filePath, 'utf8').split('\n').filter((line) => line.trim() !== '').map((line) => JSON.parse(line));
}

// Quartil por interpolação linear entre as posições, o método padrão do R (tipo 7) e do NumPy.
function quantile(sortedValues: number[], fraction: number): number {
  const position = (sortedValues.length - 1) * fraction;                 // posição na lista, pode cair entre dois valores
  const below = Math.floor(position);                                    // valor de baixo
  const above = Math.ceil(position);                                     // valor de cima
  return sortedValues[below] + (sortedValues[above] - sortedValues[below]) * (position - below);
}

function summarize(values: number[]) {
  if (values.length === 0) return { quantidade: 0, minimo: null, primeiro_quartil: null, mediana: null, terceiro_quartil: null, maximo: null };
  const sortedValues = [...values].sort((first, second) => first - second);   // os quartis precisam da lista em ordem
  const round = (value: number) => Number(value.toFixed(1));             // uma casa decimal
  return { quantidade: values.length, minimo: round(sortedValues[0]), primeiro_quartil: round(quantile(sortedValues, 0.25)), mediana: round(quantile(sortedValues, 0.5)), terceiro_quartil: round(quantile(sortedValues, 0.75)), maximo: round(sortedValues[sortedValues.length - 1]) };
}

function readCsvWithoutComments(filePath: string): Record<string, string>[] {
  if (!fs.existsSync(filePath)) return [];
  const lines = fs.readFileSync(filePath, 'utf8').split('\n').filter((line) => line.trim() !== '' && !line.startsWith('#'));   // tira o aviso da ODbL
  const rows = lines.map((line) => {
    const fields: string[] = [];                                          // campos da linha, respeitando as aspas
    let field = '';
    let insideQuotes = false;
    for (let position = 0; position < line.length; position++) {
      const character = line[position];
      if (insideQuotes && character === '"' && line[position + 1] === '"') { field += '"'; position++; }   // aspas dobradas viram uma
      else if (character === '"') insideQuotes = !insideQuotes;
      else if (character === ',' && !insideQuotes) { fields.push(field); field = ''; }
      else field += character;
    }
    fields.push(field);
    return fields;
  });
  const header = rows[0];                                                 // primeira linha tem os nomes
  return rows.slice(1).map((row) => Object.fromEntries(header.map((name, index) => [name, row[index]])));
}

// ====================================================================================================
//                                   MEDIÇÃO A: ABRIR O MAPA
// ====================================================================================================
const mapSummaries = [];                                                  // uma linha por serviço e aparelho
for (const service of ['google', 'leaflet-osm']) {
  const records = readJsonLines(path.join(workFolder, service, 'dados', 'abertura_mapa.jsonl')).filter((record) => record.aparelho !== 'teste');   // o teste de compatibilidade não entra
  for (const device of ['computador', 'celular']) {
    const deviceRecords = records.filter((record) => record.aparelho === device);
    const initial = deviceRecords.find((record) => record.inicial === true);   // mostrada à parte
    const normal = deviceRecords.filter((record) => record.inicial !== true);  // as que entram no resumo
    const valid = normal.filter((record) => record.resultado === 'valida');
    mapSummaries.push({
      servico: service,
      aparelho: device,
      aberturas_normais: normal.length,
      falhas: normal.filter((record) => record.resultado === 'falha').length,
      descartadas: normal.filter((record) => record.resultado === 'descartada').length,
      motivos: normal.filter((record) => record.resultado !== 'valida').map((record) => `${record.numero}: ${record.resultado}, ${record.motivo}`),
      inicial_ms: initial ? initial.tempo_ms : null,
      inicial_resultado: initial ? initial.resultado : null,
      tempos_validos_ms: summarize(valid.map((record) => Number(record.tempo_ms))),
      areas_do_mapa: [...new Set(deviceRecords.map((record) => `${record.mapa_largura}x${record.mapa_altura}`))],
    });
  }
}

// ====================================================================================================
//                                  MEDIÇÃO B: CALCULAR A ROTA
// ====================================================================================================
const routeSummaries = [];                                                // uma linha por serviço
for (const service of ['google', 'openrouteservice']) {
  const records = readJsonLines(path.join(workFolder, service, 'dados', 'rotas.jsonl'));
  const initial = records.filter((record) => record.inicial === true);   // teste inicial, fora do resultado
  const rounds = records.filter((record) => record.inicial !== true);
  const successes = rounds.filter((record) => record.resultado === 'sucesso');
  routeSummaries.push({
    servico: service,
    teste_inicial: initial.map((record) => `${record.resultado}, HTTP ${record.codigo_http}, ${record.tempo_ms} ms ${record.motivo}`),
    pedidos: rounds.length,
    sucessos: successes.length,
    falhas: rounds.length - successes.length,
    motivos_das_falhas: rounds.filter((record) => record.resultado !== 'sucesso').map((record) => `rodada ${record.rodada} ${record.par}: ${record.motivo}`),
    tempos_ms: summarize(successes.map((record) => Number(record.tempo_ms))),
    bytes: summarize(successes.map((record) => Number(record.bytes))),
  });
}

// ====================================================================================================
//                               MEDIÇÃO C: DIFERENÇA DAS COORDENADAS
// ====================================================================================================
const differenceRows = readCsvWithoutComments(path.join(workFolder, 'nominatim', 'dados', 'diferencas_nominatim.csv'));
const withResult = differenceRows.filter((row) => row.situacao === 'com resultado');
const differenceSummary = {
  obras: differenceRows.length,
  com_resultado: withResult.length,
  sem_resultado: differenceRows.filter((row) => row.situacao === 'sem resultado').map((row) => Number(row.id)),
  nao_pedidas_ou_falha: differenceRows.filter((row) => row.situacao.startsWith('nao pedido')).map((row) => Number(row.id)),
  diferencas_m: summarize(withResult.map((row) => Number(row.diferenca_m))),
  acima_de_300_m: withResult.filter((row) => Number(row.diferenca_m) > 300).map((row) => `${row.id} (${row.diferenca_m} m, ${row.categoria}/${row.tipo})`),   // diferenças grandes, mostradas uma a uma
  tipos_encontrados: Object.entries(withResult.reduce<Record<string, number>>((totals, row) => { const kind = `${row.categoria}/${row.tipo}`; totals[kind] = (totals[kind] ?? 0) + 1; return totals; }, {})).sort((first, second) => second[1] - first[1]),
};

// ====================================================================================================
//                                         GRAVAR
// ====================================================================================================
fs.mkdirSync(outputFolder, { recursive: true });
const summary = { gerado_em: new Date().toISOString(), quartis: 'interpolação linear entre posições (R tipo 7, padrão do NumPy)', abrir_o_mapa: mapSummaries, calcular_a_rota: routeSummaries, diferenca_das_coordenadas: differenceSummary };
fs.writeFileSync(path.join(outputFolder, 'resumo.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');

const table = (header: string[], rows: unknown[][]) => [`| ${header.join(' | ')} |`, `|${header.map(() => '---').join('|')}|`, ...rows.map((row) => `| ${row.map((cell) => cell ?? '').join(' | ')} |`)].join('\n');
const markdown = [
  '# Tabelas geradas por analisar.mts',
  '',
  `Gerado em ${summary.gerado_em}. Tempos em milissegundos e diferenças em metros. ${summary.quartis}.`,
  '',
  '## Medição A: abrir o mapa (aberturas normais válidas)',
  '',
  table(['Serviço', 'Aparelho', 'Normais', 'Falhas', 'Descartadas', 'Inicial', 'Válidas', 'Mín.', '1º quartil', 'Mediana', '3º quartil', 'Máx.'], mapSummaries.map((line) => [line.servico, line.aparelho, line.aberturas_normais, line.falhas, line.descartadas, line.inicial_ms === null ? 'não feita' : `${line.inicial_ms} (${line.inicial_resultado})`, line.tempos_validos_ms.quantidade, line.tempos_validos_ms.minimo, line.tempos_validos_ms.primeiro_quartil, line.tempos_validos_ms.mediana, line.tempos_validos_ms.terceiro_quartil, line.tempos_validos_ms.maximo])),
  '',
  '## Medição B: calcular a rota a pé (pedidos com sucesso)',
  '',
  table(['Serviço', 'Teste inicial', 'Pedidos', 'Sucessos', 'Falhas', 'Mín.', '1º quartil', 'Mediana', '3º quartil', 'Máx.', 'Mediana de bytes'], routeSummaries.map((line) => [line.servico, line.teste_inicial.join('; ') || 'não feito', line.pedidos, line.sucessos, line.falhas, line.tempos_ms.minimo, line.tempos_ms.primeiro_quartil, line.tempos_ms.mediana, line.tempos_ms.terceiro_quartil, line.tempos_ms.maximo, line.bytes.mediana])),
  '',
  '## Medição C: diferença das coordenadas (Nominatim)',
  '',
  table(['Obras', 'Com resultado', 'Sem resultado', 'Não pedidas ou falha', 'Mín.', '1º quartil', 'Mediana', '3º quartil', 'Máx.'], [[differenceSummary.obras, differenceSummary.com_resultado, differenceSummary.sem_resultado.join(', ') || '0', differenceSummary.nao_pedidas_ou_falha.join(', ') || '0', differenceSummary.diferencas_m.minimo, differenceSummary.diferencas_m.primeiro_quartil, differenceSummary.diferencas_m.mediana, differenceSummary.diferencas_m.terceiro_quartil, differenceSummary.diferencas_m.maximo]]),
  '',
  `Acima de 300 m: ${differenceSummary.acima_de_300_m.join(", ") || "nenhuma"}.`,
  "",
  `Tipos encontrados (categoria/tipo): ${differenceSummary.tipos_encontrados.map(([kind, count]) => `${kind} (${count})`).join(', ') || 'nenhum'}.`,
  '',
].join('\n');
fs.writeFileSync(path.join(outputFolder, 'tabelas.md'), markdown, 'utf8');
console.log(markdown);
