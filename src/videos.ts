import data from './data/videos.json';
import news from './data/news.json';

export interface Video { id: string; title: string; source?: string }
/** What the list needs to show a video from any site. */
export interface VideoCard { title: string; source?: string; url: string; embed: string; cover: string; tall?: boolean }

export const youtube = ({ id, title, source }: Video): VideoCard => ({
  title,
  source,
  url: `https://www.youtube.com/watch?v=${id}`,
  embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`,
  cover: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
});

const decode = (text: string) =>
  text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/** Channel uploads that are not listed in the data files yet. Runs at build time. */
async function newUploads(): Promise<Video[]> {
  const known = new Set([...data.videos, ...news.videos].map((video) => video.id).concat(data.hidden));
  try {
    const response = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${data.channel.id}`, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`status ${response.status}`);
    return [...(await response.text()).matchAll(/<entry>.*?<yt:videoId>(.*?)<.*?<title>(.*?)<\/title>/gs)]
      .map(([, id, title]) => ({ id, title: decode(title) }))
      .filter((video) => !known.has(video.id));
  } catch (error) {
    // The site must build even when YouTube does not answer.
    console.warn(`YouTube channel not available, using the saved list: ${error}`);
    return [];
  }
}

export const channelVideos = [...(await newUploads()), ...data.videos].map(youtube);
export const instagramVideos: VideoCard[] = data.instagram.items.map((item) => ({
  title: item.title,
  url: item.url,
  embed: `https://www.instagram.com/p/${item.url.match(/\/(?:p|reel|tv)\/([\w-]+)/)![1]}/embed/`,
  cover: item.src,
  tall: true,
}));
export const homeVideos = data.home.map((id) => youtube(data.videos.find((video) => video.id === id)!));
