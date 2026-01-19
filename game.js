function cloneCard(card) {
    return { ...card };
}

const weaknessTable = {
    fire: "water",
    water: "thunder",
    thunder: "earth",
    earth: "wind",
    wind: "ice",
    ice: "fire",
    light: "dark",
    dark: "light"
};

function doTurn(state, cardIndex, playerSkillKey, targetIndexes = [], npcTargetIndex = 0) {
    const p1 = state.p1;
    const p2 = state.p2;

    // プレイヤーの選択カード
    const playerCard = p1.cards[cardIndex];
    if (!playerCard || typeof playerCard.hp !== "number") {
        throw new Error("プレイヤーのカードが存在しないかHPが未定義です");
    }

    // プレイヤースキル
    const playerSkill = playerCard[playerSkillKey];
    if (!playerSkill) throw new Error("スキルが存在しません");

    // ポイント消費
    const playerCost = playerSkill.powerPoint ?? 0;
    if (p1.point < playerCost) throw new Error("ポイントが足りません");
    p1.point -= playerCost;

    // NPC攻撃対象
    const npcCard = p2.cards[npcTargetIndex];
    if (!npcCard || typeof npcCard.hp !== "number") {
        throw new Error("攻撃対象のNPCカードが存在しないかHPが未定義です");
    }

    // NPCスキル選択
    const npcSkill = npcCard.skill2 ? (Math.random() < 0.5 ? npcCard.skill1 : npcCard.skill2) : npcCard.skill1;
    if (!npcSkill) throw new Error("NPCスキルが存在しません");

    // NPCポイント消費
    const npcCost = npcSkill.powerPoint ?? 0;
    p2.point = Math.max(p2.point - npcCost, 0);

    // ----- プレイヤー攻撃 -----
    let playerPower = playerSkill.power ?? 0;
    let isCoinHit = false;
    if (playerSkillKey === "skill1" && typeof playerSkill.coin === "number") {
        if (Math.random() < 0.5) {
            playerPower = playerSkill.coin;
            isCoinHit = true;
        }
    }

    const playerElement = playerSkill.element ?? playerCard.element;
    const npcElement = npcCard.element;

    if (weaknessTable[npcElement] === playerElement) playerPower += 2;

    // ダメージ適用（安全チェック）
    if (typeof npcCard.hp === "number") {
        npcCard.hp = Math.max(npcCard.hp - playerPower, 0);
    }

    // ----- プレイヤー回復スキル -----
    if (playerSkill.effect?.type === "otherheal") {
        const healValue = playerSkill.effect.value ?? 0;
        targetIndexes.forEach(i => {
            const targetCard = p1.cards[i];
            if (targetCard && targetCard !== playerCard && typeof targetCard.hp === "number") {
                targetCard.hp = Math.min(targetCard.hp + healValue, targetCard.maxHp ?? targetCard.hp + healValue);
            }
        });
    }

    // ----- NPC攻撃 -----
    let npcPower = npcSkill.power ?? 0;
    const npcElementForNpc = npcSkill.element ?? npcCard.element;
    const playerElementForNpc = playerCard.element;

    if (weaknessTable[playerElementForNpc] === npcElementForNpc) npcPower += 2;

    if (typeof playerCard.hp === "number") {
        playerCard.hp = Math.max(playerCard.hp - npcPower, 0);
    }

    // ----- NPC回復 -----
    let npcOtherHealedIndex = null;
    if (npcSkill.effect?.type === "otherheal") {
        const healValue = npcSkill.effect.value ?? 0;
        const otherIndexes = p2.cards
            .map((c, i) => i)
            .filter(i => p2.cards[i] !== npcCard);
        if (otherIndexes.length > 0) {
            npcOtherHealedIndex = otherIndexes[Math.floor(Math.random() * otherIndexes.length)];
            const targetCard = p2.cards[npcOtherHealedIndex];
            if (targetCard && typeof targetCard.hp === "number") {
                targetCard.hp = Math.min(targetCard.hp + healValue, targetCard.maxHp ?? targetCard.hp + healValue);
            }
        }
    }

    // 終了判定（1枚KO判定）
    state.isFinished = p1.cards.some(c => c.hp <= 0) || p2.cards.some(c => c.hp <= 0);

    return {
        playerCardName: playerCard.name,
        playerSkillName: playerSkill.name,
        npcSkillName: npcSkill.name,
        playerDamage: playerPower,
        npcDamage: npcPower,
        playerCardHp: playerCard.hp,
        npcCardHp: npcCard.hp,
        isCoinHit,
        isFinished: state.isFinished,
        otherHealedIndexes: targetIndexes.length > 0 ? targetIndexes : [],
        npcOtherHealedIndex,
        npcAttackTargetIndex: npcTargetIndex
    };
}

module.exports = { doTurn };


// doTurn関数は計算だけを行う方針
