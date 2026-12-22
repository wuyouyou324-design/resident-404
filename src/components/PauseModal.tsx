import { useRef, useState } from 'react';
import { Download, RotateCcw, Upload, Play, FileText, MapPin, Smartphone } from 'lucide-react';
import { TOTAL_DOC_COUNT } from '../game/storyData';
import type { GameSettings } from '../game/types';

interface PauseModalProps {
  settings: GameSettings;
  zoneLabel: string;
  docsCount: number;
  keysCount: number;
  showTouchControls: boolean;
  onToggleTouchControls: () => void;
  onChangeSettings: (partial: Partial<GameSettings>) => void;
  onResume: () => void;
  onRestart: () => void;
  onExportGlb: () => void;
  onImportGlb: (file: File) => void;
}

export function PauseModal({
  settings,
  zoneLabel,
  docsCount,
  keysCount,
  showTouchControls,
  onToggleTouchControls,
  onChangeSettings,
  onResume,
  onRestart,
  onExportGlb,
  onImportGlb,
}: PauseModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [plateFailed, setPlateFailed] = useState(false);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6 overflow-y-auto doc-scroll"
      style={{ backgroundColor: 'rgba(5, 8, 7, 0.87)' }}
    >
      <div className="w-full max-w-2xl plaque-surface relative overflow-hidden">
        <span className="rivet absolute top-2.5 left-2.5 z-10" aria-hidden="true" />
        <span className="rivet absolute top-2.5 right-2.5 z-10" aria-hidden="true" />
        <span className="rivet absolute bottom-2.5 left-2.5 z-10" aria-hidden="true" />
        <span className="rivet absolute bottom-2.5 right-2.5 z-10" aria-hidden="true" />

        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left analog status & Blender pipeline panel */}
          <div
            className="md:col-span-5 p-6 border-b md:border-b-0 md:border-r border-[#c8b890]/20 flex flex-col justify-between gap-6"
            style={{ backgroundColor: 'rgba(10, 14, 13, 0.65)' }}
          >
            <div>
              {!plateFailed ? (
                <img
                  src="/ui/doorplate_404_hero.png"
                  alt="404號舊式鐵牌"
                  onError={() => setPlateFailed(true)}
                  className="w-36 h-auto object-contain mb-3 select-none"
                  style={{ filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.65))' }}
                />
              ) : (
                <div className="font-mono-tech text-lg text-[#e8d5a4] tracking-[0.26em] mb-2">
                  404
                </div>
              )}

              <h2 className="font-serif-tc text-2xl font-bold text-[#f2ece0] tracking-wider">
                遊戲暫停
              </h2>
              <p className="font-mono-tech text-[10px] tracking-[0.26em] text-[#a69d85] mt-1">
                PAUSED · 安和公寓
              </p>

              {/* Compact live progress readout */}
              <div className="mt-5 space-y-2.5 text-xs border-t border-white/10 pt-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[#9d9889]">
                    <MapPin className="w-3.5 h-3.5 text-[#cfb376]" />
                    目前位置
                  </span>
                  <span className="text-[#ece4cf] truncate">{zoneLabel}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[#9d9889]">
                    <FileText className="w-3.5 h-3.5 text-[#cfb376]" />
                    已收集文件
                  </span>
                  <span className="font-mono-tech text-[#ece4cf]">
                    {docsCount}/{TOTAL_DOC_COUNT}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#9d9889] pl-5">持有鑰匙</span>
                  <span className="font-mono-tech text-[#e2c682]">{keysCount} / 3</span>
                </div>
              </div>
            </div>

            {/* Blender GLB asset pipeline controls */}
            <div className="pt-4 border-t border-white/10">
              <p className="text-[10px] tracking-[0.18em] text-[#9b9584] mb-2.5">
                3D 模型管線（Blender GLB）
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onExportGlb}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] text-[#dfd8c4] bg-white/5 hover:bg-white/10 border border-[#c8b890]/25 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-[#cfb376]" />
                  <span>匯出</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] text-[#dfd8c4] bg-white/5 hover:bg-white/10 border border-[#c8b890]/25 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5 text-[#cfb376]" />
                  <span>載入</span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".glb,.gltf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportGlb(file);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>
          </div>

          {/* Right analog settings & action controls */}
          <div className="md:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="space-y-5 text-xs text-[#cec8b6]">
              <p className="font-mono-tech text-[10px] tracking-[0.26em] text-[#9f9987] pb-2 border-b border-white/10">
                系統設定
              </p>

              <label className="block">
                <div className="flex justify-between mb-2">
                  <span className="tracking-wider">主音量</span>
                  <span className="font-mono-tech text-[#e6d6ae]">
                    {settings.muted ? 'MUTE' : `${Math.round(settings.volume * 100)}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.volume}
                  onChange={(e) =>
                    onChangeSettings({ volume: Number(e.target.value), muted: false })
                  }
                  className="analog-slider"
                />
              </label>

              {/* Spatial 3D Audio Category Buses */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-1 pb-2 border-b border-white/10">
                {(
                  [
                    ['ambient', '環境背景音'],
                    ['sfx', '管線與異音'],
                    ['footsteps', '腳步聲'],
                    ['electrical', '日光燈電流'],
                  ] as const
                ).map(([key, label]) => {
                  const val = settings.audioVolumes?.[key] ?? (key === 'electrical' ? 0.75 : key === 'ambient' ? 0.8 : 0.85);
                  return (
                    <label key={key} className="block">
                      <div className="flex justify-between mb-1 text-[10px] text-[#b8b2a0]">
                        <span>{label}</span>
                        <span className="font-mono-tech text-[#dcd0ae]">
                          {Math.round(val * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={val}
                        onChange={(e) =>
                          onChangeSettings({
                            audioVolumes: {
                              ambient: settings.audioVolumes?.ambient ?? 0.8,
                              sfx: settings.audioVolumes?.sfx ?? 0.85,
                              footsteps: settings.audioVolumes?.footsteps ?? 0.85,
                              electrical: settings.audioVolumes?.electrical ?? 0.75,
                              [key]: Number(e.target.value),
                            },
                          })
                        }
                        className="analog-slider"
                      />
                    </label>
                  );
                })}
              </div>

              <label className="block">
                <div className="flex justify-between mb-2">
                  <span className="tracking-wider">視角靈敏度</span>
                  <span className="font-mono-tech text-[#e6d6ae]">
                    {settings.sensitivity.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.1}
                  value={settings.sensitivity}
                  onChange={(e) =>
                    onChangeSettings({ sensitivity: Number(e.target.value) })
                  }
                  className="analog-slider"
                />
              </label>

              <label className="block">
                <div className="flex justify-between mb-2">
                  <span className="tracking-wider">畫面曝光亮度</span>
                  <span className="font-mono-tech text-[#e6d6ae]">
                    {settings.brightness.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={1.6}
                  step={0.04}
                  value={settings.brightness}
                  onChange={(e) =>
                    onChangeSettings({ brightness: Number(e.target.value) })
                  }
                  className="analog-slider"
                />
              </label>

              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <span className="flex items-center gap-2 tracking-wider">
                  <Smartphone className="w-3.5 h-3.5 text-[#cfb376]" />
                  <span>觸控虛擬搖桿</span>
                </span>
                <button
                  type="button"
                  onClick={onToggleTouchControls}
                  className={`px-3.5 py-1.5 text-[11px] tracking-wider border transition-colors cursor-pointer ${
                    showTouchControls
                      ? 'bg-[#dcc48c] text-[#111513] border-[#f0e0b6] font-medium'
                      : 'bg-white/5 text-[#b5b0a2] border-white/15 hover:text-white'
                  }`}
                >
                  {showTouchControls ? '已開啟' : '已關閉'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={onResume}
                className="flex-1 min-w-[140px] py-3 text-sm font-semibold tracking-[0.2em] text-[#111513] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                style={{
                  background: 'linear-gradient(180deg, #eadab4 0%, #cfb882 100%)',
                  border: '1px solid #f4e8ca',
                }}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>繼續遊戲</span>
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="px-4 py-3 text-xs tracking-widest text-[#cfc8b6] hover:text-white border border-[#c8b890]/25 hover:bg-white/5 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重新開始</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
