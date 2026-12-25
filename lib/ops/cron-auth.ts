export function isCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET || process.env.NEXTAUTH_SECRET;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}
