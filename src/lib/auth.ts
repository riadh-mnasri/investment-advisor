export const SESSION_COOKIE = "ria_session";

const enc = new TextEncoder();

/** Mot de passe d'accès. Aucun repli par défaut : sans APP_PASSWORD, personne ne peut se connecter. */
export function getAppPassword(): string | null {
  const password = process.env.APP_PASSWORD;
  return password && password.length > 0 ? password : null;
}

async function hmac(key: string, message: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Jeton de session dérivé du mot de passe (HMAC) : le cookie ne contient plus le mot de passe
 * lui-même, et changer APP_PASSWORD invalide toutes les sessions existantes.
 */
export async function sessionToken(): Promise<string | null> {
  const password = getAppPassword();
  return password ? hmac(password, "ria-session-v1") : null;
}

export async function isValidSession(cookie: string | undefined): Promise<boolean> {
  const expected = await sessionToken();
  return Boolean(cookie && expected && safeEqual(cookie, expected));
}

export async function checkPassword(candidate: unknown): Promise<boolean> {
  const password = getAppPassword();
  if (!password || typeof candidate !== "string") return false;
  return safeEqual(await hmac(password, candidate), await hmac(password, password));
}
