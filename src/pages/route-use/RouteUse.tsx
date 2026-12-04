import { JSX, useEffect, useState } from 'react';

import { ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  ActionButton,
  artworkName,
  ChoiceGroup,
  MessageBox,
  PlannedRouteDetails,
  travelModeOptions,
  WarningList,
} from '@components';
import {
  errorTextFor,
  findRoute,
  listRoutes,
  PlannedRoute,
  requestRouteForUse,
  RouteArtwork,
  RouteSummary,
  RouteWarning,
  SavedRoute,
  TravelMode,
  UserPosition,
} from '@utils';

type LocationChoice = 'not_asked' | 'accepted' | 'refused'; // a pessoa decide antes de o site pedir a posição

// Pede a posição ao navegador. Se ele não tiver localização ou a pessoa negar, segue sem ela.
function getUserPosition(): Promise<UserPosition | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      () => resolve(null), // negou no navegador ou a posição não veio
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  });
}

// ====================================================================================================
//                                USAR UM ROTEIRO GUARDADO (SEM SENHA)
// ====================================================================================================
function RouteUse(): JSX.Element {
  const [routes, setRoutes] = useState<RouteSummary[] | null>(null); // null enquanto a lista não chegou
  const [listError, setListError] = useState<string | null>(null);

  const [route, setRoute] = useState<SavedRoute | null>(null); // roteiro escolhido, com as obras
  const [routeWarnings, setRouteWarnings] = useState<RouteWarning[]>([]);
  const [travelMode, setTravelMode] = useState<TravelMode>('WALK');

  const [locationChoice, setLocationChoice] = useState<LocationChoice>('not_asked');
  const [showLocationNotice, setShowLocationNotice] = useState(false);
  const [locationUnavailable, setLocationUnavailable] = useState(false); // aceitou, mas o navegador não deu a posição

  const [plannedRoute, setPlannedRoute] = useState<PlannedRoute | null>(null);
  const [plannedWarnings, setPlannedWarnings] = useState<RouteWarning[]>([]);
  const [loadingText, setLoadingText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    listRoutes()
      .then(setRoutes)
      .catch((error) => setListError(errorTextFor(error)));
  }, []);

  const artworksById = new Map<number, RouteArtwork>(route?.artworks.map((artwork) => [artwork.id, artwork]) ?? []);

  function clearPlannedRoute() {
    setPlannedRoute(null); // traçado antigo não vale para outro roteiro ou modo
    setPlannedWarnings([]);
    setErrorText(null);
    setLocationUnavailable(false);
  }

  async function chooseRoute(routeId: number) {
    clearPlannedRoute();
    setShowLocationNotice(false);
    setLoadingText('Carregando o roteiro...');
    try {
      const answer = await findRoute(routeId);
      setRoute(answer.route);
      setRouteWarnings(answer.warnings);
    } catch (error) {
      setErrorText(errorTextFor(error));
    }
    setLoadingText(null);
  }

  function chooseTravelMode(newTravelMode: TravelMode) {
    setTravelMode(newTravelMode);
    clearPlannedRoute(); // o traçado só é pedido de novo quando a pessoa clica
  }

  // ----------------------------------------------------------------------------------------------------
  //                                   PEDIDO DO TRAÇADO DO DIA
  // ----------------------------------------------------------------------------------------------------
  async function requestPlannedRoute(useLocation: boolean) {
    if (route === null) return;
    clearPlannedRoute();

    let userPosition: UserPosition | null = null;
    if (useLocation) {
      setLoadingText('Pedindo a sua localização ao navegador...');
      userPosition = await getUserPosition();
      setLocationUnavailable(userPosition === null);
    }

    setLoadingText('Calculando o traçado...');
    try {
      const answer = await requestRouteForUse(route.id, travelMode, userPosition); // a posição só vai neste pedido
      setPlannedRoute(answer.plannedRoute);
      setPlannedWarnings(answer.warnings);
    } catch (error) {
      setErrorText(errorTextFor(error));
    }
    setLoadingText(null);
  }

  function onSeeRoutePress() {
    if (locationChoice === 'not_asked') {
      setShowLocationNotice(true); // o aviso vem antes de qualquer pedido de posição
      return;
    }
    requestPlannedRoute(locationChoice === 'accepted');
  }

  function answerLocationNotice(accepted: boolean) {
    setLocationChoice(accepted ? 'accepted' : 'refused');
    setShowLocationNotice(false);
    requestPlannedRoute(accepted);
  }

  // ----------------------------------------------------------------------------------------------------
  //                                            TELA
  // ----------------------------------------------------------------------------------------------------
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.content}>
        <Text role='heading' aria-level={1} style={styles.pageTitle}>
          Roteiros
        </Text>
        <Text>Escolha um roteiro e um modo para ver o traçado pelas ruas, calculado pelo Google.</Text>

        <Text role='heading' aria-level={2} style={styles.sectionTitle}>
          1. Roteiro
        </Text>
        {listError && <MessageBox kind='error' text={listError} />}
        {routes === null && !listError && <MessageBox kind='info' text='Carregando os roteiros...' />}
        {routes?.length === 0 && <MessageBox kind='info' text='Ainda não há roteiros guardados.' />}
        <View role='list' style={styles.routeList}>
          {routes?.map((routeSummary) => {
            const orderText = routeSummary.orderMethod === 'manual' ? 'com ordem' : 'sem ordem';
            const label = `${routeSummary.name} (${routeSummary.artworkCount} obras, ${orderText})`;
            const isChosen = route?.id === routeSummary.id;
            return (
              <View role='listitem' key={routeSummary.id}>
                <ActionButton
                  label={isChosen ? `✓ ${label}` : label}
                  accessibilityLabel={isChosen ? `${label}, escolhido` : `Escolher ${label}`}
                  variant={isChosen ? 'main' : 'light'}
                  onPress={() => chooseRoute(routeSummary.id)}
                />
              </View>
            );
          })}
        </View>

        {route && (
          <>
            <Text role='heading' aria-level={2} style={styles.sectionTitle}>
              {`Obras de "${route.name}"`}
            </Text>
            <Text>
              {route.orderMethod === 'manual'
                ? 'Roteiro com ordem: as obras são visitadas nesta ordem.'
                : 'Roteiro sem ordem: o Google calcula a ordem no uso, a partir de onde você está.'}
            </Text>
            <View role='list'>
              {route.artworks.map((artwork, index) => (
                <Text role='listitem' key={artwork.id}>
                  {`${route.orderMethod === 'manual' ? `${index + 1}.` : '•'} ${artworkName(artwork, artwork.id)}${artwork.address ? `, ${artwork.address}` : ''}`}
                </Text>
              ))}
            </View>
            <WarningList warnings={routeWarnings} artworksById={artworksById} />

            <Text role='heading' aria-level={2} style={styles.sectionTitle}>
              2. Modo
            </Text>
            <ChoiceGroup
              groupLabel='Modo de viagem'
              options={travelModeOptions}
              selected={travelMode}
              onChange={chooseTravelMode}
            />

            <Text role='heading' aria-level={2} style={styles.sectionTitle}>
              3. Traçado
            </Text>
            <ActionButton label='Ver traçado' onPress={onSeeRoutePress} disabled={loadingText !== null} />

            {showLocationNotice && (
              <View aria-live='polite' style={styles.locationNotice}>
                <Text role='heading' aria-level={3} style={styles.noticeTitle}>
                  Usar a sua localização?
                </Text>
                <Text>
                  A localização serve só para o traçado começar onde você está. Ela vai apenas neste pedido ao backend,
                  que a envia ao Google para calcular o traçado, e não é guardada. Sem ela, o traçado começa numa das
                  obras do roteiro.
                </Text>
                <View style={styles.buttonRow}>
                  <ActionButton label='Usar minha localização' onPress={() => answerLocationNotice(true)} />
                  <ActionButton
                    label='Seguir sem localização'
                    variant='light'
                    onPress={() => answerLocationNotice(false)}
                  />
                </View>
              </View>
            )}

            {locationChoice !== 'not_asked' && !showLocationNotice && (
              <View style={styles.buttonRow}>
                <Text>
                  {locationChoice === 'accepted'
                    ? 'Você aceitou usar a localização.'
                    : 'Você escolheu seguir sem localização.'}
                </Text>
                <ActionButton
                  label='Mudar a escolha da localização'
                  variant='light'
                  onPress={() => {
                    setLocationChoice('not_asked');
                    setShowLocationNotice(true);
                  }}
                />
              </View>
            )}

            {locationUnavailable && (
              <MessageBox kind='info' text='O navegador não informou a localização, então o traçado segue sem ela.' />
            )}
            {loadingText && <MessageBox kind='info' text={loadingText} />}
            {errorText && <MessageBox kind='error' text={errorText} />}
            {plannedRoute && (
              <PlannedRouteDetails plannedRoute={plannedRoute} warnings={plannedWarnings} artworksById={artworksById} />
            )}
          </>
        )}
        {!route && errorText && <MessageBox kind='error' text={errorText} />}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    padding: 16,
    alignItems: 'center',
  },
  content: {
    width: '100%',
    maxWidth: 1000,
    gap: 10,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 12,
  },
  routeList: {
    gap: 8,
  },
  locationNotice: {
    borderWidth: 1,
    borderColor: '#2B61C6',
    backgroundColor: '#EEF3FC',
    borderRadius: 6,
    padding: 12,
    gap: 8,
  },
  noticeTitle: {
    fontWeight: '700',
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
});

export default RouteUse;
