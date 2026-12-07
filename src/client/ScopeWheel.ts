import type { AutoMotion } from './AutoMotion.ts';

/**
 * The wheel of the scopes under a hand. The styles turn the wheel by
 * themselves (`scopes-turn` in `src/styles/loop.css`). A hand turns it too: a
 * drag of the mouse or of a finger, a wheel step to the side, and the two
 * buttons at the ends of the track. The script then holds the row
 * (`data-held`) and says how far the wheel is turned: `--turn`, in slots.
 * When the hand lets go, the wheel goes to a scope, and the styles turn it on
 * from that scope (`--from`).
 *
 * The page keeps its scroll. The styles leave a swipe up or down to the
 * browser (`touch-action`), and the script takes a wheel step only when it
 * goes more to the side than up or down.
 */
export class ScopeWheel {
  /** A turn by hand of more than this share of a slot goes on to the next scope. */
  static readonly stepAt = 0.15;
  private static readonly glideMilliseconds = 420;
  /** A stream of wheel steps is over when no step has come for this long. */
  private static readonly streamEndMilliseconds = 140;
  private static readonly held = 'data-held';

  private readonly view: HTMLElement;
  private readonly row: HTMLElement;
  private readonly buttons: HTMLButtonElement[];
  private readonly motion: AutoMotion;
  /** The scopes of the wheel. The row has each of them twice. */
  private readonly scopes: number;
  /** How far the wheel is turned while the script holds it, in slots. */
  private turn = 0;
  /** The width of a slot in pixels, as the script found it when it took the wheel. */
  private slot = 0;
  /** Where the wheel was when the hand took it. */
  private from = 0;
  /** The pointer that drags the wheel, and where it went down. */
  private drag: { pointer: number; x: number } | null = null;
  /** The scope to which the wheel is on its way. */
  private goal: number | null = null;
  private streamEnd = 0;
  private frame = 0;

  constructor(view: HTMLElement, row: HTMLElement, buttons: HTMLButtonElement[], motion: AutoMotion) {
    this.view = view;
    this.row = row;
    this.buttons = buttons;
    this.motion = motion;
    this.scopes = row.querySelectorAll('li').length / 2;
  }

  static find(root: ParentNode, motion: AutoMotion): ScopeWheel | null {
    const view = root.querySelector<HTMLElement>('[data-wheel]');
    const row = view?.querySelector<HTMLElement>('[data-wheel-row]');
    return view && row ? new ScopeWheel(view, row, Array.from(root.querySelectorAll<HTMLButtonElement>('[data-turn]')), motion) : null;
  }

  /**
   * The scope at which the wheel comes to rest after a hand has turned it by
   * `turned` slots from `from`: the nearest one. A turn of more than `stepAt`
   * slots goes at least to the next scope in its direction.
   */
  static settled(from: number, turned: number): number {
    const nearest = Math.round(from + turned);
    if (Math.abs(turned) <= ScopeWheel.stepAt) return nearest;
    return turned > 0 ? Math.max(nearest, Math.floor(from) + 1) : Math.min(nearest, Math.ceil(from) - 1);
  }

  /** A wheel step turns the wheel when it goes more to the side than up or down. Else it scrolls the page. */
  static sideways(deltaX: number, deltaY: number): boolean {
    return Math.abs(deltaX) > Math.abs(deltaY);
  }

  /** A turn within one lap of the wheel: after each lap the row shows the same. */
  static lapped(turn: number, scopes: number): number {
    return ((turn % scopes) + scopes) % scopes;
  }

  start(): void {
    this.view.addEventListener('pointerdown', (event) => this.press(event));
    this.view.addEventListener('mousedown', (event) => this.keepText(event));
    this.view.addEventListener('pointermove', (event) => this.move(event));
    this.view.addEventListener('pointerup', (event) => this.release(event));
    this.view.addEventListener('pointercancel', (event) => this.release(event));
    this.view.addEventListener('lostpointercapture', (event) => this.release(event));
    this.view.addEventListener('wheel', (event) => this.roll(event), { passive: false });
    for (const button of this.buttons) button.addEventListener('click', () => this.step(Number(button.dataset.turn)));
    this.motion.onChange(() => this.follow());
  }

  /** A row that is no wheel is not held. */
  private follow(): void {
    if (!this.motion.wanted) this.letGo();
  }

  /** A finger holds its target by itself. The mouse does not: the wheel takes it, so that a drag can leave the wheel. */
  private press(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0 || !this.motion.wanted) return;
    this.take();
    this.drag = { pointer: event.pointerId, x: event.clientX };
    if (event.pointerType === 'mouse') this.view.setPointerCapture(event.pointerId);
  }

  /** A drag of the mouse over the wheel selects no text: not in the wheel, and not where the drag leaves it. */
  private keepText(event: MouseEvent): void {
    if (event.button === 0 && this.motion.wanted) event.preventDefault();
  }

  /** A move without a button is of a mouse that was let go where the page did not see it. */
  private move(event: PointerEvent): void {
    if (event.pointerId !== this.drag?.pointer) return;
    if (event.pointerType === 'mouse' && event.buttons === 0) return this.release(event);
    this.show(this.from - (event.clientX - this.drag.x) / this.slot);
  }

  /** The browser cancels the pointer of a finger that scrolls the page. A pointer can also get lost without a release. */
  private release(event: PointerEvent): void {
    if (event.pointerId !== this.drag?.pointer) return;
    this.drag = null;
    this.settle();
  }

  private roll(event: WheelEvent): void {
    if (!this.motion.wanted || !ScopeWheel.sideways(event.deltaX, event.deltaY)) return;
    event.preventDefault();
    if (this.drag) return;
    if (!this.streamEnd) this.take();
    clearTimeout(this.streamEnd);
    this.streamEnd = window.setTimeout(() => {
      this.streamEnd = 0;
      this.settle();
    }, ScopeWheel.streamEndMilliseconds);
    this.show(this.turn + event.deltaX / this.slot);
  }

  /** A press on a button: one scope on from the scope where the wheel is, or to which it is on its way. */
  private step(by: number): void {
    const goal = this.goal;
    this.take();
    this.drag = null;
    this.glide((goal ?? Math.round(this.turn)) + by);
  }

  /** Takes the wheel from the styles where it is now, or stops it on its way to a scope. */
  private take(): void {
    this.stop();
    if (!this.row.hasAttribute(ScopeWheel.held)) {
      this.slot = this.row.getBoundingClientRect().width / (2 * this.scopes);
      this.show(-new DOMMatrixReadOnly(getComputedStyle(this.row).transform).m41 / this.slot);
      this.row.setAttribute(ScopeWheel.held, '');
    }
    this.from = this.turn;
  }

  private settle(): void {
    this.glide(ScopeWheel.settled(this.from, this.turn - this.from));
  }

  /** Turns the wheel to a scope, then gives it back to the styles. */
  private glide(goal: number): void {
    const from = this.turn;
    const started = performance.now();
    const draw = (now: number) => {
      const share = Math.min(Math.max((now - started) / ScopeWheel.glideMilliseconds, 0), 1);
      this.show(from + (goal - from) * (1 - (1 - share) ** 3));
      if (share < 1) this.frame = requestAnimationFrame(draw);
      else this.letGo();
    };
    this.goal = goal;
    this.frame = requestAnimationFrame(draw);
  }

  /** Gives the wheel back to the styles: they turn it on from the scope where it is. */
  private letGo(): void {
    this.stop();
    this.drag = null;
    if (!this.row.hasAttribute(ScopeWheel.held)) return;
    this.row.style.setProperty('--from', String(ScopeWheel.lapped(Math.round(this.turn), this.scopes)));
    this.row.removeAttribute(ScopeWheel.held);
    this.row.style.removeProperty('--turn');
  }

  /** Ends the way to a scope and the wait for the end of a stream of wheel steps. */
  private stop(): void {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.streamEnd);
    this.streamEnd = 0;
    this.goal = null;
  }

  private show(turn: number): void {
    this.turn = turn;
    this.row.style.setProperty('--turn', ScopeWheel.lapped(turn, this.scopes).toFixed(4));
  }
}
