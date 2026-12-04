const statusEl = document.getElementById("status");

const socket = io("http://localhost:3001");

socket.on("connect", () => {
  statusEl.textContent = `connecté (${socket.id})`;
});

socket.on("disconnect", () => {
  statusEl.textContent = "déconnecté";
});
