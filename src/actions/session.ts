/**
 * セッションのオンオフキー。
 *
 * 押すと Amphetamine の無期限セッションを入切し、稼働中かどうかを見た目で示す。
 */

import streamDeck, {
  action,
  SingletonAction,
  type KeyAction,
  type KeyDownEvent,
  type WillAppearEvent,
  type WillDisappearEvent,
} from "@elgato/streamdeck";

import { AmphetamineClient } from "../amphetamine/client.js";
import type { SessionMonitor, SessionState } from "../amphetamine/monitor.js";
import { ACTION_UUID_SESSION, KEY_STATE_OFF, KEY_STATE_ON } from "../constants.js";

@action({ UUID: ACTION_UUID_SESSION })
export class Session extends SingletonAction {
  readonly #client: AmphetamineClient;
  readonly #monitor: SessionMonitor;
  /** 表示中のキーの購読解除。`onWillDisappear` で必ず呼ぶ。 */
  readonly #unsubscribes = new Map<string, () => void>();

  constructor(monitor: SessionMonitor, client: AmphetamineClient = new AmphetamineClient()) {
    super();
    this.#monitor = monitor;
    this.#client = client;
  }

  override onWillAppear(ev: WillAppearEvent): void {
    if (!ev.action.isKey()) {
      return;
    }

    const key = ev.action;
    this.#unsubscribes.set(
      key.id,
      this.#monitor.subscribe((state) => void render(key, state)),
    );
  }

  override onWillDisappear(ev: WillDisappearEvent): void {
    this.#unsubscribes.get(ev.action.id)?.();
    this.#unsubscribes.delete(ev.action.id);
  }

  /**
   * 押されたら、キャッシュではなくその場で読み直してから切り替える。
   * Amphetamine のメニューから操作された直後でも取り違えないため。
   */
  override async onKeyDown(ev: KeyDownEvent): Promise<void> {
    try {
      if (await this.#client.isSessionActive()) {
        await this.#client.endSession();
      } else {
        await this.#client.startSession();
      }
    } catch (error) {
      streamDeck.logger.error("Amphetamine のセッションを切り替えられません", error);
      await ev.action.showAlert();
    }

    // 成否にかかわらず実際の状態を読み直す。失敗しても表示だけはずらさない。
    await this.#monitor.refresh();
  }
}

/** 状態をキーの見た目に落とす。`unknown` は「切」と混ぜない。 */
async function render(key: KeyAction, state: SessionState): Promise<void> {
  await key.setState(state === "on" ? KEY_STATE_ON : KEY_STATE_OFF);
  await key.setImage(state === "unknown" ? "imgs/keys/session-unknown" : undefined);
}
