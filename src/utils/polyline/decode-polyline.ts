// ====================================================================================================
//                  TRAÇADO DO GOOGLE (ENCODED POLYLINE) PARA UMA LISTA DE PONTOS
// ====================================================================================================
// O formato guarda cada ponto como a diferença para o anterior, em blocos de 5 bits, com 5 casas decimais.

export type MapPoint = { latitude: number; longitude: number };

function decodePolyline(encodedPolyline: string): MapPoint[] {
  const points: MapPoint[] = [];
  let index = 0; // posição atual no texto
  let latitude = 0; // somas das diferenças, em centésimos de milésimo de grau
  let longitude = 0;

  function readNextNumber(): number {
    let result = 0;
    let shift = 0;
    let chunk = 0;
    do {
      chunk = encodedPolyline.charCodeAt(index) - 63; // cada letra carrega 5 bits mais o bit de continuação
      index++;
      result |= (chunk & 0x1f) << shift;
      shift += 5;
    } while (chunk >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1; // o último bit diz se é negativo
  }

  while (index < encodedPolyline.length) {
    latitude += readNextNumber();
    longitude += readNextNumber();
    points.push({ latitude: latitude / 1e5, longitude: longitude / 1e5 });
  }

  return points;
}

export default decodePolyline;
