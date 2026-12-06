export async function requestJson(
  path: string,
  signal: AbortSignal,
): Promise<unknown> {
  const response = await fetch(path, { signal });
  if (!response.ok)
    throw new Error(`API request failed (HTTP ${response.status})`);
  return response.json();
}
