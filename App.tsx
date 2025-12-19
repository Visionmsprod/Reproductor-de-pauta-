
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Save, RefreshCw, Sparkles, AlertCircle, Download, 
  ListOrdered, Settings2, Play, Pause, SkipBack, 
  SkipForward, Volume2, VolumeX, Music, Megaphone
} from 'lucide-react';
import JSZip from 'jszip';
import FileUpload from './components/FileUpload';
import { PlaylistItem, MixerSettings } from './types';
import { suggestPlaylistName, getMarketingTip } from './services/geminiService';

const App: React.FC = () => {
  // --- File State ---
  const [musicFiles, setMusicFiles] = useState<File[]>([]);
  const [adFiles, setAdFiles] = useState<File[]>([]);
  const [settings, setSettings] = useState<MixerSettings>({
    songsPerAd: 3,
    adsPerInterval: 1,
    shuffleMusic: true,
    shuffleAds: false,
    prefixDigits: 3
  });
  
  // --- UI/AI State ---
  const [aiSuggestion, setAiSuggestion] = useState<string>('');
  const [aiTip, setAiTip] = useState<string>('');
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  // --- Player State ---
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrackIndex, setCurrentTrackIndex] = useState<number>(-1);
  const [progress, setProgress] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Helper to shuffle arrays
  const shuffleArray = <T,>(array: T[]): T[] => {
    const newArr = [...array];
    for (let i = newArr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
    }
    return newArr;
  };

  // Interleave logic
  const playlist = useMemo(() => {
    let result: PlaylistItem[] = [];
    let currentMusic = settings.shuffleMusic ? shuffleArray(musicFiles) : [...musicFiles];
    let currentAds = settings.shuffleAds ? shuffleArray(adFiles) : [...adFiles];
    
    if (currentMusic.length === 0) return [];

    let musicIdx = 0;
    let adIdx = 0;
    let counter = 1;

    while (musicIdx < currentMusic.length) {
      // Add a block of music
      for (let i = 0; i < settings.songsPerAd && musicIdx < currentMusic.length; i++) {
        const file = currentMusic[musicIdx];
        const prefix = counter.toString().padStart(settings.prefixDigits, '0');
        result.push({
          id: `${prefix}-${file.name}`,
          originalFile: file,
          newName: `${prefix}_${file.name}`,
          type: 'music',
          index: counter
        });
        musicIdx++;
        counter++;
      }

      // Add a block of ads
      if (currentAds.length > 0 && musicIdx < currentMusic.length) {
        for (let i = 0; i < settings.adsPerInterval; i++) {
          const file = currentAds[adIdx % currentAds.length];
          const prefix = counter.toString().padStart(settings.prefixDigits, '0');
          result.push({
            id: `${prefix}-${file.name}`,
            originalFile: file,
            newName: `${prefix}_${file.name}`,
            type: 'ad',
            index: counter
          });
          adIdx++;
          counter++;
        }
      }
    }

    return result;
  }, [musicFiles, adFiles, settings]);

  // --- Audio Logic ---
  const currentTrack = playlist[currentTrackIndex];

  useEffect(() => {
    if (currentTrack) {
      const url = URL.createObjectURL(currentTrack.originalFile);
      if (audioRef.current) {
        audioRef.current.src = url;
        if (isPlaying) {
          audioRef.current.play().catch(console.error);
        }
      }
      return () => URL.revokeObjectURL(url);
    }
  }, [currentTrackIndex]);

  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.play().catch(console.error);
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      const p = (audioRef.current.currentTime / audioRef.current.duration) * 100;
      setProgress(isNaN(p) ? 0 : p);
    }
  };

  const handleTrackEnd = () => {
    if (currentTrackIndex < playlist.length - 1) {
      setCurrentTrackIndex(prev => prev + 1);
    } else {
      setIsPlaying(false);
      setProgress(0);
    }
  };

  const togglePlay = () => {
    if (currentTrackIndex === -1 && playlist.length > 0) {
      setCurrentTrackIndex(0);
      setIsPlaying(true);
    } else {
      setIsPlaying(!isPlaying);
    }
  };

  const skipNext = () => {
    if (currentTrackIndex < playlist.length - 1) {
      setCurrentTrackIndex(prev => prev + 1);
    }
  };

  const skipPrev = () => {
    if (currentTrackIndex > 0) {
      setCurrentTrackIndex(prev => prev - 1);
    }
  };

  const handleProgressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newProgress = parseFloat(e.target.value);
    if (audioRef.current) {
      const newTime = (newProgress / 100) * audioRef.current.duration;
      audioRef.current.currentTime = newTime;
      setProgress(newProgress);
    }
  };

  // --- AI Effects ---
  useEffect(() => {
    if (musicFiles.length > 3) {
      const names = musicFiles.map(f => f.name);
      suggestPlaylistName(names).then(setAiSuggestion);
    }
    if (musicFiles.length > 0 || adFiles.length > 0) {
      getMarketingTip(adFiles.length, musicFiles.length).then(setAiTip);
    }
  }, [musicFiles.length, adFiles.length]);

  const handleExport = async () => {
    if (playlist.length === 0) return;
    setIsExporting(true);
    setExportProgress(0);
    try {
      const zip = new JSZip();
      playlist.forEach(item => {
        zip.file(item.newName, item.originalFile);
      });
      
      const content = await zip.generateAsync(
        { type: 'blob' },
        (metadata) => {
          setExportProgress(Math.round(metadata.percent));
        }
      );
      
      const url = URL.createObjectURL(content);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${aiSuggestion.split(',')[0] || 'Mi_Playlist_USB'}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("Export failed", err);
    } finally {
      setIsExporting(false);
      setExportProgress(0);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-8 space-y-8 pb-32">
      <audio 
        ref={audioRef} 
        onTimeUpdate={handleTimeUpdate} 
        onEnded={handleTrackEnd} 
        hidden 
      />

      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-indigo-400">
            <Save size={24} className="animate-pulse" />
            <h1 className="text-3xl font-black tracking-tight uppercase">USB DJ Mixer <span className="text-white">PRO</span></h1>
          </div>
          <p className="text-slate-400">Organiza y reproduce tu música y pautas publicitarias.</p>
        </div>
        
        {aiSuggestion && (
          <div className="bg-indigo-500/10 border border-indigo-500/20 px-4 py-2 rounded-xl flex items-center gap-3">
            <Sparkles className="text-indigo-400" size={18} />
            <div className="text-sm">
              <span className="text-slate-400 block text-xs">Idea de nombre:</span>
              <span className="font-semibold">{aiSuggestion.split(',')[0]}</span>
            </div>
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Uploads & Preview */}
        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FileUpload 
              type="music" 
              files={musicFiles} 
              onFilesAdded={(newFiles) => setMusicFiles(prev => [...prev, ...newFiles])}
              onRemoveFile={(idx) => setMusicFiles(prev => prev.filter((_, i) => i !== idx))}
            />
            <FileUpload 
              type="ad" 
              files={adFiles} 
              onFilesAdded={(newFiles) => setAdFiles(prev => [...prev, ...newFiles])}
              onRemoveFile={(idx) => setAdFiles(prev => prev.filter((_, i) => i !== idx))}
            />
          </div>

          {/* Preview Panel */}
          <div className="bg-slate-800/30 border border-slate-700 rounded-2xl overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-slate-700 bg-slate-800/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ListOrdered className="text-indigo-400" size={20} />
                <h2 className="font-bold">Cola de Reproducción</h2>
              </div>
              <div className="text-xs font-mono text-slate-500">
                {playlist.length} TOTAL ARCHIVOS
              </div>
            </div>
            
            <div className="p-4 max-h-[450px] overflow-y-auto custom-scrollbar">
              {playlist.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-slate-500">
                  <AlertCircle size={48} className="mb-4 opacity-20" />
                  <p>Agrega archivos para generar la secuencia</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {playlist.map((item, idx) => (
                    <button 
                      key={item.id} 
                      onClick={() => { setCurrentTrackIndex(idx); setIsPlaying(true); }}
                      className={`w-full flex items-center gap-4 p-3 rounded-lg border transition-all text-left group ${
                        currentTrackIndex === idx 
                        ? 'bg-indigo-500/20 border-indigo-500 ring-1 ring-indigo-500' 
                        : item.type === 'ad' 
                          ? 'bg-amber-500/5 border-amber-500/10 hover:bg-amber-500/10' 
                          : 'bg-slate-700/30 border-slate-600 hover:bg-slate-700/50'
                      }`}
                    >
                      <span className={`w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-full text-[10px] font-bold border-2 ${
                        currentTrackIndex === idx 
                        ? 'border-white text-white bg-indigo-500' 
                        : item.type === 'ad' ? 'border-amber-400/50 text-amber-400 bg-amber-400/10' : 'border-indigo-400/50 text-indigo-400 bg-indigo-400/10'
                      }`}>
                        {currentTrackIndex === idx && isPlaying ? <div className="flex gap-0.5 items-end h-3"><div className="w-0.5 h-2 bg-white animate-bounce"></div><div className="w-0.5 h-3 bg-white animate-bounce delay-75"></div><div className="w-0.5 h-1.5 bg-white animate-bounce delay-150"></div></div> : item.index}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-semibold truncate ${currentTrackIndex === idx ? 'text-white' : 'text-slate-300'}`}>{item.newName}</p>
                        <div className="flex items-center gap-2">
                          {item.type === 'ad' ? <Megaphone size={10} className="text-amber-500" /> : <Music size={10} className="text-indigo-400" />}
                          <p className="text-[10px] uppercase tracking-widest text-slate-500">{item.type === 'ad' ? 'Publicidad' : 'Música'}</p>
                        </div>
                      </div>
                      {currentTrackIndex === idx && (
                        <div className="text-indigo-400 font-bold text-xs uppercase animate-pulse">Reproduciendo</div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Settings & Export */}
        <div className="space-y-6">
          <div className="bg-slate-800/80 border border-slate-700 p-6 rounded-2xl space-y-6 shadow-xl">
            <div className="flex items-center gap-2 mb-2">
              <Settings2 className="text-indigo-400" size={20} />
              <h3 className="font-bold text-lg">Configuración de Mix</h3>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm text-slate-400 block mb-2">Pautar cada:</label>
                <div className="flex items-center gap-3">
                  <input 
                    type="range" min="1" max="10" 
                    value={settings.songsPerAd} 
                    onChange={(e) => setSettings({...settings, songsPerAd: parseInt(e.target.value)})}
                    className="flex-1 accent-indigo-500"
                  />
                  <span className="font-bold bg-indigo-500 px-3 py-1 rounded text-sm min-w-[100px] text-center">{settings.songsPerAd} temas</span>
                </div>
              </div>

              <div>
                <label className="text-sm text-slate-400 block mb-2">Pautas consecutivas:</label>
                <div className="flex items-center gap-3">
                  <input 
                    type="range" min="1" max="5" 
                    value={settings.adsPerInterval} 
                    onChange={(e) => setSettings({...settings, adsPerInterval: parseInt(e.target.value)})}
                    className="flex-1 accent-amber-500"
                  />
                  <span className="font-bold bg-amber-500 px-3 py-1 rounded text-sm min-w-[100px] text-center">{settings.adsPerInterval} ads</span>
                </div>
              </div>

              <div className="pt-2 space-y-3">
                <label className="flex items-center gap-3 cursor-pointer group">
                  <div className={`w-10 h-5 rounded-full relative transition-colors ${settings.shuffleMusic ? 'bg-indigo-600' : 'bg-slate-700'}`}>
                    <input type="checkbox" className="hidden" checked={settings.shuffleMusic} onChange={(e) => setSettings({...settings, shuffleMusic: e.target.checked})} />
                    <div className={`absolute top-1 left-1 w-3 h-3 bg-white rounded-full transition-transform ${settings.shuffleMusic ? 'translate-x-5' : ''}`}></div>
                  </div>
                  <span className="text-sm font-medium group-hover:text-white transition-colors">Mezclar Música</span>
                </label>

                <label className="flex items-center gap-3 cursor-pointer group">
                  <div className={`w-10 h-5 rounded-full relative transition-colors ${settings.shuffleAds ? 'bg-amber-600' : 'bg-slate-700'}`}>
                    <input type="checkbox" className="hidden" checked={settings.shuffleAds} onChange={(e) => setSettings({...settings, shuffleAds: e.target.checked})} />
                    <div className={`absolute top-1 left-1 w-3 h-3 bg-white rounded-full transition-transform ${settings.shuffleAds ? 'translate-x-5' : ''}`}></div>
                  </div>
                  <span className="text-sm font-medium group-hover:text-white transition-colors">Mezclar Pautas</span>
                </label>
              </div>

              <div>
                <label className="text-sm text-slate-400 block mb-2">Formato de numeración:</label>
                <select 
                  className="w-full bg-slate-700 border border-slate-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  value={settings.prefixDigits}
                  onChange={(e) => setSettings({...settings, prefixDigits: parseInt(e.target.value)})}
                >
                  <option value={2}>01, 02...</option>
                  <option value={3}>001, 002...</option>
                  <option value={4}>0001, 0002...</option>
                </select>
              </div>
            </div>

            {aiTip && (
              <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-700 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-2 text-indigo-500/10">
                  <Sparkles size={40} />
                </div>
                <h4 className="text-xs font-bold text-indigo-400 uppercase mb-1">Expert Insight</h4>
                <p className="text-xs text-slate-400 italic leading-relaxed">"{aiTip}"</p>
              </div>
            )}

            <div className="space-y-2">
              <button 
                onClick={handleExport}
                disabled={playlist.length === 0 || isExporting}
                className={`w-full py-4 rounded-xl font-bold flex flex-col items-center justify-center gap-1 transition-all relative overflow-hidden ${
                  playlist.length === 0 
                    ? 'bg-slate-700 text-slate-500 cursor-not-allowed' 
                    : 'bg-gradient-to-r from-indigo-600 to-blue-600 hover:scale-[1.02] shadow-xl shadow-indigo-900/20 hover:shadow-indigo-900/40 text-white'
                }`}
              >
                {/* Progress Bar background overlay */}
                {isExporting && (
                  <div 
                    className="absolute inset-0 bg-white/20 transition-all duration-300" 
                    style={{ width: `${exportProgress}%` }}
                  />
                )}
                
                <div className="flex items-center gap-3 relative z-10">
                  {isExporting ? <RefreshCw className="animate-spin" size={20} /> : <Download size={20} />}
                  <span>{isExporting ? `Procesando: ${exportProgress}%` : 'Exportar USB Pack'}</span>
                </div>
              </button>
              <p className="text-[10px] text-center text-slate-500 uppercase tracking-widest">Descarga un archivo ZIP con tus archivos renombrados</p>
            </div>
          </div>
        </div>
      </div>

      {/* Persistent Player Bar */}
      {playlist.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-50 p-4 bg-slate-900/90 backdrop-blur-xl border-t border-white/10 shadow-2xl">
          <div className="max-w-6xl mx-auto flex flex-col gap-2">
            {/* Progress Slider */}
            <div className="flex items-center gap-3 px-2">
              <span className="text-[10px] font-mono text-slate-500 w-10 text-right">
                {audioRef.current ? Math.floor(audioRef.current.currentTime / 60) : 0}:{String(Math.floor(audioRef.current?.currentTime || 0) % 60).padStart(2, '0')}
              </span>
              <input 
                type="range" min="0" max="100" step="0.1"
                value={progress}
                onChange={handleProgressChange}
                className="flex-1 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-400"
              />
              <span className="text-[10px] font-mono text-slate-500 w-10">
                {audioRef.current && !isNaN(audioRef.current.duration) ? Math.floor(audioRef.current.duration / 60) : 0}:{String(Math.floor(audioRef.current?.duration || 0) % 60).padStart(2, '0')}
              </span>
            </div>

            <div className="flex items-center justify-between">
              {/* Current Track Info */}
              <div className="flex items-center gap-4 w-1/3">
                <div className={`w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0 border border-white/10 ${currentTrack?.type === 'ad' ? 'bg-amber-500/20' : 'bg-indigo-500/20'}`}>
                  {currentTrack?.type === 'ad' ? <Megaphone className="text-amber-500" size={24} /> : <Music className="text-indigo-500" size={24} />}
                </div>
                <div className="hidden md:block overflow-hidden">
                  <h4 className="text-sm font-bold text-white truncate">{currentTrack?.newName || 'Selecciona una pista'}</h4>
                  <p className="text-[10px] uppercase tracking-tighter text-slate-500">
                    {currentTrack?.type === 'ad' ? 'Reproduciendo Pauta' : 'Reproduciendo Música'}
                  </p>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-6 justify-center w-1/3">
                <button onClick={skipPrev} className="text-slate-400 hover:text-white transition-colors">
                  <SkipBack size={24} />
                </button>
                <button 
                  onClick={togglePlay}
                  className="w-12 h-12 bg-white text-slate-900 rounded-full flex items-center justify-center hover:scale-110 transition-transform shadow-lg"
                >
                  {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-1" />}
                </button>
                <button onClick={skipNext} className="text-slate-400 hover:text-white transition-colors">
                  <SkipForward size={24} />
                </button>
              </div>

              {/* Volume & Extras */}
              <div className="flex items-center gap-4 justify-end w-1/3">
                <div className="flex items-center gap-2 group">
                  <button onClick={() => setIsMuted(!isMuted)} className="text-slate-400 hover:text-white transition-colors">
                    {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
                  </button>
                  <input 
                    type="range" min="0" max="1" step="0.01"
                    value={volume}
                    onChange={(e) => setVolume(parseFloat(e.target.value))}
                    className="w-20 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-slate-400 group-hover:accent-indigo-500"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer background spacing */}
      <div className="h-20"></div>
    </div>
  );
};

export default App;
