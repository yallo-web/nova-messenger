import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';

const giphyApiKey = defineSecret('GIPHY_API_KEY');

export const giphyProxy = onCall({ secrets: [giphyApiKey] }, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Авторизация обязательна');
  }
  const key = giphyApiKey.value();
  if (!key) {
    throw new HttpsError('failed-precondition', 'Секрет GIPHY_API_KEY не настроен');
  }
  const { query = '', mode = 'trending', limit = 16 } = request.data as {
    query?: string;
    mode?: 'trending' | 'search';
    limit?: number;
  };
  const safeLimit = Math.min(Math.max(Number(limit) || 16, 1), 32);
  const endpoint =
    mode === 'search' && query.trim()
      ? `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(key)}&q=${encodeURIComponent(query.trim())}&limit=${safeLimit}&rating=pg-13`
      : `https://api.giphy.com/v1/gifs/trending?api_key=${encodeURIComponent(key)}&limit=${safeLimit}&rating=pg-13`;

  const response = await fetch(endpoint);
  if (!response.ok) {
    throw new HttpsError('unavailable', `GIPHY HTTP ${response.status}`);
  }
  return await response.json();
});
