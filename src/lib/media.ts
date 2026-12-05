import { API_BASE_URL } from '../config/api';

/** Course media paths from the API (/content/…, /uploads/…) become absolute URLs. Private "s3:" keys are never opened directly. */
export function mediaUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('s3:')) return null;
  if (/^(https?:|data:)/i.test(url)) return url;
  return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

/** YouTube / Vimeo links become an embeddable player URL; other links return null. */
export function embedUrl(url?: string | null): string | null {
  if (!url) return null;
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/i);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0&playsinline=1`;
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}
