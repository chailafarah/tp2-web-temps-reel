const SERVER_URL = "http://localhost:3001";

const loginForm = document.getElementById("login");
const pseudoInput = document.getElementById("pseudo");
const errorEl = document.getElementById("error");
const statusEl = document.getElementById("status");
const salonEl = document.getElementById("salon");
const roomsEl = document.getElementById("rooms");
const currentEl = document.getElementById("current");

let socket = null;

function rejoindre(room) {
  socket.emit("room:join", room, (rep) => {
    if (!rep.ok) {
      errorEl.textContent = rep.error;
      return;
    }
    errorEl.textContent = "";
    currentEl.textContent = room;
  });
}

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  socket?.disconnect();
  errorEl.textContent = "";

  socket = io(SERVER_URL, {
    auth: { pseudo: pseudoInput.value },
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

  socket.on("connect_error", (err) => {
    errorEl.textContent = `Connexion refusée : ${err.message}`;
    statusEl.textContent = "déconnecté";
  });

  socket.on("disconnect", () => {
    statusEl.textContent = "déconnecté";
    salonEl.hidden = true;
    currentEl.textContent = "aucune";
  });
});
