import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Music, Sparkles, RefreshCw, Disc, Play, Volume2, Heart, Plus, Trash2, History, Youtube, ExternalLink, X } from 'lucide-react';
import { getDiscoRecommendations, Recommendation, resolveSong, SongDetails } from './services/geminiService';
import { cn } from './lib/utils';

const PALETTES = [
  {
    name: 'Electric Night',
    primary: '#ff00ff', // Hot Pink
    secondary: '#00ffff', // Electric Blue
    accent: '#7000ff', // Deep Purple
    bg: '#0a0015',
  },
  {
    name: 'Sunset Groove',
    primary: '#ff8c00', // Dark Orange
    secondary: '#ffd700', // Gold
    accent: '#ff0000', // Red
    bg: '#1a0a00',
  },
  {
    name: 'Acid Trip',
    primary: '#39ff14', // Neon Green
    secondary: '#ffff00', // Yellow
    accent: '#ff00ff', // Magenta
    bg: '#051000',
  },
  {
    name: 'Ocean Funk',
    primary: '#00ced1', // Dark Turquoise
    secondary: '#00ffff', // Cyan
    accent: '#000080', // Navy
    bg: '#000510',
  },
  {
    name: 'Retro Gold',
    primary: '#d4af37', // Metallic Gold
    secondary: '#c0c0c0', // Silver
    accent: '#8b4513', // Saddle Brown
    bg: '#100c00',
  }
];

const INITIAL_MOODS = [
  'Ready to Dance',
  'Chill & Funky',
  'Saturday Night Fever',
  'Soulful & Smooth',
  'High Energy Disco',
  'Roller Rink Vibes'
];

export default function App() {
  const [palette, setPalette] = useState(PALETTES[0]);
  const [moods, setMoods] = useState<string[]>(() => {
    const saved = localStorage.getItem('disco_moods');
    return saved ? JSON.parse(saved) : INITIAL_MOODS;
  });
  const [mood, setMood] = useState(moods[0]);
  const [customMood, setCustomMood] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSpinning, setIsSpinning] = useState(true);
  
  // New state for liked songs
  const [likedSongs, setLikedSongs] = useState<SongDetails[]>(() => {
    const saved = localStorage.getItem('disco_liked_songs');
    if (!saved) return [];
    try {
      const parsed = JSON.parse(saved);
      // Migrate old string format if necessary
      return parsed.map((item: any) => {
        if (typeof item === 'string') {
          return { artist: 'Unknown', title: item, link: '#', platform: 'Manual' };
        }
        return item;
      });
    } catch (e) {
      return [];
    }
  });
  const [newSong, setNewSong] = useState('');
  const [pendingSongs, setPendingSongs] = useState<string[]>([]);

  // Memoize background circle properties to prevent re-randomizing on every render
  const bgCircles = React.useMemo(() => {
    return [...Array(20)].map((_, i) => ({
      width: Math.random() * 300 + 50,
      height: Math.random() * 300 + 50,
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 100}%`,
      x: [0, Math.random() * 100 - 50, 0],
      y: [0, Math.random() * 100 - 50, 0],
      duration: Math.random() * 5 + 5,
    }));
  }, []);

  useEffect(() => {
    localStorage.setItem('disco_liked_songs', JSON.stringify(likedSongs));
  }, [likedSongs]);

  useEffect(() => {
    localStorage.setItem('disco_moods', JSON.stringify(moods));
  }, [moods]);

  const randomizePalette = useCallback(() => {
    const newPalette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
    setPalette(newPalette);
  }, []);

  const fetchRecommendations = async () => {
    setLoading(true);
    try {
      const data = await getDiscoRecommendations(mood, likedSongs);
      setRecommendations(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const addCustomMood = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customMood.trim();
    if (!trimmed) return;
    if (!moods.includes(trimmed)) {
      setMoods(prev => [...prev, trimmed]);
    }
    setMood(trimmed);
    setCustomMood('');
    setShowCustomInput(false);
  };

  const removeMood = (m: string) => {
    const newMoods = moods.filter(item => item !== m);
    setMoods(newMoods);
    if (mood === m) {
      setMood(newMoods[0] || '');
    }
  };

  const addLikedSong = async (e: React.FormEvent) => {
    e.preventDefault();
    const songInput = newSong.trim();
    if (!songInput) return;

    setNewSong('');
    setPendingSongs(prev => [...prev, songInput]);
    
    try {
      const resolved = await resolveSong(songInput);
      if (resolved) {
        setLikedSongs(prev => {
          const exists = prev.some(s => s.artist === resolved.artist && s.title === resolved.title);
          return exists ? prev : [...prev, resolved];
        });
      }
    } catch (error) {
      console.error("Error resolving song:", error);
    } finally {
      setPendingSongs(prev => prev.filter(s => s !== songInput));
    }
  };

  const removeLikedSong = (song: SongDetails) => {
    setLikedSongs(likedSongs.filter(s => s.artist !== song.artist || s.title !== song.title));
  };

  const addFromRecommendation = (rec: Recommendation) => {
    const songDetails: SongDetails = {
      artist: rec.artist,
      title: rec.song,
      youtubeLink: rec.youtubeLink,
      spotifyLink: rec.spotifyLink
    };
    
    const exists = likedSongs.some(s => s.artist === songDetails.artist && s.title === songDetails.title);
    if (!exists) {
      setLikedSongs([...likedSongs, songDetails]);
    } else {
      removeLikedSong(songDetails);
    }
  };

  useEffect(() => {
    // Automatic color changes every 30 seconds
    const intervalId = setInterval(() => {
      randomizePalette();
    }, 30000);
    
    return () => clearInterval(intervalId);
  }, [randomizePalette]);

  useEffect(() => {
    fetchRecommendations();
  }, []);

  return (
    <div 
      className="min-h-screen transition-colors duration-1000 disco-grid relative"
      style={{ backgroundColor: palette.bg }}
    >
    <div className="relative z-10 p-4 text-[10px] opacity-30 font-roboto text-center w-full">
      Generated by Parker Garrison, {"<my first name>@<my first and last name>.com"}
    </div>
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {bgCircles.map((circle, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full opacity-20"
            style={{
              width: circle.width,
              height: circle.height,
              backgroundColor: i % 2 === 0 ? palette.primary : palette.secondary,
              left: circle.left,
              top: circle.top,
            }}
            animate={{
              scale: [1, 1.2, 1],
              opacity: [0.1, 0.3, 0.1],
              x: circle.x,
              y: circle.y,
            }}
            transition={{
              duration: circle.duration,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          />
        ))}
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-6 py-12">
        {/* Header Section */}
        <header className="text-center mb-16">
          <motion.div
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="inline-block mb-4"
          >
            <div className="relative">
              <motion.div
                animate={{ rotate: isSpinning ? 360 : 0 }}
                transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                className="w-32 h-32 md:w-48 md:h-48 rounded-full border-4 border-white/20 flex items-center justify-center bg-gradient-to-br from-white/10 to-white/30 backdrop-blur-sm shadow-[0_0_50px_rgba(255,255,255,0.2)]"
              >
                <Disc size={80} className="text-white opacity-80" />
              </motion.div>
              <Sparkles className="absolute -top-4 -right-4 text-yellow-400 animate-pulse" size={32} />
              <Sparkles className="absolute -bottom-4 -left-4 text-pink-400 animate-pulse" size={24} />
            </div>
          </motion.div>

          <h1 className="font-display text-5xl md:text-8xl mb-4 tracking-tighter glitter-text uppercase">
            Disco Groove
          </h1>
          <p className="font-groovy text-xl md:text-3xl text-white/80 tracking-widest uppercase">
            Hidden Gems Recommender
          </p>
        </header>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-16">
          {/* Left Column: Controls & Input */}
          <div className="lg:col-span-8 space-y-8">
            <section className="bg-white/5 backdrop-blur-xl rounded-[40px] p-8 border border-white/10 shadow-2xl">
              <div className="space-y-8">
                <div>
                  <label className="block font-tech text-xs uppercase tracking-[0.2em] text-white/50 mb-4">
                    Select Your Vibe
                  </label>
                  <div className="flex flex-wrap gap-3">
                    {moods.map((m) => (
                      <div key={m} className="relative group">
                        <button
                          onClick={() => setMood(m)}
                          className={cn(
                            "px-6 py-3 rounded-full font-tech text-sm transition-all duration-300 border pr-10",
                            mood === m 
                              ? "bg-white text-black border-white scale-105 shadow-[0_0_20px_rgba(255,255,255,0.4)]" 
                              : "bg-transparent text-white border-white/20 hover:border-white/50"
                          )}
                        >
                          {m}
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); removeMood(m); }}
                          className={cn(
                            "absolute right-3 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:text-red-500",
                            mood === m ? "text-black/50" : "text-white/50"
                          )}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={() => setShowCustomInput(!showCustomInput)}
                      className={cn(
                        "px-6 py-3 rounded-full font-tech text-sm transition-all duration-300 border border-dashed",
                        showCustomInput 
                          ? "bg-white/10 border-white text-white" 
                          : "bg-transparent text-white/50 border-white/20 hover:border-white/50"
                      )}
                    >
                      <Plus size={16} className="inline mr-2" />
                      Custom Vibe
                    </button>
                  </div>
                  {showCustomInput && (
                    <motion.div 
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-4"
                    >
                      <form onSubmit={addCustomMood} className="flex gap-2">
                        <input
                          type="text"
                          value={customMood}
                          onChange={(e) => setCustomMood(e.target.value)}
                          placeholder="Describe your unique vibe (e.g., 'Japanese City Pop')..."
                          className="flex-1 bg-white/5 border border-white/10 rounded-2xl px-6 py-4 font-tech text-sm focus:outline-none focus:border-white/40 transition-colors"
                        />
                        <button 
                          type="submit"
                          className="px-6 py-4 rounded-2xl bg-white text-black font-tech text-sm hover:bg-white/90 transition-colors"
                        >
                          Add Vibe
                        </button>
                      </form>
                    </motion.div>
                  )}
                </div>

                <div className="flex flex-col md:flex-row items-center justify-between gap-8 pt-4 border-t border-white/5">
                  <div className="flex-1 w-full">
                    <form onSubmit={addLikedSong} className="relative">
                      <label className="block font-tech text-xs uppercase tracking-[0.2em] text-white/50 mb-4">
                        Analyze your sonic taste
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newSong}
                          onChange={(e) => setNewSong(e.target.value)}
                          placeholder="Artist - Song Title..."
                          className="flex-1 bg-white/5 border border-white/10 rounded-2xl px-6 py-4 font-tech text-sm focus:outline-none focus:border-white/40 transition-colors"
                        />
                        <button 
                          type="submit"
                          className="p-4 rounded-2xl bg-white/10 hover:bg-white/20 transition-colors"
                          style={{ color: palette.primary }}
                        >
                          <Plus size={24} />
                        </button>
                      </div>
                    </form>
                  </div>

                  <div className="flex flex-col gap-4 w-full md:w-auto">
                    <button
                      onClick={fetchRecommendations}
                      disabled={loading}
                      className="group relative px-10 py-6 rounded-2xl font-groovy text-2xl uppercase tracking-widest overflow-hidden transition-transform active:scale-95 disabled:opacity-50"
                      style={{ backgroundColor: palette.primary }}
                    >
                      <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                      <span className="relative flex items-center gap-3">
                        {loading ? <RefreshCw className="animate-spin" /> : <Play fill="currentColor" />}
                        {loading ? "Mixing..." : "Get Groovy"}
                      </span>
                    </button>
                    
                    <button 
                      onClick={randomizePalette}
                      className="flex items-center justify-center gap-2 font-tech text-xs uppercase tracking-widest text-white/40 hover:text-white transition-colors"
                    >
                      <RefreshCw size={14} /> Change Lights
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Liked Songs History */}
          <div className="lg:col-span-4">
            <section className="h-full bg-white/5 backdrop-blur-xl rounded-[40px] p-8 border border-white/10 shadow-2xl flex flex-col">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <History className="text-white/40" size={20} />
                  <h2 className="font-tech text-xs uppercase tracking-[0.2em] text-white/50">
                    Your Record Collection
                  </h2>
                </div>
                {likedSongs.length > 0 && (
                  <button 
                    onClick={() => {
                      if(confirm("Clear your entire collection?")) setLikedSongs([]);
                    }}
                    className="text-[10px] font-tech text-white/20 hover:text-red-500 uppercase tracking-widest transition-colors"
                  >
                    Clear All
                  </button>
                )}
              </div>
              
              <div className="flex-1 overflow-y-auto space-y-3 pr-2 custom-scrollbar">
                <AnimatePresence initial={false}>
                  {likedSongs.length === 0 && pendingSongs.length === 0 ? (
                    <p className="text-white/20 font-tech text-xs italic text-center py-8">
                      No records added yet...
                    </p>
                  ) : (
                    <>
                      {pendingSongs.map((song, i) => (
                        <motion.div
                          key={`pending-${song}-${i}`}
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          className="flex items-center justify-between bg-white/5 rounded-xl p-4 border border-dashed border-white/10"
                        >
                          <div className="flex flex-col overflow-hidden">
                            <span className="font-tech text-sm truncate text-white/40 italic">
                              {song}
                            </span>
                            <span className="font-tech text-[10px] text-white/20 uppercase tracking-widest flex items-center gap-2">
                              <RefreshCw size={10} className="animate-spin" /> Processing...
                            </span>
                          </div>
                        </motion.div>
                      ))}
                      {likedSongs.map((song) => (
                        <motion.div
                          key={`${song.artist}-${song.title}`}
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -20 }}
                          className="group flex items-center justify-between bg-white/5 rounded-xl p-4 border border-white/5 hover:border-white/20 transition-all"
                        >
                          <div className="flex flex-col overflow-hidden">
                            <span 
                              className="font-tech text-sm truncate"
                              style={{ color: palette.primary }}
                            >
                              {song.title}
                            </span>
                            <span className="font-tech text-[10px] text-white/40 truncate">
                              by {song.artist}
                            </span>
                            <div className="flex gap-2 mt-1">
                              <a 
                                href={song.youtubeLink} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-white/40 hover:text-red-500 transition-colors"
                                title="YouTube"
                              >
                                <Youtube size={14} />
                              </a>
                              <a 
                                href={song.spotifyLink} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-white/40 hover:text-green-500 transition-colors"
                                title="Spotify"
                              >
                                <Music size={14} />
                              </a>
                            </div>
                          </div>
                          <button 
                            onClick={() => removeLikedSong(song)}
                            className="text-white/20 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100 ml-2"
                          >
                            <Trash2 size={16} />
                          </button>
                        </motion.div>
                      ))}
                    </>
                  )}
                </AnimatePresence>
              </div>
              
              {likedSongs.length > 0 && (
                <p className="mt-4 text-[10px] font-tech text-white/20 uppercase tracking-widest text-center">
                  {likedSongs.length} Groovy Tracks Saved
                </p>
              )}
            </section>
          </div>
        </div>

        {/* Recommendations Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          <AnimatePresence mode="popLayout">
            {recommendations.map((rec, idx) => (
              <motion.div
                key={`${rec.song}-${idx}`}
                initial={{ opacity: 0, scale: 0.8, y: 50 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.8, y: -50 }}
                transition={{ delay: idx * 0.1, type: "spring", stiffness: 100 }}
                className="group relative bg-white/5 backdrop-blur-md rounded-3xl p-8 border border-white/10 hover:border-white/30 transition-all duration-500 hover:-translate-y-2 hover:shadow-[0_20px_40px_rgba(0,0,0,0.4)]"
              >
                <div 
                  className="absolute top-0 left-0 w-full h-1 rounded-t-3xl transition-colors duration-500"
                  style={{ backgroundColor: idx % 2 === 0 ? palette.primary : palette.secondary }}
                />
                
                <div className="flex justify-between items-start mb-6">
                  <div 
                    className="w-12 h-12 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: palette.accent + '40' }}
                  >
                    <Music className="text-white" size={20} />
                  </div>
                  <span className="font-tech text-xs text-white/30 bg-white/5 px-3 py-1 rounded-full">
                    {rec.year}
                  </span>
                </div>

                <h3 className="font-tech font-bold text-2xl mb-1 group-hover:text-white transition-colors">
                  {rec.song}
                </h3>
                <p className="font-tech text-white/60 mb-4 italic">
                  by {rec.artist}
                </p>

                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Volume2 size={14} className="text-white/40" />
                    <span className="font-tech text-[10px] uppercase tracking-widest text-white/40">
                      {rec.vibe}
                    </span>
                  </div>
                  
                  <p className="font-sans text-sm text-white/80 leading-relaxed">
                    {rec.description}
                  </p>

                  <div className="pt-4 flex items-center justify-between border-t border-white/5">
                    <button 
                      onClick={() => addFromRecommendation(rec)}
                      className={cn(
                        "transition-colors",
                        likedSongs.some(s => s.artist === rec.artist && s.title === rec.song)
                          ? "text-pink-500"
                          : "text-white/30 hover:text-pink-500"
                      )}
                    >
                      <Heart 
                        size={18} 
                        fill={likedSongs.some(s => s.artist === rec.artist && s.title === rec.song) ? "currentColor" : "none"} 
                      />
                    </button>
                    <div className="flex gap-3">
                      <a 
                        href={rec.youtubeLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-xl bg-white/5 hover:bg-red-500/20 text-white/40 hover:text-red-500 transition-all"
                        title="YouTube"
                      >
                        <Youtube size={18} />
                      </a>
                      <a 
                        href={rec.spotifyLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-xl bg-white/5 hover:bg-green-500/20 text-white/40 hover:text-green-500 transition-all"
                        title="Spotify"
                      >
                        <Music size={18} />
                      </a>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Footer */}
        <footer className="mt-24 text-center border-t border-white/5 pt-12">
          <p className="font-tech text-[10px] uppercase tracking-[0.4em] text-white/20">
            Keep the party going &copy; 1977 Disco Groove Records
          </p>
        </footer>
      </div>
    </div>
  );
}
