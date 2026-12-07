import type { AutoMotion } from './AutoMotion.ts';

/**
 * The header takes the tone of the section that lies under it. Another
 * section can come under it without a scroll: a stage that decides again
 * changes its height, and so do the scopes when the visitor pauses the motion
 * or lets it run again.
 */
export class HeaderTone {
  private readonly header: HTMLElement | null;
  private readonly sections: HTMLElement[];

  constructor(root: ParentNode) {
    this.header = root.querySelector<HTMLElement>('[data-header]');
    this.sections = Array.from(root.querySelectorAll<HTMLElement>('main > section'));
  }

  start(motion: AutoMotion): void {
    if (!this.header) return;
    const update = () => this.update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    motion.onChange(update);
    const stages = new MutationObserver(update);
    for (const section of this.sections) stages.observe(section, { attributes: true, attributeFilter: ['data-live'] });
    this.header.querySelector('[data-menu]')?.addEventListener('click', (event) => {
      if ((event.target as Element).closest('a')) (event.currentTarget as HTMLElement).hidePopover?.();
    });
    update();
  }

  private update(): void {
    const line = this.header!.offsetHeight / 2;
    const under = this.sections.find((section) => {
      const box = section.getBoundingClientRect();
      return box.top <= line && box.bottom > line;
    });
    const tone = under?.dataset.tone;
    if (tone) this.header!.dataset.tone = tone;
    else delete this.header!.dataset.tone;
  }
}
