import express from "express";
import cors from "cors";
import { Server } from "socket.io";
import type { Participant } from "./types.js";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (_req, res) => {
  res.json({ status: "ok" });
});

const PORT = Number(process.env.PORT) || 3001;
const server = app.listen(PORT, () => console.log(`http://localhost:${PORT}`));

const io = new Server(server, {
  cors: { origin: "*" },
});

type Reponse = { ok: true } | { ok: false; error: string };

const ROOMS = ["Salle A", "Salle B", "Salle C"];

const participants = new Map<string, Participant>();

function pseudoPris(pseudo: string): boolean {
  for (const p of participants.values()) {
    if (p.pseudo.toLowerCase() === pseudo.toLowerCase()) return true;
  }
  return false;
}

io.use((socket, next) => {
  const pseudo: unknown = socket.handshake.auth.pseudo;

  if (typeof pseudo !== "string") {
    return next(new Error("Pseudo manquant"));
  }
  if (pseudo.trim() === "") {
    return next(new Error("Pseudo vide"));
  }
  if (pseudoPris(pseudo.trim())) {
    return next(new Error("Pseudo déjà pris"));
  }
  next();
});

io.on("connection", (socket) => {
  const pseudo = String(socket.handshake.auth.pseudo).trim();
  participants.set(socket.id, { pseudo, room: null });
  console.log("Connecté :", pseudo);

  socket.emit("welcome", pseudo);
  socket.emit("rooms", ROOMS);

  socket.on("room:join", (room: string, ack: (rep: Reponse) => void) => {
    const participant = participants.get(socket.id);
    if (!participant || typeof ack !== "function") return;

    if (!ROOMS.includes(room)) {
      return ack({ ok: false, error: "Salle inconnue" });
    }
    if (participant.room === room) {
      return ack({ ok: true });
    }

    if (participant.room) {
      socket.leave(participant.room);
    }

    socket.join(room);
    participant.room = room;
    ack({ ok: true });
  });

  socket.on("disconnect", () => {
    participants.delete(socket.id);
    console.log("Parti :", pseudo);
  });
});
