import { SimulationClock } from "./core/simulation-clock.js";
import { RainGpu } from "./weather/rain-gpu.js";
import { Thunderstorm } from "./weather/thunderstorm.js";

const clock = new SimulationClock();
const rain = new RainGpu();
const storm = new Thunderstorm();
let audioContext = null;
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
  toggle.addEventListener("change", () => { weather.intensity = storm.enabled ? Math.max(intensity, 0.7) : (toggle.checked ? intensity : 0); });
  toggleLabel.append(toggle, document.createTextNode(" Rain"));
  body.append(toggleLabel);
  range(body, "Rain intensity", 0, 1, 0.05, intensity, "", v => {
    intensity = v; weather.intensity = storm.enabled ? Math.max(v, 0.7) : (toggle.checked ? v : 0);
  });
  range(body, "Wind speed", 0, 80, 1, weather.windSpeed, " m/s", v => weather.windSpeed = v);
  range(body, "Wind direction", -180, 180, 1, weather.windDirection, "°", v => weather.windDirection = v);
  range(body, "Visibility", 0.1, 1, 0.05, weather.visibility, "", v => weather.visibility = v);
  const stormLabel = document.createElement("label"); stormLabel.className = "env-toggle";
  const stormToggle = document.createElement("input"); stormToggle.type = "checkbox";
  stormToggle.addEventListener("change", () => {
    storm.setEnabled(stormToggle.checked);
    if (stormToggle.checked) {
      weather.intensity = Math.max(intensity, 0.7);
      if (!audioContext && (window.AudioContext || window.webkitAudioContext)) audioContext = new (window.AudioContext || window.webkitAudioContext)();
      audioContext?.resume?.();
    } else weather.intensity = toggle.checked ? intensity : 0;
  });
  stormLabel.append(stormToggle, document.createTextNode(" Thunderstorm"));
  body.append(stormLabel);
  range(body, "Simulation speed", 0, 20, 0.5, 1, "×", v => clock.setTimeScale(v));
  weatherNote = document.createElement("p"); weatherNote.className = "env-note";
  weatherNote.textContent = "Rain and thunderstorm prototype. Storms produce lightning and delayed, distance-based thunder.";
  body.append(weatherNote); panel.append(heading, body); document.body.append(panel);
}
createPanel();

window.envsimFrame = delta => {
  const context = window.envsimRenderContext;
  const simDelta = clock.tick(delta);
  if (context && !rainError) {
    try {
      rain.update(simDelta * 25, weather, context.cameraPosition);
      rain.render(context, weather);
    } catch (error) {
      rainError = error;
      weatherNote.textContent = "GPU rain unavailable: " + error.message;
    }
  }
  hazeContext.clearRect(0, 0, innerWidth, innerHeight);
  const stormFrame = storm.update(simDelta, {
    cameraPosition: context?.cameraPosition,
    windSpeed: weather.windSpeed,
    windDirection: weather.windDirection,
  });
  window.envsimStormState = {
    intensity: stormFrame.strength,
    flash: stormFrame.flash,
    center: stormFrame.center,
    radius: stormFrame.radius,
    windDirection: stormFrame.windDirection,
  };
  if (stormFrame.flash > 0) {
    if (stormFrame.bolt) {
      hazeContext.save();
      hazeContext.strokeStyle = "rgba(238,246,255," + Math.min(1, stormFrame.flash * 1.3) + ")";
      hazeContext.shadowColor = "rgba(190,220,255,0.95)";
      hazeContext.shadowBlur = 22;
      hazeContext.lineWidth = 2.2 + stormFrame.flash * 1.8;
      hazeContext.beginPath();
      stormFrame.bolt.forEach(([x, y], i) => {
        const px = x * innerWidth, py = y * innerHeight;
        if (i === 0) hazeContext.moveTo(px, py); else hazeContext.lineTo(px, py);
      });
      hazeContext.stroke();
      hazeContext.restore();
    }
  }
  if (weather.visibility < 0.999) {
    hazeContext.fillStyle = "rgba(155,174,190," + ((1 - weather.visibility) * 0.42) + ")";
    hazeContext.fillRect(0, 0, innerWidth, innerHeight);
  }
  for (const event of stormFrame.thunder) playThunder(event.intensity);
  window.envsimTime = clock.time;
};

function playThunder(intensity) {
  if (!audioContext || audioContext.state !== "running") return;
  const duration = 2.8 + intensity * 1.8;
  const sampleRate = audioContext.sampleRate;
  const buffer = audioContext.createBuffer(1, Math.ceil(sampleRate * duration), sampleRate);
  const data = buffer.getChannelData(0);
  let low = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    low = low * 0.985 + white * 0.015;
    const envelope = Math.pow(1 - i / data.length, 2.2);
    data[i] = (white * 0.22 + low * 4.5) * envelope;
  }
  const source = audioContext.createBufferSource();
  const filter = audioContext.createBiquadFilter();
  const gain = audioContext.createGain();
  source.buffer = buffer;
  filter.type = "lowpass";
  filter.frequency.value = 150 + intensity * 100;
  gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
  gain.gain.linearRampToValueAtTime(0.22 * intensity, audioContext.currentTime + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + duration);
  source.connect(filter); filter.connect(gain); gain.connect(audioContext.destination);
  source.start();
  source.stop(audioContext.currentTime + duration);
}
