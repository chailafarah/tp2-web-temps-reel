import express from "express";
import cors from "cors";
import { Server } from "socket.io";
import { randomUUID } from "node:crypto";
import type { Participant, Poll, Vote } from "./types.js";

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
  envoyerStats();
}

type StatSalle = { room: string; presents: number; membres: string[]; votants: number; sondage: string };

function stats(): StatSalle[] {
  return ROOMS.map((room) => {
    const poll = sondages.get(room);
    return {
      room,
      presents: presents(room).length,
      membres: presents(room),
      votants: poll ? votes.filter((v) => v.pollId === poll.id).length : 0,
      sondage: poll ? (poll.open ? "ouvert" : "clos") : "aucun",
    };
  });
}

function envoyerStats() {
  animateur.emit("stats", stats());
}

function memePseudo(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

function pseudoPris(pseudo: string): boolean {
  for (const p of participants.values()) {
    if (memePseudo(p.pseudo, pseudo)) return true;
  }
  return false;
}

function voteDe(pollId: number, pseudo: string): Vote | undefined {
  return votes.find((v) => v.pollId === pollId && memePseudo(v.pseudo, pseudo));
}

const sessions = new Map<string, string>();

function bonneSession(pseudo: string, session: unknown): boolean {
  return typeof session === "string" && sessions.get(pseudo.toLowerCase()) === session;
}

io.use((socket, next) => {
  const pseudo: unknown = socket.handshake.auth.pseudo;

  if (typeof pseudo !== "string") {
    return next(new Error("Pseudo manquant"));
  }
  if (pseudo.trim() === "") {
    return next(new Error("Pseudo vide"));
  }
  if (pseudoPris(pseudo.trim()) && !bonneSession(pseudo.trim(), socket.handshake.auth.session)) {
    return next(new Error("Pseudo déjà pris"));
  }
  next();
});

io.on("connection", (socket) => {
  const pseudo = String(socket.handshake.auth.pseudo).trim();

  for (const [id, p] of participants) {
    if (memePseudo(p.pseudo, pseudo)) io.sockets.sockets.get(id)?.disconnect(true);
  }

  let session = sessions.get(pseudo.toLowerCase());
  if (!session || !bonneSession(pseudo, socket.handshake.auth.session)) {
    session = randomUUID();
    sessions.set(pseudo.toLowerCase(), session);
  }

  participants.set(socket.id, { pseudo, room: null });
  console.log("Connecté :", pseudo);

  socket.emit("session", session);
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

    const poll = sondages.get(room);
    if (poll) {
      if (poll.open) {
        socket.emit("poll:opened", { poll, results: resultats(poll), restant: restant(poll) });
      } else {
        socket.emit("poll:closed", { poll, results: resultats(poll) });
      }
      const monVote = voteDe(poll.id, participant.pseudo);
      if (monVote) socket.emit("vote:mine", monVote);
    }
  });

  socket.on("vote", (data: unknown, ack: (rep: Reponse) => void) => {
    const participant = participants.get(socket.id);
    if (!participant || typeof ack !== "function") return;
    if (typeof data !== "object" || data === null) {
      return ack({ ok: false, error: "Données invalides" });
    }

    const { pollId, choice } = data as Record<string, unknown>;
    const poll = [...sondages.values()].find((p) => p.id === pollId);

    if (!poll) return ack({ ok: false, error: "Sondage inconnu" });
    if (!poll.open) return ack({ ok: false, error: "Le sondage est clos" });
    if (participant.room !== poll.room) {
      return ack({ ok: false, error: "Tu n'es pas dans la salle de ce sondage" });
    }
    if (typeof choice !== "string" || !poll.choices.includes(choice)) {
      return ack({ ok: false, error: "Choix inconnu" });
    }
    if (voteDe(poll.id, participant.pseudo)) {
      return ack({ ok: false, error: "Tu as déjà voté" });
    }

    votes.push({ pollId: poll.id, pseudo: participant.pseudo, choice });
    console.log("Vote :", participant.pseudo, "->", choice);
    ack({ ok: true });

    const maj = { poll, results: resultats(poll) };
    io.to(poll.room).emit("poll:results", maj);
    animateur.emit("poll:results", maj);
    envoyerStats();
  });

  socket.on("disconnect", () => {
    const room = participants.get(socket.id)?.room;
    participants.delete(socket.id);
    if (room) envoyerPresents(room);
    console.log("Parti :", pseudo);
  });
});

type NouveauSondage = Pick<Poll, "room" | "question" | "choices">;
type ReponseSondage = { ok: true; poll: Poll } | { ok: false; error: string };

type Resultats = Record<string, number>;

const sondages = new Map<string, Poll>();
const votes: Vote[] = [];
let prochainId = 1;

function resultats(poll: Poll): Resultats {
  const compte: Resultats = {};
  for (const choix of poll.choices) compte[choix] = 0;
  for (const v of votes) {
    if (v.pollId === poll.id) compte[v.choice]++;
  }
  return compte;
}

const minuteurs = new Map<number, { fin: number; timer: ReturnType<typeof setTimeout> }>();

function restant(poll: Poll): number | null {
  const m = minuteurs.get(poll.id);
  return m ? Math.max(0, Math.round((m.fin - Date.now()) / 1000)) : null;
}

function lireDuree(data: unknown): number | null | string {
  const { duree } = data as Record<string, unknown>;
  if (duree === undefined || duree === null) return null;
  if (typeof duree !== "number" || !Number.isInteger(duree) || duree < 5 || duree > 3600) {
    return "La durée doit être entre 5 et 3600 secondes";
  }
  return duree;
}

function cloturer(poll: Poll) {
  poll.open = false;
  clearTimeout(minuteurs.get(poll.id)?.timer);
  minuteurs.delete(poll.id);
  const final = { poll, results: resultats(poll) };
  io.to(poll.room).emit("poll:closed", final);
  animateur.emit("poll:closed", final);
  envoyerStats();
  console.log("Sondage clos :", poll.room, poll.question);
}

function lireSondage(data: unknown): NouveauSondage | string {
  if (typeof data !== "object" || data === null) return "Données invalides";
  const { room, question, choices } = data as Record<string, unknown>;

  if (typeof room !== "string" || !ROOMS.includes(room)) return "Salle inconnue";
  if (typeof question !== "string" || question.trim() === "") return "La question est vide";
  if (!Array.isArray(choices)) return "Les choix sont invalides";

  const liste: string[] = [];
  for (const c of choices) {
    if (typeof c === "string" && c.trim() !== "") liste.push(c.trim());
  }

  if (liste.length < 2 || liste.length > 4) return "Il faut entre 2 et 4 choix";
  if (new Set(liste).size !== liste.length) return "Deux choix sont identiques";

  return { room, question: question.trim(), choices: liste };
}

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
  socket.emit("stats", stats());

  socket.on("poll:open", (data: unknown, ack: (rep: ReponseSondage) => void) => {
    if (typeof ack !== "function") return;

    const sondage = lireSondage(data);
    if (typeof sondage === "string") {
      return ack({ ok: false, error: sondage });
    }
    const duree = lireDuree(data);
    if (typeof duree === "string") {
      return ack({ ok: false, error: duree });
    }
    if (sondages.get(sondage.room)?.open) {
      return ack({ ok: false, error: "Un sondage est déjà ouvert dans cette salle" });
    }

    const poll: Poll = { id: prochainId++, ...sondage, open: true };
    sondages.set(poll.room, poll);
    if (duree) {
      minuteurs.set(poll.id, { fin: Date.now() + duree * 1000, timer: setTimeout(() => cloturer(poll), duree * 1000) });
    }
    io.to(poll.room).emit("poll:opened", { poll, results: resultats(poll), restant: restant(poll) });
    envoyerStats();
    console.log("Sondage ouvert :", poll.room, poll.question);
    ack({ ok: true, poll });
  });

  socket.on("poll:close", (room: unknown, ack: (rep: ReponseSondage) => void) => {
    if (typeof ack !== "function") return;

    if (typeof room !== "string" || !ROOMS.includes(room)) {
      return ack({ ok: false, error: "Salle inconnue" });
    }
    const poll = sondages.get(room);
    if (!poll || !poll.open) {
      return ack({ ok: false, error: "Aucun sondage ouvert dans cette salle" });
    }

    cloturer(poll);
    ack({ ok: true, poll });
  });

  socket.on("message:private", (data: unknown, ack: (rep: Reponse) => void) => {
    if (typeof ack !== "function") return;
    if (typeof data !== "object" || data === null) {
      return ack({ ok: false, error: "Données invalides" });
    }

    const { room, pseudo, text } = data as Record<string, unknown>;
    if (typeof room !== "string" || !ROOMS.includes(room)) {
      return ack({ ok: false, error: "Salle inconnue" });
    }
    if (typeof text !== "string" || text.trim() === "") {
      return ack({ ok: false, error: "Le message est vide" });
    }

    let destinataire: string | null = null;
    for (const [id, p] of participants) {
      if (p.room === room && p.pseudo === pseudo) destinataire = id;
    }
    if (!destinataire) {
      return ack({ ok: false, error: "Ce participant n'est pas dans cette salle" });
    }

    io.to(destinataire).emit("message:private", { text: text.trim() });
    console.log("Message privé ->", pseudo);
    ack({ ok: true });
  });

  socket.on("disconnect", () => {
    console.log("Animateur parti :", socket.id);
  });
});
