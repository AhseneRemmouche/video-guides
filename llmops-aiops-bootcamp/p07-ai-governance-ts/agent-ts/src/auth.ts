// Checks the Keycloak ticket (JWT) on every request (agent/keycloak_auth.py).
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

const realm = () =>
  `${process.env.KEYCLOAK_URL ?? "http://keycloak:8080"}/realms/${process.env.KEYCLOAK_REALM ?? "governance-demo"}`;

let keys: JWTVerifyGetKey | null = null;

/** The offline test signs tokens with its own key. */
export function setKeys(k: JWTVerifyGetKey): void {
  keys = k;
}

const KNOWN_ROLES = ["admin", "demo-agent"];

export class AuthError extends Error {
  status: 401 | 403;
  constructor(status: 401 | 403, message: string) {
    super(message);
    this.status = status;
  }
}

export async function requireHuman(header: string | undefined): Promise<{ user: string; role: string }> {
  if (!header?.startsWith("Bearer ")) throw new AuthError(401, "Missing Bearer token - a Keycloak-issued token is required");
  keys ??= createRemoteJWKSet(new URL(`${realm()}/protocol/openid-connect/certs`));
  let claims;
  try {
    claims = (await jwtVerify(header.slice(7).trim(), keys, { algorithms: ["RS256"] })).payload;
  } catch (e) {
    throw new AuthError(401, `invalid Keycloak token: ${(e as Error).message}`);
  }
  const roles = (claims.realm_access as { roles?: string[] } | undefined)?.roles ?? [];
  const role = KNOWN_ROLES.find((r) => roles.includes(r));
  if (!role) throw new AuthError(403, "token has no recognized governance role");
  return { user: String(claims.preferred_username ?? "unknown"), role };
}
