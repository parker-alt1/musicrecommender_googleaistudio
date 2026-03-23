import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface Recommendation {
  artist: string;
  song: string;
  year: string;
  vibe: string;
  description: string;
  youtubeLink: string;
  spotifyLink: string;
}

export interface SongDetails {
  artist: string;
  title: string;
  youtubeLink: string;
  spotifyLink: string;
}

export async function resolveSong(input: string): Promise<SongDetails | null> {
  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: `Identify the official artist name and song title for: "${input}". 
    Then, use the search tool to find the EXACT, DIRECT YouTube and Spotify URLs for this song.
    
    CRITICAL INSTRUCTIONS:
    1. Use the search tool to find the actual video URL (e.g., https://www.youtube.com/watch?v=...) and the actual Spotify track URL (e.g., https://open.spotify.com/track/...).
    2. DO NOT hallucinate or guess IDs. Only use URLs found in the search results.
    3. Prefer official music videos, Vevo channels, or official artist topics.
    4. If you absolutely cannot find a direct track/video URL after searching, you MUST provide a search-result-style URL that will definitely work, but prioritize the direct one.
    5. Ensure the links are functional and point to the correct song.`,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          artist: { type: Type.STRING },
          title: { type: Type.STRING },
          youtubeLink: { type: Type.STRING },
          spotifyLink: { type: Type.STRING },
        },
        required: ["artist", "title", "youtubeLink", "spotifyLink"],
      },
    },
  });

  try {
    const data = JSON.parse(response.text || "null");
    if (!data) return null;
    return data;
  } catch (e) {
    console.error("Failed to resolve song", e);
    return null;
  }
}

export async function getDiscoRecommendations(mood: string, likedSongs: (string | SongDetails)[]): Promise<Recommendation[]> {
  const likedSongsStrings = likedSongs.map(s => typeof s === 'string' ? s : `${s.artist} - ${s.title}`);
  const likedSongsContext = likedSongsStrings.length > 0 
    ? `The user likes these songs: ${likedSongsStrings.join(", ")}. ` 
    : "";

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: `${likedSongsContext}Recommend 5 groovy 1970s disco or funk songs for someone feeling "${mood}". 
    CRITICAL: The recommendations MUST be sonically similar in style, tempo, and instrumentation to the songs in the user's collection listed above. 
    Focus on "hidden gems" and lesser-known artists rather than just the most famous hits. 
    Analyze the specific sonic profile (e.g., heavy basslines, orchestral strings, synth-heavy, or vocal-focused) of the liked songs and find tracks that share that specific DNA.
    
    For EACH recommendation, use the search tool to find the EXACT, DIRECT YouTube and Spotify URLs.
    CRITICAL: DO NOT hallucinate links. Use the search tool to find verified URLs from the search results.
    Include the artist, song title, release year, a short "vibe" description, a 1-sentence reason why it fits, and the verified direct links.`,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            artist: { type: Type.STRING },
            song: { type: Type.STRING },
            year: { type: Type.STRING },
            vibe: { type: Type.STRING },
            description: { type: Type.STRING },
            youtubeLink: { type: Type.STRING },
            spotifyLink: { type: Type.STRING },
          },
          required: ["artist", "song", "year", "vibe", "description", "youtubeLink", "spotifyLink"],
        },
      },
    },
  });

  try {
    const recommendations: any[] = JSON.parse(response.text || "[]");
    return recommendations;
  } catch (e) {
    console.error("Failed to parse recommendations", e);
    return [];
  }
}
