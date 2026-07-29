/**
 * プラグイン全体で共有する定数。
 *
 * 間隔やタイムアウトのハードコード値はここだけに置く
 * （spec/amphetamine-switch.md 6章「コーディング規約」）。
 */

export const PLUGIN_UUID = "com.github.yuntan.amphetamine";

export const ACTION_UUID_SESSION = `${PLUGIN_UUID}.session`;

/**
 * 状態を問い合わせる間隔。Amphetamine は状態変化を通知しないためポーリングする。
 * `osascript` の起動が 1 回あたり数十 ms かかるので、体感の追随と負荷の折り合いで 3 秒。
 */
export const POLL_INTERVAL_MS = 3_000;

/** `osascript` 1 回の待ち時間の上限。 */
export const OSASCRIPT_TIMEOUT_MS = 5_000;

/** manifest の States の並びに対応する。 */
export const KEY_STATE_OFF = 0;
export const KEY_STATE_ON = 1;
