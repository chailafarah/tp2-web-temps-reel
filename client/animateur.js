const SERVER_URL = "http://localhost:3001";

const loginForm = document.getElementById("login");
const tokenInput = document.getElementById("token");
const errorEl = document.getElementById("error");
const statusEl = document.getElementById("status");
const espaceEl = document.getElementById("espace");
const roomsEl = document.getElementById("rooms");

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
    roomsEl.innerHTML = "";
    for (const room of rooms) {
      const li = document.createElement("li");
      li.textContent = room;
      roomsEl.append(li);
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
