const SERVER_URL = "http://localhost:3001";

const loginForm = document.getElementById("login");
const pseudoInput = document.getElementById("pseudo");
const errorEl = document.getElementById("error");
const statusEl = document.getElementById("status");
const salonEl = document.getElementById("salon");
const roomsEl = document.getElementById("rooms");
const currentEl = document.getElementById("current");
const countEl = document.getElementById("count");
const membersEl = document.getElementById("members");
const sondageEl = document.getElementById("sondage");
const questionEl = document.getElementById("question");
const etatEl = document.getElementById("etat");
const resultatsEl = document.getElementById("resultats");
const choixEl = document.getElementById("choix");
const voteEl = document.getElementById("vote");
const messagesEl = document.getElementById("messages");
const tempsEl = document.getElementById("temps");

let socket = null;
let session = null;
let maSalle = null;
let compteur = null;

function arreterCompteur() {
  clearInterval(compteur);
  tempsEl.textContent = "";
}

function lancerCompteur(secondes) {
  arreterCompteur();
  if (secondes === null) return;
  const fin = Date.now() + secondes * 1000;
  const afficher = () => {
    const reste = Math.max(0, Math.round((fin - Date.now()) / 1000));
    tempsEl.textContent = `Temps restant : ${reste} s`;
    if (reste === 0) clearInterval(compteur);
  };
  afficher();
  compteur = setInterval(afficher, 1000);
}

function viderSondage() {
  arreterCompteur();
  sondageEl.hidden = true;
  questionEl.textContent = "";
  etatEl.textContent = "";
  resultatsEl.innerHTML = "";
  choixEl.innerHTML = "";
  voteEl.textContent = "";
}

function afficherChoix(poll) {
  choixEl.innerHTML = "";
  for (const choix of poll.choices) {
    const btn = document.createElement("button");
    btn.textContent = choix;
    btn.onclick = () => voter(poll.id, choix);
    choixEl.append(btn);
  }
}

function voter(pollId, choice) {
  socket.emit("vote", { pollId, choice }, (rep) => {
    voteEl.textContent = rep.ok ? `Vote accepté : ${choice}` : `Vote refusé : ${rep.error}`;
  });
}

function afficherResultats(results) {
  resultatsEl.innerHTML = "";
  for (const [choix, n] of Object.entries(results)) {
    const li = document.createElement("li");
    li.textContent = `${choix} : ${n}`;
    resultatsEl.append(li);
  }
}

function afficherPresents(members) {
  countEl.textContent = members.length;
  membersEl.innerHTML = "";
  for (const pseudo of members) {
    const li = document.createElement("li");
    li.textContent = pseudo;
    membersEl.append(li);
  }
}

function rejoindre(room) {
  socket.emit("room:join", room, (rep) => {
    if (!rep.ok) {
      errorEl.textContent = rep.error;
      return;
    }
    errorEl.textContent = "";
    maSalle = room;
    currentEl.textContent = room;
    viderSondage();
  });
}

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  socket?.disconnect();
  errorEl.textContent = "";
  maSalle = null;
  const pseudo = pseudoInput.value;

  socket = io(SERVER_URL, {
    auth: (cb) => cb({ pseudo, session }),
  });

  socket.on("session", (s) => {
    session = s;
  });

  socket.on("connect", () => {
    if (maSalle) rejoindre(maSalle);
  });

  socket.on("welcome", (pseudo) => {
    statusEl.textContent = `connecté en tant que ${pseudo}`;
    loginForm.hidden = true;
    salonEl.hidden = false;
  });

  socket.on("rooms", (rooms) => {
    roomsEl.innerHTML = "";
    for (const room of rooms) {
      const btn = document.createElement("button");
      btn.textContent = room;
      btn.onclick = () => rejoindre(room);
      roomsEl.append(btn);
    }
  });

  socket.on("room:members", ({ members }) => {
    afficherPresents(members);
  });

  socket.on("poll:opened", ({ poll, results, restant }) => {
    sondageEl.hidden = false;
    questionEl.textContent = poll.question;
    etatEl.textContent = "Sondage ouvert";
    lancerCompteur(restant);
    afficherChoix(poll);
    afficherResultats(results);
  });

  socket.on("message:private", ({ text }) => {
    const li = document.createElement("li");
    li.textContent = `Message privé de l'animateur : ${text}`;
    messagesEl.append(li);
  });

  socket.on("vote:mine", ({ choice }) => {
    voteEl.textContent = `Ton vote : ${choice}`;
  });

  socket.on("poll:results", ({ results }) => {
    afficherResultats(results);
  });

  socket.on("poll:closed", ({ poll, results }) => {
    sondageEl.hidden = false;
    questionEl.textContent = poll.question;
    etatEl.textContent = "Sondage terminé, résultats finaux :";
    arreterCompteur();
    choixEl.innerHTML = "";
    afficherResultats(results);
  });

  socket.on("connect_error", (err) => {
    errorEl.textContent = `Connexion refusée : ${err.message}`;
    statusEl.textContent = "déconnecté";
  });

  socket.on("disconnect", (reason) => {
    if (reason !== "io client disconnect" && reason !== "io server disconnect") {
      statusEl.textContent = "connexion perdue, reconnexion...";
      return;
    }
    statusEl.textContent = "déconnecté";
    salonEl.hidden = true;
    currentEl.textContent = "aucune";
    afficherPresents([]);
    viderSondage();
  });
});
