import data from './data/videos.json';
import news from './data/news.json';

export interface Video { id: string; title: string; source?: string }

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

export const channelVideos: Video[] = [...(await newUploads()), ...data.videos];
export const homeVideos: Video[] = data.home.map((id) => data.videos.find((video) => video.id === id)!);
