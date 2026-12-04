const SERVER_URL = "http://localhost:3001";

const loginForm = document.getElementById("login");
const pseudoInput = document.getElementById("pseudo");
const errorEl = document.getElementById("error");
const statusEl = document.getElementById("status");

let socket = null;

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
  });

  socket.on("connect_error", (err) => {
    errorEl.textContent = `Connexion refusée : ${err.message}`;
    statusEl.textContent = "déconnecté";
  });

  socket.on("disconnect", () => {
    statusEl.textContent = "déconnecté";
  });
});
