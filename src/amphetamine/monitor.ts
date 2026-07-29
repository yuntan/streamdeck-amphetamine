/**
 * セッションの状態をポーリングして、購読しているキーへ配信する。
 *
 * Amphetamine は状態変化を通知しないので定期的に問い合わせるしかない。
 * `osascript` の起動は安くないため、キーが 1 つも表示されていない間は止める
 * （spec/amphetamine-switch.md 5.2）。
 */

import { POLL_INTERVAL_MS } from "../constants.js";
import { AmphetamineClient } from "./client.js";

/** `unknown` は「問い合わせられなかった」。止まっている状態とは区別する。 */
export type SessionState = "on" | "off" | "unknown";

export type SessionStateListener = (state: SessionState) => void;

export type SessionMonitorOptions = {
  client?: AmphetamineClient;
  intervalMs?: number;
  /** 詳細ログの出力先。ユーザー向けメッセージではない。 */
  log?: (message: string, error?: unknown) => void;
};

export class SessionMonitor {
  readonly #client: AmphetamineClient;
  readonly #intervalMs: number;
  readonly #log: SessionMonitorOptions["log"];
  readonly #listeners = new Set<SessionStateListener>();
  #state: SessionState = "unknown";
  #timer: ReturnType<typeof setInterval> | null = null;

  constructor(options: SessionMonitorOptions = {}) {
    this.#client = options.client ?? new AmphetamineClient();
    this.#intervalMs = options.intervalMs ?? POLL_INTERVAL_MS;
    this.#log = options.log;
  }

  get state(): SessionState {
    return this.#state;
  }

  /**
   * 状態を購読する。登録直後に現在の状態が 1 回渡り、続けて最新の値を読みに行く。
   * 返り値を呼ぶと解除され、購読者が居なくなればポーリングも止まる。
   */
  subscribe(listener: SessionStateListener): () => void {
    this.#listeners.add(listener);
    listener(this.#state);

    if (this.#timer === null) {
      this.#timer = setInterval(() => void this.refresh(), this.#intervalMs);
      void this.refresh();
    }

    return () => {
      this.#listeners.delete(listener);
      if (this.#listeners.size === 0) {
        this.stop();
      }
    };
  }

  /** 次のポーリングを待たずに読み直す。キーを押した直後に使う。 */
  async refresh(): Promise<SessionState> {
    try {
      this.#setState((await this.#client.isSessionActive()) ? "on" : "off");
    } catch (error) {
      this.#log?.("Amphetamine の状態を取得できません", error);
      this.#setState("unknown");
    }
    return this.#state;
  }

  /** ポーリングを止める。購読者が居なくなったときに呼ばれる。 */
  stop(): void {
    if (this.#timer !== null) {
      clearInterval(this.#timer);
      this.#timer = null;
    }
  }

  /** 値が変わったときだけ通知する。 */
  #setState(next: SessionState): void {
    if (next === this.#state) {
      return;
    }
    this.#state = next;
    for (const listener of [...this.#listeners]) {
      listener(next);
    }
  }
}
