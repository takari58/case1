console.log("leaflet=",L);
console.log("Bearing =",L.Map.prototype.setBearing);

const map = L.map("map",{
    maxZoom:18,
    minZoom:5,
    rotate:true,
    touchRotate:true,
    bearing:0
});
// 地図の高さを自動調整
function resizeMap() {
    const mapElement =document.getElementById("map");
    const mapContainer =document.getElementById("mapContainer");
    const footer =document.querySelector(".sk-bottom-nav");

    const footerTop = footer ? footer.getBoundingClientRect().top : window.innerHeight;
    const mapTop =mapContainer.getBoundingClientRect().top;
    const margin = 5;
    const availableHeight =footerTop - mapTop - margin;
    mapElement.style.height =Math.max(0, availableHeight) + "px";
    map.invalidateSize();
}
// ページ読み込み完了時
window.addEventListener(
    "load",
    resizeMap
);
// 画面サイズ変更時
window.addEventListener(
    "resize",
    resizeMap
);
requestAnimationFrame(() => {
    resizeMap();
});

//URLからスポット名を取得
const params = new URLSearchParams(window.location.search);
const targetSpot = params.get("spot");

//おすすめ検索から来たか判定
const startFromSearch = !!targetSpot;

console.log(map);
map.touchRotate.enable();
map.on("zoomend rotate",() => {
    map.invalidateSize();
});

console.log("touchRotate =",map.touchRotate);

//初期位置を現在地に
navigator.geolocation.getCurrentPosition(
    function(position) {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        currentPosition = {lat:lat,lng:lng}
        //おすすめ検索から来ていない場合、現在地中心表示
        if(!startFromSearch){
            map.setView([lat,lng],18);
        }
        //現在地マーカーは表示
        updateCurrentMarker(lat,lng,position.coords.accuracy);
    }
);

//openstreetmap
const osmLayer =
    L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            attribution:
            "© OpenStreetMap contributors",
            maxZoom:19
        }
    );
//航空写真
const photoLayer =
    L.tileLayer(
        "https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg",
        {
            attribution:"国土地理院",
            maxZoom:18
        }
    );

photoLayer.addTo(map);

let isPhotoMode = true;
document
.getElementById("layerButton")
.addEventListener(
    "click",
    function(){
        if(isPhotoMode){
            map.removeLayer(photoLayer);
            osmLayer.addTo(map);
            this.textContent = "🛰️";
        }else{
            map.removeLayer(osmLayer);
            photoLayer.addTo(map);
            this.textContent = "🗺️";
        }
        isPhotoMode = !isPhotoMode;
        // ルート再描画
        if(
            selectedGoal &&
            currentPosition
        ){
            showRoute(
                currentPosition.lat,
                currentPosition.lng,
                selectedGoal
            );
        }
    }
);

let goals = [];

//jsonの読み込み
fetch("data/map-spots.json")
.then(res => res.json())
.then(data => {
    goals = data;
    initializeMarkers();
});


const categoryColors = {
    "観光": "#f39c12",
    "グルメ": "#e74c3c",
    "交通": "#3498db",
    "公共施設": "#27ae60",
};

let currentMarker = null;
let routeLine = null;
let watchId = null;
let selectedGoal = null;
let currentPosition = null;

let inCompassMode = false;

const markers = [];

// カスタムアイコンを作成
function createIcon(goal) {
    const color =
        categoryColors[goal.category] || "#777";
    return L.divIcon({
        className: "custom-marker",
        html: `
            <div
                class="marker-circle"
                style="background-color: ${color};"
            >
                ${goal.icon}
            </div>
        `,
        iconSize: [44, 44],
        iconAnchor: [22, 22],
        popupAnchor: [0, -24]
    });
}

//jsonからの読み込み
function initializeMarkers(){
    goals.forEach(goal => {
        const marker = L.marker(
            [goal.lat, goal.lng],
            {
                icon:createIcon(goal)
            }
        );
        marker.addTo(map);
        marker.bindPopup(`
            <div class="popup">
                <div class="popup-icon">
                ${goal.icon}
                </div>
                <div class="popup-name">
                ${goal.name}
                </div>
                <div class="popup-category">
                ${goal.category}
                </div>
                <button
                class="popup-button"
                onclick="selectGoal('${goal.name}')"
                >
                🚶 ここまで案内
                </button>
            </div>
        `);
        markers.push({
            marker:marker,
            goal:goal
        });
        //おすすめ検索から指定されたスポット
        if(
            targetSpot && goal.name === targetSpot
        ){
            selectedGoal = goal;
            //選択されたスポットを中心表示
            map.setView([goal.lat,goal.lng],18);
            //ポップアップ展開
            marker.openPopup();
        }
    });
}

// 目的地を選択
function selectGoal(name) {
    const goal = goals.find(
        item => item.name === name
    );
    if (!goal) {
        return;
    }
    selectedGoal = goal;
    startNavigation(goal);
}

//ナビ開始
function startNavigation(goal) {
    selectedGoal = goal;
    document
        .getElementById("info")
        .innerHTML = `
            <div class="destination-name">
                ${goal.icon}
                ${goal.name}
            </div>
            <div class="destination-category">
                ${goal.category}
            </div>
            <div class="loading-message">
                📍 現在地を取得しています...
            </div>
        `;
        requestAnimationFrame(()=>{
            resizeMap();
        })

    // 保存済み現在地を利用
    if(currentPosition){
        showRoute(
        currentPosition.lat,
        currentPosition.lng,
        goal
        );
    }

    // 位置情報が使えるか確認
    if (!navigator.geolocation) {
        alert(
            "このブラウザでは位置情報を利用できません。"
        );
        return;
    }
    
    if(watchId !== null){
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
    }

    // 現在地を監視
    watchId = navigator.geolocation.watchPosition(
        function(position) {
            const myLat =
                position.coords.latitude;
            const myLng =
                position.coords.longitude;
            const accuracy =
                position.coords.accuracy;
            currentPosition = {
                lat: myLat,
                lng: myLng
            };
            updateCurrentMarker(
                myLat,
                myLng,
                accuracy
            );
            // GPSの位置に合わせて地図を移動
            map.panTo(
                [myLat, myLng],
                {
                    animate: false
                }
            );
            if (selectedGoal) {
                showRoute(
                    myLat,
                    myLng,
                    selectedGoal
                );
            }
        },
        function(error) {
            console.error(
                "位置情報エラー:",
                error
            );
            if (error.code === 1) {
                alert(
                    "位置情報の利用が許可されていません。"
                );
            }
            else if (error.code === 2) {
                alert(
                    "現在地を取得できませんでした。"
                );
            }
            else if (error.code === 3) {
                alert(
                    "現在地の取得がタイムアウトしました。"
                );
            }
        },
        {
            enableHighAccuracy: true,
            maximumAge: 0,
            timeout: 10000
        }
    );
}

// 現在地マーカー
function updateCurrentMarker(lat,lng,accuracy) {
    const currentIcon = L.divIcon({
        className: "current-marker",
        html: `
            <div id="arrow"
                    class="current-arrow">
                ⬆️
            </div>
        `,
        iconSize: [30,30],
        iconAnchor: [16,16]
    });

    // 初回
    if (!currentMarker) {
        currentMarker = L.marker(
            [lat, lng],
            {
                icon: currentIcon
            }
        ).addTo(map);
        currentMarker.bindPopup("📍 現在地")
        //currentMarker.openPopup();
    }

    // 2回目以降
    else {
        currentMarker.setLatLng(
            [lat, lng]
        );
    }
}

async function showRoute(
    myLat,
    myLng,
    goal
) {
    const url =
        `https://router.project-osrm.org/route/v1/walking/` +
        `${myLng},${myLat};${goal.lng},${goal.lat}` +
        `?overview=full&geometries=geojson`;

    try {
        const response =
            await fetch(url);
        const data =
            await response.json();
        // ルートが存在しない
        if (
            !data.routes ||
            data.routes.length === 0
        ) {
            document
                .getElementById("info")
                .innerHTML = `
                    <div class="destination-name">
                        ${goal.icon}
                        ${goal.name}
                    </div>
                    <div class="route-error">
                        ⚠️ ルートが見つかりません
                    </div>
                `;
            return;
        }
        const route =
            data.routes[0];
        // 古いルートを削除
        if (routeLine) {
            map.removeLayer(routeLine);
        }
        // GeoJSON → Leaflet形式
        const latlngs =
            route.geometry.coordinates.map(
                point => [
                    point[1],
                    point[0]
                ]
            );
        // 新しいルート
        const routeColor =
        isPhotoMode
        ? "#ff3333"
        : "#1976d2";

        routeLine = L.polyline(
        latlngs,
        {
            color:routeColor,
            weight:7,
            opacity:0.85,
            lineCap:"round",
            lineJoin:"round"
        }
        ).addTo(map);
        // 距離
        const distanceKm =
            (
                route.distance / 1000
            ).toFixed(2);
        // メートル
        const distanceMeter =
            route.distance;
        // 徒歩時間 4km/h
        const walkMinutes =
            Math.max(
                1,
                Math.round(
                    distanceMeter / 66.67
                )
            );
        //自転車 15km/h
        const bicycleMinutes = 
            Math.max(
                1,
                Math.round(distanceMeter/250)
            );
        //車 30km/h
        const carMinutes = 
            Math.max(
                1,
                Math.round(distanceMeter/500)
            );
        // 情報表示
        document
        .getElementById("info")
        .innerHTML = `
            <div class="destination-name">
                ${goal.icon}
                ${goal.name}
            </div>
            <div class="destination-category">
                ${goal.category}
            </div>
            <div class="route-information">
                <div>🚶<strong> 約 ${walkMinutes} 分</strong></div>
                <div>🚴<strong> 約 ${bicycleMinutes} 分</strong></div>
                <div>🚙<strong>約 ${carMinutes} 分</strong></div>
                <div>📏<strong>${distanceKm} km</strong></div>
            </div>
            <div class="route-message">🧭 青い線に沿って進んでください</div>
        `;
        requestAnimationFrame(()=>{
            resizeMap();
        })
    }
    catch (error) {
        console.error(error);
        document
        .getElementById("info")
        .innerHTML = `
            <div class="route-error">
                ⚠️ ルート検索に失敗しました
            </div>
        `;
    }
}
const categoryButtons =
    document.querySelectorAll(
        ".category-btn"
    );
categoryButtons.forEach(button => {
    button.addEventListener(
        "click",
        function() {
            const category =
                this.dataset.category;

            // ボタンの見た目を変更
            categoryButtons.forEach(
                btn => {
                    btn.classList.remove(
                        "active"
                    );
                }
            );
            this.classList.add(
                "active"
            );
            // マーカー表示切り替え
            markers.forEach(item => {
                const marker =
                    item.marker;
                const goal =
                    item.goal;
                if (
                    category === "all" ||
                    goal.category === category
                ) {
                    if (
                        !map.hasLayer(marker)
                    ) {
                        marker.addTo(map);
                    }
                }
                else {
                    if (
                        map.hasLayer(marker)
                    ) {
                        map.removeLayer(marker);
                    }
                }
            });
        }
    );
});

document
.getElementById("locationButton")
.addEventListener(
    "click",
    function() {
        // 現在地がすでに取得できている
        if (currentPosition) {
            map.setView([currentPosition.lat,currentPosition.lng],17);
            return;
        }
        // GPSが使えない
        if (!navigator.geolocation) {
            alert(
                "位置情報を利用できません。"
            );
            return;
        }
        // 現在地取得
        navigator.geolocation.getCurrentPosition(
            function(position) {
                const lat =position.coords.latitude;
                const lng =position.coords.longitude;
                currentPosition = {lat: lat,lng: lng};
                updateCurrentMarker(lat,lng,position.coords.accuracy);
                map.setView([lat, lng],17);
            },      
            function(error) {
                console.error(error);
                alert(
                    "現在地を取得できませんでした。"
                );
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    }
);

//コンパス開始処理
document
.getElementById("compassButton")
.addEventListener(
    "click",
    toggleCompass
);
function toggleCompass(){
    inCompassMode = !inCompassMode;
    if(!inCompassMode){
        map.dragging.enable();
        map.setBearing(0);
        window.removeEventListener(
            "deviceorientation",
            handleOrientation,
            true
        );
        window.removeEventListener(
            "deviceorientationabsolute",
            handleOrientation,
            true
        );
        firstHeading = true;
        return;
    }
    if(
        typeof DeviceOrientationEvent
        !== "undefined"
        &&
        typeof DeviceOrientationEvent
        .requestPermission
        === "function"
    ){
        DeviceOrientationEvent
        .requestPermission()
        .then(result=>{
            if(result==="granted"){
                startCompass();
            }
        });
    }else{
        startCompass();
        //map.dragging.disable();
    }
}

//コンパス処理
function startCompass(){
    map.dragging.disable();
    if("ondeviceorientationabsolute" in window){
        window.addEventListener(
            "deviceorientationabsolute",
            handleOrientation,
            true
        );
    }else{
        window.addEventListener(
            "deviceorientation",
            handleOrientation,
            true
        );
    }
}

//地図回転
let smoothHeading = 0;
let firstHeading = true;

function normalizeAngle(angle){
    return(angle + 360) % 360;
}

function handleOrientation(event){
    let heading = null;
    if(event.webkitCompassHeading !== undefined)
    {
        heading =
            event.webkitCompassHeading;
    }
    else if(event.alpha !== null)
    {
        heading =
            (360 - event.alpha) % 360;
    }
    if(heading === null){
        return;
    }
    if(firstHeading){
        smoothHeading = heading;
        firstHeading = false;
    }
    else
    {
        let delta = heading - smoothHeading;
        if(delta > 180){
            delta -= 360;
        }
        if(delta < -180){
            delta += 360;
        }
        smoothHeading += delta * 0.15;
        smoothHeading = 
            normalizeAngle(
                smoothHeading
            );
    }
    const diff =
        Math.abs(
            heading -
            smoothHeading
        );
    if(diff < 1){
        return;
    }
    map.setBearing(
        -smoothHeading
    );
    const arrow =
        document.getElementById(
            "arrow"
        );
    if(arrow){
        arrow.style.transform =
             `rotate(0deg)`;    
    }
}
