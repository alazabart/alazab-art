export function normalizedAuthClaimEmail(claims: Record<string, unknown>): string {
  const email = claims["email"];
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}