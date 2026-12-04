const SERVER_URL = "http://localhost:3001";

const loginForm = document.getElementById("login");
const tokenInput = document.getElementById("token");
const errorEl = document.getElementById("error");
const statusEl = document.getElementById("status");
const espaceEl = document.getElementById("espace");
const roomSelect = document.getElementById("room");
const sondageForm = document.getElementById("sondage");
const questionInput = document.getElementById("question");
const choixInputs = document.querySelectorAll(".choix");
const dureeInput = document.getElementById("duree");
const messageEl = document.getElementById("message");
const roomCloseSelect = document.getElementById("roomClose");
const clotureForm = document.getElementById("cloture");
const messageCloseEl = document.getElementById("messageClose");
const finauxEl = document.getElementById("finaux");
const directEl = document.getElementById("direct");
const statsEl = document.getElementById("stats");
const priveForm = document.getElementById("prive");
const roomMsgSelect = document.getElementById("roomMsg");
const pseudoMsgSelect = document.getElementById("pseudoMsg");
const texteInput = document.getElementById("texte");
const messagePriveEl = document.getElementById("messagePrive");

let derniersStats = [];

function remplirPseudos() {
  const salle = derniersStats.find((s) => s.room === roomMsgSelect.value);
  const choisi = pseudoMsgSelect.value;
  remplirSalles(pseudoMsgSelect, salle ? salle.membres : []);
  if (salle?.membres.includes(choisi)) pseudoMsgSelect.value = choisi;
}

function afficherStats(liste) {
  derniersStats = liste;
  remplirPseudos();
  statsEl.innerHTML = "";
  for (const s of liste) {
    const tr = document.createElement("tr");
    for (const valeur of [s.room, s.presents, s.votants, s.sondage]) {
      const td = document.createElement("td");
      td.textContent = valeur;
      tr.append(td);
    }
    statsEl.append(tr);
  }
}

let socket = null;

function remplirSalles(select, rooms) {
  select.innerHTML = "";
  for (const room of rooms) {
    const option = document.createElement("option");
    option.value = room;
    option.textContent = room;
    select.append(option);
  }
}

function blocResultats({ poll, results }) {
  const bloc = document.createElement("div");
  bloc.dataset.room = poll.room;
  const titre = document.createElement("h3");
  titre.textContent = `${poll.room} : ${poll.question}`;
  const ul = document.createElement("ul");
  for (const [choix, n] of Object.entries(results)) {
    const li = document.createElement("li");
    li.textContent = `${choix} : ${n}`;
    ul.append(li);
  }
  bloc.append(titre, ul);
  return bloc;
}

function afficherDirect(data) {
  directEl.querySelector(`[data-room="${data.poll.room}"]`)?.remove();
  directEl.append(blocResultats(data));
}

function afficherFinaux(data) {
  directEl.querySelector(`[data-room="${data.poll.room}"]`)?.remove();
  finauxEl.prepend(blocResultats(data));
}

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  socket?.disconnect();
  errorEl.textContent = "";

  socket = io(`${SERVER_URL}/animateur`, {
    auth: { token: tokenInput.value },
  });

  socket.on("connect", () => {
    statusEl.textContent = "connecté en animateur";
    loginForm.hidden = true;
    espaceEl.hidden = false;
  });

  socket.on("rooms", (rooms) => {
    remplirSalles(roomSelect, rooms);
    remplirSalles(roomCloseSelect, rooms);
    remplirSalles(roomMsgSelect, rooms);
    remplirPseudos();
  });

  socket.on("stats", afficherStats);
  socket.on("poll:results", afficherDirect);
  socket.on("poll:closed", afficherFinaux);

  socket.on("connect_error", (err) => {
    errorEl.textContent = `Accès refusé : ${err.message}`;
    statusEl.textContent = "déconnecté";
  });

  socket.on("disconnect", () => {
    statusEl.textContent = "déconnecté";
    espaceEl.hidden = true;
    loginForm.hidden = false;
  });
});

sondageForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const data = {
    room: roomSelect.value,
    question: questionInput.value,
    choices: [...choixInputs].map((input) => input.value),
    duree: dureeInput.value ? Number(dureeInput.value) : null,
  };

  socket.emit("poll:open", data, (rep) => {
    if (!rep.ok) {
      messageEl.textContent = `Refusé : ${rep.error}`;
      return;
    }
    messageEl.textContent = `Sondage ouvert dans ${rep.poll.room} : ${rep.poll.question}`;
    const zero = Object.fromEntries(rep.poll.choices.map((c) => [c, 0]));
    afficherDirect({ poll: rep.poll, results: zero });
    questionInput.value = "";
    for (const input of choixInputs) input.value = "";
    dureeInput.value = "";
  });
});

clotureForm.addEventListener("submit", (e) => {
  e.preventDefault();

  socket.emit("poll:close", roomCloseSelect.value, (rep) => {
    if (!rep.ok) {
      messageCloseEl.textContent = `Refusé : ${rep.error}`;
      return;
    }
    messageCloseEl.textContent = `Sondage clos dans ${rep.poll.room}`;
  });
});

roomMsgSelect.addEventListener("change", remplirPseudos);

priveForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const data = {
    room: roomMsgSelect.value,
    pseudo: pseudoMsgSelect.value,
    text: texteInput.value,
  };

  socket.emit("message:private", data, (rep) => {
    if (!rep.ok) {
      messagePriveEl.textContent = `Refusé : ${rep.error}`;
      return;
    }
    messagePriveEl.textContent = `Message envoyé à ${data.pseudo}`;
    texteInput.value = "";
  });
});
