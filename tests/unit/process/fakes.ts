import type { ChildProcess } from "node:child_process";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";

export class FakeChild extends EventEmitter {
  public connected = true;
  public exitCode: number | null = null;
  public signalCode: NodeJS.Signals | null = null;
  public readonly stdout = new PassThrough();
  public readonly stderr = new PassThrough();
  public readonly sent: unknown[] = [];
  public readonly kills: Array<NodeJS.Signals | number | undefined> = [];
  public onKill: ((signal: NodeJS.Signals | number | undefined) => void) | null = null;

  public send(message: unknown): boolean {
    this.sent.push(message);
    return true;
  }

  public kill(signal?: NodeJS.Signals | number): boolean {
    this.kills.push(signal);
    this.onKill?.(signal);
    return true;
  }

  public exit(code: number | null = 0, signal: NodeJS.Signals | null = null): void {
    if (this.exitCode !== null || this.signalCode !== null) return;
    this.exitCode = code;
    this.signalCode = signal;
    this.connected = false;
    this.emit("exit", code, signal);
  }

  public asChildProcess(): ChildProcess {
    return this as unknown as ChildProcess;
  }
}
