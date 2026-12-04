import { JSX } from 'react';

import { StyleSheet, Text, View } from 'react-native';

import { RouteMap, RouteMapStop } from '@base-components';
import { PlannedRoute, RouteArtwork, RouteWarning } from '@utils';

import { artworkName, formatDistance, formatDuration, travelModeNames } from './texts';
import WarningList from './WarningList';

type PlannedRouteDetailsProps = {
  plannedRoute: PlannedRoute;
  warnings: RouteWarning[];
  artworksById: Map<number, RouteArtwork>; // nome e posição de cada obra do traçado
};

// O traçado devolvido pelo backend: o mapa, e ao lado (ou abaixo) a mesma ordem em texto, trecho a trecho.
function PlannedRouteDetails({ plannedRoute, warnings, artworksById }: PlannedRouteDetailsProps): JSX.Element {
  const orderNumberById = new Map(plannedRoute.artworkOrder.map((artworkId, index) => [artworkId, index + 1])); // número de cada obra na visita

  const stops: RouteMapStop[] = [];
  plannedRoute.artworkOrder.forEach((artworkId, index) => {
    const artwork = artworksById.get(artworkId);
    if (artwork?.latitude == null || artwork.longitude == null) return; // o backend não traça obra sem coordenada
    stops.push({
      number: index + 1,
      title: artworkName(artwork, artworkId),
      latitude: artwork.latitude,
      longitude: artwork.longitude,
    });
  });

  function placeName(artworkId: number | null): string {
    if (artworkId === null) return 'sua posição'; // o trecho que sai de onde a pessoa está
    return `${orderNumberById.get(artworkId)}. ${artworkName(artworksById.get(artworkId), artworkId)}`;
  }

  const startText =
    plannedRoute.startsAt === 'user_position'
      ? 'O traçado parte da sua posição.'
      : 'O traçado começa na obra 1 da ordem abaixo.';

  return (
    <View style={styles.container}>
      <WarningList warnings={warnings} artworksById={artworksById} />

      <View style={styles.columns}>
        <View style={styles.mapBox}>
          <RouteMap stops={stops} encodedPolylines={plannedRoute.legs.map((leg) => leg.encodedPolyline)} />
        </View>

        <View style={styles.textBox}>
          <Text role='heading' aria-level={3} style={styles.title}>
            {`Traçado (${travelModeNames[plannedRoute.travelMode].toLowerCase()})`}
          </Text>
          <Text style={styles.total}>
            {`Total: ${formatDuration(plannedRoute.durationSeconds)} e ${formatDistance(plannedRoute.distanceMeters)} pelas ruas.`}
          </Text>
          <Text>{startText}</Text>

          <Text role='heading' aria-level={4} style={styles.subtitle}>
            Ordem de visita
          </Text>
          <View role='list'>
            {plannedRoute.artworkOrder.map((artworkId, index) => (
              <Text role='listitem' key={artworkId}>
                {`${index + 1}. ${artworkName(artworksById.get(artworkId), artworkId)}`}
              </Text>
            ))}
          </View>

          <Text role='heading' aria-level={4} style={styles.subtitle}>
            Trechos
          </Text>
          <View role='list'>
            {plannedRoute.legs.map((leg, index) => (
              <Text role='listitem' key={index} style={styles.leg}>
                {`De ${placeName(leg.fromArtworkId)} até ${placeName(leg.toArtworkId)}: ${formatDuration(leg.durationSeconds)}, ${formatDistance(leg.distanceMeters)}`}
              </Text>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  columns: {
    flexDirection: 'row',
    flexWrap: 'wrap', // em tela pequena, o texto desce para baixo do mapa
    gap: 16,
  },
  mapBox: {
    flexGrow: 1,
    flexBasis: 320,
    height: 380,
    minWidth: 260,
  },
  textBox: {
    flexGrow: 1,
    flexBasis: 280,
    gap: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    fontWeight: '700',
    marginTop: 8,
  },
  total: {
    fontWeight: '600',
  },
  leg: {
    marginBottom: 2,
  },
});

export default PlannedRouteDetails;
