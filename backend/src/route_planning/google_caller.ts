// ====================================================================================================
//                        FUNÇÃO DE VERDADE QUE CHAMA A ROUTES API DO GOOGLE
// ====================================================================================================
// A chave vai só no cabeçalho do pedido e nunca entra em mensagem de erro ou log.
import { GoogleRoutesError, type CallGoogle, type GoogleFailureKind, type GoogleRoute } from "./types.ts";

const routesAddress = "https://routes.googleapis.com/directions/v2:computeRoutes";

// O tipo de falha sai do código HTTP e do status que o Google manda no corpo do erro.
export function failureKindFrom(httpStatus: number, googleStatus: string | undefined): GoogleFailureKind {
  if (httpStatus === 429 || googleStatus === "RESOURCE_EXHAUSTED") return "google_daily_limit";   // limite atingido
  if (httpStatus === 403 || googleStatus === "PERMISSION_DENIED") return "google_feature_refused";   // a chave não aceitou o recurso
  return "google_error";
}

export function createGoogleCaller(apiKey: string, fetchFunction: typeof fetch = fetch): CallGoogle {
  const withoutKey = (text: string) => text.split(apiKey).join("[chave omitida]");   // garantia extra para o log

  return async function callGoogle(request, fieldMask) {
    let response: Response;
    try {
      response = await fetchFunction(routesAddress, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": fieldMask },
        body: JSON.stringify(request),
      });
    } catch {
      throw new GoogleRoutesError("google_error", "O Google não respondeu (falha de rede).");
    }

    const answerText = await response.text();
    let answer: { routes?: GoogleRoute[]; error?: { status?: string; message?: string } } = {};
    try { answer = JSON.parse(answerText); } catch { answer = {}; }      // corpo que não é JSON conta como erro abaixo

    if (!response.ok) {
      const googleStatus = answer.error?.status;
      const googleMessage = withoutKey(answer.error?.message ?? "");     // a mensagem do Google, sem a chave
      throw new GoogleRoutesError(failureKindFrom(response.status, googleStatus), `Google respondeu HTTP ${response.status} ${googleStatus ?? ""} ${googleMessage}`.trim());
    }

    const route = answer.routes?.[0];
    if (!route) throw new GoogleRoutesError("google_error", "O Google não devolveu nenhum traçado.");   // acontece quando não há caminho
    return route;
  };
}
