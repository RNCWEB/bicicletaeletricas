const modal = $("dialog"),
  model = $("#model"),
  dateInput = $("#date"),
  duration = $("#duration"),
  scene = $(".scene");
const descriptions = [
  "Selim confortável e cesta para levar tudo no passeio.",
  "Pneus largos para mais estabilidade na orla.",
  "Suspensão dianteira para trechos irregulares.",
  "Quadro baixo para subir e descer com facilidade.",
];
let bikes = [];
const photo = (b) =>
  '<img class="product" src="/bike' + b.id + '.webp" alt="' + b.name + '">';
function show(title, html) {
  $("#content").innerHTML = "<h2>" + title + "</h2>" + html;
  $("#error").textContent = "";
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
$("#close").onclick = () => modal.close();
modal.onclick = (e) => {
  if (
    e.target === modal &&
    (e.clientX < modal.getBoundingClientRect().left ||
      e.clientX > modal.getBoundingClientRect().right)
  )
    modal.close();
};
$("#hamb").onclick = () =>
  $("#hamb").setAttribute("aria-expanded", $("#menu").classList.toggle("open"));
$("#menu").onclick = () => {
  $("#menu").classList.remove("open");
  $("#hamb").setAttribute("aria-expanded", "false");
};
dateInput.onchange = () =>
  ($("#dateText").textContent = dateInput.value
    ? br(dateInput.value)
    : "Selecione a data");
dateInput.onclick = () => {
  try {
    dateInput.showPicker();
  } catch {}
};
async function loadShop() {
  const data = await api("shop");
  bikes = data.bikes;
  dateInput.min = data.today;
  dateInput.max = data.last;
  $("#location").textContent =
    data.shop.address +
    " • Todos os dias, das " +
    data.shop.opens +
    "h às " +
    data.shop.closes +
    "h.";
  bikes.forEach((b) => {
    model.add(new Option(b.name, b.id));
    const card = document.createElement("button");
    card.className = "card";
    card.innerHTML =
      '<img loading="lazy" src="/bike' +
      b.id +
      '.webp" alt=""><b>' +
      b.name +
      "</b>" +
      descriptions[b.id] +
      "<span>" +
      money(b.hour) +
      "/h &nbsp; →</span>";
    card.onclick = () => product(b);
    $("#fleet").append(card);
  });
}
loadShop().catch(
  () =>
    ($("#warning").textContent =
      "Não foi possível carregar as bicicletas. Recarregue a página."),
);
function choose(b) {
  model.value = b.id;
  estimate();
  modal.close();
  $("#reservar").scrollIntoView({ block: "center" });
  dateInput.focus({ preventScroll: true });
}
function product(b) {
  if (!b) return;
  show(
    b.name,
    photo(b) +
      "<p>" +
      descriptions[b.id] +
      "</p><b>" +
      money(b.hour) +
      " por hora · " +
      money(b.day) +
      ' a diária</b><button class="btn" id="choose">Escolher bicicleta</button>',
  );
  $("#choose").onclick = () => choose(b);
}
$("#rates").onclick = () => {
  show(
    "Hora ou diária?",
    "<p>A diária termina no fechamento, no mesmo dia. Selecione um modelo para reservar.</p>" +
      bikes
        .map(
          (b) =>
            '<button class="row"><b>' +
            b.name +
            "</b>" +
            money(b.hour) +
            "/h · " +
            money(b.day) +
            "/dia →</button>",
        )
        .join(""),
  );
  document
    .querySelectorAll("dialog .row")
    .forEach((el, i) => (el.onclick = () => choose(bikes[i])));
};
$("#explore").onclick = () => product(bikes[0]);
const motion = matchMedia(
  "(prefers-reduced-motion: no-preference) and (hover: hover)",
);
scene.onpointermove = (e) => {
  if (!motion.matches) return;
  scene.style.setProperty("--zoom", "1.012");
  scene.style.setProperty(
    "--shift",
    (e.clientX / innerWidth - 0.5) * 0.9 + "%",
  );
};
function resetScene() {
  scene.classList.remove("active");
  scene.style.removeProperty("--zoom");
  scene.style.removeProperty("--shift");
  $("#tip").hidden = true;
}
scene.onpointerleave = (e) => {
  if (e.pointerType === "mouse") resetScene();
};
scene.onfocusout = () => {
  if (!scene.matches(":hover")) resetScene();
};
document.querySelectorAll(".pin").forEach((pin, i) => {
  pin.onclick = () => {
    const tip = $("#tip");
    if (!tip.hidden && tip.dataset.index == i) return resetScene();
    tip.hidden = false;
    tip.dataset.index = i;
    const [title, desc] = pin.dataset.tip.split("|");
    tip.innerHTML = "<strong>" + title + "</strong>" + desc;
    scene.classList.toggle("active", i === 2);
  };
});
$("#destinations").onclick = () => {
  const routes = [
    [
      "Praia de Piúma",
      "Passeio pelo calçadão central, com paradas nos quiosques.",
    ],
    [
      "Praia do Corujão",
      "Siga pela orla em direção ao Corujão e aproveite a vista para as ilhas.",
    ],
    [
      "Praia de Maria Neném",
      "Um destino mais tranquilo para uma pausa à beira-mar.",
    ],
  ];
  show(
    "Rotas em Piúma",
    routes
      .map(
        ([name, desc]) =>
          '<a class="row" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&travelmode=bicycling&destination=' +
          encodeURIComponent(name + ", Piúma, ES") +
          '"><span><strong>' +
          name +
          "</strong><br>" +
          desc +
          "</span>↗</a>",
      )
      .join("") +
      "<small>Abra o trajeto no Google Maps a partir da sua localização. Confira as condições da via e a sinalização local. Imagem ilustrativa.</small>",
  );
};
$("#reservar").onsubmit = (e) => {
  e.preventDefault();
  const selection = {
    bike: +model.value,
    date: dateInput.value,
    duration: +duration.value,
  };
  submit(
    e.target,
    async () => {
      const options = await api("slots", selection),
        b = bikes[selection.bike];
      if (!options.length) {
        show(
          "Sem horários livres",
          '<p>Experimente outra data, duração ou bicicleta.</p><button class="btn" id="back">Alterar busca</button>',
        );
        $("#back").onclick = () => modal.close();
        return;
      }
      show(
        "Sua reserva",
        "<strong>" +
          b.name +
          " · " +
          br(selection.date) +
          " · " +
          (selection.duration ? selection.duration + "h" : "Diária") +
          "</strong>" +
          photo(b) +
          '<form id="booking"><label>Retirada e devolução<select id="time">' +
          options
            .map(
              (s, i) =>
                '<option value="' +
                i +
                '">' +
                s.start +
                "h às " +
                s.end +
                "h</option>",
            )
            .join("") +
          '</select></label><label>Nome completo<input autocomplete="name" required minlength="3" maxlength="90" id="name"></label>' +
          phoneField +
          "<p>Retirada em " +
          esc(options[0].address) +
          "</p><b>Total na retirada · " +
          money(options[0].total) +
          '</b><small>Usamos seu nome e telefone para gerenciar a reserva e entrar em contato sobre o passeio.</small><button class="btn">Confirmar reserva</button></form>',
      );
      $("#booking").onsubmit = (event) => {
        event.preventDefault();
        const request = {
          ...selection,
          ...options[$("#time").value],
          name: $("#name").value,
          phone: phone(),
        };
        submit(event.target, async () => {
          const r = await api("book", request);
          receipt(r, true);
        });
      };
    },
    $("#warning"),
  );
};
const phoneField =
  '<label>Telefone com DDD<input id="phone" type="tel" autocomplete="tel-national" maxlength="18" placeholder="(28) 99999-9999" required></label>';
function phone() {
  return $("#phone")
    .value.replace(/\D/g, "")
    .replace(/^55(?=\d{10,11}$)/, "");
}
function receipt(r, fresh = false) {
  show(
    fresh ? "Reserva confirmada!" : r.status,
    "<p>Guarde o código para consultar sua reserva.</p><strong>" +
      r.code +
      "</strong><p>" +
      esc(r.name) +
      "<br>" +
      bikes[r.bike].name +
      " · " +
      period(r) +
      "</p><p>" +
      esc(r.address) +
      "</p><b>" +
      money(r.total) +
      " · " +
      (r.paid
        ? "Pago"
        : r.status === "Cancelada"
          ? "Cancelada"
          : "Pagamento na retirada") +
      '</b><button class="btn" id="done">Concluir</button><p><button class="link" id="save">Salvar comprovante</button>' +
      (!fresh && r.status === "Reservada" && !r.paid
        ? '<p><button class="link" id="cancel">Cancelar reserva</button></p>'
        : ""),
  );
  $("#save").onclick = () => {
    const a = document.createElement("a");
    const file = new Blob(
      [
        [
          "Orla • " + r.status,
          r.code,
          r.name,
          bikes[r.bike].name,
          period(r),
          r.address,
          money(r.total),
          r.paid ? "Pago" : "Sem pagamento registrado",
          location.origin,
        ].join("\n"),
      ],
      { type: "text/plain;charset=utf-8" },
    );
    a.download = "orla-" + r.code + ".txt";
    a.href = URL.createObjectURL(file);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
  $("#done").onclick = () => modal.close();
  if ($("#cancel"))
    $("#cancel").onclick = () => {
      show(
        "Cancelar reserva?",
        "<p>" +
          period(r) +
          " · " +
          bikes[r.bike].name +
          '</p><form><button class="btn">Sim, cancelar reserva</button></form><p><button id="keep" class="link">Manter reserva</button></p>',
      );
      $("#keep").onclick = () => receipt(r);
      $("dialog form").onsubmit = (e) => {
        e.preventDefault();
        submit(e.target, async () =>
          receipt(
            await api("reservation", {
              code: r.code,
              phone: r.phone,
              cancel: true,
            }),
          ),
        );
      };
    };
}
document.querySelectorAll("[data-lookup]").forEach(
  (btn) =>
    (btn.onclick = () => {
      show(
        "Minha reserva",
        '<form><label>Código da reserva<input id="code" required maxlength="16"></label>' +
          phoneField +
          '<button class="btn">Consultar reserva</button></form>',
      );
      $("dialog form").onsubmit = (e) => {
        e.preventDefault();
        submit(e.target, async () =>
          receipt(
            await api("reservation", {
              code: $("#code").value.trim().toUpperCase(),
              phone: phone(),
            }),
          ),
        );
      };
    }),
);
$("#privacy").onclick = () =>
  show(
    "Privacidade",
    "<p>A Orla registra nome, telefone e dados do passeio para atender a reserva, organizar a frota e manter o histórico de locações.</p><p>Para acessar, corrigir ou solicitar a exclusão de seus dados, apresente seu código à equipe no ponto de retirada.</p><p>" +
      esc($("#location").textContent) +
      "</p>",
  );
function estimate() {
  const b = bikes[model.value],
    box = $("#estimate");
  box.hidden = !b;
  if (!b) return;
  const price =
    duration.value === ""
      ? money(b.hour) + "/h · " + money(b.day) + "/dia"
      : money(+duration.value ? b.hour * duration.value : b.day) + " no total";
  box.innerHTML =
    photo(b) +
    "<div><strong>" +
    b.name +
    "</strong><br>" +
    price +
    '</div><button class="link">Ver tarifas →</button>';
  box.querySelector("button").onclick = $("#rates").onclick;
}
model.onchange = duration.onchange = estimate;
const trail = $("#trail"),
  mapSection = $("#rotas"),
  rider = $("#rider");
const pathLength = trail.getTotalLength();
function ride() {
  const { top, height } = mapSection.getBoundingClientRect();
  const progress = Math.max(
    0,
    Math.min(1, (innerHeight - top) / (height + innerHeight * 0.45)),
  );
  const point = trail.getPointAtLength(progress * pathLength);
  rider.setAttribute("transform", "translate(" + point.x + " " + point.y + ")");
}
if (matchMedia("(prefers-reduced-motion: no-preference)").matches) {
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      ride();
      window.addEventListener("scroll", ride, { passive: true });
    } else window.removeEventListener("scroll", ride);
  });
  observer.observe(mapSection);
}
