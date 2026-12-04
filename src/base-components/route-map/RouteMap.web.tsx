/// <reference types="google.maps" />

import { JSX, useEffect, useRef, useState } from 'react';

import { Wrapper } from '@googlemaps/react-wrapper';
import { default as Constants } from 'expo-constants';

import { azul, decodePolyline, magenta } from '@utils';

import { RouteMapProps } from './types';

// Mesmas opções do mapa da página inicial, porque o Google só carrega o script uma vez por página.
function RouteMap({ stops, encodedPolylines }: RouteMapProps): JSX.Element {
  return (
    <Wrapper apiKey={Constants.expoConfig?.extra?.googleMapsAPI} libraries={['marker']}>
      <RouteMapCanvas stops={stops} encodedPolylines={encodedPolylines} />
    </Wrapper>
  );
}

// Marcador redondo com o número da obra na ordem de visita.
function createNumberContent(number: number): HTMLElement {
  const circle = document.createElement('div');
  circle.textContent = String(number);
  circle.style.cssText = `background:${magenta};color:#fff;border:2px solid #fff;border-radius:50%;width:28px;height:28px;display:flex;align-items:center;justify-content:center;font:600 14px sans-serif;box-shadow:0 1px 3px rgba(0,0,0,.5);`;
  return circle;
}

function RouteMapCanvas({ stops, encodedPolylines }: RouteMapProps): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<google.maps.Map>();

  useEffect(() => {
    if (ref.current && !map) {
      const center = { lat: -22.910972, lng: -43.17156 }; // centro do Rio, como no mapa da página inicial
      setMap(
        new window.google.maps.Map(ref.current, {
          center,
          zoom: 13,
          mapId: Constants.expoConfig?.extra?.googleMapsMapId,
        }),
      );
    }
  }, [ref, map]);

  useEffect(() => {
    if (!map) return;
    const bounds = new google.maps.LatLngBounds(); // área que mostra o traçado inteiro

    const lines = encodedPolylines.map((encodedPolyline) => {
      const path = decodePolyline(encodedPolyline).map((point) => ({ lat: point.latitude, lng: point.longitude }));
      path.forEach((point) => bounds.extend(point));
      return new google.maps.Polyline({ map, path, strokeColor: azul, strokeOpacity: 0.85, strokeWeight: 5 });
    });

    const markers = stops.map((stop) => {
      const position = { lat: stop.latitude, lng: stop.longitude };
      bounds.extend(position);
      return new google.maps.marker.AdvancedMarkerElement({
        map,
        position,
        title: `${stop.number}. ${stop.title}`, // o leitor de tela e o mouse mostram o nome da obra
        content: createNumberContent(stop.number),
      });
    });

    if (!bounds.isEmpty()) map.fitBounds(bounds, 40);

    return () => {
      lines.forEach((line) => line.setMap(null)); // tira o traçado anterior antes de desenhar o novo
      markers.forEach((marker) => (marker.map = null));
    };
  }, [map, stops, encodedPolylines]);

  return <div style={{ width: '100%', height: '100%' }} ref={ref} />;
}

export default RouteMap;
