import { SimulationClock } from "./core/simulation-clock.js";
import { RainGpu } from "./weather/rain-gpu.js";

const clock = new SimulationClock();
const rain = new RainGpu();
const weather = { intensity: 0, windSpeed: 12, windDirection: 20, visibility: 1 };
const hazeCanvas = document.getElementById("rain");
const hazeContext = hazeCanvas.getContext("2d", { alpha: true });
let rainError = null;
let weatherNote;

function resizeHaze() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  hazeCanvas.width = Math.round(innerWidth * dpr);
  hazeCanvas.height = Math.round(innerHeight * dpr);
  hazeCanvas.style.width = innerWidth + "px";
  hazeCanvas.style.height = innerHeight + "px";
  hazeContext.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener("resize", resizeHaze);
resizeHaze();

function range(parent, label, min, max, step, initial, suffix, change) {
  const row = document.createElement("label");
  row.className = "env-row";
  const name = document.createElement("span"); name.textContent = label;
  const input = document.createElement("input");
  Object.assign(input, { type: "range", min, max, step, value: initial });
  const output = document.createElement("output");
  const update = () => {
    const value = Number(input.value);
    output.textContent = value.toFixed(step < 1 ? 2 : 0) + suffix;
    change(value);
  };
  input.addEventListener("input", update);
  row.append(name, input, output); parent.append(row); update();
}

function createPanel() {
  const panel = document.createElement("section");
  panel.id = "env-panel";
  const heading = document.createElement("header");
  heading.innerHTML = "<strong>ENVIRONMENT</strong><span>WEATHER PROTOTYPE</span>";
  const body = document.createElement("div"); body.className = "env-body";
  const toggleLabel = document.createElement("label"); toggleLabel.className = "env-toggle";
  const toggle = document.createElement("input"); toggle.type = "checkbox";
  let intensity = 0.65;
  toggle.addEventListener("change", () => { weather.intensity = toggle.checked ? intensity : 0; });
  toggleLabel.append(toggle, document.createTextNode(" Rain"));
  body.append(toggleLabel);
  range(body, "Rain intensity", 0, 1, 0.05, intensity, "", v => {
    intensity = v; weather.intensity = toggle.checked ? v : 0;
  });
  range(body, "Wind speed", 0, 80, 1, weather.windSpeed, " m/s", v => weather.windSpeed = v);
  range(body, "Wind direction", -180, 180, 1, weather.windDirection, "°", v => weather.windDirection = v);
  range(body, "Visibility", 0.1, 1, 0.05, weather.visibility, "", v => weather.visibility = v);
  range(body, "Simulation speed", 0, 20, 0.5, 1, "×", v => clock.setTimeScale(v));
  weatherNote = document.createElement("p"); weatherNote.className = "env-note";
  weatherNote.textContent = "World-space GPU rain with terrain depth testing; atmospheric haze remains a screen overlay.";
  body.append(weatherNote); panel.append(heading, body); document.body.append(panel);
}
createPanel();

window.envsimFrame = delta => {
  const context = window.envsimRenderContext;
  const simDelta = clock.tick(delta);
  if (context && !rainError) {
    try {
      rain.update(simDelta, weather, context.cameraPosition);
      rain.render(context, weather);
    } catch (error) {
      rainError = error;
      weatherNote.textContent = "GPU rain unavailable: " + error.message;
    }
  }
  hazeContext.clearRect(0, 0, innerWidth, innerHeight);
  if (weather.visibility < 0.999) {
    hazeContext.fillStyle = `rgba(155,174,190,${(1 - weather.visibility) * 0.42})`;
    hazeContext.fillRect(0, 0, innerWidth, innerHeight);
  }
  window.envsimTime = clock.time;
};
