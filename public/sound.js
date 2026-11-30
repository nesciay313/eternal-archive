const TRACKS = [
  { id: "archive", title: "Ambiens Arsip" },
  { id: "solace", title: "Solace", src: "/audio/solace.m4a" }
];
const gate = $("#gate"), gateTrack = $("#gateTrack"), pageTrack = $("#pageTrack");
const recording = $("#soundtrack"), soundDialog = $("#dlgSound"), soundToggle = $("#soundToggle");
const gateBackground = [...document.body.children].filter(element => element !== gate && !element.inert);
let activeTrack = TRACKS[0];
for (const select of [gateTrack, pageTrack]) {
  for (const track of TRACKS) select.add(new Option(track.title, track.id));
  select.value = activeTrack.id;
  select.addEventListener("change", () => {
    activeTrack = TRACKS.find(track => track.id === select.value);
    gateTrack.value = pageTrack.value = activeTrack.id;
    setMusik(gate.hidden && musik);
  });
}

function bukaGerbang() {
  try { sessionStorage.setItem("ea-gate", "1"); } catch (e) {}
  gate.hidden = true; document.body.classList.remove("gated");
  gateBackground.forEach(element => { element.inert = false; });
  $("#hero").focus({ preventScroll: true });
}
$("#gOn").addEventListener("click", async () => {
  if (musik) return;
  if (await setMusik(true)) { bukaGerbang(); sfx(true); }
});
$("#gOff").addEventListener("click", () => { setMusik(false); bukaGerbang(); });
try { if (sessionStorage.getItem("ea-gate")) { gate.hidden = true; document.body.classList.remove("gated"); } } catch (e) {}
if (!gate.hidden) {
  gateBackground.forEach(element => { element.inert = true; });
  (matchMedia("(prefers-reduced-motion: reduce)").matches ? $("#gOff") : gateTrack).focus();
}

let ac = null, bus = null, fileGain = null, musik = false, playback = 0, tmr = null, ci = 0, vol = 0.6;
const CHORDS = [[110, 220, 261.63, 329.63], [87.31, 174.61, 220, 261.63], [130.81, 261.63, 329.63, 392], [98, 196, 246.94, 293.66]];
function initAudio() {
  if (ac) return;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); bus = ac.createGain(); bus.gain.value = 0.0001;
  const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1100;
  bus.connect(lp); lp.connect(ac.destination);
}
function chord() {
  const t = ac.currentTime, d = 9;
  CHORDS[ci++ % CHORDS.length].forEach((f, i) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = i === 0 ? "sine" : "triangle"; o.frequency.value = f; o.detune.value = (i - 1.5) * 4;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(i === 0 ? 0.5 : 0.22, t + 3); g.gain.linearRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + d + 0.1);
  });
}
function soundMessage(message) {
  $("#gateSoundMsg").textContent = $("#pageSoundMsg").textContent = message;
}
function soundFailed() {
  setMusik(false);
  soundMessage("Musik tidak dapat diputar. Coba lagi atau pilih trek lain.");
}
async function setMusik(on) {
  const request = ++playback;
  musik = on;
  recording.pause();
  clearInterval(tmr);
  if (bus) bus.gain.setTargetAtTime(0.0001, ac.currentTime, 0.2);
  $("#snd").classList.toggle("is-muted", !on);
  $("#snd").setAttribute("aria-label", `Pengaturan suara (${on ? "aktif" : "nonaktif"})`);
  soundToggle.textContent = on ? "Matikan suara" : "Nyalakan suara";
  soundMessage("");
  if (!on) return false;

  try {
    initAudio();
    if (activeTrack.src) {
      soundMessage("Memuat musik…");
      if (ac && !fileGain) {
        fileGain = ac.createGain(); fileGain.gain.value = vol;
        ac.createMediaElementSource(recording).connect(fileGain);
        fileGain.connect(ac.destination);
      }
      if (!ac) recording.volume = vol;
      if (recording.getAttribute("src") !== activeTrack.src || recording.error) recording.src = activeTrack.src;
      await Promise.all([ac?.resume(), recording.play()]);
    } else {
      if (!ac) { soundFailed(); return false; }
      await ac.resume();
      if (request !== playback) return false;
      bus.gain.setTargetAtTime(0.16 * vol, ac.currentTime, 0.8);
      chord(); tmr = setInterval(chord, 6000);
    }
    if (request !== playback) return false;
    soundMessage("");
    return true;
  } catch (e) {
    if (request === playback) soundFailed();
    return false;
  }
}
function sfx(hi) {
  if (!musik || !ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = "sine"; o.frequency.setValueAtTime(hi ? 880 : 620, t); o.frequency.exponentialRampToValueAtTime(hi ? 1320 : 420, t + 0.09);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.15 * vol), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.16);
}
document.addEventListener("pointerdown", e => {
  const el = e.target.closest("button, a, select, summary");
  if (el && el.id !== "snd") sfx(el.classList.contains("cta"));
}, true);
recording.addEventListener("error", () => { if (musik && activeTrack.src && recording.error) soundFailed(); });
$("#snd").addEventListener("click", () => soundDialog.showModal());
$("#soundClose").addEventListener("click", () => soundDialog.close());
soundToggle.addEventListener("click", async () => { if (await setMusik(!musik)) sfx(true); });
$("#vol").addEventListener("input", e => {
  vol = e.target.value / 100;
  if (fileGain) fileGain.gain.setTargetAtTime(vol, ac.currentTime, 0.1);
  else recording.volume = vol;
  if (bus && musik && !activeTrack.src) bus.gain.setTargetAtTime(0.16 * vol, ac.currentTime, 0.1);
});
document.addEventListener("visibilitychange", () => {
  if (!ac || !musik || activeTrack.src) return;
  if (document.hidden) ac.suspend().catch(() => {});
  else ac.resume().catch(() => {});
});

