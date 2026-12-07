import { JSX } from 'react';

import { MaterialIcons } from '@expo/vector-icons';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { RouteMap, RouteMapStop, Text } from '@base-components';
import { magenta, PlannedRoute, RouteArtwork, RouteWarning, vinho } from '@utils';

import Collapsible from './Collapsible';
import { artworkName, formatDistance, formatDuration, travelModeIcons } from './texts';
import WarningList from './WarningList';

type PlannedRouteDetailsProps = {
  plannedRoute: PlannedRoute;
  warnings: RouteWarning[];
  artworksById: Map<number, RouteArtwork>; // nome e posição de cada obra do traçado
};

// O traçado devolvido pelo backend: o total em destaque, o mapa grande e a ordem com os trechos recolhida.
function PlannedRouteDetails({ plannedRoute, warnings, artworksById }: PlannedRouteDetailsProps): JSX.Element {
  const { width } = useWindowDimensions();
  const mapHeight = width < 600 ? 340 : 440; // no celular o mapa não ocupa a tela inteira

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

  function placeNumber(artworkId: number | null): string {
    if (artworkId === null) return 'Você'; // o trecho que sai de onde a pessoa está
    return String(orderNumberById.get(artworkId));
  }

  const startText = plannedRoute.startsAt === 'user_position' ? 'Começa onde você está.' : 'Começa na obra 1.';

  return (
    <View style={styles.container}>
      <WarningList warnings={warnings} artworksById={artworksById} />

      <View style={styles.summary}>
        <MaterialIcons name={travelModeIcons[plannedRoute.travelMode]} size={32} color={magenta} />
        <View>
          <Text style={styles.total}>
            {`${formatDuration(plannedRoute.durationSeconds)} · ${formatDistance(plannedRoute.distanceMeters)}`}
          </Text>
          <Text style={styles.small}>{`${startText} Distância pelas ruas.`}</Text>
        </View>
      </View>

      <View style={[styles.mapBox, { height: mapHeight }]}>
        <RouteMap stops={stops} encodedPolylines={plannedRoute.legs.map((leg) => leg.encodedPolyline)} />
      </View>

      <Collapsible label='Ver ordem e trechos'>
        <Text style={styles.subtitle}>Ordem</Text>
        {plannedRoute.artworkOrder.map((artworkId, index) => (
          <Text key={artworkId}>{`${index + 1}. ${artworkName(artworksById.get(artworkId), artworkId)}`}</Text>
        ))}

        <Text style={styles.subtitle}>Trechos</Text>
        {plannedRoute.legs.map((leg, index) => (
          <Text key={index}>
            {`${placeNumber(leg.fromArtworkId)} → ${placeNumber(leg.toArtworkId)}: ${formatDuration(leg.durationSeconds)}, ${formatDistance(leg.distanceMeters)}`}
          </Text>
        ))}
      </Collapsible>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  total: {
    fontSize: 26,
    fontWeight: '700',
  },
  small: {
    fontSize: 13,
    color: vinho,
  },
  mapBox: {
    width: '100%',
    borderRadius: 8,
    overflow: 'hidden',
  },
  subtitle: {
    fontWeight: '700',
    marginTop: 6,
  },
});

export default PlannedRouteDetails;
