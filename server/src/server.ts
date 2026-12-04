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

function presents(room: string): string[] {
  const pseudos: string[] = [];
  for (const p of participants.values()) {
    if (p.room === room) pseudos.push(p.pseudo);
  }
  return pseudos;
}

function envoyerPresents(room: string) {
  io.to(room).emit("room:members", { room, members: presents(room) });
}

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

    const ancienne = participant.room;
    if (ancienne) {
      socket.leave(ancienne);
      participant.room = null;
      envoyerPresents(ancienne);
    }

    socket.join(room);
    participant.room = room;
    envoyerPresents(room);
    ack({ ok: true });
  });

  socket.on("disconnect", () => {
    const room = participants.get(socket.id)?.room;
    participants.delete(socket.id);
    if (room) envoyerPresents(room);
    console.log("Parti :", pseudo);
  });
});

const ANIMATEUR_TOKEN = process.env.ANIMATEUR_TOKEN;

const animateur = io.of("/animateur");

animateur.use((socket, next) => {
  const token: unknown = socket.handshake.auth.token;

  if (!ANIMATEUR_TOKEN) {
    return next(new Error("Token animateur non configuré sur le serveur"));
  }
  if (typeof token !== "string" || token === "") {
    return next(new Error("Token manquant"));
  }
  if (token !== ANIMATEUR_TOKEN) {
    return next(new Error("Token invalide"));
  }
  next();
});

animateur.on("connection", (socket) => {
  console.log("Animateur connecté :", socket.id);
  socket.emit("rooms", ROOMS);

  socket.on("disconnect", () => {
    console.log("Animateur parti :", socket.id);
  });
});
