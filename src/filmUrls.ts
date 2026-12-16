declare const __FILM_REVISIONS__: Record<string, string>;

export function filmUrl(id: string, format: "mp4" | "jpg" | "vtt") {
  const path = id + "." + format;
  return "./films/" + path + "?v=" + __FILM_REVISIONS__[path];
}
