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

progress(.04);
import("./game/game.js")
  .then((m) => { progress(.15); return m.mount(root, progress); })
  .catch((error) => {
    root.dataset.failed = "";
    status.textContent = location.protocol === "file:"
      ? "Open this through a local web server (ES modules don't load from file://)."
      : "The world couldn't be built on this device (WebGL is needed).";
    console.error("[coastline] could not start:", error);
  });
