export class SearchGate {
  private pending?: Promise<void>;
  private release?: () => void;
  private closed = false;
  pause() {
    if (!this.pending && !this.closed)
      this.pending = new Promise<void>((resolve) => {
        this.release = resolve;
      });
  }
  resume() {
    this.pending = undefined;
    this.release?.();
    this.release = undefined;
  }
  close() {
    this.closed = true;
    this.resume();
  }
  async wait() {
    while (this.pending) await this.pending;
    if (this.closed)
      throw Error("Resource search stopped when the planner closed.");
  }
}
