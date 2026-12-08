import { SimulationClock } from "./core/simulation-clock.js";
import { RainField } from "./weather/rain-field.js";

const clock = new SimulationClock();
const rain = new RainField();
const weather = { intensity: 0, windSpeed: 12, windDirection: 20, visibility: 1 };
const canvas = document.getElementById("rain");
const ctx = canvas.getContext("2d", { alpha: true });

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  canvas.style.width = innerWidth + "px";
  canvas.style.height = innerHeight + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener("resize", resize);
resize();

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
  toggle.addEventListener("change", () => { weather.intensity = toggle.checked ? intensity : 0; });
  toggleLabel.append(toggle, document.createTextNode(" Rain"));
  body.append(toggleLabel);
  let intensity = 0.65;
  range(body, "Rain intensity", 0, 1, 0.05, intensity, "", v => {
    intensity = v; weather.intensity = toggle.checked ? v : 0;
  });
  range(body, "Wind speed", 0, 80, 1, weather.windSpeed, " m/s", v => weather.windSpeed = v);
  range(body, "Wind direction", -180, 180, 1, weather.windDirection, "°", v => weather.windDirection = v);
  range(body, "Visibility", 0.1, 1, 0.05, weather.visibility, "", v => weather.visibility = v);
  range(body, "Simulation speed", 0, 20, 0.5, 1, "×", v => clock.setTimeScale(v));
  const note = document.createElement("p"); note.className = "env-note";
  note.textContent = "Screen-space rain and haze prototype. Cloudscape's original renderer is kept intact.";
  body.append(note); panel.append(heading, body); document.body.append(panel);
}
createPanel();

window.envsimFrame = delta => {
  const simDelta = clock.tick(delta);
  rain.update(simDelta, weather);
  rain.render(ctx, innerWidth, innerHeight, weather);
  window.envsimTime = clock.time;
};
