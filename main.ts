/**
 * HuskyLens 2 の「顔の向き・表情・視線」を micro:bit から iPad / iPhone（Bluefy）へ BLE で送るプログラム
 * （HUSKYLENS 2 ファームウェア 1.4.2）
 *
 * 必要なもの
 *   - micro:bit V2 ＋ mShield ＋ HuskyLens 2（I2C ケーブルで mShield 右下の I2C 端子へ）
 *   - 拡張機能: bluetooth と https://github.com/yuukiokamiya/pxt-DFRobot_HuskyLensV2 （v1.3.0 以降）
 *   - 歯車 →「プロジェクトの設定」→「No Pairing Required」
 *     （このリポジトリを MakeCode の「読み込む」→「URL から読み込む」で開けば、設定ずみ）
 *
 * micro:bit → iPad（1行＝1メッセージ）
 *   H,顔あり,左右,上下,かたむき,表情ID,視線あり,角度,長さ … 読み取るたびに送る
 *       例: H,1,-12,5,3,4,1,315,82
 *       顔あり / 視線あり: 1 か 0
 *       左右（yaw）・上下（pitch）・かたむき（roll）: 顔の向きの角度（度）
 *       表情ID: 0=なし, 1=怒り 2=嫌悪 3=恐れ 4=喜び 5=ふつう 6=悲しみ 7=驚き
 *       角度・長さ: 視線を投影した角度（0〜359°）と長さ
 */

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
// 顔の向き・表情・視線を1回読んで、LED・画面・シリアル・iPad に出す
function update () {
    // 1. 顔の向き: 左右（yaw）・上下（pitch）・かたむき（roll）の角度
    huskylens2.requestFaceOrientationData()
    faceOk = 0
    if (huskylens2.faceOrientationDetected()) {
        faceOk = 1
        yaw = huskylens2.nearestFaceOrientation(huskylens2.FaceOrientationProperty.Yaw)
        pitch = huskylens2.nearestFaceOrientation(huskylens2.FaceOrientationProperty.Pitch)
        roll = huskylens2.nearestFaceOrientation(huskylens2.FaceOrientationProperty.Roll)
        faceText = "" + yaw + " / " + pitch + " / " + roll
    } else {
        faceText = "-"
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
    // iPad へ（英数字だけの1行にする）
    send("H," + faceOk + "," + yaw + "," + pitch + "," + roll + "," + emotionId + "," + gazeOk + "," + gazeAngle + "," + gazeLength)
    // LED: 表情が変わったときだけアイコンを変える
    if (emotionId != lastEmotion) {
        showEmotionIcon(emotionId)
        lastEmotion = emotionId
    }
    // HuskyLens の画面: 内容が変わっていて、前に書いてから1秒以上たったときだけ書き直す
    // （文字の書き込みは通信に時間がかかるので、毎回やると全体が遅くなる）
    if ("" + faceText + feeling + gazeText != lastScreen && control.millis() - lastDraw > 1000) {
        huskylens2.clearText()
        huskylens2.showText(
        huskylens2.setRGB(255, 255, 0),
        huskylens2.FontSize.Font24,
        10,
        10,
        "向き: " + faceText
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
        lastScreen = "" + faceText + feeling + gazeText
        lastDraw = control.millis()
    }
    serial.writeLine("face=" + faceOk + " yaw=" + yaw + " pitch=" + pitch + " roll=" + roll + " emotion=" + emotionId + " gaze=" + gazeAngle + "," + gazeLength + " t=" + control.millis())
}
let lastDraw = 0
let gazeText = ""
let gazeLength = 0
let gazeAngle = 0
let gazeOk = 0
let feeling = ""
let emotionId = 0
let faceText = ""
let roll = 0
let pitch = 0
let yaw = 0
let faceOk = 0
let lastScreen = ""
let connected = false
let lastEmotion = -1
// BLE の UART サービスを始めて、自分の名前（5文字）を出す → iPad で同じ名前を選ぶ
bluetooth.startUartService()
basic.showString(control.deviceName())
// HuskyLens 2 とつなぎ、3つのアルゴリズム（顔の向き・表情・視線）を同時に動かす
huskylens2.I2CInit()
huskylens2.setMultiAlgorithm3(huskylens2.Algorithm.AlgorithmFaceOrientation, huskylens2.Algorithm.AlgorithmEmotionRecognition, huskylens2.Algorithm.AlgorithmGazeRecognition)
huskylens2.setMultiAlgorithmRatio3(1, 1, 1)
basic.showIcon(IconNames.Diamond)
basic.forever(function () {
    update()
    basic.pause(100)
})
