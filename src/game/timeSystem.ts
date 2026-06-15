// E03-01: Infiltration Time System
// Game clock starts at 02:00, 2 real seconds = 1 game minute (2 min real = 1 hour game).
// Fires OnGameMinuteChanged and OnScheduleTriggered events.
// Butler schedule: every 30 game minutes starting at 02:10.

export interface TimeSchedule {
  id: string;
  triggerMinutesOfDay: number;
  /** If true, fires repeatedly every interval from first trigger */
  recurring?: boolean;
  intervalMinutes?: number;
}

export type TimeEventHandler = (clockMinutesOfDay: number, elapsedGameMinutes: number) => void;
export type ScheduleEventHandler = (scheduleId: string, clockMinutesOfDay: number) => void;

const START_CLOCK_HOUR = 2;
const START_CLOCK_MINUTE = 0;
const REAL_SECONDS_PER_GAME_MINUTE = 2; // 2 real seconds = 1 game minute

export class InfiltrationTimeSystem {
  private elapsedRealSeconds = 0;
  private elapsedGameMinutes = 0;
  private currentClockMinutesOfDay = START_CLOCK_HOUR * 60 + START_CLOCK_MINUTE; // 120
  private isRunning = false;
  private isPaused = false;
  private firedScheduleIds = new Set<string>();

  private schedules: TimeSchedule[] = [
    // Butler: first trigger at 02:10, then every 30 game minutes
    { id: "butler_night_toilet", triggerMinutesOfDay: 2 * 60 + 10, recurring: true, intervalMinutes: 30 },
  ];

  private onMinuteHandlers: TimeEventHandler[] = [];
  private onScheduleHandlers: ScheduleEventHandler[] = [];

  constructor() {
    this.startRun();
  }

  /** Register a schedule dynamically */
  addSchedule(id: string, triggerMinutesOfDay: number): void {
    this.schedules.push({ id, triggerMinutesOfDay });
  }

  /** Subscribe to OnGameMinuteChanged */
  onGameMinuteChanged(handler: TimeEventHandler): () => void {
    this.onMinuteHandlers.push(handler);
    return () => {
      const idx = this.onMinuteHandlers.indexOf(handler);
      if (idx >= 0) this.onMinuteHandlers.splice(idx, 1);
    };
  }

  /** Subscribe to OnScheduleTriggered */
  onScheduleTriggered(handler: ScheduleEventHandler): () => void {
    this.onScheduleHandlers.push(handler);
    return () => {
      const idx = this.onScheduleHandlers.indexOf(handler);
      if (idx >= 0) this.onScheduleHandlers.splice(idx, 1);
    };
  }

  startRun(): void {
    this.elapsedRealSeconds = 0;
    this.elapsedGameMinutes = 0;
    this.currentClockMinutesOfDay = START_CLOCK_HOUR * 60 + START_CLOCK_MINUTE;
    this.isRunning = true;
    this.isPaused = false;
    this.firedScheduleIds.clear();
  }

  resetRunTime(): void {
    this.elapsedRealSeconds = 0;
    this.elapsedGameMinutes = 0;
    this.currentClockMinutesOfDay = START_CLOCK_HOUR * 60 + START_CLOCK_MINUTE;
    this.firedScheduleIds.clear();
  }

  pause(): void {
    this.isPaused = true;
  }

  resume(): void {
    this.isPaused = false;
  }

  tick(deltaSeconds: number): void {
    if (!this.isRunning || this.isPaused) return;

    this.elapsedRealSeconds += deltaSeconds;

    // Calculate how many game minutes should have elapsed total
    const totalGameMinutes = Math.floor(this.elapsedRealSeconds / REAL_SECONDS_PER_GAME_MINUTE);

    // Advance minute by minute to avoid skipping schedules
    while (this.elapsedGameMinutes < totalGameMinutes) {
      this.elapsedGameMinutes++;
      this.currentClockMinutesOfDay = START_CLOCK_HOUR * 60 + START_CLOCK_MINUTE + this.elapsedGameMinutes;

      // Fire minute handlers
      for (const handler of this.onMinuteHandlers) {
        handler(this.currentClockMinutesOfDay, this.elapsedGameMinutes);
      }

      // Check schedules
      for (const schedule of this.schedules) {
        if (schedule.recurring && schedule.intervalMinutes) {
          // Recurring schedule: fire at first trigger and every interval after
          const firstTrigger = schedule.triggerMinutesOfDay;
          if (this.currentClockMinutesOfDay >= firstTrigger) {
            const elapsed = this.currentClockMinutesOfDay - firstTrigger;
            if (elapsed % schedule.intervalMinutes === 0) {
              // Generate unique key for this specific firing
              const fireKey = `${schedule.id}_${this.currentClockMinutesOfDay}`;
              if (!this.firedScheduleIds.has(fireKey)) {
                this.firedScheduleIds.add(fireKey);
                for (const handler of this.onScheduleHandlers) {
                  handler(schedule.id, this.currentClockMinutesOfDay);
                }
              }
            }
          }
        } else {
          // One-shot schedule
          if (
            this.currentClockMinutesOfDay === schedule.triggerMinutesOfDay &&
            !this.firedScheduleIds.has(schedule.id)
          ) {
            this.firedScheduleIds.add(schedule.id);
            for (const handler of this.onScheduleHandlers) {
              handler(schedule.id, this.currentClockMinutesOfDay);
            }
          }
        }
      }
    }
  }

  getFormattedTime(): string {
    const hours = Math.floor(this.currentClockMinutesOfDay / 60);
    const minutes = this.currentClockMinutesOfDay % 60;
    return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
  }

  getClockMinutesOfDay(): number {
    return this.currentClockMinutesOfDay;
  }

  getElapsedGameMinutes(): number {
    return this.elapsedGameMinutes;
  }
}

export const REAL_SECONDS_PER_GAME_MINUTE_EXPORT = REAL_SECONDS_PER_GAME_MINUTE;