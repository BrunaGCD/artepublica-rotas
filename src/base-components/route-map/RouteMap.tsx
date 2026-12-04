import { JSX } from 'react';

import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';

import { azul, decodePolyline, magenta } from '@utils';

import { RouteMapProps } from './types';

// Versão do aplicativo, mais simples: o traçado e um marcador por obra, com o nome ao tocar.
function RouteMap({ stops, encodedPolylines }: RouteMapProps): JSX.Element {
  const paths = encodedPolylines.map((encodedPolyline) => decodePolyline(encodedPolyline));
  const allPoints = [...paths.flat(), ...stops];

  const latitudes = allPoints.map((point) => point.latitude);
  const longitudes = allPoints.map((point) => point.longitude);
  const hasPoints = allPoints.length > 0;
  const region = {
    latitude: hasPoints ? (Math.min(...latitudes) + Math.max(...latitudes)) / 2 : -22.910972, // centro do traçado
    longitude: hasPoints ? (Math.min(...longitudes) + Math.max(...longitudes)) / 2 : -43.17156,
    latitudeDelta: hasPoints ? (Math.max(...latitudes) - Math.min(...latitudes)) * 1.4 + 0.005 : 0.1, // folga nas bordas
    longitudeDelta: hasPoints ? (Math.max(...longitudes) - Math.min(...longitudes)) * 1.4 + 0.005 : 0.1,
  };

  return (
    <MapView style={{ width: '100%', height: '100%' }} provider={PROVIDER_GOOGLE} region={region}>
      {paths.map((path, index) => (
        <Polyline key={index} coordinates={path} strokeColor={azul} strokeWidth={5} />
      ))}
      {stops.map((stop) => (
        <Marker
          key={`${stop.number}-${stop.title}`}
          coordinate={{ latitude: stop.latitude, longitude: stop.longitude }}
          title={`${stop.number}. ${stop.title}`}
          pinColor={magenta}
        />
      ))}
    </MapView>
  );
}

export default RouteMap;
