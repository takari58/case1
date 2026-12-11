// 現在地用アイコン
const userIcon = L.icon({
    iconUrl: "quiz-current-pin.png",
    iconSize: [40, 40],
    iconAnchor: [20, 40],
    popupAnchor: [0, -40]
});

// 地図初期化(新発田駅中心)
const map = L.map('map').setView(
    [37.94410134702021, 139.3350867139979], 17);

// 最初の現在地取得時だけ地図を現在地へ移動する
let firstLocation = true;

// 現在地を保存
let currentLat = null;
let currentLng = null;

// jsonからの読み込み
let spots = [];
let spots2 = [];

// タイル
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

// 通常ランドマークのマーカー・円を表示
function renderNormalSpots() {
    spots.forEach(spot => {
        const popupContent = `
            <div style="text-align:center;">
                <h3>${spot.name}</h3>
                <img
                    src="${spot.image}"
                    class="spot-image"
                    alt><br>
            </div>
        `;
        L.marker([spot.lat, spot.lng]).addTo(map)
            .bindPopup(popupContent);

        L.circle([spot.lat, spot.lng], {
            radius: spot.radius,
            color: 'blue',
            fillOpacity: 0.2
        }).addTo(map);
    });
}

// 激レアランドマークの解放・表示
function updateRareSpots() {
    const totalScore =
        Number(localStorage.getItem("totalScore")) || 0;

    const answeredSpots =
        JSON.parse(localStorage.getItem("answeredSpots")) || [];

    spots2.forEach(spot => {
        // 必要得点未達
        if (totalScore < spot.unlockPoint) {
            return;
        }
        // すでにピンを作成済み
        if (spot.marker) {
            return;
        }
        // 回答済みかどうか
        const answered = answeredSpots.includes(spot.name);

        // 激レアのピンは☆になってる
        const marker = L.marker([
            spot.lat,
            spot.lng
        ], {
            icon: L.icon({
                iconUrl: 'quiz-rare-pin.png',
                iconSize: [40, 40],
                iconAnchor: [20, 40],
                popupAnchor: [0, -40]
            })
        }).addTo(map);

        // 激レアの回答可能範囲
        L.circle([spot.lat, spot.lng], {
            radius: spot.radius,
            color: 'gold',
            fillColor: 'gold',
            fillOpacity: 0.2
        }).addTo(map);

        let popupContent;

        if (answered) {
            popupContent = `
                <div style="text-align:center;">
                    <h3>★ ${spot.name}</h3>
                    <p>回答済み</p>
                </div>
            `;
        } else {
            popupContent = `
                <div style="text-align:center;">
                    <h3>★ ${spot.name}</h3>
                    <img
                    src="${spot.image}"
                    class="spot-image"
                    alt><br>
                    <p>激レアスポット解放！</p>
                </div>
            `;
        }

        marker.bindPopup(popupContent);

        // マーカーを保存
        spot.marker = marker;
    });
}

// 合計得点を表示
function updateTotalScore() {
    const totalScore =
        Number(localStorage.getItem("totalScore")) || 0;

    const scoreElement =
        document.getElementById("totalScore");

    if (scoreElement) {
        scoreElement.textContent =
            `現在の得点：${totalScore}点`;
    }

    // 激レアスポットの解放状況を更新
    updateRareSpots();
}

// JSON読み込み後に地図へ反映
Promise.all([
    fetch("data/spots.json").then(r => {
        if (!r.ok) throw new Error(`spots.json 取得エラー (${r.status})`);
        return r.json();
    }),
    fetch("data/rare-spots.json").then(r => {
        if (!r.ok) throw new Error(`rare-spots.json 取得エラー (${r.status})`);
        return r.json();
    })
])
.then(([normal, rare]) => {
    spots = normal;
    spots2 = rare;

    renderNormalSpots();
    updateTotalScore();
})
.catch(err => {
    console.error("スポットJSON読み込みエラー:", err);
});

// ====== 距離計算 ======
function getDistance(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const toRad = x => x * Math.PI / 180;

    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);

    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLng / 2) ** 2;

    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ====== 現在地取得 ======
let answeredSpots =
    JSON.parse(localStorage.getItem("answeredSpots")) || [];

// ランドマーク到達ポイント用
let arrivalSpots =
    JSON.parse(localStorage.getItem("arrivalSpots")) || [];

navigator.geolocation.watchPosition(
    position => {
        const userLat = position.coords.latitude;
        const userLng = position.coords.longitude;

        // 現在地を保存
        currentLat = userLat;
        currentLng = userLng;

        if (firstLocation) {
            map.setView([userLat, userLng], 17);
            firstLocation = false;
        }

        const coordsElement = document.getElementById("coords");
        if (coordsElement) {
            coordsElement.innerHTML = `
                緯度: ${userLat.toFixed(6)}<br>
                経度: ${userLng.toFixed(6)}
            `;
        }

        if (window.userMarker) {
            map.removeLayer(window.userMarker);
        }

        window.userMarker = L.marker(
            [userLat, userLng],
            { icon: userIcon }
        )
        .addTo(map)
        .bindPopup("現在地");

        let found = false;

        spots.forEach(spot => {
            const distance = getDistance(userLat, userLng, spot.lat, spot.lng);

            if (!answeredSpots.includes(spot.name) && distance <= spot.radius) {
                found = true;
                document.getElementById("result").innerHTML = `
                    <div class="quiz-notice">
                        <div class="arrival">
                            🎉 スポット到着！
                        </div>
                        <div class="spot-name">
                            📍 ${spot.name}
                        </div>
                        <div class="message">
                            この場所についての
                            クイズに<br>
                            挑戦してみよう！
                            <br>
                            <strong>
                                正解するとポイントGET！
                            </strong>
                        </div>

                        <a
                            class="quiz-button"
                            href="quiz.html?spot=${encodeURIComponent(spot.name)}"
                        >
                            🧩 クイズに挑戦する！
                        </a>
                    </div>
                `;
            }
        });

        spots2.forEach(spot => {
            const totalScore = Number(localStorage.getItem("totalScore")) || 0;

            // 必要得点に達していない
            if (totalScore < spot.unlockPoint) {
                return;
            }

            const distance = getDistance(userLat, userLng, spot.lat, spot.lng);
            if (!answeredSpots.includes(spot.name) && distance <= spot.radius) {
                found = true;
                document.getElementById("result").innerHTML = `
                    <div class="quiz-notice rare-notice">
                        <div class="arrival">
                            ✨ 激レアスポット発見！ ✨
                        </div>
                        <div class="spot-name">
                            ⭐ ${spot.name}
                        </div>
                        <div class="message">
                            激レアスポットの
                            クイズが解放されました！
                            <br>
                            <strong>
                                ボーナスポイントGETのチャンス！
                            </strong>
                        </div>
                        <a
                            class="quiz-button rare-button"
                            href="quiz.html?spot=${encodeURIComponent(spot.name)}"
                        >
                            ⭐ 特別クイズに挑戦！
                        </a>
                    </div>
                `;
            }
        });

        if (!found) {
            document.getElementById("result").innerHTML =
                "新発田市内を移動してください";
        }
    },

    error => {
        console.error("位置情報エラー:", error);
        alert("位置情報が取得できません");
    }
);

// 開発用：得点・回答履歴をリセット
function resetGame() {
    const result = confirm("得点と回答履歴をすべてリセットしますか？");
    if (!result) {
        return;
    }

    localStorage.setItem("totalScore", "0");
    localStorage.setItem("answeredSpots", JSON.stringify([]));

    alert("得点と回答履歴をリセットしました。");

    updateTotalScore();
    location.reload();
}
