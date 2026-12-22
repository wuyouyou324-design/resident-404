import { useState } from 'react';
import { Flashlight, FileText } from 'lucide-react';
import type { HudSnapshot, ZoneId } from '../game/types';
import { TOTAL_DOC_COUNT } from '../game/storyData';

interface HudOverlayProps {
  hud: HudSnapshot;
  showTouchControls: boolean;
  onOpenJournal: () => void;
}

const ZONE_CODE_MAP: Record<ZoneId, string> = {
  lobby: '1F',
  stairwell_a: '1F–4F',
  floor_2f: '2F',
  floor_3f: '3F',
  corridor: '4F',
  room_402: '402',
  stairwell_b: '4F–RF',
  water_tower_stairs: 'WT',
  rooftop: 'RF',
  floor_404: '404',
};

const KEY_LABELS: Record<string, string> = {
  key_402: '402室鑰匙',
  key_water_tower: '水塔樓梯鑰匙',
  key_rooftop: '頂樓鐵門鑰匙',
  key_404: '404黃銅鑰匙',
};

const KEY_ORDER = ['key_402', 'key_water_tower', 'key_rooftop', 'key_404'];
const BATTERY_SEGMENTS = 6;

export function HudOverlay({ hud, showTouchControls, onOpenJournal }: HudOverlayProps) {
  const [keyIconFailed, setKeyIconFailed] = useState(false);

  const floorCode = ZONE_CODE_MAP[hud.zone] ?? '4F';
  const filledSegments = hud.flashlightOn
    ? Math.max(0, Math.min(BATTERY_SEGMENTS, Math.ceil(hud.battery * BATTERY_SEGMENTS)))
    : 0;
  const batteryLow = hud.flashlightOn && hud.battery < 0.28;
  const collectedKeys = KEY_ORDER.filter((k) => hud.keysCollected.includes(k));
  const isAnomalous = hud.anomalyStage >= 2 || hud.zone === 'floor_404';

  const anomalyVignetteAlpha =
    hud.zone === 'floor_404'
      ? 0.36
      : hud.anomalyStage === 2
        ? 0.22
        : hud.anomalyStage === 1
          ? 0.1
          : 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Subtle non-blocking atmospheric anomaly vignette scaling with stage */}
      {anomalyVignetteAlpha > 0 && (
        <div
          className="fixed inset-0 transition-opacity duration-700"
          style={{
            background: `radial-gradient(ellipse at center, transparent 54%, rgba(112, 22, 18, ${anomalyVignetteAlpha}) 100%)`,
          }}
          aria-hidden="true"
        />
      )}

      {/* Top-left aged enamel location plaque */}
      <div className="absolute top-4 left-4 sm:top-6 sm:left-6 max-w-[66vw] sm:max-w-sm">
        <div
          className={`relative px-3.5 py-2.5 sm:px-4 sm:py-3 ${
            isAnomalous ? 'dossier-crimson' : 'plaque-surface'
          }`}
        >
          <span className="rivet absolute top-1.5 left-1.5" aria-hidden="true" />
          <span className="rivet absolute top-1.5 right-1.5" aria-hidden="true" />
          <span className="rivet absolute bottom-1.5 left-1.5" aria-hidden="true" />
          <span className="rivet absolute bottom-1.5 right-1.5" aria-hidden="true" />

          <div className="text-[10px] tracking-[0.2em] text-[#cbb37c] mb-1">
            {hud.chapterTitle}
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className="font-mono-tech text-[11px] font-medium px-1.5 py-0.5 border tracking-wider shrink-0"
              style={{
                backgroundColor: isAnomalous ? '#6b201b' : '#20453a',
                borderColor: isAnomalous
                  ? 'rgba(232, 138, 122, 0.55)'
                  : 'rgba(218, 198, 148, 0.55)',
                color: '#f2ead6',
              }}
            >
              {floorCode}
            </span>
            <span className="font-serif-tc text-xs sm:text-sm font-semibold text-[#f0ead8] tracking-wider truncate">
              {hud.zoneLabel}
            </span>
          </div>

          <p className="mt-1.5 text-xs sm:text-[13px] text-[#d6cfb9] leading-snug tracking-wide">
            {hud.objective}
          </p>

          {/* Compact archive progress bar */}
          <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between gap-3">
            <span className="text-[10px] tracking-[0.18em] text-[#a7a18f] shrink-0">
              檔案進度
            </span>
            <div className="flex items-center gap-2 flex-1 max-w-[9.5rem]">
              <div className="flex-1 h-1.5 bg-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.round((hud.docsCollected.length / Math.max(1, TOTAL_DOC_COUNT)) * 100))}%`,
                    backgroundColor: isAnomalous ? '#d96c5a' : '#dcc080',
                  }}
                />
              </div>
              <span className="font-mono-tech tabular-nums text-[10px] text-[#e2d7bc] shrink-0">
                {hud.docsCollected.length}/{TOTAL_DOC_COUNT}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Top-right segmented battery, key tray, and journal plaque (keeps right-18 on mobile) */}
      <div
        className={`absolute top-4 sm:top-6 flex flex-col items-end gap-2 ${
          showTouchControls ? 'right-18' : 'right-4 sm:right-6'
        }`}
      >
        <div className="plaque-surface px-3 py-2 flex items-center gap-3">
          {/* Flashlight segmented bar */}
          <div className="flex items-center gap-2">
            <Flashlight
              className={`w-3.5 h-3.5 shrink-0 ${
                !hud.flashlightOn
                  ? 'text-[#6c6f69]'
                  : batteryLow
                    ? 'text-[#db7862]'
                    : 'text-[#e8cf94]'
              }`}
            />
            <div className="hidden sm:flex items-center gap-1" aria-label="手電筒電量">
              {Array.from({ length: BATTERY_SEGMENTS }).map((_, i) => {
                const active = i < filledSegments;
                return (
                  <span
                    key={i}
                    className="w-2 h-3 border transition-colors"
                    style={{
                      backgroundColor: active
                        ? batteryLow
                          ? '#cf624d'
                          : '#dec07c'
                        : 'rgba(255,255,255,0.06)',
                      borderColor: active
                        ? 'rgba(245, 232, 196, 0.55)'
                        : 'rgba(198, 188, 160, 0.22)',
                    }}
                  />
                );
              })}
            </div>
            <span className="font-mono-tech text-[11px] text-[#e0d8c2] min-w-[2.4rem] text-right">
              {hud.flashlightOn ? `${Math.round(hud.battery * 100)}%` : 'OFF'}
            </span>
          </div>

          <span className="w-px h-4 bg-[#c4b48a]/25" aria-hidden="true" />

          <button
            type="button"
            onClick={onOpenJournal}
            className="pointer-events-auto flex items-center gap-1.5 text-xs text-[#e0d8c2] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            aria-label="開啟文件紀錄"
          >
            <FileText className="w-3.5 h-3.5 text-[#d7bc7d]" />
            <span className="hidden sm:inline tracking-wider">文件</span>
            <span className="keycap">J</span>
          </button>
        </div>

        {/* Collected brass keys tray rendered with real Blender brass key icon */}
        {collectedKeys.length > 0 && (
          <div className="flex flex-wrap justify-end gap-1.5">
            {collectedKeys.map((keyId) => (
              <div
                key={keyId}
                className="plaque-surface px-2.5 py-1 flex items-center gap-1.5 text-[10px] tracking-wider text-[#eadab2]"
              >
                {!keyIconFailed ? (
                  <img
                    src="/ui/brass_key_icon.png"
                    alt="黃銅鑰匙"
                    onError={() => setKeyIconFailed(true)}
                    className="w-4 h-4 object-contain"
                  />
                ) : (
                  <span className="w-2 h-2 rounded-full bg-[#d8b86a]" aria-hidden="true" />
                )}
                <span>{KEY_LABELS[keyId] ?? keyId}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Transient framed notification banner */}
      {hud.notification && (
        <div
          className="absolute top-28 sm:top-24 left-1/2 -translate-x-1/2 plaque-surface px-5 py-2.5 text-xs tracking-[0.14em] text-[#f3ecda] whitespace-nowrap max-w-[90vw] truncate"
          style={{
            borderColor: 'rgba(226, 200, 140, 0.5)',
          }}
        >
          <span className="inline-block w-1.5 h-1.5 bg-[#e2c278] mr-2.5 align-middle rotate-45" />
          {hud.notification}
        </div>
      )}

      {/* Diegetic corner-bracket crosshair + dark-lacquer [E] interaction plate */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div
          className={`relative transition-all duration-150 ${
            hud.promptLabel ? 'w-7 h-7' : 'w-4 h-4 opacity-60'
          }`}
        >
          <span className="absolute top-0 left-0 w-1.5 h-1.5 border-t border-l border-[#f0e5c8]" />
          <span className="absolute top-0 right-0 w-1.5 h-1.5 border-t border-r border-[#f0e5c8]" />
          <span className="absolute bottom-0 left-0 w-1.5 h-1.5 border-b border-l border-[#f0e5c8]" />
          <span className="absolute bottom-0 right-0 w-1.5 h-1.5 border-b border-r border-[#f0e5c8]" />
          <span
            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors ${
              hud.promptLabel
                ? hud.promptEnabled
                  ? 'w-1.5 h-1.5 bg-[#f4dfa8]'
                  : 'w-1.5 h-1.5 bg-[#c97e6e]'
                : 'w-1 h-1 bg-white/75'
            }`}
          />
        </div>

        {hud.promptLabel && (
          <div
            className="mt-4 px-3.5 py-2 text-xs tracking-wider whitespace-nowrap flex items-center gap-2.5 plaque-surface"
            style={{
              borderColor: hud.promptEnabled
                ? 'rgba(226, 198, 134, 0.58)'
                : 'rgba(182, 128, 114, 0.35)',
              color: hud.promptEnabled ? '#f4ede0' : '#b2a89c',
            }}
          >
            {hud.promptEnabled && <span className="keycap">E</span>}
            <span className="font-medium">{hud.promptLabel}</span>
          </div>
        )}
      </div>

      {/* Cinematic subtitle strip with speaker label & hairline top/bottom brass rules */}
      {hud.subtitle && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 max-w-2xl w-[90vw] px-4 text-center ${
            showTouchControls ? 'bottom-32' : 'bottom-14'
          }`}
        >
          <div
            className="px-5 py-2.5 border-y border-[#d2ba86]/32"
            style={{ backgroundColor: 'rgba(8, 11, 10, 0.86)' }}
          >
            {hud.speaker && (
              <div className="text-[11px] tracking-[0.22em] text-[#dfc382] mb-1 font-medium">
                {hud.speaker}
              </div>
            )}
            <p className="font-serif-tc text-sm md:text-[15px] text-[#f3eee2] tracking-wider leading-relaxed">
              {hud.subtitle}
            </p>
          </div>
        </div>
      )}

      {/* Quiet bottom key legend (desktop only when touch controls hidden) */}
      {!showTouchControls && (
        <div className="absolute bottom-4 left-6 right-6 flex items-center justify-between text-[11px] text-[#a6a293] tracking-wider">
          <span
            className="px-2.5 py-1"
            style={{ backgroundColor: 'rgba(8, 11, 10, 0.58)' }}
          >
            {hud.pointerLocked
              ? 'ESC 暫停選單'
              : '點擊畫面鎖定視角，或拖曳滑鼠 / 方向鍵轉動'}
          </span>
          <div
            className="hidden md:flex items-center gap-3 px-2.5 py-1"
            style={{ backgroundColor: 'rgba(8, 11, 10, 0.58)' }}
          >
            <span className="inline-flex items-center gap-1"><span className="keycap">WASD</span>移動</span>
            <span className="inline-flex items-center gap-1"><span className="keycap">SHIFT</span>奔跑</span>
            <span className="inline-flex items-center gap-1"><span className="keycap">E</span>互動</span>
            <span className="inline-flex items-center gap-1"><span className="keycap">F</span>燈</span>
            <span className="inline-flex items-center gap-1"><span className="keycap">J</span>文件</span>
          </div>
        </div>
      )}
    </div>
  );
}
