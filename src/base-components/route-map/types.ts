export type RouteMapStop = {
  number: number; // posição na ordem de visita, a partir de 1
  title: string;
  latitude: number;
  longitude: number;
};

export type RouteMapProps = {
  stops: RouteMapStop[];
  encodedPolylines: string[]; // um traçado do Google por trecho
};
