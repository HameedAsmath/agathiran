/**
 * Which navigation link is "current"? Exactly one (or none), never two.
 *
 * A link matches when its path is the current path or a parent of it (on a "/" boundary)
 * AND every query parameter it carries (e.g. `?staff=1`) is present with the same value.
 * Among matches the most specific wins: longest path first, then most query parameters.
 * So `/admin/users?staff=1` highlights "Admins & staff", not "Users & volunteers".
 *
 * `exact` links (like an overview at `/admin`) only match their own path.
 */
export function pickActiveHref(
  hrefs: Array<{ href: string; exact?: boolean }>,
  pathname: string,
  search: URLSearchParams | string,
): string | null {
  const current = typeof search === "string" ? new URLSearchParams(search) : search;
  let best: { href: string; pathLen: number; params: number } | null = null;

  for (const { href, exact } of hrefs) {
    const [path, query = ""] = href.split("?");
    const pathMatches = exact ? pathname === path : pathname === path || pathname.startsWith(path.endsWith("/") ? path : `${path}/`);
    if (!pathMatches) continue;
    const wanted = new URLSearchParams(query);
    let ok = true;
    let count = 0;
    wanted.forEach((value, key) => {
      count++;
      if (current.get(key) !== value) ok = false;
    });
    if (!ok) continue;
    if (!best || path.length > best.pathLen || (path.length === best.pathLen && count > best.params)) {
      best = { href, pathLen: path.length, params: count };
    }
  }
  return best?.href ?? null;
}
