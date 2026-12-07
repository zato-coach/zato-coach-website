/** A day as the files of the demo workspace have it (`2026-11-19`), in the words of the page. */
export class Days {
  /** "Nov 19". */
  static short(day: string): string {
    return Days.written(day, { month: 'short', day: 'numeric' });
  }

  /** "Thu Nov 19": a day as the files of the demo workspace write it. */
  static withWeekday(day: string): string {
    return Days.written(day, { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', '');
  }

  /** "Nov 19, 2026". */
  static withYear(day: string): string {
    return Days.written(day, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  /** The day that is `count` days after a day. */
  static later(day: string, count: number): string {
    const date = Days.dateOf(day);
    date.setUTCDate(date.getUTCDate() + count);
    return date.toISOString().slice(0, 10);
  }

  private static written(day: string, parts: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat('en-US', { ...parts, timeZone: 'UTC' }).format(Days.dateOf(day));
  }

  private static dateOf(day: string): Date {
    return new Date(`${day}T00:00:00Z`);
  }
}
