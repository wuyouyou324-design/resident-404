import { useState } from 'react';
import { Volume2, VolumeX, Headphones, ArrowRight } from 'lucide-react';

interface TitleOverlayProps {
  muted: boolean;
  onToggleMute: () => void;
  onStart: () => void;
}

const KEY_HINTS = [
  { key: 'WASD', label: '移動' },
  { key: 'SHIFT', label: '奔跑' },
  { key: 'E', label: '互動' },
  { key: 'F', label: '手電筒' },
  { key: 'J', label: '文件' },
  { key: 'ESC', label: '暫停' },
];

export function TitleOverlay({ muted, onToggleMute, onStart }: TitleOverlayProps) {
  const [plateFailed, setPlateFailed] = useState(false);
  const [phoneFailed, setPhoneFailed] = useState(false);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 md:p-12 overflow-y-auto doc-scroll"
      style={{
        background:
          'radial-gradient(ellipse at 64% 40%, rgba(12, 18, 16, 0.14) 0%, rgba(6, 9, 8, 0.72) 68%, rgba(4, 6, 5, 0.94) 100%)',
      }}
    >
      {/* Subtle film scanlines & registration frame */}
      <div className="pointer-events-none fixed inset-0 film-scanlines" aria-hidden="true" />
      <div
        className="pointer-events-none fixed inset-3 sm:inset-5 border border-[#c8b890]/18"
        aria-hidden="true"
      >
        <span className="absolute -top-px -left-px w-6 h-6 border-t-2 border-l-2 border-[#d8be84]/65" />
        <span className="absolute -top-px -right-px w-6 h-6 border-t-2 border-r-2 border-[#d8be84]/65" />
        <span className="absolute -bottom-px -left-px w-6 h-6 border-b-2 border-l-2 border-[#d8be84]/65" />
        <span className="absolute -bottom-px -right-px w-6 h-6 border-b-2 border-r-2 border-[#d8be84]/65" />
      </div>

      {/* Top archival header bar */}
      <header className="relative z-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 plaque-surface px-3.5 py-2 relative">
          <span className="rivet shrink-0" aria-hidden="true" />
          <div className="flex items-center gap-2.5 text-[11px] sm:text-xs tracking-[0.2em] text-[#cfc7b2]">
            <span className="font-serif-tc font-semibold text-[#f0e6cc]">安和公寓</span>
            <span className="text-[#8f7e58]" aria-hidden="true">|</span>
            <span className="font-mono-tech text-[#b8ae93]">1983 · 1998</span>
            <span className="hidden sm:inline text-[#8f7e58]" aria-hidden="true">|</span>
            <span className="hidden sm:inline text-[#b5b0a2]">心理恐怖</span>
          </div>
          <span className="rivet shrink-0" aria-hidden="true" />
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          className="plaque-surface flex items-center gap-2 px-3.5 py-2 text-xs tracking-widest text-[#ded6c0] hover:text-white hover:border-[#e2c98e]/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          aria-label={muted ? '開啟聲音' : '靜音'}
        >
          {muted ? (
            <VolumeX className="w-4 h-4 text-[#c97e6e]" />
          ) : (
            <Volume2 className="w-4 h-4 text-[#dfc486]" />
          )}
          <span>{muted ? '靜音中' : '音效開啟'}</span>
        </button>
      </header>

      {/* Main layout: lower-left hero lockup + compact right-side case-file card on desktop */}
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-2 pt-6">
        <div className="max-w-xl">
          {/* Real Blender 4.2 Cycles rendered enameled doorplate */}
          <div className="mb-3 sm:mb-4">
            {!plateFailed ? (
              <div className="inline-block relative">
                <img
                  src="/ui/doorplate_404_hero.png"
                  alt="404號舊式鐵牌"
                  onError={() => setPlateFailed(true)}
                  className="w-48 sm:w-64 md:w-72 h-auto object-contain select-none"
                  style={{ filter: 'drop-shadow(0 16px 26px rgba(0, 0, 0, 0.72))' }}
                />
              </div>
            ) : (
              <div className="inline-flex items-center gap-3 px-6 py-2.5 bg-[#234a3f] border-2 border-[#d9c89f] shadow-xl">
                <span className="font-mono-tech text-2xl font-medium tracking-[0.28em] text-[#efe6d0]">
                  404
                </span>
              </div>
            )}
          </div>

          <p className="font-mono-tech text-[11px] tracking-[0.34em] text-[#c7b07b] mb-2">
            RESIDENT 404 · 安和公寓檔案
          </p>
          <h1
            className="font-serif-tc font-bold text-[#f3eee1] tracking-[0.08em] leading-[1.1] mb-4"
            style={{
              fontSize: 'clamp(2.4rem, 5.2vw, 4.2rem)',
              textShadow: '0 6px 28px rgba(0, 0, 0, 0.78)',
            }}
          >
            404號住戶
          </h1>

          <p className="font-serif-tc text-sm sm:text-[15px] text-[#d2cbb8] leading-[1.85] mb-6 max-w-lg pl-4 border-l-2 border-[#c8a968]/55">
            外婆林秀琴過世後，林佑安回到老舊的安和公寓收拾遺物。入住第一晚凌晨 2:17，走廊燈光忽然閃爍，門外傳來陌生的敲門聲：「請問這裡是 404 號嗎？」
          </p>

          <div className="flex flex-wrap items-center gap-4 sm:gap-5">
            <button
              type="button"
              onClick={onStart}
              className="group relative flex items-center gap-3 px-8 py-3.5 text-sm font-semibold tracking-[0.22em] text-[#111513] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e6cfa0]"
              style={{
                background:
                  'linear-gradient(180deg, #eadab4 0%, #cfb882 100%)',
                border: '1px solid #f4e8ca',
                boxShadow:
                  '0 10px 28px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 252, 240, 0.65)',
              }}
            >
              <span>開始遊戲</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>

            <div className="flex items-center gap-2 text-xs text-[#b5ae9a] tracking-wider">
              <Headphones className="w-3.5 h-3.5 text-[#cfb376]" />
              <span>建議配戴耳機以獲得完整空間音效</span>
            </div>
          </div>

          {/* Crisp brass-trimmed keycap legend strip */}
          <div className="mt-7 pt-4 border-t border-[#c8b890]/20 flex flex-wrap items-center gap-x-4 gap-y-2.5 text-[11px] text-[#bbb4a0]">
            {KEY_HINTS.map((item) => (
              <span key={item.key} className="inline-flex items-center gap-1.5">
                <span className="keycap">{item.key}</span>
                <span>{item.label}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Right-side compact case dossier card with Blender rotary phone render */}
        <aside className="hidden md:block w-80 shrink-0 plaque-surface relative overflow-hidden">
          <span className="rivet absolute top-2.5 left-2.5" aria-hidden="true" />
          <span className="rivet absolute top-2.5 right-2.5" aria-hidden="true" />
          <span className="rivet absolute bottom-2.5 left-2.5" aria-hidden="true" />
          <span className="rivet absolute bottom-2.5 right-2.5" aria-hidden="true" />

          {!phoneFailed && (
            <div className="relative h-36 overflow-hidden border-b border-[#c4b082]/25">
              <img
                src="/ui/rotary_phone_card.png"
                alt="老式轉盤電話證物"
                onError={() => setPhoneFailed(true)}
                className="w-full h-full object-cover object-center"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(8,10,9,0.12) 0%, rgba(10,13,12,0.86) 100%)',
                }}
              />
              <div className="absolute bottom-2.5 left-4 right-4 flex items-center justify-between text-[10px] tracking-[0.2em]">
                <span className="font-mono-tech text-[#e2c990]">1998.11.04 · 02:17</span>
                <span className="px-1.5 py-0.5 bg-[#7a2a24]/88 text-[#f4dfd8] border border-[#c97468]/45">
                  未結案
                </span>
              </div>
            </div>
          )}

          <div className="p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="text-[#9e9888] tracking-widest">公寓名稱</span>
              <span className="text-[#e6dec9]">安和公寓・建於 1983</span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="text-[#9e9888] tracking-widest">章節結構</span>
              <span className="font-mono-tech text-[#e2c990]">5 CHAPTERS</span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="text-[#9e9888] tracking-widest">關鍵線索</span>
              <span className="font-mono-tech text-[#e6dec9]">08 ARCHIVES</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#9e9888] tracking-widest">多重結局</span>
              <span className="text-[#d9c8a2]">結局 A / B / C</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
