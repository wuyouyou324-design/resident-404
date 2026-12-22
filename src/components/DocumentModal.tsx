import { useState } from 'react';
import { X, FolderOpen, FileText, Volume2, Square } from 'lucide-react';
import { STORY_DOCUMENTS, TOTAL_DOC_COUNT } from '../game/storyData';
import type { StoryDocument } from '../game/types';

interface DocumentModalProps {
  activeDoc: StoryDocument | null;
  collectedIds: string[];
  onSelect: (id: string) => void;
  onPlayTape?: (id: string) => void;
  onStopTape?: () => void;
  onClose: () => void;
}

const DOC_ORDER = Object.keys(STORY_DOCUMENTS);

const CATEGORY_LABELS: Record<NonNullable<StoryDocument['category']>, string> = {
  doc: '紀錄',
  photo: '舊照片',
  tape: '錄音帶',
  roster: '住戶名冊',
  talisman: '鎮宅符令',
  ritual: '民俗線索',
};

export function DocumentModal({
  activeDoc,
  collectedIds,
  onSelect,
  onPlayTape,
  onStopTape,
  onClose,
}: DocumentModalProps) {
  const [sealFailed, setSealFailed] = useState(false);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(5, 8, 7, 0.88)' }}
    >
      <div
        className="w-full max-w-4xl max-h-[86vh] flex flex-col md:flex-row overflow-hidden relative plaque-surface"
        style={{ borderColor: 'rgba(204, 184, 138, 0.36)' }}
      >
        {/* Brass binder corner rivets */}
        <span className="rivet absolute top-2 left-2 z-20" aria-hidden="true" />
        <span className="rivet absolute bottom-2 left-2 z-20" aria-hidden="true" />

        {/* Left dark-leather/cardboard investigation folder sidebar */}
        <aside
          className="w-full md:w-64 shrink-0 p-5 border-b md:border-b-0 md:border-r border-[#c8b890]/20 flex flex-col gap-2 max-h-44 md:max-h-none overflow-y-auto doc-scroll"
          style={{
            background:
              'linear-gradient(180deg, rgba(18, 22, 20, 0.98) 0%, rgba(12, 15, 13, 0.98) 100%)',
          }}
        >
          <div className="flex items-center justify-between pb-3 mb-2 border-b border-white/10">
            <div className="flex items-center gap-2 text-xs tracking-[0.2em] text-[#e2d4b0]">
              <FolderOpen className="w-4 h-4 text-[#d6b672]" />
              <span>機密檔案夾</span>
            </div>
            <span className="font-mono-tech text-[11px] text-[#a7a18e]">
              {collectedIds.length}/{TOTAL_DOC_COUNT}
            </span>
          </div>

          <div className="space-y-1.5">
            {DOC_ORDER.map((id, idx) => {
              const d = STORY_DOCUMENTS[id];
              const collected = collectedIds.includes(id);
              const isSelected = activeDoc?.id === id;
              const slotNum = String(idx + 1).padStart(2, '0');

              if (!collected) {
                return (
                  <div
                    key={id}
                    className="flex items-center gap-2.5 px-3 py-2 text-xs text-[#5d5b52] border border-dashed border-white/10"
                  >
                    <span className="font-mono-tech text-[10px]">{slotNum}</span>
                    <span className="tracking-widest">尚未發現</span>
                  </div>
                );
              }

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelect(id)}
                  className={`w-full text-left flex items-center gap-2.5 px-3 py-2.5 text-xs border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#2a302b] text-[#f4ecda] border-[#d2b574]/55'
                      : 'text-[#b5b0a0] border-transparent hover:text-[#efe6d0] hover:bg-white/5'
                  }`}
                >
                  <span
                    className={`font-mono-tech text-[10px] shrink-0 ${
                      isSelected ? 'text-[#e8cb88]' : 'text-[#847f70]'
                    }`}
                  >
                    {slotNum}
                  </span>
                  <FileText className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  <span className="truncate">{d.title}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right aged cream ruled dossier paper */}
        <div className="flex-1 p-6 sm:p-8 md:p-10 overflow-y-auto doc-scroll relative paper-ruled text-[#241f18]">
          {/* Faint top binder clip accent */}
          <div
            className="hidden sm:block absolute top-0 left-10 w-14 h-2.5 bg-[#4a4337] border-x border-b border-[#2c271f] shadow-sm"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 sm:top-5 sm:right-5 p-2 text-[#4b4234] hover:text-[#15120d] transition-colors cursor-pointer"
            aria-label="關閉文件"
          >
            <X className="w-5 h-5" />
          </button>

          {activeDoc ? (
            <div className="relative">
              {/* Top classification & date row */}
              <div className="flex flex-wrap items-center gap-2.5 text-xs tracking-[0.16em] text-[#615643] mb-3 pr-8">
                {activeDoc.category && (
                  <span className="px-2 py-0.5 border border-[#6c5c42]/50 bg-[#2a241b] text-[#ede3cb] text-[11px]">
                    {CATEGORY_LABELS[activeDoc.category]}
                  </span>
                )}
                <span className="font-mono-tech px-2 py-0.5 border border-[#8e7f62]/50 bg-[#d5cab0]/70">
                  {activeDoc.date}
                </span>
                {activeDoc.stamp && (
                  <span className="px-2.5 py-0.5 border-2 border-[#942e26] text-[#942e26] font-serif-tc font-bold tracking-[0.22em] -rotate-2 inline-block">
                    {activeDoc.stamp}
                  </span>
                )}
              </div>

              <h3 className="font-serif-tc text-2xl sm:text-[26px] font-bold text-[#1c1812] mb-1.5 tracking-wide pr-8">
                {activeDoc.title}
              </h3>
              <p className="text-xs text-[#665b48] mb-6 pb-4 border-b-2 border-[#9f9174]/55 tracking-wider">
                {activeDoc.subtitle}
              </p>

              {/* Optional cassette tape playback controls */}
              {activeDoc.category === 'tape' && onPlayTape && onStopTape && (
                <div className="mb-6 flex flex-wrap items-center gap-2.5 px-3.5 py-2.5 border border-[#8e7f62]/55 bg-[#2a241b]/90 text-[#efe6d0]">
                  <span className="font-serif-tc text-xs tracking-[0.18em] text-[#d5bc84] mr-auto">
                    舊式卡帶錄音
                  </span>
                  <button
                    type="button"
                    onClick={() => onPlayTape(activeDoc.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs tracking-[0.14em] bg-[#3b3428] hover:bg-[#4e4535] border border-[#c8b27d]/45 transition-colors cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#e8cb88]" />
                    <span>播放錄音</span>
                  </button>
                  <button
                    type="button"
                    onClick={onStopTape}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs tracking-[0.14em] bg-[#211d16] hover:bg-[#332c22] border border-white/15 text-[#c9c0ad] transition-colors cursor-pointer"
                  >
                    <Square className="w-3 h-3" />
                    <span>停止</span>
                  </button>
                </div>
              )}

              {/* Ruled body text */}
              <div className="space-y-4 font-serif-tc text-[15px] leading-[1.95] text-[#262119] max-w-2xl">
                {activeDoc.body.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>

              {/* Real Blender 4.2 Cycles rendered 404 vermilion wax/brass seal crest */}
              <div className="mt-8 pt-4 border-t border-[#9f9174]/55 flex items-end justify-between gap-4">
                <div className="flex items-center gap-3">
                  {!sealFailed ? (
                    <img
                      src="/ui/seal_crest_404.png"
                      alt="404 歸檔封蠟章"
                      onError={() => setSealFailed(true)}
                      className="w-12 h-12 sm:w-14 sm:h-14 object-contain opacity-90 select-none"
                      style={{ filter: 'drop-shadow(0 3px 6px rgba(40, 22, 16, 0.35))' }}
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full border-2 border-[#8e2d24] flex items-center justify-center text-[11px] font-mono-tech font-bold text-[#8e2d24]">
                      404
                    </div>
                  )}
                  <div className="text-[11px] text-[#5e5342] leading-snug tracking-wider">
                    <div className="font-serif-tc font-semibold text-[#3f3628]">安和公寓管理處</div>
                    <div className="font-mono-tech text-[10px]">ARCHIVE SEAL · 404</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 text-xs font-medium tracking-[0.18em] bg-[#24201a] text-[#f0e9d9] hover:bg-[#383126] transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2"
                >
                  <span>收起檔案</span>
                  <span className="font-mono-tech text-[10px] text-[#d5bc84]">E / ESC</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-sm text-[#615643] gap-3">
              <FileText className="w-7 h-7 opacity-40" />
              <span className="tracking-wider">請從左側檔案夾選擇文件閱讀。</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
