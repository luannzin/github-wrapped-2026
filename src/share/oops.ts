/** What broke, in the console and in the server's logs: a phone has no console
 *  anybody can read. Only the error goes, nothing of the year. */
export function oops(where: string, error: unknown) {
  console.error(error);
  const said =
    error instanceof Error
      ? `${error.name}: ${error.message}\n${error.stack ?? ""}`
      : error instanceof ErrorEvent // a worker's
        ? `${error.message} (${error.filename}:${error.lineno})`
        : String(error);
  navigator.sendBeacon?.("/api/oops", `${where}: ${said}`.slice(0, 1500));
}
