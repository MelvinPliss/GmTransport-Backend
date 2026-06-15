// infrastructure/websocket.ts
import { Server } from "socket.io";
import { Server as HttpServer } from "http";

export function initWebSocket(server: HttpServer): Server {
  const io = new Server(server, {
    cors: {
      origin: "*", // tu frontend React
      methods: ["GET", "POST"]
    }  
  });

  
  io.on("connection", (socket) => {
    console.log("Cliente conectado:", socket.id);

    socket.on("disconnect", () => {
      console.log("Cliente desconectado:", socket.id);
    });
  });

  return io;
}
