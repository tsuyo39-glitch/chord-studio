import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

export interface SlotRef {
  bar: number;
  half: 0 | 1;
}
interface Drag {
  from: SlotRef;
  over: SlotRef | null;
  x: number;
  y: number;
}

const MOUSE_THRESHOLD = 5;
const TOUCH_THRESHOLD = 10;
const LONG_PRESS_MS = 300;

export const sameSlot = (a: SlotRef | null, b: SlotRef): boolean =>
  a?.bar === b.bar && a.half === b.half;

function slotAt(x: number, y: number): SlotRef | null {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-bar]');
  return el ? { bar: Number(el.dataset.bar), half: Number(el.dataset.half) as 0 | 1 } : null;
}

/** コードのマスを別のマスへドラッグする。タッチはスクロールと区別するため長押しで始める */
export function useChordDrag(onDrop: (from: SlotRef, to: SlotRef) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const active = useRef(false);
  const suppressClick = useRef(false);
  const cleanup = useRef<(() => void) | null>(null);
  const drop = useRef(onDrop);
  useEffect(() => {
    drop.current = onDrop;
  });

  useEffect(() => {
    // ドラッグ中だけ画面のスクロールを止める。React の onTouchMove は passive で止められない
    const block = (e: TouchEvent) => {
      if (active.current && e.cancelable) e.preventDefault();
    };
    window.addEventListener('touchmove', block, { passive: false });
    return () => {
      window.removeEventListener('touchmove', block);
      cleanup.current?.();
    };
  }, []);

  const onPointerDown = (e: ReactPointerEvent, from: SlotRef) => {
    if (e.button !== 0 || !e.isPrimary) return;
    cleanup.current?.();
    suppressClick.current = false;
    const { pointerId, clientX: startX, clientY: startY } = e;
    const touch = e.pointerType !== 'mouse';

    const begin = (x: number, y: number) => {
      active.current = true;
      suppressClick.current = true;
      setDrag({ from, over: slotAt(x, y), x, y });
    };
    const timer = touch ? setTimeout(() => begin(startX, startY), LONG_PRESS_MS) : undefined;

    const finish = () => {
      clearTimeout(timer);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key);
      window.removeEventListener('contextmenu', menu);
      cleanup.current = null;
      active.current = false;
      setDrag(null);
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const { clientX: x, clientY: y } = ev;
      if (active.current) {
        setDrag({ from, over: slotAt(x, y), x, y });
        return;
      }
      const distance = Math.hypot(x - startX, y - startY);
      if (touch) {
        if (distance > TOUCH_THRESHOLD) finish();
      } else if (distance > MOUSE_THRESHOLD) begin(x, y);
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const to = active.current ? slotAt(ev.clientX, ev.clientY) : null;
      finish();
      // 別のマスで離すと click は来ないので、次の操作まで無視し続けないよう戻す
      setTimeout(() => (suppressClick.current = false), 50);
      if (to && !sameSlot(to, from)) drop.current(from, to);
    };
    const cancel = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) finish();
    };
    const key = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') finish();
    };
    // 長押しで端末のメニューが開くと、ドラッグが中断されてしまう
    const menu = (ev: Event) => {
      if (touch) ev.preventDefault();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key);
    window.addEventListener('contextmenu', menu);
    cleanup.current = finish;
  };

  /** ドラッグの直後に届く click なら true。選択し直しを防ぐ */
  const consumeClick = (): boolean => {
    const suppressed = suppressClick.current;
    suppressClick.current = false;
    return suppressed;
  };

  return { drag, onPointerDown, consumeClick };
}
