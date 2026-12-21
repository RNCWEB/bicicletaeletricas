const modal = $("#result"),
  picker = $("#picker"),
  model = $("#model"),
  dateInput = $("#date"),
  duration = $("#duration");
let bikes = [],
  selected = 0;
const photo = (b) =>
  '<img class="product" src="/foto/' + b.id + '" alt="' + esc(b.name) + '">';
function show(title, html) {
  $("#content").innerHTML = "<h2>" + esc(title) + "</h2>" + html;
  $("#error").textContent = "";
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.querySelector(".close").onclick = () => dialog.close();
  dialog.onclick = (e) => {
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (
      e.target === dialog &&
      (e.clientX < left ||
        e.clientX > right ||
        e.clientY < top ||
        e.clientY > bottom)
    )
      dialog.close();
  };
});
const menu = $("#menu"),
  hamb = $("#hamb");
function toggleMenu(open) {
  menu.classList.toggle("open", open);
  hamb.setAttribute("aria-expanded", open);
}
hamb.onclick = () => toggleMenu(!menu.classList.contains("open"));
document.addEventListener("click", (e) => {
  if (!hamb.contains(e.target)) toggleMenu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") toggleMenu(false);
});
async function loadShop() {
  const data = await api("shop");
  dateInput.min = data.today;
  dateInput.max = data.last;
  $("#location").textContent =
    data.shop.address +
    " • Todos os dias, das " +
    data.shop.opens +
    "h às " +
    data.shop.closes +
    "h.";
  bikes = data.bikes.filter((b) => b.qty > 0);
  if (!bikes.length) {
    $("#rates").hidden = true;
    $("#warning").textContent =
      "Frota em pausa. Consulte novamente mais tarde.";
    $(".collection").hidden = true;
    return;
  }
  bikes.forEach((b, i) => {
    model.add(new Option(b.name, i));
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML =
      '<button aria-expanded="false" data-num="' +
      String(i + 1).padStart(2, "0") +
      '">' +
      esc(b.name) +
      "</button><div hidden><p>" +
      esc(b.description) +
      "</p><strong>" +
      money(b.hour) +
      "/hora &nbsp; · &nbsp; " +
      money(b.day) +
      '/diária</strong><button class="btn">Reservar esta bike <svg class="ne"><use href="#arr"/></svg></button></div>';
    card.firstChild.onclick = () => selectBike(i);
    card.querySelector(".btn").onclick = () => book(i);
    $("#fleet").append(card);
  });
  selectBike(0);
}
loadShop().catch(
  () =>
    ($("#warning").textContent =
      "Falha ao carregar as bikes. Atualize a página."),
);
const motion = matchMedia("(prefers-reduced-motion: no-preference)");
function selectBike(index) {
  if (!bikes.length) return;
  selected = (index + bikes.length) % bikes.length;
  const b = bikes[selected],
    img = $("#bikePhoto");
  document.querySelectorAll(".card").forEach((card, i) => {
    card.firstChild.setAttribute("aria-expanded", i === selected);
    card.lastChild.hidden = i !== selected;
  });
  img.src = "/foto/" + b.id;
  img.alt = b.name;
  const num = String(selected + 1).padStart(2, "0");
  $("#number").textContent = num;
  $("#count").textContent = num + " / " + String(bikes.length).padStart(2, "0");
  if (motion.matches)
    img.animate(
      [
        { opacity: 0.3, translate: "8% 0" },
        { opacity: 1, translate: "0 0" },
      ],
      { duration: 510, easing: "cubic-bezier(.16,1,.3,1)" },
    );
}
$("#prev").onclick = () => selectBike(selected - 1);
$("#next").onclick = () => selectBike(selected + 1);
let dragStart;
$("#display").onpointerdown = (e) => {
  dragStart = e.clientX;
};
$("#display").onpointerup = (e) => {
  const dx = e.clientX - dragStart;
  if (Math.abs(dx) > 35) selectBike(selected - Math.sign(dx));
};
function estimate() {
  const b = bikes[+model.value];
  $("#estimate").innerHTML =
    photo(b) +
    "<div><b>" +
    money(+duration.value ? b.hour * duration.value : b.day) +
    " no total</b><br><small>" +
    (+duration.value
      ? "Pagamento na retirada"
      : "Até o fechamento no mesmo dia") +
    "</small></div>";
}
model.onchange = duration.onchange = estimate;
function book(index) {
  modal.close();
  if (!bikes.length) {
    show("Frota indisponível", "<p>Consulte novamente mais tarde.</p>");
    return;
  }
  model.value = index;
  estimate();
  $("#queryError").textContent = "";
  picker.showModal();
}
document
  .querySelectorAll("[data-book]")
  .forEach((btn) => (btn.onclick = () => book(selected)));
$("#rates").onclick = () => {
  show(
    "Por hora ou diária?",
    "<p>A diária termina no fechamento, no mesmo dia. Selecione uma bike para reservar.</p>" +
      bikes
        .map(
          (b) =>
            '<button class="row"><b>' +
            esc(b.name) +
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
    .forEach((el, i) => (el.onclick = () => book(i)));
};
const routes = [
  [
    "Praia de Piúma",
    "Comece na Avenida Beira Mar. Siga pela orla central e pare nos quiosques para tomar água de coco com vista para as ilhas.",
  ],
  [
    "Ilha do Gambá",
    "Siga até a entrada da Ilha do Gambá. Deixe a bike em um local permitido e continue a pé para explorar o costão.",
  ],
  [
    "Praia do Corujão",
    "No fim da tarde, acompanhe a orla até o Corujão. Programe a volta ao ponto de retirada antes do fechamento.",
  ],
];
document.querySelectorAll(".routes button").forEach(
  (button, i) =>
    (button.onclick = () => {
      const [title, description] = routes[i];
      show(
        title,
        '<img class="route-photo" alt="" src="rota' +
          i +
          '.webp"><p>' +
          description +
          '</p><a class="link" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&travelmode=bicycling&destination=' +
          encodeURIComponent(title + ", Piúma, ES") +
          '">Traçar rota no Google Maps →</a><small>Imagem ilustrativa. Confira o trajeto e as regras de circulação no local.</small><button class="btn" id="routeBook">Reservar uma bike</button>',
      );
      $("#routeBook").onclick = () => book(selected);
    }),
);
$("#reservar").onsubmit = (e) => {
  e.preventDefault();
  const selection = {
    bike: bikes[+model.value].id,
    date: dateInput.value,
    duration: +duration.value,
  };
  submit(
    e.target,
    async () => {
      const options = await api("slots", selection),
        b = bikes.find((b) => b.id === selection.bike);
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
          esc(b.name) +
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
          model: b.name,
          ...options[$("#time").value],
          name: $("#name").value,
          phone: phone(),
        };
        submit(event.target, async () => {
          const r = await api("book", request);
          picker.close();
          receipt(r, true);
        });
      };
    },
    $("#queryError"),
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
    "<p>Seu código exclusivo de reserva foi gerado. Guarde-o para consultar ou cancelar seu passeio.</p>" +
      '<div class="reservation-code" role="group" aria-label="Código da reserva"><strong id="reservationCode">' + esc(r.code) + '</strong><button type="button" class="link" id="copyCode">Copiar código</button></div><p>' +
      esc(r.name) +
      "<br>" +
      esc(r.model) +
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
  $("#copyCode").onclick = async () => {
    try { await navigator.clipboard.writeText(r.code); $("#copyCode").textContent = "Código copiado!"; }
    catch { $("#reservationCode").focus?.(); $("#copyCode").textContent = "Selecione e copie o código acima"; }
  };
  $("#save").onclick = () => {
    const a = document.createElement("a");
    const file = new Blob(
      [
        [
          "Orla • " + r.status,
          r.code,
          r.name,
          r.model,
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
          esc(r.model) +
          '</p><form><button class="btn">Sim, cancelar reserva</button></form><p><button id="keep" class="link">Manter reserva</button></p>',
      );
      $("#keep").onclick = () => receipt(r);
      $("#result form").onsubmit = (e) => {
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
        '<form><label>Código da reserva<input id="code" required maxlength="40" autocapitalize="characters" spellcheck="false"></label>' +
          phoneField +
          '<button class="btn">Consultar reserva</button></form>',
      );
      $("#result form").onsubmit = (e) => {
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
