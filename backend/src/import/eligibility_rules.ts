// ====================================================================================================
//                     REGRAS QUE DIZEM SE UMA OBRA PODE ENTRAR NUM NOVO ROTEIRO
// ====================================================================================================
// As regras são as da tabela do ADR 003. Nenhuma corrige ou apaga uma obra: bloquear é marcar
// routeEligible como falso e guardar o motivo.

export type HeritageRecord = {                                           // só os campos do acervo que as regras usam
  ID: number;
  Title?: string;
  Address?: string;
  Latitude?: string;
  Longitude?: string;
  Status?: string;
  Removal?: boolean;
  Relocation?: boolean;
};

export type ClassifiedArtwork = {                                        // uma obra depois das regras
  id: number;
  title: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  sourceStatus: string | null;
  routeEligible: boolean;
  blockReasons: string[];
};

export const rioBox = { minLatitude: -23.15, maxLatitude: -22.7, minLongitude: -43.85, maxLongitude: -43.05 };   // área da contagem das obras, não é o limite oficial do Rio
export const remainsStatus = "Permanece em espaço público";             // único Status que deixa a obra entrar
const removedStatuses = ["Removida do espaço público", "Removido do espaço público"];   // mesmo sentido, escrito de dois jeitos
const transferredStatus = "Transferida";                                 // não diz para onde a obra foi
const stolenStatus = "Furtada";
const lendingStatus = "Em cessão de uso em espaço público";              // bloqueada até saber o que significa
const statusesWithOwnRule = [remainsStatus, ...removedStatuses, transferredStatus, stolenStatus, lendingStatus];   // Status que já têm regra própria

export const blockReasons = {                                            // textos que vão em blockReasons
  invalidCoordinate: "coordenada inválida",
  removed: "removida",
  transferred: "transferida ou realocada",
  stolen: "furtada",
  lending: "em cessão de uso",
  noStatus: "sem Status",
  storage: "endereço de depósito",
  sameLocationAsStorage: "mesma coordenada de um depósito",
  otherStatus: "Status sem regra",
};

function isFilled(fieldContent: string | undefined): fieldContent is string {
  return fieldContent != null && fieldContent.trim() !== "";             // só espaço conta como vazio
}

// ----------------------------------------------------------------------------------------------------
//                                    COORDENADA VÁLIDA
// ----------------------------------------------------------------------------------------------------
// Válida se os dois campos viram número inteiros, sem zero e dentro da área da contagem.
export function readCoordinate(latitudeText: string | undefined, longitudeText: string | undefined) {
  if (!isFilled(latitudeText) || !isFilled(longitudeText)) return null;   // campo vazio não tem posição
  const latitude = Number(latitudeText);                                 // o texto inteiro precisa ser um número
  const longitude = Number(longitudeText);                               // "-43.177946,17" não passa

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;   // texto que não vira número
  if (latitude === 0 || longitude === 0) return null;                    // zero costuma ser campo preenchido por engano
  const latitudeInBox = latitude >= rioBox.minLatitude && latitude <= rioBox.maxLatitude;          // de norte a sul
  const longitudeInBox = longitude >= rioBox.minLongitude && longitude <= rioBox.maxLongitude;     // de leste a oeste
  if (!latitudeInBox || !longitudeInBox) return null;                    // longe da área da contagem
  return { latitude, longitude };
}

export function isInStorage(heritage: HeritageRecord) {
  return /dep[oó]sito/i.test(heritage.Address ?? "");                    // o endereço diz que a obra está num depósito
}

export function pointKey(latitude: number, longitude: number) {
  return `${latitude},${longitude}`;                                     // compara os números exatos, sem arredondar
}

// ----------------------------------------------------------------------------------------------------
//                                CLASSIFICAÇÃO DE TODAS AS OBRAS
// ----------------------------------------------------------------------------------------------------
// Recebe o acervo inteiro, porque uma regra compara a coordenada da obra com a dos depósitos.
export function classifyArtworks(heritages: HeritageRecord[]): ClassifiedArtwork[] {
  const storagePoints = new Set<string>();                               // pontos onde há obra com endereço de depósito
  for (const heritage of heritages.filter(isInStorage)) {
    const coordinate = readCoordinate(heritage.Latitude, heritage.Longitude);
    if (coordinate) storagePoints.add(pointKey(coordinate.latitude, coordinate.longitude));
  }

  return heritages.map((heritage) => {
    const coordinate = readCoordinate(heritage.Latitude, heritage.Longitude);   // null se for inválida
    const status = isFilled(heritage.Status) ? heritage.Status : null;   // Status ausente fica vazio
    const reasons: string[] = [];                                        // uma obra pode ter mais de um problema

    if (coordinate === null) reasons.push(blockReasons.invalidCoordinate);
    if (heritage.Removal === true || removedStatuses.includes(status ?? "")) reasons.push(blockReasons.removed);   // campo ou Status
    if (heritage.Relocation === true || status === transferredStatus) reasons.push(blockReasons.transferred);     // campo ou Status
    if (status === stolenStatus) reasons.push(blockReasons.stolen);
    if (status === lendingStatus) reasons.push(blockReasons.lending);
    if (status === null) reasons.push(blockReasons.noStatus);
    if (status !== null && !statusesWithOwnRule.includes(status)) reasons.push(blockReasons.otherStatus);   // Status novo, que nenhuma regra conhece

    const sameLocationAsStorage = coordinate !== null && storagePoints.has(pointKey(coordinate.latitude, coordinate.longitude));
    if (isInStorage(heritage)) reasons.push(blockReasons.storage);       // inclusive a 254, que diz que permanece
    else if (sameLocationAsStorage) reasons.push(blockReasons.sameLocationAsStorage);   // caso da 312

    return {
      id: heritage.ID,
      title: isFilled(heritage.Title) ? heritage.Title : null,
      address: isFilled(heritage.Address) ? heritage.Address : null,
      latitude: coordinate?.latitude ?? null,                            // transferidas ficam com a coordenada original
      longitude: coordinate?.longitude ?? null,
      sourceStatus: status === null ? null : heritage.Status ?? null,    // o texto original, sem trim
      routeEligible: reasons.length === 0 && status === remainsStatus,   // só "Permanece" e sem nenhum bloqueio
      blockReasons: reasons,
    };
  });
}
