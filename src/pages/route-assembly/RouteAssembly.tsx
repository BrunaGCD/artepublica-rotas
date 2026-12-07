import { JSX, useState } from 'react';

import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@base-components';
import {
  ActionButton,
  artworkName,
  ChoiceGroup,
  formatDistance,
  formatDuration,
  IconButton,
  MessageBox,
  orderMethodHints,
  orderMethodIcons,
  orderMethodOptions,
  PageHeader,
  PlannedRouteDetails,
  RouteCard,
  routeCardSubtitle,
  StepCard,
  travelModeIcons,
  travelModeNames,
  travelModeOptions,
  travelModePhrases,
  WarningList,
} from '@components';
import {
  branco,
  checkAdminPassword,
  compareWithOptimizedOrder,
  createRoute,
  errorTextFor,
  findRoute,
  listEligibleArtworks,
  listRoutes,
  magenta,
  OrderMethod,
  PlannedRoute,
  previewManualRoute,
  previewUnorderedRoute,
  rosa,
  RouteArtwork,
  RouteSummary,
  RouteWarning,
  TravelMode,
  updateRoute,
  useTheme,
  vinho,
} from '@utils';

const minimumArtworks = 2; // os mesmos limites do backend
const maximumArtworks = 25;
const maximumSearchResults = 20; // a lista inteira tem centenas de obras, então a busca mostra só as primeiras

type MessagePlace = 'top' | 'preview' | 'save'; // a mensagem aparece perto do botão que a causou

// Busca sem diferenciar maiúscula nem acento: "sao" acha "São".
function simplifyText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// ====================================================================================================
//                                MONTAR UM ROTEIRO (COM A SENHA)
// ====================================================================================================
function RouteAssembly(): JSX.Element {
  const { theme } = useTheme();
  const inputFont = { fontFamily: theme.text.font.fontFamily }; // a mesma fonte do resto do site nos campos

  const [adminPassword, setAdminPassword] = useState(''); // só na memória da página, nunca no código
  const [passwordConfirmed, setPasswordConfirmed] = useState(false); // a montagem só aparece depois da senha certa

  const [artworksById, setArtworksById] = useState(new Map<number, RouteArtwork>()); // obras que podem entrar e as do roteiro aberto
  const [eligibleIds, setEligibleIds] = useState<number[]>([]);
  const [savedRoutes, setSavedRoutes] = useState<RouteSummary[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [editingRouteId, setEditingRouteId] = useState<number | null>(null); // null é um roteiro novo
  const [routeName, setRouteName] = useState('');
  const [orderMethod, setOrderMethod] = useState<OrderMethod>('manual');
  const [selectedIds, setSelectedIds] = useState<number[]>([]); // no manual, na ordem de visita
  const [searchText, setSearchText] = useState('');

  const [previewTravelMode, setPreviewTravelMode] = useState<TravelMode>('WALK');
  const [preview, setPreview] = useState<{ plannedRoute: PlannedRoute; warnings: RouteWarning[] } | null>(null);
  const [comparison, setComparison] = useState<{
    optimizedOrders: Record<TravelMode, PlannedRoute>;
    warnings: RouteWarning[];
  } | null>(null);
  const [optimizedModeOnMap, setOptimizedModeOnMap] = useState<TravelMode | null>(null); // null: o mapa mostra a prévia

  const [loadingText, setLoadingText] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: 'error' | 'success'; text: string; place: MessagePlace } | null>(null);

  async function loadArtworksAndRoutes() {
    try {
      const [eligibleArtworks, routes] = await Promise.all([listEligibleArtworks(), listRoutes()]);
      setArtworksById(
        (known) => new Map([...known, ...eligibleArtworks.map((artwork) => [artwork.id, artwork] as const)]),
      );
      setEligibleIds(eligibleArtworks.map((artwork) => artwork.id));
      setSavedRoutes(routes);
    } catch (error) {
      setLoadError(errorTextFor(error));
    }
  }

  // ----------------------------------------------------------------------------------------------------
  //                              ENTRAR E SAIR DA MONTAGEM (A SENHA)
  // ----------------------------------------------------------------------------------------------------
  async function enterAssembly() {
    if (adminPassword === '') {
      setMessage({ kind: 'error', text: 'Digite a senha de administrador.', place: 'top' });
      return;
    }
    setMessage(null);
    setLoadingText('Conferindo a senha...');
    try {
      if (await checkAdminPassword(adminPassword)) {
        setPasswordConfirmed(true);
        await loadArtworksAndRoutes(); // as obras e os roteiros só carregam depois da senha certa
      } else {
        setMessage({ kind: 'error', text: 'Senha incorreta.', place: 'top' });
      }
    } catch (error) {
      setMessage({ kind: 'error', text: errorTextFor(error), place: 'top' });
    }
    setLoadingText(null);
  }

  function leaveAssembly() {
    startNewRoute(); // limpa o roteiro aberto, a prévia e a comparação
    setAdminPassword('');
    setPasswordConfirmed(false);
  }

  // ----------------------------------------------------------------------------------------------------
  //                    MUDANÇAS NO ROTEIRO (APAGAM A PRÉVIA E A COMPARAÇÃO ANTIGAS)
  // ----------------------------------------------------------------------------------------------------
  function changeSelection(newSelectedIds: number[]) {
    setSelectedIds(newSelectedIds);
    setPreview(null); // a prévia só sai quando a pessoa clica de novo
    setComparison(null);
    setOptimizedModeOnMap(null);
    setMessage(null);
  }

  function addArtwork(artworkId: number) {
    changeSelection([...selectedIds, artworkId]);
  }

  function removeArtwork(artworkId: number) {
    changeSelection(selectedIds.filter((id) => id !== artworkId));
  }

  function moveArtwork(index: number, direction: -1 | 1) {
    const newOrder = [...selectedIds];
    const otherIndex = index + direction;
    [newOrder[index], newOrder[otherIndex]] = [newOrder[otherIndex], newOrder[index]]; // troca com a vizinha
    changeSelection(newOrder);
  }

  function chooseOrderMethod(newOrderMethod: OrderMethod) {
    setOrderMethod(newOrderMethod);
    changeSelection(selectedIds);
  }

  function startNewRoute() {
    setEditingRouteId(null);
    setRouteName('');
    setOrderMethod('manual');
    changeSelection([]);
  }

  async function openSavedRoute(routeId: number) {
    setLoadingText('Carregando o roteiro...');
    try {
      const { route } = await findRoute(routeId);
      setArtworksById(
        (known) => new Map([...known, ...route.artworks.map((artwork) => [artwork.id, artwork] as const)]),
      ); // inclui as bloqueadas que já estavam nele
      setEditingRouteId(route.id);
      setRouteName(route.name);
      setOrderMethod(route.orderMethod);
      changeSelection(route.artworks.map((artwork) => artwork.id));
    } catch (error) {
      setMessage({ kind: 'error', text: errorTextFor(error), place: 'top' });
    }
    setLoadingText(null);
  }

  // ----------------------------------------------------------------------------------------------------
  //                     PEDIDOS DA MONTAGEM: PRÉVIA, COMPARAÇÃO E GUARDAR
  // ----------------------------------------------------------------------------------------------------
  async function runAssemblyRequest(place: MessagePlace, waitingText: string, request: () => Promise<void>) {
    setMessage(null);
    setLoadingText(waitingText);
    try {
      await request();
    } catch (error) {
      setMessage({ kind: 'error', text: errorTextFor(error), place });
    }
    setLoadingText(null);
  }

  function requestPreview() {
    setOptimizedModeOnMap(null); // o mapa volta para a ordem montada
    if (preview) return; // a prévia deste modo e destas obras já existe, então não precisa pedir de novo
    runAssemblyRequest('preview', 'Calculando a prévia...', async () => {
      const answer =
        orderMethod === 'manual'
          ? await previewManualRoute(selectedIds, previewTravelMode, adminPassword)
          : await previewUnorderedRoute(selectedIds, previewTravelMode, adminPassword);
      setPreview(answer);
    });
  }

  // O mapa mostra a prévia da ordem montada ou, depois de clicar num cartão da comparação, a ordem otimizada daquele
  // modo, que já veio na resposta da comparação e não gasta pedidos.
  const shownOnMap =
    optimizedModeOnMap && comparison
      ? {
          plannedRoute: comparison.optimizedOrders[optimizedModeOnMap],
          warnings: optimizedModeOnMap === 'DRIVE' ? [] : [{ code: 'beta_walk_bicycle' }], // o Google exige o aviso a pé e de bicicleta
        }
      : preview;

  function requestComparison() {
    runAssemblyRequest('preview', 'Calculando a ordem otimizada nos três modos...', async () => {
      setComparison(await compareWithOptimizedOrder(selectedIds, adminPassword)); // 3 pedidos ao Google, um por modo
    });
  }

  function saveRoute() {
    runAssemblyRequest('save', 'Guardando o roteiro...', async () => {
      const routeToSave = { name: routeName, orderMethod, artworkIds: selectedIds };
      const savedRoute =
        editingRouteId === null
          ? await createRoute(routeToSave, adminPassword)
          : await updateRoute(editingRouteId, routeToSave, adminPassword);
      setEditingRouteId(savedRoute.id);
      setSavedRoutes(await listRoutes());
      setMessage({ kind: 'success', text: `Roteiro "${savedRoute.name}" guardado.`, place: 'save' });
    });
  }

  // ----------------------------------------------------------------------------------------------------
  //                                     BUSCA DAS OBRAS
  // ----------------------------------------------------------------------------------------------------
  const simplifiedSearch = simplifyText(searchText.trim());
  const matchingIds = eligibleIds.filter((artworkId) => {
    if (selectedIds.includes(artworkId)) return false; // já escolhida
    const artwork = artworksById.get(artworkId);
    const searchableText = simplifyText(`${artwork?.title ?? ''} ${artwork?.address ?? ''}`);
    return searchableText.includes(simplifiedSearch);
  });
  const isSearching = simplifiedSearch !== ''; // a lista só aparece depois que a pessoa digita
  const shownIds = isSearching ? matchingIds.slice(0, maximumSearchResults) : [];
  const selectionIsFull = selectedIds.length >= maximumArtworks;
  const selectionIsTooSmall = selectedIds.length < minimumArtworks;

  let searchCountText = `${matchingIds.length} obras para escolher`; // antes de digitar
  if (isSearching) searchCountText = `${matchingIds.length} obras encontradas`;
  const someAreHidden = isSearching && matchingIds.length > shownIds.length; // a busca achou mais do que cabe
  if (someAreHidden) searchCountText += `, mostrando as ${shownIds.length} primeiras`;

  function nameOf(artworkId: number): string {
    return artworkName(artworksById.get(artworkId), artworkId);
  }

  // ----------------------------------------------------------------------------------------------------
  //                                 TELA DA SENHA (ANTES DE TUDO)
  // ----------------------------------------------------------------------------------------------------
  if (!passwordConfirmed) {
    return (
      <View style={styles.screen}>
        <PageHeader title='Montar roteiro' />
        <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps='handled'>
          <View style={styles.gateCard}>
            <MaterialIcons name='lock' size={40} color={magenta} />
            <Text style={styles.gateTitle}>Só para a equipe da plataforma</Text>
            <TextInput
              secureTextEntry
              autoComplete='off'
              autoFocus
              placeholder='Senha de administrador'
              placeholderTextColor={vinho}
              value={adminPassword}
              onChangeText={setAdminPassword}
              onSubmitEditing={enterAssembly} // Enter no campo também entra
              style={[styles.input, inputFont]}
            />
            <ActionButton label='Entrar' icon='login' onPress={enterAssembly} disabled={loadingText !== null} />
            {loadingText && <MessageBox kind='info' text={loadingText} />}
            {message?.place === 'top' && <MessageBox kind={message.kind} text={message.text} />}
            <Text style={styles.small}>A senha fica só nesta página e some ao recarregar ou sair.</Text>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ----------------------------------------------------------------------------------------------------
  //                                 TELA DA MONTAGEM (SENHA CERTA)
  // ----------------------------------------------------------------------------------------------------
  return (
    <View style={styles.screen}>
      <PageHeader
        title='Montar roteiro'
        right={<ActionButton label='Sair' icon='logout' variant='light' onPress={leaveAssembly} />}
      />
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps='handled'>
        <View style={styles.content}>
          {loadError && <MessageBox kind='error' text={loadError} />}
          {message?.place === 'top' && <MessageBox kind={message.kind} text={message.text} />}

          {/* ---------------------------------- 1. O ROTEIRO ---------------------------------- */}
          <StepCard number={1} title='Roteiro'>
            <View style={styles.cards}>
              <RouteCard
                title='Novo roteiro'
                subtitle='Começar do zero'
                icon='add'
                selected={editingRouteId === null}
                onPress={startNewRoute}
              />
              {savedRoutes.map((savedRoute) => (
                <RouteCard
                  key={savedRoute.id}
                  title={savedRoute.name}
                  subtitle={routeCardSubtitle(savedRoute.artworkCount, savedRoute.orderMethod)}
                  icon={orderMethodIcons[savedRoute.orderMethod]}
                  selected={editingRouteId === savedRoute.id}
                  onPress={() => openSavedRoute(savedRoute.id)}
                />
              ))}
            </View>
            <TextInput
              placeholder='Nome do roteiro'
              placeholderTextColor={vinho}
              value={routeName}
              onChangeText={setRouteName}
              maxLength={200}
              style={[styles.input, inputFont]}
            />
            <ChoiceGroup options={orderMethodOptions} selected={orderMethod} onChange={chooseOrderMethod} />
            <Text style={styles.small}>{orderMethodHints[orderMethod]}</Text>
          </StepCard>

          {/* ---------------------------------- 2. AS OBRAS ---------------------------------- */}
          <StepCard number={2} title={`Obras (${selectedIds.length} de ${maximumArtworks})`}>
            {selectedIds.length === 0 && <Text style={styles.small}>Nenhuma obra ainda. Busque abaixo.</Text>}
            <View>
              {selectedIds.map((artworkId, index) => {
                const artwork = artworksById.get(artworkId);
                const isBlocked = artwork !== undefined && !artwork.routeEligible;
                const name = nameOf(artworkId);
                return (
                  <View key={artworkId} style={styles.selectedItem}>
                    <View style={styles.itemNumber}>
                      <Text style={styles.itemNumberText}>{orderMethod === 'manual' ? index + 1 : '•'}</Text>
                    </View>
                    <View style={styles.itemTexts}>
                      <Text>{name}</Text>
                      {isBlocked && <Text style={styles.small}>{`Bloqueada: ${artwork.blockReasons}`}</Text>}
                    </View>
                    <View style={styles.itemButtons}>
                      {orderMethod === 'manual' && (
                        <>
                          <IconButton
                            icon='arrow-upward'
                            hint='Subir'
                            disabled={index === 0}
                            onPress={() => moveArtwork(index, -1)}
                          />
                          <IconButton
                            icon='arrow-downward'
                            hint='Descer'
                            disabled={index === selectedIds.length - 1}
                            onPress={() => moveArtwork(index, 1)}
                          />
                        </>
                      )}
                      <IconButton icon='close' hint='Tirar do roteiro' onPress={() => removeArtwork(artworkId)} />
                    </View>
                  </View>
                );
              })}
            </View>

            <View style={styles.searchBox}>
              <MaterialIcons name='search' size={22} color={magenta} />
              <TextInput
                placeholder='Buscar obra por nome ou endereço'
                placeholderTextColor={vinho}
                value={searchText}
                onChangeText={setSearchText}
                style={[styles.searchInput, inputFont]}
              />
            </View>
            <Text style={styles.small}>{searchCountText}</Text>
            {selectionIsFull && (
              <MessageBox kind='info' text={`O roteiro já tem ${maximumArtworks} obras, o máximo.`} />
            )}
            <View>
              {shownIds.map((artworkId) => {
                const artwork = artworksById.get(artworkId);
                return (
                  <Pressable
                    key={artworkId}
                    disabled={selectionIsFull}
                    onPress={() => addArtwork(artworkId)}
                    style={({ pressed }) => [styles.searchItem, pressed && styles.searchItemPressed]}
                  >
                    <View style={styles.itemTexts}>
                      <Text>{nameOf(artworkId)}</Text>
                      {artwork?.address ? <Text style={styles.small}>{artwork.address}</Text> : null}
                    </View>
                    <MaterialIcons name='add-circle-outline' size={24} color={magenta} />
                  </Pressable>
                );
              })}
            </View>
          </StepCard>

          {/* ---------------------------------- 3. A PRÉVIA ---------------------------------- */}
          <StepCard number={3} title='Prévia'>
            <ChoiceGroup
              options={travelModeOptions}
              selected={previewTravelMode}
              onChange={(travelMode) => {
                setPreviewTravelMode(travelMode);
                setPreview(null);
              }}
            />
            <View style={styles.buttonRow}>
              <ActionButton
                label='Ver traçado'
                icon='map'
                onPress={requestPreview}
                disabled={selectionIsTooSmall || loadingText !== null}
              />
              {orderMethod === 'manual' && (
                <ActionButton
                  label='Comparar com a ordem otimizada'
                  icon='compare-arrows'
                  variant='light'
                  onPress={requestComparison}
                  disabled={selectionIsTooSmall || loadingText !== null}
                />
              )}
            </View>
            {selectionIsTooSmall && <Text style={styles.small}>{`Escolha ao menos ${minimumArtworks} obras.`}</Text>}

            {loadingText && <MessageBox kind='info' text={loadingText} />}
            {message?.place === 'preview' && <MessageBox kind={message.kind} text={message.text} />}

            {shownOnMap && (
              <>
                {optimizedModeOnMap && (
                  <Text style={styles.small}>
                    {`No mapa: a ordem otimizada ${travelModePhrases[optimizedModeOnMap]}. Para voltar à sua ordem, clique em "Ver traçado".`}
                  </Text>
                )}
                <PlannedRouteDetails
                  plannedRoute={shownOnMap.plannedRoute}
                  warnings={shownOnMap.warnings}
                  artworksById={artworksById}
                />
              </>
            )}

            {comparison && orderMethod === 'manual' && (
              <View style={styles.comparison}>
                <Text style={styles.comparisonTitle}>Ordem otimizada pelo Google</Text>
                <WarningList warnings={comparison.warnings} artworksById={artworksById} />
                <View style={styles.cards}>
                  {travelModeOptions.map(({ value: travelMode }) => {
                    const optimized = comparison.optimizedOrders[travelMode];
                    return (
                      <Pressable
                        key={travelMode}
                        onPress={() => setOptimizedModeOnMap(travelMode)}
                        style={({ pressed }) => [
                          styles.comparisonCard,
                          (pressed || optimizedModeOnMap === travelMode) && styles.comparisonCardOnMap,
                        ]}
                      >
                        <View style={styles.buttonRow}>
                          <MaterialIcons name={travelModeIcons[travelMode]} size={22} color={magenta} />
                          <Text style={styles.cardTitle}>{travelModeNames[travelMode]}</Text>
                        </View>
                        <Text style={styles.cardTotal}>
                          {`${formatDuration(optimized.durationSeconds)} · ${formatDistance(optimized.distanceMeters)}`}
                        </Text>
                        {optimized.artworkOrder.map((artworkId, index) => (
                          <Text key={artworkId} style={styles.small}>{`${index + 1}. ${nameOf(artworkId)}`}</Text>
                        ))}
                        <View style={styles.buttonRow}>
                          <MaterialIcons name='map' size={18} color={magenta} />
                          <Text style={styles.cardLink}>
                            {optimizedModeOnMap === travelMode ? 'No mapa' : 'Ver no mapa'}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
          </StepCard>

          {/* ---------------------------------- 4. GUARDAR ---------------------------------- */}
          <StepCard number={4} title='Guardar'>
            <ActionButton
              label={editingRouteId === null ? 'Guardar roteiro novo' : 'Guardar mudanças'}
              icon='save'
              onPress={saveRoute}
              disabled={selectionIsTooSmall || loadingText !== null}
            />
            {message?.place === 'save' && <MessageBox kind={message.kind} text={message.text} />}
          </StepCard>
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
  gateCard: {
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    gap: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: rosa,
    borderRadius: 8,
    marginTop: 24,
  },
  gateTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  input: {
    width: '100%',
    maxWidth: 480,
    borderWidth: 1,
    borderColor: magenta,
    borderRadius: 8,
    padding: 10,
    backgroundColor: branco,
    color: magenta,
  },
  small: {
    fontSize: 13,
    color: vinho,
  },
  cards: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  selectedItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: rosa,
  },
  itemNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: magenta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemNumberText: {
    color: branco,
    fontWeight: '700',
    fontSize: 13,
  },
  itemTexts: {
    flex: 1, // o nome ocupa o meio e quebra a linha, e os botões ficam sempre à direita
  },
  itemButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: magenta,
    borderRadius: 8,
    paddingHorizontal: 10,
    maxWidth: 480,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    color: magenta,
  },
  searchItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: rosa,
  },
  searchItemPressed: {
    backgroundColor: rosa,
  },
  comparison: {
    gap: 10,
  },
  comparisonTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  comparisonCard: {
    flexGrow: 1,
    flexBasis: 220,
    borderWidth: 1,
    borderColor: magenta,
    borderRadius: 8,
    padding: 12,
    gap: 4,
  },
  comparisonCardOnMap: {
    backgroundColor: rosa,
    borderWidth: 2,
  },
  cardLink: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  cardTitle: {
    fontWeight: '700',
  },
  cardTotal: {
    fontSize: 18,
    fontWeight: '700',
  },
});

export default RouteAssembly;
