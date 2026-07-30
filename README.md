# streamdeck-amphetamine

macOS のスリープを抑止する [Amphetamine](https://apps.apple.com/app/amphetamine/id937984704) のセッションを、Stream Deck のキー 1 つで入切するプラグイン。メニューバーを開かなくても、今スリープを抑止しているかどうかがキーの見た目で分かる。

## 必要なもの

- macOS 12 以降、Stream Deck ソフトウェア 6.4 以降
- Amphetamine がインストールされていること
- **オートメーション権限**: 初回の押下時に「"Stream Deck" が "Amphetamine" を制御しようとしています」というダイアログが出るので許可する。拒否した場合はシステム設定 → プライバシーとセキュリティ → オートメーションから許可できる

## キーの見た目

| 見た目 | 意味 |
| --- | --- |
| 白いカプセル | セッションが動いている（スリープ抑止中） |
| 灰色の輪郭 | 動いていない |
| 赤い破線の `?` | Amphetamine に問い合わせられない（未起動・権限なしなど） |

Amphetamine のメニューバーから入切した場合も、3 秒以内にキーの表示が追随する。

タイトルは既定で「スリープ抑止」。Stream Deck アプリのタイトル欄で変えられる。既定のタイトルはキーを**新しく置いたとき**に入るので、すでに置いてあるキーには反映されない（置き直すか、手で入力する）。

## 仕様

- 押すたびに**無期限セッション**を開始 / 終了する。時間指定のセッションは扱わない
- 画面スリープ・スクリーンセーバーの扱いは Amphetamine 側の設定に従う（セッション開始前に現在値を読み取って引き継ぐ）
- キーが表示されていない間は状態の問い合わせを止める

## インストール（開発）

```sh
npm install
npm run build
npx streamdeck link com.github.yuntan.amphetamine.sdPlugin
npx streamdeck restart com.github.yuntan.amphetamine
```

ログは `com.github.yuntan.amphetamine.sdPlugin/logs/` に出る。

## 開発

```sh
npm test          # vitest
npm run build     # rollup
npm run validate  # streamdeck validate
```

仕様は [spec/amphetamine-switch.md](spec/amphetamine-switch.md)、実装計画は [tasks/plan.md](tasks/plan.md)。

Amphetamine は状態変化を通知しないので 3 秒間隔でポーリングしている。`start new session` のオプションは `{duration:0, interval:0, displaySleepAllowed:<bool>}` の 3 つを揃えて渡さないと `-10000` で失敗する。
