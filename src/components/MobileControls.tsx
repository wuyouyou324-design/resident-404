import { useRef, useState } from 'react';
import { Flashlight, Hand, Pause, ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

interface MobileControlsProps {
  flashlightOn: boolean;
  canInteract: boolean;
  interactLabel: string | null;
  onMove: (x: number, y: number, sprint: boolean) => void;
  onInteract: () => void;
  onToggleFlashlight: () => void;
  onPause: () => void;
}

const PAD_RADIUS = 58;
const KNOB_MAX = 38;

/**
 * Dual-thumb mobile FPS controls styled with machined rubber/brass hardware:
 * - Bottom-left analog joystick with degree ticks & sprint edge ring
 * - Bottom-right tactile action buttons (Interact, Flashlight)
 * - Top-right Pause plaque button (touch equivalent of ESC)
 */
export function MobileControls({
  flashlightOn,
  canInteract,
  interactLabel,
  onMove,
  onInteract,
  onToggleFlashlight,
  onPause,
}: MobileControlsProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const activeTouchIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean; sprint: boolean }>({
    x: 0,
    y: 0,
    active: false,
    sprint: false,
  });

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, KNOB_MAX);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    const normX = kx / KNOB_MAX;
    const normY = -ky / KNOB_MAX;
    const sprint = dist > KNOB_MAX * 0.92;
    setKnob({ x: kx, y: ky, active: true, sprint });
    onMove(normX, normY, sprint);
  };

  const resetStick = () => {
    activeTouchIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false, sprint: false });
    onMove(0, 0, false);
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Top-right Pause button matching enameled hardware style */}
      <button
        type="button"
        onClick={onPause}
        className="pointer-events-auto absolute top-4 right-4 w-11 h-11 flex items-center justify-center rounded-sm text-[#e8dfca] active:scale-95 transition-transform cursor-pointer plaque-surface"
        aria-label="暫停遊戲"
      >
        <Pause className="w-4 h-4" />
      </button>

      {/* Bottom-left Analog Virtual Joystick */}
      <div
        ref={padRef}
        className="pointer-events-auto absolute bottom-7 left-6 flex items-center justify-center rounded-full"
        style={{
          width: PAD_RADIUS * 2,
          height: PAD_RADIUS * 2,
          background: knob.active
            ? 'radial-gradient(circle, rgba(22, 30, 27, 0.72) 0%, rgba(10, 14, 13, 0.85) 100%)'
            : 'radial-gradient(circle, rgba(16, 22, 20, 0.45) 0%, rgba(8, 12, 11, 0.65) 100%)',
          border: knob.sprint
            ? '2px solid rgba(232, 198, 118, 0.82)'
            : '1.5px solid rgba(204, 186, 142, 0.38)',
          boxShadow: knob.sprint
            ? '0 0 18px rgba(226, 190, 110, 0.3), inset 0 2px 10px rgba(0,0,0,0.6)'
            : 'inset 0 2px 10px rgba(0,0,0,0.65), 0 6px 20px rgba(0,0,0,0.45)',
          touchAction: 'none',
        }}
        onTouchStart={(e) => {
          e.stopPropagation();
          if (activeTouchIdRef.current !== null) return;
          const t = e.changedTouches[0];
          if (!t) return;
          activeTouchIdRef.current = t.identifier;
          updateStick(t.clientX, t.clientY);
        }}
        onTouchMove={(e) => {
          e.stopPropagation();
          if (activeTouchIdRef.current === null) return;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === activeTouchIdRef.current) {
              updateStick(t.clientX, t.clientY);
              break;
            }
          }
        }}
        onTouchEnd={(e) => {
          e.stopPropagation();
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === activeTouchIdRef.current) {
              resetStick();
              break;
            }
          }
        }}
        onTouchCancel={(e) => {
          e.stopPropagation();
          resetStick();
        }}
      >
        {/* Inner engraved guide ring */}
        <span
          className="absolute inset-3.5 rounded-full border border-dashed border-[#c8b88e]/25 pointer-events-none"
          aria-hidden="true"
        />

        {/* Directional chevrons */}
        <ChevronUp className="w-3.5 h-3.5 absolute top-1.5 text-[#ded2b2]/45 pointer-events-none" />
        <ChevronDown className="w-3.5 h-3.5 absolute bottom-1.5 text-[#ded2b2]/45 pointer-events-none" />
        <ChevronLeft className="w-3.5 h-3.5 absolute left-1.5 text-[#ded2b2]/45 pointer-events-none" />
        <ChevronRight className="w-3.5 h-3.5 absolute right-1.5 text-[#ded2b2]/45 pointer-events-none" />

        {/* Sprint edge indicator label */}
        {knob.sprint && (
          <span className="absolute -top-6 font-mono-tech text-[10px] tracking-[0.2em] text-[#f0d898] px-2 py-0.5 bg-[#121614]/90 border border-[#d8bc78]/50">
            奔跑
          </span>
        )}

        {/* Machined brass-rimmed thumb puck */}
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center transition-transform duration-75"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
            background: knob.active
              ? 'radial-gradient(circle at 35% 30%, #efe2be 0%, #bfa46c 65%, #6e5a33 100%)'
              : 'radial-gradient(circle at 35% 30%, rgba(220, 206, 172, 0.78) 0%, rgba(128, 114, 84, 0.65) 100%)',
            border: '1.5px solid rgba(255, 248, 224, 0.72)',
            boxShadow: '0 4px 10px rgba(0, 0, 0, 0.65)',
          }}
        >
          <span className="w-4 h-4 rounded-full border border-[#3a2f1a]/45" />
        </div>
      </div>

      {/* Bottom-right Tactile Action Buttons */}
      <div className="pointer-events-auto absolute bottom-7 right-6 flex items-end gap-3.5">
        <button
          type="button"
          onTouchStart={(e) => {
            e.stopPropagation();
          }}
          onClick={onToggleFlashlight}
          className="w-14 h-14 rounded-full flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform cursor-pointer"
          style={{
            background: flashlightOn
              ? 'radial-gradient(circle at 35% 28%, rgba(236, 208, 138, 0.44) 0%, rgba(46, 38, 24, 0.88) 100%)'
              : 'radial-gradient(circle at 35% 28%, rgba(30, 36, 34, 0.82) 0%, rgba(12, 16, 15, 0.9) 100%)',
            border: flashlightOn
              ? '1.5px solid rgba(242, 214, 146, 0.78)'
              : '1.5px solid rgba(196, 184, 154, 0.34)',
            boxShadow: '0 6px 18px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,250,232,0.18)',
            color: flashlightOn ? '#f6e8be' : '#b2aea0',
            touchAction: 'manipulation',
          }}
          aria-label="開關手電筒"
        >
          <Flashlight className="w-5 h-5" />
          <span className="text-[9px] tracking-wider">手電筒</span>
        </button>

        <button
          type="button"
          onTouchStart={(e) => {
            e.stopPropagation();
          }}
          onClick={onInteract}
          className="w-18 h-18 rounded-full flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform cursor-pointer"
          style={{
            background: canInteract
              ? 'radial-gradient(circle at 35% 28%, #f0e2be 0%, #c6ac74 75%, #8f7746 100%)'
              : 'radial-gradient(circle at 35% 28%, rgba(28, 34, 32, 0.78) 0%, rgba(11, 15, 14, 0.9) 100%)',
            border: canInteract
              ? '2px solid rgba(255, 250, 232, 0.92)'
              : '1.5px solid rgba(196, 184, 154, 0.3)',
            boxShadow: canInteract
              ? '0 0 20px rgba(226, 196, 128, 0.36), 0 8px 20px rgba(0,0,0,0.6)'
              : '0 6px 18px rgba(0,0,0,0.55)',
            color: canInteract ? '#141714' : '#9f9b8e',
            touchAction: 'manipulation',
          }}
          aria-label={interactLabel ?? '互動'}
        >
          <Hand className="w-6 h-6" />
          <span className="text-[10px] font-semibold tracking-widest">互動</span>
        </button>
      </div>
    </div>
  );
}
