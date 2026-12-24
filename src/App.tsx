import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ChevronUp, Download, Flower2, Music, Palette, RotateCcw, Upload, VolumeX, X } from 'lucide-react';
import { GiftDef, GiftKey, PALETTES, ScenePalette } from './scene/data';
import { ChristmasTreeEngine } from './scene/engine';

interface TrackItem {
  id: string;
  name: string;
  url: string;
}

const BUILTIN_TRACKS: TrackItem[] = [
  {
    id: 'last-christmas',
    name: 'Last Christmas — Wham!',
    url: '/assets/aistudio/Wham__-_Last_Christmas_ae876ae3.mp3'
  },
  {
    id: 'jingle-bell-rock',
    name: 'Jingle Bell Rock — Bobby Helms',
    url: '/assets/aistudio/Bobby_Helms_-_Jingle_Bell_Rock_79614e45.mp3'
  },
  {
    id: 'all-i-want',
    name: 'All I Want for Christmas Is You — Mariah Carey',
    url: '/assets/aistudio/Mariah_Carey__-_All_I_Want_For_Christmas_Is_You_dcac4b2c.mp3'
  }
];

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ChristmasTreeEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const customAudioUrlRef = useRef<string | null>(null);
  const musicMenuRef = useRef<HTMLDivElement | null>(null);

  const [zoomPct, setZoomPct] = useState(100);
  const [palette, setPalette] = useState<ScenePalette>(PALETTES[0]);
  const [musicOn, setMusicOn] = useState(false);
  const [musicMenuOpen, setMusicMenuOpen] = useState(false);
  const [selectedTrackId, setSelectedTrackId] = useState<string>(BUILTIN_TRACKS[0].id);
  const [customTrackName, setCustomTrackName] = useState<string | null>(null);
  const [activeGift, setActiveGift] = useState<GiftDef | null>(null);
  const [discoveredKeys, setDiscoveredKeys] = useState<GiftKey[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2400);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new ChristmasTreeEngine(canvas, {
      onOpenGift: (gift) => {
        setActiveGift(gift);
        setDiscoveredKeys((prev) => (prev.includes(gift.key) ? prev : [...prev, gift.key]));
      },
      onZoomChange: (pct) => {
        setZoomPct(pct);
      },
      onPaletteChange: (nextPal) => {
        setPalette(nextPal);
      },
      onToast: showToast
    });

    engineRef.current = engine;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveGift(null);
        setMusicMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (customAudioUrlRef.current) {
        URL.revokeObjectURL(customAudioUrlRef.current);
        customAudioUrlRef.current = null;
      }
      engine.dispose();
      engineRef.current = null;
    };
  }, [showToast]);

  useEffect(() => {
    if (!musicMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (musicMenuRef.current && !musicMenuRef.current.contains(e.target as Node)) {
        setMusicMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [musicMenuOpen]);

  const playAudioElement = useCallback(async (src: string, label: string) => {
    const audio = audioRef.current;
    if (!audio) return false;
    engineRef.current?.setMusic(false);
    if (audio.getAttribute('src') !== src) {
      audio.src = src;
      audio.load();
    }
    try {
      await audio.play();
      setMusicOn(true);
      showToast(`Đang phát: ${label}`);
      return true;
    } catch {
      setMusicOn(false);
      showToast('Chạm lại nút Nhạc để phát âm thanh');
      return false;
    }
  }, [showToast]);

  const activeBuiltinTrack = BUILTIN_TRACKS.find((t) => t.id === selectedTrackId);

  const activeTrackLabel =
    selectedTrackId === 'custom' && customTrackName
      ? customTrackName
      : selectedTrackId === 'musicbox'
        ? 'Hộp nhạc Giáng sinh'
        : (activeBuiltinTrack?.name ?? BUILTIN_TRACKS[0].name);

  const handleTogglePlayback = async () => {
    if (selectedTrackId === 'musicbox') {
      audioRef.current?.pause();
      const next = !musicOn;
      setMusicOn(next);
      engineRef.current?.setMusic(next);
      showToast(next ? 'Đang phát: Hộp nhạc Giáng sinh' : 'Đã tắt nhạc nền');
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;

    if (musicOn && !audio.paused) {
      audio.pause();
      setMusicOn(false);
      showToast('Đã tắt nhạc nền');
      return;
    }

    const src =
      selectedTrackId === 'custom' && customAudioUrlRef.current
        ? customAudioUrlRef.current
        : (activeBuiltinTrack?.url ?? BUILTIN_TRACKS[0].url);
    await playAudioElement(src, activeTrackLabel);
  };

  const handleSelectBuiltinTrack = async (track: TrackItem) => {
    setSelectedTrackId(track.id);
    setMusicMenuOpen(false);
    await playAudioElement(track.url, track.name);
  };

  const handleSelectMusicBox = () => {
    audioRef.current?.pause();
    setSelectedTrackId('musicbox');
    setMusicOn(true);
    engineRef.current?.setMusic(true);
    setMusicMenuOpen(false);
    showToast('Đang phát: Hộp nhạc Giáng sinh');
  };

  const handleSelectAudioFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (customAudioUrlRef.current) {
      URL.revokeObjectURL(customAudioUrlRef.current);
    }

    const nextUrl = URL.createObjectURL(file);
    customAudioUrlRef.current = nextUrl;

    const cleanName = file.name.replace(/\.[^/.]+$/, '') || file.name;
    setCustomTrackName(cleanName);
    setSelectedTrackId('custom');
    setMusicMenuOpen(false);

    await playAudioElement(nextUrl, cleanName);
  };

  const handleGiftAction = () => {
    const action = activeGift?.template.action;
    if (!action) return;
    setActiveGift(null);
    if (action.type === 'fireworks') {
      engineRef.current?.launchFireworks();
      showToast('Chúc mừng Giáng sinh, Như!');
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#04080e]">
      <audio ref={audioRef} src={BUILTIN_TRACKS[0].url} loop preload="auto" playsInline />
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={handleSelectAudioFile}
      />

      <canvas
        ref={canvasRef}
        className="fixed inset-0 block w-full h-full cursor-grab"
        aria-label="Cây thông Noel 3D tạo từ hàng nghìn nét chữ Như, có thể xoay, phóng to và mở các hộp quà dưới gốc"
      />

      {/* Minimal Top Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-center justify-between px-4 py-4 sm:px-6 sm:py-5">
        <div
          className="font-serif-editorial text-2xl sm:text-[26px] italic font-semibold tracking-wide text-[#f4f7fb]/92 whitespace-nowrap shrink-0"
          style={{ textShadow: '0 2px 14px rgba(0, 0, 0, 0.72)' }}
        >
          Quỳnh Như
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <div
            className="glass-surface inline-flex items-center gap-0.5 rounded-full p-1"
            title="Phóng to / Thu nhỏ (cuộn chuột hoặc chụm ngón)"
          >
            <button
              type="button"
              onClick={() => engineRef.current?.zoomOut()}
              aria-label="Thu nhỏ"
              className="flex h-7 w-7 items-center justify-center rounded-full text-base leading-none text-[#f1f4f8]/88 transition-colors hover:bg-white/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 cursor-pointer"
            >
              &minus;
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.resetView()}
              title="Nhấn để về góc nhìn 100%"
              className="min-w-[42px] px-1 text-center text-[11px] font-normal tabular-nums text-[#e6edf6]/82 transition-colors hover:text-white focus-visible:outline-none cursor-pointer"
            >
              {zoomPct}%
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.zoomIn()}
              aria-label="Phóng to"
              className="flex h-7 w-7 items-center justify-center rounded-full text-base leading-none text-[#f1f4f8]/88 transition-colors hover:bg-white/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 cursor-pointer"
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={() => engineRef.current?.cyclePalette()}
            title="Đổi tông màu"
            className="glass-surface inline-flex h-9 items-center gap-2 rounded-full px-3 text-[11.5px] font-normal tracking-wide text-[#eef3fa]/88 transition-colors hover:border-white/30 hover:bg-[#101a28]/78 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ background: palette.swatch }}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">{palette.name}</span>
          </button>
        </div>
      </header>

      {/* Whisper-minimal Bottom Toolbar (no Letter button, no caption or hint lines) */}
      <nav
        aria-label="Điều khiển cảnh"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-10 flex justify-center px-3 sm:bottom-5"
      >
        <div
          className="glass-surface pointer-events-auto inline-flex items-center gap-0.5 rounded-full p-1.5 shadow-[0_14px_38px_rgba(0,0,0,0.48)] sm:gap-1"
          role="toolbar"
        >
          <button
            type="button"
            onClick={() => engineRef.current?.cyclePalette()}
            title="Đổi tông màu"
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[11.5px] font-normal text-[#ecf2f9]/88 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 whitespace-nowrap shrink-0 cursor-pointer sm:px-3.5"
          >
            <Palette className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
            <span className="hidden sm:inline">Tông màu</span>
            <span className="sm:hidden">Màu</span>
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.triggerPetals()}
            title="Thả cánh hoa cẩm tú cầu"
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[11.5px] font-normal text-[#ecf2f9]/88 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 whitespace-nowrap shrink-0 cursor-pointer sm:px-3.5"
          >
            <Flower2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
            <span>Hoa</span>
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.replay()}
            title="Dựng lại cây thông"
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[11.5px] font-normal text-[#ecf2f9]/88 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 whitespace-nowrap shrink-0 cursor-pointer sm:px-3.5"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
            <span className="hidden sm:inline">Tạo lại</span>
            <span className="sm:hidden">Lại</span>
          </button>

          <div ref={musicMenuRef} className="relative inline-flex items-center">
            {musicMenuOpen && (
              <div
                role="menu"
                aria-label="Chọn nhạc nền"
                className="glass-surface absolute bottom-[calc(100%+14px)] right-[-48px] z-30 w-[min(86vw,288px)] rounded-2xl p-2 shadow-[0_18px_48px_rgba(0,0,0,0.62)] sm:bottom-[calc(100%+12px)] sm:left-1/2 sm:right-auto sm:w-[288px] sm:-translate-x-1/2"
              >
                {BUILTIN_TRACKS.map((track, idx) => {
                  const isActive = selectedTrackId === track.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      role="menuitem"
                      onClick={() => handleSelectBuiltinTrack(track)}
                      title={track.name}
                      className={`${idx > 0 ? 'mt-0.5 ' : ''}flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 cursor-pointer ${
                        isActive
                          ? 'bg-white/12 font-medium text-[#fff4de]'
                          : 'font-normal text-[#e9f0f8]/88 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      <Music
                        className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-[#ebd09c]' : 'opacity-75'}`}
                        strokeWidth={1.7}
                      />
                      <span className="truncate">{track.name}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleSelectMusicBox}
                  className={`mt-0.5 flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 cursor-pointer ${
                    selectedTrackId === 'musicbox'
                      ? 'bg-white/12 font-medium text-[#fff4de]'
                      : 'font-normal text-[#e9f0f8]/88 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Music
                    className={`h-3.5 w-3.5 shrink-0 ${selectedTrackId === 'musicbox' ? 'text-[#ebd09c]' : 'opacity-75'}`}
                    strokeWidth={1.7}
                  />
                  <span className="truncate">Hộp nhạc Giáng sinh</span>
                </button>

                {customTrackName && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={async () => {
                      if (!customAudioUrlRef.current) return;
                      setSelectedTrackId('custom');
                      setMusicMenuOpen(false);
                      await playAudioElement(customAudioUrlRef.current, customTrackName);
                    }}
                    title={customTrackName}
                    className={`mt-0.5 flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 cursor-pointer ${
                      selectedTrackId === 'custom'
                        ? 'bg-white/12 font-medium text-[#fff4de]'
                        : 'font-normal text-[#e9f0f8]/88 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Music
                      className={`h-3.5 w-3.5 shrink-0 ${selectedTrackId === 'custom' ? 'text-[#ebd09c]' : 'opacity-75'}`}
                      strokeWidth={1.7}
                    />
                    <span className="truncate">{customTrackName}</span>
                  </button>
                )}

                <div className="my-1.5 border-t border-white/10" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[12px] font-normal text-[#d8e2ef]/88 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5 shrink-0 opacity-80" strokeWidth={1.7} />
                  <span className="truncate">Chọn file nhạc khác</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleTogglePlayback}
              title={musicOn ? `Tạm dừng: ${activeTrackLabel}` : `Phát: ${activeTrackLabel}`}
              aria-pressed={musicOn}
              className={`inline-flex h-9 items-center gap-1.5 rounded-l-full pl-3 pr-2 text-[11.5px] font-normal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 whitespace-nowrap shrink-0 cursor-pointer sm:pl-3.5 ${
                musicOn
                  ? 'bg-white/16 text-white'
                  : 'text-[#ecf2f9]/88 hover:bg-white/10 hover:text-white'
              }`}
            >
              {musicOn ? (
                <Music className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
              ) : (
                <VolumeX className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
              )}
              <span>Nhạc</span>
            </button>

            <button
              type="button"
              onClick={() => setMusicMenuOpen((open) => !open)}
              title="Chọn bài nhạc"
              aria-label="Chọn bài nhạc"
              aria-expanded={musicMenuOpen}
              aria-haspopup="menu"
              className={`inline-flex h-9 w-6 items-center justify-center rounded-r-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 shrink-0 cursor-pointer ${
                musicOn || musicMenuOpen
                  ? 'bg-white/16 text-white hover:bg-white/22'
                  : 'text-[#ecf2f9]/78 hover:bg-white/10 hover:text-white'
              }`}
            >
              <ChevronUp
                className={`h-3.5 w-3.5 transition-transform duration-200 ${musicMenuOpen ? 'rotate-180' : ''}`}
                strokeWidth={1.8}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => engineRef.current?.saveSnapshot()}
            title="Lưu ảnh PNG"
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[11.5px] font-normal text-[#ecf2f9]/88 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 whitespace-nowrap shrink-0 cursor-pointer sm:px-3.5"
          >
            <Download className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
            <span className="hidden sm:inline">Lưu ảnh</span>
            <span className="sm:hidden">Lưu</span>
          </button>
        </div>
      </nav>

      {/* Subtle Toast */}
      <div
        role="status"
        aria-live="polite"
        className={`glass-surface pointer-events-none fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-normal tracking-wide text-[#eef3fa] whitespace-nowrap transition-all duration-300 ${
          toast ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
        }`}
      >
        {toast ?? ''}
      </div>

      {/* Gift Surprise Modal (clean unboxed typography, safe React JSX) */}
      <div
        className={`fixed inset-0 z-40 flex items-center justify-center bg-[#03060c]/74 p-5 backdrop-blur-md transition-all duration-300 ${
          activeGift ? 'pointer-events-auto visible opacity-100' : 'pointer-events-none invisible opacity-0'
        }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="gift-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) setActiveGift(null);
        }}
      >
        {activeGift && (
          <div
            className="modal-scroll relative w-full max-w-[440px] max-h-[86vh] overflow-y-auto rounded-[20px] border border-white/14 p-7 sm:p-8 shadow-[0_32px_80px_rgba(0,0,0,0.72)] transition-transform duration-300 select-text"
            style={{
              background: 'linear-gradient(168deg, rgba(16, 23, 34, 0.97) 0%, rgba(9, 13, 21, 0.98) 100%)'
            }}
          >
            <button
              type="button"
              onClick={() => setActiveGift(null)}
              aria-label="Đóng hộp quà"
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-white/5 text-[#e6edf6]/80 transition-colors hover:bg-white/14 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={1.7} />
            </button>

            <div className="mb-3 flex flex-wrap items-center gap-x-2 text-[11px] font-normal tracking-wide text-[#dec493]/85">
              <span>{activeGift.template.eyebrow}</span>
              <span aria-hidden="true" className="text-white/30">
                ·
              </span>
              <span className="tabular-nums text-[#cfd8e6]/60">
                Đã mở {discoveredKeys.length}/3 bất ngờ
              </span>
            </div>

            <h2
              id="gift-modal-title"
              className="font-serif-editorial mb-4 text-[2rem] italic font-semibold leading-[1.15] text-[#f5f7fa]"
              style={{ textWrap: 'balance' }}
            >
              {activeGift.template.title}
            </h2>

            <div className="space-y-3 text-[14.5px] font-light leading-[1.75] text-[#e5ebf4]/88">
              {activeGift.template.paragraphs.map((para, idx) => {
                const highlight = activeGift.template.highlight;
                if (highlight && para.includes(highlight)) {
                  const parts = para.split(highlight);
                  return (
                    <p key={idx}>
                      {parts[0]}
                      <strong className="font-medium text-[#f5dfb8]">{highlight}</strong>
                      {parts.slice(1).join(highlight)}
                    </p>
                  );
                }
                return <p key={idx}>{para}</p>;
              })}
            </div>

            {activeGift.template.ticket && (
              <div className="mt-5 rounded-xl border border-dashed border-[#e5c687]/42 bg-white/[0.035] px-4 py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-normal tracking-wide text-[#f0dec0]/85">
                    {activeGift.template.ticket.label}
                  </span>
                  <strong className="font-mono text-sm font-medium tracking-wider text-[#f7e7c8] tabular-nums">
                    {activeGift.template.ticket.code}
                  </strong>
                </div>
                <p className="mt-1.5 text-[11.5px] font-light text-[#d2dce8]/58">
                  {activeGift.template.ticket.note}
                </p>
              </div>
            )}

            {activeGift.template.action && (
              <div className="mt-6">
                <button
                  type="button"
                  onClick={handleGiftAction}
                  className="inline-flex h-10 items-center justify-center rounded-full border border-[#e5c687]/48 bg-[#e5c687]/14 px-5 text-[12.5px] font-medium text-[#fff5e2] transition-colors hover:bg-[#e5c687]/24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 cursor-pointer whitespace-nowrap"
                >
                  {activeGift.template.action.label}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
