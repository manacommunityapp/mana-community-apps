import type { StreamCameraDto } from '@/types/api';

const PLAYER_URL = /^https:\/\/(www\.youtube\.com|www\.youtube-nocookie\.com|player\.twitch\.tv)\/[^\s"'<>]*$/;

/**
 * Page for the in-app player. YouTube and Twitch both refuse to play unless they are framed by a real
 * website, so the video goes in a frame on a page that is loaded as `siteUrl`.
 */
export function streamPlayerSource({ embedUrl }: Pick<StreamCameraDto, 'embedUrl'>, siteUrl: string) {
  const host = PLAYER_URL.exec(embedUrl)?.[1];
  if (!host) return null;
  let url = embedUrl;
  if (host === 'player.twitch.tv') {
    const site = siteUrl.replace(/^https?:\/\//, '').replace(/[:/].*$/, '');
    url = `${embedUrl.replace(/&parent=[^&]*/g, '')}&parent=${site}`;
  }
  return {
    baseUrl: siteUrl,
    html: '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">'
      + '<meta name="referrer" content="strict-origin-when-cross-origin">'
      + '<style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:100%}</style></head>'
      + `<body><iframe src="${url.replace(/&/g, '&amp;')}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe></body></html>`,
  };
}
