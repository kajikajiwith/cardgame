function cloneCard(card) {
    return { ...card };
}
const { doTurn } = require("./game");
const { drawCard } = require("./drawCard");
const { AttachmentBuilder } = require("discord.js");
const generateCardImage = require("./cardImage");

module.exports = async function cardGame(msg) {
    if (!msg.content.startsWith("!card")) return false;

    // カードを引く（かぶりなし5枚）
    const p1Cards = drawCard(); // 配列5枚
    const p2Cards = drawCard(); // 配列5枚

    if (!p1Cards || p1Cards.length < 2 || !p2Cards || p2Cards.length < 1) {
        await msg.channel.send("カード取得失敗");
        return true;
    }

    // デバック確認用
    console.log("デバック p1:", p1Cards);
    console.log("デバック p2:", p2Cards);

    // --- プレイヤーにカード選択させる ---
    let cardListText = "使うカードを1〜4枚選んでください（例: !select 1 3 4）\n";
    p1Cards.forEach((card, index) => {
        cardListText += `${index + 1}: ${card.name}\n`;
    });
    await msg.channel.send(cardListText);

    const selectFilter = m =>
        m.author.id === msg.author.id &&
        m.content.startsWith("!select");

    const selectCollected = await msg.channel.awaitMessages({
        filter: selectFilter,
        max: 1,
        time: 30000
    });

    if (selectCollected.size === 0) {
        await msg.channel.send("選択がタイムアウトしました。");
        return true;
    }

    const selectCommand = selectCollected.first().content;
    const parts = selectCommand.split(" ").slice(1).map(Number);

    // カードを配置するコマンドが間違っている場合の処理
    if (
        parts.length < 1 ||
        parts.length > 4 ||
        parts.some(n => isNaN(n) || n < 1 || n > p1Cards.length) ||
        new Set(parts).size !== parts.length
    ) {
        await msg.channel.send("無効な選択です。例: !select 1 3 4");
        return true;
    }

    const selectedCards = parts.map(i => p1Cards[i - 1]);

    // ===== ゲーム状態（state）を1つだけ作る =====
    const state = {
        p1: {
            cards: selectedCards.map(cloneCard),
            point: 0
        },
        p2: {
            cards: p2Cards
                .slice(0, Math.floor(Math.random() * 4) + 1)
                .map(cloneCard),
            point: 0
        },
        isFinished: false
    };

    // ---------- 初期配置画像を表示 ----------
    const startImageBuffer = await generateCardImage(
        state.p1.cards,
        state.p2.cards
    );

    const startAttachment = new AttachmentBuilder(startImageBuffer, {
        name: "start.png"
    });

    await msg.channel.send({
        content: "カード配置が完了しました。",
        files: [startAttachment]
    });

    // --- attackMap を先に生成（スキル数可変対応） ---
    const attackMap = [];
    state.p1.cards.forEach((card, i) => {
        if (card.skill1) attackMap.push({ cardIndex: i, skillKey: "skill1" });
        if (card.skill2) attackMap.push({ cardIndex: i, skillKey: "skill2" });
    });

    const playerCardNames = state.p1.cards.map(c => c.name).join(" / ");
    const enemyCardNames = state.p2.cards.map(c => c.name).join(" / ");

    let attackText =
        `バトル開始！\n` +
        `あなたのカード(HP)：${playerCardNames}(${state.p1.cards.map(c => c.hp ?? 0).join(" / ")})\n` +
        `相手のカード(HP)：${enemyCardNames}(${state.p2.cards.map(c => c.hp ?? 0).join(" / ")})\n` +
        `技を選んでください\n` +
        `--==《※ 攻撃コマンド例: !attack1 3（敵カード3番を攻撃）》==--\n`;

    attackMap.forEach((a, index) => {
        const card = state.p1.cards[a.cardIndex];
        const skill = card[a.skillKey];
        attackText += `!attack${index + 1}：${card.name} / ${skill.name}\n`;
    });

    await msg.channel.send(attackText);

    // プレイヤー入力のフィルター
    const filter = m =>
        m.author.id === msg.author.id &&
        m.content.startsWith("!attack");

    // ===== 関数定義 =====
    // 回復対象スキル処理を関数化
    async function selectOtherHealTargets(cardIndex, skill) {
        const healableCards = state.p1.cards
            .map((c, i) => ({ c, i }))
            .filter(({ c, i }) => i !== cardIndex);

        if (healableCards.length === 0) {
            await msg.channel.send("回復できるカードがないため回復はパスされます。");
            return [];
        }

        let healText = "回復するカードを選んでください（複数可、半角スペース区切り）:\n";
        healableCards.forEach(({ c, i }) => {
            healText += `[${i}] ${c.name} / HP: ${c.hp ?? 0}\n`;
        });
        await msg.channel.send(healText);

        const healFilter = m => m.author.id === msg.author.id;
        const healCollected = await msg.channel.awaitMessages({
            filter: healFilter,
            max: 1,
            time: 30000
        });

        if (healCollected.size === 0) {
            await msg.channel.send("回復対象選択タイムアウト。回復はパスされます。");
            return [];
        }

        return healCollected
            .first()
            .content.trim()
            .split(/\s+/)
            .map(Number)
            .filter(n => healableCards.some(h => h.i === n));
    }

    // プレイヤーターン処理
    async function handlePlayerTurn() {
        // ポイント加算
        state.p1.point += 60;
        state.p2.point += 60;

        // 入力待ち
        const collected = await msg.channel.awaitMessages({
            filter,
            max: 1,
            time: 60000
        });

        if (collected.size === 0) {
            await msg.channel.send("時間切れです。");
            return { finished: true };
        }

        const command = collected.first().content;
        const parts = command.replace("!attack", "").trim().split(" ").map(Number);
        const attackNumber = parts[0] - 1;
        // targetIndexの補正（1始まり→0始まり）
        const targetIndex = (parts[1] ?? 1) - 1;

        const attack = attackMap[attackNumber];
        if (!attack) {
            await msg.channel.send("不正なコマンドです。");
            return { finished: true };
        }

        // 範囲外チェック
        if (targetIndex < 0 || targetIndex >= state.p2.cards.length) {
            await msg.channel.send("攻撃対象のNPCカードが存在しません。ターンをスキップします。");
            return { finished: false, skip: true };
        }

        const playerCardIndex = attack.cardIndex;
        const playerSkillKey = attack.skillKey;
        let targetIndexes = [];
        const card = state.p1.cards[playerCardIndex];
        const skill = card[playerSkillKey];

        // 他者回復スキルの場合
        if (skill.effect?.type === "otherheal") {
            targetIndexes = await selectOtherHealTargets(playerCardIndex, skill);
        }

        return {
            finished: false,
            skip: false,
            playerCardIndex,
            playerSkillKey,
            targetIndex,
            targetIndexes,
            card,
            skill
        };
    }

    // 画像生成
    async function sendCardImage() {
        const imageBuffer = await generateCardImage(
            state.p1.cards,
            state.p2.cards
        );
        const attachment = new AttachmentBuilder(imageBuffer, { name: "turn.png" });
        return attachment;
    }

    // ログ出力
    async function sendBattleLog(result, playerCardIndex, playerSkillKey, targetIndex, card) {
        const playerTarget = targetIndex;
        const npcDamageLog = `${result.npcSkillName} → あなたのカード[${result.npcAttackTargetIndex + 1}] に ${result.npcDamage}ダメージ`;

        let otherHealLog = "";
        if (result.otherHealedIndexes && result.otherHealedIndexes.length > 0) {
            otherHealLog = "あなたが回復したカード: " +
                result.otherHealedIndexes.map(i => `${state.p1.cards[i].name}[${i + 1}]`).join(", ") +
                ` (+${card[playerSkillKey].effect.value ?? 0} HP)\n`;
        }
        if (result.npcOtherHealedIndex != null) {
            otherHealLog += `NPCが回復したカード: ${state.p2.cards[result.npcOtherHealedIndex].name}[${result.npcOtherHealedIndex + 1}] (+${card[playerSkillKey].effect.value ?? 0} HP)\n`;
        }

        const attachment = await sendCardImage();
        await msg.channel.send({
            content:
                `${result.playerSkillName} → 敵カード[${playerTarget + 1}] に ${result.playerDamage}ダメージ` +
                (result.isCoinHit ? "（coinによりダメージ追加！）" : "") + "\n" +
                `${npcDamageLog}\n${otherHealLog}\n` +
                `あなたのカードHP：${state.p1.cards.map(c => c.hp ?? 0).join(" / ")} / ポイント：${state.p1.point}\n` +
                `相手のカードHP：${state.p2.cards.map(c => c.hp ?? 0).join(" / ")} / ポイント：${state.p2.point}`,
            files: [attachment]
        });
    }

    // ===== メインループ =====
    while (!state.isFinished) {
        const playerTurn = await handlePlayerTurn();
        if (playerTurn.finished) return true;
        if (playerTurn.skip) continue;

        // ★ 1ターン分の処理（プレイヤー＋NPC）
        const result = doTurn(
            state,
            playerTurn.playerCardIndex,
            playerTurn.playerSkillKey,
            playerTurn.targetIndexes, // 回復対象
            playerTurn.targetIndex    // 攻撃対象
        );
        await sendBattleLog(
            result,
            playerTurn.playerCardIndex,
            playerTurn.playerSkillKey,
            playerTurn.targetIndex,
            playerTurn.card
        );
        await new Promise(resolve => setTimeout(resolve, 1000));
    }

    // ===== 勝敗判定（引き分け対応） =====
    const playerDown = state.p1.cards.some(c => c.hp <= 0);
    const npcDown = state.p2.cards.some(c => c.hp <= 0);

    let resultMSG;
    if (playerDown && npcDown) {
        resultMSG = "引き分けです！";
    } else if (playerDown) {
        resultMSG = "あなたの負けです！";
    } else {
        resultMSG = "あなたの勝ちです！";
    }

    await msg.channel.send(resultMSG);
};