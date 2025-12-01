let font;
let socket;
let currentLevel = 0;
let displayLevel = 0;
let minLevel = 0;
let maxLevel = 100;
let isNoisy = false;

function preload() {
  font = loadFont("assets/googlesansflex.ttf");
}

function setup() {
  textFont(font);
  frameRate(60);
  createCanvas(innerWidth, innerHeight);
  connectWebSocket();
}

function draw() {
  background(220);
  drawTitulo();

  const smoothing = 0.2; // 0..1, higher = faster
  displayLevel += (currentLevel - displayLevel) * smoothing;

  drawGauge(minLevel, maxLevel, displayLevel);

  drawRuido();
}

function windowResized() {
  resizeCanvas(innerWidth, innerHeight);
}

function drawTitulo() {
  push();
  fill("black");
  textFont(font);
  textSize(36);
  textAlign("center");
  text("Monitor de ruido", innerWidth / 2, 50);
  pop();
}

function drawRuido() {
  push();
  if (isNoisy) {
    fill(255, 0, 0);
  } else {
    fill(0, 145, 25);
  }
  textFont(font);
  textSize(36);
  textAlign("center");
  text(isNoisy ? "Ruido" : "Silencio", innerWidth / 2, 350);
  pop();
}

function drawGauge(min, max, level) {
  push();

  const size = Math.min(400, innerWidth - 24);
  const y = 300;
  const gaugeCenter = innerWidth / 2;

  push();
  fill(255, 255, 0, 50);
  arc(innerWidth / 2, y, size, size, PI, radians(228));
  fill(0, 255, 0, 50);
  arc(innerWidth / 2, y, size, size, radians(228), radians(312));
  fill(255, 255, 0, 50);
  arc(innerWidth / 2, y, size, size, radians(312), 0);
  pop();

  strokeWeight(0);
  fill(0);
  textAlign("center");
  text(min, gaugeCenter - size / 2 + 50, y - 150);
  textAlign("center");
  text(level.toFixed(0), gaugeCenter, y + 20);
  textAlign("center");
  text(max, gaugeCenter + size / 2 - 50, y - 150);

  min *= 0.97;
  textAlign("right");
  text(Number.parseInt(min), gaugeCenter - size / 2 - 10, y);
  max *= 1.03;
  textAlign("left");
  text(Number.parseInt(max), gaugeCenter + size / 2 + 10, y);

  fill(220, 0, 0, 0);
  stroke(0);
  strokeWeight(4);
  strokeCap("round");
  arc(innerWidth / 2, y, size, size, PI, 0);

  strokeWeight(2);

  push();
  stroke(150);
  strokeWeight(3);
  translate(gaugeCenter, y);

  push();
  const lines = 15;
  for (let i = PI; i > 0; ) {
    line(size / 2 - 10, 0, size / 2 - 20, 0);
    rotate(-PI / lines);
    i -= PI / lines;
  }
  pop();

  strokeWeight(2);
  stroke("red");
  rotate(-constrain(map(level, min, max, PI, 0), 0, PI));
  line(0, 0, size / 2, 0);
  pop();

  strokeWeight(2);
  stroke(255, 0, 0)
  circle(gaugeCenter, y, 9);
  pop();
}

function connectWebSocket() {
  const url = "ws://localhost:3000";

  try {
    socket = new WebSocket(url);

    socket.addEventListener("open", () => {
      console.log("WebSocket connected:", url);
    });

    socket.addEventListener("message", (event) => {
      const data = JSON.parse(event.data);
      currentLevel = data["value"];
      isNoisy = data["isNoisy"];
      minLevel = data["lowThreshold"];
      maxLevel = data["highThreshold"];
    });

    socket.addEventListener("close", () => {
      console.warn("WebSocket disconnected, retrying in 2s");
      setTimeout(connectWebSocket, 2000);
    });

    socket.addEventListener("error", (err) => {
      console.error("WebSocket error:", err);
      try {
        socket.close();
      } catch (_) {}
    });

    document.body.addEventListener("click", () => {
      socket.send(JSON.stringify({ cmd: "recalibrate" }));
    });
  } catch (err) {
    console.error("Failed to open WebSocket:", err);
    setTimeout(connectWebSocket, 2000);
  }
}
