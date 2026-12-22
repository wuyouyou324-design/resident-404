import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { TOTAL_DOC_COUNT } from '../game/storyData';
import type { EndingInfo } from '../game/types';

interface EndingOverlayProps {
  ending: EndingInfo;
  docsCount: number;
  timeSeconds: number;
  onRestart: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function EndingOverlay({ ending, docsCount, timeSeconds, onRestart }: EndingOverlayProps) {
  const [plateFailed, setPlateFailed] = useState(false);
  const [sealFailed, setSealFailed] = useState(false);
  const isCrimson = ending.id === 'assimilation';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-5 sm:p-8 overflow-y-auto doc-scroll"
      style={{
        background: isCrimson
          ? 'radial-gradient(ellipse at center, #1c0c0b 0%, #090404 100%)'
          : 'radial-gradient(ellipse at center, #131c18 0%, #070a09 100%)',
      }}
    >
      <div className="pointer-events-none fixed inset-0 film-scanlines" aria-hidden="true" />
      <div
        className="pointer-events-none fixed inset-4 sm:inset-6 border border-[#c8b890]/18"
        aria-hidden="true"
      >
        <span className="absolute -top-px -left-px w-6 h-6 border-t-2 border-l-2 border-[#d8be84]/55" />
        <span className="absolute -top-px -right-px w-6 h-6 border-t-2 border-r-2 border-[#d8be84]/55" />
        <span className="absolute -bottom-px -left-px w-6 h-6 border-b-2 border-l-2 border-[#d8be84]/55" />
        <span className="absolute -bottom-px -right-px w-6 h-6 border-b-2 border-r-2 border-[#d8be84]/55" />
      </div>

      <div
        className={`relative w-full max-w-2xl p-6 sm:p-10 ${
          isCrimson ? 'dossier-crimson' : 'plaque-surface'
        }`}
      >
        <span className="rivet absolute top-2.5 left-2.5" aria-hidden="true" />
        <span className="rivet absolute top-2.5 right-2.5" aria-hidden="true" />
        <span className="rivet absolute bottom-2.5 left-2.5" aria-hidden="true" />
        <span className="rivet absolute bottom-2.5 right-2.5" aria-hidden="true" />

        {/* Top header with Blender 404 doorplate & vermilion seal */}
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2.5 text-xs tracking-[0.26em] text-[#bfa978] mb-2">
              <span className="font-mono-tech">{ending.code}</span>
              <span aria-hidden="true">·</span>
              <span>結案紀錄</span>
            </div>
            {!plateFailed && (
              <img
                src="/ui/doorplate_404_hero.png"
                alt="404號舊式鐵牌"
                onError={() => setPlateFailed(true)}
                className="w-28 sm:w-32 h-auto object-contain mb-2 select-none"
                style={{ filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.6))' }}
              />
            )}
          </div>

          {!sealFailed && (
            <img
              src="/ui/seal_crest_404.png"
              alt="404 結案印記"
              onError={() => setSealFailed(true)}
              className="w-16 h-16 sm:w-20 sm:h-20 object-contain shrink-0 select-none"
              style={{ filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.65))' }}
            />
          )}
        </div>

        <h1 className="font-serif-tc text-3xl sm:text-4xl font-bold text-[#f3eee1] tracking-wider mb-2">
          {ending.title}
        </h1>
        <p className="text-sm text-[#c7bfb0] mb-6 pb-4 border-b border-white/10 tracking-wide">
          {ending.subtitle}
        </p>

        {ending.doorplateReveal && (
          <div className="mb-6 flex items-center gap-4 p-4 bg-[#1c2f27]/85 border border-[#c8b890]/40">
            <div className="px-4 py-1.5 bg-[#1b3f31] border-2 border-[#e0d3b2] font-mono-tech text-xl font-bold tracking-[0.28em] text-[#f4ede0]">
              {ending.doorplateReveal}
            </div>
            <span className="font-serif-tc text-xs sm:text-sm text-[#dfd4b8] tracking-wide">
              新住處的鐵門上方，靜靜掛著這塊門牌。
            </span>
          </div>
        )}

        <div className="space-y-4 font-serif-tc text-sm sm:text-[15px] leading-[1.95] text-[#dcd6c6] mb-6">
          {ending.paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>

        <p className="text-xs italic text-[#a8a496] mb-7 pt-3.5 border-t border-[#c8a968]/25 leading-relaxed">
          {ending.epilogue}
        </p>

        {/* Tabular archival summary strip & replay action */}
        <div className="pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="grid grid-cols-3 gap-4 sm:gap-6 text-xs">
            <div>
              <div className="text-[10px] tracking-[0.2em] text-[#9c9684] mb-0.5">結局編號</div>
              <div className="font-mono-tech tabular-nums text-[#ebd7a4]">{ending.code}</div>
            </div>
            <div>
              <div className="text-[10px] tracking-[0.2em] text-[#9c9684] mb-0.5">收集文件</div>
              <div className="font-mono-tech tabular-nums text-[#f0e8d4]">
                {docsCount}/{TOTAL_DOC_COUNT}
              </div>
            </div>
            <div>
              <div className="text-[10px] tracking-[0.2em] text-[#9c9684] mb-0.5">探索耗時</div>
              <div className="font-mono-tech tabular-nums text-[#f0e8d4]">{formatTime(timeSeconds)}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onRestart}
            className="flex items-center justify-center gap-2 px-6 py-3 text-xs font-semibold tracking-[0.2em] text-[#111513] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{
              background: 'linear-gradient(180deg, #eadab4 0%, #cfb882 100%)',
              border: '1px solid #f4e8ca',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>再次遊玩</span>
          </button>
        </div>
      </div>
    </div>
  );
}
