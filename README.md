# HuskyLens 2 かお・きもち・しせん モニター（IoT概論）

HuskyLens 2 の **顔の向き・表情・視線** を micro:bit V2 が読み取り、Bluetooth Low Energy（BLE）で iPad に送って、
Bluefy ブラウザで開いた `index.html` に **1画面で** 分かりやすく表示する教材です（iPad の縦・横どちらでも1画面）。

- 画面（GitHub Pages）: https://yuukiokamiya.github.io/microbit-huskylens2-ble/
- HuskyLens 2 ファームウェア 1.4.2、拡張機能 [pxt-DFRobot_HuskyLensV2](https://github.com/yuukiokamiya/pxt-DFRobot_HuskyLensV2) v1.3.0

| ファイル | 内容 |
|---|---|
| `main.ts` | micro:bit 用 MakeCode プログラム |
| `pxt.json` | MakeCode のプロジェクト設定（拡張機能 bluetooth / huskylens2、No Pairing 設定ずみ） |
| `index.html` | iPad（Bluefy）用の表示画面。1ファイルで動き、外部ライブラリは使いません |

## 1. micro:bit 側の準備

1. https://makecode.microbit.org/ →「読み込む」→「URL から読み込む」に
   `https://github.com/yuukiokamiya/microbit-huskylens2-ble` を入れる
   （拡張機能と「No Pairing Required」の設定が入った状態で開きます）
2. ダウンロードして micro:bit **V2** に書き込む

つなぎ方: micro:bit ＋ mShield ＋ HuskyLens 2（I2C ケーブルで mShield 右下の I2C 端子へ）。最後にモバイルバッテリーで電源を入れる。

書き込むと LED に **5文字の名前**（例: `ZAVET`）が流れたあと ◆ が出ます。iPad ではこの名前を選びます。
HuskyLens 2 では「顔の向き・表情・視線」の3つのアルゴリズムが同時に動きます。

## 2. iPad での使い方

1. **Bluefy – Web BLE Browser** で上の URL を開く（iPad の設定アプリではペアリングしない）
2. 「接続する」→ 自分の micro:bit の名前を選ぶ
3. カメラに顔を向けると、「顔の向き」「きもち」「視線」が動きます
4. **顔の向き**：正面を向いて「いまを正面に」を押すと、そこが 0° になります（ダブルタップで元にもどす）。
   顔を右に向けたのに画面が左に動くときは「左右を反対に」、上下が逆なら「上下を反対に」にチェック（iPad に保存）
5. **視線の確かめ**：「確かめをはじめる」（または micro:bit の A+B）→ 正面・右・左・上・下を順に見ると、視線の向きがその人に合います

micro:bit がなくても「デモ」ボタンで画面の動きを確認できます（PC の Chrome でも開けます）。

## 3. 通信の中身

| 向き | メッセージ | 意味 |
|---|---|---|
| micro:bit → iPad | `H,顔あり,左右,上下,かたむき,表情ID,視線あり,角度,長さ` | 読み取るたび。左右=yaw・上下=pitch・かたむき=roll（度）／表情ID: 0=なし 1=怒り 2=嫌悪 3=恐れ 4=喜び 5=ふつう 6=悲しみ 7=驚き |
| micro:bit → iPad | `C,S` `C,P,向き` `C,R,向き,角度,長さ,回数` `C,E` | 視線の確かめ（向き: F 正面 R 右 L 左 U 上 D 下） |
| iPad → micro:bit | `CAL` | A+B ボタンと同じ（視線の確かめ） |

視線の確かめは、micro:bit の「ずっと」の中で実行します（HuskyLens との I2C 通信が混ざらないように）。
