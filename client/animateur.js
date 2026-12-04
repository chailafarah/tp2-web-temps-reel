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

let socket = null;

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
    roomSelect.innerHTML = "";
    for (const room of rooms) {
      const option = document.createElement("option");
      option.value = room;
      option.textContent = room;
      roomSelect.append(option);
    }
  });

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
