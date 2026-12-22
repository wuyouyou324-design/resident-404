import { useState } from 'react';
import { ShieldCheck, DoorOpen, LogOut, ArrowLeft } from 'lucide-react';
import type { EndingId } from '../game/types';

interface ChoiceModalProps {
  hasAllKeyClues: boolean;
  onChoose: (endingId: EndingId) => void;
  onCancel: () => void;
}

export function ChoiceModal({ hasAllKeyClues, onChoose, onCancel }: ChoiceModalProps) {
  const [phoneFailed, setPhoneFailed] = useState(false);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6 overflow-y-auto doc-scroll"
      style={{ backgroundColor: 'rgba(8, 4, 4, 0.92)' }}
    >
      <div className="w-full max-w-xl dossier-crimson relative overflow-hidden">
        <span className="rivet absolute top-2.5 left-2.5 z-10" aria-hidden="true" />
        <span className="rivet absolute top-2.5 right-2.5 z-10" aria-hidden="true" />
        <span className="rivet absolute bottom-2.5 left-2.5 z-10" aria-hidden="true" />
        <span className="rivet absolute bottom-2.5 right-2.5 z-10" aria-hidden="true" />

        {!phoneFailed && (
          <div className="relative h-36 sm:h-44 overflow-hidden border-b border-[#c98474]/25">
            <img
              src="/ui/rotary_phone_card.png"
              alt="404號轉盤電話"
              onError={() => setPhoneFailed(true)}
              className="w-full h-full object-cover object-center"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(16,6,6,0.18) 0%, rgba(22,12,12,0.96) 100%)',
              }}
            />
            <div className="absolute bottom-3 left-6 right-6 flex items-center justify-between text-[11px] tracking-[0.24em]">
              <span className="font-mono-tech text-[#e3a294]">CHAPTER 5 · ROOM 404</span>
              <span className="px-2 py-0.5 bg-[#70221c]/90 text-[#f5dcd6] border border-[#cf7b6f]/50">
                02:17
              </span>
            </div>
          </div>
        )}

        <div className="p-6 sm:p-8">
          <p className="font-mono-tech text-[11px] tracking-[0.28em] text-[#bf8a7e] mb-2">
            最終抉擇 · 安和公寓
          </p>
          <h2 className="font-serif-tc text-2xl sm:text-3xl font-bold text-[#f3ece4] mb-3 tracking-wide">
            「請問，你願意留在這裡嗎？」
          </h2>
          <p className="font-serif-tc text-sm text-[#cec1b8] leading-[1.85] mb-6 pb-4 border-b border-white/10">
            那本寫著你名字的住戶名冊就攤在桌角。陰影裡的 404 號住戶沒有露出清楚的五官，只是安靜等待你的選擇。
          </p>

          <div className="space-y-3">
            {/* Ending B: Seal the floor (requires all key clues for full ritual) */}
            <button
              type="button"
              onClick={() => {
                if (hasAllKeyClues) onChoose('release');
              }}
              disabled={!hasAllKeyClues}
              className={`group w-full text-left px-5 py-4 border transition-colors flex items-start gap-3.5 ${
                hasAllKeyClues
                  ? 'bg-[#202621] hover:bg-[#2b342d] text-[#efe9dc] border-[#7c8e74]/60 hover:border-[#c8d8b8]/80 cursor-pointer'
                  : 'bg-[#1a1816] text-[#78726a] border-white/10 cursor-not-allowed'
              }`}
            >
              <ShieldCheck
                className={`w-4 h-4 mt-1 shrink-0 ${
                  hasAllKeyClues ? 'text-[#b8cca8]' : 'text-[#5b564f]'
                }`}
              />
              <div>
                <div className="font-serif-tc font-semibold text-sm sm:text-[15px] mb-0.5 tracking-wide">
                  結局 B：終結 — 試圖終止這場持續多年的異常
                </div>
                <div className={`text-xs ${hasAllKeyClues ? 'text-[#a9b3a0]' : 'text-[#6c655e]'}`}>
                  {hasAllKeyClues
                    ? '已找齊日記、老照片、舊錄音帶、普渡照片、水塔錄音帶、封存紀錄與無名名冊'
                    : '尚未收齊全部關鍵線索（日記、老照片、舊錄音帶、普渡照片、水塔錄音帶、封存紀錄、無名名冊）'}
                </div>
              </div>
            </button>

            {/* Ending C: Accept invitation (triggers NG+ Lin You-an on roster!) */}
            <button
              type="button"
              onClick={() => onChoose('assimilation')}
              className="group w-full text-left px-5 py-4 bg-[#291514] hover:bg-[#381d1c] text-[#f2ded9] border border-[#96423a]/60 hover:border-[#d47a6c]/80 transition-colors cursor-pointer flex items-start gap-3.5"
            >
              <DoorOpen className="w-4 h-4 mt-1 text-[#d98a7c] shrink-0" />
              <div>
                <div className="font-serif-tc font-semibold text-sm sm:text-[15px] mb-0.5 tracking-wide">
                  結局 C：新住戶 — 接受邀請，走進 404 號房
                </div>
                <div className="text-xs text-[#be938c]">
                  成為下一個住戶，重新開始這場循環
                </div>
              </div>
            </button>

            {/* Ending A: Leave immediately */}
            <button
              type="button"
              onClick={() => onChoose('escape')}
              className="group w-full text-left px-5 py-3.5 bg-[#1a1d1c] hover:bg-[#242927] text-[#dcd5c6] border border-[#c8b890]/25 hover:border-[#c8b890]/50 transition-colors cursor-pointer flex items-start gap-3.5"
            >
              <LogOut className="w-4 h-4 mt-1 text-[#c9b484] shrink-0" />
              <div>
                <div className="font-serif-tc font-semibold text-sm mb-0.5 tracking-wide">
                  結局 A：離開 — 放棄調查，直接離開公寓
                </div>
                <div className="text-xs text-[#9c9689]">
                  假裝什麼也沒看見，搬去新的住處
                </div>
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 text-xs text-[#a69d94] hover:text-[#e6ded3] transition-colors cursor-pointer tracking-wider"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>先退開並繼續收集遺漏線索</span>
          </button>
        </div>
      </div>
    </div>
  );
}
