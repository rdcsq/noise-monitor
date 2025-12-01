import net from "net";
import { events } from "./common-emitter";

const PORT = 4000;
const HOST = "0.0.0.0";

let espSocket: net.Socket | undefined;

const server = net.createServer((socket) => {
  espSocket = socket;
  const remote = `${socket.remoteAddress}:${socket.remotePort}`;
  console.log(`Client connected: ${remote}`);

  events.on('recalibrate', (samples, margin) => {
    console.log('sending recalibrate')
    const data = new Uint8Array(3)
    data[0] = 6;
    data[1] = samples;
    data[2] = margin;
    espSocket?.write(data);
  })

  socket.on("data", (chunk: Buffer) => {
    console.log(`Received ${chunk.length} bytes from ${remote}:`);
    const command = chunk.at(0);
    switch (command) {
      case 1: // res data
        const value = (chunk.at(1)! << 8) | chunk.at(2)!;
        const isNoisy = Boolean(chunk.at(3)!);
        const lowThreshold = (chunk.at(4)! << 8) | chunk.at(5)!;
        const highThreshold = (chunk.at(6)! << 8) | chunk.at(7)!;
        console.log(
          `${chunk.byteLength} noise: ${value}. ${isNoisy} - ${lowThreshold} - ${highThreshold}`
        );
        events.emit('noise', value, isNoisy, lowThreshold, highThreshold)
        break;
    }
  });

  socket.on("end", () => {
    console.log(`Client ended connection: ${remote}`);
    espSocket = undefined;
  });

  socket.on("close", (hadError) => {
    console.log(`Client disconnected: ${remote} (hadError=${hadError})`);
    espSocket = undefined;
  });

  socket.on("error", (err) => {
    console.error(`Socket error from ${remote}:`, err.message);
    espSocket = undefined;
  });
});

server.on("error", (err) => {
  console.error("Server error:", err.message);
});

export function startTcpServer() {
  server.listen(PORT, HOST, () => {
    console.log(`TCP server listening on ${HOST}:${PORT}`);
  });
}
