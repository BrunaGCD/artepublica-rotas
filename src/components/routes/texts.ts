// ====================================================================================================
//                     TEXTOS DA TELA DE ROTEIROS: MODOS, TIPOS, NÚMEROS E AVISOS
// ====================================================================================================
import { ComponentProps } from 'react';

import { MaterialIcons } from '@expo/vector-icons';

import { OrderMethod, RouteArtwork, RouteWarning, TravelMode } from '@utils';

export type IconName = ComponentProps<typeof MaterialIcons>['name']; // nome de um ícone do MaterialIcons

export type ChoiceOption<Value extends string> = { value: Value; label: string; icon: IconName };

export const travelModeNames: Record<TravelMode, string> = { WALK: 'A pé', BICYCLE: 'Bicicleta', DRIVE: 'Carro' };

// O modo no meio de uma frase, como em "a ordem otimizada de bicicleta".
export const travelModePhrases: Record<TravelMode, string> = {
  WALK: 'a pé',
  BICYCLE: 'de bicicleta',
  DRIVE: 'de carro',
};

export const travelModeIcons: Record<TravelMode, IconName> = {
  WALK: 'directions-walk',
  BICYCLE: 'directions-bike',
  DRIVE: 'directions-car',
};

export const travelModeOptions: ChoiceOption<TravelMode>[] = [
  { value: 'WALK', label: travelModeNames.WALK, icon: travelModeIcons.WALK },
  { value: 'BICYCLE', label: travelModeNames.BICYCLE, icon: travelModeIcons.BICYCLE },
  { value: 'DRIVE', label: travelModeNames.DRIVE, icon: travelModeIcons.DRIVE },
];

export const orderMethodNames: Record<OrderMethod, string> = { manual: 'Com ordem', unordered: 'Sem ordem' };

export const orderMethodIcons: Record<OrderMethod, IconName> = { manual: 'format-list-numbered', unordered: 'shuffle' };

export const orderMethodOptions: ChoiceOption<OrderMethod>[] = [
  { value: 'manual', label: orderMethodNames.manual, icon: orderMethodIcons.manual },
  { value: 'unordered', label: orderMethodNames.unordered, icon: orderMethodIcons.unordered },
];

export const orderMethodHints: Record<OrderMethod, string> = {
  manual: 'A ordem que você montar é a ordem da visita.',
  unordered: 'O Google calcula a ordem na hora do uso.',
};

export function routeCardSubtitle(artworkCount: number, orderMethod: OrderMethod): string {
  return `${artworkCount} obras · ${orderMethodNames[orderMethod].toLowerCase()}`; // "5 obras · com ordem"
}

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
    'Esta prévia só mostra se nenhuma obra ficou longe demais. No uso, o traçado muda, porque parte de onde a pessoa está.',
  optimized_order_may_change_by_mode:
    'O Google ordena pelo tempo de viagem, e a ordem pode mudar de um modo ou de um pedido para outro.',
  comparison_street_distance: 'Cada ordem usa as mesmas obras, com o tempo e a distância pelas ruas.',
  without_user_position: 'Sem a sua localização, o traçado começa numa obra do roteiro.',
  blocked_artworks: 'Estas obras não entram mais em roteiros novos, mas continuam neste:',
  shared_location:
    'Estas obras têm a mesma coordenada de outras. Cada uma é uma parada, mas os marcadores podem ficar um em cima do outro:',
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
