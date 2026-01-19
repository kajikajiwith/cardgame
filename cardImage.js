const { createCanvas, loadImage } = require("canvas");
const { AttachmentBuilder } = require("discord.js");
const path = require("path");
const deck = require("./deck");

async function generateCardImage(playerCards, enemyCard) {
    console.log("=== generateCardImage 呼び出し ===");
    console.log("playerCards:", playerCards);
    console.log("enemyCard:", enemyCard);

    // ---------- 防御チェック ----------
    if (!Array.isArray(playerCards) || playerCards.length < 1 || playerCards.length > 4) {
        throw new Error("playerCards はカード1〜4枚の配列である必要があります");
    }

    if (!Array.isArray(enemyCard) || enemyCard.length < 1 || enemyCard.length > 4) {
        throw new Error("enemyCard はカード1〜4枚の配列である必要があります");
    }
    // ----------------------------------

    const canvas = createCanvas(800, 600);
    const ctx = canvas.getContext("2d");

    // 背景画像
    const backgroundPath = path.resolve(__dirname, "cards", "images.png");
    console.log("backgroundPath:", backgroundPath);

    const background = await loadImage(backgroundPath);
    ctx.drawImage(background, 0, 0, 800, 600);

    // プレイヤーカード画像パス
    const playerCardPaths = playerCards.map(card => path.resolve(__dirname, "cards", card.image));
    const enemyCardPaths = enemyCard.map(card => path.resolve(__dirname, "cards", card.image));

    console.log("playerCardPaths:", playerCardPaths);
    console.log("enemyCardPaths:", enemyCardPaths);

    const playerImages = await Promise.all(playerCardPaths.map(p => loadImage(p)));
    const enemyImages = await Promise.all(enemyCardPaths.map(p => loadImage(p)));

    // ---------- 縦横比を保って描画 ----------
    function drawImageKeepAspect(ctx, img, x, y, maxW, maxH) {
        const ratio = Math.min(maxW / img.width, maxH / img.height);
        const w = img.width * ratio;
        const h = img.height * ratio;
        const offsetX = x + (maxW - w) / 2;
        const offsetY = y + (maxH - h) / 2;
        ctx.drawImage(img, offsetX, offsetY, w, h);
    }

    function drawCardHp(ctx, hp, x, y) {
        ctx.font = "14px sans-serif";
        ctx.fillStyle = "#000000";
        ctx.textAlign = "center";
        ctx.fillText(`HP:${hp}`, x + 75, y + 115);
    }

    const startY = 80;
    const cardGapY = 130;

    // プレイヤー側（縦に並べる）
    const playerX = 80;
    playerImages.forEach((img, i) => {
        const y = startY + i * cardGapY;
        drawImageKeepAspect(ctx, img, playerX, y, 150, 120);
        drawCardHp(ctx, playerCards[i].hp, playerX, y);
    });

    // 敵側（縦に並べる）
    const enemyX = 570;
    enemyImages.forEach((img, i) => {
        const y = startY + i * cardGapY;
        drawImageKeepAspect(ctx, img, enemyX, y, 150, 120);
        drawCardHp(ctx, enemyCard[i].hp, enemyX, y);
    });

    // --------------------------------------

     return canvas.toBuffer("image/png");
}

module.exports = generateCardImage;
