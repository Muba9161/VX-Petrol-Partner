/** Backend base URL from EXPO_PUBLIC_API_URL, without a trailing slash. */
export function getApiBaseUrl(): string {
  const url = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (!url) {
    throw new Error("EXPO_PUBLIC_API_URL is not set. Copy mobile/.env.example to mobile/.env.");
  }
  return url.replace(/\/+$/, "");
}
