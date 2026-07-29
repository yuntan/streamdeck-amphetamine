/**
 * プラグインのエントリポイント。
 *
 * 状態のポーリングはプラグインプロセスに 1 つだけ持ち、全キーで共有する。
 */

import streamDeck from "@elgato/streamdeck";

import { Session } from "./actions/session.js";
import { SessionMonitor } from "./amphetamine/monitor.js";

const monitor = new SessionMonitor({
  log: (message, error) =>
    error === undefined ? streamDeck.logger.info(message) : streamDeck.logger.warn(message, error),
});

streamDeck.actions.registerAction(new Session(monitor));

await streamDeck.connect();
