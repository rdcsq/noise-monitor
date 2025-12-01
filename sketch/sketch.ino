#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>

#define A_SENSOR_SONIDO A0

#define CMD_RESAMPLE 6
#define RES_DATA 1

#define LED_NOISY 5
#define LED_SAMPLING 4
#define LED_ACTIVE 0

const char* ssid   = "";
const char* passwd = "";

const char* tcpHost = "ip servidor nodejs";
const uint16_t tcpPort = 4000;

WiFiClient client;
unsigned long lastSendMs = 0;
unsigned long sendIntervalMs = 50;

uint16_t sampleResult = 0;
uint16_t l = 0;
uint16_t h = 0;

uint16_t readNoise() {
  return analogRead(A_SENSOR_SONIDO);
}

void setupWifi() {
  Serial.print("Connecting to WiFi: ");
  Serial.println(ssid);
  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, passwd);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();
  Serial.print("Connected, IP address: ");
  Serial.println(WiFi.localIP());
}

bool ensureTcpConnected() {
  if (client.connected()) return true;

  Serial.print("Connecting to TCP ");
  Serial.print(tcpHost);
  Serial.print(":");
  Serial.print(tcpPort);
  Serial.println(" ...");

  client.setTimeout(2000);

  if (!client.connect(tcpHost, tcpPort)) {
    if (sendIntervalMs < 12800) {
      sendIntervalMs *= 2;
    }
    Serial.println(String("TCP connect failed. Waiting ~") + sendIntervalMs + " ms.");
    bool led = false;
    int waited = 0;
    while(waited < sendIntervalMs) {
      digitalWrite(LED_ACTIVE, led);
      led = !led;
      waited += 500;
      delay(500);
    }
    return false;
  }

  Serial.println("TCP connected.");
  sendIntervalMs = 50;
  digitalWrite(LED_ACTIVE, 1);
  return true;
}

void sendData(uint8_t* data, uint8_t bytes) {
  if (!ensureTcpConnected()) return;

  for (int i = 0; i < bytes; i++) {
    Serial.print(String(data[i]) + " ");
  }
  Serial.println();
  
  size_t written = client.write(data, bytes);
  client.flush();

  if (written == bytes) {
    Serial.println("Sent");
  } else {
    Serial.println("Partial/failed write.");
  }
}

void sendNoiseLevels() {
  uint16_t noiseLevel = readNoise();
  uint8_t low = (uint8_t)((noiseLevel & 0xFF00) >> 8);
  uint8_t high = (uint8_t)(noiseLevel & 0x00FF);
  uint8_t thresholdLowLow = (uint8_t)((l & 0xFF00) >> 8);
  uint8_t thresholdLowHigh = (uint8_t)(l & 0x00FF);
  uint8_t thresholdHighLow = (uint8_t)((h & 0xFF00) >> 8);
  uint8_t thresholdHighHigh = (uint8_t)(h & 0x00FF);

  bool isNoisy = noiseLevel < l || noiseLevel > h;
  digitalWrite(LED_NOISY, isNoisy);

  uint8_t data[] = { 
    RES_DATA, 
    low,
    high,
    isNoisy,
    thresholdLowLow,
    thresholdLowHigh,
    thresholdHighLow,
    thresholdHighHigh
  };

  sendData(data, sizeof(data));
}

void sendDataLoop() {
  if (millis() - lastSendMs >= sendIntervalMs) {
    lastSendMs = millis();
    sendNoiseLevels();
  }

  while (client.connected() && client.available()) {
    int command = client.read();
    
    switch (command) {
      case CMD_RESAMPLE:
        Serial.println("Resample command received.");
        int samples = client.read();
        int margin = client.read();

        sampleNoise((uint16_t)samples, (uint16_t)margin);
        break;
    }
  }

  delay(10);
}

void sampleNoise(uint16_t numberOfSamples, uint16_t marginOfError) {
  Serial.println("Sampling...");
  uint32_t sum = 0;
  for (uint16_t i = 0; i < numberOfSamples; i++) {
    sum += readNoise();
    digitalWrite(LED_SAMPLING, i % 10 == 0);
    delay(50);
  }
  digitalWrite(LED_SAMPLING, 0);
  uint32_t average = sum / numberOfSamples;
  uint32_t margin = average * marginOfError / 200;

  sampleResult = (uint16_t)average;
  l = (uint16_t)(average - margin);
  h = (uint16_t)(average + margin);
  String text = String("Sample result: ") + String(average) + ". Low is " + String(l) + ", high is " + String(h);
  Serial.println(text);
}

void setup() {
  Serial.begin(9600);
  pinMode(LED_NOISY, OUTPUT);
  pinMode(LED_SAMPLING, OUTPUT);
  pinMode(LED_ACTIVE, OUTPUT);

  Serial.println();
  Serial.println("Booting...");
  setupWifi();

  sampleNoise(500, 1);
}

bool val = false;

void loop() {
  if (ensureTcpConnected()) {
    sendDataLoop();
  }
}
