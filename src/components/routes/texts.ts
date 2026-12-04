// ====================================================================================================
//                        TEXTOS DA TELA DE ROTEIROS: MODOS, NÚMEROS E AVISOS
// ====================================================================================================
import { RouteArtwork, RouteWarning, TravelMode } from '@utils';

export const travelModeNames: Record<TravelMode, string> = { WALK: 'A pé', BICYCLE: 'Bicicleta', DRIVE: 'Carro' };

export const travelModeOptions: { value: TravelMode; label: string }[] = [
  { value: 'WALK', label: travelModeNames.WALK },
  { value: 'BICYCLE', label: travelModeNames.BICYCLE },
  { value: 'DRIVE', label: travelModeNames.DRIVE },
];

export function formatDistance(distanceMeters: number): string {
  if (distanceMeters < 1000) return `${Math.round(distanceMeters)} m`;
  const kilometers = (distanceMeters / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }); // 1,2 km
  return `${kilometers} km`;
}

export function formatDuration(durationSeconds: number): string {
  const totalMinutes = Math.max(1, Math.round(durationSeconds / 60)); // trecho curto aparece como 1 min
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = String(totalMinutes % 60).padStart(2, '0');
  return `${hours} h ${minutes} min`;
}

export function artworkName(artwork: RouteArtwork | undefined, artworkId: number): string {
  return artwork?.title ?? `Obra ${artworkId} (sem título)`; // obra sem título no acervo
}

// ----------------------------------------------------------------------------------------------------
//                                   UM TEXTO PARA CADA AVISO
// ----------------------------------------------------------------------------------------------------
const warningTexts: Record<string, string> = {
  beta_walk_bicycle:
    'As rotas a pé e de bicicleta do Google estão em teste (beta) e podem não mostrar com clareza calçadas, caminhos de pedestres ou ciclovias.',
  unordered_preview:
    'A prévia do roteiro sem ordem só mostra se o conjunto de obras é realista, ou seja, se nenhuma obra ficou longe demais sem querer. No uso, o traçado vai mudar muito, porque parte da posição de quem usa.',
  optimized_order_may_change_by_mode:
    'A ordem otimizada é calculada pelo Google pelo tempo de viagem e pode mudar de um modo para outro e de um pedido para outro.',
  comparison_street_distance:
    'A comparação mostra o tempo e a distância de cada ordem, com as mesmas obras, e a distância é pelas ruas.',
  without_user_position:
    'O traçado não parte de onde você está, porque a sua localização não foi usada. Ele começa numa das obras do roteiro.',
  blocked_artworks:
    'Algumas obras deste roteiro não podem mais entrar em roteiros novos, mas continuam neste, como foram guardadas:',
  shared_location:
    'Algumas obras têm a mesma coordenada de outras obras do acervo. Cada uma continua sendo uma parada, e no mapa os marcadores podem ficar um em cima do outro:',
};

export function warningText(warning: RouteWarning, artworksById: Map<number, RouteArtwork>): string {
  const text = warningTexts[warning.code] ?? `Aviso do backend sem texto na tela: ${warning.code}.`;
  if (warning.artworkIds === undefined || warning.artworkIds.length === 0) return text;

  const artworkDescriptions = warning.artworkIds.map((artworkId) => {
    const artwork = artworksById.get(artworkId);
    const name = artworkName(artwork, artworkId);
    if (warning.code === 'blocked_artworks' && artwork?.blockReasons) return `${name} (${artwork.blockReasons})`; // o motivo do bloqueio
    return name;
  });
  return `${text} ${artworkDescriptions.join('; ')}.`;
}
