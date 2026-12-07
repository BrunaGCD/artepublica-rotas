import { JSX, useEffect, useState } from 'react';

import { MaterialIcons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@base-components';
import {
  ActionButton,
  artworkName,
  ChoiceGroup,
  Collapsible,
  MessageBox,
  orderMethodIcons,
  PageHeader,
  PlannedRouteDetails,
  RouteCard,
  routeCardSubtitle,
  StepCard,
  travelModeOptions,
  WarningList,
} from '@components';
import {
  branco,
  errorTextFor,
  findRoute,
  listRoutes,
  magenta,
  PlannedRoute,
  requestRouteForUse,
  rosa,
  RouteArtwork,
  RouteSummary,
  RouteWarning,
  SavedRoute,
  TravelMode,
  UserPosition,
  vinho,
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

  function changeLocationChoice() {
    setLocationChoice('not_asked');
    setShowLocationNotice(true); // mostra o aviso de novo, antes de qualquer pedido
  }

  // ----------------------------------------------------------------------------------------------------
  //                                            TELA
  // ----------------------------------------------------------------------------------------------------
  return (
    <View style={styles.screen}>
      <PageHeader title='Roteiros' />
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.content}>
          <StepCard number={1} title='Escolha um roteiro'>
            {listError && <MessageBox kind='error' text={listError} />}
            {routes === null && !listError && <MessageBox kind='info' text='Carregando os roteiros...' />}
            {routes?.length === 0 && <MessageBox kind='info' text='Ainda não há roteiros.' />}
            <View style={styles.cards}>
              {routes?.map((routeSummary) => (
                <RouteCard
                  key={routeSummary.id}
                  title={routeSummary.name}
                  subtitle={routeCardSubtitle(routeSummary.artworkCount, routeSummary.orderMethod)}
                  icon={orderMethodIcons[routeSummary.orderMethod]}
                  selected={route?.id === routeSummary.id}
                  onPress={() => chooseRoute(routeSummary.id)}
                />
              ))}
            </View>
          </StepCard>

          {route && (
            <StepCard number={2} title={route.name}>
              <WarningList warnings={routeWarnings} artworksById={artworksById} />
              <Collapsible label={`Ver as ${route.artworks.length} obras`}>
                {route.artworks.map((artwork, index) => (
                  <Text key={artwork.id}>
                    {`${route.orderMethod === 'manual' ? `${index + 1}.` : '•'} ${artworkName(artwork, artwork.id)}`}
                  </Text>
                ))}
              </Collapsible>

              <ChoiceGroup options={travelModeOptions} selected={travelMode} onChange={chooseTravelMode} />
              <ActionButton label='Ver traçado' icon='map' onPress={onSeeRoutePress} disabled={loadingText !== null} />

              {showLocationNotice && (
                <View style={styles.locationNotice}>
                  <View style={styles.row}>
                    <MaterialIcons name='my-location' size={20} color={magenta} />
                    <Text style={styles.noticeTitle}>Usar a sua localização?</Text>
                  </View>
                  <Text style={styles.noticeText}>
                    Ela só serve para o traçado começar onde você está: vai neste pedido para o Google calcular o
                    traçado e não é guardada. Sem ela, o traçado começa numa obra do roteiro.
                  </Text>
                  <View style={styles.row}>
                    <ActionButton
                      label='Usar localização'
                      icon='my-location'
                      onPress={() => answerLocationNotice(true)}
                    />
                    <ActionButton
                      label='Sem localização'
                      icon='location-off'
                      variant='light'
                      onPress={() => answerLocationNotice(false)}
                    />
                  </View>
                </View>
              )}

              {locationChoice !== 'not_asked' && !showLocationNotice && (
                <View style={styles.row}>
                  <MaterialIcons
                    name={locationChoice === 'accepted' ? 'my-location' : 'location-off'}
                    size={18}
                    color={vinho}
                  />
                  <Text style={styles.small}>
                    {locationChoice === 'accepted' ? 'Com a sua localização' : 'Sem a sua localização'}
                  </Text>
                  <ActionButton label='Mudar' variant='light' onPress={changeLocationChoice} />
                </View>
              )}

              {locationUnavailable && (
                <MessageBox kind='info' text='O navegador não deu a localização, então o traçado segue sem ela.' />
              )}
              {loadingText && <MessageBox kind='info' text={loadingText} />}
              {errorText && <MessageBox kind='error' text={errorText} />}
              {plannedRoute && (
                <PlannedRouteDetails
                  plannedRoute={plannedRoute}
                  warnings={plannedWarnings}
                  artworksById={artworksById}
                />
              )}
            </StepCard>
          )}
          {!route && errorText && <MessageBox kind='error' text={errorText} />}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: branco,
  },
  page: {
    padding: 16,
    alignItems: 'center',
  },
  content: {
    width: '100%',
    maxWidth: 1000,
    gap: 16,
  },
  cards: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  locationNotice: {
    borderWidth: 1,
    borderColor: magenta,
    backgroundColor: rosa,
    borderRadius: 8,
    padding: 12,
    gap: 8,
  },
  noticeTitle: {
    fontWeight: '700',
  },
  noticeText: {
    color: vinho,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  small: {
    fontSize: 13,
    color: vinho,
  },
});

export default RouteUse;
