import { getLogger } from "../common/logger.js";
import { CustomError } from "../common/customError.js";

const logger = getLogger("videoExtractor");

export interface VideoMetadata {
  title: string;
  thumbnail_url: string;
  duration: number;
  views: number;
  author: string;
  platform: string;
  video_id: string;
}

export function extractVideoId(url: string): string {
  if (!url || typeof url !== "string") {
    throw new CustomError("URL is empty or invalid");
  }
  const patterns = [
    /(?:v=|\/)([0-9A-Za-z_-]{11})/,
    /youtu\.be\/([0-9A-Za-z_-]{11})/,
    /youtube\.com\/shorts\/([0-9A-Za-z_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) {
      logger.info(`Extracted video ID : ${match[1]}`);
      return match[1];
    }
  }
  logger.error(`No video ID in ${url}`);
  throw new CustomError("Could not find a match and video URL is not valid");
}

export async function getYoutubeMetadata(videoId: string): Promise<VideoMetadata> {
  try {
    logger.info("Fetching the metadata");
    const response = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status !== 200) {
      throw new CustomError(`API call failed for ${videoId}`);
    }
    const html = await response.text();

    const extract = (pattern: RegExp, fallback: string) => html.match(pattern)?.[1] ?? fallback;

    const metadata: VideoMetadata = {
      title: extract(/<meta property="og:title" content="([^"]+)"/, "Untitled Video"),
      thumbnail_url: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      duration: Number(extract(/"lengthSeconds":"(\d+)"/, "400")),
      views: Number(extract(/"viewCount":"(\d+)"/, "100")),
      author: extract(/"author":"([^"]+)"/, "Unknown Creator"),
      platform: "Youtube",
      video_id: videoId,
    };
    logger.info("Extracted metadata successfully");
    return metadata;
  } catch (e) {
    logger.error(`Error while extracting metadata : ${e}`);
    throw new CustomError("Error while extracting metadata", e);
  }
}

export async function getVideoMetadata(url: string): Promise<VideoMetadata> {
  logger.info(`Processing URL ${url}`);
  return getYoutubeMetadata(extractVideoId(url));
}
