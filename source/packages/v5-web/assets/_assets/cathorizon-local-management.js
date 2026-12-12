/** Local management calls share UTF-8 Basic authentication and never follow redirects. */
export function localManagementURL(connection, path) {
  const url = new URL(connection?.http?.url ?? connection?.url ?? ``);
  if (![`http:`, `https:`].includes(url.protocol) || ![`localhost`, `127.0.0.1`, `[::1]`].includes(url.hostname)
      || url.username || url.password) throw new Error(`local_management_required`);
  return new URL(path, url);
}

export function localManagementHeaders(connection) {
  const password = connection?.http?.password ?? connection?.password;
  if (!password) return {};
  const bytes = new TextEncoder().encode(`opencode:${password}`);
  return { authorization: `Basic ${btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(``))}` };
}
