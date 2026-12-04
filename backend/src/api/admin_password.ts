// ====================================================================================================
//            CONFERÊNCIA DA SENHA DE ADMINISTRADOR, NUM LUGAR SÓ (TROCADA PELO LOGIN REAL DEPOIS)
// ====================================================================================================
import crypto from "node:crypto";                                        // compara sem vazar o tamanho do acerto pelo tempo
import type { MiddlewareHandler } from "hono";

export const adminPasswordHeader = "X-Admin-Password";                   // cabeçalho em que o site manda a senha

export function createAdminPasswordCheck(adminPassword: string): MiddlewareHandler {
  const expectedHash = crypto.createHash("sha256").update(adminPassword).digest();   // hash, para comparar tamanhos iguais

  return async (context, next) => {
    const receivedPassword = context.req.header(adminPasswordHeader) ?? "";
    const receivedHash = crypto.createHash("sha256").update(receivedPassword).digest();
    if (!crypto.timingSafeEqual(receivedHash, expectedHash)) {
      return context.json({ error: { code: "admin_password_required", message: "A montagem de roteiros pede a senha de administrador." } }, 401);
    }
    await next();                                                        // senha certa, segue para o endereço pedido
  };
}
