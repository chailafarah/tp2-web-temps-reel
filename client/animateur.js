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
const messageEl = document.getElementById("message");
const roomCloseSelect = document.getElementById("roomClose");
const clotureForm = document.getElementById("cloture");
const messageCloseEl = document.getElementById("messageClose");
const finauxEl = document.getElementById("finaux");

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

function afficherFinaux({ poll, results }) {
  const bloc = document.createElement("div");
  const titre = document.createElement("h3");
  titre.textContent = `${poll.room} : ${poll.question}`;
  const ul = document.createElement("ul");
  for (const [choix, n] of Object.entries(results)) {
    const li = document.createElement("li");
    li.textContent = `${choix} : ${n}`;
    ul.append(li);
  }
  bloc.append(titre, ul);
  finauxEl.prepend(bloc);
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
  });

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
  };

  socket.emit("poll:open", data, (rep) => {
    if (!rep.ok) {
      messageEl.textContent = `Refusé : ${rep.error}`;
      return;
    }
    messageEl.textContent = `Sondage ouvert dans ${rep.poll.room} : ${rep.poll.question}`;
    questionInput.value = "";
    for (const input of choixInputs) input.value = "";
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
