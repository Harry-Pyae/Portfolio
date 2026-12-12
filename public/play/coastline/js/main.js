/*
  BOOT. Loads the game (js/game/game.js) and drives the loading bar on the
  title screen: import 0-15%, the models to 80% (game.js reports it), the
  build and the first draw to 100%. If anything fails the title screen
  says so instead of leaving a blank page.
*/
const root = document.getElementById("driveDialog");
const status = root.querySelector("#driveLoading");
const bar = root.querySelector("#driveProgress");
const fill = root.querySelector("#driveProgressFill");
const car = root.querySelector("#driveProgressCar");

let shown = 0;
function progress(p) {
  p = Math.max(shown, Math.min(1, p)); shown = p;   // the bar never goes back
  fill.style.transform = "scaleX(" + p + ")";
  car.style.transform = "translateX(" + (p * 100) + "%)";
  bar.setAttribute("aria-valuenow", String(Math.round(p * 100)));
}

// Pointer or keyboard: the CSS drops a few transitions for keyboard users.
root.addEventListener("pointerdown", () => { root.dataset.input = "pointer"; }, { capture: true });
root.addEventListener("keydown", () => { root.dataset.input = "keyboard"; }, { capture: true });

const recovery = document.getElementById("driveRecovery");
const retry = document.getElementById("retryDrive");
const detail = document.getElementById("recoveryDetail");
const headline = document.getElementById("recoveryTitle");
let game, lost = false;
function showRecovery(title, message) {
  headline.textContent = title;
  detail.textContent = message;
  if (!recovery.open) recovery.showModal();
  retry.focus();
}
retry.addEventListener("click", () => location.reload());
recovery.addEventListener("cancel", e => e.preventDefault());
// Context events don't bubble. The renderer restores its own GPU resources.
// Keep the simulation paused until the player explicitly resumes.
root.addEventListener("webglcontextlost", e => {
  e.preventDefault();
  lost = true;
  game?.pause("graphics");
  showRecovery("The graphics paused", "Waiting for the browser to restore the scene. Reloading starts a new drive.");
}, true);
root.addEventListener("webglcontextrestored", () => {
  if (!lost || "failed" in root.dataset) return;
  lost = false;
  recovery.close();
  game?.open();
}, true);
const slow = setTimeout(() => {
  if (lost) return;
  status.textContent = "Still loading the island…";
  showRecovery("This is taking longer than usual", "You can wait here while the download finishes, or reload to try again.");
}, 60000);
status.textContent = "Building the world…";
progress(.04);
import("./game/game.js")
  .then((m) => {
    progress(.15);
    const inspect = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
      && new URLSearchParams(location.search).has("inspect");
    return m.mount(root, progress, inspect);
  })
  .then(instance => {
    game = instance;
    if (recovery.open && !lost) recovery.close();
  })
  .catch((error) => {
    root.dataset.failed = "";
    status.textContent = "Loading stopped.";
    const graphics = /WebGL|context creation/i.test(error?.message || "");
    showRecovery("The drive couldn’t start", graphics
      ? "Coastline needs WebGL 2. Check that hardware acceleration is enabled or try another browser."
      : "Some game files couldn’t load. Check your connection and reload the game.");
    console.error("[coastline] could not start:", error);
  })
  .finally(() => clearTimeout(slow));
