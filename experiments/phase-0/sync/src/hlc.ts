/** Hybrid logical clock encoded so that string order equals causal order. */
export interface Stamp {
  millis: number;
  counter: number;
}

export const parse = (hlc: string): Stamp => {
  const [millis, counter] = hlc.split('-');
  return { millis: Number(millis), counter: Number(counter) };
};

export class HybridClock {
  private last: Stamp = { millis: 0, counter: 0 };

  constructor(
    private readonly deviceId: string,
    private readonly now: () => number,
  ) {}

  tick(): string {
    const wall = this.now();
    this.last =
      wall > this.last.millis
        ? { millis: wall, counter: 0 }
        : { millis: this.last.millis, counter: this.last.counter + 1 };
    return this.encode();
  }

  observe(hlc: string): void {
    const seen = parse(hlc);
    if (seen.millis > this.last.millis || (seen.millis === this.last.millis && seen.counter > this.last.counter)) {
      this.last = seen;
    }
  }

  /** Forget a clock value the server refused, so corrected operations can be re-stamped. */
  reset(): void {
    this.last = { millis: 0, counter: 0 };
  }

  private encode(): string {
    const millis = String(this.last.millis).padStart(15, '0');
    const counter = String(this.last.counter).padStart(6, '0');
    return `${millis}-${counter}-${this.deviceId}`;
  }
}
