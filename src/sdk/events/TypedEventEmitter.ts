export type EventListener<T> = (payload: T) => void;

export class TypedEventEmitter<Events extends object> {
  private readonly listeners = new Map<keyof Events, Set<EventListener<never>>>();
  private readonly onListenerError: (error: unknown, event: keyof Events) => void;

  public constructor(onListenerError?: (error: unknown, event: keyof Events) => void) {
    this.onListenerError =
      onListenerError ??
      ((error, event) => {
        console.error(`[rosikball-sdk] A "${String(event)}" listener threw an error.`, error);
      });
  }

  public on<K extends keyof Events>(event: K, listener: EventListener<Events[K]>): () => void {
    let group = this.listeners.get(event);
    if (!group) {
      group = new Set();
      this.listeners.set(event, group);
    }
    group.add(listener as EventListener<never>);
    return () => {
      this.off(event, listener);
    };
  }

  public off<K extends keyof Events>(event: K, listener: EventListener<Events[K]>): void {
    const group = this.listeners.get(event);
    if (!group) return;
    group.delete(listener as EventListener<never>);
    if (group.size === 0) this.listeners.delete(event);
  }

  public emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    const group = this.listeners.get(event);
    if (!group) return;
    for (const listener of [...group]) {
      try {
        (listener as EventListener<Events[K]>)(payload);
      } catch (error) {
        this.onListenerError(error, event);
      }
    }
  }

  public removeAllListeners(): void {
    this.listeners.clear();
  }
}
