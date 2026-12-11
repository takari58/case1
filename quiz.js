// URLからランドマーク名を取得
const params = new URLSearchParams(window.location.search);
const spotName = params.get("spot");

// localStorageから回答済み地点を取得
let answeredSpots = JSON.parse(localStorage.getItem("answeredSpots")) || [];

//jsonからの読み込み
let landmarkPoints = {};
let quizData = {};

Promise.all([
    fetch("data/landmark-points.json").then((r)=>{
        if(!r.ok)throw new Error("landmark-points.jsonの読み込みに失敗");
        return r.json();
    }),
    fetch("data/quiz-data.json").then((r)=>{
        if(!r.ok)throw new Error("quiz-data.jsonの読み込みに失敗");
        return r.json();
    }),
])
.then(([points,quiz]) => {
    landmarkPoints = points;
    quizData = quiz;
    if(!spotName){
        document.getElementById("title").textContent = "クイズ";
        document.getElementById("quizBox").textContent = "スポット未指定";
        return;
    }
    // この地点をすでに回答しているか確認
    if (answeredSpots.includes(spotName)) {
        document.querySelector(".quiz-container").style.display = "none";
        const scoreScreen = document.getElementById("scoreScreen");
        scoreScreen.classList.remove("hidden");
        document.getElementById("scoreText").textContent =
            `${spotName}のクイズはすでに回答済みです。`;
    } else {
        startQuiz();
    }
})
.catch((err)=>{
    console.error(err);
    document.getElementById("quizBox").textContent = "クイズ読み込みに失敗";
});

// クイズ
function startQuiz() {
  document.getElementById("title").textContent = spotName + " クイズ";

  const quizzes = quizData[spotName];

  // クイズが存在しない場合
  if (!Array.isArray(quizzes) || quizzes.length === 0) {
    document.getElementById("quizBox").textContent =
      "この地点のクイズはありません。";
      return;
  }

  let index = 0;

  // このクイズでの正解数
  let score = 0;

  // 1問20点
  const POINT = 1200;

  // 問題表示
  function showQuiz() {
    document.getElementById("result").textContent = "";
    document.getElementById("explanation").textContent = "";
    document.getElementById("quizBox").textContent = quizzes[index].q;
  }

  // 最初の問題を表示
  showQuiz();

  // 回答
  window.answer = function(userAnswer) {
    const quiz = quizzes[index];
    const correct = quiz.a;

    // 正解判定
    if (userAnswer === correct) {
      document.getElementById("result").textContent = "正解！";
        score++;
    } else {
      document.getElementById("result").textContent = "不正解…";
    }

    document.getElementById("explanation").textContent =
      "解説： " + quiz.explanation;

    // 次の問題へ
    index++;

    if (index < quizzes.length) {
      setTimeout(showQuiz, 2500);
    } else {
      setTimeout(showScore, 1500);
    }
  };

  // スコア表示
  function showScore() {
  //クイズの得点
    const quizScore = score * POINT;
    //ランドマーク到達時の得点
    const landmarkPoint =
      landmarkPoints[spotName] || 0;
    //今回の総獲得点
      const earnedScore=quizScore + landmarkPoint;

    // 合計得点を取得
    let totalScore =
      Number(localStorage.getItem("totalScore")) || 0;

    // 今回の得点を加算
    totalScore += earnedScore;

    // localStorageに保存
    localStorage.setItem("totalScore",totalScore);

    if(!answeredSpots.includes(spotName)){
        answeredSpots.push(spotName);
        localStorage.setItem("answeredSpots",JSON.stringify(answeredSpots));
    }

    /*
    // 回答済み地点として保存
    answeredSpots.push(spotName);
    localStorage.setItem("answeredSpots",JSON.stringify(answeredSpots));
    */

    // クイズ画面を消す
    document.querySelector(".quiz-container").style.display = "none";

    // スコア画面表示
    document.getElementById("scoreScreen").classList.remove("hidden");

    // 結果表示
    document.getElementById("scoreText").innerHTML = `
      ${quizzes.length}問中 ${score}問正解<br>
      クイズ得点：${quizScore}点<br>
      ランドマークボーナス：${landmarkPoint}点<br>
      <strong>今回の獲得得点：${earnedScore}点</strong>
    `;
  }
}
