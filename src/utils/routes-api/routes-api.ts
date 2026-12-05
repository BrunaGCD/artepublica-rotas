// ====================================================================================================
//                            CONVERSA DO SITE COM O BACKEND DE ROTEIROS
// ====================================================================================================
// O endereço do backend vem do .env (EXPO_PUBLIC_ROUTES_API_URL), porque não é segredo. A senha de
// administrador nunca fica no código: quem monta digita na tela, e ela só vive na memória da página.

export type TravelMode = 'WALK' | 'BICYCLE' | 'DRIVE';
export type OrderMethod = 'manual' | 'unordered';

export type RouteArtwork = {
  id: number;
  title: string | null;
  address: string | null;
  latitude: number | null; // vazio se a coordenada é inválida
  longitude: number | null;
  routeEligible: boolean; // false: bloqueada depois de entrar no roteiro
  blockReasons: string | null;
  sharesLocation: boolean; // outra obra do acervo tem a mesma coordenada
};

export type RouteSummary = { id: number; name: string; orderMethod: OrderMethod; artworkCount: number };

export type SavedRoute = {
  id: number;
  name: string;
  orderMethod: OrderMethod;
  artworks: (RouteArtwork & { position: number | null })[]; // manual na ordem guardada, sem ordem pelo ID
};

export type RouteLeg = {
  fromArtworkId: number | null; // null é a posição da pessoa
  toArtworkId: number | null;
  distanceMeters: number; // pelas ruas
  durationSeconds: number;
  encodedPolyline: string; // traçado do trecho, no formato do Google
};

export type PlannedRoute = {
  travelMode: TravelMode;
  startsAt: 'user_position' | 'first_artwork';
  artworkOrder: number[]; // IDs na ordem de visita
  distanceMeters: number;
  durationSeconds: number;
  legs: RouteLeg[];
};

export type RouteWarning = { code: string; artworkIds?: number[] };

export type RouteToSave = { name: string; orderMethod: OrderMethod; artworkIds: number[] }; // no manual, na ordem de visita

export type UserPosition = { latitude: number; longitude: number };

const routesApiUrl = process.env.EXPO_PUBLIC_ROUTES_API_URL ?? ''; // por exemplo http://127.0.0.1:8787

// ----------------------------------------------------------------------------------------------------
//                                   ERROS EM TEXTO PARA A TELA
// ----------------------------------------------------------------------------------------------------
const googleFailureTexts: Record<string, string> = {
  google_error: 'O Google não conseguiu responder.',
  google_daily_limit: 'O limite diário de pedidos ao Google acabou, e o traçado volta a funcionar amanhã.',
  google_feature_refused: 'O Google recusou o pedido com a chave atual.',
};

export class RoutesApiError extends Error {
  status: number; // 0 quando o backend nem respondeu
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// O texto que a tela mostra para cada erro, sem termo técnico.
export function errorTextFor(error: unknown): string {
  if (!(error instanceof RoutesApiError)) return 'Algo deu errado no site. Recarregue a página e tente de novo.';
  if (error.status === 0) return error.message;
  if (error.status === 401) return 'Senha incorreta.';
  if (error.status === 404) return 'Roteiro não encontrado.';
  if (error.status === 400) return error.message; // o backend já explica o dado recusado em português
  if (error.status === 502) {
    const reason = googleFailureTexts[error.code] ?? googleFailureTexts.google_error;
    return `O traçado não pôde ser calculado agora. ${reason} O roteiro guardado não mudou.`;
  }
  return 'O backend de roteiros teve um erro inesperado.';
}

// ----------------------------------------------------------------------------------------------------
//                                     UM PEDIDO AO BACKEND
// ----------------------------------------------------------------------------------------------------
async function requestRoutesApi<Answer>(
  method: 'GET' | 'POST' | 'PUT',
  path: string,
  body?: unknown,
  adminPassword?: string,
): Promise<Answer> {
  if (routesApiUrl === '') {
    throw new RoutesApiError(
      0,
      'missing_url',
      'Falta o endereço do backend (EXPO_PUBLIC_ROUTES_API_URL) no .env do site.',
    );
  }

  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (adminPassword !== undefined) headers['X-Admin-Password'] = adminPassword; // só nos pedidos de montagem

  let response: Response;
  try {
    response = await fetch(routesApiUrl + path, { method, headers, body: JSON.stringify(body) });
  } catch {
    throw new RoutesApiError(
      0,
      'backend_unreachable',
      'O backend de roteiros não respondeu. Confira se ele está rodando.',
    );
  }

  const answer = await response.json().catch(() => null); // endereço que não existe no backend volta em texto
  if (!response.ok) {
    const code = answer?.error?.code ?? 'unknown';
    const message = answer?.error?.message ?? 'Erro sem mensagem.';
    throw new RoutesApiError(response.status, code, message);
  }
  return answer as Answer;
}

// ----------------------------------------------------------------------------------------------------
//                                   OS ENDEREÇOS DO BACKEND
// ----------------------------------------------------------------------------------------------------
export async function listRoutes(): Promise<RouteSummary[]> {
  const answer = await requestRoutesApi<{ routes: RouteSummary[] }>('GET', '/routes');
  return answer.routes;
}

export async function findRoute(routeId: number): Promise<{ route: SavedRoute; warnings: RouteWarning[] }> {
  return requestRoutesApi('GET', `/routes/${routeId}`);
}

export async function listEligibleArtworks(): Promise<RouteArtwork[]> {
  const answer = await requestRoutesApi<{ artworks: RouteArtwork[] }>('GET', '/artworks');
  return answer.artworks;
}

// Uso de um roteiro guardado: aberto, sem senha. A posição só vai neste pedido.
export async function requestRouteForUse(
  routeId: number,
  travelMode: TravelMode,
  userPosition: UserPosition | null,
): Promise<{ plannedRoute: PlannedRoute; warnings: RouteWarning[] }> {
  return requestRoutesApi('POST', `/routes/${routeId}/use`, { travelMode, userPosition });
}

// ----------------------------------------------------------------------------------------------------
//                                 MONTAGEM (SEMPRE COM A SENHA)
// ----------------------------------------------------------------------------------------------------
// Confere a senha antes de abrir a montagem. O backend confere a senha antes de ler o pedido, então um pedido
// vazio volta 401 com a senha errada e 400 (dados inválidos) com a certa, sem chegar ao Google.
export async function checkAdminPassword(adminPassword: string): Promise<boolean> {
  try {
    await requestRoutesApi('POST', '/assembly/manual-preview', {}, adminPassword);
  } catch (error) {
    if (error instanceof RoutesApiError && error.status === 401) return false;
    if (error instanceof RoutesApiError && error.code === 'invalid_data') return true; // passou da senha
    throw error; // backend fora do ar ou outro erro: a tela mostra a mensagem
  }
  return true; // não acontece com o pedido vazio, mas a senha também passou
}

export async function previewManualRoute(
  artworkIds: number[],
  travelMode: TravelMode,
  adminPassword: string,
): Promise<{ plannedRoute: PlannedRoute; warnings: RouteWarning[] }> {
  return requestRoutesApi('POST', '/assembly/manual-preview', { artworkIds, travelMode }, adminPassword);
}

export async function previewUnorderedRoute(
  artworkIds: number[],
  travelMode: TravelMode,
  adminPassword: string,
): Promise<{ plannedRoute: PlannedRoute; warnings: RouteWarning[] }> {
  return requestRoutesApi('POST', '/assembly/unordered-preview', { artworkIds, travelMode }, adminPassword);
}

export async function compareWithOptimizedOrder(
  artworkIds: number[],
  adminPassword: string,
): Promise<{ optimizedOrders: Record<TravelMode, PlannedRoute>; warnings: RouteWarning[] }> {
  return requestRoutesApi('POST', '/assembly/optimized-comparison', { artworkIds }, adminPassword);
}

export async function createRoute(routeToSave: RouteToSave, adminPassword: string): Promise<SavedRoute> {
  const answer = await requestRoutesApi<{ route: SavedRoute }>('POST', '/routes', routeToSave, adminPassword);
  return answer.route;
}

export async function updateRoute(
  routeId: number,
  routeToSave: RouteToSave,
  adminPassword: string,
): Promise<SavedRoute> {
  const answer = await requestRoutesApi<{ route: SavedRoute }>('PUT', `/routes/${routeId}`, routeToSave, adminPassword);
  return answer.route;
}
