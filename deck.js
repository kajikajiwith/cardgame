//カード定義

module.exports = [
    {
        id: 1,
        name: "21",
        skill1: {
            name: "やってみますか",
            power: 2,
            powerPoint: 20
        },
        element: "water",
        hp: 6,
        maxHp: 6,
        image: "./21.jpg"
    },

    {
        id: 2,
        name: "IOドリル",
        skill1: {
            name: "ドリルアタック",
            power: 2,
            powerPoint: 10
        },
        element: "thunder",
        hp: 8,
        maxHp: 8,
        image: "./IO.jpg"
    },

    {
        id: 3,
        name: "シグウィン",
        skill1: {
            name: "ぴょんぴょんバブル",
            power: 2,
            powerPoint: 20,
            effect: {
                type: "otherheal",
                value: 1
            }
        },
        element: "water",
        hp: 8,
        maxHp: 8,
        image: "./sigwin.jpg"
    },

    {
        id: 4,
        name: "鬼スローン",
        skill1: {
            name: "怒り",
            power: 1,
            powerPoint: 10,
            coin: 3
        },
        hp: 6,
        maxHp: 6,
        element: "fire",
        image: "./oni.jpg"
    },

    {
        id: 5,
        name: "卵",
        skill1: {
            name: "許して…",
            power: 2,
            powerPoint: 20
        },
        hp: 7,
        maxHp: 7,
        element: "light",
        image: "./egg.jpg"
    }
];