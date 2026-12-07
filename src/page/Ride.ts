import type { DemoReview } from '../build/DemoSnapshot.ts';

/** The ride of the example, minute by minute: easy minutes, and the minutes of its intervals. */
export class Ride {
  readonly minutes: number;
  /** The minute at which each interval starts, and the minute at which it ends. */
  readonly intervals: { from: number; to: number }[];
  private readonly review: DemoReview;

  constructor(review: DemoReview) {
    const plan = review.plan;
    this.review = review;
    this.minutes = review.minutes;
    this.intervals = Array.from({ length: plan.repeats }, (_, index) => {
      const from = plan.warmUp + index * (plan.minutes + plan.rest);
      return { from, to: from + plan.minutes };
    });
  }

  /**
   * What the copy says about the ride, each value by its name. The plan is
   * `{repeats}` x `{interval_minutes}` min between `{low}` and `{high}` W.
   * The ride of `{ride_day}` has `{ride_minutes}` minutes. Interval 1 came to
   * `{power_1}` W and `{heart_rate_1}` bpm, and so on to interval `{last}`.
   * The review changes the ride of `{next_day}`, in week `{next_week}` of the
   * block, to `{next_workout}`.
   */
  get values(): Record<string, string | number> {
    const { plan, intervals, next, rideDay } = this.review;
    const measured = intervals.flatMap((interval, index) => [
      [`power_${index + 1}`, interval.power],
      [`heart_rate_${index + 1}`, interval.heartRate],
    ]);
    return {
      repeats: plan.repeats,
      interval_minutes: plan.minutes,
      low: plan.low,
      high: plan.high,
      ride_day: rideDay.replace(/^[A-Z][a-z]{2} /, ''),
      ride_minutes: this.minutes,
      last: intervals.length,
      ...Object.fromEntries(measured),
      next_day: next.day,
      next_week: next.week,
      next_workout: next.workout,
    };
  }

  /** Whether a minute of the ride is a minute of an interval. The first minute is minute 0. */
  isHardMinute(minute: number): boolean {
    return this.intervals.some((interval) => minute >= interval.from && minute < interval.to);
  }
}
