import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export type McpActorRole = "admin" | "staff";

export interface McpActor {
  userId: string;
  roles: McpActorRole[];
}

/** Constant-time string comparison via SHA-256 digests to avoid timing leaks on secrets. */
export async function timingSafeEqual(supplied: string | null | undefined, expected: string): Promise<boolean> {
  if (!supplied || !expected) return false;
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(supplied)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const av = new Uint8Array(a);
  const bv = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < bv.length; i++) {
    diff |= (av[i] ?? 0) ^ (bv[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Extracts a Supabase user JWT from `x-user-jwt` or `Authorization: Bearer <jwt>`
 * (ignoring the shared MCP_ACCESS_KEY if sent in Authorization) and verifies both
 * the user session and their role in `public.user_roles`.
 */
export async function resolveMcpActor(request: Request, mcpKey: string): Promise<McpActor | null> {
  const explicitJwt = request.headers.get("x-user-jwt")?.trim();
  const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  const bearerMatchesKey = bearer ? await timingSafeEqual(bearer, mcpKey) : false;
  const token = explicitJwt || (bearer && !bearerMatchesKey ? bearer : null);
  if (!token) return null;

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return null;

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user?.id) return null;

  const { data: roleRows, error: roleErr } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userData.user.id);
  if (roleErr || !roleRows) return null;

  const roles = roleRows
    .map((r: { role: string }) => r.role)
    .filter((r: string): r is McpActorRole => r === "admin" || r === "staff");

  return { userId: userData.user.id, roles };
}

export function hasMcpRole(actor: McpActor | null | undefined, allowed: readonly McpActorRole[]): boolean {
  if (!actor) return false;
  return actor.roles.some((r) => allowed.includes(r));
}

export function assertMcpRole(
  actor: McpActor | null | undefined,
  allowed: readonly McpActorRole[],
  actionLabel: string,
): void {
  if (!hasMcpRole(actor, allowed)) {
    throw new Error(`Forbidden: ${actionLabel} requires a verified Supabase user with role: ${allowed.join(" or ")}`);
  }
}

/** Picks only explicitly allowed top-level keys from a caller-supplied object. */
export function pickAllowedFields(
  input: unknown,
  allowedKeys: readonly string[],
): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }
  const src = input as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(src, key) && src[key] !== undefined) {
      out[key] = src[key];
    }
  }
  return out;
}