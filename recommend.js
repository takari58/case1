const RECOMMEND_SPOTS_JSON = "data/recommend-spots.json";

let spots = [];
let selectedPurposes = []; // 目的（複数選択可）
let selectedPeople = "";   // 同行者（1つ選択）
let selectedTime = "";     // 時間（1つ選択）

const searchButton = document.getElementById("searchButton");
if (searchButton) {
    searchButton.disabled = true;
}

// JSONからスポットデータを読み込み
fetch(RECOMMEND_SPOTS_JSON)
.then((res) => {
    if (!res.ok) {
        throw new Error(`${RECOMMEND_SPOTS_JSON} の読み込みに失敗しました (${res.status})`);
    }
    return res.json();
})
.then((data) => {
    spots = Array.isArray(data) ? data : [];
    if (searchButton) {
        searchButton.disabled = false;
    }
    console.log("JSON読み込み成功",spots.length);
})
.catch((err) => {
    console.error("おすすめスポットJSON読み込みエラー:", err);
    const resultArea = document.getElementById("result");
    const resultList = document.getElementById("resultList");
    if (resultArea && resultList) {
        resultList.innerHTML = "<p>スポットデータの読み込みに失敗しました。</p>";
        resultArea.style.display = "block";
    }
});

// 目的ボタン（複数選択可）
const purposeButtons = document.querySelectorAll("[data-purpose]");
purposeButtons.forEach((button) => {
    button.addEventListener("click", () => {
        const purpose = button.dataset.purpose;
        if (selectedPurposes.includes(purpose)) {
            selectedPurposes = selectedPurposes.filter((item) => item !== purpose);
            button.classList.remove("selected");
        } else {
            selectedPurposes.push(purpose);
            button.classList.add("selected");
        }
    });
});

// 同行者ボタン（1つ選択）
const peopleButtons = document.querySelectorAll("[data-people]");
peopleButtons.forEach((button) => {
    button.addEventListener("click", () => {
        selectedPeople = button.dataset.people;
        peopleButtons.forEach((btn) => btn.classList.remove("selected"));
        button.classList.add("selected");
    });
});

// 時間ボタン（1つ選択）
const timeButtons = document.querySelectorAll("[data-time]");
timeButtons.forEach((button) => {
    button.addEventListener("click", () => {
        selectedTime = button.dataset.time;
        timeButtons.forEach((btn) => btn.classList.remove("selected"));
        button.classList.add("selected");
    });
});

// おすすめ検索
if (searchButton) {
    searchButton.addEventListener("click", searchSpots);
}

function searchSpots() {
    if (spots.length === 0) {
        alert("スポットデータを読み込み中です。しばらくお待ちください。");
        return;
    }

    if (selectedPurposes.length === 0) {
        alert("観光の目的を1つ以上選択してください。");
        return;
    }

    const results = spots.map((spot) => {
        let totalScore = 0;
        const spotScore = spot.score || {};
        const spotPeople = Array.isArray(spot.people) ? spot.people : [];
        const spotTime = Array.isArray(spot.time) ? spot.time : [];

        selectedPurposes.forEach((purpose) => {
            totalScore += Number(spotScore[purpose]) || 0;
        });

        if (selectedPeople && spotPeople.includes(selectedPeople)) {
            totalScore += 1;
        }

        if (selectedTime && spotTime.includes(selectedTime)) {
            totalScore += 1;
        }

        return {
            ...spot,
            totalScore
        };
    });
    // 得点が高い順に並べる
    results.sort((a, b) => b.totalScore - a.totalScore);
    // 5番目のスポットの得点を取得
    const fifthScore =results[Math.min(4, results.length - 1)].totalScore;
    // 5位と同じ得点以上のスポットを取得
    const topResults = results.filter(spot => spot.totalScore >= fifthScore);
    // 最大10件までに制限
    const limitedResults = topResults.slice(0, 10);
    // 結果表示
    displayResults(limitedResults);
}

// 結果表示
function displayResults(results) {
    const resultArea = document.getElementById("result");
    const resultList = document.getElementById("resultList");

    resultList.innerHTML = "";

    let rank = 1;

    results.forEach((spot, index) => {

        // 前のスポットより得点が低い場合だけ順位を更新
        if (
            index > 0 &&
            spot.totalScore < results[index - 1].totalScore
        ) {
            rank = index + 1;
        }

        const card = document.createElement("div");
        card.className = "spot-card";
        const selectedPurposeText = selectedPurposes.join("・");

        card.innerHTML = `
        <div class="rank">${rank}位</div>
            <h3>${spot.name}</h3>
            <div class="score">おすすめ度 ${spot.totalScore}点</div>
            <p>${spot.description}</p>
            <div class="reason">
                💡 <strong>おすすめ理由</strong><br>
                「${selectedPurposeText}」を楽しみたいあなたにおすすめです。
            </div>
            <div class="access">
                🚶 <strong>アクセス</strong><br>
                ${spot.access}
            </div>
            <button
                type="button"
                class="map-button"
                onclick="openMap('${spot.name}')"
            >
                マップで確認
            </button>
        `;
        resultList.appendChild(card);
    });

    resultArea.style.display = "block";
    resultArea.scrollIntoView({ behavior: "smooth" });
}

// マップへ移動
function openMap(spotName) {
    window.location.href = `map.html?spot=${encodeURIComponent(spotName)}`;
}
