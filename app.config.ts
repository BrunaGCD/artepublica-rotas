import { ConfigContext, ExpoConfig } from '@expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? 'arte-publica-permanente',
  slug: config.slug ?? 'arte-publica-permanente',
  // Empty by default (Vercel serves at the domain root). Set EXPO_BASE_URL=/artepublica
  // for the HostGator build, where the app is served from the /artepublica/ subpath.
  experiments: {
    ...config.experiments,
    baseUrl: process.env.EXPO_BASE_URL ?? '',
  },
  extra: {
    ...config.extra,
    googleMapsAPI: process.env.GOOGLE_MAPS_API_WEB || '',
    googleMapsMapId: process.env.GOOGLE_MAPS_MAP_ID || '',
  },
  android: {
    ...config.android,
    permissions: ['INTERNET', 'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'ACCESS_NETWORK_STATE'],
    config: {
      ...config.android?.config,
      googleMaps: {
        apiKey: process.env.GOOGLE_MAPS_API_ANDROID,
      },
    },
  },
  ios: {
    ...config.ios,
    config: {
      ...config.ios?.config,
      googleMapsApiKey: process.env.GOOGLE_MAPS_API_IOS,
    },
  },
});
