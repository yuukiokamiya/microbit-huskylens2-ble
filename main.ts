/**
 * HuskyLens 2 の「顔認識・表情・視線」を micro:bit から iPad（Bluefy）へ BLE で送るプログラム
 * （HUSKYLENS 2 ファームウェア 1.4.2）
 *
 * 必要なもの
 *   - micro:bit V2 ＋ mShield ＋ HuskyLens 2（I2C ケーブルで mShield 右下の I2C 端子へ）
 *   - 拡張機能: bluetooth と https://github.com/yuukiokamiya/pxt-DFRobot_HuskyLensV2 （v1.3.0 以降）
 *   - 歯車 →「プロジェクトの設定」→「No Pairing Required」
 *     （このリポジトリを MakeCode の「読み込む」→「URL から読み込む」で開けば、設定ずみ）
 *
 * micro:bit → iPad（1行＝1メッセージ）
 *   H,顔ID,表情ID,視線あり,角度,長さ   … 読み取るたびに送る（例: H,1,4,1,315,82）
 *       顔ID: -1=顔なし, 0=しらない人, 1以上=学習した顔
 *       表情ID: 0=なし, 1=怒り 2=嫌悪 3=恐れ 4=喜び 5=ふつう 6=悲しみ 7=驚き
 *       視線あり: 1 か 0
 *   L,ID          … 顔を学習した
 *   X             … 学習した顔を全部忘れた
 *   C,S / C,E     … 視線の確かめ 開始 / 終了
 *   C,P,向き      … 「この向きを見て」の合図（向き: F=正面 R=右 L=左 U=上 D=下）
 *   C,R,向き,角度,長さ,回数 … その向きを見ていたときの角度と長さ（平均）
 *
 * iPad → micro:bit
 *   LEARN（＝Aボタン） / FORGET（＝Bボタン） / CAL（＝A+Bボタン）
 *
 * ボタンや iPad からの命令は pending に入れておき、「ずっと」の中で順番に実行する。
 * （HuskyLens との I2C 通信が同時に2つ走って混ざらないようにするため）
 */

// 視線の確かめ: 3秒見てもらい、その間の角度（平均）と長さ（平均）を記録して iPad に送る
function measureGaze (label: string, code: string, arrow: number) {
    if (arrow < 0) {
        basic.showIcon(IconNames.SmallDiamond)
    } else {
        basic.showArrow(arrow)
    }
    send("C,P," + code)
    huskylens2.clearText()
    huskylens2.showText(
    huskylens2.setRGB(255, 255, 0),
    huskylens2.FontSize.Font24,
    10,
    10,
    "" + label + "を見てください"
    )
    basic.pause(2000)
    sx = 0
    sy = 0
    sl = 0
    n = 0
    t0 = control.millis()
    while (control.millis() - t0 < 3000) {
        huskylens2.requestEyeGazeData()
        if (huskylens2.eyeGazeDetected()) {
            a = huskylens2.nearestEyeGaze(huskylens2.EyeGazeProperty.Angle)
            l = huskylens2.nearestEyeGaze(huskylens2.EyeGazeProperty.Length)
            // 角度は 0°と360°がつながっているので、cos と sin で平均する
            sx += Math.cos(a * Math.PI / 180)
            sy += Math.sin(a * Math.PI / 180)
            sl += l
            n += 1
        }
        basic.pause(100)
    }
    avgA = -1
    avgL = -1
    if (n > 0) {
        avgA = Math.round(Math.atan2(sy, sx) * 180 / Math.PI)
        if (avgA < 0) {
            avgA += 360
        }
        avgL = Math.round(sl / n)
    }
    serial.writeLine("CAL " + code + " angle=" + avgA + " length=" + avgL + " n=" + n)
    send("C,R," + code + "," + avgA + "," + avgL + "," + n)
    huskylens2.showText(
    huskylens2.setRGB(0, 255, 255),
    huskylens2.FontSize.Font24,
    10,
    40,
    "" + label + ": " + avgA + "度 " + avgL
    )
    basic.pause(1500)
}
// つながっているときだけ iPad に1行送る
function send (text: string) {
    if (connected) {
        bluetooth.uartWriteLine(text)
    }
}
// 表情の ID で LED のアイコンを変える
function showEmotionIcon (id: number) {
    if (id == 1) {
        basic.showIcon(IconNames.Angry)
    } else if (id == 2) {
        basic.showIcon(IconNames.Confused)
    } else if (id == 3) {
        basic.showIcon(IconNames.Ghost)
    } else if (id == 4) {
        basic.showIcon(IconNames.Happy)
    } else if (id == 5) {
        basic.showIcon(IconNames.Meh)
    } else if (id == 6) {
        basic.showIcon(IconNames.Sad)
    } else if (id == 7) {
        basic.showIcon(IconNames.Surprised)
    } else {
        basic.clearScreen()
    }
}
// 表情の ID（1〜7）を日本語にする
function emotionName (id: number) {
    if (id == 1) {
        return "怒り"
    }
    if (id == 2) {
        return "嫌悪"
    }
    if (id == 3) {
        return "恐れ"
    }
    if (id == 4) {
        return "喜び"
    }
    if (id == 5) {
        return "ふつう"
    }
    if (id == 6) {
        return "悲しみ"
    }
    if (id == 7) {
        return "驚き"
    }
    return "-"
}
// pending に入っている命令を1つ実行する
function runCommand (cmd: string) {
    if (cmd == "LEARN") {
        huskylens2.learnObjectAtCenter(huskylens2.AlgorithmLearnObjectAtCenter.AlgorithmFaceRecognition)
        learnedId = huskylens2.getLearnedId()
        send("L," + learnedId)
        basic.showString("L" + learnedId)
    } else if (cmd == "FORGET") {
        huskylens2.forgetAllIds(huskylens2.Algorithm.AlgorithmFaceRecognition)
        send("X")
        basic.showIcon(IconNames.No)
        basic.pause(500)
    } else if (cmd == "CAL") {
        serial.writeLine("CAL start")
        send("C,S")
        measureGaze("正面", "F", -1)
        measureGaze("右", "R", ArrowNames.East)
        measureGaze("左", "L", ArrowNames.West)
        measureGaze("上", "U", ArrowNames.North)
        measureGaze("下", "D", ArrowNames.South)
        serial.writeLine("CAL end")
        send("C,E")
        huskylens2.clearText()
        lastScreen = ""
    }
    lastEmotion = -1
}
input.onButtonPressed(Button.A, function () {
    pending = "LEARN"
})
input.onButtonPressed(Button.B, function () {
    pending = "FORGET"
})
input.onButtonPressed(Button.AB, function () {
    pending = "CAL"
})
bluetooth.onUartDataReceived(serial.delimiters(Delimiters.NewLine), function () {
    msg = bluetooth.uartReadUntil(serial.delimiters(Delimiters.NewLine))
    if (msg == "LEARN" || msg == "FORGET" || msg == "CAL") {
        pending = msg
    }
})
bluetooth.onBluetoothConnected(function () {
    connected = true
    basic.showIcon(IconNames.Yes)
    lastEmotion = -1
})
bluetooth.onBluetoothDisconnected(function () {
    connected = false
    basic.showIcon(IconNames.Diamond)
    lastEmotion = -1
})
// 顔・表情・視線を1回読んで、LED・画面・シリアル・iPad に出す
function update () {
    // 1. 顔認識: だれか（学習した顔なら ID 1 以上）
    huskylens2.getResultFaceRecognition()
    if (huskylens2.availableFaceRecognition()) {
        faceId = huskylens2.cachedCenterResult(huskylens2.BasePropertyId.Id)
        if (faceId > 0) {
            who = "ID" + faceId
        } else {
            who = "しらない人"
        }
    } else {
        faceId = -1
        who = "-"
    }
    // 2. 表情: ID 1〜7
    huskylens2.getResultEmotionRecognition()
    if (huskylens2.availableEmotionRecognition()) {
        emotionId = huskylens2.cachedCenterEmotionResult(huskylens2.BasePropertyId.Id)
    } else {
        emotionId = 0
    }
    feeling = emotionName(emotionId)
    // 3. 視線: 投影した角度と長さ
    huskylens2.requestEyeGazeData()
    gazeOk = 0
    if (huskylens2.eyeGazeDetected()) {
        gazeOk = 1
        gazeAngle = huskylens2.nearestEyeGaze(huskylens2.EyeGazeProperty.Angle)
        gazeLength = huskylens2.nearestEyeGaze(huskylens2.EyeGazeProperty.Length)
        gazeText = "" + gazeAngle + "度 " + gazeLength
    } else {
        gazeText = "-"
    }
    // iPad へ（英数字だけの短い1行にする）
    send("H," + faceId + "," + emotionId + "," + gazeOk + "," + gazeAngle + "," + gazeLength)
    // LED: 表情が変わったときだけアイコンを変える
    if (emotionId != lastEmotion) {
        showEmotionIcon(emotionId)
        lastEmotion = emotionId
    }
    // HuskyLens の画面: 内容が変わっていて、前に書いてから1秒以上たったときだけ書き直す
    // （文字の書き込みは通信に時間がかかるので、毎回やると全体が遅くなる）
    if ("" + who + feeling + gazeText != lastScreen && control.millis() - lastDraw > 1000) {
        huskylens2.clearText()
        huskylens2.showText(
        huskylens2.setRGB(255, 255, 0),
        huskylens2.FontSize.Font24,
        10,
        10,
        "だれ: " + who
        )
        huskylens2.showText(
        huskylens2.setRGB(0, 255, 255),
        huskylens2.FontSize.Font24,
        10,
        40,
        "表情: " + feeling
        )
        huskylens2.showText(
        huskylens2.setRGB(255, 128, 255),
        huskylens2.FontSize.Font24,
        10,
        70,
        "視線: " + gazeText
        )
        lastScreen = "" + who + feeling + gazeText
        lastDraw = control.millis()
    }
    serial.writeLine("face=" + faceId + " emotion=" + emotionId + " gaze=" + gazeAngle + "," + gazeLength + " t=" + control.millis())
}
let cmd = ""
let msg = ""
let learnedId = 0
let lastDraw = 0
let gazeText = ""
let gazeLength = 0
let gazeAngle = 0
let gazeOk = 0
let feeling = ""
let emotionId = 0
let who = ""
let faceId = 0
let lastScreen = ""
let avgL = 0
let avgA = 0
let n = 0
let sl = 0
let sy = 0
let sx = 0
let l = 0
let a = 0
let t0 = 0
let pending = ""
let connected = false
let lastEmotion = -1
// BLE の UART サービスを始めて、自分の名前（5文字）を出す → iPad で同じ名前を選ぶ
bluetooth.startUartService()
basic.showString(control.deviceName())
// HuskyLens 2 とつなぎ、3つのアルゴリズムを同時に動かす
huskylens2.I2CInit()
huskylens2.setMultiAlgorithm3(huskylens2.Algorithm.AlgorithmFaceRecognition, huskylens2.Algorithm.AlgorithmEmotionRecognition, huskylens2.Algorithm.AlgorithmGazeRecognition)
huskylens2.setMultiAlgorithmRatio3(1, 1, 1)
basic.showIcon(IconNames.Diamond)
basic.forever(function () {
    if (pending != "") {
        cmd = pending
        pending = ""
        runCommand(cmd)
    } else {
        update()
    }
    basic.pause(100)
})
