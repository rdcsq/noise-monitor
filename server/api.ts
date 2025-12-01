import { WebSocketServer } from "ws";
import { events } from "./common-emitter";

export function startApi() {
  const server = new WebSocketServer({
    port: 3000,
  });

  server.on("connection", (socket) => {
    console.log("Client connected");

    events.on("noise", (value, isNoisy, lowThreshold, highTreshold) => {
      socket.send(
        JSON.stringify({
          value,
          isNoisy,
          lowThreshold: lowThreshold ?? 520,
          highThreshold: highTreshold ?? 570,
        })
      );
    });

    socket.on("message", (message) => {
      const data: { [key: string]: any } = JSON.parse(
        message.toString("utf-8")
      );

      console.log(data)

      if (data.cmd == "recalibrate") {
        events.emit("recalibrate", 500, 2);
      }
    });

    socket.on("close", () => {
      console.log("Client disconnected");
    });
  });
  console.log("WebSocket server is running on ws://localhost:3000");
}