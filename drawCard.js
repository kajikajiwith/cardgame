// まずカード定義を呼び出す。
const deck = require("./deck");

// カードをかぶりなしで5枚引く
function drawCard() {
    // デッキをコピー（元のdeckを壊さないため）
    let shuffled = [...deck];

    // Fisher–Yates シャッフル
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    // 先頭から5枚取得
    return shuffled.slice(0, 5);
}

module.exports = { drawCard };

//filterとは
// 配列の中から条件が合うものだけを集め、新しい配列を作ること

