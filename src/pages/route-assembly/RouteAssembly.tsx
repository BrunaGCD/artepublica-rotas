import { JSX, useState } from 'react';

import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  ActionButton,
  artworkName,
  ChoiceGroup,
  formatDistance,
  formatDuration,
  MessageBox,
  PlannedRouteDetails,
  travelModeNames,
  travelModeOptions,
  WarningList,
} from '@components';
import {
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
  RouteArtwork,
  RouteSummary,
  RouteWarning,
  TravelMode,
  updateRoute,
} from '@utils';

const minimumArtworks = 2; // os mesmos limites do backend
const maximumArtworks = 25;
const maximumSearchResults = 20; // a lista da busca fica curta para dar para navegar com o Tab

type MessagePlace = 'top' | 'preview' | 'save'; // a mensagem aparece perto do botão que a causou

const orderMethodOptions: { value: OrderMethod; label: string }[] = [
  { value: 'manual', label: 'Manual (com ordem)' },
  { value: 'unordered', label: 'Sem ordem' },
];

// Busca sem diferenciar maiúscula nem acento: "sao" acha "São".
function simplifyText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// ====================================================================================================
//                                MONTAR UM ROTEIRO (COM A SENHA)
// ====================================================================================================
function RouteAssembly(): JSX.Element {
  const [adminPassword, setAdminPassword] = useState(''); // só na memória da página, nunca no código
  const [passwordConfirmed, setPasswordConfirmed] = useState(false); // a montagem só aparece depois da senha certa
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [nameFocused, setNameFocused] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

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
    runAssemblyRequest('preview', 'Calculando a prévia...', async () => {
      const answer =
        orderMethod === 'manual'
          ? await previewManualRoute(selectedIds, previewTravelMode, adminPassword)
          : await previewUnorderedRoute(selectedIds, previewTravelMode, adminPassword);
      setPreview(answer);
    });
  }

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
  const shownIds = matchingIds.slice(0, maximumSearchResults);
  const selectionIsFull = selectedIds.length >= maximumArtworks;
  const selectionIsTooSmall = selectedIds.length < minimumArtworks;

  function nameOf(artworkId: number): string {
    return artworkName(artworksById.get(artworkId), artworkId);
  }

  // ----------------------------------------------------------------------------------------------------
  //                                 TELA DA SENHA (ANTES DE TUDO)
  // ----------------------------------------------------------------------------------------------------
  if (!passwordConfirmed) {
    return (
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps='handled'>
        <View style={styles.content}>
          <Text role='heading' aria-level={1} style={styles.pageTitle}>
            Montar roteiro
          </Text>
          <Text>Só a equipe da plataforma monta roteiros. Digite a senha de administrador para entrar.</Text>

          <Text nativeID='admin-password-label' style={styles.label}>
            Senha de administrador
          </Text>
          <TextInput
            aria-labelledby='admin-password-label'
            secureTextEntry
            autoComplete='off'
            autoFocus
            value={adminPassword}
            onChangeText={setAdminPassword}
            onSubmitEditing={enterAssembly} // Enter no campo também entra
            onFocus={() => setPasswordFocused(true)}
            onBlur={() => setPasswordFocused(false)}
            style={[styles.input, passwordFocused && styles.inputFocused]}
          />
          <ActionButton label='Entrar' onPress={enterAssembly} disabled={loadingText !== null} />
          {loadingText && <MessageBox kind='info' text={loadingText} />}
          {message?.place === 'top' && <MessageBox kind={message.kind} text={message.text} />}
          <Text>A senha fica só nesta página e some ao recarregar ou ao sair.</Text>
        </View>
      </ScrollView>
    );
  }

  // ----------------------------------------------------------------------------------------------------
  //                                 TELA DA MONTAGEM (SENHA CERTA)
  // ----------------------------------------------------------------------------------------------------
  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps='handled'>
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text role='heading' aria-level={1} style={styles.pageTitle}>
            Montar roteiro
          </Text>
          <ActionButton label='Sair da montagem' variant='light' onPress={leaveAssembly} />
        </View>
        {loadError && <MessageBox kind='error' text={loadError} />}
        {message?.place === 'top' && <MessageBox kind={message.kind} text={message.text} />}

        <Text role='heading' aria-level={2} style={styles.sectionTitle}>
          1. Roteiro novo ou guardado
        </Text>
        <View style={styles.buttonRow}>
          <ActionButton
            label={editingRouteId === null ? '✓ Roteiro novo' : 'Começar um roteiro novo'}
            variant={editingRouteId === null ? 'main' : 'light'}
            onPress={startNewRoute}
          />
          {savedRoutes.map((savedRoute) => {
            const isOpen = editingRouteId === savedRoute.id;
            return (
              <ActionButton
                key={savedRoute.id}
                label={isOpen ? `✓ ${savedRoute.name}` : savedRoute.name}
                accessibilityLabel={
                  isOpen ? `${savedRoute.name}, aberto para mudar` : `Mudar o roteiro ${savedRoute.name}`
                }
                variant={isOpen ? 'main' : 'light'}
                onPress={() => openSavedRoute(savedRoute.id)}
              />
            );
          })}
        </View>

        <Text nativeID='route-name-label' style={styles.label}>
          Nome do roteiro
        </Text>
        <TextInput
          aria-labelledby='route-name-label'
          value={routeName}
          onChangeText={setRouteName}
          maxLength={200}
          onFocus={() => setNameFocused(true)}
          onBlur={() => setNameFocused(false)}
          style={[styles.input, nameFocused && styles.inputFocused]}
        />

        <Text style={styles.label}>Tipo de roteiro</Text>
        <ChoiceGroup
          groupLabel='Tipo de roteiro'
          options={orderMethodOptions}
          selected={orderMethod}
          onChange={chooseOrderMethod}
        />
        <Text>
          {orderMethod === 'manual'
            ? 'No manual, a ordem que você escolher é guardada.'
            : 'No sem ordem, só o grupo de obras é guardado, e o Google calcula a ordem no uso.'}
        </Text>

        <Text role='heading' aria-level={2} style={styles.sectionTitle}>
          {`2. Obras escolhidas (${selectedIds.length} de ${maximumArtworks}, mínimo ${minimumArtworks})`}
        </Text>
        {selectedIds.length === 0 && <Text>Nenhuma obra escolhida ainda. Use a busca abaixo.</Text>}
        <View role='list' style={styles.selectedList}>
          {selectedIds.map((artworkId, index) => {
            const artwork = artworksById.get(artworkId);
            const blockedText = artwork && !artwork.routeEligible ? ` (bloqueada: ${artwork.blockReasons})` : '';
            const name = nameOf(artworkId);
            return (
              <View role='listitem' key={artworkId} style={styles.selectedItem}>
                <Text style={styles.selectedName}>
                  {`${orderMethod === 'manual' ? `${index + 1}.` : '•'} ${name}${blockedText}`}
                </Text>
                <View style={styles.buttonRow}>
                  {orderMethod === 'manual' && (
                    <>
                      <ActionButton
                        label='Subir'
                        variant='light'
                        accessibilityLabel={`Subir ${name}`}
                        disabled={index === 0}
                        onPress={() => moveArtwork(index, -1)}
                      />
                      <ActionButton
                        label='Descer'
                        variant='light'
                        accessibilityLabel={`Descer ${name}`}
                        disabled={index === selectedIds.length - 1}
                        onPress={() => moveArtwork(index, 1)}
                      />
                    </>
                  )}
                  <ActionButton
                    label='Tirar'
                    variant='light'
                    accessibilityLabel={`Tirar ${name} do roteiro`}
                    onPress={() => removeArtwork(artworkId)}
                  />
                </View>
              </View>
            );
          })}
        </View>

        <Text nativeID='artwork-search-label' style={styles.label}>
          Buscar obra pelo nome ou endereço
        </Text>
        <TextInput
          aria-labelledby='artwork-search-label'
          value={searchText}
          onChangeText={setSearchText}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          style={[styles.input, searchFocused && styles.inputFocused]}
        />
        <Text aria-live='polite'>
          {`${matchingIds.length} obras encontradas${matchingIds.length > shownIds.length ? `, mostrando as ${shownIds.length} primeiras` : ''}.`}
        </Text>
        {selectionIsFull && <MessageBox kind='info' text={`O roteiro já tem ${maximumArtworks} obras, o máximo.`} />}
        <View role='list' style={styles.searchList}>
          {shownIds.map((artworkId) => {
            const artwork = artworksById.get(artworkId);
            const name = nameOf(artworkId);
            return (
              <View role='listitem' key={artworkId} style={styles.searchItem}>
                <ActionButton
                  label='Adicionar'
                  variant='light'
                  accessibilityLabel={`Adicionar ${name}`}
                  disabled={selectionIsFull}
                  onPress={() => addArtwork(artworkId)}
                />
                <Text style={styles.searchName}>{`${name}${artwork?.address ? `, ${artwork.address}` : ''}`}</Text>
              </View>
            );
          })}
        </View>

        <Text role='heading' aria-level={2} style={styles.sectionTitle}>
          3. Prévia do traçado
        </Text>
        <ChoiceGroup
          groupLabel='Modo da prévia'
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
            onPress={requestPreview}
            disabled={selectionIsTooSmall || loadingText !== null}
          />
          {orderMethod === 'manual' && (
            <ActionButton
              label='Comparar com a ordem otimizada'
              variant='light'
              onPress={requestComparison}
              disabled={selectionIsTooSmall || loadingText !== null}
            />
          )}
        </View>
        {selectionIsTooSmall && <Text>{`Escolha pelo menos ${minimumArtworks} obras para ver o traçado.`}</Text>}

        {loadingText && <MessageBox kind='info' text={loadingText} />}
        {message?.place === 'preview' && <MessageBox kind={message.kind} text={message.text} />}

        {preview && (
          <PlannedRouteDetails
            plannedRoute={preview.plannedRoute}
            warnings={preview.warnings}
            artworksById={artworksById}
          />
        )}

        {comparison && orderMethod === 'manual' && (
          <View style={styles.comparison}>
            <Text role='heading' aria-level={3} style={styles.subsectionTitle}>
              Ordem otimizada pelo Google, com as mesmas obras
            </Text>
            <WarningList warnings={comparison.warnings} artworksById={artworksById} />
            <View style={styles.comparisonColumns}>
              {travelModeOptions.map(({ value: travelMode }) => {
                const optimized = comparison.optimizedOrders[travelMode];
                return (
                  <View key={travelMode} style={styles.comparisonCard}>
                    <Text role='heading' aria-level={4} style={styles.cardTitle}>
                      {travelModeNames[travelMode]}
                    </Text>
                    <Text>{`${formatDuration(optimized.durationSeconds)} e ${formatDistance(optimized.distanceMeters)}`}</Text>
                    <View role='list'>
                      {optimized.artworkOrder.map((artworkId, index) => (
                        <Text role='listitem' key={artworkId}>{`${index + 1}. ${nameOf(artworkId)}`}</Text>
                      ))}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        <Text role='heading' aria-level={2} style={styles.sectionTitle}>
          4. Guardar
        </Text>
        <ActionButton
          label={editingRouteId === null ? 'Guardar roteiro novo' : 'Guardar mudanças no roteiro'}
          onPress={saveRoute}
          disabled={selectionIsTooSmall || loadingText !== null}
        />
        {message?.place === 'save' && <MessageBox kind={message.kind} text={message.text} />}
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
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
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
  subsectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  label: {
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: '#888888',
    borderRadius: 6,
    padding: 8,
    backgroundColor: '#FFFFFF',
    maxWidth: 480,
  },
  inputFocused: {
    borderColor: '#000000',
    borderWidth: 2,
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  selectedList: {
    gap: 6,
  },
  selectedItem: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
    paddingBottom: 6,
  },
  selectedName: {
    flexShrink: 1,
  },
  searchList: {
    gap: 4,
  },
  searchItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchName: {
    flexShrink: 1,
  },
  comparison: {
    gap: 8,
  },
  comparisonColumns: {
    flexDirection: 'row',
    flexWrap: 'wrap', // em tela pequena, um modo embaixo do outro
    gap: 12,
  },
  comparisonCard: {
    flexGrow: 1,
    flexBasis: 220,
    borderWidth: 1,
    borderColor: magenta,
    borderRadius: 6,
    padding: 10,
    gap: 4,
  },
  cardTitle: {
    fontWeight: '700',
  },
});

export default RouteAssembly;
