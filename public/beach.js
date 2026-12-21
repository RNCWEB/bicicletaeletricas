const scene = $(".scene"),
  tip = $("#tip"),
  points = [...document.querySelectorAll(".spot")];
const features = [
  [
    "Farol circular",
    "Um aro de luz marca o visual da V8 Pro. Mude a cena para a noite e veja o farol em ação.",
  ],
  [
    "Bateria no quadro",
    "A autonomia muda com o percurso e a assistência. Confira a carga com a equipe na retirada.",
  ],
  [
    "Pneus largos",
    "O perfil largo ajuda na estabilidade. Prefira vias pavimentadas e evite areia solta.",
  ],
];
function closeTip() {
  tip.hidden = true;
  points.forEach((el) => el.setAttribute("aria-expanded", false));
}
points.forEach(
  (el, index) =>
    (el.onclick = () => {
      const active = el.getAttribute("aria-expanded") === "true";
      closeTip();
      if (active) return;
      el.setAttribute("aria-expanded", "true");
      $("#tip h3").textContent = features[index][0];
      $("#tip p").textContent = features[index][1];
      tip.hidden = false;
    }),
);
document.addEventListener("click", (e) => {
  if (!e.target.closest(".spot,#tip")) closeTip();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeTip();
});
$("#tip button").onclick = closeTip;
let request = 0;
const skies = document.querySelectorAll(".sky");
document.querySelectorAll("[data-sky]").forEach(
  (button) =>
    (button.onclick = async () => {
      const image = skies[+button.dataset.sky],
        pending = ++request;
      if (!image.src) image.src = image.dataset.src;
      try {
        await image.decode();
      } catch {
        $(".day span").textContent = "Tente novamente";
        return;
      }
      if (pending !== request) return;
      skies.forEach((img) => img.classList.toggle("active", img === image));
      $(".hero").style.setProperty("--mobile", "url(" + image.src + ")");
      $(".day span").textContent = button.ariaLabel;
      document
        .querySelectorAll("[data-sky]")
        .forEach((btn) => btn.setAttribute("aria-pressed", btn === button));
    }),
);
if (motion.matches) {
  $(".hero").onpointermove = (e) => {
    if (e.pointerType !== "mouse" || innerWidth <= 800) return;
    const x = e.clientX / innerWidth - 0.5,
      y = e.clientY / innerHeight - 0.5;
    scene.style.transform = "scale(1.012) translate(" + x + "%," + y + "%)";
  };
  $(".hero").onpointerleave = () => (scene.style.transform = "");
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.animate(
            [
              { opacity: 0, translate: "0 32px" },
              { opacity: 1, translate: "0 0" },
            ],
            { duration: 780, easing: "cubic-bezier(.16,1,.3,1)" },
          );
          observer.unobserve(entry.target);
        }
      }),
    { threshold: 0.08 },
  );
  document
    .querySelectorAll(".block h2,.routes button,.collection,details")
    .forEach((el) => observer.observe(el));
}
// Two independent, slowly modulated bands of filtered noise simulate breaking surf.
let audio;
function surf() {
  const ctx = new AudioContext();
  const buffer = ctx.createBuffer(2, ctx.sampleRate * 8, ctx.sampleRate);
  for (let i = 0; i < 2; i++) {
    const channel = buffer.getChannelData(i);
    for (let j = 0; j < channel.length; j++) channel[j] = Math.random() * 2 - 1;
  }
  for (const [frequency, volume, rate] of [
    [360, 0.38, 0.151],
    [1700, 0.07, 0.185],
  ]) {
    const noise = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain(),
      lfo = ctx.createOscillator(),
      depth = ctx.createGain();
    noise.buffer = buffer;
    noise.loop = true;
    filter.type = "lowpass";
    filter.frequency.value = frequency;
    gain.gain.value = volume;
    depth.gain.value = 0.68 * volume;
    lfo.frequency.value = rate;
    lfo.connect(depth).connect(gain.gain);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(0, rate * 20);
    lfo.start();
  }
  return ctx;
}
$("#sound").onclick = async () => {
  try {
    if (!audio) audio = surf();
    if ($("#sound").getAttribute("aria-pressed") === "true")
      await audio.suspend();
    else await audio.resume();
    $("#sound").setAttribute("aria-pressed", audio.state === "running");
  } catch {
    $("#sound").textContent = "Áudio indisponível";
  }
};
